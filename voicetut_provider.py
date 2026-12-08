"""VoiceTut-TTS adapter for the hosted Egyptian Arabic Gradio Space.

The model is deliberately kept off the Render web service. Render sends a
server-to-server request to a public Hugging Face Space, then normalizes the
returned WAV to MP3 through the existing AudioPipeline.
"""
from __future__ import annotations

import base64
import io
import os
import re
import subprocess
import urllib.request
import wave
from pathlib import Path
from typing import Iterable

import numpy as np
from gradio_client import Client


DEFAULT_SPACE_ID = "ahmedffffff/VoiceTut-TTS"
DEFAULT_SPEAKER = "Hassan"
DEFAULT_LANGUAGE = "العربية (Egyptian)"
MAX_CHUNK_CHARS = 850


class VoiceTutError(RuntimeError):
    """Raised when the hosted VoiceTut inference request fails."""


def _split_text(text: str, limit: int = MAX_CHUNK_CHARS) -> list[str]:
    """Split narration at sentence/word boundaries for per-request GPU limits."""
    sentences = [
        part.strip()
        for part in re.split(r"(?<=[.!?؟۔])\s+|\n+", text)
        if part.strip()
    ]
    if not sentences:
        sentences = [text.strip()]

    chunks: list[str] = []
    current = ""

    for sentence in sentences:
        while len(sentence) > limit:
            cut = sentence.rfind(" ", 0, limit + 1)
            if cut < int(limit * 0.55):
                cut = limit
            piece, sentence = sentence[:cut].strip(), sentence[cut:].strip()
            if piece:
                if current:
                    chunks.append(current)
                    current = ""
                chunks.append(piece)

        candidate = f"{current} {sentence}".strip()
        if current and len(candidate) > limit:
            chunks.append(current)
            current = sentence
        else:
            current = candidate

    if current:
        chunks.append(current)

    return chunks


def _read_gradio_audio_file(audio_result: object) -> bytes | None:
    """Read Gradio FileData variants returned by different gradio_client versions."""
    if isinstance(audio_result, dict):
        # Gradio 4/5 FileData: path is usually downloaded locally; url may be remote.
        for key in ("path", "name"):
            value = audio_result.get(key)
            if value:
                candidate = Path(str(value))
                if candidate.is_file():
                    data = candidate.read_bytes()
                    if data:
                        return data
                if str(value).startswith(("http://", "https://")):
                    try:
                        with urllib.request.urlopen(str(value), timeout=90) as response:
                            data = response.read()
                        if data:
                            return data
                    except Exception as exc:
                        raise VoiceTutError("تعذر تنزيل ملف الصوت من VoiceTut: " + str(exc)[:180]) from exc

        url = audio_result.get("url")
        if url:
            try:
                with urllib.request.urlopen(str(url), timeout=90) as response:
                    data = response.read()
                if data:
                    return data
            except Exception as exc:
                raise VoiceTutError("تعذر تنزيل ملف الصوت من VoiceTut: " + str(exc)[:180]) from exc

        encoded = audio_result.get("data")
        if encoded:
            try:
                return base64.b64decode(encoded)
            except Exception:
                pass

        # Some wrappers nest the actual Audio/FileData object.
        for key in ("audio", "file", "value"):
            if audio_result.get(key) is not None:
                data = _read_gradio_audio_file(audio_result[key])
                if data:
                    return data

    if isinstance(audio_result, (str, os.PathLike)):
        value = str(audio_result)
        path = Path(value)
        if path.is_file():
            return path.read_bytes()
        if value.startswith(("http://", "https://")):
            try:
                with urllib.request.urlopen(value, timeout=90) as response:
                    return response.read()
            except Exception as exc:
                raise VoiceTutError("تعذر تنزيل ملف الصوت من VoiceTut: " + str(exc)[:180]) from exc

    # gradio_client may expose FileData as a typed object rather than a dict.
    for attr in ("path", "name", "url"):
        value = getattr(audio_result, attr, None)
        if value:
            data = _read_gradio_audio_file(value)
            if data:
                return data
    return None


def _ensure_pcm_wav(data: bytes) -> bytes:
    """Normalize WAV/MP3/other Gradio audio files to mono PCM WAV."""
    if data.startswith(b"RIFF") and data[8:12] == b"WAVE":
        return data

    # Gradio Audio(type='numpy') is expected to return (sample_rate, ndarray),
    # but some Gradio Client versions serialize it as a FileData audio file.
    try:
        converted = subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0",
             "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", "-f", "wav", "pipe:1"],
            input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            check=True, timeout=120,
        ).stdout
        if converted.startswith(b"RIFF") and converted[8:12] == b"WAVE":
            return converted
    except Exception as exc:
        detail = getattr(exc, "stderr", b"")
        if isinstance(detail, bytes):
            detail = detail.decode("utf-8", "replace")
        raise VoiceTutError(
            "VoiceTut أعاد ملفاً صوتياً لكن تعذر تحويله إلى WAV: " + str(detail or exc)[:180]
        ) from exc
    raise VoiceTutError("VoiceTut returned an empty or unsupported audio file")


def _audio_result_to_wav(audio_result: object) -> bytes:
    """Normalize Gradio Audio output across tuple, filepath and FileData formats."""
    # Gradio Audio(type='numpy') tuple: (sample_rate, waveform).
    if (
        isinstance(audio_result, (tuple, list))
        and len(audio_result) == 2
        and isinstance(audio_result[0], (int, float))
    ):
        sample_rate, samples = audio_result
        if not sample_rate or not isinstance(samples, np.ndarray) or samples.size == 0:
            raise VoiceTutError("VoiceTut returned empty audio")
        samples = np.asarray(samples)
        if samples.ndim == 2:
            if samples.shape[0] <= 2 and samples.shape[1] > 2:
                samples = samples.T
            samples = samples.mean(axis=1)
        if samples.ndim != 1:
            raise VoiceTutError("VoiceTut returned an unsupported audio shape")
        if np.issubdtype(samples.dtype, np.integer):
            pcm = np.clip(samples, -32768, 32767).astype(np.int16)
        else:
            pcm = (np.clip(np.nan_to_num(samples.astype(np.float32)), -1.0, 1.0) * 32767.0).astype(np.int16)
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as output:
            output.setnchannels(1)
            output.setsampwidth(2)
            output.setframerate(int(sample_rate))
            output.writeframes(pcm.tobytes())
        return buffer.getvalue()

    data = _read_gradio_audio_file(audio_result)
    if data:
        return _ensure_pcm_wav(data)

    # Some client versions wrap the callback outputs as a list. If the first
    # value is the audio payload, accept it without mistaking the metrics string.
    if isinstance(audio_result, (tuple, list)):
        for item in audio_result:
            data = _read_gradio_audio_file(item)
            if data:
                return _ensure_pcm_wav(data)

    kind = type(audio_result).__name__
    keys = list(audio_result.keys()) if isinstance(audio_result, dict) else []
    raise VoiceTutError(
        f"VoiceTut returned an unsupported audio format ({kind}; keys={keys[:8]})"
    )

def _join_wav_files(wav_files: Iterable[bytes]) -> bytes:
    """Join same-format PCM WAV chunks without introducing transcoding loss."""
    params = None
    frames: list[bytes] = []

    for wav_bytes in wav_files:
        with wave.open(io.BytesIO(wav_bytes), "rb") as source:
            current = source.getparams()
            if params is None:
                params = current
            elif (
                current.nchannels != params.nchannels
                or current.sampwidth != params.sampwidth
                or current.framerate != params.framerate
                or current.comptype != params.comptype
            ):
                raise VoiceTutError("VoiceTut returned incompatible audio chunks")
            frames.append(source.readframes(source.getnframes()))

    if not params or not frames:
        raise VoiceTutError("VoiceTut did not return any audio")

    output_buffer = io.BytesIO()
    with wave.open(output_buffer, "wb") as output:
        output.setparams(params)
        output.writeframes(b"".join(frames))
    return output_buffer.getvalue()


def generate_hassan_wav(text: str, speed: float = 0.95) -> bytes:
    """Generate Egyptian Arabic speech with the single built-in Hassan voice."""
    space_id = os.getenv("VOICETUT_SPACE_ID", DEFAULT_SPACE_ID).strip()
    if not space_id:
        raise VoiceTutError("VOICETUT_SPACE_ID is not configured")

    speed = min(max(float(speed), 0.5), 2.0)
    # An authenticated Hugging Face account receives its own ZeroGPU quota.
    # Keep this token in Render environment variables only; never in browser code.
    hf_token = os.getenv("HF_TOKEN", "").strip() or None
    client = Client(space_id, token=hf_token, verbose=False)
    wav_chunks: list[bytes] = []

    for part in _split_text(text):
        # The Space's Gradio callback is named run_b_oneshot. Its first output
        # is a Gradio Audio(type='numpy') tuple: (sample_rate, waveform).
        try:
            result = client.predict(
                DEFAULT_SPEAKER,
                part,
                DEFAULT_LANGUAGE,
                32,
                2.5,
                speed,
                True,
                api_name="/run_b_oneshot",
            )
        except Exception as exc:
            message = str(exc)
            if "ZeroGPU quota" in message or "quota" in message.lower():
                if not hf_token:
                    raise VoiceTutError(
                        "انتهت حصة Hugging Face ZeroGPU المجانية لهذه الجلسة. "
                        "لإكمال توليد النصوص الطويلة، أضف HF_TOKEN من حساب Hugging Face "
                        "إلى Environment في Render، ثم أعد المحاولة بعد إعادة النشر."
                    ) from exc
                raise VoiceTutError(
                    "حصة ZeroGPU المرتبطة بحساب Hugging Face المستخدم غير كافية حالياً. "
                    "انتظر تجدد الحصة أو استخدم مساحة/حساباً آخر لديه حصة متاحة."
                ) from exc
            raise VoiceTutError(
                "فشل طلب التوليد من مساحة VoiceTut: " + message[:240]
            ) from exc
        audio_result = result[0] if isinstance(result, (tuple, list)) else result
        wav_chunks.append(_audio_result_to_wav(audio_result))

    return _join_wav_files(wav_chunks)
