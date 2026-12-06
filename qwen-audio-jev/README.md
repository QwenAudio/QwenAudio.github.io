# Qwen-Audio-Jev 音频决策演示

先完整解压 ZIP。电脑上用浏览器打开 `index.html`，即可离线试听。右上角“技术报告”链接指向 arXiv，访问报告页面需要联网；包内仍附正式英文报告 PDF。页面展示已记录的预测，运行演示无需安装模型或前端依赖。

想自己做一次判断？[FunASR 乐器判断教程](https://github.com/modelscope/FunASR/blob/main/examples/qwen_audio_jev/README_zh.md)用 Python 和 Jev-Tiny 对一段音乐做十选一，生成 `decision.json`。教程列出了源码、模型权重和 GPU 环境要求；试听本页不需要这些条件。

要在自己的 GPU 上对音频进行推理，可按[官方 vLLM 指南](https://github.com/QwenAudio/Qwen-Audio-Jev/blob/main/docs/vllm.md)安装 FunASR 后端，使用 Jev CLI 或 Python SDK 运行两个模型。

## 不下载权重，先验证一条请求

打开[可下载的 FunASR 请求示例](https://qwenaudio.github.io/qwen-audio-jev/request-examples.html#full-clip-demos)，选择“选择 → 意图识别”。把 **请求 JSON** 和 **WAV** 下载到同一个空文件夹，保留默认文件名。JSON 里是原始问题和 14 个候选意图，不含网页展示的预测。其他整段样本也可以这样导出；说话人验证要保存两段 WAV，顺序分别是参考录音和待比较录音。录音的来源和使用条件见[样本记录](demo-provenance.json)。

在 Linux 上准备 Git 和 Python 3.12，从一个新的工作目录开始。允许下载官方 CLI 源码及 Python 依赖后运行：

```bash
git clone https://github.com/QwenAudio/Qwen-Audio-Jev.git
git -C Qwen-Audio-Jev switch --detach c07c1023a56ac41dc366a75eb93463938246ce96
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install ./Qwen-Audio-Jev
qwen-audio-jev --validate-only --input "/absolute/path/to/downloads/intent.json"
```

最后一行换成下载的 JSON 的绝对路径。退出码为 0，且返回 `status: VALIDATED`、`question_id: e00128702`，表示官方 CLI 接受了意图识别请求及其本地音频路径。验证不需要 GPU 或权重，不上传音频，也不代表模型已经听过录音。缺文件会以非零状态退出：把原名 WAV 放回 JSON 旁边，再试一次。要得到新的判断，请在合适的 GPU 环境按[官方推理指南](https://github.com/QwenAudio/Qwen-Audio-Jev/blob/c07c1023a56ac41dc366a75eb93463938246ce96/README.zh-CN.md)加载获准使用的权重；不保证复现网页上的历史预测数值。

<a id="run-funasr"></a>

### 用 FunASR 判断刚下载的录音

切换到[安装了 FunASR 和 Jev 源码的 GPU 环境](https://github.com/modelscope/FunASR/blob/694a931c2080a94f5f65b795f979899f64d8ded1/examples/qwen_audio_jev/README_zh.md)，不要沿用上一步只装校验工具的环境。需要 Linux、Python 3.12、FFmpeg、CUDA 版 PyTorch 和一张获分配的支持 BF16 的显卡。把[调用脚本](run_funasr.py)、`intent.json` 和 `intent-0.wav` 放在同一目录，在该目录运行：

```bash
export JEV_CHECKPOINT=/absolute/path/to/your/complete/local/jev-tiny
export CUDA_VISIBLE_DEVICES=0  # 将 0 换成分配给你的显卡编号
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
python run_funasr.py --input intent.json --checkpoint "$JEV_CHECKPOINT"
```

退出码为 0 才读取标准输出最后一行的 JSON；前面可能有 SDK 日志。意图标签在 `decision.answers.e00128702.choice`，不在转写字段 `text`。在一张 L20Z 上分开运行，Tiny 和完整 Jev 对这段录音都选了 `address`；这不是准确率评测。切换完整模型需要它自己的本地权重和足够显存。退出码非零时先核对文件名、权重和设备，不要自动重试。录音不上传；仅在需要保留私有输入及日志来排错时指定 `--work-dir`。

其他整段样本见[如何读 Jev 的判断结果](decision-fields.md#chinese)：二元判断的概率不能直接当布尔值，评分的等级索引也不是五分制分数。

## 手机预览

1. 让电脑和手机连接同一 Wi-Fi，在解压后的 `qwen-audio-jev-demo` 文件夹中打开终端。
2. 使用 Python 3 启动预览。macOS 或 Linux 运行 `python3 preview-server.py --lan`，Windows 运行 `py -3 preview-server.py --lan`。
3. 在手机浏览器打开终端打印的 Wi-Fi 地址。如果系统只显示电脑本机地址，请使用电脑的局域网 IPv4 地址和端口 8000，例如 `http://192.168.1.20:8000/`。预览期间保持终端开启，结束后按 Ctrl+C。

也可以把整个目录部署到静态站点，通过同一网址在电脑和手机上访问。保留文件名和目录层级，媒体服务应支持 HTTP 字节范围请求，方便手机播放器拖动进度。

## 页面与数据

主导航为“项目概览”“模型家族”“效果演示”。“听完音频，做出决策”和“边听边判断”是“效果演示”下的两个子部分，保留流式片段的播放与时间轴联动。

| 文件 | 内容 |
| --- | --- |
| `index.html`、`styles.css`、`language.js` | 中英文页面、语言切换、模型版本说明和响应式布局 |
| `tour.js` | 首页四幕动画。选择、判断、评分引用 Qwen-Audio-3.1-Jev 样本，流式一幕回放 Qwen-Audio-3.1-Jev-Tiny 的语音活动预测 |
| `app.js` | 完整音频的候选分布、逐帧预测和播放联动 |
| `sample-language.js` | 演示问题、候选项和结果的中文译文 |
| `assets/tour-waveforms.js` | 首页样本从 WAV 每 40 毫秒提取的波形包络，供滚动窗口和试听共用 |
| `demo-data.js`、`demo-provenance.json` | 10 个 Qwen-Audio-3.1-Jev 演示、样本标识、原始预测与来源 |
| `stream-data.js` | 2 个 Qwen-Audio-3.1-Jev-Tiny 演示的音频路径、决策时刻、参考标签和概率 |
| `audio/` | 13 个 WAV 文件，覆盖全部 12 个演示；说话人验证有两段录音 |
| `assets/logo.svg` | 来自指定 3.1 参考素材目录的品牌标志 |
| `assets/Qwen-Audio-Jev-English.pdf` | 正式英文技术报告，也是页面模型参数和基准评测的来源 |

## 版本口径

模型介绍采用技术报告的架构说明。Qwen-Audio-3.1-Jev-Tiny 基准评测已与更新后的报告同步。MMAU 仅展示 Full 成绩，合并 Test Mini 与经官方服务评分的 Test。技术报告仅保留右上角 arXiv 入口。

本次只刷新基准测试指标，Qwen-Audio-3.1-Jev 和 Qwen-Audio-3.1-Jev-Tiny 演示样例、录音及预测均保持原样。流式样例的记录间隔为 160 ms。Score 的整段音质案例使用 1–5 级投影，流式 SNR 案例输出 0–9 的期望等级。

意图识别、方言识别、Clotho-AQA 和 Smart Turn v3.2 的原始录音来自“四个 Demo 音频补充”包，可用该包的 `audio-recovery-manifest.json` 核对样本 ID 和文件校验值。
