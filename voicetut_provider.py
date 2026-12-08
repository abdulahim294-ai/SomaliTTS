"""VoiceTut-TTS adapter for the hosted Egyptian Arabic Gradio Space.

The model is deliberately kept off the Render web service. Render sends a
server-to-server request to a public Hugging Face Space, then normalizes the
returned WAV to MP3 through the existing AudioPipeline.
"""
from __future__ import annotations

import io
import os
import re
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


def _audio_result_to_wav(audio_result: object) -> bytes:
    """Convert Gradio Audio(type='numpy') result into mono PCM WAV bytes."""
    if isinstance(audio_result, dict):
        audio_path = audio_result.get("path") or audio_result.get("name")
        if audio_path:
            path = Path(str(audio_path))
            if path.is_file():
                data = path.read_bytes()
                if data:
                    return data
        raise VoiceTutError("VoiceTut returned an invalid audio file reference")

    if not (
        isinstance(audio_result, (tuple, list))
        and len(audio_result) == 2
        and isinstance(audio_result[0], (int, float))
    ):
        raise VoiceTutError("VoiceTut returned an unsupported audio format")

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
        pcm = (
            np.clip(np.nan_to_num(samples.astype(np.float32)), -1.0, 1.0)
            * 32767.0
        ).astype(np.int16)

    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(int(sample_rate))
        output.writeframes(pcm.tobytes())
    return buffer.getvalue()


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
    client = Client(space_id, hf_token=hf_token, verbose=False)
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
