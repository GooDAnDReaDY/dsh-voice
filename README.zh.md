# 📦 @goodandready/dsh-voice

<div align="center">

<h3>DeepSeek Harness 零延迟流式语音听写与多服务商对讲输入插件</h3>

<p align="center">
  <a href="https://www.npmjs.com/package/@goodandready/dsh-voice"><img src="https://img.shields.io/npm/v/@goodandready/dsh-voice.svg?style=for-the-badge&color=6366f1&labelColor=1e1b4b" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=for-the-badge&color=10b981&labelColor=064e3b" alt="license"></a>
  <a href="https://github.com/topics/dsh-plugin"><img src="https://img.shields.io/badge/DSH-Plugin-8b5cf6.svg?style=for-the-badge&labelColor=2e1065" alt="DSH Plugin"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node-20%2B-f59e0b.svg?style=for-the-badge&labelColor=451a03" alt="Node version"></a>
</p>

<p align="center">
  <a href="https://goodandready.app/"><img src="https://img.shields.io/badge/作者全部项目-goodandready.app-ff4500.svg?style=for-the-badge&logo=rocket&logoColor=white&labelColor=1a1a2e" alt="作者全部项目"></a>
</p>

<p align="center">
  <a href="README.md"><b>🇬🇧 English</b></a> •
  <a href="README.ru.md"><b>🇷🇺 Русский</b></a> •
  <a href="README.zh.md"><b>🇨🇳 中文说明</b></a>
</p>

<table align="center">
  <tr>
    <td align="center">
      ⭐ <strong>如果您喜欢这个插件，请在 GitHub 上为它点亮 Star</strong> — 这能让我知道插件对您有用，并鼓励我继续开发和维护它。
      <br><br>
      🐛 <strong>如果您发现 Bug 或希望增加功能</strong>，请使用任意语言在 GitHub 上提交 Issue — 我会评估您的建议，并在后续版本中实现有价值的改进。
    </td>
  </tr>
</table>

</div>

---

## 运行要求
### 主机兼容性
DSH host: 0.2.x、0.3.x 与 0.4.0-rc.x，包括预发布版本 — `engines.dsh: ">=0.2.1-rc.2 <0.3.0-0 || >=0.3.0-0 <0.4.0-0 || >=0.3.1-0 <0.4.0-0 || >=0.3.2-0 <0.4.0-0 || >=0.3.3-0 <0.4.0-0 || >=0.3.4-0 <0.4.0-0 || >=0.3.5-0 <0.4.0-0 || >=0.3.6-0 <0.4.0-0 || >=0.3.7-0 <0.4.0-0 || >=0.3.8-0 <0.4.0-0 || >=0.3.9-0 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0"`.

### 浏览器麦克风与安全上下文 (Secure Context)
现代浏览器要求在**安全上下文**（`https://` 或 `http://localhost` / `http://127.0.0.1`）下才允许调用麦克风接口（`navigator.mediaDevices.getUserMedia`）。当通过局域网以普通 HTTP 访问 DSH（如使用 `dsh-lanmode` 访问 `http://192.168.1.x:3080`）时，浏览器默认会阻止录音。在局域网环境下，请配置 HTTPS 反向代理，或在浏览器中启用标志（`chrome://flags/#unsafely-treat-insecure-origin-as-secure`）。

## ⚡ 插件概览

**`dsh-voice`** 为 **DeepSeek Harness** Web 界面带来极速语音交互体验。无论是按自然停顿切分的流式听写，还是带撤回保护的语音消息以及键盘/鼠标 Push-to-Talk 对讲，`dsh-voice` 凭借**多服务商自动故障转移备用链**确保您的录音万无一失。

```mermaid
graph LR
    subgraph Client [前端 Web 浏览器]
        Mic[🎙️ 听写麦克风] -->|VAD 停顿切分| Stream[音频数据切片]
        Wave[🌊 语音消息] -->|长按 / 松开| PTT[Push-to-Talk]
    end

    subgraph Host [DSH 服务端 Host]
        Stream --> FFMPEG[ffmpeg 16kHz 转码器]
        PTT --> FFMPEG
        FFMPEG --> Chain{备用链轮询}
        
        Chain -->|首选优先级| P1[Deepgram / Nova-2]
        Chain -.->|遭遇限流 / 429| P2[Groq / Whisper Turbo]
        Chain -.->|异常故障时| P3[本地 whisper.cpp / 离线]
    end

    subgraph Output [输出目标]
        P1 --> Composer[💬 聊天输入框]
        P2 --> Composer
        P3 --> Composer
    end

    style Client fill:#1e1e2e,stroke:#89b4fa,stroke-width:2px,color:#cdd6f4
    style Host fill:#181825,stroke:#cba6f7,stroke-width:2px,color:#cdd6f4
    style Output fill:#11111b,stroke:#a6e3a1,stroke-width:2px,color:#cdd6f4
```

---

## 📝 0.10.21 更新说明
- 📊 **语音效率统计 (#508)**：`lib/stats.js` 将成功的 STT 诊断聚合为 `today`、`last7Days`、`allTime` 数据：`totalWords`、`totalSessions`、`totalAudioSec`、`avgWpm`、`fillersRemovedCount`、`estimatedTimeSavedMin`（`typingWpmBaseline` 默认 40 词/分钟）。计数器以原子方式保存至 `$DSH_HOME/state/dsh-voice/productivity.json`，权限 `0600`，仅包含数字与按日分桶（无转写文本、路径或 PII），跨重启保留；可通过 `productivityStatsEnabled: false` 关闭收集。
- 🧹 **口头禅计数**：`lib/normalize.js` 新增 `cleanFillerWordsWithStats`/`countFillersRemoved`，保持 `cleanFillerWords` 兼容；非 verbatim 的主机转写会清理口头禅并把计数写入诊断（排除 TTS 与 benchmark）。
- 📈 **API 与设置卡片**：`GET /dsh-voice/status` 返回数值 `productivity` 块、`productivityStatsEnabled` 与 `typingWpmBaseline`；受信任的 `POST /dsh-voice/productivity/reset` 清除文件；设置面板显示紧凑的 Productivity 摘要与重置按钮。
- 🛠️ **审计修复 (#588–#592)**：诊断导出遵循配置的基线与禁用标志；live WebSocket 云端与回退 final 清理/统计口头禅并写入 productivity；ProductivityCard effect 返回 undefined；采集标志在启动/配置变更时与 live config 同步；超过 31 天的日桶会被清理而 totals 保留。
- 🪟 **Windows 本地守护进程启动 (#26)**：`shellQuote` 按平台区分（PowerShell `''` vs POSIX `'\''`），`shellCommandPrefix` 在 win32 添加 call operator `& `，共享 builders 同时生成 Whisper（`whisper-server.exe`）和 SenseVoice（`sherpa-onnx-offline-http-server.exe`）命令；Linux/macOS 保持 POSIX 引号且不加 `&`。

## 📝 0.10.20 更新说明
- 🔊 **双向语音模式 (#482)**：`POST /dsh-voice/tts` 与回退链 `ttsChain` — `browser-speech`（`window.speechSynthesis`）开箱即用，并支持本地 `piper`/`kokoro`（`ttsBaseUrl`，OpenAI 兼容 `/audio/speech`）、云端 `openai-tts`、`deepgram-aura` 和自定义 `ttsProviders`。文本会清理 Markdown 与长代码块（省略代码块），云端 TTS 前执行 `redactPII`，`localOnly` 禁止云端，费用计入 `pricing.js` 与 `dailyBudgetUsd`；客户端提供朗读按钮、`ttsAutoSpeak` 开关和 barge-in（`dsh:tts:cancel`），VAD 检测到用户说话时立即停止播放并开始录音。
- ⌨️ **外部触发端点 (#502)**：启用 `externalTriggerEnabled`（默认关闭）后提供仅限回环的 `POST /dsh-voice/trigger`（`toggle`、`start`、`stop`、`cancel`、`cycle_mode`，可选 `mode`），需 `x-dsh-voice-token` 或会话 cookie；SSE `/dsh-voice/events` 只向一个活跃/聚焦标签页发送命令。支持系统热键、Stream Deck 与脚踏板；使用 `curl` 示例（AutoHotkey / macOS Shortcuts / Linux xbindkeys）：
  ```bash
  TOKEN=$(curl -s http://127.0.0.1:3000/dsh-voice/status | jq -r .sessionToken)
  curl -s -X POST http://127.0.0.1:3000/dsh-voice/trigger \
    -H "Content-Type: application/json" -H "X-DSH-Voice-Token: $TOKEN" \
    -d '{"action":"toggle"}'
  ```
- 🗂️ **可移植配置档案与预设 (#499)**：`GET /dsh-voice/config/export` 输出带版本 JSON（`schemaVersion: 1`），移除密钥、key-env 名称、绝对路径与本地 URL（`?includeLocalUrls=1` 仅回环可选）；`POST /dsh-voice/config/import` 支持 `dryRun` diff 预览、`merge`（保留现有词典/宏/快捷键）与 `replace`、BaseConfig 校验、256 KB 限制、原型污染防护及敏感字段回环限制。界面提供导出/导入与 3 个一键预设：**Privacy Local-Only**、**Fast Cloud Dev**、**Meeting & Notes**。
- 🛠️ **审计修复 (#580–#584)**：远程 `piper`/`kokoro` 端点按云端处理 `localOnly`/`redactPII`/预算；配置导入校验顶层与封装 `schemaVersion`；merge 保留 `dictationPrompts` 与 `vocabulary`；trigger SSE 客户端与 ping 定时器随 dispose 关闭；TTS 请求 30 秒超时中止并回退。

## 📝 0.10.19 更新说明
- 🌐 **实时翻译与 code-switching (#487)**：新增 `translateTo`（`off|en|ru|zh`）及单次请求覆盖。优先使用原生 STT 翻译（本地 whisper `translate=true`、Groq/OpenAI 兼容 `/audio/translations`），回退到 LLM 后翻译并保留技术术语、`camelCase`/`snake_case` 标识符与 `jargonDictionary`；远程翻译前执行 `redactPII`，`localOnly` 仅允许本地 Whisper/回环 LLM，`verbatim` 保持原文；输入框切换按钮（`RU→EN`）、设置下拉框及 `hotkeys[]` 的 `translate` 动作。
- ⚡ **宏沙盒与命名槽位 (#491)**：宏触发器支持命名 `{slot}`（防 ReDoS 的有界匹配）、内置 `{date}`、`{time}`、`{mode}`、可选 `autoSend`（默认关闭，破坏性斜杠命令需确认）及 `testVoiceMacros` 跟踪；设置新增实时「测试短语」沙盒、4 个一键预设与 autoSend 复选框。
- 🔍 **低置信度词高亮 (#495)**：Deepgram/Whisper 置信度词按 `confidenceThreshold`（默认 0.65）归一化为 `lowConfidenceWords`，`redactPII` 时同步脱敏；可编辑预览以主题变量虚线高亮不确定词，悬停显示置信度，点击快速编辑；无置信度时不显示警告。
- 🛠️ **审计修复 (#572–#576)**：线性防 ReDoS 宏槽位匹配；verbatim 禁用原生翻译；非原生预设保持 `/audio/transcriptions`；多分片 words/translated 带偏移聚合；宏 autoSend 通过 `voice.inputActions` 回退提交。

## 📝 0.10.18 更新说明
- 💤 **本地守护进程空闲休眠 (#493)**：`daemonIdleTimeoutMin`（0 关闭，5–240）让空闲的 whisper/SenseVoice 进入 `SLEEPING` 状态并安全停止（SIGTERM → SIGKILL），活跃转录会阻止休眠；下一次请求按需唤醒，`/dsh-voice/status` 返回状态，`POST /dsh-voice/daemon/sleep` 与 `/wake` 可手动控制，状态卡显示休眠/唤醒中。
- 🖥️ **硬件自动顾问 (#489)**：`lib/hardware-advisor.js` 缓存检测 `arch/cores/ramGb/accelerator`（1 秒超时 `nvidia-smi`、Apple Silicon Metal、CPU 回退），不暴露主机名与路径；`GET /dsh-voice/models` 返回 `hardwareSummary` 及每个模型的 `recommended|compatible|heavy|insufficient_ram` 与 RTF；Model Manager 显示「推荐」徽标和内存警告。
- 🩺 **一键自检 (#500)**：`POST /dsh-voice/self-check` 在 5 秒内检查 ffmpeg、本地守护进程/模型、活跃链服务商密钥、`localOnly` 冲突、每日预算与状态目录可写性，仅返回安全代码与提示，不泄露密钥和绝对路径；设置中「检查全部」合并浏览器麦克风/WebAudio 检查与可复制清单。
- 🎯 **准确率基准 WER/CER (#506)**：`lib/wer.js`（RU/EN 归一化 + 编辑距离）与 `POST /dsh-voice/benchmark/accuracy` 比较最多 6 个服务商，遵守 `localOnly`、音频大小与 `dailyBudgetUsd` 并记录费用；设置中提供参考文本与 3 个预设、录制 5 秒比较及 服务商 / WER % / 延迟 / 成本 表格。
- 🛠️ **审计修复 (#564–#568)**：local streaming 在首个 interim 前唤醒休眠守护进程；self-check 清理定时器并在超时后取消后续工作；hardware advisor 依据可用内存（`freemem`）推荐模型；外部非托管守护进程不会被误标为休眠；installer `hardwareSummary`/`recommendation` 已覆盖测试。

## 📝 0.10.17 更新说明
- 🎙️ **音频保险库与重试 (#481)**：最近录音仅保存在浏览器 IndexedDB（`audioVaultEnabled`、`audioVaultLimit` 1–20、`audioVaultTtlHours`、25 MB 轮换）；转写失败显示带服务商和听写模式选择的「重试」徽标，音频保险库区域支持播放、重试和「清空全部」；重试通过 `/dsh-voice/transcribe`，继续遵守 `localOnly`、预算与 `redactPII`。
- 📥 **语音收件箱监视文件夹 (#496)**：`inboxEnabled` + 仅回环 `inboxDir`；顶层音频经 `audio-guard` 校验（拒绝符号链接和非音频），顺序处理，结果写为源文件旁的 `.transcript.md|.srt|.txt`，状态记录在 `$DSH_HOME/state/dsh-voice/inbox-state.json`；路由 `GET /dsh-voice/inbox/status`、`POST /dsh-voice/inbox/scan`；遵守 `localOnly` 和 `dailyBudgetUsd`。
- 🧾 **会议纪要 (#486)**：`POST /dsh-voice/transcribe` 与 `transcribe_audio` 支持 `summarize: meeting|brief|off`，并新增 `POST /dsh-voice/meeting-notes`；输出结构化 Markdown（摘要、决策、待办事项表、开放问题与风险、关键时间点），长文本使用 map-reduce，远端 LLM 前执行 `redactPII`，`localOnly` 时要求回环 `polishBaseUrl`；文件预览新增「转录/纪要」标签及复制、插入草稿。
- 📱 **手机麦克风（局域网伴侣）(#484)**：`companionEnabled`（默认关闭）启用仅回环配对（`POST /dsh-voice/companion/pair`，2 分钟一次性令牌 + 二维码），换取仅音频会话（`POST /dsh-voice/companion/exchange`，30 分钟空闲过期），手机按住说话页面 `/dsh-voice/companion`，通过 WebSocket 推流经 SSE `/dsh-voice/companion/events` 进入桌面输入框，支持撤销（`POST /dsh-voice/companion/revoke`）。伴侣令牌无法访问 config/admin 路由；手机麦克风需要 HTTPS 或 localhost。

## ✨ 核心亮点
- 🎙️ **5 种听写后处理模式 (#264, #346)**：逐字直录（0 次 LLM 调用）、清爽文本（整理标点符号与语气词）、智能体任务（结构化问题、目标与验收标准）、缺陷报告（问题概要与复现步骤）、便签备忘（要点与行动项）。支持自定义提示词模板与一键重置。
- ⚡ **动态会话上下文词汇增强 (#167)**：自动提取输入框草稿、会话消息与代码块中的专业术语，透传给 Deepgram、Groq、local-whisper 与 SenseVoice 识别引擎。
- 🎯 **语音动作宏指令 (#167)**：语音短语（如“做代码审查”、“运行测试”）自动展开为带有 `{text}` 参数替换的结构化提示词模板。

* 🎙️ **VAD 智能流式听写**：说话停顿自动切句（`vadSilenceMs`，默认 700ms），文字实时追加至输入框。
* 🌊 **带撤回窗口的语音消息**：录制完整语音，转写后在倒计时（`autoSendMs`，默认 4000ms）结束后自动发送。
* 🎮 **沉浸式 Push-to-Talk 对讲**：
  * **鼠标操作**：按住声波按钮开始录音，松开发送，拖离按钮取消。
  * **键盘操作**：按住 <kbd>Ctrl</kbd> 无需鼠标即刻说话，按 <kbd>Esc</kbd> 放弃本次录音。
* ⚡ **浏览器实时同声字幕 (`browser`)**：Web Speech API 实时语音识别与浮动同声字幕（注意：Chrome 等标准浏览器通常将音频发送至服务商云端解析；若需 100% 本地离线隐私保护，请使用本地 `whisper` 或 `sensevoice`）。
* 🛡️ **多服务商自动容灾切换**：首选 API 额度耗尽或遭遇 429 限流时，毫秒级顺位切换备用引擎。
* 🧠 **上下文术语注入 (Context Glossary)**：自动从输入草稿中提取代码变量名与专业术语，引导 STT 模型精准转写专业词汇。
* 🎵 **内嵌音频播放器**：在输入框与录音浮层中随时试听和回放刚刚录制的原始音频片段。
* 🔇 **硬件降噪切换开关**：在插件设置中自由开关浏览器级降噪、回声消除与自动增益控制。
* 📊 **服务商延迟与健康监控看板**：在设置界面实时掌握每个语音引擎的延迟（毫秒）、成功率与调用状态。
* 🔒 **API 密钥安全隔离**：密钥由服务端 `ctx.credentials` 统一解析，绝不向浏览器前端泄漏。
* 🖥️ **本地 whisper.cpp 服务端直连**：自动管理 `whisper-server` 进程，结合 `ffmpeg` 实现实时音频转码。
* ⚡ **SenseVoice-ONNX / Sherpa-ONNX** *(0.8.11)*：超快速（~50–100ms）非自回归本地语音识别引擎，自动清除情绪/事件标签。支持 Sherpa-ONNX HTTP 和 OpenAI 兼容端点。
* 🌊 **Liquid Wave 与 Dynamic Orb 动态可视化** *(0.8.12)*：录音面板内的生动波形动态可视化，实时响应麦克风音量。可选平滑流动波浪、发光脉冲球体、经典频条或关闭。
* ☁️ **云端实时流式识别 (#453)** *(0.10.10)*：`cloudStreaming` 在每次听写会话中保持一个 Deepgram Live WebSocket 连接——中间与最终结果来自同一连接（API 密钥通过 WebSocket 子协议传递，绝不出现在 URL 中），任何错误都会回退到普通 HTTP 分块路径。`cloudStreamingProvider: auto | deepgram`；`localOnly` 时禁用，并遵循 `deepgramBaseUrl`（代理/网关）。
* 🎧 **本地增量流式识别 (#457)** *(0.10.10)*：`localStreaming` 每隔 `localStreamIntervalMs`（默认 700 毫秒，250–5000）在存活的本地 `local-whisper` / `sensevoice` 引擎上对累积音频做窗口重转写并推送中间文本，不触及云端；最终结果仍走原有 HTTP 流程。
* 📄 **文件转写（说话人分离）与导出 (#454)** *(0.10.10)*：输入框的 “Transcribe file” 按钮将音频/视频发送到 `/dsh-voice/transcribe`（`diarize: true`，Deepgram `utterances`），显示带说话人与时间的分段（应用术语词典），可插入输入框或下载由主机生成的 `.srt` / Markdown。
* ✍️ **词典自学习 (#455)** *(0.10.10)*：对插入听写文本所做的单词级修正会在本地统计（`$DSH_HOME/state/dsh-voice/learning.json`，默认 `~/.dsh`，阈值 3），并在设置中建议加入 `jargonDictionary`（`learnFromEdits`）。
* ⌨️ **多个按键绑定 (#456)** *(0.10.10)*：`hotkeys: [{action: dictation|message, hotkey, mode: hold|toggle}]`，带按键捕获编辑器与冲突警告；旧的 `hotkey` 仍作为单个 `message/hold` 绑定生效。
* 🔁 **润色对比与语音编辑**：预览中提供“原文/润色”切换及可选的词级差异视图，听写后保留 `Polished ⇄ Raw` 切换片并保持撤销；可独立说“删除最后一句”“清空输入”“恢复原文”来编辑草稿。
* 🧵 **跨停顿连贯上下文**：`sessionCohesion` 与 `cohesionWindowSec` 将上一段末尾句子带入下一次 STT/润色，并去除边界重复词；发送到云端前会脱敏。
* 📎 **当前文件上下文**：在 `bug`/`task` 模式下，`attachActiveFileContext`（默认关闭）附加相对文件路径和最多 500 个所选字符；录音胶囊显示可一键解绑的文件徽标，云端上下文会脱敏。
* 🧠 **Correction Learning v2**：支持 1–3 词短语替换学习（过滤 PII/停用词），达到 `learningThreshold` 时在输入框显示可自动隐藏的确认条，并提供批量接受/忽略/重置/导出接口。
* 📚 **项目词汇表与配置档**：`projectGlossary` 安全索引清单脚本/依赖、README 标题/代码与 `src`/`lib` 顶层模块（缓存、symlink 防护、脱敏），按工作区保存语言/模式/自定义提示/额外术语配置；设置页显示术语数量和刷新按钮。
* 🔎 **语音笔记搜索**：opt-in `enableVoiceNotesSearch` 本地保存笔记/草稿（原子 0600）并提供只读 `search_voice_notes` 工具，支持日期/模式/文本过滤、PII 脱敏与 4000 字符输出上限。
* 🎞 **视频音频提取**：`allowVideoExtraction`（默认开启）使用 ffmpeg `-vn` 从 MP4/MKV/MOV 提取 16kHz 单声道音频并受 `maxAudioDurationSec` 限制；无音频流返回结构化 `NO_AUDIO_STREAM`。
* ✂️ **长音频切分**：超过 `chunkDurationSec`（600 秒）或 20MB 的音频在 ffmpeg 静音附近切分，自动清理临时目录，偏移 SRT/Markdown 时间码并统计 `chunksCount`；`transcribe_audio` 支持 `diarize`/`format`。
* 🗣 **本地离线说话人分离与重命名**：Model Manager 提供带 SHA-256 固定的 segmentation/embedding 模型；缺少模型时返回 `diarizationHint`；说话人映射同步到 SRT/Markdown/纯文本与文件预览面板。
* 🎙 **本地 Silero VAD ONNX 与 Web Worker (#478)**：Model Manager 安装 `silero-vad-v5` 和 onnxruntime-web 运行时资源（固定 SHA-256）；主机通过 `/dsh-voice/vad/model` 与 `/dsh-voice/vad/runtime/*` 提供；推理在 Web Worker 中执行，`localOnly` 下完全离线，缺少资源时回退到 RMS/ZCR 启发式。
* 🔇 **RNNoise WASM 与麦克风检查 (#490)**：`noiseSuppressionMode`（`browser`/`rnnoise`/`off`，兼容旧 boolean `noiseSuppression`）；RNNoise 在 AudioWorklet 中运行并在失败时回退浏览器降噪；设置中提供 3 秒麦克风检查，显示 dBFS、结论与建议的噪声门限。
* 🖥 **标签页音频捕获 (#505)**：开启 `tabCaptureEnabled` 后显示捕获按钮，捕获浏览器标签页音频（可选混入麦克风），分块转写，实时转录面板并支持导出 Markdown/SRT。
* 🗣 **语音格式命令 (#504)**：`spokenFormatting` 在润色前将“换行”“新段落”“列表项”“标题”“开始代码块”等 RU/EN 短语转换为 Markdown；verbatim 模式与普通句子不受影响。
* 🧠 **自适应路由与熔断 (#479)**：`adaptiveRouting: off | circuit-breaker | latency`；OPEN 服务商按 30s→60s→300s 冷却，配置错误锁定直到重置，延迟排序不会跨越隐私类别，面板显示暂停徽标与重置按钮（`POST /dsh-voice/providers/reset-circuit`）。
* 🔄 **多服务商云端流式识别 (#488)**：`cloudStreamingProvider: auto | deepgram | openai | custom`，支持 Deepgram、OpenAI Realtime（PCM16）与已校验的自定义 WS 适配器；密钥仅通过子协议传递，WS 失败时无丢失地回退到 HTTP 链路。
* 🪄 **两阶段听写 (#494)**：`twoPassRefine` 在说话时显示实时草稿，停顿后用 `refineChain` 的精确结果替换；保留手动编辑并提供“应用精修文本”按钮；取消可恢复原始草稿。
* 💰 **月度预算与软降级 (#498)**：`monthlyBudgetUsd`、`budgetWarnPercent`、`budgetFallbackMode`（`block`/`local-only`/`warn`），0600 权限的月度聚合文件，`/dsh-voice/status` 返回预测，面板显示预算与降级提示。

---

## 📝 架构与功能 (0.9.x)

10 项功能史诗与 SenseVoice 一键安装（Issue #129）：

| 领域 | 功能 | 说明 |
|---|---|---|
| 本地 ASR | **一键安装 SenseVoice-Small** | 通过主机 loopback 端点自动下载并解压 `model.int8.onnx` 与 `tokens.txt` 到 `~/.dsh/models/sensevoice`。 |
| 轮流发言 | **Gated 模式** | 助手音频开始时（`dsh:tts:start`）自动静音麦克风，结束时（`dsh:tts:stop`）恢复，消除声学反馈。 |
| 打断 | **Barge-In** | 用户开始说话时立即通知助手 TTS 暂停并中止当前语音播放。 |
| 反馈 | **Ghost 实时预览** | 识别过程中在输入框胶囊内显示半透明的实时文字预览。 |
| 倒计时 | **SVG 静默环** | 圆形 SVG 进度环直观显示自动发送剩余时间。 |
| 控制 | **免手操作** | 语音控制词（“发送”、“取消”、“清空”、“换行”）直接触发操作，而不会变成消息文本。 |
| 提示 | **结构化提示** | 语音回答自动匹配并提交当前 harness 交互提示中的选项。 |
| 词汇 | **IT 术语规范化** | 自动把口语化的开发者术语纠正为标准拼写（GitHub、Docker、Kubernetes 等），并支持设置中的自定义词典。 |
| 配置 | **独立开关** | 每项增强功能在设置卡片中都有独立开关，并使用原生 `--dsw-alias-*` 主题令牌。 |

---

## 📝 0.8.19 更新说明

v0.8.18 质量审查后的修复批次（Gitea #79–#87，PR #88）：

- 设置占位提示在**渲染时**通过 locale 解析，不再冻结为 i18n key（#79）
- `whisperModel` / `sensevoiceModel` 使用模型路径提示（#82）
- 可视化器改用 DSH 主题 token，不再硬编码颜色（#80）
- 样式标签使用 `data-dsh-plugin="dsh-voice"`，避免邻居插件 HMR 清理误删（#81）
- 源码语言统一为英文；界面不再内置完整 `ru` 词典（#85）
- 浏览器端源码拆分为 `lib/client-src/*.js`，由 `npm run build:client` 构建（#87）

> [!IMPORTANT]
> **v0.8.19 语言说明：** 未安装 translation 插件时，Web UI 保持英文。

---

## 🎮 四种语音输入方式

| 交互模式 | 触发手势 | 行为效果 |
|---|---|---|
| **流式听写** | 单击 <kbd>🎙️ 麦克风</kbd> | 按停顿切分语音 (`vadSilenceMs`)，文本实时录入输入框 |
| **语音消息** | 单击 <kbd>🌊 声波</kbd> | 持续录音至手动停止，转写后进入撤回倒计时 (`autoSendMs`) |
| **鼠标对讲** | 长按 <kbd>🌊 声波</kbd> | 按住录音；松开发送，光标拖出按钮区域取消 |
| **键盘对讲** | 按住 <kbd>Ctrl</kbd> | 免鼠标快捷 Push-to-Talk 录音；按 <kbd>Esc</kbd> 取消 |

> [!TIP]
> 键盘修饰键可在设置中修改（`hotkey`: `Control`、`Alt`、`Shift` 或任意 `KeyboardEvent.code`）。

---

## 🛠️ 服务商矩阵

| 服务商标识 | 对应引擎 | 默认模型 | 环境变量凭据 | 特性说明 |
|---|---|---|---|---|
| `browser-webgpu` | 浏览器内 WebGPU/WASM Whisper | `onnx-community/whisper-tiny` | *无需密钥* | 100% 私密的离线客户端 GPU 转写；失败时自动回退到服务端备用链 |
| `browser` | Web Speech API | 浏览器原生引擎 | *无需密钥* | 零延迟同声字幕输出（依赖浏览器厂商云端解析；非离线本地） |
| `deepgram` | Deepgram API | `nova-2` | `DEEPGRAM_API_KEY` | 极速高精云端转写 |
| `groq` | Groq Whisper | `whisper-large-v3-turbo` | `GROQ_API_KEY` | 毫秒级极速推理 |
| `hf` | HuggingFace Inference | `openai/whisper-large-v3` | `HF_TOKEN` | 经典高精度开源模型 |
| `local-whisper` | 本地 whisper.cpp | 启动参数指定 | *无需密钥* | 100% 离线私密运行 |
| `sensevoice` | SenseVoice-ONNX / Sherpa-ONNX | `SenseVoiceSmall` | *无需密钥* | 超快速（~50ms）本地非自回归 STT；支持 Rockchip RK3588 NPU（rknpu）、OpenVINO、CUDA |

### 🚀 开箱即用预设 (Plug & Play)

在备用链中填写名称并配置对应的 API 密钥即可：
* `openai` (`whisper-1`) → `OPENAI_API_KEY`
* `siliconflow` (`SenseVoiceSmall`) → `SILICONFLOW_API_KEY`
* `mistral` (`voxtral-mini-latest`) → `MISTRAL_API_KEY`
* `openrouter` (`google/gemini-2.5-flash`) → `OPENROUTER_API_KEY`
* `deepinfra` (`whisper-large-v3-turbo`) → `DEEPINFRA_API_KEY`
* `fireworks` (`whisper-v3-turbo`) → `FIREWORKS_API_KEY`

---

## 🔐 隐私、成本与本地模型 (0.10.0)

- **服务商隐私标记** — 备用链的每一行标注 `local`、`browser`、`cloud` 或 `custom`。当音频可能离开主机时，链路编辑器和录音胶囊会显示云端警告。
- **密钥与个人数据脱敏** — 开启 `redactPII`（默认）时，API 密钥、令牌、邮箱和通过 Luhn 校验的卡号会在文本或 STT 提示发送到云端或 harness 模型前替换为 `[secret]`、`[email]`、`[card]`。本地 loopback 端点接收原文。`$DSH_HOME/state/dsh-voice/redactions.jsonl`（默认 `~/.dsh`）只记录计数，不保存原始值。
- **成本与故障转移面板** — 开启 `costTracking`（默认）后，按音频时长和内置价目估算云端 STT 成本。面板显示总成本/近期成本、各服务商成本以及最近一次故障转移及原因。
- **本地模型管理器** — 统一管理 whisper.cpp `ggml` tiny/base/small、SenseVoice-Small 与 Whisper Large-v3-Turbo。每个模型固定 SHA-256；下载支持 `.part` 断点续传与镜像回退，并显示磁盘占用。可在设置卡片中安装、启用或删除；启用会写入 `whisperModel`/`sensevoiceModel` 并启动守护进程。
- **真正的 Silero VAD** — 默认 `vadEngine: "silero"` 通过 `onnxruntime-web` 运行 Silero VAD v5（16 kHz、512 采样帧，从分析器重采样）。若 WebAssembly、运行时或模型不可用，会透明回退到 RMS/ZCR 启发式。也支持 `"heuristic"` 与 `"amplitude"`。
- **网络说明** — 首次使用 Silero 会从 jsDelivr 下载运行时和模型；离线部署可将 `vadModelUrl` 指向自托管 ONNX 模型。VAD 不会上传音频；云端 STT 与润色仅通过你配置的服务商发起。
- **仅本地模式** — `localOnly` 将两条链路限制为本地引擎：`local-whisper`、`sensevoice` 与 `browser-webgpu`。云端与自定义服务商会被跳过；若没有可用本地引擎，请求会被拒绝，而不会静默发往云端。
- **LAN 访问** — `GET /dsh-voice/status` 仅向 loopback 调用方发放会话令牌。直接的非 loopback 调用方进行写操作和 WebSocket 流式传输时必须提供有效的 `x-dsh-voice-token`；受支持的 `dsh-lanmode` 网桥通过 loopback 到达主机。

## 🧠 语音动作、词汇表与预算 (0.10.4)

- **语音草稿** — 说 “create issue: …”、“commit message: …”、“checklist …”、“bug: …”（中/英/俄），LLM 会把可编辑的 Markdown 草稿插入输入框。
- **语音文本编辑** — 选中文本后说 “shorten”、“formal”、“translate to English/Russian”，通过 `/dsh-voice/edit` 改写选中内容（支持浏览器原生撤销）。
- **工作区词汇表** — 当前草稿/会话中的术语按项目保存，并注入 STT 提示。可用 `workspaceGlossary` 关闭。
- **音频预处理** — 浏览器高通/低通与压缩器，本地 WAV 可选 ffmpeg loudnorm。开关：`audioPreprocess`、`audioCompressor`、`audioNormalize`。
- **云端 interim 流式** — `cloudInterim` 在无本地引擎时允许云端实时预览；`cloudInterimIntervalMs` 控制频率。
- **可靠性控制** — `circuitBreaker` 在连续失败后暂时跳过服务商；`dailyBudgetUsd` 在达到当日预算后停止云端服务（本地/浏览器继续工作）。

## 📦 安装指南

```bash
dsh plugin --profile web add @goodandready/dsh-voice
```

> [!IMPORTANT]
> 安装后请重启 DSH Web UI（`systemctl --user restart dsh-web`）并刷新浏览器标签页。

---

## ⚙️ 配置说明

在 Web UI 中打开 **设置 → 插件 → 插件设置 → Voice**：

```yaml
- id: dsh-voice
  config:
    dictation:
      language: "" # 默认自动检测；或指定 "zh"、"en"、"ru" 等
      vadSilenceMs: 700
      chain:
        - provider: deepgram
        - provider: groq
        - provider: local-whisper
    message:
      language: "" # 默认自动检测；或指定 "zh"、"en"、"ru" 等
      autoSendMs: 4000
      chain:
        - provider: openai
        - provider: local-whisper
    hotkey: Control
    autoStart: true
    whisperModel: /models/ggml-medium-q8_0.bin
    # 输入框按钮可见性开关（默认：true）
    showDictationModeButton: true # 听写模式选择胶囊 ([Clean], [Task], [Bug], [Note], [Verbatim])
    showDictationButton: true     # 语音输入 / 麦克风按钮
    showMessageButton: true       # 语音消息按钮
    # 0.10.10 功能
    cloudStreaming: false         # Deepgram 实时 WebSocket 流（中间与最终结果来自同一连接）
    cloudStreamingProvider: auto  # auto | deepgram
    localStreaming: false         # 本地增量中间文本
    localStreamIntervalMs: 700    # 250..5000 毫秒
    learnFromEdits: true          # 从编辑中学习常见修正并建议加入词典
    hotkeys: []                   # [{ action: dictation|message, hotkey: "Control+Space", mode: hold|toggle }]
    sessionCohesion: true         # 将上一段末尾句子带入下一段听写以保持连贯
    cohesionWindowSec: 30         # 30 秒无听写后重置连贯上下文
    attachActiveFileContext: false # bug/task：附加相对文件路径和最多 500 个所选字符
    learningThreshold: 3          # 达到该重复编辑次数后提示学习 1-3 词替换
    projectGlossary: true         # 自动索引当前项目清单/README/src/lib 术语
    maxProjectTerms: 80           # 项目术语最大数量
    enableVoiceNotesSearch: false # 开启本地笔记历史与只读 search_voice_notes 工具
    allowVideoExtraction: true    # 通过 ffmpeg 从 MP4/MKV/MOV 提取音频
    maxAudioDurationSec: 7200     # 音频/视频最大处理时长
    chunkDurationSec: 600         # 长音频按静音切分的目标块时长
```

> **输入框按钮可见性 (#326, #328)**：
> `showDictationModeButton`、`showDictationButton` 与 `showMessageButton` 支持在输入框右侧（`conversation.input.right`）独立显示或隐藏按钮。
> - 单独关闭时，按钮在当前及新建会话中立即隐藏。
> - 全部关闭时，容器组件返回 `null` 并完全卸载，零 DOM 残留。
> - 设置在 Desktop 与 Web 环境下重启均可靠持久化（保存在 `cordis.patch.yml` 中）。
> - 底层语音功能（快捷键对讲 `hotkey: Control`、VAD 停顿检测及转写链路）保持完全可用。
> - 主导航按钮（Remote、Tasks、Kanban、Scheduled Tasks）属于系统核心独立槽位，完全不受影响。

> **语言处理说明**：`language: ""`（默认）由服务商自动检测语言。俄语数字归一化（`wordsToDigits`）与标准俄语技术俚语词典仅在选定或自动识别为俄语时启用，不会改写其他语言。

---

## 🤖 智能体工具与 HTTP API

### 智能体工具 (`transcribe_audio`)
在 `ctx.tools` 中注册 `transcribe_audio(file_path, language?)`，允许智能体直接读取和转写本地音频文件。包含严格的目录边界检查（`allowedAudioDirs`、`~/.dsh` 与系统 `tmpdir`（`os.tmpdir()`）；进程工作目录永远不是允许的根目录）、符号链接越界防护以及音频特征码（magic bytes）校验。

### 内部 HTTP 与 WebSocket 端点

* `WebSocket /dsh-voice/ws/stream` — RFC 6455 流式通道（HTTP Upgrade），用于实时听写：中间预览（`{ type: 'interim', text }`）与最终文本（`{ type: 'final', text, action, provider }`）。通过 `hasSameOrigin` 或 `x-dsh-voice-token` 校验（#282, #292）。
* `POST /dsh-voice/transcribe` — 音频转写：`{ dataBase64, mimeType, mode, diarize? }` → `{ ok, text, provider, tookMs, segments?, diarized?, srt?, markdown?, plain? }`（`diarize: true` 请求 Deepgram `utterances`，返回应用术语词典后的带说话人与时间的分段，以及主机生成的 SRT/Markdown/plain）
* `POST /dsh-voice/polish` — 文本模型润色：`{ text }` → `{ ok, text }`
* `GET /dsh-voice/status` — 查询后端状态、服务商健康度、SenseVoice 及 effectiveSensevoiceProvider。仅接受受信任的 same-origin 或 loopback 调用；`sessionToken` 只发放给 loopback 调用方（#292）。
* `POST /dsh-voice/tts` — `{ text }`（信任调用，≤4000 字符）→ 来自 `ttsChain` 的 `audio/mpeg`/`audio/wav` 或 `browser-speech` 的 `{ ok, browserSpeech: true, text, voice }`；遵守 Markdown/代码块清理、`redactPII`、`localOnly` 与 `dailyBudgetUsd`（#482）。
* `POST /dsh-voice/trigger` — opt-in 回环 `{ action: toggle|start|stop|cancel|cycle_mode, mode? }`，需 `x-dsh-voice-token` 或会话 cookie；返回 `{ ok, deliveredClients, action }`（#502）。
* `GET /dsh-voice/events` — SSE 流（`event: trigger`），仅向一个活跃/聚焦 UI 标签页发送外部触发（#502）。
* `GET /dsh-voice/config/export` — 清除密钥/绝对路径/本地 URL 的带版本档案（`?includeLocalUrls=1` 仅回环）（#499）。
* `POST /dsh-voice/config/import` — `{ settings, mode: merge|replace, dryRun? }`，支持 diff 预览、BaseConfig 校验、256 KB 限制、原型污染防护与敏感字段回环限制（#499）。
* `GET /dsh-voice/config/presets` — 内置 Privacy Local-Only、Fast Cloud Dev、Meeting & Notes 预设（#499）。
* `POST /dsh-voice/productivity/reset` — 受信任 POST 清除数值效率计数并删除 `productivity.json`（#508）。
* `GET /dsh-voice/status` — 同时返回 `productivity`（today/last7Days/allTime 数值聚合）、`productivityStatsEnabled` 与 `typingWpmBaseline`（#508）。
* `GET/PUT/POST /dsh-voice/config` — 获取并跨网络安全持久化插件配置，自动轮换 session token（#292）。
* `GET/POST /dsh-voice/sensevoice-installer` — SenseVoice 一键模型安装状态与触发接口（受 `isTrustedCaller` 保护，模型路径脱敏）。
* `GET/POST /dsh-voice/glossary?key=...` — 读取并合并项目级 STT 词汇表。
* `GET/POST /dsh-voice/learning` — 词典自学习：`GET` 返回学习到的替换建议；`POST` 支持 `{ action: 'observe', before, after }`、`{ action: 'accept', from, to }`（写入 `jargonDictionary`）、`{ action: 'dismiss', from, to }` 或 `{ action: 'clear' }`。
* `POST /dsh-voice/draft` — 生成 issue/commit/checklist/bug 的 Markdown 草稿。
* `POST /dsh-voice/edit` — 改写选中的文本。
* `GET /dsh-voice/providers/health` — 服务商延迟与健康快照。
* `GET /dsh-voice/vad/status` — 可选的 VAD 引擎与模型 URL。
* `GET /dsh-voice/diagnostics/export` — 匿名化诊断报告。
* `POST /dsh-voice/benchmark` — 硬件 RTF 基准测试（仅限 loopback）。
* `POST /api/dsh-voice/update` — 触发插件自动更新至 npm 最新兼容版本（受本地调用与锁校验保护）。
* `GET /api/dsh-voice/update` — 获取更新检查状态与版本信息。

### 🔒 配置文件锁与受控操作员恢复机制
在安装或更新插件时，DeepSeek Harness 使用 `<profile-dir>/package.json.lock`（例如 `~/.dsh/profiles/<profile>/package.json.lock`）协调并发操作。
* **规范竞争者策略**: 竞争者进程绝不删除现有的锁定文件。禁止竞争者自动清理残留锁，以杜绝 TOCTOU 竞态条件并避免破坏配置文件状态。
* **诊断信息**: 若存在 lock 文件，更新请求将返回 `409 Conflict` 并附带诊断说明：
  - 若由活跃进程持有，则报告其 PID。
  - 若遭遇文件系统访问错误（`EACCES`、`EIO`），则安全失败（fail-closed）并保留错误码。文件系统错误需要检查磁盘健康度、目录权限或挂载选项——**请勿**因 `EACCES`/`EIO` 错误而删除锁文件。
* **受控操作员恢复流程**:
  若先前安装进程异常终止（如 OOM 终止或系统断电）留下僵死锁，必须由操作员按以下受控流程进行清理：
  1. **建立独占维护窗口**: 确保目标配置文件当前没有正在运行或计划启动的并发安装任务（CLI 命令 `dsh plugin add`、Web UI 交互或自动更新器）。
  2. **确认静止状态与无活跃属主**: 通过 `pgrep`、`ps`、`fuser` 或 `lsof` 确认目标配置文件目录下确实没有正在执行包操作的活跃进程。仅凭锁文件存在时间较长或 PID 未能解析**不足以**作为删除依据，前提必须是彻底排除其他进程启动的可能。若无法确认静止状态，切勿删除。
  3. **安全删除已确认的孤立锁**: 只有在完全确认锁文件已孤立且处于维护窗口期时，才允许由操作员手动删除该特定锁文件（严禁使用递归或 force 标志）：
     ```bash
     rm ~/.dsh/profiles/<profile>/package.json.lock
     ```
  4. **恢复正常运行**: 重新开启安装通道并重试插件更新。

---

## 📄 开源协议

MIT © [GooDAnDReaDY](https://github.com/GooDAnDReaDY)
