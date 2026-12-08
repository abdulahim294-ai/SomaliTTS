import asyncio
import json
import logging
import re
import secrets
import time
from collections import OrderedDict, deque
from typing import Deque

from fastapi import FastAPI, Form, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, FileResponse
from fastapi import UploadFile, File
import tempfile
from pathlib import Path

from config import SETTINGS, parse_cors_origins
from audio_pipeline import (
    AudioPipeline,
    AudioProcessingError,
    AudioProcessingTimeout,
)
from providers import EdgeTTSProvider, ProviderRegistry
from web_middleware import RequestBodyLimitMiddleware
from voicetut_provider import VoiceTutError, generate_hassan_wav


# ============================================================
# CONFIGURATION
# ============================================================

MAX_TEXT_LENGTH = 100_000

REQUEST_TIMEOUT_SECONDS = SETTINGS.request_timeout_seconds
HEALTH_TIMEOUT_SECONDS = SETTINGS.health_timeout_seconds
HEALTH_CACHE_SECONDS = SETTINGS.health_cache_seconds

RATE_LIMIT_REQUESTS = SETTINGS.rate_limit_requests
RATE_LIMIT_WINDOW_SECONDS = SETTINGS.rate_limit_window_seconds

MAX_CONCURRENT_SYNTHESIS = SETTINGS.max_concurrent_synthesis
CONCURRENCY_WAIT_SECONDS = SETTINGS.concurrency_wait_seconds


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="SomaliTTS",
    description="Professional Somali Text-to-Speech API",
    version="1.0.0",
)

logger = logging.getLogger("somalitts")

edge_provider = EdgeTTSProvider()
provider_registry = ProviderRegistry((edge_provider,))

audio_pipeline = AudioPipeline()

VOICES = {
    voice.gender: voice.id
    for voice in edge_provider.voices
}


# ============================================================
# MIDDLEWARE
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Request-ID"],
    expose_headers=["X-Request-ID", "Retry-After"],
)

app.add_middleware(
    RequestBodyLimitMiddleware,
    max_bytes=SETTINGS.max_request_body_bytes,
)

_request_id_pattern = re.compile(r"^[A-Za-z0-9._-]{1,128}$")

_synthesis_semaphore = asyncio.Semaphore(
    MAX_CONCURRENT_SYNTHESIS
)

_health_cache: dict[str, tuple[float, bool, str]] = {}


# ============================================================
# RATE LIMITER
# ============================================================

class RateLimiter:
    """Bounded process-local fixed-window rate limiter."""

    def __init__(
        self,
        max_clients: int,
        max_requests: int,
        window_seconds: int,
    ):
        self.max_clients = max_clients
        self.max_requests = max_requests
        self.window_seconds = window_seconds

        self.clients: OrderedDict[str, Deque[float]] = OrderedDict()
        self._last_prune = 0.0

    def check(
        self,
        client_key: str,
        now: float | None = None,
    ) -> float | None:

        current = time.monotonic() if now is None else now
        cutoff = current - self.window_seconds

        if (
            current - self._last_prune >= min(self.window_seconds, 30)
            or len(self.clients) >= self.max_clients
        ):
            for key, events in tuple(self.clients.items()):
                while events and events[0] <= cutoff:
                    events.popleft()

                if not events:
                    self.clients.pop(key, None)

            self._last_prune = current

        events = self.clients.get(client_key)

        if events is None:
            if len(self.clients) >= self.max_clients:
                self.clients.popitem(last=False)

            events = deque()
            self.clients[client_key] = events
        else:
            self.clients.move_to_end(client_key)

        while events and events[0] <= cutoff:
            events.popleft()

        if len(events) >= self.max_requests:
            return max(
                1.0,
                events[0] + self.window_seconds - current,
            )

        events.append(current)
        return None


_rate_limiter = RateLimiter(
    SETTINGS.rate_limit_max_clients,
    RATE_LIMIT_REQUESTS,
    RATE_LIMIT_WINDOW_SECONDS,
)


# ============================================================
# REQUEST CONTEXT AND LOGGING
# ============================================================

@app.middleware("http")
async def request_context(request: Request, call_next):

    incoming_id = request.headers.get("X-Request-ID", "")

    request_id = (
        incoming_id
        if _request_id_pattern.fullmatch(incoming_id)
        else secrets.token_hex(16)
    )

    request.state.request_id = request_id

    started = time.monotonic()
    status_code = 500

    try:
        response = await call_next(request)
        status_code = response.status_code
        response.headers["X-Request-ID"] = request_id
        return response

    finally:
        logger.info(
            json.dumps(
                {
                    "event": "http_request",
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status": status_code,
                    "duration_ms": round(
                        (time.monotonic() - started) * 1000,
                        2,
                    ),
                },
                separators=(",", ":"),
            )
        )


# ============================================================
# SAFE ERROR HANDLING
# ============================================================

@app.exception_handler(HTTPException)
async def safe_http_error(
    request: Request,
    exc: HTTPException,
):

    status = exc.status_code

    messages = {
        413: "Request body or text exceeds the configured limit",
        422: (
            str(exc.detail)
            if isinstance(exc.detail, str)
            else "Invalid request"
        ),
        429: "Rate limit exceeded; retry after the indicated interval",
        502: "Speech provider or audio processing failed",
        503: "Speech service is temporarily at capacity",
        504: "Speech generation or audio processing timed out",
    }

    codes = {
        413: "request_too_large",
        422: "invalid_request",
        429: "rate_limit_exceeded",
        502: "processing_or_provider_error",
        503: "capacity_exhausted",
        504: "processing_timeout",
    }

    message = messages.get(
        status,
        "Request could not be completed",
    )

    return JSONResponse(
        status_code=status,
        content={
            "detail": message,
            "error": {
                "code": codes.get(status, "request_failed"),
                "message": message,
                "request_id": getattr(
                    request.state,
                    "request_id",
                    None,
                ),
            },
        },
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def safe_validation_error(
    request: Request,
    exc: RequestValidationError,
):

    message = "Request validation failed"

    return JSONResponse(
        status_code=422,
        content={
            "detail": message,
            "error": {
                "code": "invalid_request",
                "message": message,
                "request_id": getattr(
                    request.state,
                    "request_id",
                    None,
                ),
            },
        },
    )


# ============================================================
# CLIENT IDENTIFICATION
# ============================================================

def _client_key(request: Request) -> str:

    # Forwarding headers are untrusted.
    # Only the direct socket peer is used.

    return (
        request.client.host
        if request.client
        else "unknown"
    )


# ============================================================
# HEALTH ENDPOINTS
# ============================================================

WEB_UI_PATH = Path(__file__).resolve().parent / "web" / "index.html"


@app.get("/", include_in_schema=False)
def home():
    """Serve the standalone first-party SomaliTTS web application."""
    return FileResponse(WEB_UI_PATH, media_type="text/html")


@app.get("/clone", include_in_schema=False)
def clone_ui():
    """Open the standalone app directly on the voice-cloning tab."""
    return FileResponse(WEB_UI_PATH, media_type="text/html")


@app.api_route("/api/v1/health", methods=["GET", "HEAD"])
def health():

    return {
        "status": "ok",
        "service": "SomaliTTS",
        "api_version": "v1",
    }


async def _cached_provider_health(
    provider: EdgeTTSProvider,
) -> tuple[bool, str]:

    now = time.monotonic()

    cached = _health_cache.get(provider.provider_id)

    if cached and now - cached[0] < HEALTH_CACHE_SECONDS:
        return cached[1], cached[2]

    try:
        reachable = await asyncio.wait_for(
            provider.health_check(),
            timeout=HEALTH_TIMEOUT_SECONDS,
        )

        result = (
            bool(reachable),
            "reachable" if reachable else "unreachable",
        )

    except asyncio.TimeoutError:
        result = (False, "timeout")

    except Exception:
        result = (False, "unreachable")

    _health_cache[provider.provider_id] = (
        time.monotonic(),
        result[0],
        result[1],
    )

    return result


@app.get("/api/v1/health/ready")
async def readiness(request: Request):

    reachable, provider_status = await _cached_provider_health(
        edge_provider
    )

    body = {
        "status": "ready" if reachable else "degraded",
        "application": "alive",
        "provider": {
            "id": edge_provider.provider_id,
            "configured": True,
            "reachable": reachable,
            "status": provider_status,
        },
        "request_id": request.state.request_id,
    }

    return JSONResponse(
        status_code=200 if reachable else 503,
        content=body,
    )


# ============================================================
# CAPABILITIES
# ============================================================

@app.get("/api/v1/capabilities")
def capabilities():

    return {
        "service": "SomaliTTS",
        "api_version": "v1",
        "providers": [
            provider.capabilities()
            for provider in provider_registry.providers
        ] + [
            {
                "id": "voicetut-hassan",
                "name": "VoiceTut-TTS",
                "language": "Egyptian Arabic",
                "voice": "Hassan",
                "mode": "hosted-gradio-space",
                "free_tier": "community ZeroGPU Space; subject to queue and availability",
            }
        ],
        "audio_processing": {
            "enabled": True,
            "engine": "FFmpeg",
            "format": "MP3",
            "sample_rate": 48000,
            "channels": 1,
            "bitrate": "128k",
            "loudness_normalization": True,
        },
    }


# ============================================================
# OMNIVOICE ZERO-SHOT VOICE CLONING
# ============================================================

def _omnivoice_audio_to_wav(audio_result) -> bytes:
    """Convert OmniVoice's Gradio Audio(type='numpy') result to a WAV file."""
    import io
    import wave
    import numpy as np

    if isinstance(audio_result, dict):
        audio_path = audio_result.get("path") or audio_result.get("name")
        if audio_path:
            path = Path(audio_path)
            if not path.is_file():
                raise RuntimeError("OmniVoice output file is missing")
            data = path.read_bytes()
            if data:
                return data
            raise RuntimeError("OmniVoice returned an empty audio file")

    if not (
        isinstance(audio_result, (tuple, list))
        and len(audio_result) == 2
        and isinstance(audio_result[0], (int, float))
    ):
        raise RuntimeError("OmniVoice returned an unsupported audio format")

    sample_rate, samples = audio_result
    if not sample_rate or not isinstance(samples, np.ndarray) or samples.size == 0:
        raise RuntimeError("OmniVoice returned empty audio")

    samples = np.asarray(samples)
    if samples.ndim == 2:
        # Gradio audio arrays are normally (samples, channels).
        if samples.shape[0] <= 2 and samples.shape[1] > 2:
            samples = samples.T
        samples = samples.mean(axis=1)
    if samples.ndim != 1:
        raise RuntimeError("OmniVoice returned an unsupported audio shape")

    if np.issubdtype(samples.dtype, np.integer):
        pcm = np.clip(samples, -32768, 32767).astype(np.int16)
    else:
        pcm = (
            np.clip(np.nan_to_num(samples.astype(np.float32)), -1.0, 1.0)
            * 32767.0
        ).astype(np.int16)

    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav_file:
        wav_file.setnchannels(1)
        wav_file.setsampwidth(2)
        wav_file.setframerate(int(sample_rate))
        wav_file.writeframes(pcm.tobytes())

    return buffer.getvalue()


def _omnivoice_generate(
    text: str,
    reference_text: str,
    reference_bytes: bytes,
    reference_name: str,
    instruction: str,
) -> tuple[bytes, str]:
    """Call the hosted OmniVoice Gradio Space; no model runs on Render."""
    from gradio_client import Client, handle_file

    suffix = Path(reference_name or "reference.wav").suffix.lower()
    if suffix not in {".wav", ".mp3", ".m4a", ".flac", ".ogg", ".webm"}:
        suffix = ".wav"

    with tempfile.TemporaryDirectory(prefix="somalitts-omnivoice-") as workdir:
        reference_path = Path(workdir) / f"reference{suffix}"
        reference_path.write_bytes(reference_bytes)

        client = Client("k2-fsa/OmniVoice", verbose=False)
        result = client.predict(
            text,
            "Somali",
            handle_file(str(reference_path)),
            reference_text,
            instruction or "",
            32,
            2.0,
            True,
            1.0,
            0,
            True,
            True,
            api_name="/_clone_fn",
        )

        audio_result = result[0] if isinstance(result, (tuple, list)) else result
        status = (
            str(result[1])
            if isinstance(result, (tuple, list)) and len(result) > 1
            else "Done"
        )
        if status.lower().startswith("error"):
            raise RuntimeError(status)

        audio_bytes = _omnivoice_audio_to_wav(audio_result)
        if not audio_bytes:
            raise RuntimeError("OmniVoice returned an empty audio file")

        return audio_bytes, status


@app.post("/api/v1/clone")
async def clone_voice(
    request: Request,
    text: str = Form(...),
    reference_text: str = Form(...),
    instruction: str = Form(""),
    reference_audio: UploadFile = File(...),
):
    """Zero-shot Somali voice cloning through the hosted OmniVoice Space."""

    text = text.strip()
    reference_text = reference_text.strip()

    if not text:
        raise HTTPException(status_code=422, detail="اكتب النص الصومالي أولاً")
    if len(text) > 12000:
        raise HTTPException(status_code=413, detail="النص طويل جداً؛ الحد 12,000 حرف")
    if not reference_text:
        raise HTTPException(status_code=422, detail="اكتب الكلام الموجود في التسجيل الصوتي")
    allowed_audio_extensions = {".wav", ".mp3", ".m4a", ".flac", ".ogg", ".webm"}
    audio_suffix = Path(reference_audio.filename or "").suffix.lower()
    if audio_suffix not in allowed_audio_extensions:
        raise HTTPException(
            status_code=422,
            detail="استخدم ملفاً صوتياً بصيغة WAV أو MP3 أو M4A أو FLAC أو OGG أو WEBM",
        )

    retry_after = _rate_limiter.check(_client_key(request))
    if retry_after is not None:
        raise HTTPException(
            status_code=429,
            detail="تم تجاوز حد الطلبات مؤقتاً؛ حاول لاحقاً",
            headers={"Retry-After": str(max(1, int(retry_after + 0.999)))},
        )

    audio_bytes = await reference_audio.read(15 * 1024 * 1024 + 1)
    if not audio_bytes:
        raise HTTPException(status_code=422, detail="ملف الصوت فارغ")
    if len(audio_bytes) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="حجم التسجيل يجب ألا يتجاوز 8 ميجابايت")

    try:
        generated, provider_status = await asyncio.wait_for(
            asyncio.to_thread(
                _omnivoice_generate,
                text,
                reference_text,
                audio_bytes,
                reference_audio.filename or "reference.wav",
                instruction.strip(),
            ),
            timeout=240,
        )
    except asyncio.TimeoutError as exc:
        raise HTTPException(status_code=504, detail="انتهت مهلة الانتظار من OmniVoice؛ حاول مرة أخرى") from exc
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("OmniVoice clone request failed")
        message = str(exc).lower()
        if "queue" in message or "zerogpu" in message or "quota" in message:
            raise HTTPException(status_code=503, detail="OmniVoice مشغول أو انتهت الحصة المجانية مؤقتاً؛ انتظر ثم أعد المحاولة") from exc
        raise HTTPException(status_code=502, detail="تعذر إنشاء الصوت من OmniVoice؛ تحقق من التسجيل والنص ثم حاول مجدداً") from exc

    return Response(
        content=generated,
        media_type="audio/wav",
        headers={
            "Content-Disposition": 'attachment; filename="somalitts-cloned-voice.wav"',
            "X-OmniVoice-Status": provider_status[:100],
        },
    )


# ============================================================
# EGYPTIAN ARABIC TTS — VOICETUT / HASSAN
# ============================================================

@app.post("/api/v1/egyptian-tts")
async def egyptian_tts(
    request: Request,
    text: str = Form(...),
    speed: float = Form(0.95),
):
    """Generate Egyptian Arabic with VoiceTut's Hassan voice and return MP3."""

    text = text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="اكتب النص المصري أولاً")
    if len(text) > 12000:
        raise HTTPException(
            status_code=413,
            detail="النص طويل جداً؛ الحد الأقصى لصوت حسن هو 12,000 حرف",
        )

    retry_after = _rate_limiter.check(_client_key(request))
    if retry_after is not None:
        raise HTTPException(
            status_code=429,
            detail="تم تجاوز حد الطلبات مؤقتاً؛ حاول لاحقاً",
            headers={"Retry-After": str(max(1, int(retry_after + 0.999)))},
        )

    acquired = False
    try:
        try:
            await asyncio.wait_for(
                _synthesis_semaphore.acquire(),
                timeout=CONCURRENCY_WAIT_SECONDS,
            )
            acquired = True
        except asyncio.TimeoutError as exc:
            raise HTTPException(
                status_code=503,
                detail="خدمة الصوت مشغولة حالياً؛ حاول بعد قليل",
                headers={"Retry-After": "5"},
            ) from exc

        wav_audio = await asyncio.wait_for(
            asyncio.to_thread(generate_hassan_wav, text, speed),
            timeout=900,
        )
        mp3_audio = await audio_pipeline.process(wav_audio)
        if not mp3_audio:
            raise AudioProcessingError("VoiceTut MP3 output is empty")

    except HTTPException:
        raise
    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail="استغرق توليد الصوت وقتاً أطول من المسموح؛ جرّب نصاً أقصر",
        ) from exc
    except VoiceTutError as exc:
        logger.warning("VoiceTut request failed: %s", str(exc)[:300])
        raise HTTPException(
            status_code=503,
            detail="محرك VoiceTut غير متاح أو مزدحم حالياً؛ حاول مرة أخرى لاحقاً",
        ) from exc
    except AudioProcessingError as exc:
        logger.exception("VoiceTut audio conversion failed")
        raise HTTPException(
            status_code=502,
            detail="تم توليد الصوت لكن تعذر تحويله إلى MP3",
        ) from exc
    except Exception as exc:
        logger.exception("VoiceTut inference request failed")
        raise HTTPException(
            status_code=502,
            detail="تعذر الاتصال بمحرك VoiceTut؛ قد تكون مساحة Hugging Face متوقفة أو في طابور الانتظار",
        ) from exc
    finally:
        if acquired:
            _synthesis_semaphore.release()

    return Response(
        content=mp3_audio,
        media_type="audio/mpeg",
        headers={
            "Content-Disposition": 'attachment; filename="somalitts-hassan-egyptian.mp3"',
            "X-TTS-Provider": "VoiceTut-TTS",
            "X-TTS-Voice": "Hassan",
        },
    )


# ============================================================
# TEXT TO SPEECH
# ============================================================

@app.post("/tts")
async def generate(
    request: Request,
    text: str = Form(...),
    gender: str = Form("male"),
):

    # --------------------------------------------------------
    # INPUT VALIDATION
    # --------------------------------------------------------

    if not text.strip():
        raise HTTPException(
            status_code=422,
            detail="Text must not be empty",
        )

    if len(text) > MAX_TEXT_LENGTH:
        raise HTTPException(
            status_code=413,
            detail="Text must not exceed 100,000 characters",
        )

    voice_id = VOICES.get(
        gender.strip().lower()
    )

    if voice_id is None:
        raise HTTPException(
            status_code=422,
            detail="Gender must be male or female",
        )

    # --------------------------------------------------------
    # RATE LIMITING
    # --------------------------------------------------------

    retry_after = _rate_limiter.check(
        _client_key(request)
    )

    if retry_after is not None:
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded",
            headers={
                "Retry-After": str(
                    max(1, int(retry_after + 0.999))
                )
            },
        )

    # --------------------------------------------------------
    # SYNTHESIS AND AUDIO PROCESSING
    # --------------------------------------------------------

    acquired = False

    try:

        # Acquire a slot for the complete audio operation.

        try:
            await asyncio.wait_for(
                _synthesis_semaphore.acquire(),
                timeout=CONCURRENCY_WAIT_SECONDS,
            )

            acquired = True

        except asyncio.TimeoutError as exc:
            raise HTTPException(
                status_code=503,
                detail="Speech service is temporarily at capacity",
                headers={"Retry-After": "2"},
            ) from exc

        # Step 1: Generate speech.

        audio = await asyncio.wait_for(
            edge_provider.synthesize(
                text,
                voice_id,
            ),
            timeout=REQUEST_TIMEOUT_SECONDS,
        )

        if not audio:
            raise HTTPException(
                status_code=502,
                detail="Speech provider returned empty audio",
            )

        # Step 2: Normalize and encode audio through FFmpeg.

        audio = await audio_pipeline.process(audio)

        if not audio:
            raise AudioProcessingError(
                "Audio pipeline returned empty audio"
            )

    except HTTPException:
        raise

    except asyncio.CancelledError:
        raise

    # --------------------------------------------------------
    # FFMPEG TIMEOUT
    # --------------------------------------------------------

    except AudioProcessingTimeout:
        logger.warning(
            json.dumps(
                {
                    "event": "audio_processing_failure",
                    "category": "timeout",
                    "request_id": request.state.request_id,
                }
            )
        )

        raise HTTPException(
            status_code=504,
            detail="Audio processing timed out",
        )

    # --------------------------------------------------------
    # FFMPEG FAILURE
    # --------------------------------------------------------

    except AudioProcessingError:
        logger.exception(
            json.dumps(
                {
                    "event": "audio_processing_failure",
                    "category": "processing_error",
                    "request_id": request.state.request_id,
                }
            )
        )

        raise HTTPException(
            status_code=502,
            detail="Generated audio could not be processed",
        )

    # --------------------------------------------------------
    # PROVIDER TIMEOUT
    # --------------------------------------------------------

    except (TimeoutError, asyncio.TimeoutError):
        logger.warning(
            json.dumps(
                {
                    "event": "provider_failure",
                    "provider": edge_provider.provider_id,
                    "category": "timeout",
                    "request_id": request.state.request_id,
                }
            )
        )

        raise HTTPException(
            status_code=504,
            detail="Speech generation timed out",
        )

    # --------------------------------------------------------
    # PROVIDER FAILURE
    # --------------------------------------------------------

    except Exception as exc:

        category = (
            "connection"
            if isinstance(exc, (ConnectionError, OSError))
            else "provider_error"
        )

        logger.warning(
            json.dumps(
                {
                    "event": "provider_failure",
                    "provider": edge_provider.provider_id,
                    "category": category,
                    "request_id": request.state.request_id,
                }
            )
        )

        raise HTTPException(
            status_code=502,
            detail="Speech provider failed to generate audio",
        )

    finally:

        if acquired:
            _synthesis_semaphore.release()

    # --------------------------------------------------------
    # AUDIO RESPONSE
    # --------------------------------------------------------

    return Response(
        content=audio,
        media_type="audio/mpeg",
        headers={
            "Content-Disposition": (
                'attachment; filename="somali_voice.mp3"'
            )
        },
    )
