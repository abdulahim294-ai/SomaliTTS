# ElevenLabs: 100-feature capability audit for SomaliTTS

> Scope: a curated audit of 100 distinct capabilities across ElevenLabs' voice, Studio, audio, localization, creative and Agents products. This is not a claim that all 100 are free, available through one API, or suitable for SomaliTTS. Status labels describe the current SomaliTTS project, not ElevenLabs plan entitlements.

**Status key**
- `IN`: already present in SomaliTTS.
- `ADDED`: added in the storage/long-form repair release.
- `NEXT`: relevant candidate for a future implementation using the current free/local stack where possible.
- `EXTERNAL`: requires a compatible external model/API, credentials, credits, or a separate product surface; do not silently enable or bill for it.
- `OUT`: belongs to image/video generation or voice-agent infrastructure rather than the current TTS studio.

## 1. Voices and speech generation (1–20)
1. Text-to-speech generation — `IN`
2. Multilingual speech generation — `IN`
3. Language and dialect selection — `IN`
4. Voice selection by gender — `IN` (catalogued male/female voices)
5. Voice library search by accent and use case — `NEXT`
6. Voice sample preview before selection — `NEXT`
7. Instant voice cloning from a reference recording — `IN` (OmniVoice conditioning)
8. Professional fine-tuned voice cloning — `EXTERNAL`
9. Text-prompt voice design — `EXTERNAL`
10. Multiple saved voice profiles — `IN`
11. Per-voice profile naming — `IN`
12. Per-voice avatar image — `IN`
13. Voice stability control — `EXTERNAL` (not exposed by current engines)
14. Voice similarity control — `EXTERNAL`
15. Style exaggeration control — `EXTERNAL`
16. Speaker-boost control — `EXTERNAL`
17. Speech speed control — `IN`
18. Pitch control — `IN` for Microsoft Neural; not supported by current OmniVoice route
19. Output loudness control — `IN`
20. Delivery/emotion direction — `IN` as OmniVoice prompt guidance; approximate for standard Neural voices

## 2. Script and narration workflow (21–40)
21. Script text editor — `IN`
22. Arabic RTL and automatic text direction — `IN`
23. Text cleaning and whitespace normalization — `IN`
24. Paragraph and pause formatting — `IN`
25. Personal pronunciation dictionary — `IN` (browser-local rules)
26. Word and character counts — `IN`
27. Estimated narration duration — `IN`
28. Long-script character limit and validation — `IN`
29. Named generation jobs — `IN`
30. Long-form generation split into sequential chunks — `ADDED` for Microsoft Neural; OmniVoice already chunks
31. Per-chunk progress feedback — `ADDED` for Microsoft Neural
32. Per-chunk response validation — `ADDED` for Microsoft Neural
33. Seamless chunk crossfading — `IN` in the WAV assembly path
34. Paragraph-level voice assignment — `NEXT`
35. Multi-speaker dialogue script — `EXTERNAL` / future engine integration
36. Inline acting tags such as whisper/laugh/cry — `EXTERNAL` (model-dependent)
37. Actor Mode using a reference performance — `EXTERNAL`
38. Paragraph locking to protect approved narration — `NEXT`
39. Generation history with restore of previous takes — `NEXT`
40. Chapter-based long-form projects — `NEXT`

## 3. Audio preview, export and library (41–60)
41. In-browser audio preview — `IN`
42. Preview playback-rate control — `IN`
43. Download generated audio — `IN`
44. MP3 output for single-part Microsoft Neural output — `IN`
45. WAV output for stitched/clone audio — `IN`
46. Private generated-audio storage — `IN`
47. Private voice-sample storage — `IN`
48. User-scoped database records — `IN`
49. Row-level security ownership checks — `IN`
50. Signed playback URLs — `IN`
51. Rename saved voice profiles — `IN`
52. Delete a saved voice profile and its sample — `IN`
53. Delete generated recordings — `IN`
54. Audio metadata and file-size tracking — `IN`
55. Stable ASCII-only storage object keys — `ADDED`
56. Human-readable Unicode titles retained separately — `ADDED`
57. Search/filter recording library — `NEXT`
58. Sort recordings by date, voice, or language — `NEXT`
59. Duplicate a generation as a new take — `NEXT`
60. Export all project takes as a ZIP — `NEXT`

## 4. Audio enhancement and transformation (61–75)
61. Voice changer / speech-to-speech conversion — `EXTERNAL`
62. Preserve original emotional delivery during voice conversion — `EXTERNAL`
63. Background-noise removal / voice isolation — `EXTERNAL`
64. Speech correction by editing text and regenerating only the changed part — `EXTERNAL`
65. Audio trimming — `NEXT`
66. Silence detection and removal — `NEXT`
67. Loudness normalization (LUFS target) — `NEXT`
68. Peak limiting to prevent clipping — `NEXT`
69. Fade-in and fade-out — `NEXT`
70. Adjustable silence between paragraphs — `NEXT`
71. Room reverb and environment effects — `EXTERNAL`
72. Radio/telephone/robot voice filters — `EXTERNAL`
73. Background ambience layering — `EXTERNAL`
74. Audio track mixing and ducking — `EXTERNAL`
75. Stereo/mastering export presets — `NEXT`

## 5. Transcription, alignment and localization (76–88)
76. Speech-to-text transcription — `EXTERNAL`
77. Real-time transcription — `EXTERNAL`
78. Word-level timestamps — `EXTERNAL`
79. Forced alignment between transcript and audio — `EXTERNAL`
80. Subtitle/caption file export — `NEXT` after transcription integration
81. Audio dubbing into another language — `EXTERNAL`
82. Video dubbing into another language — `EXTERNAL`
83. Translation-assisted localization — `EXTERNAL`
84. Preserve speaker identity across dubbed languages — `EXTERNAL`
85. Preserve original emotion/performance during dubbing — `EXTERNAL`
86. Speaker diarization — `EXTERNAL`
87. Pronunciation lexicon upload — `EXTERNAL`; local dictionary already exists
88. Web-page Audio Native player — `OUT` for this standalone creator workflow

## 6. Creative production and automation (89–100)
89. AI music generation — `EXTERNAL`
90. Custom lyrics or instrumental music generation — `EXTERNAL`
91. Text-prompt sound-effect generation — `EXTERNAL`
92. Seamlessly looping sound effects — `EXTERNAL`
93. Video-to-music scoring — `EXTERNAL`
94. Image generation and editing — `OUT`
95. Video generation and editing — `OUT`
96. Lip-sync / talking-avatar generation — `OUT`
97. Multi-track audio/video Studio timeline — `EXTERNAL` / separate editor surface
98. Prompt-driven Studio Agent co-editing — `EXTERNAL` / separate product surface
99. Conversational voice agents with tools and knowledge bases — `OUT`
100. Agent testing, analytics, deployment and phone workflows — `OUT`

## Implementation decision

SomaliTTS should not imitate every ElevenLabs product. Its core product is a low-cost multilingual voice studio for the user's own narration. The immediate release fixes the Unicode storage-key failure and adds chunked Microsoft Neural narration for long scripts. The next best additions are generation history/paragraph locking, better library search, local audio mastering, silence/pause controls, and optional transcription/caption export. Voice changer, isolation, dubbing, music, SFX and agent features should only be integrated after confirming a genuinely free provider or receiving explicit approval for paid API usage.

## Official references
- https://elevenlabs.io/docs/overview/intro
- https://elevenlabs.io/docs/eleven-creative/products/studio
- https://elevenlabs.io/docs/eleven-creative/voices/voice-cloning/
- https://elevenlabs.io/docs/overview/capabilities/voice-changer
- https://elevenlabs.io/docs/api-reference/voices/settings/update
- https://elevenlabs.io/docs/overview/capabilities/voices
- https://elevenlabs.io/api