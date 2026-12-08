# SomaliTTS

SomaliTTS is a mobile-first Arabic interface for generating Somali voiceovers with a saved personal voice sample.

## Current web studio

- Static frontend in `web/index.html`, published from the `web/` directory on Netlify.
- Voice cloning runs directly against the public `k2-fsa/OmniVoice` Hugging Face Space using its Gradio API. The browser uploads the reference sample to the Space for inference; Hugging Face queue and ZeroGPU availability determine generation time.
- Supabase Auth provides a per-browser anonymous account. Supabase Storage keeps reference recordings and generated WAV files in private buckets.
- Supabase Database stores voice sample metadata and generated audio history. Row Level Security restricts records and files to the owning account.
- The same saved Somali voice is reused for each new script; generated files can be played, downloaded, and deleted from the private library.

## Supabase setup

The project uses Supabase project `eczhhuhwrxfuzfczycug`.

Required private buckets:
- `voice-samples`
- `generated-audio`

Database tables include `voice_models`, `voice_samples`, and `generated_audio`. SQL migrations are in `supabase/migrations/`.

The frontend uses the Supabase publishable key only. Do not place a service-role key or Hugging Face access token in browser code. Anonymous sign-ins must be enabled in Supabase Auth for first-time browser sessions.

## Hugging Face

- Space: https://huggingface.co/spaces/k2-fsa/OmniVoice
- Repository: https://github.com/k2-fsa/OmniVoice
- Somali is included in the model's language map.
- The Space may sleep, queue requests, or enforce free ZeroGPU limits. A successful UI connection does not guarantee immediate inference availability.
- The repository README and model card contain the current model/weights licensing terms. The integration is intended for personal, non-commercial use unless the applicable model license explicitly permits otherwise.

## Deploy to Netlify

Connect this GitHub repository to the existing Netlify site and use the repository root as the base directory. The included `netlify.toml` publishes `web/` without a build command.

## Legacy API

`app.py` and the FastAPI endpoints remain in the repository for local development and legacy deployments. The current static Netlify studio does not depend on the Render service.

## Privacy

Only upload your own voice or a recording you have permission to use. Reference recordings and generated files are stored in private Supabase buckets, but the reference sample is also transmitted to Hugging Face for voice generation.

## Egyptian Arabic TTS — VoiceTut Hassan

SomaliTTS can optionally generate Egyptian Arabic with the single built-in **Hassan** voice through `POST /api/v1/egyptian-tts`.

- The browser sends the text and speed to the SomaliTTS FastAPI service.
- FastAPI forwards generation requests to the public Hugging Face Space `ahmedffffff/VoiceTut-TTS` using `gradio_client`.
- VoiceTut runs remotely on Hugging Face ZeroGPU; the 2.47 GB model is **not** installed or loaded on the Render web service.
- FastAPI converts the returned WAV to the project's normalized MP3 format using the existing FFmpeg audio pipeline.
- The endpoint accepts form fields `text` and `speed` and limits each request to 12,000 characters. Long text is split into sentence-aware chunks by the adapter.
- Set `VOICETUT_SPACE_ID` only if you need to switch to another compatible VoiceTut Gradio Space. The default is `ahmedffffff/VoiceTut-TTS`.
- If the UI is hosted separately on Cloudflare Pages, set the `somalitts-api-base` meta tag in `web/index.html` to the public FastAPI service URL. The default empty value uses the same origin.

The Hugging Face Space is community-hosted and may queue, pause, or change availability. This is not a guaranteed unlimited API or an SLA-backed service. The original model is Apache-2.0; the Space operator controls the availability of the hosted inference instance.
