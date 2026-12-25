window.__ModuleLoader__.load({
id: '@goodandready/dsh-voice',
factory: (require) => {
var module = { exports: {} }
var exports = module.exports
Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
let React = require('react')
const h = React.createElement
const isFn = (v) => typeof v === 'function'
const HAS_WIN = typeof window !== 'undefined'
const HAS_DOC = typeof document !== 'undefined'
const audioCtor = () => typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null)
let ChevronIcon = null
try {
const primitives = require('@deepseek-ai/dsh-client-ui-primitives')
ChevronIcon = primitives && (
primitives.IconChevronDownOutlineRegular
|| primitives.IconChevronDownOutlineMedium
|| primitives.IconChevronDownOutline14
|| primitives.IconChevronDownOutline
)
} catch {   void 0 }
const NS = 'dsh-voice'
const PKG = '@goodandready/dsh-voice'
const ROW_ID = 'dsh-voice'
const ROW_CONFIG_KEY = PKG + '#' + ROW_ID
const I18N = {
'saveFailed':['Some fields were not saved —','部分字段未保存 —'],
'cardHint':['Dictation and voice input settings','听写与语音输入设置'],
'expand':['Expand','展开'],
'collapse':['Collapse','收起'],
'composerUnavailable':['Composer unavailable','输入框不可用'],
'keySpace':['Space','空格'],
'keyUnset':['not set','未设置'],
'recognitionError':['recognition failed','识别失败'],
'micUnavailable':['Mic unavailable: needs HTTPS or localhost','麦克风不可用：需要 HTTPS 或 localhost'],
'browserFailed':['Browser did not recognize: ','浏览器未能识别：'],
'nothingHeard':['Nothing was recognized','未识别到任何内容'],
'dictationBtn':['Voice typing','语音输入'],
'messageBtn':['Voice message — click or hold','语音消息 — 点击或按住'],
'dictationPill':['Dictation — text is appended to the input','听写 — 文本将追加至输入框'],
'messagePill':['Recording a voice message','正在录制语音消息'],
'cancel':['Cancel','取消'],
'holdHint':['Hold — release to send','按住录音 — 松开即发送'],
'listening':['Listening in the browser…','浏览器正在倾听…'],
'stop':['Stop','停止'],
'transcribing':['Transcribing…','正在转写…'],
'sendingIn':['Sending to the agent in','发送至智能体倒计时'],
'secondsShort':[' s',' 秒'],
'keepPending':['Do not send','不发送'],
'hide':['Hide','隐藏'],
'title':['Voice','语音'],
'recordSlot':['Voice recording','语音录制'],
'browserHint':['Web Speech recognition (uses browser language; Chrome sends audio to Google)','Web Speech 语音识别 (设为 auto 时使用页面或浏览器语言，Chrome 会上传音频至 Google)'],
'browserWebGpuHint':['Runs Whisper directly in browser GPU: offline, zero network traffic.','通过 WebGPU/WASM 在浏览器本地运行 Whisper 模型：完全离线，音频无需上传到主机。'],
'npuProvider':['Hardware Acceleration','硬件加速 (SBC NPU / 主机)'],
'npuProviderHint':['SenseVoice hardware provider: CPU, Rockchip NPU, OpenVINO, or CUDA.','SenseVoice 加速引擎：CPU、Rockchip NPU、OpenVINO 或 CUDA。'],
'npuThreads':['Threads (CPU/SBC)','计算线程 (CPU/SBC)'],
'benchmarkTitle':['Hardware Benchmark (Speed & Latency)','硬件基准测试 (速度与延迟)'],
'runBenchmarkBtn':['Run Benchmark','运行基准测试'],
'benchmarking':['Running benchmark…','正在运行测试…'],
'benchmarkHint':['Measures RTF and inference latency on 1.0s audio sample.','测试当前执行提供者在 1.0 秒音频下的实时率 (RTF) 与推理延迟。'],
'webgpuStatus':['Browser WebGPU Status','浏览器 WebGPU 状态'],
'webgpuAvailable':['WebGPU Available (ready)','WebGPU 可用 (硬件加速就绪)'],
'webgpuNotAvailable':['WebGPU Not Detected (server fallback)','未检测到 WebGPU (将自动回退到服务端)'],
'openaiHint':['whisper-1 · key OPENAI_API_KEY','whisper-1 · 密钥 OPENAI_API_KEY'],
'siliconflowHint':['FunAudioLLM/SenseVoiceSmall','FunAudioLLM/SenseVoiceSmall · 密钥 SILICONFLOW_API_KEY'],
'deepinfraHint':['openai/whisper-large-v3-turbo','openai/whisper-large-v3-turbo · 密钥 DEEPINFRA_API_KEY'],
'fireworksHint':['whisper-v3-turbo','whisper-v3-turbo · 密钥 FIREWORKS_API_KEY'],
'mistralHint':['voxtral-mini-latest','voxtral-mini-latest · 密钥 MISTRAL_API_KEY'],
'openrouterHint':['google/gemini-2.5-flash','google/gemini-2.5-flash · 密钥 OPENROUTER_API_KEY'],
'localHint':['set when the server is started','服务器启动时配置'],
'up':['Up','上移'],
'down':['Down','下移'],
'remove':['Remove','移除'],
'addProvider':['Add provider','添加服务商'],
'chainHint':['Top to bottom is the order they are tried in','自上而下为故障转移尝试顺序'],
'customName':['name used in the chain','备用链中使用的名称'],
'customModel':['model','模型'],
'customKeyName':['key name','密钥名称'],
'customModelHint':['model to request (empty = default)','请求的模型（留空使用内置默认值）'],
'addCustom':['Add your own provider','添加自定义服务商'],
'loadingSettings':['Loading settings…','正在加载设置…'],
'notReady1':['Settings not ready yet. If just restarted, ','Harness 尚未同步此插件的设置。如果刚重启，'],
'notReady2':['it will appear shortly.','设置项将在数秒内自动呈现。'],
'hotkey':['Voice message key','语音消息快捷键'],
'pressKey':['Press a key…','请按下按键…'],
'clearKey':['Clear the key','清除按键'],
'hotkeyHint1':['Hold to record, release to send, Esc cancels. ','按住录音，松开发送给智能体，按 Esc 取消。'],
'hotkeyHint2':['Any letter, F-key or modifier.','支持任意按键：字母键、功能键 (F1-F12) 或修饰键。'],
'language':['Language','识别语言'],
'langAuto':['Auto-detect','自动检测'],
'langRu':['Russian (ru)','俄语 (ru)'],
'langEn':['English (en)','英语 (en)'],
'langZh':['Chinese (zh)','中文 (zh)'],
'langUk':['Ukrainian (uk)','乌克兰语 (uk)'],
'langDe':['German (de)','德语 (de)'],
'dictationHint':['Speech is chunked at pauses into the input.','语音按停顿自动切句，文字实时追加至输入框。'],
'pauseMs':['Pause that ends a phrase, ms','断句静音停顿时长（毫秒）'],
'pauseHint':['Pause duration that triggers phrase cut','数值越小切分越频繁、出字越快，但可能切断未说完的词'],
'speaking':['You are speaking…','正在说话…'],
'silence':['Pause…','停顿…'],
'normalizeTranscript':['Normalize file transcripts','规范化转写文本'],
'undo':['Undo last insert','撤销上次插入'],
'undone':['Insert undone','插入已撤销'],
'nothingToUndo':['Nothing to undo','没有可撤销的内容'],
'clipping':['Clipping','爆音'],
'clippingHint':['Too loud (clipping)','音量过大（爆音截断）'],
'lowVolume':['Low signal','信号微弱'],
'lowVolumeHint':['Speak louder','请提高音量'],
'vadEngine':['VAD engine','VAD 引擎'],
'vadEngineHint':['Silero VAD (ONNX/WASM), the RMS/ZCR heuristic, or a classic amplitude gate','Silero VAD（ONNX/WASM）、RMS/ZCR 启发式或传统振幅门限'],
'vadSileroOnnx':['Silero VAD (ONNX)','Silero VAD (ONNX)'],
'vadHeuristic':['Heuristic VAD (RMS/ZCR)','启发式 VAD (RMS/ZCR)'],
'vadModelUrl':['Silero ONNX model URL','Silero ONNX 模型地址'],
'vadModelUrlHint':['Optional self-hosted model; empty downloads the CDN model on first use','可选的自托管模型地址；留空时首次使用 CDN 模型'],
'vadAmplitude':['Amplitude gate','振幅门限'],
'streamingWs':['Streaming WebSocket','流式 WebSocket'],
'streamingWsHint':['Real-time WebSocket audio streaming to local ASR','向本地 ASR 实时通过 WebSocket 流式传输音频'],
'beep':['Beep on start/stop','启停提示音'],
'localOnly':['Local whisper only','仅使用本地 whisper'],
'privacyLocal':['local','本地'],
'privacyCloud':['cloud','云端'],
'privacyBrowser':['browser','浏览器'],
'privacyCustom':['custom','自定义'],
'cloudAudioWarning':['Audio from this chain can be sent to a cloud provider.','此链路的音频可能发送到云端服务商。'],
'customAudioWarning':['Custom endpoints may be remote; check their privacy policy.','自定义端点可能位于远程，请确认其隐私策略。'],
'privacyWarnings':['Privacy badges & cloud warning','隐私标记与云端提示'],
'privacyWarningsHint':['Show local/cloud/browser badges and warn before cloud audio.','在备用链中显示本地/云端/浏览器标记，并在使用云端音频时提示。'],
'redactPII':['Redact secrets & PII','脱敏密钥与个人数据'],
'redactPIIHint':['Remove keys, tokens, e-mails and card numbers before text goes to a cloud model.','文本发送到云端模型前，移除密钥、令牌、邮箱和卡号。'],
'costTracking':['Cost tracking','成本统计'],
'costTrackingHint':['Estimate cloud recognition cost in the provider dashboard.','在服务商面板中估算云端识别成本。'],
'cloudInterim':['Cloud interim streaming','云端 interim 流式'],
'audioPreprocess':['Audio preprocessing','音频预处理'],
'audioCompressor':['Speech compressor','语音压缩器'],
'audioNormalize':['Normalize local WAV','本地 WAV 归一化'],
'workspaceGlossary':['Workspace glossary','工作区词汇表'],
'voiceDrafts':['Voice drafts','语音草稿'],
'voiceEditing':['Voice text editing','语音文本编辑'],
'circuitBreaker':['Provider circuit breaker','服务商熔断'],
'dailyBudget':['Daily cloud budget (USD)','每日云端预算 (USD)'],
'dailyBudgetHint':['0 disables; when reached only local/browser providers run','0 为关闭；达到后仅使用本地/浏览器服务商'],
'selectTextFirst':['Select text first','请先选择文本'],
'draftNoText':['No text for the draft','没有可用的草稿文本'],
'draftFailed':['Draft generation failed','草稿生成失败'],
'draftReady':['Draft inserted','草稿已插入'],
'editFailed':['Text edit failed','文本编辑失败'],
'editApplied':['Selection rewritten','选中文本已改写'],
'sendDelay':['Dictation send delay (ms)','听写延迟追加 (ms)'],
'sendDelayHint':['Wait before appending a dictated phrase, with a cancel window. 0 = off','追加听写文本前的缓冲等待时间，允许撤回。0 为关闭'],
'mic':['Microphone','麦克风设备'],
'micDefault':['System default','系统默认'],
'vocabulary':['Custom vocabulary (one word per line)','自定义词汇表（每行一个词）'],
'polish':['Polish transcript with model','模型润色转写文本'],
'stream':['Continuous dictation','连续流式听写'],
'streamHint':['Cut phrases by a timer while you speak instead of waiting for a long pause','说话期间按定时器切分短句，无需等待长时间停顿'],
'streamChunkMs':['Stream chunk (ms)','流式切片时长 (ms)'],
'vadAdapt':['Adaptive silence','自适应静音阈值'],
'vadAdaptHint':['Auto-tune the silence threshold to the pace of your speech. 0 = fixed','根据语速动态调整停顿静音阈值。0 为固定阈值'],
'wakeWord':['Wake word','语音唤醒词'],
'wakeWordHint':['Starts recording when speech begins with phrase. Empty = off','说话以此短语开头时自动触发录音。留空为关闭'],
'bargeIn':['Barge-in','语音插话打断 (Barge-in)'],
'polishSend':['Polish whole draft before sending','发送前润色整篇草稿'],
'editablePreview':['Editable preview before send','发送前可编辑预览'],
'editPreview':['Edit','编辑'],
'sendNow':['Send','发送'],
'cancelPreview':['Cancel','取消'],
'rawText':['Raw','原文'],
'polishedText':['Polished','润色'],
'sessionMismatch':['Different chat active; canceled to prevent leak.','当前会话已切换，已拦截发送以防止串话。'],
'sessionCommands':['Voice session commands','会话语音控制指令'],
'polishBaseUrl':['Offline polish endpoint','离线润色服务端点'],
'polishBaseUrlHint':['OpenAI /chat/completions URL. Empty = harness model','兼容 OpenAI /chat/completions 的基础地址（如本地 Ollama）。留空使用 harness 模型'],
'polishModel':['Offline polish model','离线润色模型'],
'polishKeyEnv':['Offline polish key credential','离线润色密钥凭据名'],
'voiceCommandsLabel':['Voice edit commands ("new line", "paragraph")','语音编辑指令（"换行"、"段落"）'],
'messageTitle':['Voice message','语音消息'],
'messageHint':['One whole recording, sent to the agent once it is transcribed.','录制单条完整语音，转写完成后自动发送给智能体。'],
'undoMs':['Undo window, ms','撤回窗口时长（毫秒）'],
'undoHint':['How long the automatic send can still be called off','转写完成后多久以内可以随时取消发送'],
'customTitle':['Your own providers','自定义语音服务商'],
'customHint':['Any OpenAI-compatible API. The name becomes available in the chains above.','兼容 OpenAI 的任意音频 API。配置名称将出现在上方备用链中。'],
'whisperEndpoint':['Local whisper: endpoint','本地 whisper：端点地址'],
'whisperEndpointHint':['POST /inference of a whisper.cpp server','whisper.cpp 服务器的 POST /inference 接口'],
'deepgramEndpoint':['Deepgram: base URL','Deepgram：基础地址'],
'deepgramEndpointHint':['Base URL for Deepgram API (default https://api.deepgram.com)','Deepgram 或私有化部署的基础地址（默认 https://api.deepgram.com）'],
'whisperBin':['Local whisper: binary','本地 whisper：可执行文件'],
'whisperBinHint':['used when autostart is on','开启自动启动时使用'],
'whisperModel':['Local whisper: model','本地 whisper：模型文件'],
'whisperModelHint':['Absolute path to the ggml model file','ggml 模型文件的绝对路径'],
'whisperAutostart':['Autostart the local whisper','自动启动本地 whisper'],
'bilingualDeveloperPrompt':['Bilingual developer context (RU/EN)','双语开发者提示 (中/英)'],
'bilingualDeveloperPromptHint':['Hints dev terms & CLI to STT to prevent phonetic transliteration','提示常用技术术语与命令行指令，避免语音模型音译'],
'calibrateNoise':['Calibrate Noise (2s)','校准背景噪声 (2秒)'],
'calibrateNoiseHint':['Measures room noise for 2s to calibrate noise gate','测量 2 秒环境背景噪声并自动计算最佳门限'],
'calibrating':['Measuring noise…','正在测量噪声…'],
'calibratedMsg':['Gate set: {db} dB (ambient: {noise} dB)','门限已设置为: {db} dB (背景噪声: {noise} dB)'],
'calibratedValue':['Calibrated','已校准'],
'save':['Save','保存'],
'saved':['Saved ✓','已保存 ✓'],
'openrouterWarning':['OpenRouter lacks /audio/transcriptions — use openai-chat-audio template','OpenRouter 无 /audio/transcriptions 端点 — 请选用 openai-chat-audio 模板'],
'noiseSuppression':['Hardware noise suppression','硬件级降噪'],
'contextGlossary':['Context glossary injection','上下文专业词汇注入'],
'providerDashboard':['Provider Latency & Health','服务商延迟与健康监控'],
'costTotal':['Total cost','总成本'],
'costRecent':['Recent cost','近期成本'],
'failoverTitle':['Failover timeline','故障转移时间线'],
'failoverEmpty':['No failovers yet','暂无故障转移'],
'redactionTitle':['Redacted secrets/PII','已脱敏的密钥/个人信息'],
'successRate':['Success','成功率'],
'fast':['Fast','极速'],
'normal':['Normal','正常'],
'slow':['Slow','较慢'],
'error':['Error','异常'],
'idle':['No calls','无调用记录'],
'play':['Play','播放'],
'pause':['Pause','暂停'],
'listenBack':['Listen back','试听回放'],
'lastRecording':['Last voice note','最近一条语音记录'],
'sensevoiceHint':['SenseVoice-ONNX / Sherpa-ONNX · ultra-fast local STT (~50ms)','SenseVoice-ONNX / Sherpa-ONNX · 极速本地语音识别 (~50ms)'],
'sensevoiceEndpoint':['SenseVoice: endpoint','SenseVoice：端点地址'],
'sensevoiceEndpointHint':['POST endpoint of sherpa-onnx or compatible server','sherpa-onnx 或兼容服务器的 POST 端点'],
'sensevoiceBin':['SenseVoice: binary','SenseVoice：可执行文件'],
'sensevoiceBinHint':['used when autostart is on','开启自动启动时使用'],
'sensevoiceModel':['SenseVoice: model path','SenseVoice：模型路径'],
'sensevoiceModelHint':['Absolute path or identifier of the SenseVoice / sherpa-onnx model','SenseVoice / sherpa-onnx 模型的绝对路径或标识符'],
'sensevoiceAutostart':['Autostart the SenseVoice server','自动启动 SenseVoice 服务'],
'visualizerStyle':['Audio visualizer style','音频动态波形样式'],
'visLiquidWave':['Liquid Wave','流体水波 (Liquid Wave)'],
'visDynamicOrb':['Dynamic Orb','动态脉冲球体 (Dynamic Orb)'],
'visBars':['Classic Bars','经典频条 (Classic Bars)'],
'visOff':['Off','关闭'],
'statusTitle':['Connection & Engine Status','连接与引擎状态看板'],
'refreshStats':['Refresh Stats','刷新状态'],
'hardwareTitle':['Hardware & Local Engines','硬件与本地引擎'],
'hardwareDesc':['Microphone device, local whisper.cpp and SenseVoice runtime settings.','麦克风输入设备、本地 whisper.cpp 与 SenseVoice 运行时配置。'],
'uiError':['Voice UI Error:','语音界面错误：'],
'retry':['Retry','重试'],
'testMic':['Test Mic','测试麦克风'],
'stopTest':['Stop Test','停止测试'],
'micLevel':['Mic level','麦克风电平'],
'noiseGate':['Noise Gate (dB)','噪声门 (dB)'],
'noiseGateHint':['Mute background fan hum and keyboard clicks below threshold. Off = disabled','静音切除低于阈值的风扇嗡嗡声与机械键盘敲击声。Off = 关闭'],
'noiseGateOff':['Off','关闭'],
'versionTitle':['Plugin Version & Updates','插件版本与更新'],
'versionHint':['Check for new versions and update directly from npm.','检查新版本并直接从 npm 更新。'],
'updateAvailable':['Update available','有可用更新'],
'upToDate':['Up to date','已是最新版本'],
'updateNow':['Update now','立即更新'],
'updating':['Updating…','正在更新…'],
'updateSuccess':['Updated successfully! Restart DSH to apply.','更新成功！请重启 DSH 生效。'],
'updateCheckFailed':['Update check failed','检查更新失败'],
'profileLockedPid':['Profile locked by PID {pid}. Check operator recovery procedure.','配置文件已被进程锁定 (PID {pid})。若残留请按受控操作员恢复流程处理。'],
'profileLockedExisting':['Profile locked by lockfile. Check operator recovery procedure.','配置文件已被现有锁定文件锁定。若残留请按受控操作员恢复流程处理。'],
'profileLockCheckError':['Profile lock check failed. Filesystem inspection required.','检查配置文件锁失败。需排查文件系统，请勿直接删除锁文件。'],
'checkingUpdates':['Checking updates…','正在检查更新…'],
'updateStatusUnknown':['Version status unknown','版本状态未知'],
'modelManagerTitle':['Local Model Manager','本地模型管理器'],
'modelManagerDesc':['whisper.cpp and sherpa-onnx catalog with disk usage, SHA-256 checks and one-click activation.','whisper.cpp 与 sherpa-onnx 模型目录，显示磁盘占用、SHA-256 校验与一键启用。'],
'modelManagerEmpty':['No models found.','未找到模型。'],
'modelDiskUsage':['on disk','磁盘占用'],
'modelShaPinned':['SHA-256 pinned','已锁定 SHA-256'],
'modelUnverified':['checksum not pinned','校验和未锁定'],
'modelActive':['Active','已启用'],
'modelInstall':['Install','安装'],
'modelRemove':['Remove','删除'],
'modelActivate':['Activate','启用'],
'modelInstalling':['Installing…','正在安装…'],
'turnTakingTitle':['Turn-Taking & Audio Coordination','轮流对话与音频协同'],
'turnTakingDesc':['Prevents assistant audio feedback into mic.','协调听与说，避免扬声器播放的声音被麦克风二次拾音。'],
'gatedTurnTaking':['Gated Mode (mute mic while assistant is speaking)','门控模式 (助手播报时麦克风自动静音)'],
'bargeInDesc':['True Barge-In (speaking interrupts assistant speech)','实时打断 (说话时立即打断助手朗读)'],
'smartActionsTitle':['Hands-free & Smart Actions','免提与智能指令'],
'audioFeedback':['Audio cues','声音提示'],
'showDictationModeBtn':['Dictation mode button','听写模式按钮'],
'showDictationBtn':['Voice typing button','语音输入按钮'],
'showMessageBtn':['Voice message button','语音消息按钮'],
'autoSendVisualRing':['Silence Ring countdown animation','环形倒计时动画指示器'],
'voiceActionsLabel':['Voice action commands ("send", "cancel", "clear", "new line")','语音动作指令 ("发送", "取消", "清空", "换行")'],
'liveInterimPreview':['Live speech preview (ghost text preview)','实时语音文本预览 (幽灵文本)'],
'structuredPromptVoice':['Spoken answers for interactive choice prompts','语音应答交互式选择提示'],
'modeVerbatim':['Verbatim','逐字直录'],
'modeClean':['Clean Text','清爽文本'],
'modeTask':['Agent Task','智能体任务'],
'modeNote':['Note','便签备忘'],
'modeBug':['Bug Report','缺陷报告'],
'promptBug':['Bug report prompt','缺陷报告提示词'],
'promptBugPlaceholder':['Default: problem summary, symptoms, repro steps, expected behavior','默认：问题概要、异常现象、复现步骤、预期行为'],
'dictationModeTitle':['Dictation Post-Processing Mode','听写后处理模式'],
'dictationModeDesc':['Dictation post-processing: Verbatim (no LLM), Clean (punct & fillers), Agent task, or Note.','听写文本后处理：逐字直录（零LLM）、清爽文本、智能体任务或便签。'],
'dictationPromptsTitle':['Dictation Prompt Templates','听写提示词模板'],
'dictationPromptsDesc':['Custom templates for dictation modes. Use {text} as speech placeholder.','自定义听写后处理提示词模板。使用 {text} 作为识别语音的占位符。'],
'promptClean':['Clean text prompt','清爽文本提示词'],
'promptTask':['Agent task prompt','智能体任务提示词'],
'promptNote':['Note prompt','便签提示词'],
'resetPrompts':['Reset to defaults','恢复默认模板'],
'voiceMacrosTitle':['Voice Macros','语音动作宏'],
'voiceMacrosDesc':['Spoken triggers expanded into prompt templates.','语音触发词自动展开为结构化提示词模板。'],
'addMacro':['Add macro','添加动作宏'],
'macroTrigger':['Spoken trigger phrase','语音触发短语'],
'macroTemplate':['Expanded prompt template','展开提示词模板'],
'macroDelete':['Delete','删除'],
'jargonTitle':['Developer Lexicon & IT Jargon','开发者词汇与 IT 术语'],
'techJargonCorrection':['Auto-correct technical jargon (GitHub, Docker, pnpm, Kubernetes, etc.)','自动校正开发术语 (GitHub, Docker, pnpm, Kubernetes 等)'],
'jargonAdd':['Add replacement','添加替换项'],
'jargonPlaceholder':['k8s -> kubernetes\npr -> pull request','k8s -> kubernetes\npr -> pull request'],
'voiceInput':['Voice input','语音输入'],
'assistantSpeakingGated':['Assistant speaking (gated mode)','助手正在发言（门控模式）'],
'jargonFormatHint':[' (spoken -> replacement)',' (口语 -> 替换文本)'],
'errorPrefix':['Error','错误'],
'wizardTitle':['First-Run Setup & Diagnostics Wizard','首次启动与麦克风诊断向导'],
'wizardDesc':['Diagnostics: check HTTPS/context, microphone access, audio level, and STT round-trip.','分步诊断检查：安全上下文、麦克风权限、音频信号电平及实时 STT 回环测试。'],
'wizardBtnLaunch':['Launch Mic & STT Wizard','启动麦克风与 STT 诊断向导'],
'wizardClose':['Close Wizard','关闭向导'],
'wizardStep1':['1. Audio & Environment','1. 音频与运行环境'],
'wizardStep2':['2. Live Signal Test','2. 实时信号测试'],
'wizardStep3':['3. STT Transcription Test','3. STT 识别回环测试'],
'wizardSecureContextOk':['Secure context / HTTPS verified','安全上下文 / HTTPS 已验证'],
'wizardSecureContextBad':['Insecure context (HTTPS or localhost required)','非安全上下文（需 HTTPS 或 localhost）'],
'wizardMediaDevicesOk':['Browser mediaDevices API supported','浏览器 mediaDevices API 支持正常'],
'wizardMediaDevicesBad':['Browser mediaDevices API missing','浏览器缺少 mediaDevices API 支持'],
'wizardMediaRecorderOk':['MediaRecorder API supported','MediaRecorder API 支持正常'],
'wizardMediaRecorderBad':['MediaRecorder API unsupported in this browser','当前浏览器不支持 MediaRecorder API'],
'wizardMicPermissionOk':['Microphone permission granted','麦克风权限已授予'],
'wizardMicPermissionPrompt':['Microphone permission not yet granted','尚未获得麦克风授权'],
'wizardMicPermissionBad':['Microphone permission denied','麦克风权限被拒绝'],
'wizardRequestMic':['Request Microphone Access','请求麦克风权限'],
'wizardMicLabel':['Microphone input device:','麦克风输入设备：'],
'wizardStartSignalCheck':['Start Audio Level Test','开始音频电平测试'],
'wizardStopSignalCheck':['Stop Audio Test','停止音频测试'],
'wizardSignalOk':['Audio signal detected (RMS: {level}%)','检测到音频信号 (RMS: {level}%)'],
'wizardSignalZero':['Zero audio level detected - speak into microphone or select correct device','未检测到声音信号 — 请对着麦克风说话或选择正确设备'],
'wizardSignalTesting':['Listening for audio signal… speak into your microphone','正在监听声音信号… 请对着麦克风发声'],
'wizardProviderLabel':['Active STT engine & model:','当前语音引擎与模型：'],
'wizardProcessingArea':['Processing area:','处理区域：'],
'wizardAreaBrowser':['In-browser (WebGPU / WebSpeech)','浏览器端处理 (WebGPU / WebSpeech)'],
'wizardAreaServer':['Local MiniPC server (SenseVoice / Whisper)','本地服务器处理 (SenseVoice / Whisper)'],
'wizardAreaCloud':['Remote cloud provider','远程云端服务'],
'wizardStartTestRecord':['Record 3-Second Test Phrase','录制 3 秒测试语句'],
'wizardRecordingTest':['Recording test phrase… speak now ({left}s)','正在录制测试音频… 请说话 ({left}秒)'],
'wizardTranscribingTest':['Transcribing test phrase…','正在请求语音识别…'],
'wizardTestSuccess':['STT verified! Latency: {latency}ms','STT 链路验证成功！耗时：{latency}毫秒'],
'wizardTestEmpty':['No speech detected. Please speak clearly and retry.','录音中未检测到有效语音，请清晰发音后重试。'],
'wizardTestFailed':['STT test failed: {error}','STT 测试失败：{error}'],
'wizardNextStepHint':['Next step: {hint}','建议下一步：{hint}'],
'wizardHintPermission':['Click "Request Microphone Access" and allow browser permission prompt.','点击“请求麦克风权限”并在浏览器弹窗中允许访问。'],
'wizardHintDevice':['Check microphone connection or select a different input device.','检查麦克风硬件连接或切换选择其他输入设备。'],
'wizardHintHttps':['Open DeepSeek Harness via HTTPS or localhost address.','请通过 HTTPS 或 localhost 访问 DeepSeek Harness。'],
'wizardHintProvider':['Configure STT engine credentials or install SenseVoice model below.','请在下方配置 STT 密钥凭据或一键安装 SenseVoice 本地模型。'],
'wizardHintWinDesktop':['Windows Settings → Microphone: enable desktop access.','系统麦克风被阻止。请在 Windows【设置】→【隐私和安全性】→【麦克风】中开启最下方的【允许桌面应用访问你的麦克风】。'],
'wizardHintWinBrowser':['Allow microphone access in browser address bar.','麦克风权限被拒绝。请在浏览器地址栏允许麦克风权限，或在 Windows【设置】→【隐私和安全性】→【麦克风】中开启访问。'],
'wizardHintMacDesktop':['macOS Settings → Microphone: enable DSH.','系统麦克风被阻止。请在 macOS【系统设置】→【隐私与安全性】→【麦克风】中勾选允许 DSH Desktop。'],
'wizardOpenWinMicSettings':['Open Windows Mic Settings','打开系统麦克风设置'],
'wizardFinishSuccess':['Setup & Verification Complete','设置与验证已完成'],
'wizardSkip':['Skip Wizard','跳过向导'],
'wizardStatusCompleted':['Mic & STT verified','麦克风与 STT 诊断已就绪'],
'exportDiagnosticsBtn':['Export Diagnostics','导出诊断'],
'exportingDiagnostics':['Exporting report…','正在导出报告…'],
'diagnosticsExportSuccess':['Report downloaded','诊断报告已下载'],
'recentRecognitionsTitle':['Recent Recognitions','近期识别遥测详情'],
'noRecognitionsYet':['No recent recognition records yet.','暂无近期识别记录。'],
'diagVad':['VAD: {ms}ms','VAD：{ms}毫秒'],
'diagStt':['STT: {ms}ms','STT：{ms}毫秒'],
'diagPolish':['Polish: {ms}ms','后处理：{ms}毫秒'],
'diagTotal':['Total: {ms}ms','总耗时：{ms}毫秒'],
'diagBytes':['Audio: {bytes} B','音频大小：{bytes} 字节'],
'diagWords':['Words: {count}','词数：{count}'],
'diagExportNotice':['Exported JSON contains anonymized timings and error codes.','导出的 JSON 报告包含脱敏的耗时统计、备用链尝试、MIME 格式与错误码，不含任何原始音频或语音文本。'],
'hostOnline':['Host online','后端在线'],
'hostOffline':['Host unreachable','后端不可用'],
'whisperReady':['Whisper ready','Whisper 已就绪'],
'whisperStopped':['Whisper stopped','Whisper 已停止'],
'providersAvailable':['providers available','个服务商可用'],
'macroEmpty':['No macros configured.','未配置宏指令。'],
'macroTemplateArgHint':[' (use {text} for argument)','（使用 {text} 作为参数）'],
'noiseGateLow':['-50 dB (Low)','-50 dB (轻微静音)'],
'noiseGateStandard':['-45 dB (Default)','-45 dB (标准默认)'],
'noiseGateMedium':['-35 dB (Medium)','-35 dB (中等室内)'],
'noiseGateHigh':['-25 dB (High)','-25 dB (高降噪 / 机械键盘)'],
'npuCpu':['CPU (Standard)','CPU (标准)'],
'promptCleanPlaceholder':['Punctuation & filler cleanup','默认：标点符号与语气词清洗'],
'promptTaskPlaceholder':['Structured task format','默认：结构化问题/产出/约束/标准'],
'promptNotePlaceholder':['Key points & action items','默认：核心要点与待办事项总结'],
'settingsConflict':['Settings conflict: parallel changes detected','设置冲突：检测到并行修改'],
'saveFailedFallback':['Save failed','保存失败'],
'benchmarkFailed':['Benchmark failed','基准测试失败'],
'networkError':['Network error','网络错误'],
'benchmarkOffline':['Offline','离线'],
'benchmarkCores':['Cores','核心数'],
'benchmarkCoresUnit':['cores','核'],
'benchRatingUltraFast':['Ultra-fast','极速'],
'benchRatingRealtime':['Real-time','实时'],
'sttFallback':['STT','STT'],
'failLabel':['fail','失败'],
'msShort':['ms','毫秒'],
'transcriptionTimeout':['Transcription timed out','语音识别请求超时'],
'audioContextUnsupported':['AudioContext not supported','不支持 AudioContext'],
'audioReadFailed':['failed to read audio','读取音频失败'],
'fileReaderUnsupported':['FileReader not supported','不支持 FileReader'],
'benchmarkNoAsrServer':['Local ASR offline. Hardware detected.','本地 ASR 服务未启动。已检测到硬件加速支持。'],
'transcribeFile':['Transcribe file','转写文件'],
'insertTranscript':['Insert','插入'],
'cloudStreaming':['Cloud streaming','云端流式'],
'localStreaming':['Local streaming','本地流式'],
'localStreamIntervalMs':['Local interval, ms','本地间隔 (ms)'],
'learnFromEdits':['Learn from edits','从编辑学习'],
'hotkeysTitle':['Hotkeys','快捷键'],
'addHotkey':['Add key','添加按键'],
'hotkeyModeHold':['Hold','按住'],
'hotkeyModeToggle':['Toggle','切换'],
'hotkeyConflict':['Duplicate key','按键重复'],
'learnedTitle':['Learned fixes','学习替换'],
'starCta':['⭐ Star on GitHub','⭐ GitHub 加星']
}
const en = {}
const zh = {}
for (const key of Object.keys(I18N)) { en[key] = I18N[key][0]; zh[key] = I18N[key][1] }
let moduleT = (key) => en[key] || key
const t = (key) => moduleT(key)
const CSS =
'.dvo-btn{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0;user-select:none;touch-action:manipulation}.dvo-btn:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}.dvo-btn[data-err="1"]{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary)}.dvo-pill{display:flex;align-items:center;gap:10px;height:52px;border-radius:26px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);padding:0 14px;width:100%;max-width:720px;margin:0 auto;box-shadow:0 8px 24px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);user-select:none;-webkit-user-select:none}.dvo-chev-icon{width:14px;height:14px;display:block;flex:none}.dvo-pbtn{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;cursor:pointer;padding:0;flex:none;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);user-select:none;touch-action:manipulation}.dvo-pbtn:hover{background:var(--dsw-alias-bg-layer-2)}.dvo-wave{flex:1;min-width:0;max-width:100%;height:40px;width:100%;color:var(--dsw-alias-label-primary)}.dvo-status{display:flex;align-items:center;gap:8px;color:var(--dsw-alias-label-secondary);font-size:13px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dvo-err{color:var(--dsw-alias-state-error-primary)}.dvo-count{font-variant-numeric:tabular-nums;font-size:13px;color:var(--dsw-alias-label-secondary)}.dvo-spin{animation:dvo-spin 1s linear infinite}@keyframes dvo-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}.dvo-btn-active{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}.dvo-audio-wrap{display:flex;align-items:center;gap:8px;padding:2px 10px;background:var(--dsw-alias-bg-layer-2);border-radius:14px;border:1px solid var(--dsw-alias-border-l1)}.dvo-audio-play{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-layer-1);border:0;cursor:pointer;padding:0}.dvo-audio-play:hover{opacity:0.9}.dvo-audio-time{font-size:12px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}.dvo-dash{display:flex;flex-direction:column;gap:8px;margin-top:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px}.dvo-dash-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:4px}.dvo-dash-item{display:flex;flex-direction:column;gap:4px;padding:8px 10px;background:var(--dsw-alias-bg-layer-3);border:1px solid var(--dsw-alias-border-l1);border-radius:8px}.dvo-dash-name{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}.dvo-dash-row{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--dsw-alias-label-secondary)}.dvo-badge{display:inline-flex;align-items:center;font-size:11px;padding:1px 6px;border-radius:6px;font-weight:600}.dvo-badge-fast{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-success-primary);border:1px solid var(--dsw-alias-state-success-primary)}.dvo-badge-norm{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-warn-primary);border:1px solid var(--dsw-alias-state-warn-primary)}.dvo-badge-slow{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-warn-primary);border:1px solid var(--dsw-alias-border-l2)}.dvo-badge-err{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary);border:1px solid var(--dsw-alias-state-error-primary)}.dvo-badge-idle{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary)}.dvo-mic-test{display:flex;align-items:center;gap:10px;margin-top:8px;padding:6px 12px;background:var(--dsw-alias-bg-layer-2);border-radius:8px;border:1px solid var(--dsw-alias-border-l1)}.dvo-meter-bar{flex:1;height:8px;background:var(--dsw-alias-bg-layer-3);border-radius:4px;overflow:hidden;position:relative}.dvo-meter-fill{height:100%;background:var(--dsw-alias-state-success-primary);border-radius:4px;transition:width 60ms ease-out}.dvo-meter-gate{position:absolute;top:0;bottom:0;width:2px;background:var(--dsw-alias-state-warn-primary);box-shadow:0 0 4px var(--dsw-alias-state-warn-primary);z-index:2;pointer-events:none}.dvo-silence-ring{width:34px;height:34px;transform:rotate(-90deg);flex:none}.dvo-ring-bg{fill:none;stroke:var(--dsw-alias-border-l1);stroke-width:2.5}.dvo-ring-fg{fill:none;stroke:var(--dsw-alias-brand-primary);stroke-width:2.5;stroke-linecap:round;transition:stroke-dashoffset 100ms linear}.dvo-ghost{font-style:italic;color:var(--dsw-alias-label-tertiary);margin-left:6px;max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}.dvo-installer-box{display:flex;flex-direction:column;gap:8px;padding:10px 12px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;margin-top:8px}.dvo-progress-bar{height:6px;width:100%;background:var(--dsw-alias-bg-layer-3);border-radius:3px;overflow:hidden}.dvo-progress-fill{height:100%;background:var(--dsw-alias-brand-primary);transition:width 150ms ease}.dvo-pill-preview{display:flex;flex-direction:column;gap:8px;padding:10px 14px;border-radius:18px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);width:100%;max-width:720px;margin:0 auto;box-shadow:0 8px 24px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);box-sizing:border-box}.dvo-preview-header{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%}.dvo-preview-tabs{display:inline-flex;align-items:center;gap:4px;background:var(--dsw-alias-bg-layer-2);padding:2px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1)}.dvo-tab-btn{border:none;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:500;padding:3px 10px;border-radius:10px;cursor:pointer;transition:all 150ms ease}.dvo-tab-btn:hover{color:var(--dsw-alias-label-primary)}.dvo-tab-btn-active{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:0 1px 3px color-mix(in srgb, var(--dsw-alias-label-primary) 15%, transparent)}.dvo-preview-body{display:flex;align-items:center;gap:8px;width:100%}.dvo-preview-text{flex:1;font-size:13px;color:var(--dsw-alias-label-primary);line-height:1.4;word-break:break-word;max-height:80px;overflow-y:auto;padding:2px 0}.dvo-preview-input{flex:1;font-size:13px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:6px 8px;outline:none;font-family:inherit;width:100%}.dvo-preview-input:focus{border-color:var(--dsw-alias-brand-primary)}.dvo-btn-send{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;cursor:pointer;padding:0;flex:none;border:none;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-layer-1);transition:opacity 150ms ease}.dvo-btn-send:hover{opacity:0.9}.dvo-warn-banner{font-size:12px;color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);border:1px solid var(--dsw-alias-state-error-primary);padding:4px 8px;border-radius:6px;margin-top:4px}.dvo-mode-pill-btn{display:inline-flex;align-items:center;justify-content:center;height:28px;padding:0 8px;font-size:11px;font-weight:600;border-radius:14px;cursor:pointer;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);user-select:none;transition:all 150ms ease}.dvo-mode-pill-btn:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-primary)}.dvo-mode-badge{font-size:11px;font-weight:600;padding:2px 6px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);margin-right:4px}.dvo-macro-item{display:flex;flex-direction:column;gap:6px;padding:8px 10px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;margin-top:6px}.dvo-wave-clipping{color:var(--dsw-alias-state-warn-primary)!important;}.dvo-wave-low{color:var(--dsw-alias-label-secondary)!important;}.dvo-quality-badge{font-size:11px;padding:1px 6px;border-radius:4px;font-weight:500;display:inline-flex;align-items:center;gap:3px;}.dvo-quality-clipping{color:var(--dsw-alias-state-warn-primary);background:var(--dsw-alias-bg-layer-2);}.dvo-quality-low{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);}.dvo-undo-badge{font-size:11px;padding:2px 6px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);display:inline-flex;align-items:center;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.dvo-file-panel{position:fixed;right:16px;bottom:96px;width:320px;max-height:40vh;overflow:auto;z-index:60;padding:10px;border-radius:10px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);font-size:12px}.dvo-file-panel .cb-btn{margin:6px 6px 0 0}'
const cssId = 'dsh-voice/client.module.css'
if (HAS_DOC && !document.querySelector('style[data-dsh-plugin="dsh-voice"][data-plugin-css="' + cssId + '"]')) {const tag = document.createElement('style')
tag.textContent = CSS
tag.setAttribute('data-dsh-plugin', 'dsh-voice')
tag.dataset.pluginCss = cssId
document.head.appendChild(tag)
}
const DESIGN_TOKENS = {
surface: {
cardBg: 'var(--dsw-alias-bg-layer-3)',
elevatedBg: 'var(--dsw-alias-bg-layer-2)',
border: 'var(--dsw-alias-border-l2)',
},
text: {
primary: 'var(--dsw-alias-label-primary)',
secondary: 'var(--dsw-alias-label-secondary)',
tertiary: 'var(--dsw-alias-label-tertiary)',
brand: 'var(--dsw-alias-brand-text)',
},
state: {
success: 'var(--dsw-alias-state-success-primary)',
warning: 'var(--dsw-alias-state-warn-primary)',
danger: 'var(--dsw-alias-state-error-primary)',
},
radius: {
sm: '6px',
md: '8px',
lg: '12px',
pill: '999px',
},
space: {
xs: '4px',
sm: '8px',
md: '12px',
lg: '16px',
},
font: {
xs: '11px',
sm: '12px',
md: '13px',
lg: '15px',
},
}
let _ac = null
function playAudioCue(t, { enabled = true } = {}) {
if (!enabled || typeof window === 'undefined') return
try {
const C = window.AudioContext || window.webkitAudioContext
if (!C) return
if (!_ac || _ac.state === 'closed') _ac = new C()
if (_ac.state === 'suspended') _ac.resume().catch(() => 0)
const n = _ac.currentTime, o = _ac.createOscillator(), g = _ac.createGain()
o.connect(g); g.connect(_ac.destination)
if (t === 'start') {
o.frequency.setValueAtTime(440, n); o.frequency.exponentialRampToValueAtTime(880, n + 0.035)
g.gain.setValueAtTime(0.04, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.04)
o.start(n); o.stop(n + 0.045)
} else if (t === 'stop') {
o.frequency.setValueAtTime(700, n); o.frequency.exponentialRampToValueAtTime(350, n + 0.035)
g.gain.setValueAtTime(0.04, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.04)
o.start(n); o.stop(n + 0.045)
} else if (t === 'success') {
o.type = 'triangle'; o.frequency.setValueAtTime(587.33, n); o.frequency.setValueAtTime(880, n + 0.02)
g.gain.setValueAtTime(0.035, n); g.gain.exponentialRampToValueAtTime(0.001, n + 0.06)
o.start(n); o.stop(n + 0.065)
}
} catch {   void 0 }
}
const DEV_TRANSLIT = Object.fromEntries('а:a,б:b,в:v,г:g,д:d,е:e,ё:yo,ж:zh,з:z,и:i,й:y,к:k,л:l,м:m,н:n,о:o,п:p,р:r,с:s,т:t,у:u,ф:f,х:h,ц:ts,ч:ch,ш:sh,щ:sch,ъ:,ы:y,ь:,э:e,ю:yu,я:ya'.split(',').map((s) => s.split(':')))
const CLIENT_DEV_WORDS = Object.fromEntries('юзер:user,айди:id,нейм:name,дата:data,инфо:info,токен:token,конфиг:config,статус:status,счетчик:count,ошибка:error,ключ:key,сервис:service,клиент:client,хэндлер:handler'.split(',').map((s) => s.split(':')))
function transliterateDevWord(w) {
const low = String(w || '').toLowerCase()
return CLIENT_DEV_WORDS[low] || low.split('').map((c) => DEV_TRANSLIT[c] || c).join('')
}
function devWordsOf(str) {
return String(str || '').trim().split(/[\s_-]+/).filter(Boolean).map(transliterateDevWord)
}
const caseFn = {
c: (ws) => ws.length ? ws[0].toLowerCase() + ws.slice(1).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('') : '',
p: (ws) => ws.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(''),
s: (ws) => ws.map((w) => w.toLowerCase()).join('_'),
u: (ws) => ws.map((w) => w.toUpperCase()).join('_'),
k: (ws) => ws.map((w) => w.toLowerCase()).join('-'),
}
function formatCasingClient(str, tc) {
const c = String(tc || '').toLowerCase()
const ws = devWordsOf(str)
const f = /camel|кэмел/.test(c) ? caseFn.c : /snake|снейк/.test(c) ? caseFn.s : /constant|констант|upper|апер/.test(c) ? caseFn.u : /kebab|кебаб/.test(c) ? caseFn.k : /pascal|паскаль/.test(c) ? caseFn.p : null
return f ? f(ws) : str
}
const CLIENT_CASING_TARGETS = '(?:(?:camel|кэмел|snake|снейк|constant|upper|kebab|кебаб|pascal|паскаль)[-_\\s]*(?:case|кейс|snake)?|констант(?:у|а)?|апер[-_\\s]*снейк)'
function applyCodeCasing(text) {
const kw = new RegExp('(^|[.,!?\\s])(?:переменн(?:ую|ая)|функци(?:ю|я)|метод|констант(?:у|а)|класс|компонент|тип|поле|var(?:iable)?|func(?:tion)?|method|const(?:ant)?|class|component)\\s+([a-zA-Zа-яА-ЯёЁ0-9_-]+(?:\\s+[a-zA-Zа-яА-ЯёЁ0-9_-]+){0,3})\\s+(?:в|to|in)\\s+(' + CLIENT_CASING_TARGETS + ')(?=[.,!?\\s]|$)', 'gi')
const sfx = new RegExp('(^|[.,!?\\s])([a-zA-Zа-яА-ЯёЁ0-9_-]+(?:\\s+[a-zA-Zа-яА-ЯёЁ0-9_-]+){0,2})\\s+(?:в|to|in)\\s+(' + CLIENT_CASING_TARGETS + ')(?=[.,!?\\s]|$)', 'gi')
return String(text || '')
.replace(kw, (_, lead, words, tc) => (lead || '') + formatCasingClient(words, tc))
.replace(sfx, (_, lead, words, tc) => (lead || '') + formatCasingClient(words, tc))
}
function cleanFillerWords(text) {
return String(text || '')
.replace(/(?<![a-zA-Zа-яА-ЯёЁ0-9])([a-zA-Zа-яА-ЯёЁ0-9]+)\s+\1(?![a-zA-Zа-яА-ЯёЁ0-9])/gi, '$1')
.replace(/(?<![a-zA-Zа-яА-ЯёЁ0-9])(?:ну\s+типа|как\s+бы|в\s+общем-то|так\s+сказать|короче\s+говоря|ээ+|мм+)(?![a-zA-Zа-яА-ЯёЁ0-9])/gi, '')
.replace(/(^|[.,!?\s])(?:ну|типа|короче|uh+|um+|you\s+know|basically|sort\s+of|kind\s+of)(?=[.,!?\s]|$)/gi, '$1')
.replace(/\s+/g, ' ')
.replace(/\s+([.,!?])/g, '$1')
.trim()
}
const DEFAULT_API_TIMEOUT_MS = 15000
const apiClient = {
_timeoutMs: DEFAULT_API_TIMEOUT_MS,
_timeoutOverrideMs: 0,
request(url, opts = {}) {
const { timeoutMs, ...init } = opts
if (init.signal) return fetch(url, init)
const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
const ms = this._timeoutOverrideMs || (Number(timeoutMs) > 0 ? Number(timeoutMs) : this._timeoutMs)
const timer = controller ? setTimeout(() => controller.abort(), ms) : null
return fetch(url, { ...init, signal: controller ? controller.signal : undefined }).finally(() => {
if (timer) clearTimeout(timer)
})
},
getTokenHeaders() {
return HAS_WIN && window.__dshVoiceToken
? { 'x-dsh-voice-token': window.__dshVoiceToken }
: {}
},
jsonHeaders() {
return { 'Content-Type': 'application/json', ...this.getTokenHeaders() }
},
getStatus(opts = {}) {
return this.request('/dsh-voice/status', { cache: 'no-store', ...opts })
},
getConfig() {
return this.request('/dsh-voice/config', { cache: 'no-store' })
},
putConfig(payload) {
return this.request('/dsh-voice/config', {
method: 'PUT',
headers: this.jsonHeaders(),
body: JSON.stringify(payload),
})
},
transcribe(payload, opts = {}) {
return this.request('/dsh-voice/transcribe', {
method: 'POST',
headers: this.jsonHeaders(),
body: JSON.stringify(payload),
signal: opts.signal,
timeoutMs: opts.timeoutMs || 65000,
})
},
polish(payload, opts = {}) {
return this.request('/dsh-voice/polish', {
method: 'POST',
headers: this.jsonHeaders(),
body: JSON.stringify(payload),
timeoutMs: opts.timeoutMs || 60000,
})
},
getSensevoiceInstaller() {
return this.request('/dsh-voice/sensevoice-installer')
},
installSensevoice(modelType = 'sensevoice') {
return this.request('/dsh-voice/sensevoice-installer', {
method: 'POST',
headers: {
'x-dsh-plugin-update': '1',
'Content-Type': 'application/json',
},
body: JSON.stringify({ model: modelType }),
})
},
modelAction(action, modelId) {
return this.request('/dsh-voice/sensevoice-installer', {
method: 'POST',
headers: {
'x-dsh-plugin-update': '1',
'Content-Type': 'application/json',
},
body: JSON.stringify({ action, modelId }),
})
},
getUpdateStatus() {
return this.request('/api/dsh-voice/update', {
headers: { accept: 'application/json' },
cache: 'no-store',
})
},
triggerUpdate() {
return this.request('/api/dsh-voice/update', {
method: 'POST',
headers: {
'content-type': 'application/json',
'x-dsh-plugin-update': '1',
},
cache: 'no-store',
})
},
runBenchmark() {
return this.request('/dsh-voice/benchmark', {
method: 'POST',
headers: {
'x-dsh-plugin-update': '1',
'Content-Type': 'application/json',
},
timeoutMs: 120000,
})
},
exportDiagnostics() {
return this.request('/dsh-voice/diagnostics/export', { timeoutMs: 30000 })
},
getGlossary(key) {
return this.request('/dsh-voice/glossary?key=' + encodeURIComponent(key), { cache: 'no-store' })
},
saveGlossary(key, words) {
return this.request('/dsh-voice/glossary', {
method: 'POST',
headers: this.jsonHeaders(),
body: JSON.stringify({ key, words }),
})
},
createDraft(kind, text) {
return this.request('/dsh-voice/draft', {
method: 'POST',
headers: this.jsonHeaders(),
body: JSON.stringify({ kind, text }),
})
},
editText(payload) {
return this.request('/dsh-voice/edit', {
method: 'POST',
headers: this.jsonHeaders(),
body: JSON.stringify(payload),
})
},
learning() {
return this.request('/dsh-voice/learning', { cache: 'no-store' })
},
learningPost(payload) {
return this.request('/dsh-voice/learning', {
method: 'POST',
headers: this.jsonHeaders(),
body: JSON.stringify(payload),
timeoutMs: 8000,
})
},
observeCorrections(before, after) {
return this.learningPost({ action: 'observe', before, after })
},
acceptLearning(from, to) {
return this.learningPost({ action: 'accept', from, to })
},
dismissLearning(from, to) {
return this.learningPost({ action: 'dismiss', from, to })
},
clearLearning() {
return this.learningPost({ action: 'clear' })
},
loadArrayBuffer(url) {
return this.request(url, { timeoutMs: 30000 }).then((res) => {
if (!res.ok) throw new Error(`HTTP ${res.status}`)
return res.arrayBuffer()
})
},
loadExternalBytes(url, timeoutMs = 60000) {
return this.request(url, { timeoutMs }).then((res) => {
if (!res.ok) throw new Error(`HTTP ${res.status}`)
return res.arrayBuffer()
})
},
openWebSocket(url, protocols) {
return protocols && protocols.length ? new WebSocket(url, protocols) : new WebSocket(url)
},
}
function workspaceKey() {
let path = ''
let title = ''
try { path = (HAS_WIN && window.location) ? String(window.location.pathname || '') : '' } catch {   void 0 }
try { title = HAS_DOC ? String(document.title || '').slice(0, 80) : '' } catch {   void 0 }
const key = (path + '|' + title).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 120)
return key || 'default'
}
function mergeWorkspaceGlossary(words) {
const out = Array.isArray(words) ? words.slice() : []
const seen = new Set(out.map((word) => String(word).toLowerCase()))
for (const word of (voice.workspaceGlossary || [])) {
const clean = String(word || '').trim()
if (!clean) continue
const lower = clean.toLowerCase()
if (!seen.has(lower)) {
seen.add(lower)
out.push(clean)
if (out.length >= 50) break
}
}
return out
}
function createErrorBoundary(defaultSection) {
if (!React || typeof React.Component !== 'function') {
return function NoopBoundary(props) { return props?.children || null }
}
return class VoiceErrorBoundary extends React.Component {
constructor(props) {
super(props)
this.state = { hasError: false, error: null }
}
static getDerivedStateFromError(error) {
return { hasError: true, error }
}
componentDidCatch(error, errorInfo) {
const sec = (this.props && this.props.section) || defaultSection || 'ui'
console.error('[dsh-voice] React Error (' + sec + '):', error, errorInfo)
}
render() {
if (this.state.hasError) {
return h(
'div',
{ className: 'cb-alert-err', style: { margin: '8px 0', padding: '12px', borderRadius: '8px' } },
h('div', { style: { fontWeight: 600, marginBottom: '4px' } }, '⚠️ ' + t('uiError')),
h('div', { style: { fontSize: '12px', wordBreak: 'break-all' } }, String(this.state.error?.message || this.state.error)),
h(
'button',
{
type: 'button',
className: 'cb-btn',
style: { marginTop: '8px', fontSize: '12px', padding: '4px 10px' },
onClick: () => this.setState({ hasError: false, error: null }),
},
t('retry'),
),
)
}
return this.props?.children || null
}
}
}
const VoiceErrorBoundary = createErrorBoundary('voice')
const ErrorBoundary = VoiceErrorBoundary
function UiActionButton(props) {
const variant = props.variant === 'primary' ? 'cb-btn cb-btn-primary' : 'cb-btn'
const cls = props.className ? (variant + ' ' + props.className) : variant
const baseStyle = props.size === 'sm'
? { fontSize: DESIGN_TOKENS.font.sm, padding: DESIGN_TOKENS.space.xs + ' ' + DESIGN_TOKENS.space.sm }
: undefined
return React.createElement(
'button',
{
type: 'button',
className: cls,
disabled: !!props.disabled,
title: props.title,
style: baseStyle && props.style ? { ...baseStyle, ...props.style } : (props.style || baseStyle),
onClick: props.onClick,
},
props.children,
)
}
function UiStatusBadge(props) {
const kind = props.status === 'ok'
? 'cb-badge cb-badge-ok'
: (props.status === 'warn' ? 'cb-badge cb-badge-warn' : (props.status === 'err' ? 'cb-badge cb-badge-err' : 'cb-badge'))
return React.createElement('span', { className: kind, title: props.title }, props.children)
}
function UiSectionCard(props) {
return React.createElement(
'div',
{ className: 'cb-section-card', style: props.style },
props.title ? React.createElement(
'div',
{ className: 'cb-section-title' },
React.createElement('span', null, (props.icon ? props.icon + ' ' : '') + props.title),
props.actions || null,
) : null,
props.description ? React.createElement('div', { className: 'cb-section-desc' }, props.description) : null,
props.children,
)
}
function UiCheckToggle(props) {
return React.createElement(
'label',
{ className: 'cb-check-label' },
React.createElement('input', {
type: 'checkbox',
checked: !!props.checked,
disabled: !!props.disabled,
onChange: (e) => props.onChange && props.onChange(e.target.checked, e),
}),
props.label,
)
}
const voice = {
phase: 'idle',
mode: 'dictation',
error: '',
rec: null,
levels: [],
pending: null,
lastNote: null,
showPlayer: false,
interimTranscript: '',
isTtsSpeaking: false,
actionTriggered: null,
inputActions: null,
input: null,
settings: {
vadSilenceMs: 700, autoSendMs: 4000, editablePreview: true, stream: false, streamChunkMs: 1200, vadAdapt: 0,
noiseSuppression: true, contextGlossary: true,
gatedTurnTaking: true, autoSendVisualRing: true, voiceActions: true,
techJargonCorrection: true, jargonDictionary: [], liveInterimPreview: true,
structuredPromptVoice: true,
cloudInterim: false, cloudInterimIntervalMs: 1500,
audioPreprocess: true, audioHighpassHz: 80, audioLowpassHz: 8000,
audioCompressor: true, audioNormalize: true,
workspaceGlossary: true, voiceDrafts: true, voiceEditing: true,
circuitBreaker: true, dailyBudgetUsd: 0,
},
workspaceGlossary: [],
listeners: new Set(),
notify() { this.listeners.forEach((l) => l()) },
set(patch) { Object.assign(this, patch); this.notify() },
subscribe(l) { this.listeners.add(l); return () => this.listeners.delete(l) },
}
function registerGlobalLifecycle() {
if (typeof window === 'undefined') return () => {}
const onTtsStart = () => voice.set({ isTtsSpeaking: true })
const onTtsStop = () => voice.set({ isTtsSpeaking: false })
const onSettingsSaved = () => { voice._chainsPromise = null }
const onPageUnload = () => {
if (voice.rec && isFn(voice.teardownRec)) voice.teardownRec(voice.rec)
if (voice.browser) {
try { voice.browser.abort() } catch {   void 0 }
}
}
window.addEventListener('dsh:tts:start', onTtsStart)
window.addEventListener('dsh:tts:stop', onTtsStop)
window.addEventListener('dsh-voice:settings-saved', onSettingsSaved)
window.addEventListener('pagehide', onPageUnload)
window.addEventListener('beforeunload', onPageUnload)
return () => {
voice.disposed = true
window.removeEventListener('dsh:tts:start', onTtsStart)
window.removeEventListener('dsh:tts:stop', onTtsStop)
window.removeEventListener('dsh-voice:settings-saved', onSettingsSaved)
window.removeEventListener('pagehide', onPageUnload)
window.removeEventListener('beforeunload', onPageUnload)
onPageUnload()
if (isFn(voice.clearGlobalHotkey)) voice.clearGlobalHotkey()
disposeCorrectionLearner()
voice.set({ phase: 'idle', caption: '', interimTranscript: '', isTtsSpeaking: false })
}
}
function triggerBargeIn() {
if (typeof window === 'undefined') return
try {
window.dispatchEvent(new CustomEvent('dsh:tts:cancel', { bubbles: true }))
window.dispatchEvent(new CustomEvent('dsh:tts:stop', { bubbles: true }))
const audios = document.querySelectorAll('audio')
for (const a of audios) {
if (!a.paused) { try { a.pause() } catch {   void 0 } }
}
} catch {   void 0 }
voice.set({ isTtsSpeaking: false })
}
function findActiveStructuredPrompt() {
if (typeof document === 'undefined') return null
try {
const modal = document.querySelector('.dsh-structured-question, [data-dsh-dialog="question"], .dialog-prompt, .cb-modal-question')
if (modal) {
const input = modal.querySelector('textarea, input[type="text"]')
const buttons = Array.from(modal.querySelectorAll('button:not([disabled])'))
return { modal, input, buttons }
}
} catch {   void 0 }
return null
}
function submitToStructuredPrompt(text, promptInfo) {
if (!promptInfo) return false
const trimmed = String(text || '').trim().toLowerCase()
const { buttons, input } = promptInfo
if (buttons && buttons.length > 0) {
if (/^(1|первый|first|第一)$/i.test(trimmed) && buttons[0]) { buttons[0].click(); return true }
if (/^(2|второй|second|第二)$/i.test(trimmed) && buttons[1]) { buttons[1].click(); return true }
if (/^(3|третий|third|第三)$/i.test(trimmed) && buttons[2]) { buttons[2].click(); return true }
if (/^(да|yes|ok|confirm|согласен|是|好|确认|同意)$/i.test(trimmed)) {
const yesBtn = buttons.find((b) => /да|yes|ok|confirm|是|好|确认|同意/i.test(b.textContent || ''))
if (yesBtn) { yesBtn.click(); return true }
}
if (/^(нет|no|отмена|cancel|不|否|取消)$/i.test(trimmed)) {
const noBtn = buttons.find((b) => /нет|no|cancel|отмена|不|否|取消/i.test(b.textContent || ''))
if (noBtn) { noBtn.click(); return true }
}
}
if (input) {
input.value = text
input.dispatchEvent(new Event('input', { bubbles: true }))
const form = input.closest('form')
if (form) {
form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
}
return true
}
return false
}
function useVoice() {
const [, force] = React.useReducer((x) => x + 1, 0)
React.useEffect(() => voice.subscribe(force), [])
return voice
}
const ic = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
const playIcon = () => h('svg', { ...ic, viewBox: '0 0 24 24' },
h('polygon', { points: '6 4 20 12 6 20 6 4', fill: 'currentColor', stroke: 'none' }))
const pauseIcon = () => h('svg', { ...ic, viewBox: '0 0 24 24' },
h('rect', { x: 6, y: 4, width: 4, height: 16, fill: 'currentColor', stroke: 'none' }),
h('rect', { x: 14, y: 4, width: 4, height: 16, fill: 'currentColor', stroke: 'none' }))
const micIcon = () => h('svg', ic,
h('path', { d: 'M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z' }),
h('path', { d: 'M19 10v2a7 7 0 0 1-14 0v-2' }),
h('line', { x1: 12, y1: 19, x2: 12, y2: 23 }))
const waveIcon = () => h('svg', ic,
h('line', { x1: 4, y1: 10, x2: 4, y2: 14 }),
h('line', { x1: 8, y1: 7, x2: 8, y2: 17 }),
h('line', { x1: 12, y1: 4, x2: 12, y2: 20 }),
h('line', { x1: 16, y1: 7, x2: 16, y2: 17 }),
h('line', { x1: 20, y1: 10, x2: 20, y2: 14 }))
const xIcon = () => h('svg', ic,
h('line', { x1: 18, y1: 6, x2: 6, y2: 18 }),
h('line', { x1: 6, y1: 6, x2: 18, y2: 18 }))
const stopIcon = () => h('svg', ic,
h('rect', { x: 7, y: 7, width: 10, height: 10, rx: 2.5, fill: 'currentColor', stroke: 'none' }))
const spinIcon = () => h('svg', { ...ic, className: 'dvo-spin' },
h('path', { d: 'M21 12a9 9 0 1 1-6.219-8.56' }))
const warnIcon = () => h('svg', ic,
h('path', { d: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' }),
h('line', { x1: 12, y1: 9, x2: 12, y2: 13 }),
h('line', { x1: 12, y1: 17, x2: 12.01, y2: 17 }))
const undoIcon = () => h('svg', ic,
h('path', { d: 'M9 14L4 9l5-5' }),
h('path', { d: 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v.5' }))
const editIcon = () => h('svg', ic,
h('path', { d: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' }),
h('path', { d: 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' }))
const sendIcon = () => h('svg', ic,
h('line', { x1: 22, y1: 2, x2: 11, y2: 13 }),
h('polygon', { points: '22 2 15 22 11 13 2 9 22 2' }))
const chevronIcon = () => (
ChevronIcon
? h(ChevronIcon, { className: 'dvo-chev-icon' })
: h('svg', {
className: 'dvo-chev-icon',
width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none',
},
h('path', {
d: 'M4 6l4 4 4-4', stroke: 'currentColor', strokeWidth: 1.5,
strokeLinecap: 'round', strokeLinejoin: 'round',
}))
)
function focusComposer() {
if (typeof window === 'undefined') return
const actions = voice.inputActions
if (actions && isFn(actions.focus)) {
try { actions.focus(); return } catch {   void 0 }
}
try {
const el = document.querySelector('.conversation-input textarea, .cb-composer textarea, .dsh-composer textarea, [data-slate-editor="true"], textarea')
if (el && isFn(el.focus)) el.focus()
} catch {   void 0 }
}
function blobToBase64(blob) {
return new Promise((resolve, reject) => {
if (typeof FileReader === 'undefined') { reject(new Error(t('fileReaderUnsupported'))); return }
const fr = new FileReader()
fr.onload = () => { const s = String(fr.result || ''); resolve(s.indexOf(',') >= 0 ? s.slice(s.indexOf(',') + 1) : s) }
fr.onerror = () => reject(new Error(t('audioReadFailed')))
fr.readAsDataURL(blob)
})
}
function extractContextKeywords() {
if (!voice.settings || voice.settings.contextGlossary === false) return []
const chunks = []
const draft = (voice.input && typeof voice.input.draft === 'string') ? voice.input.draft : ''
if (draft && draft.length >= 3) chunks.push(draft)
if (voice.session && Array.isArray(voice.session.messages)) {
const msgs = voice.session.messages.slice(-5)
for (const m of msgs) {
const t = (m && typeof m.content === 'string') ? m.content : ((m && typeof m.text === 'string') ? m.text : '')
if (t && t.length >= 3) chunks.push(t)
}
}
if (HAS_DOC) {
try {
if (document.title && document.title.length < 100) chunks.push(document.title)
const wsNodes = document.querySelectorAll('[data-filename], [data-path], .tab-active, .editor-tab-active, .dsh-breadcrumb')
for (let i = 0; i < Math.min(wsNodes.length, 6); i++) {
const val = wsNodes[i].getAttribute('data-filename') || wsNodes[i].getAttribute('data-path') || wsNodes[i].textContent
if (val && val.length < 80) chunks.push(val)
}
const nodes = document.querySelectorAll('.message-content code, .dsh-message-body code, pre code')
for (let i = 0; i < Math.min(nodes.length, 10); i++) {
const ct = nodes[i].textContent
if (ct && ct.length < 100) chunks.push(ct)
}
} catch {   void 0 }
}
const text = chunks.join(' ')
if (!text || text.length < 3) return []
const matches = text.match(/[A-Za-zА-Яа-яЁё_][A-Za-zА-Яа-яЁё0-9_]{2,29}/g) || []
const stop = new Set([
'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'any', 'can', 'her', 'was',
'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now',
'old', 'see', 'two', 'way', 'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she',
'too', 'use', 'это', 'как', 'что', 'для', 'или', 'если', 'все', 'при', 'так', 'уже',
'был', 'быть', 'только', 'тоже', 'под', 'над', 'без', 'нет', 'даже', 'где', 'чем',
])
const words = []
const seen = new Set()
for (const m of matches) {
const lower = m.toLowerCase()
if (!stop.has(lower) && !seen.has(lower)) {
seen.add(lower)
words.push(m)
if (words.length >= 30) break
}
}
return mergeWorkspaceGlossary(words)
}
async function sendAudio(blob, mime, mode, audioQuality) {
const activeChain = (voice._activeChain || [])
const modelMap = voice._activeModelMap || {}
const chosenModel = modelMap['browser-webgpu'] || (voice.settings && voice.settings.webgpuModel)
const tryHost = async (chainOverride) => {
const dataBase64 = await blobToBase64(blob)
const subMode = (voice._activeTarget && voice._activeTarget.dictationMode)
|| voice.selectedDictationMode
|| (voice.settings && voice.settings.dictationMode)
|| 'clean'
const payload = { dataBase64, mimeType: mime, mode, subMode }
if (audioQuality && audioQuality.clipping) payload.clipping = true
if (audioQuality && audioQuality.lowVolume) payload.lowVolume = true
if (audioQuality && audioQuality.audioMs) payload.audioMs = Math.max(0, Math.round(audioQuality.audioMs))
if (Array.isArray(chainOverride)) {
payload.chain = chainOverride.map((p) => (typeof p === 'string' ? { provider: p, model: modelMap[p] } : p))
}
const contextWords = extractContextKeywords()
if (contextWords && contextWords.length > 0) {
payload.contextWords = contextWords
if (voice.settings.workspaceGlossary !== false) {
const now = Date.now()
if (!voice._glossarySavedAt || now - voice._glossarySavedAt > 30000) {
voice._glossarySavedAt = now
apiClient.saveGlossary(workspaceKey(), contextWords).catch(() => 0)
}
}
}
const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
const timer = controller ? setTimeout(() => controller.abort(), 60000) : null
let res = null
try {
res = await apiClient.transcribe(payload, {
signal: controller ? controller.signal : undefined,
})
} catch (e) {
if (e && e.name === 'AbortError') {
throw new Error(t('transcriptionTimeout'))
}
throw e
} finally {
if (timer) clearTimeout(timer)
}
let parsed = null
try { parsed = await res.json() } catch {   void 0 }
if (!res.ok || !parsed || !parsed.ok) {
throw new Error((parsed && parsed.error && parsed.error.message) || `HTTP ${res.status}`)
}
if (parsed.command) return { command: parsed.command, text: '', action: null }
return { text: String(parsed.text || '').trim(), command: null, action: parsed.action || null }
}
const tryWebGpu = async () => {
const canGpu = voice.webGpu?.isSupported ? voice.webGpu.isSupported() : (isFn(isWebGpuSupported) && isWebGpuSupported())
if (canGpu) {
try {
const fn = voice.webGpu?.transcribe || transcribeWithWebGpu
const out = await fn(blob, mime, {
language: voice._activeLang || (voice.settings && voice.settings.dictation && voice.settings.dictation.language) || '',
model: chosenModel,
})
const text = (out && typeof out.text === 'string') ? tidyPhrase(out.text) : ''
return { text, command: null, action: null, provider: 'browser-webgpu' }
} catch (webGpuErr) {
console.warn('[dsh-voice] WebGPU Whisper failed:', webGpuErr)
}
}
return null
}
const gpuIdx = activeChain.indexOf('browser-webgpu')
if (gpuIdx === -1) {
return await tryHost()
}
const head = activeChain.slice(0, gpuIdx)
const tail = activeChain.slice(gpuIdx + 1)
if (head.length > 0) {
try {
const headOut = await tryHost(head)
if (headOut && (headOut.text || headOut.command || headOut.action)) return headOut
} catch {   void 0 }
}
const gpuOut = await tryWebGpu()
if (gpuOut && gpuOut.text) return gpuOut
if (tail.length > 0) {
try {
const tailOut = await tryHost(tail)
if (tailOut && (tailOut.text || tailOut.command || tailOut.action)) return tailOut
} catch (tailErr) {
if (head.length === 0 && !gpuOut) throw tailErr
}
}
if (gpuOut) return gpuOut
return { text: '', command: null, action: null }
}
function tidyPhrase(text) {
if (!text) return ''
if (/^\n+$/.test(text)) return text
const lead = (text.match(/^\n+/) || [''])[0]
const trail = (text.match(/\n+$/) || [''])[0]
let s = String(text).trim()
if (!s) return lead || trail || ''
if (isFn(cleanFillerWords)) s = cleanFillerWords(s)
if (isFn(applyCodeCasing)) s = applyCodeCasing(s)
s = s.replace(/\s*,\s*/g, ', ')
s = s.replace(/(^|[.!?\n]\s+)([a-zа-яё])/gi, (m, l, ch) => l + ch.toUpperCase())
return lead + s + trail
}
const VOICE_COMMANDS = [
[/(^|[\s,.!?])с новой строки([\s,.!?]|$)/gi, '$1\n$2'],
[/(^|[\s,.!?])новая строка([\s,.!?]|$)/gi, '$1\n$2'],
[/(^|[\s,.!?])абзац([\s,.!?]|$)/gi, '$1\n\n$2'],
[/(^|\s)тире(\s|$)/gi, '$1—$2'],
[/(^|[\s,.!?])new line([\s,.!?]|$)/gi, '$1\n$2'],
[/(^|[\s,.!?])paragraph([\s,.!?]|$)/gi, '$1\n\n$2'],
]
function applyVoiceCommands(text) {
let s = text
for (const [re, to] of VOICE_COMMANDS) s = s.replace(re, to)
if (/^\n+$/.test(s)) return s
const lead = (s.match(/^\n+/) || [''])[0]
const trail = (s.match(/\n+$/) || [''])[0]
const trimmed = s.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/[ \t]+/g, ' ').trim()
if (!trimmed) return lead || trail || ''
return lead + trimmed + trail
}
const insertHistory = []
async function undoLastInsert() {
const last = insertHistory.pop()
if (!last) return t('nothingToUndo')
const actions = (voice._activeTarget && voice._activeTarget.actions) || voice.inputActions
if (!actions || typeof actions.setDraft !== 'function') return t('composerUnavailable')
const draft = voice.input && typeof voice.input.draft === 'string' ? voice.input.draft : ''
if (draft === last.after) actions.setDraft(last.before)
else {
const i = draft.lastIndexOf(last.added)
if (i < 0) { insertHistory.push(last); return t('nothingToUndo') }
const spliced = draft.slice(0, i) + draft.slice(i + last.added.length)
actions.setDraft(spliced.replace(/[ \t]{2,}/g, ' ').replace(/\s+$/, '').trimStart())
}
const chunk = String(last.added || '').trim()
voice.lastUndoneChunk = chunk
voice.lastUndoNotice = t('undone') + (chunk ? ': "' + (chunk.length > 25 ? chunk.slice(0, 22) + '…' : chunk) + '"' : '')
if (isFn(actions.focus)) { try { actions.focus() } catch {   void 0 } }
return t('undone')
}
function insertDraftText(text, target) {
if (voice.disposed) return false
const span = target && target.span
const sIn = (target && target.input) || voice.input
const sDraft = (sIn && typeof sIn.draft === 'string') ? sIn.draft : ''
const spaced = (sDraft && !/\s$/.test(sDraft) && !/^\s/.test(text)
&& !/^[.,;:!?…»)\]}]/.test(text) && !/[\s(«"'\[]$/.test(sDraft)) ? ' ' + text : text
if (span) {
if (isFn(span.insert)) {
try {
const r = span.insert(spaced)
if (r !== false) return true
return false
} catch {   void 0 }
} else if (isFn(span.insertText)) {
try {
const r = span.insertText(spaced)
if (r !== false) return true
return false
} catch {   void 0 }
} else if (isFn(span)) {
try {
const r = span(spaced)
if (r !== false) return true
return false
} catch {   void 0 }
}
}
const actions = (target && target.actions) || voice.inputActions
const input = (target && target.input) || voice.input
if (!actions || (typeof actions.setDraft !== 'function' && typeof actions.insertText !== 'function')) {
voice.set({ phase: 'error', error: t('composerUnavailable') })
return false
}
if (isFn(actions.insertText)) {
try {
const res = actions.insertText(spaced, span)
if (res !== false) {
if (target && isFn(actions.captureInsertion)) {
try { target.span = actions.captureInsertion() } catch {   void 0 }
}
return true
}
return false
} catch (_) {
return false
}
}
const draft = input && typeof input.draft === 'string' ? input.draft : ''
const before = draft
const sep = (!draft || draft.endsWith('\n') || text.startsWith('\n')) ? '' : ' '
const after = draft + sep + text
try {
actions.setDraft(after)
} catch (_) {
return false
}
const limit = Number(voice.settings.historyLimit)
if (limit > 0) {
insertHistory.push({ before, added: sep + text, after })
while (insertHistory.length > limit) insertHistory.shift()
}
return true
}
function appendDraft(text, target) {
if (voice.disposed || !text) return false
let clean = voice.settings.voiceCommands ? applyVoiceCommands(text) : tidyPhrase(text)
if (!clean) return false
if (isFn(noteCorrectionObservation)) noteCorrectionObservation(clean, (target && target.input) || voice.input)
return insertDraftText(clean, target)
}
function announceVoice(phase) {
try {
window.dispatchEvent(new CustomEvent('dsh-voice:speaking', { detail: { phase } }))
} catch {   void 0 }
if (voice.settings.beep) playBeep(phase === 'start' ? 880 : 660)
}
function playBeep(freq) {
try {
const AC = audioCtor()
if (!AC) return
const ac = new AC()
const osc = ac.createOscillator()
const gain = ac.createGain()
osc.frequency.value = freq
osc.type = 'sine'
gain.gain.setValueAtTime(0.12, ac.currentTime)
gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.09)
osc.connect(gain); gain.connect(ac.destination)
osc.start(); osc.stop(ac.currentTime + 0.1)
osc.onended = () => { try { ac.close() } catch {   void 0 } }
} catch {   void 0 }
}
function speechRecognitionCtor() {
if (typeof window === 'undefined') return null
return window.SpeechRecognition || window.webkitSpeechRecognition || null
}
function browserRecognitionAvailable() {
return speechRecognitionCtor() !== null
}
function resolveBrowserRecognitionLang(lang) {
if (lang && lang !== 'auto') {
if (lang.includes('-')) return lang
const BCP47 = { ru: 'ru-RU', en: 'en-US', zh: 'zh-CN', uk: 'uk-UA', de: 'de-DE' }
return BCP47[lang.toLowerCase()] || lang
}
if (HAS_DOC && document.documentElement && document.documentElement.lang) {
return document.documentElement.lang
}
if (typeof navigator !== 'undefined' && navigator.language) {
return navigator.language
}
return 'en-US'
}
function startBrowserRecognition(options) {
const Ctor = speechRecognitionCtor()
const recognition = new Ctor()
recognition.lang = resolveBrowserRecognitionLang(options.lang)
recognition.continuous = options.continuous !== false
recognition.interimResults = true
let stopped = false
let stopPromise = null
let resolveStop = null
recognition.onresult = (event) => {
let interim = ''
for (let i = event.resultIndex; i < event.results.length; i++) {
const result = event.results[i]
const text = String(result[0] && result[0].transcript || '').trim()
if (!text) continue
if (result.isFinal) options.onFinal(text)
else interim += (interim ? ' ' : '') + text
}
options.onInterim(interim)
}
recognition.onerror = (event) => {
const code = event && event.error
if (code === 'no-speech' || code === 'aborted') return
stopped = true
try { recognition.abort() } catch {   void 0 }
if (resolveStop) { resolveStop(); resolveStop = null }
options.onError(code || t('recognitionError'))
}
recognition.onend = () => {
if (stopped) {
if (resolveStop) { resolveStop(); resolveStop = null }
return
}
try { recognition.start() } catch {   void 0 }
}
try { recognition.start() } catch (cannotStart) {
options.onError(String(cannotStart && cannotStart.message || cannotStart))
}
return {
stop() {
if (stopPromise) return stopPromise
stopped = true
stopPromise = new Promise((resolve) => {
resolveStop = resolve
try { recognition.stop() } catch (already) { resolve() }
setTimeout(resolve, 800)
})
return stopPromise
},
abort() {
stopped = true
if (resolveStop) { resolveStop(); resolveStop = null }
try { recognition.abort() } catch {   void 0 }
},
}
}
voice._core = { tidyPhrase, applyVoiceCommands, VOICE_COMMANDS, undoLastInsert, undoLastChunk: undoLastInsert, insertHistory, insertDraftText, appendDraft, resolveBrowserRecognitionLang, workspaceKey }
function isWebGpuSupported() {
if (typeof navigator === 'undefined' || !navigator.gpu) return false
return true
}
function isWasmSupported() {
return typeof WebAssembly !== 'undefined'
}
function isOfflineSupported() {
return isWebGpuSupported() || isWasmSupported()
}
const TRANSFORMERS_MODULE_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3'
const TRANSFORMERS_MODULE_SHA256 = 'dae0903ce191c1bc5b54b6d4a06051a51673dcbe0d14bb216137e14108a98718'
async function importVerifiedModule(url, expectedSha256) {
const bytes = await apiClient.loadExternalBytes(url)
const actual = await sha256Hex(bytes)
if (actual && expectedSha256 && actual !== expectedSha256) {
throw new Error('module integrity check failed: ' + url)
}
return import(url)
}
const _webGpuPipelines = new Map()
function loadWebGpuWhisper(modelName, options) {
const targetModel = modelName || (voice.settings && voice.settings.webgpuModel) || 'onnx-community/whisper-tiny'
const forceDevice = options?.device
const key = `${targetModel}:${forceDevice || 'auto'}`
if (_webGpuPipelines.has(key)) {
return _webGpuPipelines.get(key)
}
const promise = (async () => {
if (!isOfflineSupported()) {
throw new Error('Neither WebGPU nor WebAssembly is supported in this browser environment')
}
const mod = typeof globalThis !== 'undefined' && globalThis.__mockTransformers
? globalThis.__mockTransformers
: (await importVerifiedModule(TRANSFORMERS_MODULE_URL, TRANSFORMERS_MODULE_SHA256))
const pipeline = mod.pipeline || (mod.default && mod.default.pipeline)
if (!pipeline) throw new Error('Transformers pipeline not found in loaded bundle')
const canGpu = forceDevice === 'webgpu' || (!forceDevice && isWebGpuSupported())
if (canGpu) {
try {
return await pipeline('automatic-speech-recognition', targetModel, {
device: 'webgpu',
dtype: 'fp32',
})
} catch (gpuErr) {
if (isWasmSupported()) {
return await pipeline('automatic-speech-recognition', targetModel, {
device: 'wasm',
dtype: 'q8',
})
}
throw gpuErr
}
}
if (isWasmSupported()) {
return await pipeline('automatic-speech-recognition', targetModel, {
device: 'wasm',
dtype: 'q8',
})
}
throw new Error('Offline speech recognition failed: no WebGPU or WebAssembly available')
})().catch((err) => {
_webGpuPipelines.delete(key)
throw err
})
_webGpuPipelines.set(key, promise)
return promise
}
async function audioBlobToFloat32Array(blob) {
const arrayBuffer = await blob.arrayBuffer()
const AC = audioCtor()
if (!AC) throw new Error('AudioContext unavailable for audio decoding')
const ctx = new AC({ sampleRate: 16000 })
try {
const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
return audioBuffer.getChannelData(0)
} finally {
try { await ctx.close() } catch {   void 0 }
}
}
async function transcribeWithWebGpu(blob, mime, options) {
if (!isOfflineSupported()) {
throw new Error('Offline recognition (WebGPU/WASM) unavailable in browser')
}
const transcriber = await loadWebGpuWhisper(options && options.model, options)
const audioData = await audioBlobToFloat32Array(blob)
const generateArgs = {}
if (options && options.language && options.language !== 'auto') {
generateArgs.language = options.language
}
const result = await transcriber(audioData, generateArgs)
const text = (result && typeof result.text === 'string') ? result.text.trim() : ''
return { text, provider: 'browser-webgpu' }
}
voice.webGpu = {
isSupported: isOfflineSupported,
isWebGpuSupported,
isWasmSupported,
transcribe: transcribeWithWebGpu,
load: loadWebGpuWhisper,
clearCache: () => { _webGpuPipelines.clear() },
}
const SILERO_MODEL_URL = 'https://cdn.jsdelivr.net/gh/snakers4/silero-vad@v5.1.2/src/silero_vad/data/silero_vad.onnx'
const SILERO_MODEL_SHA256 = '2623a2953f6ff3d2c1e61740c6cdb7168133479b267dfef114a4a3cc5bdd788f'
const ORT_MODULE_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.mjs'
const ORT_MODULE_SHA256 = '7eb964c1adb20e5c316733013659d2d0ef6b84d62f8a3cd77c0020ebf3b3c50e'
const ORT_WASM_PATH = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/'
const SILERO_FRAME = 512
const SILERO_RATE = 16000
function isSileroVadSupported() {
return typeof WebAssembly !== 'undefined'
}
let _sileroSession = null
let _sileroOrt = null
let _sileroReady = false
let _sileroLoading = null
let _sileroError = ''
let _sileroProb = 0
let _sileroStateName = 'state'
let _sileroState = null
let _pendingSamples = []
let _sileroQueue = Promise.resolve()
function evaluateHeuristicFrame(pcmFrame) {
if (!pcmFrame || pcmFrame.length === 0) return { isSpeech: false, probability: 0, engine: 'heuristic' }
const len = pcmFrame.length
let sumSq = 0
let zcr = 0
for (let i = 0; i < len; i++) {
const s = pcmFrame[i]
sumSq += s * s
if (i > 0 && ((s >= 0 && pcmFrame[i - 1] < 0) || (s < 0 && pcmFrame[i - 1] >= 0))) zcr++
}
const rms = Math.sqrt(sumSq / len)
const zcrRate = zcr / len
if (rms < 0.015) return { isSpeech: false, probability: 0.05, engine: 'heuristic' }
if (zcrRate > 0.42 && rms < 0.08) return { isSpeech: false, probability: 0.12, engine: 'heuristic' }
const probability = Math.min(0.99, Math.max(0.1, (rms * 2.5) * (1 - zcrRate * 0.8)))
return { isSpeech: probability >= 0.45, probability, engine: 'heuristic' }
}
function resampleTo16k(frame, sampleRate) {
const ratio = Number(sampleRate) / SILERO_RATE
if (!Number.isFinite(ratio) || ratio <= 0 || ratio === 1) return frame
const out = new Float32Array(Math.max(1, Math.floor(frame.length / ratio)))
for (let i = 0; i < out.length; i += 1) {
const pos = i * ratio
const left = Math.floor(pos)
const frac = pos - left
const a = frame[left] || 0
const b = frame[left + 1] !== undefined ? frame[left + 1] : a
out[i] = a * (1 - frac) + b * frac
}
return out
}
function resetSileroState() {
if (_sileroStateName === 'state') _sileroState = new Float32Array(2 * 128)
else _sileroState = { h: new Float32Array(2 * 64), c: new Float32Array(2 * 64) }
}
function scheduleSileroFrame(frame) {
const ort = _sileroOrt
const session = _sileroSession
if (!ort || !session) return
_sileroQueue = _sileroQueue.then(async () => {
try {
const rate = () => new ort.Tensor('int64', BigInt64Array.from([BigInt(SILERO_RATE)]), [1])
const feeds = { input: new ort.Tensor('float32', frame, [1, frame.length]) }
if (_sileroStateName === 'state') {
feeds.state = new ort.Tensor('float32', _sileroState, [2, 1, 128])
feeds.sr = rate()
} else {
feeds.h = new ort.Tensor('float32', _sileroState.h, [2, 1, 64])
feeds.c = new ort.Tensor('float32', _sileroState.c, [2, 1, 64])
feeds.sr = rate()
}
const out = await session.run(feeds)
const raw = out.output && out.output.data ? out.output.data[0] : 0
_sileroProb = Math.max(0, Math.min(1, Number(raw) || 0))
if (_sileroStateName === 'state') {
const next = out.stateN || out.state
if (next && next.data) _sileroState = Float32Array.from(next.data)
} else {
if (out.hn && out.hn.data) _sileroState.h = Float32Array.from(out.hn.data)
if (out.cn && out.cn.data) _sileroState.c = Float32Array.from(out.cn.data)
}
} catch (err) {
_sileroError = String(err && err.message ? err.message : err)
}
})
}
async function sha256Hex(buffer) {
const subtle = globalThis.crypto && globalThis.crypto.subtle
if (!subtle) return ''
try {
const digest = await subtle.digest('SHA-256', buffer)
return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
} catch (_) {
return ''
}
}
async function initSileroVad(modelUrl) {
if (_sileroReady) return true
if (_sileroLoading) return _sileroLoading
_sileroLoading = (async () => {
try {
if (!isSileroVadSupported()) throw new Error('WebAssembly is unavailable')
const ort = globalThis.__mockOrt || await importVerifiedModule(ORT_MODULE_URL, ORT_MODULE_SHA256)
if (ort.env && ort.env.wasm && !globalThis.__mockOrt) ort.env.wasm.wasmPaths = ORT_WASM_PATH
const defaultModel = !modelUrl && !(voice.settings && voice.settings.vadModelUrl)
let buffer = globalThis.__mockSileroModel
if (!buffer) {
const target = modelUrl || (voice.settings && voice.settings.vadModelUrl) || SILERO_MODEL_URL
buffer = await apiClient.loadArrayBuffer(target)
if (defaultModel) {
const actual = await sha256Hex(buffer)
if (actual && actual !== SILERO_MODEL_SHA256) {
throw new Error('Silero model integrity check failed')
}
}
}
const session = await ort.InferenceSession.create(buffer, { executionProviders: ['wasm'] })
const names = Array.isArray(session.inputNames) ? session.inputNames : Array.from(session.inputNames || [])
_sileroStateName = names.includes('state') ? 'state' : 'h'
resetSileroState()
_sileroOrt = ort
_sileroSession = session
_sileroReady = true
_sileroError = ''
return true
} catch (err) {
_sileroError = String(err && err.message ? err.message : err)
_sileroReady = false
return false
} finally {
_sileroLoading = null
}
})()
return _sileroLoading
}
function evaluateSileroFrame(pcmFrame, sampleRate) {
const engine = voice.settings && voice.settings.vadEngine
if (engine === 'heuristic' || !_sileroReady) return evaluateHeuristicFrame(pcmFrame)
if (!pcmFrame || pcmFrame.length === 0) {
return { isSpeech: false, probability: _sileroProb, engine: 'silero-onnx' }
}
const resampled = sampleRate && Number(sampleRate) !== SILERO_RATE
? resampleTo16k(pcmFrame, sampleRate)
: pcmFrame
for (let i = 0; i < resampled.length; i += 1) _pendingSamples.push(resampled[i])
while (_pendingSamples.length >= SILERO_FRAME) {
const frame = Float32Array.from(_pendingSamples.splice(0, SILERO_FRAME))
scheduleSileroFrame(frame)
}
return { isSpeech: _sileroProb >= 0.5, probability: _sileroProb, engine: 'silero-onnx' }
}
voice.sileroVad = {
isSupported: isSileroVadSupported,
isReady: () => isSileroVadSupported(),
status: () => ({
engine: _sileroReady ? 'silero-onnx' : 'heuristic',
ready: _sileroReady,
loading: Boolean(_sileroLoading),
error: _sileroError,
}),
init: initSileroVad,
evaluate: evaluateSileroFrame,
evaluateHeuristic: evaluateHeuristicFrame,
reset: () => {
_pendingSamples = []
_sileroProb = 0
resetSileroState()
},
}
function isWsStreamingSupported() {
return typeof WebSocket !== 'undefined'
}
class ASRWebSocketStream {
constructor(options = {}) {
this.options = options
this.ws = null
this.isOpen = false
this.onInterim = options.onInterim || null
this.onFinal = options.onFinal || null
this.onError = options.onError || null
this._finalPromise = null
this._resolveFinal = null
}
async connect(mimeType = 'audio/webm', mode = 'dictation') {
if (!isWsStreamingSupported()) throw new Error('WebSocket is not supported')
const loc = HAS_WIN ? window.location : null
if (!loc) throw new Error('Window location unavailable')
const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:'
const token = HAS_WIN && window.__dshVoiceToken ? window.__dshVoiceToken : ''
const url = `${proto}//${loc.host}/dsh-voice/ws/stream`
const protocols = token ? ['dsh-voice', `dsh-voice-token.${token}`] : ['dsh-voice']
const timeoutMs = Number(this.options.timeoutMs) > 0 ? Number(this.options.timeoutMs) : 8000
return new Promise((resolve, reject) => {
let settled = false
let timer = null
const settle = (ok, value) => {
if (settled) return
settled = true
if (timer) { clearTimeout(timer); timer = null }
if (ok) resolve(value)
else reject(value)
}
try {
this.ws = apiClient.openWebSocket(url, protocols)
} catch (err) {
return reject(err)
}
timer = setTimeout(() => {
settle(false, new Error('WebSocket connection timed out'))
this.close()
}, timeoutMs)
this.ws.onopen = () => {
this.isOpen = true
this.ws.send(JSON.stringify({ type: 'init', mimeType, mode }))
settle(true, this)
}
this.ws.onerror = (e) => {
settle(false, new Error('WebSocket connection failed'))
if (isFn(this.onError)) this.onError(e)
}
this.ws.onclose = () => {
this.isOpen = false
settle(false, new Error('WebSocket closed unexpectedly'))
}
this.ws.onmessage = (event) => {
try {
const msg = JSON.parse(event.data)
if (msg.type === 'interim' && msg.text && isFn(this.onInterim)) {
this.onInterim(msg.text)
} else if (msg.type === 'final') {
if (isFn(this.onFinal)) this.onFinal(msg)
if (this._resolveFinal) {
this._resolveFinal(msg)
this._resolveFinal = null
}
} else if (msg.type === 'stream-mode') {
this.streamMode = msg
}
} catch {   void 0 }
}
})
}
sendBlobChunk(blob) {
if (!this.isOpen || !this.ws || this.ws.readyState !== WebSocket.OPEN) return false
blob.arrayBuffer().then((buffer) => {
if (this.isOpen && this.ws && this.ws.readyState === WebSocket.OPEN) {
this.ws.send(buffer)
}
}).catch(() => 0)
return true
}
requestInterim() {
if (!this.isOpen || !this.ws || this.ws.readyState !== WebSocket.OPEN) return
try { this.ws.send(JSON.stringify({ type: 'interim' })) } catch {   void 0 }
}
finish() {
if (!this.isOpen || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
return Promise.resolve(null)
}
this._finalPromise = new Promise((resolve) => {
this._resolveFinal = resolve
setTimeout(() => resolve(null), 8000)
})
try {
this.ws.send(JSON.stringify({ type: 'finish' }))
} catch (_) {
return Promise.resolve(null)
}
return this._finalPromise
}
close() {
this.isOpen = false
if (this.ws) {
try { this.ws.close() } catch {   void 0 }
this.ws = null
}
}
}
voice.streamingWs = {
isSupported: isWsStreamingSupported,
createStream: (options) => new ASRWebSocketStream(options),
}
function setupAudioChain(rec, stream) {
const src = rec.audioCtx.createMediaStreamSource(stream)
rec.srcNode = src
let lastNode = src
if (voice.settings.audioPreprocess !== false) {
try {
const filter = rec.audioCtx.createBiquadFilter()
filter.type = 'highpass'
filter.frequency.value = Math.max(20, Number(voice.settings.audioHighpassHz) || 80)
filter.Q.value = 0.707
lastNode.connect(filter)
lastNode = filter
rec.filterNode = filter
} catch {   void 0 }
try {
if (isFn(rec.audioCtx.createBiquadFilter)) {
const low = rec.audioCtx.createBiquadFilter()
low.type = 'lowpass'
low.frequency.value = Math.min(16000, Math.max(3000, Number(voice.settings.audioLowpassHz) || 8000))
low.Q.value = 0.707
lastNode.connect(low)
lastNode = low
}
} catch {   void 0 }
if (voice.settings.audioCompressor !== false && isFn(rec.audioCtx.createDynamicsCompressor)) {
try {
const comp = rec.audioCtx.createDynamicsCompressor()
comp.threshold.value = -24
comp.knee.value = 30
comp.ratio.value = 12
comp.attack.value = 0.003
comp.release.value = 0.25
lastNode.connect(comp)
lastNode = comp
} catch {   void 0 }
}
}
rec.analyser = rec.audioCtx.createAnalyser()
rec.analyser.fftSize = 128
lastNode.connect(rec.analyser)
}
voice._chainsPromise = null
function modeChain(mode) {
if (!voice._chainsPromise) {
voice._chainsPromise = apiClient.getStatus()
.then((res) => res.json())
.then((data) => {
if (data?.sessionToken && HAS_WIN) window.__dshVoiceToken = data.sessionToken
if (data && typeof data.localOnly === 'boolean') {
voice.settings.localOnly = data.localOnly
}
if (data && data.webgpuModel) {
voice.settings.webgpuModel = data.webgpuModel
}
return { modes: (data && data.modes) || {}, providerKinds: (data && data.providerKinds) || {} }
})
.catch(() => {
voice._chainsPromise = null
return {}
})
}
return voice._chainsPromise.then((payload) => {
const modes = payload.modes || payload || {}
const kinds = payload.providerKinds || {}
const row = modes[mode] || {}
let chain = Array.isArray(row.chain) ? row.chain : []
let providers = chain.map((e) => (typeof e === 'string' ? e : e && e.provider)).filter(Boolean)
if (voice.settings && voice.settings.localOnly) {
providers = providers.filter((p) => p !== 'browser')
}
const modelMap = {}
for (const entry of chain) {
if (entry && entry.provider && entry.model) {
modelMap[entry.provider] = entry.model
}
}
return {
chain: providers,
language: row.language !== undefined ? row.language : '',
modelMap,
kinds,
}
})
}
function teardown(rec) {
if (!rec) return
if (rec.wsStream) { try { rec.wsStream.close() } catch {   void 0 } rec.wsStream = null }
try { rec.stream.getTracks().forEach((t) => t.stop()) } catch {   void 0 }
if (rec.srcNode) { try { rec.srcNode.disconnect() } catch {   void 0 } }
if (rec.filterNode) { try { rec.filterNode.disconnect() } catch {   void 0 } }
if (rec.analyser) { try { rec.analyser.disconnect() } catch {   void 0 } }
if (rec.audioCtx) { try { rec.audioCtx.close() } catch {   void 0 } }
}
voice.teardownRec = teardown
function waitStop(recorder) {
if (!recorder || recorder.state === 'inactive') return Promise.resolve()
return new Promise((resolve) => recorder.addEventListener('stop', resolve, { once: true }))
}
async function openMic(mode, opId, target) {
if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
throw new Error(t('micUnavailable'))
}
const ns = voice.settings.noiseSuppression !== false
const audio = {
channelCount: 1,
echoCancellation: ns,
noiseSuppression: ns,
autoGainControl: ns,
}
if (voice.settings.micDeviceId) audio.deviceId = { exact: voice.settings.micDeviceId }
const stream = await navigator.mediaDevices.getUserMedia({ audio })
let rec = null
try {
let mimeType = 'audio/webm;codecs=opus'
if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = ''
const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
rec = {
recorder, stream, mode,
target: target || voice._activeTarget,
opId: opId || (voice.activeOpId || 0),
chunks: [],
mime: mimeType || recorder.mimeType || 'audio/webm',
audioCtx: null, analyser: null,
cutting: false, closing: false,
silenceMs: 0, hadSpeech: false,
streamMs: 0, startedAt: Date.now(), phraseStartedAt: Date.now(),
}
recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) rec.chunks.push(e.data) }
const AC = audioCtor()
if (AC) {
rec.audioCtx = new AC()
if (rec.audioCtx.state === 'suspended') { rec.audioCtx.resume().catch(() => 0) }
setupAudioChain(rec, stream)
}
recorder.start()
if (voice.settings && voice.settings.vadEngine === 'silero' && voice.sileroVad) {
voice.sileroVad.init(voice.settings.vadModelUrl).catch(() => 0)
}
if (voice.settings && voice.settings.streamingWs !== false && voice.streamingWs && voice.streamingWs.isSupported()) {
voice.streamingWs.createStream({
onInterim: (text) => {
if (voice.phase === 'recording' && voice.settings.liveInterimPreview !== false) {
voice.interimTranscript = text
voice.notify()
}
},
onError: () => { rec.wsStream = null },
}).connect(rec.mime, mode).then((s) => {
if (rec.cancelled || rec.closing || voice.disposed || voice.rec !== rec) {
try { s.close() } catch {   void 0 }
return
}
rec.wsStream = s
}).catch(() => { if (!rec.cancelled && !rec.closing) rec.wsStream = null })
}
return rec
} catch (err) {
if (rec) {
teardown(rec)
} else {
try { stream.getTracks().forEach((t) => t.stop()) } catch {   void 0 }
}
throw err
}
}
function currentLevel(rec) {
if (!rec || !rec.analyser) return 0
const data = new Uint8Array(rec.analyser.frequencyBinCount)
rec.analyser.getByteFrequencyData(data)
let sum = 0
for (let i = 0; i < data.length; i++) sum += data[i]
const raw = Math.min(1, (sum / data.length / 255) * 2.2)
if (rec.analyser.getByteTimeDomainData) {
if (!rec._waveBuf || rec._waveBuf.length !== rec.analyser.fftSize) {
rec._waveBuf = new Uint8Array(rec.analyser.fftSize)
}
rec.analyser.getByteTimeDomainData(rec._waveBuf)
let clipped = false
for (let i = 0; i < rec._waveBuf.length; i++) {
const v = rec._waveBuf[i]
if (v <= 1 || v >= 254) { clipped = true; break }
}
const now = Date.now()
if (clipped) {
rec.clippingUntil = now + 800
rec.hasClipped = true
}
if (voice.settings && voice.settings.vadEngine !== 'amplitude' && voice.sileroVad && voice.sileroVad.isReady()) {
if (!rec._floatBuf || rec._floatBuf.length !== rec._waveBuf.length) {
rec._floatBuf = new Float32Array(rec._waveBuf.length)
}
for (let i = 0; i < rec._waveBuf.length; i++) {
rec._floatBuf[i] = (rec._waveBuf[i] - 128) / 128
}
const vadRes = voice.sileroVad.evaluate(rec._floatBuf, rec.audioCtx ? rec.audioCtx.sampleRate : 48000)
rec.sileroSpeech = vadRes.isSpeech
} else {
rec.sileroSpeech = null
}
const lowT = Number(voice.settings?.lowVolumeThreshold ?? 0.08)
if (rec.hadSpeech && raw > 0 && raw < lowT) {
rec.lowVolumeUntil = now + 800
rec.hasLowVolume = true
}
const isClipping = Boolean(rec.clippingUntil && rec.clippingUntil > now)
const isLow = Boolean(!isClipping && rec.lowVolumeUntil && rec.lowVolumeUntil > now)
if (!voice.audioQuality || voice.audioQuality.clipping !== isClipping || voice.audioQuality.lowVolume !== isLow) {
voice.audioQuality = { clipping: isClipping, lowVolume: isLow }
voice.notify()
}
}
const gateDb = Number(voice.settings && voice.settings.noiseGateDb !== undefined ? voice.settings.noiseGateDb : -45)
if (gateDb > -90) {
const gateAmp = Math.pow(10, gateDb / 20) * 2.2
if (raw < gateAmp) return 0
}
return raw
}
let dictationQueue = Promise.resolve()
function cutPhrase() {
const rec = voice.rec
if (!rec || rec.cutting || rec.closing) return
const opId = rec.opId || voice.activeOpId
const target = rec.target || voice._activeTarget
rec.cutting = true
const stopped = waitStop(rec.recorder)
try {
if (rec.recorder && rec.recorder.state !== 'inactive') {
rec.recorder.stop()
}
} catch (e) {
rec.cutting = false
return
}
stopped.then(async () => {
if (rec.cancelled || voice.activeOpId !== opId || voice.disposed) return
const blob = new Blob(rec.chunks, { type: rec.mime })
rec.chunks = []
rec.silenceMs = 0
rec.hadSpeech = false
rec.streamMs = 0
if (!rec.closing && !rec.cancelled) {
try {
if (rec.recorder && rec.recorder.state === 'inactive') rec.recorder.start()
} catch {   void 0 }
}
rec.cutting = false
if (rec.cancelled || blob.size < 600) return
if (rec.wsStream && rec.wsStream.isOpen) {
rec.wsStream.sendBlobChunk(blob)
rec.wsStream.requestInterim()
}
const q = {
clipping: Boolean(rec.hasClipped),
lowVolume: Boolean(rec.hasLowVolume),
audioMs: Date.now() - (rec.phraseStartedAt || rec.startedAt || Date.now()),
}
rec.phraseStartedAt = Date.now()
rec.hasClipped = false
rec.hasLowVolume = false
dictationQueue = dictationQueue.then(async () => {
if (rec.cancelled || voice.activeOpId !== opId || voice.disposed) return
try {
const out = await sendAudio(blob, rec.mime, 'dictation', q)
if (rec.cancelled || voice.activeOpId !== opId || voice.disposed) return
const text = out && out.text ? out.text : ''
const action = out && out.action ? out.action : null
if (voice.settings.structuredPromptVoice !== false && text) {
const promptInfo = findActiveStructuredPrompt()
if (promptInfo && submitToStructuredPrompt(text, promptInfo)) {
return
}
}
if (action === 'send' || action === 'clear' || action === 'newline' || action === 'undo_chunk' || action === 'stop_generation' || action === 'switch_dictation' || action === 'switch_voice_note' || action === 'new_chat' || String(action).startsWith('draft_') || String(action).startsWith('edit_')) {
playAudioCue('success', { enabled: voice.settings?.audioFeedback !== false })
executeVoiceAction(action, text, target)
return
}
if (action === 'cancel') {
cancelCurrent()
return
}
const delay = Number(voice.settings.sendDelayMs) || 0
if (text && delay > 0 && !voice.holding) {
const ok = appendDraft(text, target)
if (ok !== false) {
voice.set({ phase: 'pending', pending: { text, target, undoOnly: true, leftMs: delay } })
} else {
voice.set({ phase: 'idle' })
}
return
}
if (text) appendDraft(text, target)
} catch (e) {
if (!rec.cancelled && voice.activeOpId === opId && !voice.disposed) {
voice.set({ error: String(e && e.message ? e.message : e) })
}
}
})
})
}
function startBrowserLeg(mode, language, opId, target) {
if (voice.settings && voice.settings.localOnly) return false
if (!browserRecognitionAvailable()) return false
const finals = []
voice.caption = ''
voice.browser = startBrowserRecognition({
lang: language,
continuous: true,
onInterim: (text) => {
if (voice.activeOpId !== opId || voice.phase !== 'recording' || voice.disposed) return
voice.caption = text
if (voice.settings.liveInterimPreview !== false) {
voice.interimTranscript = text
}
voice.notify()
const ww = String(voice.settings.wakeWord || '').trim().toLowerCase()
if (ww && mode === 'dictation' && !voice.rec) {
const t = String(text || '').trim().toLowerCase()
if (t.startsWith(ww)) {
if (voice.browser && isFn(voice.browser.abort)) {
try { voice.browser.abort() } catch {   void 0 }
}
voice.browser = null
voice.caption = ''
voice.interimTranscript = ''
openMic(mode, opId, target)
.then((rec) => {
if (voice.activeOpId !== opId || voice.phase !== 'recording' || voice.disposed) {
teardown(rec)
return
}
rec.opId = opId
rec.target = target
voice.rec = rec
voice.notify()
})
.catch((err) => {
if (voice.activeOpId !== opId) return
voice.set({ phase: 'error', error: String(err && err.message ? err.message : err), rec: null })
})
}
}
},
onFinal: (text) => {
if (voice.activeOpId !== opId || (voice.phase !== 'recording' && voice.phase !== 'finishing') || voice.disposed) return
finals.push(text)
voice.caption = ''
voice.interimTranscript = ''
if (mode === 'dictation') appendDraft(text, target)
else voice.notify()
},
onError: (reason) => {
if (voice.activeOpId !== opId || voice.disposed) return
voice.browser = null
voice.interimTranscript = ''
voice.set({ phase: 'error', error: t('browserFailed') + reason })
},
})
voice.browserFinals = finals
voice.notify()
return true
}
function startRecording(mode) {
if (voice.phase !== 'idle' && voice.phase !== 'error') return
const effectiveMode = mode || voice.activeMode || voice.mode || 'dictation'
voice.activeOpId = (voice.activeOpId || 0) + 1
const opId = voice.activeOpId
const targetActions = voice.inputActions
const targetInput = voice.input
if (isFn(flushCorrectionObservation)) flushCorrectionObservation(targetInput)
let span = null
if (targetActions && isFn(targetActions.captureInsertion)) {
try { span = targetActions.captureInsertion() } catch {   void 0 }
}
const initialDraft = (targetInput && typeof targetInput.draft === 'string') ? targetInput.draft : ''
const targetSession = voice.session || (targetInput && targetInput.session)
const sessionId = (targetSession && (targetSession.sessionId || targetSession.id))
|| voice.currentSessionId || ''
const snapshotSubMode = voice.selectedDictationMode
|| (voice.settings && voice.settings.dictationMode)
|| 'clean'
const target = { actions: targetActions, input: targetInput, session: targetSession, span, initialDraft, sessionId, dictationMode: snapshotSubMode }
voice._activeTarget = target
if (voice.isTtsSpeaking) {
if (voice.settings.bargeIn) {
triggerBargeIn()
} else if (voice.settings.gatedTurnTaking !== false) {
voice.set({ phase: 'error', error: t('assistantSpeakingGated') })
return
}
}
announceVoice('start')
playAudioCue('start', { enabled: voice.settings?.audioFeedback !== false })
dictationQueue = Promise.resolve()
voice.set({ phase: 'recording', mode: effectiveMode, error: '', levels: [], caption: '', interimTranscript: '' })
modeChain(effectiveMode).then((info) => {
if (voice.activeOpId !== opId || voice.phase !== 'recording' || voice.disposed) return
voice._activeChain = info.chain || []
voice._activeLang = info.language || ''
voice._activeModelMap = info.modelMap || {}
voice._activeKinds = info.kinds || {}
voice.cloudInChain = (info.chain || []).some((key) => {
const kind = voice._activeKinds[key]
|| ((key === 'local-whisper' || key === 'sensevoice') ? 'local'
: ((key === 'browser' || key === 'browser-webgpu') ? 'browser' : 'cloud'))
return kind === 'cloud' || kind === 'custom'
})
voice.notify()
if (info.chain[0] === 'browser' && !voice.settings.localOnly && startBrowserLeg(effectiveMode, info.language, opId, target)) return
openMic(effectiveMode, opId, target)
.then((rec) => {
if (voice.activeOpId !== opId || voice.phase !== 'recording' || voice.disposed) {
teardown(rec)
return
}
rec.opId = opId
rec.target = target
voice.rec = rec
voice.notify()
})
.catch((err) => {
if (voice.activeOpId !== opId) return
voice.set({ phase: 'error', error: String(err && err.message ? err.message : err), rec: null })
})
})
}
function startDictation() { voice.activeMode = 'dictation'; startRecording('dictation') }
function startMessage() { voice.activeMode = 'note'; startRecording('message') }
function cancelCurrent() {
playAudioCue('stop', { enabled: voice.settings?.audioFeedback !== false })
voice.activeOpId = (voice.activeOpId || 0) + 1
announceVoice('end')
focusComposer()
if (voice.browser) {
voice.browser.abort()
voice.browser = null
voice.browserFinals = null
voice.set({ phase: 'idle', error: '', caption: '' })
return
}
const rec = voice.rec
voice.pending = null
if (!rec) { voice.set({ phase: 'idle', error: '' }); return }
rec.cancelled = true
rec.closing = true
const stopped = waitStop(rec.recorder)
try {
if (rec.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop()
} catch {   void 0 }
stopped.then(() => { teardown(rec); voice.rec = null; voice.set({ phase: 'idle', error: '' }) })
}
function stopCurrent() {
playAudioCue('stop', { enabled: voice.settings?.audioFeedback !== false })
announceVoice('end')
focusComposer()
if (voice.browser) {
const opId = voice.activeOpId
const mode = voice.mode
const b = voice.browser
const target = voice._activeTarget
voice.browser = null
voice.caption = ''
voice.set({ phase: 'finishing' })
Promise.resolve(b.stop()).then(() => {
if (voice.disposed || voice.activeOpId !== opId) return
const said = (voice.browserFinals || []).join(' ').trim()
voice.browserFinals = null
if (!said) { voice.set({ phase: 'idle' }); return }
if (mode === 'message') {
const ok = appendDraft(said, target)
if (ok !== false) {
const usePreview = voice.settings.editablePreview !== false
const autoMs = Number(voice.settings.autoSendMs) || 4000
const pendingState = usePreview
? initPendingPreview(said, target, { autoSendMs: autoMs })
: { text: said, target, totalMs: autoMs, leftMs: autoMs }
voice.set({ phase: 'pending', pending: pendingState })
} else {
voice.set({ phase: 'idle' })
}
} else {
voice.set({ phase: 'idle' })
}
})
return
}
const rec = voice.rec
if (!rec || rec.closing) return
rec.closing = true
const opId = rec.opId || voice.activeOpId
const target = rec.target || voice._activeTarget
const mode = rec.mode
const stopped = waitStop(rec.recorder)
try {
if (rec.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop()
} catch {   void 0 }
stopped.then(async () => {
if (voice.disposed || rec.cancelled || voice.activeOpId !== opId) {
teardown(rec)
if (voice.rec === rec) voice.rec = null
return
}
const blob = new Blob(rec.chunks, { type: rec.mime })
teardown(rec)
if (voice.rec === rec) voice.rec = null
if (voice.disposed || rec.cancelled || voice.activeOpId !== opId) return
if (blob.size < (mode === 'dictation' ? 600 : 1200)) {
if (mode === 'dictation') { try { await dictationQueue } catch {   void 0 } }
voice.set({ phase: 'idle' })
return
}
if (voice.lastNote && voice.lastNote.url) {
try { URL.revokeObjectURL(voice.lastNote.url) } catch {   void 0 }
}
let noteUrl = ''
try { noteUrl = URL.createObjectURL(blob) } catch {   void 0 }
voice.lastNote = { blob, url: noteUrl, mime: rec.mime, text: '' }
voice.set({ phase: 'processing' })
const q = {
clipping: Boolean(rec.hasClipped),
lowVolume: Boolean(rec.hasLowVolume),
audioMs: mode === 'message'
? Date.now() - (rec.startedAt || Date.now())
: Date.now() - (rec.phraseStartedAt || rec.startedAt || Date.now()),
}
rec.hasClipped = false
rec.hasLowVolume = false
const processTail = async () => {
if (voice.disposed || rec.cancelled || voice.activeOpId !== opId || voice.phase === 'idle') return
try {
const out = await sendAudio(blob, rec.mime, mode, q)
if (voice.disposed || rec.cancelled || voice.activeOpId !== opId || voice.phase === 'idle') return
if (out.command) { runSessionCommand(out.command); return }
const text = out.text || ''
const action = out.action || null
if (!text && !action) {
if (mode === 'message') voice.set({ phase: 'error', error: t('nothingHeard') })
else voice.set({ phase: 'idle' })
return
}
if (voice.settings.structuredPromptVoice !== false && text) {
const promptInfo = findActiveStructuredPrompt()
if (promptInfo && submitToStructuredPrompt(text, promptInfo)) {
voice.set({ phase: 'idle' })
return
}
}
if (action === 'send' || action === 'clear' || action === 'newline' || action === 'undo_chunk' || action === 'stop_generation' || action === 'switch_dictation' || action === 'switch_voice_note' || action === 'new_chat' || String(action).startsWith('draft_') || String(action).startsWith('edit_')) {
try {
executeVoiceAction(action, text, target)
} finally {
if (voice.phase === 'processing') voice.set({ phase: 'idle' })
}
return
}
if (action === 'cancel') { cancelCurrent(); return }
const ok = appendDraft(text, target)
if (voice.lastNote) voice.lastNote.text = text
if (mode === 'message') {
if (ok !== false) {
const usePreview = voice.settings.editablePreview !== false
let polishedText = text
if (usePreview && voice.settings.polishSend) {
try {
const pRes = await apiClient.polish({ text })
const pData = await pRes.json()
if (pData && pData.text) polishedText = pData.text
} catch {   void 0 }
}
const autoMs = Number(voice.settings.autoSendMs) || 4000
const pendingState = usePreview
? initPendingPreview(text, target, { autoSendMs: autoMs, polishedText, audioUrl: noteUrl, polishSend: voice.settings.polishSend })
: { text, target, totalMs: autoMs, leftMs: autoMs, audioUrl: noteUrl }
voice.set({ phase: 'pending', pending: pendingState })
} else {
voice.set({ phase: 'idle' })
}
} else {
voice.set({ phase: 'idle' })
}
} catch (e) {
if (voice.disposed || rec.cancelled || voice.activeOpId !== opId || voice.phase === 'idle') return
voice.set({ phase: 'error', error: String(e && e.message ? e.message : e) })
}
}
if (mode === 'dictation') {
dictationQueue = dictationQueue.then(processTail)
try { await dictationQueue } catch {   void 0 }
} else {
await processTail()
}
})
}
function submitPending() {
submitPendingPreview(voice)
}
function cancelPending() {
cancelPendingPreview(voice)
}
function runSessionCommand(cmd) {
try {
if (cmd === 'send') submitPending()
else if (cmd === 'cancel' || cmd === 'stop') cancelCurrent()
else if (cmd === 'undo_chunk') executeVoiceAction('undo_chunk')
else if (cmd === 'clear') executeVoiceAction('clear')
else if (cmd === 'stop_generation') executeVoiceAction('stop_generation')
else if (cmd === 'switch_dictation') executeVoiceAction('switch_dictation')
else if (cmd === 'switch_voice_note') executeVoiceAction('switch_voice_note')
} finally {
if (voice.phase === 'processing') voice.set({ phase: 'idle' })
}
}
function keepPending() {
keepPendingPreview(voice)
}
function VoiceButtons(props) {
const v = useVoice()
voice.inputActions = props.inputActions
voice.input = props.input
if (v.phase !== 'idle' && v.phase !== 'error' && !hold.armed) return null
const err = v.phase === 'error'
const hk = voice.hotkey ? ' (' + voice.hotkey + ')' : ''
const curMode = voice.selectedDictationMode || (voice.settings && voice.settings.dictationMode) || 'clean'
const showDictationMode = voice.settings ? voice.settings.showDictationModeButton !== false : true
const showDictation = voice.settings ? voice.settings.showDictationButton !== false : true
const showMessage = voice.settings ? voice.settings.showMessageButton !== false : true
const hasLastNote = !!(voice.lastNote && voice.lastNote.url)
if (!showDictationMode && !showDictation && !showMessage && !hasLastNote) return null
return h(React.Fragment, null,
showDictationMode ? h('button', {
type: 'button',
className: 'dvo-mode-pill-btn',
title: t('dictationModeTitle') + ': ' + getDictationModeLabel(curMode, t),
'aria-label': t('dictationModeTitle') + ': ' + getDictationModeLabel(curMode, t),
onClick: cycleDictationMode,
}, getDictationModeLabel(curMode, t)) : null,
showDictation ? h('button', {
type: 'button', className: 'dvo-btn', 'data-err': err ? '1' : '0',
title: err ? v.error : t('dictationBtn'),
'aria-label': err ? v.error : t('dictationBtn'),
onClick: startDictation,
}, micIcon()) : null,
showMessage ? h('button', {
type: 'button', className: 'dvo-btn' + (hold.armed ? ' dvo-btn-active' : ''), 'data-err': err ? '1' : '0',
title: err ? v.error : (t('messageBtn') + hk),
'aria-label': err ? v.error : (t('messageBtn') + hk),
onPointerDown: (e) => { e.preventDefault(); beginHold('message', e) },
onPointerUp: () => endHold(false),
onPointerCancel: () => endHold(true),
onKeyDown: (e) => {
if (e.key === 'Enter' || e.key === ' ') {
e.preventDefault()
toggleMessageRecording()
}
},
onClick: (e) => {
if (!e || e.detail === 0) toggleMessageRecording()
},
onPointerLeave: (e) => {
if (hold.armed && (!e.target || typeof e.target.hasPointerCapture !== 'function' || !e.target.hasPointerCapture(e.pointerId))) {
endHold(true)
}
},
}, waveIcon()) : null,
hasLastNote
? h('button', {
type: 'button', className: 'dvo-btn' + (voice.showPlayer ? ' dvo-btn-active' : ''),
title: t('listenBack'),
'aria-label': t('listenBack'),
onClick: () => voice.set({ showPlayer: !voice.showPlayer }),
}, playIcon())
: null,
)
}
const KEY_LABELS = {
Control: 'Ctrl', Alt: 'Alt', Shift: 'Shift', Meta: 'Win',
Escape: 'Esc',
}
function keyLabel(name) {
if (!name) return t('keyUnset')
if (typeof name === 'string' && name.includes('+')) {
return name.split('+').map((p) => keyLabel(p)).join(' + ')
}
if (name === 'Space') return t('keySpace')
if (KEY_LABELS[name]) return KEY_LABELS[name]
return String(name).replace(/^Key/, '').replace(/^Digit/, '')
}
function keyFromEvent(event) {
if (!event) return ''
const modifiers = []
if (event.ctrlKey && event.key !== 'Control') modifiers.push('Control')
if (event.altKey && event.key !== 'Alt') modifiers.push('Alt')
if (event.shiftKey && event.key !== 'Shift') modifiers.push('Shift')
if (event.metaKey && event.key !== 'Meta') modifiers.push('Meta')
const main = ['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)
? event.key
: (event.code || event.key || '')
if (modifiers.length > 0 && !['Control', 'Alt', 'Shift', 'Meta'].includes(main)) {
return modifiers.concat(main).join('+')
}
return main
}
function hotkeyMatches(event, name) {
if (!event || !name) return false
if (typeof name === 'string' && name.includes('+')) {
const parts = name.split('+')
const main = parts[parts.length - 1]
const needCtrl = parts.includes('Control')
const needAlt = parts.includes('Alt')
const needShift = parts.includes('Shift')
const needMeta = parts.includes('Meta')
if (needCtrl && !event.ctrlKey) return false
if (needAlt && !event.altKey) return false
if (needShift && !event.shiftKey) return false
if (needMeta && !event.metaKey) return false
return event.code === main || event.key === main
}
if (name === 'Control') return event.key === 'Control'
if (name === 'Alt') return event.key === 'Alt'
if (name === 'Shift') return event.key === 'Shift'
if (name === 'Meta') return event.key === 'Meta'
return event.code === name || event.key === name
}
function isAllowedInEditable(name) {
if (!name) return false
if (['Control', 'Alt', 'Shift', 'Meta'].includes(name)) return true
if (/^F\d{1,2}$/.test(name)) return true
if (typeof name === 'string' && name.includes('+')) return true
if (['Tab', 'Pause', 'ScrollLock', 'Insert'].includes(name)) return true
return false
}
function isHotkeyRelease(event, name) {
if (!event || !name) return false
if (typeof name === 'string' && name.includes('+')) {
const parts = name.split('+')
if (event.code === parts[parts.length - 1] || event.key === parts[parts.length - 1]) return true
for (let i = 0; i < parts.length - 1; i++) {
if (event.key === parts[i] || event.code === parts[i]) return true
}
return false
}
return event.code === name || event.key === name
}
const HOLD_THRESHOLD_MS = 350
const MODIFIER_KEYS = ['Control', 'Alt', 'Shift', 'Meta']
function normalizeHotkeySpec(event) {
if (!event) return ''
const spec = typeof event === 'string' ? event.trim() : keyFromEvent(event)
if (!spec) return ''
const parts = String(spec).split('+').map((part) => part.trim()).filter(Boolean)
const mods = MODIFIER_KEYS.filter((m) => parts.includes(m))
const main = parts.filter((part) => MODIFIER_KEYS.indexOf(part) < 0)
return mods.concat(main).join('+')
}
function hotkeyCaptureSpec(event, phase = 'keydown') {
if (!event) return ''
const key = String(event.key || '')
if (phase === 'keyup') {
if (!MODIFIER_KEYS.includes(key)) return ''
const held = { Control: event.ctrlKey, Alt: event.altKey, Shift: event.shiftKey, Meta: event.metaKey }
return MODIFIER_KEYS.some((m) => m !== key && held[m]) ? '' : key
}
return !key || key === 'Escape' || MODIFIER_KEYS.includes(key) ? '' : normalizeHotkeySpec(event)
}
function findHotkeyConflicts(hotkeys) {
const out = []
const seen = new Map()
const list = Array.isArray(hotkeys) ? hotkeys : []
for (let i = 0; i < list.length; i++) {
const spec = normalizeHotkeySpec(list[i] && list[i].hotkey)
if (!spec) continue
if (seen.has(spec)) out.push({ a: seen.get(spec), b: i, spec })
else seen.set(spec, i)
}
return out
}
function resolveHotkeys(settings) {
const src = settings || {}
const out = []
for (const entry of Array.isArray(src.hotkeys) ? src.hotkeys : []) {
if (!entry) continue
const hotkey = String(entry.hotkey || '').trim()
if (!hotkey) continue
out.push({
action: entry.action === 'dictation' ? 'dictation' : 'message',
hotkey,
mode: entry.mode === 'toggle' ? 'toggle' : 'hold',
})
}
if (out.length === 0 && src.hotkey) out.push({ action: 'message', hotkey: String(src.hotkey), mode: 'hold' })
return out
}
const hold = { active: false, pending: false, mode: null, startedAt: 0, armed: false, pointer: false, timer: null }
let activePointerCleanup = null
function clearHoldTimer() {
if (hold.timer) {
clearTimeout(hold.timer)
hold.timer = null
}
}
function resetHold() {
clearHoldTimer()
if (activePointerCleanup) {
try { activePointerCleanup() } catch {   void 0 }
}
hold.armed = false
hold.active = false
hold.pending = false
hold.pointer = false
voice.holding = false
}
function beginHold(mode, pointerEvent) {
if (hold.armed) {
if (voice.phase === 'recording' || voice.phase === 'pending') stopCurrent()
return
}
if (voice.phase !== 'idle' && voice.phase !== 'error') {
if (voice.phase === 'recording' || voice.phase === 'pending') stopCurrent()
return
}
hold.armed = true
hold.pending = true
hold.active = false
hold.pointer = !!pointerEvent
hold.mode = mode
hold.startedAt = Date.now()
if (pointerEvent?.target?.setPointerCapture && pointerEvent.pointerId !== undefined) {
try { pointerEvent.target.setPointerCapture(pointerEvent.pointerId) } catch {   void 0 }
}
if (HAS_WIN) {
if (activePointerCleanup) { try { activePointerCleanup() } catch {   void 0 } }
const onUp = () => endHold(false)
const onCancel = () => endHold(true)
window.addEventListener('pointerup', onUp, { once: true })
window.addEventListener('pointercancel', onCancel, { once: true })
activePointerCleanup = () => {
window.removeEventListener('pointerup', onUp)
window.removeEventListener('pointercancel', onCancel)
activePointerCleanup = null
}
}
voice.holding = false
hold.timer = setTimeout(() => {
hold.timer = null
if (!hold.armed || hold.active || !hold.pending) return
hold.pending = false
hold.active = true
voice.holding = true
startRecording(mode)
voice.notify()
}, HOLD_THRESHOLD_MS)
}
function endHold(cancelled) {
const wasArmed = hold.armed
const wasActive = hold.active
const wasPointer = hold.pointer
const mode = hold.mode
resetHold()
if (!wasArmed) return
voice.notify()
if (cancelled) {
if (wasActive) cancelCurrent()
else if (voice.phase === 'recording' || voice.phase === 'pending' || voice.rec) cancelCurrent()
return
}
if (wasActive) {
stopCurrent()
return
}
if (wasPointer) {
startRecording(mode)
} else if (voice.phase === 'recording' || voice.phase === 'pending' || voice.rec) {
cancelCurrent()
}
}
function toggleMessageRecording() {
if (voice.phase === 'recording' || voice.phase === 'pending') stopCurrent()
else if (voice.phase === 'idle' || voice.phase === 'error') startRecording('message')
}
const activeHotkeyCleanups = []
function clearGlobalHotkey() {
resetHold()
while (activeHotkeyCleanups.length) {
try { activeHotkeyCleanups.pop()() } catch {   void 0 }
}
if (HAS_WIN) window.__dsh_voice_hotkey_cleanup = null
}
voice.clearGlobalHotkey = clearGlobalHotkey
function installOne(ctx, keyName, mode, behavior) {
const toggle = behavior === 'toggle'
let toggled = false
const down = (event) => {
if (event.repeat || event.defaultPrevented) return
if (event.shiftKey && (event.key === 'Tab' || event.code === 'Tab') && (voice.phase === 'recording' || voice.phase === 'pending')) {
event.preventDefault()
event.stopPropagation()
undoWithNotice()
return
}
const target = event.target
const isEditable = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable || (isFn(target.getAttribute) && target.getAttribute('contenteditable') === 'true'))
if (isEditable && !isAllowedInEditable(keyName)) return
if (toggle) {
if (!hotkeyMatches(event, keyName)) return
event.preventDefault()
event.stopPropagation()
const on = toggled && (voice.phase === 'recording' || voice.phase === 'pending' || !!voice.rec)
toggled = !on
if (on && voice.phase === 'pending') submitPending()
else if (on) stopCurrent()
else if (voice.phase === 'idle' || voice.phase === 'error') startRecording(mode)
return
}
const plainKey = !MODIFIER_KEYS.includes(event.key)
if (MODIFIER_KEYS.includes(keyName) && plainKey && hold.armed) {
endHold(true)
return
}
if (hotkeyMatches(event, keyName)) {
event.preventDefault()
event.stopPropagation()
beginHold(mode)
}
}
const up = (event) => {
if (hold.armed && isHotkeyRelease(event, keyName)) {
event.preventDefault()
endHold(false)
} else if (event.key === 'Escape' && hold.armed) {
event.preventDefault()
endHold(true)
}
}
const blur = () => { if (hold.armed) endHold(true) }
document.addEventListener('keydown', down, true)
document.addEventListener('keyup', up, true)
window.addEventListener('blur', blur)
const cleanup = () => {
document.removeEventListener('keydown', down, true)
document.removeEventListener('keyup', up, true)
window.removeEventListener('blur', blur)
resetHold()
}
activeHotkeyCleanups.push(cleanup)
if (HAS_WIN) window.__dsh_voice_hotkey_cleanup = clearGlobalHotkey
return cleanup
}
function installHotkeys(ctx, bindings) {
clearGlobalHotkey()
const list = Array.isArray(bindings) ? bindings.filter((b) => b && b.hotkey) : []
if (typeof document === 'undefined' || list.length === 0) return () => {}
for (const b of list) installOne(ctx, b.hotkey, b.action, b.mode)
return clearGlobalHotkey
}
function installHotkey(ctx, keyName, mode) {
clearGlobalHotkey()
if (typeof document === 'undefined' || !keyName) return () => {}
installOne(ctx, keyName, mode, 'hold')
return clearGlobalHotkey
}
function initPendingPreview(text, target, options = {}) {
const autoMs = Number(options.autoSendMs) || 4000
const polishedText = options.polishedText || text
const isPolished = options.polishSend && polishedText && polishedText !== text
const initialDraft = (target && typeof target.initialDraft === 'string')
? target.initialDraft
: ((target && target.input && typeof target.input.draft === 'string') ? target.input.draft : '')
const sessionId = (target && target.sessionId) || ''
return {
text,
rawText: text,
polishedText,
activeText: isPolished ? polishedText : text,
selectedTab: isPolished ? 'polished' : 'raw',
isEditing: false,
target,
sessionId,
initialDraft,
totalMs: autoMs,
leftMs: autoMs,
paused: false,
audioUrl: options.audioUrl || '',
sessionMismatch: false,
}
}
function cancelPendingPreview(voice) {
const pending = voice.pending
if (!pending) {
voice.set({ phase: 'idle' })
return
}
const target = pending.target || voice._activeTarget
const actions = (target && target.actions) || voice.inputActions
if (pending.rawText !== undefined && pending.initialDraft !== undefined) {
if (actions && isFn(actions.setDraft)) {
try { actions.setDraft(pending.initialDraft) } catch {   void 0 }
}
}
voice.pending = null
voice.set({ phase: 'idle' })
}
function keepPendingPreview(voice) {
const pending = voice.pending
if (!pending) {
voice.set({ phase: 'idle' })
return
}
const target = pending.target || voice._activeTarget
const actions = (target && target.actions) || voice.inputActions
if (pending.rawText !== undefined) {
const initial = pending.initialDraft || ''
const textToInsert = pending.activeText || ''
const full = initial
? (initial.endsWith(' ') || initial.endsWith('\n') ? (initial + textToInsert) : (initial + ' ' + textToInsert))
: textToInsert
if (actions && isFn(actions.setDraft)) {
try { actions.setDraft(full) } catch {   void 0 }
}
}
voice.pending = null
voice.set({ phase: 'idle' })
}
function submitPendingPreview(voice) {
const pending = voice.pending
if (!pending) return
const target = pending.target || voice._activeTarget
const actions = (target && target.actions) || voice.inputActions
const currentSessionId = (target && target.session && (target.session.sessionId || target.session.id))
|| (voice.session && (voice.session.sessionId || voice.session.id))
|| voice.currentSessionId || ''
if (pending.sessionId && currentSessionId && pending.sessionId !== currentSessionId) {
pending.sessionMismatch = true
pending.paused = true
voice.notify()
return
}
const textToSend = (pending.rawText !== undefined ? pending.activeText : pending.text) || ''
voice.pending = null
voice.set({ phase: 'idle' })
if (pending.rawText !== undefined) {
const initial = pending.initialDraft || ''
const full = initial
? (initial.endsWith(' ') || initial.endsWith('\n') ? (initial + textToSend) : (initial + ' ' + textToSend))
: textToSend
if (actions && isFn(actions.setDraft)) {
try { actions.setDraft(full) } catch {   void 0 }
}
if (actions && isFn(actions.submit)) {
try { actions.submit() } catch {   void 0 }
}
} else {
if (voice.settings.polishSend) {
apiClient.polish({ text: textToSend })
.then((res) => res.json())
.then((data) => {
const polished = (data && data.text) || textToSend
if (actions && isFn(actions.setDraft)) actions.setDraft(polished)
if (actions && isFn(actions.submit)) actions.submit()
})
.catch(() => {
if (actions && isFn(actions.submit)) actions.submit()
})
} else if (actions && isFn(actions.submit)) {
actions.submit()
}
}
}
function renderEditablePreviewPill(voice, v, isPlaying, setIsPlaying, audioRef) {
const p = voice.pending
const total = p.totalMs || Number(voice.settings.autoSendMs) || 4000
const leftMs = Math.max(0, p.leftMs || 0)
const left = Math.ceil(leftMs / 1000)
const frac = total > 0 ? Math.max(0, Math.min(1, leftMs / total)) : 0
const circ = 2 * Math.PI * 14
const off = circ * (1 - frac)
const hasPolish = p.polishedText && p.polishedText !== p.rawText
return h('div', { className: 'dvo-pill-preview', role: 'region', 'aria-label': t('editablePreview') },
h('div', { className: 'dvo-preview-header' },
h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
hasPolish
? h('div', { className: 'dvo-preview-tabs' },
h('button', {
type: 'button',
className: 'dvo-tab-btn' + (p.selectedTab === 'raw' ? ' dvo-tab-btn-active' : ''),
onClick: () => {
p.selectedTab = 'raw'
p.activeText = p.rawText
voice.notify()
},
}, t('rawText')),
h('button', {
type: 'button',
className: 'dvo-tab-btn' + (p.selectedTab === 'polished' ? ' dvo-tab-btn-active' : ''),
onClick: () => {
p.selectedTab = 'polished'
p.activeText = p.polishedText
voice.notify()
},
}, t('polishedText')),
)
: h('span', { className: 'dvo-count' }, t('rawText')),
p.audioUrl
? h('div', { className: 'dvo-audio-wrap' },
h('button', {
type: 'button', className: 'dvo-audio-play',
title: isPlaying ? t('pause') : t('play'),
'aria-label': isPlaying ? t('pause') : t('play'),
onClick: () => {
const el = audioRef.current
if (!el) return
if (el.paused) { el.play().catch(() => 0); setIsPlaying(true) }
else { el.pause(); setIsPlaying(false) }
},
}, isPlaying ? pauseIcon() : playIcon()),
h('audio', {
ref: audioRef, src: p.audioUrl,
onEnded: () => setIsPlaying(false),
onPause: () => setIsPlaying(false),
onPlay: () => setIsPlaying(true),
}),
h('span', { className: 'dvo-audio-time' }, t('listenBack')),
)
: null,
),
h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
(!p.paused && !p.isEditing && v.settings.autoSendVisualRing !== false)
? h('svg', { className: 'dvo-silence-ring', viewBox: '0 0 34 34' },
h('circle', { cx: 17, cy: 17, r: 14, className: 'dvo-ring-bg' }),
h('circle', {
cx: 17, cy: 17, r: 14, className: 'dvo-ring-fg',
strokeDasharray: `${circ} ${circ}`,
strokeDashoffset: off,
}),
)
: null,
h('span', { className: 'dvo-count' },
(p.paused || p.isEditing) ? '' : (left + t('secondsShort'))
),
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('cancelPreview'),
'aria-label': t('cancelPreview'),
onClick: () => { cancelPending(); focusComposer() },
}, xIcon()),
),
),
h('div', { className: 'dvo-preview-body' },
p.isEditing
? h('input', {
type: 'text',
className: 'dvo-preview-input',
value: p.activeText,
autoFocus: true,
onChange: (e) => {
p.activeText = e.target.value
voice.notify()
},
onKeyDown: (e) => {
if (e.key === 'Enter' && !e.shiftKey) {
e.preventDefault()
submitPending()
}
},
})
: h('span', { className: 'dvo-preview-text' }, p.activeText),
!p.isEditing
? h('button', {
type: 'button', className: 'dvo-pbtn', title: t('editPreview'),
'aria-label': t('editPreview'),
onClick: () => {
p.isEditing = true
p.paused = true
voice.notify()
},
}, editIcon())
: null,
h('button', {
type: 'button', className: 'dvo-btn-send', title: t('sendNow'),
'aria-label': t('sendNow'),
onClick: () => { submitPending(); focusComposer() },
}, sendIcon()),
),
p.sessionMismatch
? h('div', { className: 'dvo-warn-banner' }, t('sessionMismatch'))
: null,
)
}
function clearDraft(target) {
const actions = (target || voice._activeTarget)?.actions || voice.inputActions
if (typeof actions?.setDraft === 'function') actions.setDraft('')
}
function selectedText() {
try {
if (HAS_WIN && window.getSelection) {
const selection = window.getSelection()
if (selection && !selection.isCollapsed) return String(selection.toString() || '')
}
if (HAS_DOC) {
const el = document.activeElement
if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number' && el.selectionStart !== el.selectionEnd) {
return String(el.value || '').slice(el.selectionStart, el.selectionEnd)
}
}
} catch {   void 0 }
return ''
}
function replaceSelectedText(text) {
try {
if (HAS_WIN && window.getSelection) {
const selection = window.getSelection()
if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
const range = selection.getRangeAt(0)
range.deleteContents()
const node = document.createTextNode(text)
range.insertNode(node)
const after = range.cloneRange()
after.setStartAfter(node)
after.collapse(true)
selection.removeAllRanges()
selection.addRange(after)
if (HAS_DOC && document.activeElement && isFn(document.activeElement.dispatchEvent)) {
document.activeElement.dispatchEvent(new Event('input', { bubbles: true }))
}
return true
}
}
if (HAS_DOC) {
const el = document.activeElement
if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
const start = el.selectionStart
const end = el.selectionEnd
const value = String(el.value || '')
el.value = value.slice(0, start) + text + value.slice(end)
el.selectionStart = el.selectionEnd = start + text.length
if (isFn(el.dispatchEvent)) el.dispatchEvent(new Event('input', { bubbles: true }))
return true
}
}
const acts = voice.inputActions
const draft = (voice.input && typeof voice.input.draft === 'string') ? voice.input.draft : ''
const selected = selectedText()
if (selected && draft.includes(selected) && acts && isFn(acts.setDraft)) {
acts.setDraft(draft.replace(selected, text))
return true
}
} catch {   void 0 }
return false
}
function endActionSession() {
const rec = voice.rec
const hadBrowser = !!voice.browser
if (rec) {
rec.cancelled = true
rec.closing = true
try {
if (rec.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop()
} catch {   void 0 }
teardown(rec)
voice.rec = null
}
if (hadBrowser) {
try { voice.browser.abort() } catch {   void 0 }
voice.browser = null
voice.browserFinals = null
}
if (rec || hadBrowser) {
voice.activeOpId = (voice.activeOpId || 0) + 1
voice.caption = ''
voice.interimTranscript = ''
}
voice.pending = null
voice.holding = false
}
function finishAction() {
if (voice.phase !== 'idle') voice.set({ phase: 'idle' })
}
function executeVoiceAction(action, rawText, target) {
const activeTarget = target || voice._activeTarget
const acts = (activeTarget && activeTarget.actions) || voice.inputActions
endActionSession()
if (action === 'send') {
const text = rawText.replace(/(^|[\s,.!?])(отправь|пошли|send)([\s,.!?]|$)/gi, '').trim()
if (text) appendDraft(text, activeTarget)
if (typeof acts?.submit === 'function') acts.submit()
finishAction()
} else if (action === 'clear') {
clearDraft(activeTarget)
finishAction()
} else if (action === 'stop_generation') {
if (acts?.stop) acts.stop()
else {
const btn = HAS_DOC && document.querySelector('[data-action="stop"], [aria-label*="Stop"], button.dsw-stop-btn, .chat-stop-btn')
if (btn) btn.click()
}
finishAction()
} else if (action === 'switch_dictation') {
voice.activeMode = 'dictation'
voice.mode = 'dictation'
finishAction()
} else if (action === 'switch_voice_note') {
voice.activeMode = 'message'
voice.mode = 'message'
finishAction()
} else if (action === 'new_chat') {
const newBtn = HAS_DOC && document.querySelector('[data-action="new-chat"], button.new-chat-btn, [aria-label*="New topic"], [aria-label*="Новый диалог"]')
if (newBtn) newBtn.click()
finishAction()
} else if (action === 'newline') {
const payload = rawText.replace(/(^|[\s,.!?])(с новой строки|новая строка|абзац|new line|paragraph)([\s,.!?]|$)/gi, '').trim()
appendDraft(payload, activeTarget)
finishAction()
} else if (action === 'undo_chunk') {
undoWithNotice()
finishAction()
} else if (typeof action === 'string' && action.startsWith('draft_')) {
const kind = action.slice(6)
const source = String(rawText || '').trim() || String((voice.input && voice.input.draft) || '')
finishAction()
if (voice.settings.voiceDrafts === false) {
if (source) appendDraft(source, activeTarget)
return
}
if (!source) { voice.set({ error: t('draftNoText') }); return }
apiClient.createDraft(kind, source)
.then((r) => r.json())
.then((data) => {
if (!data || !data.ok || !data.markdown) throw new Error((data && data.error && data.error.message) || t('draftFailed'))
if (!insertDraftText(data.markdown, activeTarget)) throw new Error(t('draftFailed'))
voice.lastDraftNotice = t('draftReady')
voice.notify()
setTimeout(() => {
if (voice.lastDraftNotice === t('draftReady')) { voice.lastDraftNotice = ''; voice.notify() }
}, 3500)
})
.catch((err) => voice.set({ error: t('draftFailed') + ': ' + String(err && err.message ? err.message : err) }))
} else if (typeof action === 'string' && action.startsWith('edit_')) {
finishAction()
if (voice.settings.voiceEditing === false) return
const text = selectedText()
if (!text) { voice.set({ error: t('selectTextFirst') }); return }
apiClient.editText({ text, action })
.then((r) => r.json())
.then((data) => {
if (!data || !data.ok || typeof data.text !== 'string') throw new Error((data && data.error && data.error.message) || t('editFailed'))
if (!replaceSelectedText(data.text)) throw new Error(t('editFailed'))
voice.lastEditNotice = t('editApplied')
voice.notify()
setTimeout(() => {
if (voice.lastEditNotice === t('editApplied')) { voice.lastEditNotice = ''; voice.notify() }
}, 3500)
})
.catch((err) => voice.set({ error: t('editFailed') + ': ' + String(err && err.message ? err.message : err) }))
} else {
finishAction()
}
}
const DICTATION_MODES = ['clean', 'task', 'note', 'bug', 'verbatim']
function getDictationModeLabel(m, t) {
const trans = t || moduleT
if (m === 'verbatim') return trans('modeVerbatim')
if (m === 'task') return trans('modeTask')
if (m === 'note') return trans('modeNote')
if (m === 'bug') return trans('modeBug')
return trans('modeClean')
}
function cycleDictationMode() {
const cur = voice.selectedDictationMode || (voice.settings && voice.settings.dictationMode) || 'clean'
const nextIdx = (DICTATION_MODES.indexOf(cur) + 1) % DICTATION_MODES.length
voice.selectedDictationMode = DICTATION_MODES[nextIdx]
voice.notify()
}
function undoWithNotice() {
return undoLastInsert().then((msg) => {
voice.lastUndoNotice = msg
voice.notify()
setTimeout(() => {
if (voice.lastUndoNotice === msg) {
voice.lastUndoNotice = ''
voice.notify()
}
}, 3500)
})
}
function formatSrtTime(ms){const n=Math.max(0,Math.round(Number(ms)||0));const p=(v,k)=>String(v).padStart(k,'0');return p(n/3600000|0,2)+':'+p((n%3600000)/60000|0,2)+':'+p((n%60000)/1000|0,2)+','+p(n%1000,3)}
function downloadTextFile(name,text){try{if(typeof document==='undefined'||typeof Blob==='undefined'||typeof URL==='undefined'||!URL.createObjectURL)return false;const url=URL.createObjectURL(new Blob([String(text||'')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>{try{URL.revokeObjectURL(url)}catch{ void 0}},1000);return true}catch(_){return false}}
function FileTranscribePanel(props){
const input=(props&&props.input)||voice.input
const actions=(props&&props.inputActions)||voice.inputActions
const fileRef=React.useRef(null)
const [state,setState]=React.useState(null)
const onFile=(event)=>{
const file=event.target.files&&event.target.files[0]
event.target.value=''
if(!file)return
setState({busy:true})
blobToBase64(file).then((dataBase64)=>apiClient.transcribe({dataBase64,mimeType:file.type||'audio/webm',mode:'dictation',diarize:true,polish:false},{timeoutMs:180000})).then((res)=>res.json()).then((data)=>{
if(!data||!data.ok)throw new Error((data&&data.error&&data.error.message)||t('error'))
const list=Array.isArray(data.segments)?data.segments:[]
setState({segments:list.length?list:[{speaker:'',startMs:0,endMs:0,text:String(data.text||'').trim()}],srt:typeof data.srt==='string'?data.srt:'',markdown:typeof data.markdown==='string'?data.markdown:''})
}).catch((err)=>setState({error:String(err&&err.message?err.message:err)}))
}
const segments=state&&state.segments
const busy=!!(state&&state.busy)
const text=(segments||[]).map((s)=>s.text).join(' ')
return h('span',null,
h('input',{type:'file',accept:'audio/*,video/*',style:{display:'none'},ref:fileRef,onChange:onFile}),
h('button',{type:'button',className:'dvo-btn',title:t('transcribeFile'),disabled:busy,onClick:()=>{if(fileRef.current)fileRef.current.click()}},busy?spinIcon():'🎧'),
state?h('div',{className:'dvo-file-panel'},
state.error?h('div',{className:'dvo-err'},state.error):null,
state.busy?h('div',null,t('transcribing')):null,
segments?h('div',{style:{whiteSpace:'pre-wrap'}},segments.map((s)=>(s.speaker?s.speaker+' ':'')+'['+formatSrtTime(s.startMs).slice(0,8)+'] '+s.text).join('\n')):null,
segments?h('div',null,
h('button',{type:'button',className:'cb-btn cb-btn-primary',onClick:()=>{if(insertDraftText(text,{actions,input})===false)setState({error:t('composerUnavailable')});else setState(null)}},t('insertTranscript')),
h('button',{type:'button',className:'cb-btn',disabled:!(state&&state.srt),onClick:()=>{if(state&&state.srt)downloadTextFile('transcript.srt',state.srt)}},'SRT'),
h('button',{type:'button',className:'cb-btn',disabled:!(state&&state.markdown),onClick:()=>{if(state&&state.markdown)downloadTextFile('transcript.md',state.markdown)}},'Markdown'),
):null,
):null,
)
}
const correctionSnapshot={text:'',input:null}
let correctionFocusHandler=null
function flushCorrectionObservation(currentInput){
const before=correctionSnapshot.text
if(!before)return false
const input=currentInput||correctionSnapshot.input
correctionSnapshot.text=''
correctionSnapshot.input=null
if(voice.disposed)return false
if(voice.settings&&voice.settings.learnFromEdits===false)return false
let raw=''
try{raw=input&&typeof input.draft==='string'?input.draft:(input&&typeof input.value==='string'?input.value:'')}catch{ void 0}
const after=String(raw||'').trim()
if(!after||after===before||after.length>2000)return false
try{const pending=apiClient.observeCorrections(before,after);if(pending&&isFn(pending.catch))pending.catch(()=>0);return true}catch{return false}
}
function ensureCorrectionListener(){
if(correctionFocusHandler||!HAS_DOC||!isFn(document.addEventListener))return
correctionFocusHandler=()=>flushCorrectionObservation(voice.input)
document.addEventListener('focusout',correctionFocusHandler,true)
}
function disposeCorrectionLearner(){
if(correctionFocusHandler&&HAS_DOC&&isFn(document.removeEventListener))document.removeEventListener('focusout',correctionFocusHandler,true)
correctionFocusHandler=null
correctionSnapshot.text=''
correctionSnapshot.input=null
}
function noteCorrectionObservation(text,input){
if(voice.disposed)return false
const inserted=String(text||'').trim().slice(0,2000)
if(!inserted)return false
flushCorrectionObservation(input)
correctionSnapshot.text=inserted
correctionSnapshot.input=input||voice.input||null
ensureCorrectionListener()
return true
}
let _accentColorCache = { color: '', expires: 0 }
let _softColorCache = { color: '', expires: 0 }
function accentColor(fallback) {
const now = Date.now()
if (now < _accentColorCache.expires && _accentColorCache.color) return _accentColorCache.color
try {
const root = document.documentElement
const s = getComputedStyle(root)
const pick = s.getPropertyValue('--dsw-alias-brand-primary').trim()
|| s.getPropertyValue('--dsw-alias-label-primary').trim()
if (pick) {
_accentColorCache = { color: pick, expires: now + 1000 }
return pick
}
} catch {   void 0 }
return fallback || voice.waveColor || 'currentColor'
}
function softColor(fallback) {
const now = Date.now()
if (now < _softColorCache.expires && _softColorCache.color) return _softColorCache.color
try {
const s = getComputedStyle(document.documentElement)
const pick = s.getPropertyValue('--dsw-alias-bg-layer-3').trim()
|| s.getPropertyValue('--dsw-alias-label-primary').trim()
if (pick) {
_softColorCache = { color: pick, expires: now + 1000 }
return pick
}
} catch {   void 0 }
return fallback || voice.waveColor || 'currentColor'
}
function drawLiquidWave(g, w, h, levels, color, time) {
const midY = h / 2
const curLevel = levels.length ? levels[levels.length - 1] : 0
const smoothLevel = Math.max(0.04, Math.min(1, curLevel * 1.6))
const layers = [
{ amp: smoothLevel * (h * 0.42), freq: 0.024, speed: 0.08, alpha: 0.45 },
{ amp: smoothLevel * (h * 0.36), freq: 0.038, speed: -0.06, alpha: 0.75 },
{ amp: smoothLevel * (h * 0.28), freq: 0.052, speed: 0.11, alpha: 0.95 },
]
for (let layerIdx = 0; layerIdx < layers.length; layerIdx++) {
const lyr = layers[layerIdx]
g.beginPath()
g.globalAlpha = lyr.alpha
const grad = g.createLinearGradient(0, 0, w, 0)
grad.addColorStop(0, color)
grad.addColorStop(0.5, accentColor(color))
grad.addColorStop(1, color)
g.strokeStyle = grad
g.lineWidth = layerIdx === 2 ? 2.5 : 1.5
g.moveTo(0, midY)
const step = 6
for (let x = 0; x <= w; x += step) {
const edgeDist = Math.min(x, w - x) / (w * 0.25)
const envelope = Math.min(1, Math.max(0, edgeDist))
const phase = time * lyr.speed + x * lyr.freq
const dy = Math.sin(phase) * lyr.amp * envelope + Math.cos(phase * 0.5) * (lyr.amp * 0.35) * envelope
g.lineTo(x, midY + dy)
}
g.stroke()
}
g.globalAlpha = 1
}
function drawDynamicOrb(g, w, h, levels, color, time) {
const cx = w / 2
const cy = h / 2
const curLevel = levels.length ? levels[levels.length - 1] : 0
const smoothLevel = Math.max(0.05, Math.min(1, curLevel * 2.0))
g.beginPath()
g.globalAlpha = 0.25
g.strokeStyle = color
g.lineWidth = 1
g.moveTo(10, cy)
g.lineTo(cx - 35, cy)
g.moveTo(cx + 35, cy)
g.lineTo(w - 10, cy)
g.stroke()
const rRing = 14 + smoothLevel * 14 + Math.sin(time * 0.08) * 3
g.beginPath()
g.arc(cx, cy, rRing, 0, Math.PI * 2)
g.strokeStyle = accentColor(color)
g.globalAlpha = 0.35 + smoothLevel * 0.4
g.lineWidth = 1.5
g.stroke()
if (smoothLevel > 0.25) {
g.beginPath()
g.arc(cx, cy, rRing + 7 + Math.cos(time * 0.06) * 4, 0, Math.PI * 2)
g.strokeStyle = color
g.globalAlpha = 0.2 + smoothLevel * 0.3
g.lineWidth = 1
g.stroke()
}
const rCore = 6 + smoothLevel * 8 + Math.sin(time * 0.12) * 1.5
const radial = g.createRadialGradient(cx, cy, 1, cx, cy, rCore + 4)
radial.addColorStop(0, softColor(color))
radial.addColorStop(0.4, accentColor(color))
radial.addColorStop(1, color)
g.beginPath()
g.arc(cx, cy, rCore, 0, Math.PI * 2)
g.fillStyle = radial
g.globalAlpha = 0.95
g.fill()
g.globalAlpha = 1
}
function drawClassicBars(g, w, h, levels, color) {
const midY = h / 2
for (let i = 0; i < levels.length && i * 7 < w; i++) {
const level = levels[levels.length - 1 - i]
const age = i / levels.length
const x = w - 10 - i * 7
const hh = Math.max(2.5, level * (h - 6) * 0.5 * (1 - age * 0.35))
g.globalAlpha = 1 - age * 0.75
g.fillStyle = color
g.fillRect(x, midY - hh, 3.5, hh * 2)
}
g.globalAlpha = 1
}
function settingsFromConfig(cfg) {
const val = cfg || {}
const nested = (mode, key, fallback) => {
const section = val[mode]
return section && section[key] !== undefined ? section[key] : fallback
}
return {
vadSilenceMs: Number(nested('dictation', 'vadSilenceMs', 700)) || 700,
autoSendMs: Number(nested('message', 'autoSendMs', 4000)) || 4000,
beep: !!val.beep,
localOnly: !!val.localOnly,
micDeviceId: String(val.micDeviceId || ''),
historyLimit: Number(val.historyLimit) || 20,
voiceCommands: !!val.voiceCommands,
sendDelayMs: Number(nested('dictation', 'sendDelayMs', 0)) || 0,
stream: !!nested('dictation', 'stream', false),
streamChunkMs: Number(nested('dictation', 'streamChunkMs', 1200)) || 1200,
vadAdapt: Number(nested('dictation', 'vadAdapt', 0)) || 0,
wakeWord: String(val.wakeWord || ''),
bargeIn: !!val.bargeIn,
polishSend: !!nested('message', 'polishSend', false),
editablePreview: nested('message', 'editablePreview', true) !== false,
sessionCommands: !!nested('message', 'sessionCommands', false),
polishBaseUrl: String(val.polishBaseUrl || ''),
noiseSuppression: val.noiseSuppression !== false,
noiseGateDb: Number(val.noiseGateDb !== undefined ? val.noiseGateDb : -45),
bilingualDeveloperPrompt: val.bilingualDeveloperPrompt !== false,
contextGlossary: val.contextGlossary !== false,
visualizerStyle: val.visualizerStyle || 'liquid-wave',
gatedTurnTaking: val.gatedTurnTaking !== false,
autoSendVisualRing: val.autoSendVisualRing !== false,
voiceActions: val.voiceActions !== false,
techJargonCorrection: val.techJargonCorrection !== false,
liveInterimPreview: val.liveInterimPreview !== false,
audioFeedback: val.audioFeedback !== false,
structuredPromptVoice: val.structuredPromptVoice !== false,
showDictationModeButton: val.showDictationModeButton !== false,
showDictationButton: val.showDictationButton !== false,
showMessageButton: val.showMessageButton !== false,
dictationMode: val.dictationMode || 'clean',
dictationPrompts: val.dictationPrompts || {},
voiceMacros: Array.isArray(val.voiceMacros) ? val.voiceMacros : [],
vadEngine: val.vadEngine || 'silero',
vadModelUrl: String(val.vadModelUrl || ''),
streamingWs: val.streamingWs !== false,
privacyWarnings: val.privacyWarnings !== false,
redactPII: val.redactPII !== false,
costTracking: val.costTracking !== false,
cloudInterim: val.cloudInterim === true,
cloudInterimIntervalMs: Number(val.cloudInterimIntervalMs) || 1500,
audioPreprocess: val.audioPreprocess !== false,
audioHighpassHz: Number(val.audioHighpassHz) || 80,
audioLowpassHz: Number(val.audioLowpassHz) || 8000,
audioCompressor: val.audioCompressor !== false,
audioNormalize: val.audioNormalize !== false,
workspaceGlossary: val.workspaceGlossary !== false,
voiceDrafts: val.voiceDrafts !== false,
voiceEditing: val.voiceEditing !== false,
circuitBreaker: val.circuitBreaker !== false,
dailyBudgetUsd: Number(val.dailyBudgetUsd) || 0,
cloudStreaming: !!val.cloudStreaming,
cloudStreamingProvider: val.cloudStreamingProvider || 'auto',
localStreaming: !!val.localStreaming,
localStreamIntervalMs: Number(val.localStreamIntervalMs) || 700,
learnFromEdits: val.learnFromEdits !== false,
hotkeys: Array.isArray(val.hotkeys) ? val.hotkeys : [],
webgpuModel: String(val.webgpuModel || (voice.settings && voice.settings.webgpuModel) || 'onnx-community/whisper-tiny'),
}
}
voice.settingsFromConfig = settingsFromConfig
voice.applySettingsFromConfig = (cfg) => {
Object.assign(voice.settings, settingsFromConfig(cfg))
voice.notify()
}
function RecordPill(props) {
const v = useVoice()
const canvasRef = React.useRef(null)
const audioRef = React.useRef(null)
const [isPlaying, setIsPlaying] = React.useState(false)
voice.inputActions = props.inputActions
voice.input = props.input
voice.session = props.session
voice.currentSessionId = (props.session && (props.session.sessionId || props.session.id)) || voice.currentSessionId || ''
const ctx = props.ctx
React.useEffect(() => {
if (v.phase !== 'recording' && v.phase !== 'pending') return
const onKey = (e) => {
if (e.shiftKey && (e.key === 'Tab' || e.code === 'Tab')) {
e.preventDefault()
e.stopPropagation()
undoWithNotice()
}
}
window.addEventListener('keydown', onKey, true)
return () => window.removeEventListener('keydown', onKey, true)
}, [v.phase])
React.useEffect(() => {
if (v.phase !== 'recording') return
const tick = 50
const dispose = ctx.interval(() => {
const rec = voice.rec
if (!rec) return
const level = currentLevel(rec)
voice.levels.push(level)
if (voice.levels.length > 150) voice.levels.shift()
const speaking = rec.sileroSpeech !== null && rec.sileroSpeech !== undefined ? rec.sileroSpeech : (level > 0.06)
if (speaking) { rec.hadSpeech = true; rec.silenceMs = 0 }
else if (rec.hadSpeech) rec.silenceMs += tick
if (voice.speaking !== speaking) { voice.speaking = speaking; voice.notify() }
const adapt = Number(voice.settings.vadAdapt) || 0
let effectiveVad = Number(voice.settings.vadSilenceMs) || 700
if (adapt > 0 && rec.hadSpeech) {
const win = voice.levels.slice(-20)
const density = win.length ? win.filter((v) => v > 0.06).length / win.length : 0
const k = adapt * (density - 0.5) * 2
effectiveVad = Math.max(150, Math.round(Number(voice.settings.vadSilenceMs) * (1 - k)))
}
const stream = !!voice.settings.stream && rec.mode === 'dictation'
if (stream && rec.hadSpeech && !rec.cutting) {
rec.streamMs += tick
const chunk = Number(voice.settings.streamChunkMs) || 1200
if (rec.streamMs >= chunk) { cutPhrase(); return }
} else {
rec.streamMs = 0
}
if (rec.mode === 'dictation' && rec.hadSpeech && rec.silenceMs >= effectiveVad) {
rec.streamMs = 0
cutPhrase()
}
}, tick)
return () => dispose()
}, [v.phase])
React.useEffect(() => {
if (v.phase !== 'recording') return
let frame = 0
let animId = null
let running = true
const render = () => {
if (!running) return
const canvas = canvasRef.current
if (canvas) {
const g = canvas.getContext('2d')
const dpr = HAS_WIN ? (window.devicePixelRatio || 1) : 1
const rect = canvas.getBoundingClientRect()
const cssW = rect.width || 720
const cssH = rect.height || 40
const targetW = Math.max(1, Math.round(cssW * dpr))
const targetH = Math.max(1, Math.round(cssH * dpr))
if (canvas.width !== targetW || canvas.height !== targetH) {
canvas.width = targetW
canvas.height = targetH
}
g.save()
g.scale(dpr, dpr)
g.clearRect(0, 0, cssW, cssH)
if (!voice.waveColor) {
try { voice.waveColor = getComputedStyle(canvas).color || 'currentColor' } catch (e) { voice.waveColor = 'currentColor' }
}
let drawColor = voice.waveColor
if (voice.audioQuality && (voice.audioQuality.clipping || voice.audioQuality.lowVolume)) {
try { drawColor = getComputedStyle(canvas).color || voice.waveColor } catch {   void 0 }
}
const levels = voice.levels
const style = (voice.settings && voice.settings.visualizerStyle) || 'liquid-wave'
frame++
if (style === 'off') {
g.beginPath()
g.globalAlpha = 0.25
g.strokeStyle = drawColor
g.lineWidth = 1
g.moveTo(10, cssH / 2)
g.lineTo(cssW - 10, cssH / 2)
g.stroke()
g.globalAlpha = 1
} else if (style === 'dynamic-orb') {
drawDynamicOrb(g, cssW, cssH, levels, drawColor, frame)
} else if (style === 'bars') {
drawClassicBars(g, cssW, cssH, levels, drawColor)
} else {
drawLiquidWave(g, cssW, cssH, levels, drawColor, frame)
}
g.restore()
}
animId = requestAnimationFrame(render)
}
animId = requestAnimationFrame(render)
return () => {
running = false
if (animId) cancelAnimationFrame(animId)
}
}, [v.phase])
React.useEffect(() => {
if (v.phase !== 'pending') return
const tick = 100
const dispose = ctx.interval(() => {
const p = voice.pending
if (!p) return
if (p.undoOnly) {
p.leftMs -= tick
if (p.leftMs <= 0) voice.set({ phase: 'idle' })
else voice.notify()
return
}
if (p.paused || p.isEditing) {
return
}
p.leftMs -= tick
if (p.leftMs <= 0) { submitPending(); return }
voice.notify()
}, tick)
return () => dispose()
}, [v.phase])
if (v.phase === 'idle') {
if (!voice.showPlayer || !voice.lastNote || !voice.lastNote.url) return null
return h('div', { className: 'dvo-pill', role: 'region', 'aria-label': t('title') },
h('div', { className: 'dvo-audio-wrap' },
h('button', {
type: 'button', className: 'dvo-audio-play',
title: isPlaying ? t('pause') : t('play'),
'aria-label': isPlaying ? t('pause') : t('play'),
onClick: () => {
const el = audioRef.current
if (!el) return
if (el.paused) { el.play().catch(() => 0); setIsPlaying(true) }
else { el.pause(); setIsPlaying(false) }
},
}, isPlaying ? pauseIcon() : playIcon()),
h('audio', {
ref: audioRef, src: voice.lastNote.url,
onEnded: () => setIsPlaying(false),
onPause: () => setIsPlaying(false),
onPlay: () => setIsPlaying(true),
}),
h('span', { className: 'dvo-audio-time' }, t('lastRecording')),
),
h('span', { className: 'dvo-status', 'aria-live': 'polite', 'aria-atomic': 'true' }, voice.lastNote.text || ''),
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('hide'),
'aria-label': t('hide'),
onClick: () => {
if (audioRef.current) audioRef.current.pause()
setIsPlaying(false)
voice.set({ showPlayer: false })
focusComposer()
},
}, xIcon()),
)
}
if (v.phase === 'recording') {
const inBrowser = !!voice.browser
const rec = voice.rec
const hint = v.mode === 'dictation' ? t('dictationPill') : t('messagePill')
const caption = voice.caption || (inBrowser ? '' : null)
const activeSubMode = (voice._activeTarget && voice._activeTarget.dictationMode)
|| voice.selectedDictationMode
|| (voice.settings && voice.settings.dictationMode)
|| 'clean'
return h('div', { className: 'dvo-pill', role: 'region', 'aria-label': t('title') },
h('span', { className: 'dvo-mode-badge' }, getDictationModeLabel(activeSubMode, t)),
voice.cloudInChain && v.settings.privacyWarnings !== false
? h('span', {
style: {
fontSize: '10px', padding: '1px 5px', borderRadius: '4px', whiteSpace: 'nowrap',
border: '1px solid var(--dsw-alias-state-warn-primary)',
color: 'var(--dsw-alias-state-warn-primary)',
},
title: t('cloudAudioWarning'),
}, '☁️ ' + t('privacyCloud'))
: null,
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('cancel'),
'aria-label': t('cancel'),
onClick: cancelCurrent,
}, xIcon()),
inBrowser
? null
: h('canvas', {
className: 'dvo-wave' + (voice.audioQuality?.clipping ? ' dvo-wave-clipping' : (voice.audioQuality?.lowVolume ? ' dvo-wave-low' : '')),
ref: canvasRef, width: 720, height: 40,
}),
h('span', { className: 'dvo-status', 'aria-live': 'polite', 'aria-atomic': 'true' },
caption
? caption
: (voice.holding
? t('holdHint')
: (inBrowser
? t('listening')
: (rec && rec.hadSpeech ? (v.speaking ? t('speaking') : t('silence')) : hint))),
voice.audioQuality && voice.audioQuality.clipping
? h('span', { className: 'dvo-quality-badge dvo-quality-clipping', title: t('clippingHint') }, t('clipping'))
: (voice.audioQuality && voice.audioQuality.lowVolume
? h('span', { className: 'dvo-quality-badge dvo-quality-low', title: t('lowVolumeHint') }, t('lowVolume'))
: null),
voice.lastUndoNotice
? h('span', { className: 'dvo-undo-badge', 'aria-live': 'assertive' }, voice.lastUndoNotice)
: null,
v.interimTranscript && v.settings.liveInterimPreview !== false
? h('span', { className: 'dvo-ghost' }, v.interimTranscript)
: null),
v.mode === 'dictation' && insertHistory.length > 0
? h('button', {
type: 'button', className: 'dvo-pbtn', title: t('undo') + ' (Shift+Tab)',
'aria-label': t('undo'),
onClick: () => { undoWithNotice() },
}, undoIcon())
: null,
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('stop'),
'aria-label': t('stop'),
onClick: stopCurrent,
}, stopIcon()),
)
}
if (v.phase === 'processing') {
const activeSubMode = (voice._activeTarget && voice._activeTarget.dictationMode)
|| voice.selectedDictationMode
|| (voice.settings && voice.settings.dictationMode)
|| 'clean'
return h('div', { className: 'dvo-pill', role: 'region', 'aria-label': t('title') },
h('span', { className: 'dvo-status', 'aria-live': 'polite', 'aria-atomic': 'true' },
spinIcon(),
h('span', { className: 'dvo-mode-badge' }, getDictationModeLabel(activeSubMode, t)),
t('transcribing'),
),
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('cancel'),
'aria-label': t('cancel'),
onClick: cancelCurrent,
}, xIcon()),
)
}
if (v.phase === 'pending') {
if (voice.pending && voice.pending.rawText !== undefined) {
return renderEditablePreviewPill(voice, v, isPlaying, setIsPlaying, audioRef)
}
const left = Math.max(0, Math.ceil((voice.pending ? voice.pending.leftMs : 0) / 1000))
if (voice.pending && voice.pending.undoOnly) {
return h('div', { className: 'dvo-pill', role: 'region', 'aria-label': t('title') },
h('span', { className: 'dvo-status', 'aria-live': 'polite', 'aria-atomic': 'true' }, t('undo'), ': ', left, t('secondsShort')),
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('undo'),
'aria-label': t('undo'),
onClick: async () => {
const msg = await undoLastInsert()
voice.set({ phase: 'idle', error: msg === t('undone') ? '' : msg })
focusComposer()
},
}, xIcon()),
)
}
return h('div', { className: 'dvo-pill', role: 'region', 'aria-label': t('title') },
voice.lastNote && voice.lastNote.url
? h('div', { className: 'dvo-audio-wrap' },
h('button', {
type: 'button', className: 'dvo-audio-play',
title: isPlaying ? t('pause') : t('play'),
'aria-label': isPlaying ? t('pause') : t('play'),
onClick: () => {
const el = audioRef.current
if (!el) return
if (el.paused) { el.play().catch(() => 0); setIsPlaying(true) }
else { el.pause(); setIsPlaying(false) }
},
}, isPlaying ? pauseIcon() : playIcon()),
h('audio', {
ref: audioRef, src: voice.lastNote.url,
onEnded: () => setIsPlaying(false),
onPause: () => setIsPlaying(false),
onPlay: () => setIsPlaying(true),
}),
h('span', { className: 'dvo-audio-time' }, t('listenBack')),
)
: null,
v.settings.autoSendVisualRing !== false
? (() => {
const total = (voice.pending && voice.pending.totalMs) || Number(voice.settings.autoSendMs) || 4000
const leftMs = (voice.pending && voice.pending.leftMs) || 0
const frac = total > 0 ? Math.max(0, Math.min(1, leftMs / total)) : 0
const circ = 2 * Math.PI * 14
const off = circ * (1 - frac)
return h('svg', { className: 'dvo-silence-ring', viewBox: '0 0 34 34' },
h('circle', { cx: 17, cy: 17, r: 14, className: 'dvo-ring-bg' }),
h('circle', {
cx: 17, cy: 17, r: 14, className: 'dvo-ring-fg',
strokeDasharray: `${circ} ${circ}`,
strokeDashoffset: off,
}),
)
})()
: null,
h('span', { className: 'dvo-status', 'aria-live': 'polite', 'aria-atomic': 'true' }, t('sendingIn')),
h('span', { className: 'dvo-count' }, left + t('secondsShort')),
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('keepPending'),
'aria-label': t('keepPending'),
onClick: () => {
keepPending()
focusComposer()
},
}, xIcon()),
)
}
return h('div', { className: 'dvo-pill', role: 'region', 'aria-label': t('title') },
h('span', { className: 'dvo-status dvo-err', 'aria-live': 'polite', 'aria-atomic': 'true' }, warnIcon(), v.error),
h('button', {
type: 'button', className: 'dvo-pbtn', title: t('hide'),
'aria-label': t('hide'),
onClick: () => {
voice.set({ phase: 'idle', error: '' })
focusComposer()
},
}, xIcon()),
)
}
function registerComposer(ctx) {
ctx.effect(() => {
let dispose = () => {}
let alive = true
const reload = () => {
apiClient.getStatus()
.then((res) => res.json())
.then((data) => {
if (!alive) return
dispose()
dispose = () => {}
const key = (data && data.hotkey) || ''
const hotkeys = Array.isArray(data && data.hotkeys) ? data.hotkeys : []
voice.hotkey = key
if (key || hotkeys.length) dispose = installHotkeys(ctx, resolveHotkeys({ hotkeys, hotkey: key }))
Object.assign(voice.settings, {
beep: !!(data && data.beep),
localOnly: !!(data && data.localOnly),
webgpuModel: String((data && data.webgpuModel) || (voice.settings && voice.settings.webgpuModel) || 'onnx-community/whisper-tiny'),
micDeviceId: String((data && data.micDeviceId) || ''),
historyLimit: Number(data && data.historyLimit),
voiceCommands: !!(data && data.voiceCommands),
vadSilenceMs: Number(data && data.modes && data.modes.dictation && data.modes.dictation.vadSilenceMs) || 700,
autoSendMs: Number(data && data.modes && data.modes.message && data.modes.message.autoSendMs) || 4000,
dictationMode: String((data && data.dictationMode) || 'clean'),
dictationPrompts: (data && data.dictationPrompts) || {},
voiceMacros: Array.isArray(data && data.voiceMacros) ? data.voiceMacros : [],
sendDelayMs: Number(data && data.modes && data.modes.dictation && data.modes.dictation.sendDelayMs) || 0,
stream: !!(data && data.modes && data.modes.dictation && data.modes.dictation.stream),
streamChunkMs: Number(data && data.modes && data.modes.dictation && data.modes.dictation.streamChunkMs) || 1200,
vadAdapt: Number(data && data.modes && data.modes.dictation && data.modes.dictation.vadAdapt) || 0,
wakeWord: String((data && data.wakeWord) || ''),
bargeIn: !!(data && data.bargeIn),
polishSend: !!(data && data.modes && data.modes.message && data.modes.message.polishSend),
sessionCommands: !!(data && data.modes && data.modes.message && data.modes.message.sessionCommands),
noiseSuppression: data && data.noiseSuppression !== false,
noiseGateDb: Number(data && data.noiseGateDb !== undefined ? data.noiseGateDb : -45),
lowVolumeThreshold: Number(data && data.lowVolumeThreshold !== undefined ? data.lowVolumeThreshold : 0.08),
contextGlossary: data && data.contextGlossary !== false,
visualizerStyle: (data && data.visualizerStyle) || 'liquid-wave',
gatedTurnTaking: data && data.gatedTurnTaking !== false,
autoSendVisualRing: data && data.autoSendVisualRing !== false,
voiceActions: data && data.voiceActions !== false,
techJargonCorrection: data && data.techJargonCorrection !== false,
jargonDictionary: Array.isArray(data && data.jargonDictionary) ? data.jargonDictionary : [],
liveInterimPreview: data && data.liveInterimPreview !== false,
structuredPromptVoice: data && data.structuredPromptVoice !== false,
audioFeedback: data && data.audioFeedback !== false,
showDictationModeButton: data ? data.showDictationModeButton !== false : true,
showDictationButton: data ? data.showDictationButton !== false : true,
showMessageButton: data ? data.showMessageButton !== false : true,
editablePreview: data && data.modes && data.modes.message ? data.modes.message.editablePreview !== false : true,
vadEngine: (data && data.vadEngine) || 'silero',
streamingWs: data ? data.streamingWs !== false : true,
hotkeys: Array.isArray(data && data.hotkeys) ? data.hotkeys : [],
})
voice.notify()
})
.catch(() => 0)
}
const reloadConfig = () => {
apiClient.getConfig()
.then((res) => res.json())
.then((data) => {
if (!alive) return
if (data && data.ok && data.config) voice.applySettingsFromConfig(data.config)
})
.catch(() => 0)
}
reload()
reloadConfig()
const onSettingsSaved = () => { reload(); reloadConfig() }
window.addEventListener('dsh-voice:settings-saved', onSettingsSaved)
return () => {
alive = false
window.removeEventListener('dsh-voice:settings-saved', onSettingsSaved)
dispose()
clearGlobalHotkey()
}
}, 'dsh-voice: hold hotkey')
ctx.effect(() => {
const offRight = ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
{ name: 'conversation.input.right', id: '@goodandready/dsh-voice', order: 6, locale: NS, label: () => t('title') },
(props) => h(VoiceErrorBoundary, { section: 'composer' },
h(VoiceButtons, { input: props.input, inputActions: props.inputActions }),
h(FileTranscribePanel, { input: props.input, inputActions: props.inputActions })),
))
const offDock = ctx.slots.inject('conversation.input.dock', () => ctx.slots.register(
{ name: 'conversation.input.dock', id: 'dsh-voice-rec', order: 0, locale: NS, label: () => t('recordSlot') },
(props) => h(VoiceErrorBoundary, { section: 'visualizer' }, h(RecordPill, { input: props.input, inputActions: props.inputActions, session: props.session, ctx: ctx })),
))
return () => {
if (isFn(offRight)) offRight()
if (isFn(offDock)) offDock()
}
}, 'dsh-voice: composer slots')
}
function cloneSettingsObj(obj) {
if (!obj || typeof obj !== 'object') return obj
if (typeof structuredClone === 'function') {
try { return structuredClone(obj) } catch {   void 0 }
}
try { return JSON.parse(JSON.stringify(obj)) } catch (_) { return { ...obj } }
}
function validateSettingsDraft(draft) {
const errors = {}
if (!draft || typeof draft !== 'object') return { isValid: true, errors }
if (draft.historyLimit !== undefined && (Number.isNaN(Number(draft.historyLimit)) || Number(draft.historyLimit) < 0)) {
errors.historyLimit = 'historyLimit must be >= 0'
}
if (draft.noiseGateDb !== undefined && (Number.isNaN(Number(draft.noiseGateDb)) || Number(draft.noiseGateDb) > 0 || Number(draft.noiseGateDb) < -100)) {
errors.noiseGateDb = 'noiseGateDb must be between -100 and 0'
}
if (draft.dictation && draft.dictation.vadSilenceMs !== undefined && Number(draft.dictation.vadSilenceMs) < 0) {
errors['dictation.vadSilenceMs'] = 'vadSilenceMs must be >= 0'
}
return { isValid: Object.keys(errors).length === 0, errors }
}
function isSettingsDraftDirty(savedConfig, draftConfig) {
if (!savedConfig || !draftConfig) return false
try {
return JSON.stringify(savedConfig) !== JSON.stringify(draftConfig)
} catch (_) {
return true
}
}
function createSettingsDraftStore(initialSaved = null) {
let savedConfig = initialSaved ? cloneSettingsObj(initialSaved) : null
let draftConfig = initialSaved ? cloneSettingsObj(initialSaved) : null
const listeners = new Set()
const notify = () => { for (const fn of listeners) { try { fn() } catch {   void 0 } } }
return {
getState() {
const { isValid, errors } = validateSettingsDraft(draftConfig)
return {
savedConfig,
draftConfig,
isDirty: isSettingsDraftDirty(savedConfig, draftConfig),
isValid,
errors,
}
},
setSavedConfig(cfg) {
savedConfig = cfg ? cloneSettingsObj(cfg) : null
if (draftConfig === null && savedConfig !== null) {
draftConfig = cloneSettingsObj(savedConfig)
}
notify()
},
patchDraft(key, val) {
draftConfig = { ...(draftConfig || {}), [key]: val }
notify()
return draftConfig
},
patchNestedDraft(mode, key, val) {
const next = { ...(draftConfig || {}) }
next[mode] = { ...(next[mode] || {}), [key]: val }
draftConfig = next
notify()
return draftConfig
},
reset() {
draftConfig = savedConfig ? cloneSettingsObj(savedConfig) : null
notify()
return draftConfig
},
async commit(saveFn) {
const st = this.getState()
if (!st.isValid) {
throw new Error(Object.values(st.errors)[0] || 'Invalid settings draft')
}
const prevSaved = savedConfig ? cloneSettingsObj(savedConfig) : null
const nextSaved = await saveFn(cloneSettingsObj(draftConfig))
savedConfig = cloneSettingsObj(nextSaved || draftConfig)
draftConfig = cloneSettingsObj(savedConfig)
notify()
return { savedConfig, prevSaved }
},
subscribe(fn) {
listeners.add(fn)
return () => listeners.delete(fn)
},
}
}
const BUILTIN = [
'browser', 'browser-webgpu', 'deepgram', 'groq', 'hf', 'local-whisper', 'sensevoice',
'openai', 'siliconflow', 'deepinfra', 'fireworks', 'mistral', 'openrouter',
]
const TEMPLATES = ['openai-transcriptions', 'openai-chat-audio']
const MODEL_HINT_KEYS = {
browser: 'browserHint',
'browser-webgpu': 'browserWebGpuHint',
openai: 'openaiHint',
siliconflow: 'siliconflowHint',
deepinfra: 'deepinfraHint',
fireworks: 'fireworksHint',
mistral: 'mistralHint',
openrouter: 'openrouterHint',
'local-whisper': 'localHint',
sensevoice: 'sensevoiceHint',
}
const MODEL_HINT_STATIC = {
'browser-webgpu': 'onnx-community/whisper-tiny',
deepgram: 'nova-2',
groq: 'whisper-large-v3-turbo',
hf: 'openai/whisper-large-v3',
}
function modelHint(provider) {
const key = MODEL_HINT_KEYS[provider]
if (key) return t(key)
return MODEL_HINT_STATIC[provider] || ''
}
const SUPPORTED_LANGS = [
{ code: '', labelKey: 'langAuto', defaultLabel: 'auto' },
{ code: 'ru', labelKey: 'langRu', defaultLabel: 'ru' },
{ code: 'en', labelKey: 'langEn', defaultLabel: 'en' },
{ code: 'zh', labelKey: 'langZh', defaultLabel: 'zh' },
{ code: 'uk', labelKey: 'langUk', defaultLabel: 'uk' },
{ code: 'de', labelKey: 'langDe', defaultLabel: 'de' },
]
const SET_CSS =
'.dvo-settings-root.cb-page,.dvo-settings-root .cb-page{display:flex;flex-direction:column;gap:18px;padding:4px 0 24px;max-width:960px}.dvo-settings-root .cb-section-card{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:12px;padding:16px 18px;display:flex;flex-direction:column;gap:12px}.dvo-settings-root .cb-section-title{font-size:15px;font-weight:600;color:var(--dsw-alias-label-primary);display:flex;align-items:center;justify-content:space-between}.dvo-settings-root .cb-section-desc{font-size:13px;color:var(--dsw-alias-label-secondary);margin-top:-4px;line-height:1.4}.dvo-settings-root .cb-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.dvo-settings-root .cb-grid-2{display:grid;grid-template-columns:repeat(auto-fit, minmax(260px, 1fr));gap:12px}.dvo-settings-root .cb-badge{font-size:11px;padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);display:inline-flex;align-items:center;gap:4px;font-weight:500}.dvo-settings-root .cb-badge-ok{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent)}.dvo-settings-root .cb-badge-warn{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent)}.dvo-settings-root .dvo-settings-root .cb-badge-err{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent)}.dvo-settings-root .cb-input{height:34px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:8px;padding:0 10px;font-size:13px;box-sizing:border-box}.dvo-settings-root .cb-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}.dvo-settings-root .cb-btn{appearance:none;font:inherit;cursor:pointer;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:6px 12px;font-size:13px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:all .15s ease}.dvo-settings-root .cb-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-layer-2));border-color:var(--dsw-alias-label-dimmed, var(--dsw-alias-border-l2))}.dvo-settings-root .cb-btn-primary{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-layer-3);border-color:transparent}.dvo-settings-root .cb-btn-primary:hover:not(:disabled){background:var(--dsw-alias-label-primary) !important;color:var(--dsw-alias-bg-layer-3) !important;opacity:0.88}.dvo-settings-root .cb-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent)}.dvo-settings-root .cb-btn-mini{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);border-radius:6px;width:28px;height:28px;cursor:pointer;flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;font-size:13px}.dvo-settings-root .cb-btn-mini:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}.dvo-settings-root .cb-field{display:flex;flex-direction:column;gap:6px;padding:6px 0;font-size:13px;color:var(--dsw-alias-label-primary)}.dvo-settings-root .cb-field select,.dvo-settings-root .cb-field input[type="text"],.dvo-settings-root .cb-field input[type="number"],.dvo-settings-root .cb-field textarea{height:34px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:8px;padding:0 10px;font-size:13px;box-sizing:border-box}.dvo-settings-root .cb-field textarea{height:auto;padding:8px 10px;font-family:inherit}.dvo-settings-root .cb-check-label{display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;color:var(--dsw-alias-label-primary);user-select:none}.dvo-settings-root .cb-check-label input[type="checkbox"]{width:16px;height:16px;cursor:pointer}.dvo-settings-root .cb-alert-err{padding:10px 14px;border-radius:8px;background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);color:var(--dsw-alias-state-error-primary);font-size:13px}.dvs-block{display:flex;flex-direction:column;gap:10px}.dvs-h{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}.dvs-sub{font-size:12px;color:var(--dsw-alias-label-secondary)}.dvs-row{display:flex;gap:8px;align-items:center}.dvs-row select,.dvs-row input{background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 10px;font-size:13px}.dvs-row .dvs-model{flex:1}.dvs-card{display:flex;flex-direction:column;gap:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:12px}.dvs-card input,.dvs-card select{background:var(--dsw-alias-bg-layer-3);border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary);border-radius:6px;padding:6px 8px;font-size:13px}.dvs-wait{font-size:13px;color:var(--dsw-alias-label-secondary);line-height:1.5;max-width:520px}.dvs-ok{font-size:12px;color:var(--dsw-alias-state-success-primary)}.dvs-bad{font-size:12px;color:var(--dsw-alias-state-error-primary)}.dvo-pcard{list-style:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:12px}.dvo-phead{appearance:none;width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;background:0 0;border:0;border-radius:12px;display:flex;align-items:center;gap:12px;padding:14px 16px}.dvo-pheadtext{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}.dvo-ptitle{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:1.4}.dvo-pdesc{color:var(--dsw-alias-label-secondary);font-size:13px}.dvo-pchev{flex:none;display:flex;color:var(--dsw-alias-label-secondary);transition:transform .15s ease}.dvo-pcardOpen .dvo-pchev{transform:rotate(180deg)}.dvo-pbody{border-top:1px solid var(--dsw-alias-border-l2);margin:0 16px;padding-bottom:12px}'
const setCssId = 'dsh-voice/settings.module.css'
function installSettingsCss() {
if (typeof document === 'undefined') return () => {}
let tag = document.querySelector('style[data-dsh-plugin="dsh-voice"][data-plugin-css="' + setCssId + '"]')
if (!tag) {
tag = document.createElement('style')
tag.textContent = SET_CSS
tag.setAttribute('data-dsh-plugin', 'dsh-voice')
tag.dataset.pluginCss = setCssId
document.head.appendChild(tag)
}
return () => {
if (tag && tag.parentNode) tag.parentNode.removeChild(tag)
}
}
function ChainEditor(props) {
const t = (props && props.t) || moduleT
const rows = Array.isArray(props.value) ? props.value : []
const change = (i, patch) => {
const next = rows.map((r, k) => (k === i ? { ...r, ...patch } : r))
props.onChange(next)
}
const move = (i, delta) => {
const j = i + delta
if (j < 0 || j >= rows.length) return
const next = rows.slice()
const tmp = next[i]; next[i] = next[j]; next[j] = tmp
props.onChange(next)
}
const remove = (i) => props.onChange(rows.filter((_, k) => k !== i))
const add = () => props.onChange(rows.concat([{ provider: 'local-whisper', model: '' }]))
const options = Array.isArray(props.options) && props.options.length ? props.options : BUILTIN
const kinds = props.providerKinds || {}
const kindOf = (provider) => kinds[provider]
|| ((provider === 'local-whisper' || provider === 'sensevoice') ? 'local'
: ((provider === 'browser' || provider === 'browser-webgpu') ? 'browser' : 'cloud'))
const kindLabel = { local: 'privacyLocal', cloud: 'privacyCloud', browser: 'privacyBrowser', custom: 'privacyCustom' }
const badgeStyle = (kind) => ({
fontSize: '10px', padding: '1px 5px', borderRadius: '4px', whiteSpace: 'nowrap',
border: '1px solid var(--dsw-alias-border-l2)',
color: (kind === 'cloud' || kind === 'custom') ? 'var(--dsw-alias-state-warn-primary)' : 'var(--dsw-alias-label-secondary)',
})
const hasCloud = rows.some((row) => ['cloud', 'custom'].includes(kindOf(row.provider)))
return h('div', { className: 'dvs-block' },
rows.map((row, i) => h('div', { className: 'dvs-row', key: i },
h('select', {
value: row.provider, disabled: !props.writable,
onChange: (e) => change(i, { provider: e.target.value }),
}, (options.indexOf(row.provider) < 0 ? options.concat([row.provider]) : options)
.map((p) => h('option', { key: p, value: p }, p))),
h('span', { style: badgeStyle(kindOf(row.provider)), title: t(kindLabel[kindOf(row.provider)]) },
t(kindLabel[kindOf(row.provider)])),
h('input', {
className: 'dvs-model', value: row.model || '', disabled: !props.writable,
placeholder: modelHint(row.provider), onChange: (e) => change(i, { model: e.target.value }),
}),
h('button', { type: 'button', className: 'cb-btn-mini', title: t('up'), disabled: !props.writable, onClick: () => move(i, -1) }, '↑'),
h('button', { type: 'button', className: 'cb-btn-mini', title: t('down'), disabled: !props.writable, onClick: () => move(i, 1) }, '↓'),
h('button', { type: 'button', className: 'cb-btn-mini', title: t('remove'), disabled: !props.writable, onClick: () => remove(i) }, '×'),
)),
hasCloud && props.privacyWarnings !== false
? h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-state-warn-primary)', marginTop: '4px' } },
'☁️ ' + t('cloudAudioWarning'))
: null,
h('div', { className: 'dvs-row' },
h('button', { type: 'button', className: 'cb-btn-mini', title: t('addProvider'), disabled: !props.writable, onClick: add }, '+'),
h('span', { className: 'dvs-sub' }, t('chainHint')),
),
)
}
function CustomEditor(props) {
const t = (props && props.t) || moduleT
const rows = Array.isArray(props.value) ? props.value : []
const change = (i, patch) => props.onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)))
const remove = (i) => props.onChange(rows.filter((_, k) => k !== i))
const add = () => props.onChange(rows.concat([
{ key: '', template: 'openai-transcriptions', baseURL: '', model: '', keyEnv: '', prompt: '' },
]))
const field = (i, row, name, placeholder, wide) => h('input', {
className: wide ? 'dvs-model' : '', value: row[name] || '', placeholder: placeholder,
disabled: !props.writable, onChange: (e) => change(i, { [name]: e.target.value }),
})
return h('div', { className: 'dvs-block' },
rows.map((row, i) => h('div', { className: 'dvs-card', key: i },
h('div', { className: 'dvs-row' },
field(i, row, 'key', t('customName')),
h('select', {
value: row.template || 'openai-transcriptions', disabled: !props.writable,
onChange: (e) => change(i, { template: e.target.value }),
}, TEMPLATES.map((tmpl) => h('option', { key: tmpl, value: tmpl }, tmpl))),
h('button', {
type: 'button', className: 'cb-btn-mini', title: t('remove'),
disabled: !props.writable, onClick: () => remove(i),
}, '\u00d7'),
),
h('div', { className: 'dvs-row' },
field(i, row, 'baseURL', 'https://openrouter.ai/api/v1', true),
),
h('div', { className: 'dvs-row' },
field(i, row, 'model', t('customModel'), true),
field(i, row, 'keyEnv', t('customKeyName')),
),
row.template === 'openai-chat-audio'
? h('div', { className: 'dvs-row' },
field(i, row, 'prompt', t('customModelHint'), true))
: null,
)),
rows.length && props.privacyWarnings !== false
? h('div', { style: { fontSize: '11px', color: 'var(--dsw-alias-state-warn-primary)', marginTop: '4px' } },
'☁️ ' + t('customAudioWarning'))
: null,
h('div', { className: 'dvs-row' },
h('button', {
type: 'button', className: 'cb-btn-mini', title: t('addCustom'),
disabled: !props.writable, onClick: add,
}, '+'),
h('span', { className: 'dvs-sub' },
t('openrouterWarning')),
),
)
}
function ProviderDashboard(props) {
const t = props.t || moduleT
const statsData = props.statsData || {}
const recentDiagnostics = props.recentDiagnostics || []
const costSummary = props.costSummary || null
const failoverTimeline = props.failoverTimeline || []
const redactionStats = props.redactionStats || null
const [exporting, setExporting] = React.useState(false)
const [exportMsg, setExportMsg] = React.useState('')
const exportReport = async () => {
setExporting(true)
setExportMsg('')
try {
const res = await apiClient.exportDiagnostics()
const data = await res.json()
if (!res.ok || !data || !data.ok) {
throw new Error((data && data.error && data.error.message) || `HTTP ${res.status}`)
}
const blob = new Blob([JSON.stringify(data.report || {}, null, 2)], { type: 'application/json' })
const url = URL.createObjectURL(blob)
const a = document.createElement('a')
a.href = url
a.download = `dsh-voice-diagnostics-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
document.body.appendChild(a)
a.click()
document.body.removeChild(a)
URL.revokeObjectURL(url)
setExportMsg('✓ ' + t('diagnosticsExportSuccess'))
} catch (err) {
setExportMsg(String(err && err.message ? err.message : err))
} finally {
setExporting(false)
}
}
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '📊 ' + t('providerDashboard')),
h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
h('button', {
type: 'button',
className: 'cb-btn',
style: { fontSize: '12px', padding: '4px 10px' },
disabled: exporting,
onClick: exportReport,
}, exporting ? t('exportingDiagnostics') : ('📥 ' + t('exportDiagnosticsBtn'))),
h('button', {
type: 'button', className: 'cb-btn', style: { fontSize: '12px', padding: '4px 8px' },
onClick: props.onRefresh,
}, '🔄 ' + t('refreshStats')),
),
),
exportMsg ? h('div', {
className: exportMsg.startsWith('✓') ? 'dvs-ok' : 'cb-alert-err',
style: { fontSize: '12px' },
}, exportMsg) : null,
costSummary && (costSummary.totalUsd > 0 || costSummary.recentUsd > 0)
? h('div', { className: 'dvs-sub', style: { marginBottom: '6px' } },
'💸 ' + t('costTotal') + ': $' + Number(costSummary.totalUsd || 0).toFixed(4)
+ ' · ' + t('costRecent') + ': $' + Number(costSummary.recentUsd || 0).toFixed(4))
: null,
h('div', { className: 'dvo-dash' },
h('div', { className: 'dvo-dash-grid' },
Object.keys(statsData).length === 0
? h('div', { className: 'dvs-sub' }, t('idle'))
: Object.entries(statsData).map(([key, item]) => {
const avg = item.avgTookMs || 0
const hasErrors = item.failures > 0
let badgeClass = 'dvo-badge-idle'
let badgeText = t('idle')
if (item.attempts > 0) {
if (hasErrors && item.successes === 0) {
badgeClass = 'dvo-badge-err'
badgeText = t('error')
} else if (avg > 0 && avg < 400) {
badgeClass = 'dvo-badge-fast'
badgeText = avg + ' ' + t('msShort') + ' · ' + t('fast')
} else if (avg >= 400 && avg <= 1500) {
badgeClass = 'dvo-badge-norm'
badgeText = avg + ' ' + t('msShort') + ' · ' + t('normal')
} else {
badgeClass = 'dvo-badge-slow'
badgeText = avg + ' ' + t('msShort') + ' · ' + t('slow')
}
}
const rate = item.attempts > 0 ? Math.round((item.successes / item.attempts) * 100) : 100
return h('div', { key, className: 'dvo-dash-item', title: item.lastError ? `${t('errorPrefix')}: ${item.lastError}` : '' },
h('div', { className: 'dvo-dash-name' }, key),
h('div', { className: 'dvo-dash-row' },
h('span', { className: 'dvo-badge ' + badgeClass }, badgeText),
h('span', null, rate + '%'),
),
h('div', { className: 'dvo-dash-row' },
h('span', null, `${item.successes}/${item.attempts}`),
h('span', null, t('successRate')),
),
item.totalCostUsd > 0
? h('div', { className: 'dvo-dash-row' },
h('span', null, '💸 $' + Number(item.totalCostUsd).toFixed(4)),
h('span', null, item.lastModel || ''),
)
: null,
)
}),
),
),
h('div', { style: { marginTop: '12px', borderTop: '1px solid var(--dsw-alias-border-l2)', paddingTop: '10px' } },
h('div', { className: 'dvs-h', style: { marginBottom: '8px' } }, '🔀 ' + t('failoverTitle')),
failoverTimeline.length === 0
? h('div', { className: 'dvs-sub' }, t('failoverEmpty'))
: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' } },
failoverTimeline.slice(-5).reverse().map((item, index) => h('div', {
key: index,
className: 'dvs-sub',
style: { fontSize: '11px' },
}, `${new Date(item.at).toLocaleTimeString()} · ${item.provider} → ${item.nextProvider || '—'} · ${item.reason}`))),
redactionStats && redactionStats.total > 0
? h('div', { className: 'dvs-sub', style: { fontSize: '11px', marginBottom: '8px' } },
'🛡️ ' + t('redactionTitle') + ': ' + redactionStats.total
+ ' (' + t('privacyCloud') + ': ' + (redactionStats.events || 0) + ')')
: null,
h('div', { className: 'dvs-h', style: { marginBottom: '8px' } }, t('recentRecognitionsTitle')),
recentDiagnostics.length === 0
? h('div', { className: 'dvs-sub' }, t('noRecognitionsYet'))
: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
recentDiagnostics.slice(-5).reverse().map((d) => h('div', {
key: d.id,
className: 'dvs-card',
style: { padding: '8px 12px', fontSize: '12px' },
},
h('div', { className: 'cb-row', style: { justifyContent: 'space-between', alignItems: 'center' } },
h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
h('span', { className: 'cb-badge ' + (d.success ? 'cb-badge-ok' : 'cb-badge-err') },
d.success ? '✓ ' + (d.provider || t('sttFallback')) : '✗ ' + (d.error ? d.error.slice(0, 30) : t('failLabel'))
),
h('span', { className: 'dvs-sub' }, `[${d.mode}/${d.subMode}]`),
d.audioBytes ? h('span', { className: 'dvs-sub' }, t('diagBytes').replace('{bytes}', d.audioBytes)) : null,
),
h('span', { style: { fontWeight: '600' } },
t('diagTotal').replace('{ms}', d.totalTookMs)
),
),
h('div', { className: 'cb-row', style: { gap: '12px', marginTop: '4px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
h('span', null, t('diagVad').replace('{ms}', (d.breakdown && d.breakdown.vadMs) || 0)),
h('span', null, t('diagStt').replace('{ms}', (d.breakdown && d.breakdown.sttMs) || 0)),
d.breakdown && d.breakdown.polishMs ? h('span', null, t('diagPolish').replace('{ms}', d.breakdown.polishMs)) : null,
typeof d.wordCount === 'number' ? h('span', null, t('diagWords').replace('{count}', d.wordCount)) : null,
),
))
),
h('div', { className: 'dvs-sub', style: { marginTop: '8px', fontStyle: 'italic' } },
t('diagExportNotice')
),
),
)
}
function DictationModesSection(props) {
const { t, draft, setTop, writable } = props
const prompts = (draft && draft.dictationPrompts) || {}
const currentMode = (draft && draft.dictationMode) || 'clean'
const setPrompt = (key, val) => {
const updated = { ...prompts, [key]: val }
setTop('dictationPrompts', updated)
}
const resetPrompts = () => {
setTop('dictationPrompts', { clean: '', task: '', note: '', bug: '' })
}
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '🎙️ ' + t('dictationModeTitle')),
),
h('div', { className: 'cb-field-desc' }, t('dictationModeDesc')),
h('div', { className: 'cb-grid-2', style: { marginTop: '8px' } },
['clean', 'task', 'bug', 'note', 'verbatim'].map((m) =>
h('label', { key: m, className: 'cb-check-label' },
h('input', {
type: 'radio',
name: 'dictationMode',
value: m,
checked: currentMode === m,
disabled: !writable,
onChange: () => setTop('dictationMode', m),
}),
getDictationModeLabel(m, t),
),
),
),
h('div', { style: { marginTop: '12px', borderTop: '1px solid var(--dsw-alias-border-l1)', paddingTop: '10px' } },
h('div', { className: 'cb-section-title', style: { fontSize: '13px' } },
h('span', null, t('dictationPromptsTitle')),
h('button', {
type: 'button',
className: 'cb-btn cb-btn-secondary',
style: { fontSize: '11px', padding: '2px 8px' },
disabled: !writable,
onClick: resetPrompts,
}, t('resetPrompts')),
),
h('div', { className: 'cb-field-desc' }, t('dictationPromptsDesc')),
h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' } },
h('div', null,
h('label', { className: 'cb-label' }, t('promptClean')),
h('textarea', {
className: 'cb-input',
style: { minHeight: '48px', resize: 'vertical' },
value: prompts.clean || '',
placeholder: t('promptCleanPlaceholder'),
disabled: !writable,
onChange: (e) => setPrompt('clean', e.target.value),
}),
),
h('div', null,
h('label', { className: 'cb-label' }, t('promptTask')),
h('textarea', {
className: 'cb-input',
style: { minHeight: '48px', resize: 'vertical' },
value: prompts.task || '',
placeholder: t('promptTaskPlaceholder'),
disabled: !writable,
onChange: (e) => setPrompt('task', e.target.value),
}),
),
h('div', null,
h('label', { className: 'cb-label' }, t('promptBug')),
h('textarea', {
className: 'cb-input',
style: { minHeight: '48px', resize: 'vertical' },
value: prompts.bug || '',
placeholder: t('promptBugPlaceholder'),
disabled: !writable,
onChange: (e) => setPrompt('bug', e.target.value),
}),
),
h('div', null,
h('label', { className: 'cb-label' }, t('promptNote')),
h('textarea', {
className: 'cb-input',
style: { minHeight: '48px', resize: 'vertical' },
value: prompts.note || '',
placeholder: t('promptNotePlaceholder'),
disabled: !writable,
onChange: (e) => setPrompt('note', e.target.value),
}),
),
),
),
)
}
function HardwareOptionsCard(props) {
const {
t = moduleT, draft, setTop, writable, catching, setCatching,
devices = [], testingMic, toggleTestMic, testLevel = 0,
gateDbVal, gateThresholdPercent, calibrating, calibrateMsg, calibrateNoise, onClearKey
} = props
const [benchmarking, setBenchmarking] = React.useState(false)
const [benchmarkResult, setBenchmarkResult] = React.useState(null)
const [benchmarkErr, setBenchmarkErr] = React.useState('')
const runBenchmark = () => {
setBenchmarking(true)
setBenchmarkErr('')
apiClient.runBenchmark()
.then((r) => r.json())
.then((d) => {
setBenchmarking(false)
if (d && d.ok) setBenchmarkResult(d)
else setBenchmarkErr((d && d.error && d.error.message) || t('benchmarkFailed'))
})
.catch((e) => {
setBenchmarking(false)
setBenchmarkErr((e && e.message) || t('networkError'))
})
}
const ratingLabel = (rating) => {
const key = { 'Ultra-fast': 'benchRatingUltraFast', 'Fast': 'fast', 'Real-time': 'benchRatingRealtime', 'Slow': 'slow' }[rating]
return key ? t(key) : String(rating || '')
}
const HOST_BENCH_MESSAGES = {
'Local ASR server is not running. Hardware detected.': 'benchmarkNoAsrServer',
}
const benchmarkMessage = (result) => {
const raw = String(result && result.message || '')
const key = HOST_BENCH_MESSAGES[raw]
return (key && t(key)) || raw || t('benchmarkOffline')
}
const textField = (key, label, hint) => h('div', { className: 'cb-field' },
h('label', null, label),
h('input', {
type: 'text', value: draft && draft[key] !== undefined ? draft[key] : '', disabled: !writable,
onChange: (e) => setTop(key, e.target.value),
}),
h('span', { className: 'dvs-sub' }, hint),
)
const flag = (key, labelKey, defaultOn) => h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: defaultOn ? (draft ? draft[key] !== false : true) : !!(draft && draft[key]), disabled: !writable,
onChange: (e) => setTop(key, e.target.checked),
}),
t(labelKey),
)
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '⚙️ ' + t('hardwareTitle')),
),
h('div', { className: 'cb-section-desc' }, t('hardwareDesc')),
h('div', { className: 'cb-field' },
h('label', null, t('hotkey')),
h('div', { className: 'cb-row' },
h('button', {
type: 'button', className: 'cb-btn cb-btn-primary', disabled: !writable,
onClick: () => setCatching(true),
}, catching ? t('pressKey') : keyLabel(draft && draft.hotkey)),
h('button', {
type: 'button', className: 'cb-btn cb-btn-mini', title: t('clearKey'),
disabled: !writable, onClick: onClearKey,
}, '×'),
),
h('span', { className: 'dvs-sub' }, t('hotkeyHint1') + t('hotkeyHint2')),
),
h('div', { className: 'cb-field' },
h('label', null, t('mic')),
h('div', { className: 'cb-row' },
h('select', {
value: String((draft && draft.micDeviceId) ?? ''), disabled: !writable || testingMic,
onChange: (e) => setTop('micDeviceId', e.target.value),
style: { flex: 1 },
},
h('option', { value: '' }, t('micDefault')),
devices.map((d) => h('option', { key: d.deviceId, value: d.deviceId },
d.label || d.deviceId.slice(0, 12))),
),
h('button', {
type: 'button',
className: 'cb-btn ' + (testingMic ? 'cb-btn-primary' : 'cb-btn-secondary'),
onClick: toggleTestMic,
style: { flex: 'none' },
}, testingMic ? t('stopTest') : t('testMic')),
h('button', {
type: 'button',
className: 'cb-btn cb-btn-secondary',
onClick: () => (isFn(calibrateNoise) ? calibrateNoise(setTop, t) : null),
disabled: calibrating || !writable,
style: { flex: 'none' },
title: t('calibrateNoiseHint') || '',
}, calibrating ? t('calibrating') : t('calibrateNoise')),
),
calibrateMsg ? h('div', {
style: { fontSize: '11px', color: 'var(--dsw-alias-state-success-primary)', marginTop: '4px' },
}, calibrateMsg) : null,
testingMic ? h('div', { className: 'dvo-mic-test' },
h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } }, t('micLevel') + ':'),
h('div', { className: 'dvo-meter-bar' },
h('div', { className: 'dvo-meter-fill', style: { width: `${testLevel}%` } }),
gateThresholdPercent > 0 ? h('div', { className: 'dvo-meter-gate', style: { left: `${gateThresholdPercent}%` }, title: `${gateDbVal} dB` }) : null,
),
h('span', { style: { fontSize: '11px', fontVariantNumeric: 'tabular-nums', width: '32px', textAlign: 'right' } }, `${testLevel}%`),
) : null,
h('div', { className: 'cb-row', style: { marginTop: '6px' } },
h('span', { style: { fontSize: '12px', color: 'var(--dsw-alias-label-secondary)', minWidth: '120px' } }, t('noiseGate') + ':'),
h('select', {
value: String(gateDbVal), disabled: !writable,
onChange: (e) => setTop('noiseGateDb', Number(e.target.value)),
style: { flex: 1 },
},
h('option', { value: '-999' }, t('noiseGateOff')),
h('option', { value: '-50' }, t('noiseGateLow')),
h('option', { value: '-45' }, t('noiseGateStandard')),
h('option', { value: '-35' }, t('noiseGateMedium')),
h('option', { value: '-25' }, t('noiseGateHigh')),
!['-999', '-50', '-45', '-35', '-25'].includes(String(gateDbVal)) ? h('option', { value: String(gateDbVal) }, `${gateDbVal} dB (${t('calibratedValue') || 'Calibrated'})`) : null,
),
),
h('span', { className: 'dvs-sub' }, t('noiseGateHint')),
),
h('div', { className: 'cb-field' },
h('label', null, t('vadEngine')),
h('select', {
value: (draft && draft.vadEngine) || 'silero', disabled: !writable,
onChange: (e) => setTop('vadEngine', e.target.value),
},
h('option', { value: 'silero' }, t('vadSileroOnnx')),
h('option', { value: 'heuristic' }, t('vadHeuristic')),
h('option', { value: 'amplitude' }, t('vadAmplitude')),
),
h('span', { className: 'dvs-sub' }, t('vadEngineHint')),
),
h('div', { className: 'cb-field' },
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: draft && draft.streamingWs !== false, disabled: !writable,
onChange: (e) => setTop('streamingWs', e.target.checked),
}),
' ' + t('streamingWs'),
),
h('span', { className: 'dvs-sub' }, t('streamingWsHint')),
),
h('div', { className: 'cb-grid-2' },
textField('whisperUrl', t('whisperEndpoint'), t('whisperEndpointHint')),
textField('whisperBin', t('whisperBin'), t('whisperBinHint')),
textField('whisperModel', t('whisperModel'), t('whisperModelHint')),
textField('deepgramBaseUrl', t('deepgramEndpoint'), t('deepgramEndpointHint')),
textField('sensevoiceUrl', t('sensevoiceEndpoint'), t('sensevoiceEndpointHint')),
textField('sensevoiceBin', t('sensevoiceBin'), t('sensevoiceBinHint')),
textField('sensevoiceModel', t('sensevoiceModel'), t('sensevoiceModelHint')),
textField('polishBaseUrl', t('polishBaseUrl'), t('polishBaseUrlHint')),
textField('polishModel', t('polishModel'), ''),
textField('polishKeyEnv', t('polishKeyEnv'), ''),
textField('vadModelUrl', t('vadModelUrl'), t('vadModelUrlHint')),
textField('dailyBudgetUsd', t('dailyBudget'), t('dailyBudgetHint')),
),
h('div', { className: 'cb-row' },
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.autoStart), disabled: !writable,
onChange: (e) => setTop('autoStart', e.target.checked),
}),
t('whisperAutostart'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.sensevoiceAutostart), disabled: !writable,
onChange: (e) => setTop('sensevoiceAutostart', e.target.checked),
}),
t('sensevoiceAutostart'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.localOnly), disabled: !writable,
onChange: (e) => setTop('localOnly', e.target.checked),
}),
t('localOnly'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.beep), disabled: !writable,
onChange: (e) => setTop('beep', e.target.checked),
}),
t('beep'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: draft ? draft.noiseSuppression !== false : true, disabled: !writable,
onChange: (e) => setTop('noiseSuppression', e.target.checked),
}),
t('noiseSuppression'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: draft ? draft.contextGlossary !== false : true, disabled: !writable,
onChange: (e) => setTop('contextGlossary', e.target.checked),
}),
t('contextGlossary'),
),
h('label', { className: 'cb-check-label', title: t('bilingualDeveloperPromptHint') || '' },
h('input', {
type: 'checkbox', checked: draft ? draft.bilingualDeveloperPrompt !== false : true, disabled: !writable,
onChange: (e) => setTop('bilingualDeveloperPrompt', e.target.checked),
}),
t('bilingualDeveloperPrompt'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.voiceCommands), disabled: !writable,
onChange: (e) => setTop('voiceCommands', e.target.checked),
}),
t('voiceCommandsLabel'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.normalizeTranscript), disabled: !writable,
onChange: (e) => setTop('normalizeTranscript', e.target.checked),
}),
t('normalizeTranscript'),
),
h('label', { className: 'cb-check-label', title: t('privacyWarningsHint') },
h('input', {
type: 'checkbox', checked: draft ? draft.privacyWarnings !== false : true, disabled: !writable,
onChange: (e) => setTop('privacyWarnings', e.target.checked),
}),
t('privacyWarnings'),
),
h('label', { className: 'cb-check-label', title: t('redactPIIHint') },
h('input', {
type: 'checkbox', checked: draft ? draft.redactPII !== false : true, disabled: !writable,
onChange: (e) => setTop('redactPII', e.target.checked),
}),
t('redactPII'),
),
h('label', { className: 'cb-check-label', title: t('costTrackingHint') },
h('input', {
type: 'checkbox', checked: draft ? draft.costTracking !== false : true, disabled: !writable,
onChange: (e) => setTop('costTracking', e.target.checked),
}),
t('costTracking'),
),
flag('cloudInterim', 'cloudInterim', false),
flag('circuitBreaker', 'circuitBreaker', true),
flag('audioPreprocess', 'audioPreprocess', true),
flag('audioCompressor', 'audioCompressor', true),
flag('audioNormalize', 'audioNormalize', true),
flag('workspaceGlossary', 'workspaceGlossary', true),
flag('voiceDrafts', 'voiceDrafts', true),
flag('voiceEditing', 'voiceEditing', true),
),
h('div', { className: 'cb-field' },
h('label', null, t('visualizerStyle')),
h('select', {
value: String((draft && draft.visualizerStyle) || 'liquid-wave'), disabled: !writable,
onChange: (e) => setTop('visualizerStyle', e.target.value),
},
h('option', { value: 'liquid-wave' }, t('visLiquidWave')),
h('option', { value: 'dynamic-orb' }, t('visDynamicOrb')),
h('option', { value: 'bars' }, t('visBars')),
h('option', { value: 'off' }, t('visOff')),
),
),
h('div', { className: 'cb-field' },
h('label', null, t('npuProvider')),
h('div', { className: 'cb-row' },
h('select', {
value: String((draft && draft.sensevoiceProvider) || 'cpu'),
disabled: !writable,
onChange: (e) => setTop('sensevoiceProvider', e.target.value),
style: { flex: 1 },
},
h('option', { value: 'cpu' }, t('npuCpu')),
h('option', { value: 'rknn' }, 'Rockchip RK3588 NPU (RKNN)'),
h('option', { value: 'coreml' }, 'Apple Silicon CoreML'),
h('option', { value: 'openvino' }, 'Intel OpenVINO'),
h('option', { value: 'cuda' }, 'NVIDIA CUDA'),
),
h('input', {
type: 'number',
min: 1,
max: 32,
value: Number((draft && draft.sensevoiceThreads) || 4),
disabled: !writable,
title: t('npuThreads'),
style: { width: '80px' },
onChange: (e) => setTop('sensevoiceThreads', Math.max(1, Math.min(32, Number(e.target.value) || 4))),
}),
),
h('span', { className: 'dvs-sub' }, t('npuProviderHint')),
),
h('div', { className: 'cb-field' },
h('div', { className: 'cb-row', style: { alignItems: 'center', justifyContent: 'space-between' } },
h('label', { style: { marginBottom: 0 } }, t('benchmarkTitle')),
h('button', {
type: 'button', className: 'cb-btn cb-btn-secondary', style: { fontSize: '12px', padding: '4px 10px' },
disabled: benchmarking || !writable, onClick: runBenchmark,
}, benchmarking ? ('⏳ ' + t('benchmarking')) : ('⚡ ' + t('runBenchmarkBtn'))),
),
benchmarkResult
? h('div', {
style: { marginTop: '8px', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', backgroundColor: 'var(--dsw-alias-bg-layer-2)' }
}, benchmarkResult.running
? `⚡ RTF: ${benchmarkResult.rtf}x · ${benchmarkResult.latencyMs} ${t('msShort')} (${ratingLabel(benchmarkResult.rating)}) · ${String(benchmarkResult.provider || 'cpu').toUpperCase()} · ${t('benchmarkCores')}: ${benchmarkResult.cpuCores}`
: `ℹ ${benchmarkMessage(benchmarkResult)} (${benchmarkResult.cpuCores} ${t('benchmarkCoresUnit')}, ${benchmarkResult.platform})`)
: (benchmarkErr ? h('div', { style: { color: 'var(--dsw-alias-state-error-primary)', fontSize: '12px', marginTop: '4px' } }, benchmarkErr) : null),
h('span', { className: 'dvs-sub' }, t('benchmarkHint')),
),
h('div', { className: 'cb-field' },
h('label', null, t('webgpuStatus')),
h('div', {
style: {
padding: '6px 10px',
borderRadius: '6px',
fontSize: '12px',
backgroundColor: 'var(--dsw-alias-bg-layer-2)',
color: (isFn(isWebGpuSupported) && isWebGpuSupported())
? 'var(--dsw-alias-state-success-primary)'
: 'var(--dsw-alias-label-secondary)'
}
}, (isFn(isWebGpuSupported) && isWebGpuSupported())
? ('✓ ' + t('webgpuAvailable'))
: ('ℹ ' + t('webgpuNotAvailable'))),
),
h('div', { className: 'cb-field' },
h('label', null, t('vocabulary')),
h('textarea', {
rows: 3, disabled: !writable,
value: Array.isArray(draft && draft.vocabulary) ? draft.vocabulary.join('\n') : '',
onChange: (e) => setTop('vocabulary', e.target.value.split('\n').map((x) => x.trim()).filter(Boolean)),
}),
),
)
}
function useSensevoiceInstaller(fetchStatus) {
const [sensevoiceState, setSensevoiceState] = React.useState(null)
const [installingSensevoice, setInstallingSensevoice] = React.useState(false)
const pollRef = React.useRef(null)
const aliveRef = React.useRef(true)
const stopPolling = () => {
if (pollRef.current) {
clearInterval(pollRef.current)
pollRef.current = null
}
}
const fetchSensevoice = () => {
apiClient.getSensevoiceInstaller()
.then((r) => r.json())
.then((d) => {
if (!aliveRef.current) return
setSensevoiceState(d)
setInstallingSensevoice(!!(d && d.installing))
})
.catch(() => 0)
}
React.useEffect(() => {
aliveRef.current = true
fetchSensevoice()
return () => {
aliveRef.current = false
stopPolling()
}
}, [])
const pollSensevoice = () => {
stopPolling()
const timer = setInterval(() => {
apiClient.getSensevoiceInstaller()
.then((r) => r.json())
.then((d) => {
if (!aliveRef.current) return
setSensevoiceState(d)
if (!d.installing) {
stopPolling()
setInstallingSensevoice(false)
if (isFn(fetchStatus)) fetchStatus()
}
})
.catch(() => stopPolling())
}, 2000)
pollRef.current = timer
}
const triggerInstallSensevoice = (modelType = 'sensevoice') => {
setInstallingSensevoice(true)
apiClient.installSensevoice(modelType)
.then((r) => r.json())
.then(() => pollSensevoice())
.catch(() => { if (aliveRef.current) setInstallingSensevoice(false) })
}
const triggerModelAction = (action, modelId) => {
const isInstall = action === 'install'
if (isInstall) setInstallingSensevoice(true)
apiClient.modelAction(action, modelId)
.then((r) => r.json())
.then(() => {
if (!aliveRef.current) return
if (isInstall) {
pollSensevoice()
} else {
fetchSensevoice()
if (isFn(fetchStatus)) fetchStatus()
}
})
.catch(() => { if (aliveRef.current) setInstallingSensevoice(false) })
}
return { sensevoiceState, installingSensevoice, triggerInstallSensevoice, triggerModelAction }
}
function useMicTester(draft, value, setErr) {
const [testingMic, setTestingMic] = React.useState(false)
const [testLevel, setTestLevel] = React.useState(0)
const [calibrating, setCalibrating] = React.useState(false)
const [calibrateMsg, setCalibrateMsg] = React.useState('')
const testRef = React.useRef(null)
const calibrateNoise = async (setTop, translate) => {
if (calibrating) return
setCalibrating(true)
setCalibrateMsg('')
let stream = null
let audioCtx = null
try {
const devId = (draft && draft.micDeviceId) || (value && value.micDeviceId) || ''
const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
if (devId) audio.deviceId = { exact: devId }
stream = await navigator.mediaDevices.getUserMedia({ audio })
const AC = audioCtor()
if (!AC) throw new Error(t('audioContextUnsupported'))
audioCtx = new AC()
if (audioCtx.state === 'suspended') await audioCtx.resume().catch(() => 0)
const src = audioCtx.createMediaStreamSource(stream)
const analyser = audioCtx.createAnalyser()
analyser.fftSize = 512
src.connect(analyser)
const samples = []
const buf = new Float32Array(analyser.fftSize)
const startTime = Date.now()
await new Promise((resolve) => {
const interval = setInterval(() => {
if (Date.now() - startTime >= 2000) {
clearInterval(interval)
resolve()
return
}
analyser.getFloatTimeDomainData(buf)
let sum = 0
for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
const rms = Math.sqrt(sum / buf.length)
if (rms > 0.00001) {
samples.push(20 * Math.log10(rms))
}
}, 50)
})
const avgDb = samples.length > 0 ? (samples.reduce((a, b) => a + b, 0) / samples.length) : -50
const roundedAvg = Math.round(avgDb)
const recommended = Math.min(-25, Math.max(-55, roundedAvg + 5))
if (isFn(setTop)) setTop('noiseGateDb', recommended)
const tFn = isFn(translate) ? translate : (k) => k
const msg = (tFn('calibratedMsg') || 'Gate set: {db} dB (ambient: {noise} dB)')
.replace('{db}', String(recommended))
.replace('{noise}', String(roundedAvg))
setCalibrateMsg(msg)
setTimeout(() => setCalibrateMsg(''), 5000)
} catch (e) {
if (isFn(setErr)) setErr(String(e && e.message ? e.message : e))
} finally {
if (stream) {
try { stream.getTracks().forEach((t) => t.stop()) } catch {   void 0 }
}
if (audioCtx) {
try { audioCtx.close() } catch {   void 0 }
}
setCalibrating(false)
}
}
const stopMicTest = () => {
if (testRef.current) {
testRef.current.active = false
try { testRef.current.stream.getTracks().forEach((t) => t.stop()) } catch {   void 0 }
if (testRef.current.audioCtx) { try { testRef.current.audioCtx.close() } catch {   void 0 } }
testRef.current = null
}
setTestingMic(false)
setTestLevel(0)
}
const toggleTestMic = async () => {
if (testingMic) {
stopMicTest()
return
}
let stream = null
let audioCtx = null
try {
const devId = (draft && draft.micDeviceId) || (value && value.micDeviceId) || ''
const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
if (devId) audio.deviceId = { exact: devId }
stream = await navigator.mediaDevices.getUserMedia({ audio })
const AC = audioCtor()
if (!AC) throw new Error(t('audioContextUnsupported'))
audioCtx = new AC()
if (audioCtx.state === 'suspended') await audioCtx.resume().catch(() => 0)
const src = audioCtx.createMediaStreamSource(stream)
let lastNode = src
try {
const filter = audioCtx.createBiquadFilter()
filter.type = 'highpass'
filter.frequency.value = 80
filter.Q.value = 0.707
src.connect(filter)
lastNode = filter
} catch {   void 0 }
const analyser = audioCtx.createAnalyser()
analyser.fftSize = 128
lastNode.connect(analyser)
testRef.current = { stream, audioCtx, analyser, active: true }
setTestingMic(true)
const check = () => {
if (!testRef.current || !testRef.current.active) return
const arr = new Uint8Array(analyser.frequencyBinCount)
analyser.getByteFrequencyData(arr)
let sum = 0
for (let i = 0; i < arr.length; i++) sum += arr[i]
const avg = sum / (arr.length || 1)
setTestLevel(Math.min(100, Math.round((avg / 128) * 100)))
requestAnimationFrame(check)
}
requestAnimationFrame(check)
} catch (e) {
if (stream) { try { stream.getTracks().forEach((t) => t.stop()) } catch {   void 0 } }
if (audioCtx) { try { audioCtx.close() } catch {   void 0 } }
if (isFn(setErr)) setErr(String(e && e.message ? e.message : e))
stopMicTest()
}
}
React.useEffect(() => {
return () => {
stopMicTest()
}
}, [])
const gateDbVal = Number((draft && draft.noiseGateDb !== undefined) ? draft.noiseGateDb : (value && value.noiseGateDb !== undefined) ? value.noiseGateDb : -45)
const gateThresholdPercent = gateDbVal <= -90 ? 0 : Math.min(100, Math.max(0, Math.round(((gateDbVal + 60) / 40) * 100)))
return { testingMic, testLevel, toggleTestMic, gateDbVal, gateThresholdPercent, calibrating, calibrateMsg, calibrateNoise }
}
function usePluginUpdater() {
const [updaterStatus, setUpdaterStatus] = React.useState(null)
const [updating, setUpdating] = React.useState(false)
const [updaterMsg, setUpdaterMsg] = React.useState('')
const [updaterMsgKind, setUpdaterMsgKind] = React.useState('')
const [updaterLoading, setUpdaterLoading] = React.useState(false)
const checkUpdater = React.useCallback(async () => {
setUpdaterLoading(true)
setUpdaterMsg('')
setUpdaterMsgKind('')
try {
const res = await apiClient.getUpdateStatus()
if (!res.ok) throw new Error(`HTTP ${res.status}`)
const data = await res.json()
setUpdaterStatus(data)
if (data && data.latestCheckFailed) {
setUpdaterMsg(t('updateCheckFailed'))
setUpdaterMsgKind('err')
}
} catch (e) {
setUpdaterStatus(null)
setUpdaterMsg(t('updateCheckFailed') + ': ' + (e?.message || String(e)))
setUpdaterMsgKind('err')
} finally {
setUpdaterLoading(false)
}
}, [])
const onUpdateNow = async () => {
if (updating) return
setUpdating(true)
setUpdaterMsg('')
setUpdaterMsgKind('')
try {
const res = await apiClient.triggerUpdate()
const data = await res.json().catch(() => ({}))
if (!res.ok || data.ok === false) {
if (data.code) {
const base = t('profileLockCheckError')
throw new Error(base ? `${base} (${data.code})` : (data.error || `HTTP ${res.status}`))
}
if (data.locked) {
const key = data.pid ? 'profileLockedPid' : 'profileLockedExisting'
const translated = t(key)
if (translated && translated !== key) {
throw new Error(data.pid ? translated.replace('{pid}', String(data.pid)) : translated)
}
}
throw new Error(data.error || `HTTP ${res.status}`)
}
setUpdaterMsg(data.message || t('updateSuccess'))
setUpdaterMsgKind('ok')
checkUpdater()
} catch (err) {
setUpdaterMsg(err && err.message ? err.message : String(err))
setUpdaterMsgKind('err')
} finally {
setUpdating(false)
}
}
return { updaterStatus, updating, updaterMsg, updaterMsgKind, updaterLoading, checkUpdater, onUpdateNow }
}
function HotkeysSection(props) {
const t = (props && props.t) || moduleT
const { draft, setTop, writable } = props
const rows = Array.isArray(draft && draft.hotkeys) ? draft.hotkeys : []
const [capturing, setCapturing] = React.useState(-1)
const put = (next) => setTop('hotkeys', next)
const update = (idx, patch) => put(rows.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
React.useEffect(() => {
if (capturing < 0) return
const finish = (spec) => { if (spec) { update(capturing, { hotkey: spec }); setCapturing(-1) } }
const stop = (e) => { if (e) { e.preventDefault(); e.stopPropagation() } }
const onDown = (e) => { stop(e); if (e.key === 'Escape') setCapturing(-1); else finish(hotkeyCaptureSpec(e, 'keydown')) }
const onUp = (e) => { const spec = hotkeyCaptureSpec(e, 'keyup'); if (spec) { stop(e); finish(spec) } }
document.addEventListener('keydown', onDown, true)
document.addEventListener('keyup', onUp, true)
return () => { document.removeEventListener('keydown', onDown, true); document.removeEventListener('keyup', onUp, true) }
}, [capturing, rows])
const conflicts = findHotkeyConflicts(rows)
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '⌨️ ' + t('hotkeysTitle')),
h('button', {
type: 'button', className: 'cb-btn cb-btn-secondary', disabled: !writable,
onClick: () => put([...rows, { action: 'message', hotkey: '', mode: 'hold' }]),
}, '+ ' + t('addHotkey')),
),
rows.map((row, idx) => h('div', { key: idx, className: 'dvo-macro-item', style: { display: 'flex', gap: '6px' } },
h('select', {
value: row.action === 'dictation' ? 'dictation' : 'message', disabled: !writable,
onChange: (e) => update(idx, { action: e.target.value }),
},
h('option', { value: 'dictation' }, t('dictationBtn')),
h('option', { value: 'message' }, t('messageTitle')),
),
h('button', { type: 'button', className: 'cb-btn', disabled: !writable, onClick: () => setCapturing(idx) },
capturing === idx ? t('pressKey') : keyLabel(row.hotkey)),
h('select', {
value: row.mode === 'toggle' ? 'toggle' : 'hold', disabled: !writable,
onChange: (e) => update(idx, { mode: e.target.value }),
},
h('option', { value: 'hold' }, t('hotkeyModeHold')),
h('option', { value: 'toggle' }, t('hotkeyModeToggle')),
),
h('button', {
type: 'button', className: 'cb-btn', disabled: !writable,
onClick: () => put(rows.filter((_, i) => i !== idx)),
}, '×'),
)),
conflicts.length ? h('div', { className: 'dvo-warn-banner' },
t('hotkeyConflict') + ': ' + conflicts.map((c) => keyLabel(c.spec)).join(', ')) : null,
)
}
function LearningSection(props) {
const t = (props && props.t) || moduleT
const [items, setItems] = React.useState([])
React.useEffect(() => {
let alive = 1
apiClient.learning().then((r) => r.json())
.then((data) => { if (alive && data && Array.isArray(data.suggestions)) setItems(data.suggestions) })
.catch(() => 0)
return () => { alive = 0 }
}, [])
const drop = (item) => setItems((list) => list.filter((x) => x.from !== item.from || x.to !== item.to))
const act = (item, accept) => apiClient[accept ? 'acceptLearning' : 'dismissLearning'](item.from, item.to)
.then((r) => (accept ? r.json() : null))
.then((data) => {
if (!accept || (data && data.ok)) {
drop(item)
if (accept && props.onAccepted) props.onAccepted({
from: item.from, to: item.to,
...(data && typeof data.revision === 'number' ? { revision: data.revision } : {}),
})
}
})
.catch(() => 0)
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '🧠 ' + t('learnedTitle')),
),
items.map((item, idx) => h('div', { key: idx, className: 'dvo-macro-item', style: { display: 'flex', gap: '6px' } },
h('span', { style: { flex: 1 } }, item.from + ' → ' + item.to + (item.count ? ' ×' + item.count : '')),
h('button', { type: 'button', className: 'cb-btn cb-btn-primary', onClick: () => act(item, true) }, t('jargonAdd')),
h('button', { type: 'button', className: 'cb-btn cb-btn-secondary', onClick: () => act(item, false) }, t('macroDelete')),
)),
)
}
function JargonEditor(props) {
const t = props.t || moduleT
const draft = props.draft
const setTop = props.setTop
const writable = props.writable
const jargonInput = props.jargonInput
const setJargonInput = props.setJargonInput
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '📖 ' + t('jargonTitle')),
),
h('label', { className: 'cb-check-label', style: { marginBottom: '8px' } },
h('input', {
type: 'checkbox',
checked: draft ? draft.techJargonCorrection !== false : true,
disabled: !writable,
onChange: (e) => setTop('techJargonCorrection', e.target.checked),
}),
t('techJargonCorrection'),
),
h('div', { className: 'cb-field' },
h('label', null, t('jargonAdd') + t('jargonFormatHint')),
h('textarea', {
rows: 3,
disabled: !writable,
placeholder: t('jargonPlaceholder'),
value: jargonInput !== null && jargonInput !== undefined
? jargonInput
: (Array.isArray(draft && draft.jargonDictionary)
? draft.jargonDictionary.map((item) => item && item.from ? `${item.from} -> ${item.to}` : '').filter(Boolean).join('\n')
: ''),
onChange: (e) => setJargonInput && setJargonInput(e.target.value),
onBlur: () => {
if (jargonInput === null || jargonInput === undefined) return
const lines = jargonInput.split('\n')
const parsed = lines
.map((line) => {
const parts = line.split(/->|=|:/)
if (parts.length >= 2) {
const from = parts[0].trim()
const to = parts.slice(1).join(':').trim()
if (from && to) return { from, to }
}
return null
})
.filter(Boolean)
setTop('jargonDictionary', parsed)
},
}),
),
)
}
function MacrosSection(props) {
const { t, draft, setTop, writable } = props
const macros = Array.isArray(draft && draft.voiceMacros) ? draft.voiceMacros : []
const addMacro = () => {
const next = [...macros, { trigger: '', template: '' }]
setTop('voiceMacros', next)
}
const updateMacro = (idx, field, val) => {
const next = macros.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
setTop('voiceMacros', next)
}
const removeMacro = (idx) => {
const next = macros.filter((_, i) => i !== idx)
setTop('voiceMacros', next)
}
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '⚡ ' + t('voiceMacrosTitle')),
h('button', {
type: 'button',
className: 'cb-btn cb-btn-secondary',
style: { fontSize: '11px', padding: '2px 8px' },
disabled: !writable,
onClick: addMacro,
}, '+ ' + t('addMacro')),
),
h('div', { className: 'cb-field-desc' }, t('voiceMacrosDesc')),
macros.length === 0
? h('div', { style: { fontStyle: 'italic', color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px', marginTop: '6px' } },
t('macroEmpty'),
)
: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' } },
macros.map((m, idx) =>
h('div', { key: idx, className: 'dvo-macro-item' },
h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
h('input', {
type: 'text',
className: 'cb-input',
style: { flex: '1', height: '28px', fontSize: '12px' },
placeholder: t('macroTrigger'),
value: m.trigger || '',
disabled: !writable,
onChange: (e) => updateMacro(idx, 'trigger', e.target.value),
}),
h('button', {
type: 'button',
className: 'cb-btn cb-btn-secondary',
style: { padding: '2px 6px', fontSize: '11px', color: 'var(--dsw-alias-state-error-primary)' },
disabled: !writable,
onClick: () => removeMacro(idx),
}, t('macroDelete')),
),
h('textarea', {
className: 'cb-input',
style: { minHeight: '38px', resize: 'vertical', fontSize: '12px' },
placeholder: t('macroTemplate') + t('macroTemplateArgHint'),
value: m.template || '',
disabled: !writable,
onChange: (e) => updateMacro(idx, 'template', e.target.value),
}),
),
),
),
)
}
function fmtBytes(value) {
let n = Number(value) || 0
const units = ['B', 'KB', 'MB', 'GB']
let i = 0
while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1 }
return (i === 0 ? Math.round(n) : n.toFixed(1)) + ' ' + units[i]
}
function SensevoiceSection(props) {
const t = props.t || moduleT
const sensevoiceState = props.sensevoiceState || {}
const installing = props.installingSensevoice
const writable = props.writable
const items = Array.isArray(sensevoiceState.items) ? sensevoiceState.items : []
const diskUsage = sensevoiceState.diskUsage || 0
const step = sensevoiceState.step && sensevoiceState.step !== 'idle' ? sensevoiceState.step : ''
const action = props.onModelAction || ((kind, id) => {
if (kind === 'install' && isFn(props.onInstall)) props.onInstall(id)
})
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '⚡ ' + t('modelManagerTitle')),
h('span', { className: 'cb-badge cb-badge-ok' }, fmtBytes(diskUsage) + ' ' + t('modelDiskUsage')),
),
h('div', { className: 'cb-section-desc' }, t('modelManagerDesc')),
items.map((item) => h('div', { key: item.id, className: 'dvo-installer-box' },
h('div', { className: 'cb-row', style: { alignItems: 'center', justifyContent: 'space-between', gap: '8px' } },
h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 } },
h('span', { style: { fontSize: '12px', fontWeight: 600 } }, item.label),
h('span', { style: { fontSize: '11px', color: 'var(--dsw-alias-label-secondary)' } },
fmtBytes(item.bytes) + ' / ~' + fmtBytes(item.expectedBytes) + ' · '
+ (item.sha256Pinned ? t('modelShaPinned') : t('modelUnverified'))),
),
h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
item.active ? h('span', { className: 'cb-badge cb-badge-ok' }, t('modelActive')) : null,
item.installed && !item.active
? h('button', {
type: 'button', className: 'cb-btn cb-btn-primary', style: { fontSize: '12px', padding: '4px 8px' },
disabled: !writable || installing, onClick: () => action('activate', item.id),
}, t('modelActivate'))
: null,
!item.installed
? h('button', {
type: 'button', className: 'cb-btn cb-btn-primary', style: { fontSize: '12px', padding: '4px 8px' },
disabled: !writable || installing, onClick: () => action('install', item.id),
}, installing ? ('⏳ ' + t('modelInstalling')) : ('📥 ' + t('modelInstall')))
: null,
item.installed
? h('button', {
type: 'button', className: 'cb-btn', style: { fontSize: '12px', padding: '4px 8px' },
disabled: !writable || installing, onClick: () => action('remove', item.id),
}, t('modelRemove'))
: null,
),
),
installing
? h('div', { style: { marginTop: '8px' } },
h('div', { className: 'dvo-progress-bar' },
h('div', { className: 'dvo-progress-fill' })
),
h('div', { style: { fontSize: '11px', marginTop: '4px', color: 'var(--dsw-alias-label-secondary)' } },
[step, Number(sensevoiceState.progress) ? sensevoiceState.progress + '%' : ''].filter(Boolean).join(' · ') || t('modelInstalling')
)
)
: null,
)),
items.length === 0 ? h('div', { className: 'dvs-sub' }, t('modelManagerEmpty')) : null,
)
}
function ConnectionStatusCard(props) {
const t = props.t || moduleT
const hostOnline = props.hostOnline
const statusLatency = props.statusLatency
const whisperRunning = props.whisperRunning
const providerCount = props.providerCount
const onRefresh = props.onRefresh
const onOpenWizard = props.onOpenWizard
return h(UiSectionCard, {
title: t('statusTitle'),
actions: h('div', { style: { display: 'flex', gap: DESIGN_TOKENS.space.sm, alignItems: 'center' } },
onOpenWizard ? h(UiActionButton, {
variant: 'primary', size: 'sm',
onClick: onOpenWizard,
}, '✨ ' + t('wizardBtnLaunch')) : null,
h(UiActionButton, {
size: 'sm',
onClick: onRefresh,
}, '🔄 ' + t('refreshStats')),
),
},
h('div', { className: 'cb-row', style: { alignItems: 'center', gap: DESIGN_TOKENS.space.md, flexWrap: 'wrap' } },
h(UiStatusBadge, { status: hostOnline ? 'ok' : 'err' },
hostOnline ? (`✓ ${t('hostOnline')} (${statusLatency} ${t('msShort')})`) : (`✗ ${t('hostOffline')}`)
),
h(UiStatusBadge, { status: whisperRunning ? 'ok' : 'warn' },
whisperRunning ? (`✓ ${t('whisperReady')}`) : (`· ${t('whisperStopped')}`)
),
h(UiStatusBadge, { status: 'neutral' }, `${providerCount} ${t('providersAvailable')}`),
),
)
}
function UpdaterCard(props) {
const t = props.t || moduleT
const updaterStatus = props.updaterStatus
const updaterLoading = props.updaterLoading
const updating = props.updating
const updaterMsg = props.updaterMsg
const updaterMsgKind = props.updaterMsgKind
const onCheck = props.onCheck
const onUpdateNow = props.onUpdateNow
return h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '📦 ' + t('versionTitle')),
h('button', {
type: 'button', className: 'cb-btn', style: { fontSize: '12px', padding: '4px 8px' },
onClick: onCheck, disabled: updaterLoading || updating,
}, updaterLoading ? '⏳…' : '🔄 ' + t('refreshStats')),
),
h('div', { className: 'cb-section-desc' }, t('versionHint')),
h('div', { className: 'cb-row', style: { alignItems: 'center', gap: '12px' } },
updaterStatus && updaterStatus.currentVersion
? h('span', { className: 'cb-badge cb-badge-ok' }, 'v' + updaterStatus.currentVersion)
: null,
updaterLoading && (!updaterStatus || !updaterStatus.currentVersion)
? h('span', { className: 'cb-badge' }, '⏳ ' + t('checkingUpdates'))
: !updaterStatus
? h('span', { className: 'cb-badge cb-badge-warn' }, '❓ ' + t('updateStatusUnknown'))
: updaterStatus.updateAvailable
? h('span', { className: 'cb-badge cb-badge-warn' },
t('updateAvailable') + ': v' + updaterStatus.latestVersion
)
: updaterStatus.latestCheckFailed
? h('span', { className: 'cb-badge cb-badge-warn' },
'⚠️ ' + t('updateCheckFailed')
)
: h('span', { className: 'cb-badge cb-badge-ok' },
t('upToDate')
),
updaterStatus && updaterStatus.updateAvailable
? h('button', {
type: 'button', className: 'cb-btn cb-btn-primary', style: { fontSize: '12px', padding: '4px 10px' },
onClick: onUpdateNow, disabled: updating,
}, updating ? t('updating') : t('updateNow'))
: null,
),
updaterMsg
? h('div', {
style: {
marginTop: '8px',
fontSize: '12px',
color: updaterMsgKind === 'err'
? 'var(--dsw-alias-state-warn-primary)'
: 'var(--dsw-alias-state-success-primary)',
},
}, updaterMsg)
: null,
)
}
function VoiceSection(props) {
const t = (props && props.t) || moduleT
const ctx = (props && props.ctx) || {}
const settingsService = (ctx.get && ctx.get('lanSettings')) || ctx.configForms || ctx.settingsScope
const scope = settingsService && isFn(settingsService.get)
? settingsService.get(NS)
: (settingsService && isFn(settingsService.bind) ? settingsService.bind({ namespace: NS }) : null)
const [snap, setSnap] = React.useState(null)
const [draft, setDraft] = React.useState(null)
const [saved, setSaved] = React.useState(false)
const [err, setErr] = React.useState('')
const [serverConfig, setServerConfig] = React.useState(null)
const [configLoading, setConfigLoading] = React.useState(true)
const [revision, setRevision] = React.useState(null)
React.useEffect(() => {
let alive = true
apiClient.getConfig()
.then((r) => r.json())
.then((data) => {
if (alive && data && data.ok && data.config) {
setServerConfig(data.config)
if (typeof data.revision === 'number') setRevision(data.revision)
setDraft((curr) => curr || deepClone(data.config))
if (data.config.wizardCompleted !== true) setShowWizard(true)
}
})
.catch(() => 0)
.finally(() => {
if (alive) setConfigLoading(false)
})
return () => { alive = false }
}, [])
const [catching, setCatching] = React.useState(false)
const [jargonInput, setJargonInput] = React.useState(null)
const [showWizard, setShowWizard] = React.useState(false)
React.useEffect(() => {
if (!catching) return undefined
const finish = (chosen) => { if (chosen) { setDraft((d) => ({ ...(d || {}), hotkey: chosen })); voice.hotkey = chosen; installHotkey(ctx, chosen, 'message'); setCatching(false) } }
const stop = (e) => { if (e) { e.preventDefault(); e.stopPropagation() } }
const onDown = (e) => { stop(e); if (e.key === 'Escape') setCatching(false); else finish(hotkeyCaptureSpec(e, 'keydown')) }
const onUp = (e) => { const chosen = hotkeyCaptureSpec(e, 'keyup'); if (chosen) { stop(e); finish(chosen) } }
document.addEventListener('keydown', onDown, true)
document.addEventListener('keyup', onUp, true)
return () => { document.removeEventListener('keydown', onDown, true); document.removeEventListener('keyup', onUp, true) }
}, [catching, ctx])
React.useEffect(() => {
let alive = true
const render = () => { if (alive && scope && isFn(scope.getSnapshot)) setSnap(scope.getSnapshot()) }
render()
const off = (scope && isFn(scope.subscribe)) ? scope.subscribe(render) : () => {}
return () => { alive = false; off() }
}, [scope])
const [devices, setDevices] = React.useState([])
React.useEffect(() => {
if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return
navigator.mediaDevices.enumerateDevices()
.then((list) => setDevices(list.filter((d) => d.kind === 'audioinput')))
.catch(() => 0)
}, [])
const ready = !!serverConfig || (!!snap && snap.status === 'ready')
const value = (snap && snap.status === 'ready' && snap.value) ? snap.value : (serverConfig || {})
const writable = ready
const snapStatus = snap && snap.status
const statusHint = ready
? ''
: (snapStatus === 'unavailable' || (!configLoading && !snap)
? t('notReady1') + t('notReady2')
: t('loadingSettings'))
React.useEffect(() => {
if (ready) return undefined
let tries = 0
const timer = setInterval(() => {
if (tries >= 15) { clearInterval(timer); return }
tries += 1
try {
if (ctx.configForms && isFn(ctx.configForms.describe)) {
ctx.configForms.describe().load()
} else if (ctx.settingsScope && isFn(ctx.settingsScope.describe)) {
ctx.settingsScope.describe().load()
}
} catch {   void 0 }
}, 1000)
return () => clearInterval(timer)
}, [ready])
const deepClone = (obj) => {
if (typeof structuredClone === 'function') {
try { return structuredClone(obj) } catch {   void 0 }
}
try { return JSON.parse(JSON.stringify(obj)) } catch (e) { return { ...obj } }
}
const draftValidation = validateSettingsDraft(draft)
const isDirty = isSettingsDraftDirty(serverConfig || value, draft)
const isValid = draftValidation.isValid
const patchDraft = (key, val) => {
setDraft((d) => ({ ...(d || {}), [key]: val }))
}
const patchNestedDraft = (mode, key, val) => {
setDraft((d) => {
const next = { ...(d || {}) }
next[mode] = { ...(next[mode] || {}), [key]: val }
return next
})
}
const resetDraft = () => {
setDraft(deepClone(serverConfig || value))
setErr('')
}
const setTop = patchDraft
const setIn = patchNestedDraft
const textField = (key, label, hint) => h('div', { className: 'cb-field' },
h('label', null, label),
h('input', {
type: 'text',
value: (draft && draft[key]) ?? '',
disabled: !writable,
onChange: (e) => setTop(key, e.target.value),
}),
hint ? h('span', { className: 'dvs-sub' }, hint) : null,
)
React.useEffect(() => { if (ready && draft === null) setDraft(deepClone(value)) }, [ready, draft, value])
React.useEffect(() => {
if (!ready) return
voice.applySettingsFromConfig(value || {})
}, [ready, value])
const [statusData, setStatusData] = React.useState(null)
const [statusLatency, setStatusLatency] = React.useState(null)
const fetchStatus = React.useCallback(() => {
const start = performance.now()
const ctrl = new AbortController()
const tId = setTimeout(() => ctrl.abort(), 5000)
apiClient.getStatus({ signal: ctrl.signal })
.then((r) => r.json())
.then((data) => {
clearTimeout(tId)
setStatusLatency(Math.round(performance.now() - start))
if (data && data.ok) {
setStatusData(data)
if (data.sessionToken && HAS_WIN) window.__dshVoiceToken = data.sessionToken
if (data.webgpuModel && voice.settings) {
voice.settings.webgpuModel = data.webgpuModel
}
}
})
.catch(() => {
clearTimeout(tId)
setStatusLatency(null)
})
}, [])
React.useEffect(() => {
fetchStatus()
}, [fetchStatus])
const { sensevoiceState, installingSensevoice, triggerInstallSensevoice, triggerModelAction } = useSensevoiceInstaller(fetchStatus)
const { testingMic, testLevel, toggleTestMic, gateDbVal, gateThresholdPercent, calibrating, calibrateMsg, calibrateNoise } = useMicTester(draft, value, setErr)
const { updaterStatus, updating, updaterMsg, updaterMsgKind, updaterLoading, checkUpdater, onUpdateNow } = usePluginUpdater()
const save = async () => {
setErr(''); setSaved(false)
if (!draft) return
if (jargonInput !== null) {
const lines = jargonInput.split('\n')
const parsed = lines
.map((line) => {
const parts = line.split(/->|=|:/)
if (parts.length >= 2) {
const from = parts[0].trim()
const to = parts.slice(1).join(':').trim()
if (from && to) return { from, to }
}
return null
})
.filter(Boolean)
draft.jargonDictionary = parsed
}
let httpOk = false
let httpError = null
try {
const res = await apiClient.putConfig({ config: draft, expectedRevision: (typeof revision === 'number' ? revision : undefined) })
const data = await res.json()
if (res.ok && data && data.ok) {
httpOk = true
if (data.config) setServerConfig(data.config)
if (typeof data.revision === 'number') setRevision(data.revision)
} else if (res.status === 409) {
httpError = data?.error?.message || t('settingsConflict')
} else {
httpError = data?.error?.message || data?.error || res.statusText || t('saveFailedFallback')
}
} catch (e) {
httpError = e?.message || String(e)
}
if (httpOk && scope && isFn(scope.set)) {
for (const k of Object.keys(draft)) {
try {
await scope.set(k, draft[k])
} catch {   void 0 }
}
}
if (!httpOk) {
setErr(t('saveFailed') + ': ' + httpError)
return
}
const d = draft || {}
voice.hotkey = d.hotkey || ''
installHotkeys(ctx, resolveHotkeys({ hotkeys: d.hotkeys, hotkey: voice.hotkey }))
voice.applySettingsFromConfig(d)
voice.settings.hotkey = voice.hotkey
try { window.dispatchEvent(new CustomEvent('dsh-voice:settings-saved')) } catch {   void 0 }
voice.notify(); setSaved(true); setJargonInput(null)
setTimeout(() => setSaved(false), 2000)
fetchStatus()
}
const checkItem = (k, label, defVal = true) => h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox',
checked: defVal ? (draft ? draft[k] !== false : true) : !!(draft && draft[k]),
disabled: !writable,
onChange: (e) => setTop(k, e.target.checked),
}),
label,
)
const modeVal = (mode, key, fallback) => {
const m = draft && draft[mode]
return m && m[key] !== undefined ? m[key] : fallback
}
const chainOptions = BUILTIN.concat(
(draft && Array.isArray(draft.customProviders) ? draft.customProviders : [])
.map((c) => String(c && c.key || '').trim())
.filter((k) => k && BUILTIN.indexOf(k) < 0),
)
const langField = (mode) => {
const val = modeVal(mode, 'language', '')
const opts = SUPPORTED_LANGS.slice()
if (val && !opts.some((o) => o.code === val)) {
opts.push({ code: val, labelKey: val, defaultLabel: val })
}
return h('div', { className: 'cb-field' },
h('label', null, t('language')),
h('select', {
value: val, disabled: !writable,
onChange: (e) => setIn(mode, 'language', e.target.value),
}, opts.map((o) => h('option', { key: o.code || 'auto', value: o.code },
t(o.labelKey) !== o.labelKey ? t(o.labelKey) : o.defaultLabel
))),
)
}
const numField = (mode, key, label, hint) => h('div', { className: 'cb-field' },
h('label', null, label),
h('input', {
type: 'number', value: modeVal(mode, key, ''), disabled: !writable,
onChange: (e) => setIn(mode, key, Number(e.target.value)),
}),
h('span', { className: 'dvs-sub' }, hint),
)
const statsData = (statusData && statusData.providerStats) || {}
const recentDiagnostics = (statusData && statusData.recentDiagnostics) || []
const hostOnline = statusLatency !== null
const whisperRunning = !!(statusData && statusData.whisperRunning)
const providerCount = (statusData && Array.isArray(statusData.providers)) ? statusData.providers.length : chainOptions.length
if (statusHint) {
return h('div', { className: 'cb-page dvo-settings-root' },
h('div', { className: 'dvs-wait' }, statusHint),
)
}
return h('div', { className: 'cb-page dvo-settings-root' },
h(ConnectionStatusCard, {
t: t,
hostOnline: hostOnline,
statusLatency: statusLatency,
whisperRunning: whisperRunning,
providerCount: providerCount,
onRefresh: fetchStatus,
onOpenWizard: () => setShowWizard((v) => !v),
}),
showWizard ? h(VoiceErrorBoundary, { section: 'wizard' }, h(FirstRunWizard, {
t, draft, setTop, writable,
onClose: () => setShowWizard(false),
})) : null,
h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '🎙️ ' + t('dictationBtn')),
),
h('div', { className: 'cb-section-desc' }, t('dictationHint')),
React.createElement(ChainEditor, {
t: t, value: draft && draft.dictation ? draft.dictation.chain : [], writable: writable,
options: chainOptions,
providerKinds: (statusData && statusData.providerKinds) || {},
privacyWarnings: draft ? draft.privacyWarnings !== false : true,
onChange: (v) => setIn('dictation', 'chain', v),
}),
h('div', { className: 'cb-grid-2' },
langField('dictation'),
numField('dictation', 'vadSilenceMs', t('pauseMs'), t('pauseHint')),
numField('dictation', 'sendDelayMs', t('sendDelay'), t('sendDelayHint')),
numField('dictation', 'streamChunkMs', t('streamChunkMs'), t('streamHint')),
),
h('div', { className: 'cb-row' },
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.dictation && draft.dictation.polish), disabled: !writable,
onChange: (e) => setIn('dictation', 'polish', e.target.checked),
}),
t('polish'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.dictation && draft.dictation.stream), disabled: !writable,
onChange: (e) => setIn('dictation', 'stream', e.target.checked),
}),
t('stream'),
),
),
h('div', { className: 'cb-field' },
h('label', null, t('vadAdapt')),
h('input', {
type: 'range', min: 0, max: 1, step: 0.1,
value: Number(draft && draft.dictation && draft.dictation.vadAdapt) || 0, disabled: !writable,
onChange: (e) => setIn('dictation', 'vadAdapt', Number(e.target.value)),
}),
h('span', { className: 'dvs-sub' }, t('vadAdaptHint')),
),
textField('wakeWord', t('wakeWord'), t('wakeWordHint')),
),
h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '💬 ' + t('messageTitle')),
),
h('div', { className: 'cb-section-desc' }, t('messageHint')),
React.createElement(ChainEditor, {
t: t, value: draft && draft.message ? draft.message.chain : [], writable: writable,
options: chainOptions,
providerKinds: (statusData && statusData.providerKinds) || {},
privacyWarnings: draft ? draft.privacyWarnings !== false : true,
onChange: (v) => setIn('message', 'chain', v),
}),
h('div', { className: 'cb-grid-2' },
langField('message'),
numField('message', 'autoSendMs', t('undoMs'), t('undoHint')),
),
h('div', { className: 'cb-row' },
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.message && draft.message.polish), disabled: !writable,
onChange: (e) => setIn('message', 'polish', e.target.checked),
}),
t('polish'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.message && draft.message.polishSend), disabled: !writable,
onChange: (e) => setIn('message', 'polishSend', e.target.checked),
}),
t('polishSend'),
),
h('label', { className: 'cb-check-label' },
h('input', {
type: 'checkbox', checked: !!(draft && draft.message && draft.message.sessionCommands), disabled: !writable,
onChange: (e) => setIn('message', 'sessionCommands', e.target.checked),
}),
t('sessionCommands'),
),
),
),
h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '⚙️ ' + t('customTitle')),
),
h('div', { className: 'cb-section-desc' }, t('customHint')),
React.createElement(CustomEditor, {
value: draft && draft.customProviders ? draft.customProviders : [], writable: writable,
options: chainOptions,
privacyWarnings: draft ? draft.privacyWarnings !== false : true,
onChange: (v) => setTop('customProviders', v),
}),
),
h(HardwareOptionsCard, {
t, draft, setTop, writable,
catching: catching,
setCatching: setCatching,
devices: devices,
testingMic: testingMic,
toggleTestMic: toggleTestMic,
testLevel: testLevel,
gateDbVal: gateDbVal,
gateThresholdPercent: gateThresholdPercent,
calibrating: calibrating,
calibrateMsg: calibrateMsg,
calibrateNoise: calibrateNoise,
onClearKey: () => {
setDraft((d) => ({ ...(d || {}), hotkey: '' }))
voice.hotkey = ''
clearGlobalHotkey()
},
}),
h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '📡 ' + t('streamingWs')),
),
h('div', { className: 'cb-grid-2' },
checkItem('cloudStreaming', t('cloudStreaming'), false),
checkItem('localStreaming', t('localStreaming'), false),
checkItem('learnFromEdits', t('learnFromEdits')),
),
h('div', { className: 'cb-grid-2' },
h('div', { className: 'cb-field' },
h('select', {
value: (draft && draft.cloudStreamingProvider) || 'auto', disabled: !writable,
onChange: (e) => setTop('cloudStreamingProvider', e.target.value),
},
h('option', { value: 'auto' }, 'Auto'),
h('option', { value: 'deepgram' }, 'Deepgram'),
),
),
h('div', { className: 'cb-field' },
h('label', null, t('localStreamIntervalMs')),
h('input', {
type: 'number', min: 250, step: 50, disabled: !writable,
value: Number(draft && draft.localStreamIntervalMs) || 700,
onChange: (e) => setTop('localStreamIntervalMs', Number(e.target.value)),
}),
),
),
),
h(HotkeysSection, { t, draft, setTop, writable }),
h(LearningSection, {
t, writable,
onAccepted: (entry) => {
if (entry && typeof entry.revision === 'number') setRevision(entry.revision)
setDraft((d) => {
const list = Array.isArray(d && d.jargonDictionary) ? d.jargonDictionary.slice() : []
const item = { from: entry.from, to: entry.to }
if (!list.some((x) => x && x.from === item.from && x.to === item.to)) list.push(item)
return { ...(d || {}), jargonDictionary: list }
})
},
}),
h(VoiceErrorBoundary, { section: 'sensevoice' }, h(SensevoiceSection, {
t: t,
sensevoiceState: sensevoiceState,
installingSensevoice: installingSensevoice,
writable: writable,
onInstall: triggerInstallSensevoice,
onModelAction: triggerModelAction,
})),
h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '🎙️ ' + t('turnTakingTitle')),
),
h('div', { className: 'cb-section-desc' }, t('turnTakingDesc')),
h('div', { className: 'cb-grid-2' },
checkItem('gatedTurnTaking', t('gatedTurnTaking')),
checkItem('bargeIn', t('bargeInDesc'), false),
),
),
h('div', { className: 'cb-section-card' },
h('div', { className: 'cb-section-title' },
h('span', null, '✨ ' + t('smartActionsTitle')),
),
h('div', { className: 'cb-grid-2' },
checkItem('liveInterimPreview', t('liveInterimPreview')),
checkItem('autoSendVisualRing', t('autoSendVisualRing')),
checkItem('voiceActions', t('voiceActionsLabel')),
checkItem('structuredPromptVoice', t('structuredPromptVoice')),
checkItem('audioFeedback', t('audioFeedback')),
checkItem('showDictationModeButton', t('showDictationModeBtn')),
checkItem('showDictationButton', t('showDictationBtn')),
checkItem('showMessageButton', t('showMessageBtn')),
),
),
h(DictationModesSection, {
t, draft, setTop, writable,
}),
h(MacrosSection, {
t, draft, setTop, writable,
}),
h(JargonEditor, {
t, draft, setTop, writable,
jargonInput: jargonInput,
setJargonInput: setJargonInput,
}),
h(ProviderDashboard, {
t,
statsData,
recentDiagnostics,
costSummary: statusData && statusData.costSummary,
failoverTimeline: (statusData && statusData.failoverTimeline) || [],
redactionStats: statusData && statusData.redactionStats,
onRefresh: fetchStatus,
}),
h(UpdaterCard, { t, updaterStatus, updaterLoading, updating, updaterMsg, updaterMsgKind, onCheck: checkUpdater, onUpdateNow }),
h('div', { className: 'cb-row' },
h(UiActionButton, { variant: 'primary', disabled: !writable || !isValid, onClick: save }, t('save')),
isDirty ? h(UiActionButton, { disabled: !writable, onClick: resetDraft }, t('cancel')) : null,
saved ? h('span', { className: 'dvs-ok' }, t('saved')) : null,
err ? h('span', { className: 'dvs-bad' }, err) : null,
h('a',{href:'https://github.com/GooDAnDReaDY/dsh-voice',target:'_blank',rel:'noopener noreferrer',className:'cb-btn',style:{marginLeft:'auto',textDecoration:'none'}},t('starCta')),
),
)
}
function FirstRunWizard(props) {
const t = props.t || moduleT
const draft = props.draft
const setTop = props.setTop
const writable = props.writable
const onClose = props.onClose
const isSecure = HAS_WIN ? (window.isSecureContext || window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') : true
const hasMediaDevices = typeof navigator !== 'undefined' && !!navigator.mediaDevices && isFn(navigator.mediaDevices.getUserMedia)
const hasMediaRecorder = typeof MediaRecorder !== 'undefined'
const isDesktop = typeof navigator !== 'undefined' && (
/dsh-desktop|electron/i.test(navigator.userAgent || '') ||
(HAS_WIN && window.location.protocol === 'dsh-app:')
)
const isWindows = typeof navigator !== 'undefined' && (
/win/i.test(navigator.platform || '') || /windows/i.test(navigator.userAgent || '')
)
const isMac = typeof navigator !== 'undefined' && (
/mac/i.test(navigator.platform || '') || /macintosh|mac os x/i.test(navigator.userAgent || '')
)
const [micPermission, setMicPermission] = React.useState('prompt')
const [devices, setDevices] = React.useState([])
const [selectedDev, setSelectedDev] = React.useState((draft && draft.micDeviceId) || '')
const [signalTesting, setSignalTesting] = React.useState(false)
const [currentRms, setCurrentRms] = React.useState(0)
const [peakRms, setPeakRms] = React.useState(0)
const [testingStt, setTestingStt] = React.useState(false)
const [testCountdown, setTestCountdown] = React.useState(0)
const [testResult, setTestResult] = React.useState(null)
const [testError, setTestError] = React.useState('')
const [testLatency, setTestLatency] = React.useState(null)
const signalStreamRef = React.useRef(null)
const audioCtxRef = React.useRef(null)
const animFrameRef = React.useRef(null)
const sttStreamRef = React.useRef(null)
const sttRecorderRef = React.useRef(null)
const sttTimerRef = React.useRef(null)
const mountedRef = React.useRef(true)
const stopSttTest = () => {
if (sttTimerRef.current) { clearInterval(sttTimerRef.current); sttTimerRef.current = null }
if (sttRecorderRef.current) {
try { if (sttRecorderRef.current.state !== 'inactive') sttRecorderRef.current.stop() } catch {   void 0 }
sttRecorderRef.current = null
}
if (sttStreamRef.current) {
try { sttStreamRef.current.getTracks().forEach((trk) => trk.stop()) } catch {   void 0 }
sttStreamRef.current = null
}
}
React.useEffect(() => {
if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
navigator.permissions.query({ name: 'microphone' })
.then((p) => {
if (p) {
setMicPermission(p.state)
p.onchange = () => setMicPermission(p.state)
}
})
.catch(() => 0)
}
}, [])
const refreshDevices = () => {
if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return
navigator.mediaDevices.enumerateDevices()
.then((list) => {
const audioInputs = list.filter((d) => d.kind === 'audioinput')
setDevices(audioInputs)
})
.catch(() => 0)
}
React.useEffect(() => {
refreshDevices()
}, [])
const stopSignalTest = () => {
if (animFrameRef.current) {
cancelAnimationFrame(animFrameRef.current)
animFrameRef.current = null
}
if (signalStreamRef.current) {
try { signalStreamRef.current.getTracks().forEach((trk) => trk.stop()) } catch {   void 0 }
signalStreamRef.current = null
}
if (audioCtxRef.current) {
try { audioCtxRef.current.close() } catch {   void 0 }
audioCtxRef.current = null
}
setSignalTesting(false)
setCurrentRms(0)
}
React.useEffect(() => {
return () => {
mountedRef.current = false
stopSignalTest()
stopSttTest()
}
}, [])
const requestPermissionAndTestSignal = async () => {
stopSignalTest()
setTestError('')
try {
const constraints = {
audio: selectedDev ? { deviceId: { exact: selectedDev } } : true,
}
let stream
try {
stream = await navigator.mediaDevices.getUserMedia(constraints)
} catch (firstErr) {
if (selectedDev) {
stream = await navigator.mediaDevices.getUserMedia({ audio: true })
} else {
throw firstErr
}
}
signalStreamRef.current = stream
setMicPermission('granted')
refreshDevices()
const AC = audioCtor()
if (!AC) {
try { stream.getTracks().forEach((trk) => trk.stop()) } catch {   void 0 }
signalStreamRef.current = null
setTestError(t('audioContextUnsupported'))
return
}
const actx = new AC()
audioCtxRef.current = actx
if (actx.state === 'suspended') { actx.resume().catch(() => 0) }
const src = actx.createMediaStreamSource(stream)
const analyser = actx.createAnalyser()
analyser.fftSize = 128
src.connect(analyser)
setSignalTesting(true)
const buf = new Uint8Array(analyser.frequencyBinCount)
const checkLevel = () => {
if (!signalStreamRef.current) return
analyser.getByteFrequencyData(buf)
let sum = 0
for (let i = 0; i < buf.length; i++) sum += buf[i]
const rms = Math.min(100, Math.round((sum / buf.length / 255) * 100 * 2.2))
setCurrentRms(rms)
setPeakRms((prev) => Math.max(prev, rms))
animFrameRef.current = requestAnimationFrame(checkLevel)
}
animFrameRef.current = requestAnimationFrame(checkLevel)
} catch (err) {
setMicPermission('denied')
setTestError(String(err && err.message ? err.message : err))
stopSignalTest()
}
}
const runSttTest = async () => {
stopSignalTest()
stopSttTest()
setTestError('')
setTestResult(null)
setTestLatency(null)
setTestingStt(true)
setTestCountdown(3)
let testStream = null
let recorder = null
const chunks = []
try {
const constraints = {
audio: selectedDev ? { deviceId: { exact: selectedDev } } : true,
}
try {
testStream = await navigator.mediaDevices.getUserMedia(constraints)
} catch (firstErr) {
if (selectedDev) {
testStream = await navigator.mediaDevices.getUserMedia({ audio: true })
} else {
throw firstErr
}
}
let mime = 'audio/webm;codecs=opus'
if (!MediaRecorder.isTypeSupported(mime)) mime = ''
recorder = mime ? new MediaRecorder(testStream, { mimeType: mime }) : new MediaRecorder(testStream)
sttStreamRef.current = testStream
sttRecorderRef.current = recorder
recorder.ondataavailable = (e) => {
if (e.data && e.data.size > 0) chunks.push(e.data)
}
recorder.start()
let left = 3
const countdownTimer = setInterval(() => {
left -= 1
if (mountedRef.current) setTestCountdown(left)
if (left <= 0) {
clearInterval(countdownTimer)
sttTimerRef.current = null
if (recorder.state !== 'inactive') recorder.stop()
}
}, 1000)
sttTimerRef.current = countdownTimer
await new Promise((resolve) => recorder.addEventListener('stop', resolve, { once: true }))
try { testStream.getTracks().forEach((trk) => trk.stop()) } catch {   void 0 }
sttStreamRef.current = null
sttRecorderRef.current = null
const blob = new Blob(chunks, { type: mime || 'audio/webm' })
if (blob.size < 400) {
setTestError(t('wizardTestEmpty'))
setTestingStt(false)
return
}
setTestCountdown(0)
const startMs = Date.now()
const dataBase64 = await blobToBase64(blob)
const payload = {
dataBase64,
mimeType: mime || recorder.mimeType || 'audio/webm',
mode: 'dictation',
subMode: 'clean',
}
const res = await apiClient.transcribe(payload)
const data = await res.json()
const latency = Date.now() - startMs
setTestLatency(latency)
if (!res.ok || !data || !data.ok) {
const msg = (data && data.error && data.error.message) || `HTTP ${res.status}`
setTestError(msg)
} else {
const recognized = String(data.text || '').trim()
if (recognized) {
setTestResult(recognized)
if (isFn(setTop)) {
setTop('wizardCompleted', true)
}
} else {
setTestError(t('wizardTestEmpty'))
}
}
} catch (err) {
setTestError(String(err && err.message ? err.message : err))
} finally {
if (sttTimerRef.current) { clearInterval(sttTimerRef.current); sttTimerRef.current = null }
if (testStream) {
try { testStream.getTracks().forEach((trk) => trk.stop()) } catch {   void 0 }
}
sttStreamRef.current = null
sttRecorderRef.current = null
if (mountedRef.current) setTestingStt(false)
}
}
const dictationChain = (draft && draft.dictation && draft.dictation.chain) || []
const activeProvider = (dictationChain[0] && (dictationChain[0].provider || dictationChain[0])) || 'sensevoice'
let areaLabel = t('wizardAreaServer')
if (activeProvider === 'browser' || activeProvider === 'browser-webgpu') {
areaLabel = t('wizardAreaBrowser')
} else if (activeProvider !== 'sensevoice' && activeProvider !== 'local-whisper') {
areaLabel = t('wizardAreaCloud')
}
let nextStepHint = ''
const isPermDenied = micPermission === 'denied' || (testError && /permission|denied|notallowed/i.test(testError))
if (!isSecure) {
nextStepHint = t('wizardHintHttps')
} else if (isPermDenied) {
if (isDesktop && isWindows) {
nextStepHint = t('wizardHintWinDesktop')
} else if (isDesktop && isMac) {
nextStepHint = t('wizardHintMacDesktop')
} else if (isWindows) {
nextStepHint = t('wizardHintWinBrowser')
} else {
nextStepHint = t('wizardHintPermission')
}
} else if (peakRms === 0 && signalTesting) {
nextStepHint = t('wizardHintDevice')
} else if (testError) {
nextStepHint = t('wizardHintProvider')
}
return h('div', { className: 'cb-section-card', style: { borderColor: 'var(--dsw-alias-brand-primary)' } },
h('div', { className: 'cb-section-title' },
h('span', null, '✨ ' + t('wizardTitle')),
h('div', { style: { display: 'flex', gap: '8px' } },
testResult ? h('span', { className: 'cb-badge cb-badge-ok' }, '✓ ' + t('wizardStatusCompleted')) : null,
onClose ? h('button', {
type: 'button', className: 'cb-btn cb-btn-mini', onClick: onClose, title: t('wizardClose'),
}, '✕') : null,
),
),
h('div', { className: 'cb-section-desc' }, t('wizardDesc')),
h('div', { className: 'dvs-card' },
h('div', { className: 'dvs-h' }, t('wizardStep1')),
h('div', { className: 'cb-row' },
h('span', { className: 'cb-badge ' + (isSecure ? 'cb-badge-ok' : 'cb-badge-err') },
isSecure ? ('✓ ' + t('wizardSecureContextOk')) : ('✗ ' + t('wizardSecureContextBad'))
),
h('span', { className: 'cb-badge ' + (hasMediaDevices ? 'cb-badge-ok' : 'cb-badge-err') },
hasMediaDevices ? ('✓ ' + t('wizardMediaDevicesOk')) : ('✗ ' + t('wizardMediaDevicesBad'))
),
h('span', { className: 'cb-badge ' + (hasMediaRecorder ? 'cb-badge-ok' : 'cb-badge-err') },
hasMediaRecorder ? ('✓ ' + t('wizardMediaRecorderOk')) : ('✗ ' + t('wizardMediaRecorderBad'))
),
h('span', { className: 'cb-badge ' + (micPermission === 'granted' ? 'cb-badge-ok' : (micPermission === 'denied' ? 'cb-badge-err' : 'cb-badge-warn')) },
micPermission === 'granted' ? ('✓ ' + t('wizardMicPermissionOk')) : (micPermission === 'denied' ? ('✗ ' + t('wizardMicPermissionBad')) : ('· ' + t('wizardMicPermissionPrompt')))
),
),
h('div', { className: 'cb-field', style: { marginTop: '8px' } },
h('label', null, t('wizardMicLabel')),
h('div', { className: 'cb-row' },
h('select', {
value: selectedDev,
style: { flex: 1, minWidth: '240px' },
onChange: (e) => {
setSelectedDev(e.target.value)
if (isFn(setTop)) setTop('micDeviceId', e.target.value)
stopSignalTest()
},
},
h('option', { value: '' }, t('micDefault')),
devices.map((d) => h('option', { key: d.deviceId, value: d.deviceId }, d.label || (t('mic') + ' ' + d.deviceId.slice(0, 8) + '…')))
),
h('button', {
type: 'button',
className: 'cb-btn',
onClick: requestPermissionAndTestSignal,
}, t('wizardRequestMic')),
(isWindows && isPermDenied) ? h('a', {
href: 'ms-settings:privacy-microphone',
target: '_blank',
rel: 'noopener noreferrer',
className: 'cb-btn cb-btn-mini',
style: { marginLeft: '8px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center' },
}, '⚙ ' + t('wizardOpenWinMicSettings')) : null,
),
),
),
h('div', { className: 'dvs-card' },
h('div', { className: 'dvs-h' }, t('wizardStep2')),
h('div', { className: 'cb-row', style: { alignItems: 'center' } },
h('button', {
type: 'button',
className: 'cb-btn ' + (signalTesting ? 'cb-btn-danger' : 'cb-btn-primary'),
onClick: signalTesting ? stopSignalTest : requestPermissionAndTestSignal,
}, signalTesting ? t('wizardStopSignalCheck') : t('wizardStartSignalCheck')),
signalTesting ? h('span', { className: 'dvs-sub' }, t('wizardSignalTesting')) : null,
),
signalTesting ? h('div', { style: { marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' } },
h('div', {
style: {
height: '14px',
borderRadius: '7px',
background: 'var(--dsw-alias-bg-layer-1)',
border: '1px solid var(--dsw-alias-border-l1)',
overflow: 'hidden',
position: 'relative',
},
},
h('div', {
style: {
width: `${currentRms}%`,
height: '100%',
background: currentRms > 5 ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-dimmed)',
transition: 'width 0.05s linear',
},
}),
),
h('span', { className: currentRms > 5 ? 'dvs-ok' : 'dvs-sub' },
currentRms > 5
? t('wizardSignalOk').replace('{level}', currentRms)
: t('wizardSignalZero')
),
) : null,
),
h('div', { className: 'dvs-card' },
h('div', { className: 'dvs-h' }, t('wizardStep3')),
h('div', { className: 'cb-row' },
h('span', { className: 'dvs-sub' }, `${t('wizardProviderLabel')} ${activeProvider}`),
h('span', { className: 'cb-badge' }, `${t('wizardProcessingArea')} ${areaLabel}`),
),
h('div', { className: 'cb-row', style: { marginTop: '8px' } },
h('button', {
type: 'button',
className: 'cb-btn cb-btn-primary',
disabled: testingStt || micPermission === 'denied',
onClick: runSttTest,
}, testingStt
? (testCountdown > 0 ? t('wizardRecordingTest').replace('{left}', testCountdown) : t('wizardTranscribingTest'))
: t('wizardStartTestRecord')
),
),
testResult ? h('div', { style: { marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' } },
h('div', { className: 'dvs-ok' },
'✓ ' + t('wizardTestSuccess').replace('{latency}', testLatency || 0)
),
h('blockquote', {
style: {
margin: '4px 0 0 0',
padding: '8px 12px',
borderRadius: '6px',
background: 'var(--dsw-alias-bg-layer-3)',
borderLeft: '4px solid var(--dsw-alias-state-success-primary)',
color: 'var(--dsw-alias-label-primary)',
fontStyle: 'italic',
},
}, `“${testResult}”`),
) : null,
testError ? h('div', { className: 'cb-alert-err', style: { marginTop: '8px' } },
t('wizardTestFailed').replace('{error}', testError)
) : null,
),
nextStepHint ? h('div', { className: 'dvs-wait', style: { fontStyle: 'italic', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' } },
h('span', null, t('wizardNextStepHint').replace('{hint}', nextStepHint)),
(isWindows && isPermDenied) ? h('a', {
href: 'ms-settings:privacy-microphone',
target: '_blank',
rel: 'noopener noreferrer',
className: 'cb-btn cb-btn-mini',
style: { textDecoration: 'none', fontStyle: 'normal' },
}, '⚙ ' + t('wizardOpenWinMicSettings')) : null,
) : null,
h('div', { className: 'cb-row', style: { justifyContent: 'space-between', marginTop: '6px' } },
h('button', {
type: 'button',
className: 'cb-btn',
onClick: () => {
if (isFn(setTop)) setTop('wizardCompleted', true)
if (onClose) onClose()
},
}, t('wizardSkip')),
testResult ? h('button', {
type: 'button',
className: 'cb-btn cb-btn-primary',
onClick: () => {
if (isFn(setTop)) setTop('wizardCompleted', true)
if (onClose) onClose()
},
}, '✓ ' + t('wizardFinishSuccess')) : null,
),
)
}
function PluginCard(props) {
const page = !!(props && props.view === 'page')
const [open, setOpen] = React.useState(!!page)
const tt = (props && props.t) || t
const title = tt('title')
if (props && props.view === 'summary') {
return h('span', { className: 'dvo-pdesc' }, tt('cardHint'))
}
return h(ErrorBoundary, null,
h(page ? 'div' : 'li',
{ className: page ? 'dvo-ppage' : (open ? 'dvo-pcard dvo-pcardOpen' : 'dvo-pcard') },
h('button',
{
type: 'button', className: 'dvo-phead',
style: page ? { display: 'none' } : undefined,
'aria-expanded': page ? 'true' : (open ? 'true' : 'false'),
'aria-label': (open ? tt('collapse') : tt('expand')) + ': ' + title,
onClick: () => setOpen((v) => !v),
},
h('span', { className: 'dvo-pheadtext' },
h('span', { className: 'dvo-ptitle' }, title),
h('span', { className: 'dvo-pdesc' }, tt('cardHint')),
),
h('span', { className: 'dvo-pchev' }, chevronIcon()),
),
(page || open) ? h('div', { className: 'dvo-pbody dvo-settings-root' }, h(VoiceSection, props)) : null,
),
)
}
function registerSettings(ctx) {
ctx.effect(() => {
const offCss = installSettingsCss()
const offRow = ctx.slots.inject('plugins.row.config', () => ctx.slots.register(
{
name: 'plugins.row.config',
key: ROW_CONFIG_KEY,
locale: NS,
inject: () => ({ ctx: ctx }),
},
PluginCard,
))
const offLegacy = ctx.slots.inject('settings.plugin.item', () => ctx.slots.register(
{
name: 'settings.plugin.item',
key: NS,
locale: NS,
inject: () => ({ ctx: ctx }),
},
PluginCard,
))
return () => {
if (isFn(offCss)) offCss()
if (isFn(offRow)) offRow()
if (isFn(offLegacy)) offLegacy()
}
}, 'dsh-voice: settings card slots')
}
exports.inject = ['timer', 'slots', 'configForms', 'locale']
exports.apply = function apply(ctx) {
voice.disposed = false
const addLocale = (locale, dictionary) => {
try {
return ctx.locale.register(NS, locale, dictionary)
} catch (alreadyTaken) {
return () => {}
}
}
ctx.effect(() => {
const undo = [addLocale('en', en), addLocale('zh', zh)]
return () => { for (const off of undo) off() }
}, 'dsh-voice: locale dictionaries')
ctx.effect(() => {
return registerGlobalLifecycle()
}, 'dsh-voice: global lifecycle')
moduleT = ctx.locale.bind(NS)
ctx.effect(() => {
apiClient.getGlossary(workspaceKey()).then((r) => r.json()).then((data) => {
if (data && Array.isArray(data.words)) {
voice.workspaceGlossary = data.words
if (isFn(voice.notify)) voice.notify()
}
}).catch(() => 0)
return () => {}
}, 'dsh-voice: workspace glossary')
registerComposer(ctx)
registerSettings(ctx)
}
exports._test = {
voice,
keyLabel,
keyFromEvent,
hotkeyMatches,
isAllowedInEditable,
isHotkeyRelease,
extractContextKeywords,
DICTATION_MODES,
getDictationModeLabel,
cycleDictationMode,
resolveBrowserRecognitionLang,
VoiceSection,
FirstRunWizard,
cutPhrase,
sendAudio,
modeChain,
openMic,
startRecording,
cancelCurrent,
stopCurrent,
submitPending,
cancelPending,
keepPending,
initPendingPreview,
renderEditablePreviewPill,
editIcon,
sendIcon,
loadWebGpuWhisper,
isWebGpuSupported,
isWasmSupported,
isOfflineSupported,
waitStop,
currentLevel,
accentColor,
apiClient,
teardown,
installHotkey,
installHotkeys,
resolveHotkeys,
findHotkeyConflicts,
normalizeHotkeySpec,
hotkeyCaptureSpec,
formatSrtTime,
downloadTextFile,
noteCorrectionObservation,
flushCorrectionObservation,
disposeCorrectionLearner,
hold,
executeVoiceAction,
runSessionCommand,
settingsFromConfig,
useSensevoiceInstaller,
useMicTester,
VoiceButtons,
}
return module.exports
},
})
