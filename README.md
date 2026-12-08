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

Jev's [full-clip demos](https://qwenaudio.github.io/qwen-audio-jev/request-examples.html#full-clip-demos)
pair each recording with a question and a recorded decision. The
[streaming demos](https://qwenaudio.github.io/qwen-audio-jev/request-examples.html#streaming) replay
how Jev-Tiny's predictions change as more audio arrives.
To make a decision locally on CPU or GPU, [classify an instrument with FunASR and Jev-Tiny](https://github.com/modelscope/FunASR/blob/main/examples/qwen_audio_jev/README.md)
and write the answer to `decision.json`.

**Try a request from the page before downloading weights.** In the
[full-clip demos](https://qwenaudio.github.io/qwen-audio-jev/request-examples.html#full-clip-demos),
select **Choice → Intent recognition**. Download **Request JSON** and **WAV**
to the same empty folder; keep the suggested filenames. The JSON contains
the original question and 14 options, not the recorded answer. Other full-clip
cases work the same way; for speaker verification keep both WAV files.
See the [sample sources and terms](qwen-audio-jev/demo-provenance.json).

On Linux with Git and Python 3.12, start in a new directory. With permission
to download the official CLI and its Python dependencies:

```bash
git clone https://github.com/QwenAudio/Qwen-Audio-Jev.git
git -C Qwen-Audio-Jev switch --detach c07c1023a56ac41dc366a75eb93463938246ce96
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install ./Qwen-Audio-Jev
qwen-audio-jev --validate-only --input "/absolute/path/to/downloads/intent.json"
```

Replace the last path with your JSON file. Exit 0 and `status: VALIDATED`
with `question_id: e00128702` confirm that the intent request and its local
audio path were accepted. No weights, GPU, audio upload or inference are
involved. A missing file exits nonzero: put the original WAV beside the JSON
and keep its name before retrying. To obtain a new decision, use the
native inference setup below. A recorded prediction is not a guarantee of
identical output.

<a id="run-funasr"></a>

**Run that same recording through FunASR.** Switch from the small CLI-check
environment to the [FunASR native runner setup](https://github.com/modelscope/FunASR/blob/295ffdac2e4e91f3d4db9134b7de645ca7068a8b/examples/qwen_audio_jev/README.md#prepare-the-environment-and-checkpoint)
(x86-64 Linux, Python 3.12, FFmpeg and the linked FunASR and Jev source versions).
**No GPU? Use Jev-Tiny**, the CPU setup and its complete local checkpoint.
For full Jev, or Tiny on CUDA, follow the single BF16 GPU setup instead.
On a cluster, keep the GPU selection made by your scheduler. With one GPU
visible, `cuda:0` names that allocated device, not necessarily host GPU 0.
Obtain permission before downloading dependencies or weights. Save the
[Python script](https://qwenaudio.github.io/qwen-audio-jev/run_funasr.py) as
`run_funasr.py` in the folder with `intent.json` and `intent-0.wav`. If the browser
shows the source instead of downloading it, use **Save link as**. From that folder:

```bash
export JEV_CHECKPOINT=/absolute/path/to/your/complete/local/jev-tiny
export JEV_DEVICE=cpu  # Tiny; use cuda:0 if you followed the GPU setup
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
python run_funasr.py --device "$JEV_DEVICE" --input intent.json --checkpoint "$JEV_CHECKPOINT"
```

On exit 0, the last stdout line is JSON. Read
`decision.answers.e00128702.choice`, not an ASR `text` field. Other stdout
lines can be SDK diagnostics. On this downloaded clip, Tiny chose `address`
from 14 options on CPU with no visible GPU (Python 3.12.3, PyTorch 2.10.0,
Transformers 5.3.0, original Tiny snapshot `63057b78`, offline). Earlier
single-GPU runs of Tiny and full Jev also chose `address`. This is one
example, not an accuracy measurement or a clean CPU-wheel install.
Omitting `--device` still selects CUDA. For full Jev use its own checkpoint and sufficient
GPU memory. Treat a nonzero exit as failure: check the input filenames,
checkpoint and device before retrying. No recording is uploaded. Omit
`--work-dir` unless you need to retain private worker inputs and logs.
For other full-clip cases, see [how to read a Jev decision](qwen-audio-jev/decision-fields.md#english):
a yes/no probability is not a Boolean, and a level index is not a rating out of five.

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
