# Qwen Audio

Speech understanding, generation and interaction research from Alibaba.
The [Qwen Audio homepage](https://qwenaudio.github.io/) introduces the Qwen-Audio
series and connects each project to its demonstrations and research materials.

## Qwen-Audio Series

| Project | Focus | Project page |
| --- | --- | --- |
| Qwen-Audio-Jev | Audio choices, yes/no judgments and ratings, with full-clip and streaming demos | [Explore Jev](https://qwenaudio.github.io/qwen-audio-jev/) |
| Qwen-Audio-3.1-ASR | Multilingual ASR, non-streaming speaker diarization (Flash and Next), and general audio understanding (Next) | [Explore ASR 3.1](https://qwenaudio.github.io/qwen-audio-3.1-asr/) |
| Qwen-Audio-3.1-Realtime | Spoken reasoning, tool use and natural voice interaction | [Explore Realtime](https://qwenaudio.github.io/qwen-audio-3.1-realtime/) |
| Qwen-Audio-3.0-ASR | Multilingual and dialect recognition, streaming, contextual recognition and hotwords | [Explore ASR](https://qwenaudio.github.io/qwen-audio-3.0-asr/) |
| Qwen-Audio-3.0-TTS | Controllable speech synthesis, cross-lingual voice cloning and long-form generation | [Explore TTS](https://qwenaudio.github.io/qwen-audio-3.0-tts/) |

Jev's [full-clip demos](https://qwenaudio.github.io/qwen-audio-jev/#full-clip-demos)
pair each recording with a question and a recorded decision. The
[streaming demos](https://qwenaudio.github.io/qwen-audio-jev/#streaming) replay
how Jev-Tiny's predictions change as more audio arrives.
To make a decision on your own GPU, [classify an instrument with FunASR and Jev-Tiny](https://github.com/modelscope/FunASR/blob/main/examples/qwen_audio_jev/README.md)
and write the answer to `decision.json`.

The Realtime page also presents a separate
persistent voice-agent runtime extension, not native model memory. Project
pages include recorded demonstrations; refer to each project for model
availability and licensing.

## More Projects

| Project | Project page |
| --- | --- |
| SenseVoice & CosyVoice (original FunAudioLLM project) | https://qwenaudio.github.io/sensevoice-cosyvoice/ |
| CosyVoice 2 | https://qwenaudio.github.io/cosyvoice2/ |
| CosyVoice 3 | https://qwenaudio.github.io/cosyvoice3/ |
| MinMo | https://qwenaudio.github.io/minmo/ |
| InspireMusic | https://qwenaudio.github.io/inspiremusic/ |
| Fun-ASR | https://qwenaudio.github.io/funasr/ |
| Fun-Audio-Chat | https://qwenaudio.github.io/funaudiochat/ |

## Site Structure

- `index.html` and `hub/`: bilingual Qwen Audio project directory.
- `qwen-audio-jev/`, `qwen-audio-3.1-asr/` and `qwen-audio-3.1-realtime/`: featured project pages.
- `qwen-audio-3.0-asr/` and `qwen-audio-3.0-tts/`: retained 3.0 project pages.
- `sensevoice-cosyvoice/index.html`: the original SenseVoice & CosyVoice page.
- Other project directories retain their existing pages and URLs.
- Shared original-page assets remain in `audios/`, `pics/`, `css/` and `pdf/`.
  The moved page uses the site root as its asset base; its contents links point
  directly to its new URL. Previously shared root fragment links are forwarded
  to the corresponding original project section.

The site is static and published with GitHub Pages. No build step is required.
For local preview, serve this directory as the web root, for example with
`python -m http.server 8000`.
