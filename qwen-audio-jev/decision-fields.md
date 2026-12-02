# Read a Jev decision / 如何读 Jev 的判断结果

[中文](#chinese) · [English](#english)

<a id="chinese"></a>

## 同一段录音，为什么会有三个分数？

[演示页](https://qwenaudio.github.io/qwen-audio-jev/#full-clip-demos)的三个音质案例用的是同一个 WAV。整体音质问“听起来怎么样”，噪声问“背景噪声对听感影响多大”，断续感问“声音连不连贯”。只换问题，预测就可以不同。这里五分都表示听感好；噪声质量得分高，并不表示噪声大。

先完成[本地 FunASR 环境和权重准备](README.md#run-funasr)。在演示页选“评分”下的噪声案例，把请求 JSON 和 WAV 按原名放在调用脚本旁。在同一环境和目录运行：

```bash
python run_funasr.py --input noise.json --checkpoint "$JEV_CHECKPOINT"
```

退出码为 0 才读标准输出最后一行 JSON。用输入的 `question_id` 找到 `decision.answers[question_id]`，再看该对象的 `type`：

| 类型 | 读哪个字段 | 怎么解释 |
| --- | --- | --- |
| `choice` | `choice` | 选中的候选项；`probabilities` 的键是原始候选项，不是翻译。 |
| `noul` | `noul` | 请求中“true”选项的概率。演示页以 `>= 0.5` 选 true，否则选 false。不要用 `bool(noul)`：0.1 也是非零值。 |
| `score` | `mapped_score` | 本例按请求的 `score_values: [1,2,3,4,5]` 对五档概率加权。另一个字段 `score` 用 0–4 的索引加权。其他量表按各自的映射解释，不要一律加一。 |

本例的键是 `e00105742`。Tiny 在一张 L20Z 上给出 `score` 约 2.54，`mapped_score` 约 3.54，应显示 **3.54 / 5**。同一次验证中，这段录音的整体听感是 4.01 / 5，断续感是 3.41 / 5。这些是模型对一段样本的预测，不是人工评分、准确率或验收阈值。

<a id="english"></a>

## Why does one recording get three ratings?

The three quality cases in the [demo](https://qwenaudio.github.io/qwen-audio-jev/#full-clip-demos) use the same WAV. One question asks how the speech sounds overall; the others ask about noise and interruptions. A high rating always means better perceived quality in these examples. A high noise-quality rating does **not** mean the noise is loud.

Complete the [local FunASR setup](../README.md#run-funasr). Select **Score → Noise quality**, then place the request JSON and WAV beside the runner, keeping their filenames. In the same environment and directory, run:

```bash
python run_funasr.py --input noise.json --checkpoint "$JEV_CHECKPOINT"
```

Only on exit 0, parse the last stdout line as JSON. Use the input's `question_id` to look up `decision.answers[question_id]`. Read the field for that answer's `type`:

| Type | Field | Meaning |
| --- | --- | --- |
| `choice` | `choice` | The selected option. Keys in `probabilities` are the original options, not translations. |
| `noul` | `noul` | Probability of the request's true option. The demo selects true at `>= 0.5`, false otherwise. Do not cast it to Boolean: even 0.1 is nonzero. |
| `score` | `mapped_score` | In this request the five probabilities weight `score_values: [1,2,3,4,5]`. The separate `score` weights level indices 0–4. Use the request's actual mapping on other scales; do not always add one. |

Here the question ID is `e00105742`. On one L20Z, Tiny returned a `score` of about 2.54 and a `mapped_score` of about 3.54: display **3.54 / 5**. The same recording scored 4.01 / 5 for overall quality and 3.41 / 5 for continuity in this run. These are predictions for one example, not listener ratings, accuracy measurements or required outputs.

[Sample provenance / 样本来源](demo-provenance.json) · [Official response protocol / 官方输出定义](https://github.com/QwenAudio/Qwen-Audio-Jev/blob/6a5246874a010df93e73d8fc7df408961f99225a/src/qwen_audio_jev/protocol.py)
