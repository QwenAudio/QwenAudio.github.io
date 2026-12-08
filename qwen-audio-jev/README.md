# Qwen-Audio-Jev 音频决策演示

先完整解压 ZIP。电脑上用浏览器打开 `index.html`，即可离线试听。右上角“技术报告”链接指向 arXiv，访问报告页面需要联网；包内仍附正式英文报告 PDF。页面展示已记录的预测，运行演示无需安装模型或前端依赖。

想自己做一次判断？[FunASR 乐器判断教程](https://github.com/modelscope/FunASR/blob/main/examples/qwen_audio_jev/README_zh.md)用 Python 和 Jev-Tiny 对一段音乐做十选一，生成 `decision.json`。Tiny 可用 CPU，也可用单张 CUDA GPU；试听本页不需要安装模型。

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

最后一行换成下载的 JSON 的绝对路径。退出码为 0，且返回 `status: VALIDATED`、`question_id: e00128702`，表示官方 CLI 接受了意图识别请求及其本地音频路径。验证不需要 GPU 或权重，不上传音频，也不代表模型已经听过录音。缺文件会以非零状态退出：把原名 WAV 放回 JSON 旁边，再试一次。要得到新的判断，请接着配置下方的原生推理环境；结果不保证与网页上的历史预测完全一致。

<a id="run-funasr"></a>

### 用 FunASR 判断刚下载的录音

不要沿用上一步只装校验工具的环境。按 [FunASR 原生推理环境指南](https://github.com/modelscope/FunASR/blob/295ffdac2e4e91f3d4db9134b7de645ca7068a8b/examples/qwen_audio_jev/README_zh.md#准备一次)准备 x86-64 Linux、Python 3.12、FFmpeg，以及指南所用的 FunASR 和 Jev 源码。**没有显卡就选 Tiny**，使用 CPU 环境和完整的本地 Tiny 权重。若要运行完整版，或希望 Tiny 使用 CUDA，请按单张 BF16 GPU 的步骤配置。在集群上保留调度器分配的显卡；只有一张卡可见时，`cuda:0` 指的就是这张卡，不一定是宿主机的 0 号卡。下载软件和权重前先取得许可。

将[调用脚本](https://qwenaudio.github.io/qwen-audio-jev/run_funasr.py)保存为 `run_funasr.py`，与 `intent.json`、`intent-0.wav` 放在同一目录。若点击后只看到源代码，可右键选择“链接另存为”。在准备好的环境中进入该目录运行：

```bash
export JEV_CHECKPOINT=/absolute/path/to/your/complete/local/jev-tiny
export JEV_DEVICE=cpu  # Tiny；已按 GPU 步骤配置时改为 cuda:0
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1
python run_funasr.py --device "$JEV_DEVICE" --input intent.json --checkpoint "$JEV_CHECKPOINT"
```

退出码为 0 才读取标准输出最后一行的 JSON；前面可能有 SDK 日志。意图标签在 `decision.answers.e00128702.choice`，不在转写字段 `text`。对这段下载的录音，原版 Tiny 权重 `63057b78` 在没有可见 GPU 的 CPU 环境中离线从 14 项里选出 `address`（Python 3.12.3、PyTorch 2.10.0、Transformers 5.3.0）。此前的单卡测试中，Tiny 和完整版也都选了 `address`。这是一条样本，不是准确率评测，也不是全新安装 CPU 版 PyTorch 的测试。

省略 `--device` 时仍默认使用 CUDA。完整版需要自己的本地权重和足够显存。退出码非零时先核对文件名、权重和设备，不要自动重试。录音不上传；仅在需要保留私有输入及日志来排错时指定 `--work-dir`。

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
