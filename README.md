# 📦 @goodandready/dsh-voice

<div align="center">

<h3>Zero-Latency Streaming Dictation & Multi-Provider Voice Input for DeepSeek Harness</h3>

<p align="center">
  <a href="https://www.npmjs.com/package/@goodandready/dsh-voice"><img src="https://img.shields.io/npm/v/@goodandready/dsh-voice.svg?style=for-the-badge&color=6366f1&labelColor=1e1b4b" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=for-the-badge&color=10b981&labelColor=064e3b" alt="license"></a>
  <a href="https://github.com/topics/dsh-plugin"><img src="https://img.shields.io/badge/DSH-Plugin-8b5cf6.svg?style=for-the-badge&labelColor=2e1065" alt="DSH Plugin"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node-20%2B-f59e0b.svg?style=for-the-badge&labelColor=451a03" alt="Node version"></a>
</p>

<p align="center">
  <a href="https://goodandready.app/"><img src="https://img.shields.io/badge/All_Author_Projects-goodandready.app-ff4500.svg?style=for-the-badge&logo=rocket&logoColor=white&labelColor=1a1a2e" alt="All Author Projects"></a>
</p>

<p align="center">
  <a href="README.md"><b>🇬🇧 English</b></a> •
  <a href="README.ru.md"><b>🇷🇺 Русский</b></a> •
  <a href="README.zh.md"><b>🇨🇳 中文说明</b></a>
</p>

<table align="center">
  <tr>
    <td align="center">
      ⭐ <strong>If you like this plugin, please star it on GitHub</strong> — it shows me that the plugin is useful to you and motivates me to keep developing it.
      <br><br>
      🐛 <strong>If you find a bug or would like to request a feature</strong>, open a GitHub issue in any language — I will review your proposal and implement useful suggestions in a future plugin version.
    </td>
  </tr>
</table>

</div>

---

## Requirements
### Host compatibility
DSH host: 0.2.x, 0.3.x and 0.4.0-rc.x, including pre-releases — `engines.dsh: ">=0.2.1-rc.2 <0.3.0-0 || >=0.3.0-0 <0.4.0-0 || >=0.3.1-0 <0.4.0-0 || >=0.3.2-0 <0.4.0-0 || >=0.3.3-0 <0.4.0-0 || >=0.3.4-0 <0.4.0-0 || >=0.3.5-0 <0.4.0-0 || >=0.3.6-0 <0.4.0-0 || >=0.3.7-0 <0.4.0-0 || >=0.3.8-0 <0.4.0-0 || >=0.3.9-0 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0"`.

### Browser Microphone & Secure Context
Modern browsers require a **Secure Context** (`https://` or `http://localhost` / `http://127.0.0.1`) for microphone capture (`navigator.mediaDevices.getUserMedia`). When accessing DSH over a local network (e.g., `http://192.168.1.x:3080` via `dsh-lanmode`), browsers will block microphone access by default. Serve DSH behind an HTTPS reverse proxy or configure browser security flags (`chrome://flags/#unsafely-treat-insecure-origin-as-secure`) for LAN IP access.

## ⚡ Overview

**`dsh-voice`** brings voice superpowers to the **DeepSeek Harness** Web UI. Whether you need hands-free real-time streaming dictation segmented on natural breath pauses or crisp voice notes with keyboard/mouse Push-to-Talk gestures, `dsh-voice` ensures your audio is never lost thanks to **automatic multi-provider fallback chains**.

```mermaid
graph LR
    subgraph Client [Browser Web UI]
        Mic[🎙️ Dictation Mic] -->|VAD Cut on Pause| Stream[Audio Chunks]
        Wave[🌊 Voice Message] -->|Hold / Release| PTT[Push-to-Talk]
    end

    subgraph Host [DSH Host Backend]
        Stream --> FFMPEG[ffmpeg 16kHz Transcoder]
        PTT --> FFMPEG
        FFMPEG --> Chain{Fallback Chain}
        
        Chain -->|1st Priority| P1[Deepgram / Nova-2]
        Chain -.->|On Rate Limit / 429| P2[Groq / Whisper Turbo]
        Chain -.->|On Failure| P3[Local whisper.cpp / Offline]
    end

    subgraph Output [Target]
        P1 --> Composer[💬 Web Composer / Chat]
        P2 --> Composer
        P3 --> Composer
    end

    style Client fill:#1e1e2e,stroke:#89b4fa,stroke-width:2px,color:#cdd6f4
    style Host fill:#181825,stroke:#cba6f7,stroke-width:2px,color:#cdd6f4
    style Output fill:#11111b,stroke:#a6e3a1,stroke-width:2px,color:#cdd6f4
```

---

## Visual verification

![Visual verification](media/visual-verification.png)

Real UI of `@goodandready/dsh-voice` 0.10.21 in isolated DSH 0.4.0-rc.1 (Light theme): Voice Productivity Stats summary with Reset and Productivity stats collection opt-in in the R10 candidate after saving.

---

## 📝 What's New in 0.10.21
- 📊 **Voice Productivity Stats (#508)**: `lib/stats.js` aggregates successful STT diagnostics into `today`, `last7Days`, and `allTime` blocks with `totalWords`, `totalSessions`, `totalAudioSec`, `avgWpm`, `fillersRemovedCount`, and `estimatedTimeSavedMin` (baseline `typingWpmBaseline`, default 40 WPM). Counters persist atomically with `0600` permissions in `$DSH_HOME/state/dsh-voice/productivity.json` (numbers and date buckets only — no transcript text, paths or PII) and survive restarts; collection can be disabled with `productivityStatsEnabled: false`.
- 🧹 **Filler counting**: `cleanFillerWordsWithStats`/`countFillersRemoved` in `lib/normalize.js` count removed filler words while keeping `cleanFillerWords` behavior; non-verbatim host transcriptions clean fillers and record the count in diagnostics (TTS and benchmark diagnostics are excluded).
- 📈 **API & settings card**: `GET /dsh-voice/status` returns the numeric `productivity` block plus `productivityStatsEnabled` and `typingWpmBaseline`; trusted `POST /dsh-voice/productivity/reset` clears the file; the settings dashboard shows a compact Productivity summary and a Reset button.
- 🛠️ **Audit fixes (#588–#592)**: diagnostics export honors configured baseline/disabled flag; live WebSocket cloud and fallback finals clean/count fillers and record productivity; ProductivityCard effect returns undefined; tracker collection flag syncs from live config on start/settings changes; old daily buckets (>31 days) are pruned while totals remain.
- 🪟 **Windows local daemon launch (#26)**: `shellQuote` is platform-aware (PowerShell `''` vs POSIX `'\''`), `shellCommandPrefix` adds the PowerShell call operator `& ` on win32, and shared builders generate both Whisper (`whisper-server.exe`) and SenseVoice (`sherpa-onnx-offline-http-server.exe`) commands while Linux/macOS keep POSIX quoting without `&`.

## 📝 What's New in 0.10.20
- 🔊 **Two-way voice mode (#482)**: `POST /dsh-voice/tts` adds a fallback `ttsChain` — `browser-speech` (`window.speechSynthesis`) works out of the box, plus local `piper`/`kokoro` (`ttsBaseUrl` OpenAI-compatible `/audio/speech`), cloud `openai-tts`, `deepgram-aura` and custom `ttsProviders`. Text is cleaned of markdown and long code blocks (code block omitted), PII is redacted before cloud TTS, `localOnly` blocks cloud providers, and cloud cost is priced and charged to `dailyBudgetUsd`; the client adds a Speak button, `ttsAutoSpeak` toggle and barge-in (`dsh:tts:cancel`) that instantly stops speech when VAD hears the user and starts recording.
- ⌨️ **External trigger endpoint (#502)**: opt-in `externalTriggerEnabled` (default false) enables strictly loopback `POST /dsh-voice/trigger` (`toggle`, `start`, `stop`, `cancel`, `cycle_mode`, optional `mode`) requiring `x-dsh-voice-token` or a session cookie; SSE `/dsh-voice/events` wakes the active/focused tab, and only one active tab handles each trigger. Works with OS hotkeys, Stream Deck and USB pedals:
  ```bash
  TOKEN=$(curl -s http://127.0.0.1:3000/dsh-voice/status | jq -r .sessionToken)
  curl -s -X POST http://127.0.0.1:3000/dsh-voice/trigger \
    -H "Content-Type: application/json" -H "X-DSH-Voice-Token: $TOKEN" \
    -d '{"action":"toggle"}'
  ```
  - **AutoHotkey (Windows)**: `^!v::Run, curl.exe -s -X POST http://127.0.0.1:3000/dsh-voice/trigger -H "Content-Type: application/json" -H "X-DSH-Voice-Token: <TOKEN>" -d "{\"action\":\"toggle\"}"`
  - **macOS Shortcuts**: add a "Run Shell Script" action with the `curl` command above (`start`/`stop` for push-to-talk) and assign a keyboard shortcut.
  - **Linux xbindkeys** (`~/.xbindkeysrc`): `"curl -s -X POST http://127.0.0.1:3000/dsh-voice/trigger -H 'Content-Type: application/json' -H 'X-DSH-Voice-Token: <TOKEN>' -d '{\"action\":\"toggle\"}'"` + `Alt+v`.
- 🗂️ **Portable config profiles & presets (#499)**: `GET /dsh-voice/config/export` produces versioned JSON (`schemaVersion: 1`) with secrets, key env names, absolute paths and local URLs stripped (`?includeLocalUrls=1` loopback-only opt-in); `POST /dsh-voice/config/import` supports `dryRun` diff preview, `merge` (keeps existing dictionaries/macros/hotkeys) and `replace`, validates via BaseConfig, enforces 256 KB limit, rejects prototype pollution, and requires loopback for sensitive fields. UI adds Export/Import and 3 one-click presets: **Privacy Local-Only**, **Fast Cloud Dev**, **Meeting & Notes**.
- 🛠️ **Audit fixes (#580–#584)**: remote `piper`/`kokoro` endpoints are treated as cloud for `localOnly`, `redactPII` and budget; config import validates top-level and wrapped `schemaVersion`; merge preserves `dictationPrompts` and `vocabulary`; trigger SSE clients/ping timers close on dispose; TTS provider fetches abort after 30 s and fall back.

## 📝 What's New in 0.10.19
- 🌐 **Live Translate & code-switching (#487)**: `translateTo` (`off|en|ru|zh`) plus per-request override. Native STT translate is used when available (local whisper `translate=true`, Groq/OpenAI-compatible `/audio/translations`) and an LLM post-translate fallback preserves technical terms, `camelCase`/`snake_case` identifiers and `jargonDictionary`; `redactPII` runs before remote translation, `localOnly` allows only local Whisper/loopback LLM, `verbatim` keeps the original; composer toggle (`RU→EN`), settings select and `hotkeys[]` `translate` action.
- ⚡ **Macro sandbox & named slots (#491)**: macro triggers can use named `{slot}` placeholders (ReDoS-safe bounded matching), built-ins `{date}`, `{time}`, `{mode}`, optional `autoSend` (default false, destructive slash commands ask confirmation), `testVoiceMacros` trace; settings adds live "Test phrase" sandbox, 4 one-click presets and an autoSend checkbox.
- 🔍 **Low-confidence word highlighting (#495)**: Deepgram/Whisper confidence words normalized to `lowConfidenceWords` by `confidenceThreshold` (default 0.65) and redacted under `redactPII`; editable preview underlines uncertain words with a dashed theme-variable border, shows confidence on hover and opens quick edit on click; providers without confidence show no warnings.
- 🛠️ **Audit fixes (#572–#576)**: linear ReDoS-safe macro slot matcher; verbatim disables native translate; non-native presets keep `/audio/transcriptions`; multi-chunk words/translated aggregated with offsets; macro autoSend falls back to `voice.inputActions` for submit.

## 📝 What's New in 0.10.18
- 💤 **Idle Sleep for local daemons (#493)**: `daemonIdleTimeoutMin` (0 off, 5–240) puts idle whisper/SenseVoice daemons into a `SLEEPING` state and stops them safely (SIGTERM → SIGKILL) while active transcriptions block sleep; the next request wakes the daemon transparently, `/dsh-voice/status` exposes daemon states, `POST /dsh-voice/daemon/sleep` and `/wake` control them manually, and the status card shows Sleeping/Waking.
- 🖥️ **Hardware Auto-Advisor (#489)**: `lib/hardware-advisor.js` reports cached `arch/cores/ramGb/accelerator` (CUDA via 1s `nvidia-smi` timeout, Apple Silicon Metal, CPU fallback) without host identifiers; `GET /dsh-voice/models` returns `hardwareSummary` and per-model `recommended|compatible|heavy|insufficient_ram` + estimated RTF; Model Manager shows a Recommended badge and RAM warnings.
- 🩺 **One-Click Self-Check (#500)**: `POST /dsh-voice/self-check` checks ffmpeg, local daemons/models, provider keys for active chains, `localOnly` conflicts, daily budget and state-directory writability in under 5 seconds with safe codes/hints and no secrets or absolute paths; settings adds "Check everything" combining browser microphone/WebAudio checks with a copyable checklist.
- 🎯 **Accuracy Benchmark WER/CER (#506)**: `lib/wer.js` (RU/EN normalization + Levenshtein) and `POST /dsh-voice/benchmark/accuracy` compare up to 6 providers while respecting `localOnly`, audio limits and `dailyBudgetUsd` with recorded cost; settings adds a reference phrase with 3 presets, a 5-second recording comparison and a Provider / WER % / Latency / Cost table.
- 🛠️ **Audit fixes (#564–#568)**: local streaming wakes sleeping daemons before the first interim; self-check clears its timers and cancels late work after timeout; hardware advisor uses available RAM (`freemem`) for recommendations; sleep refuses external unowned daemons; installer hardwareSummary/recommendation covered by tests.

## 📝 What's New in 0.10.17
- 🎙️ **Audio Vault & Retry (#481)**: recent recordings stay locally in browser IndexedDB (`audioVaultEnabled`, `audioVaultLimit` 1–20, `audioVaultTtlHours`, 25 MB rotation); failed transcriptions show a Retry badge with provider and dictation-mode override, and the Audio Vault section offers Play, Retry and Clear all; re-sends respect `localOnly`, budget and `redactPII`.
- 📥 **Voice Inbox watch folder (#496)**: `inboxEnabled` + loopback-only `inboxDir`; top-level audio files are validated by `audio-guard` (symlinks/non-audio skipped), processed sequentially, saved as `.transcript.md|.srt|.txt` next to the source, and tracked in `$DSH_HOME/state/dsh-voice/inbox-state.json`; `GET /dsh-voice/inbox/status`, `POST /dsh-voice/inbox/scan`; respects `localOnly` and `dailyBudgetUsd`.
- 🧾 **Meeting notes (#486)**: `summarize: meeting|brief|off` on `POST /dsh-voice/transcribe` and `transcribe_audio`, plus `POST /dsh-voice/meeting-notes`; structured Markdown (Summary, Decisions, Action items, Open questions & risks, Key timestamps) with map-reduce for long transcripts, PII redaction before remote LLMs, and a loopback `polishBaseUrl` requirement under `localOnly`; file preview gains Transcript/Protocol tabs with Copy and Insert.
- 📱 **Phone microphone (LAN companion) (#484)**: `companionEnabled` (default false) enables loopback-only pairing (`POST /dsh-voice/companion/pair`, 2-minute one-time token + QR), exchange for an audio-only companion session (`POST /dsh-voice/companion/exchange`, 30-min idle TTL), mobile push-to-talk page `/dsh-voice/companion`, WebSocket streaming into the desktop composer via SSE `/dsh-voice/companion/events`, and revoke (`POST /dsh-voice/companion/revoke`). Companion tokens have no access to config/admin routes; mobile capture needs HTTPS (local TLS/reverse proxy) or localhost.

## ✨ Key Features
- 🎙️ **5 Dictation Post-Processing Modes (#264, #346)**: Verbatim (0 LLM calls, raw STT), Clean text (punctuation & filler removal), Agent task (structured problem/goals/criteria), Bug report (structured problem/repro steps/expected), and Note (key thoughts & actions). Customizable prompt templates with 1-click default restore.
- ⚡ **Dynamic Context-Aware Lexicon Boosting (#167)**: Gathers technical identifiers, code tokens, and vocabulary from composer drafts, recent chat history, and open code blocks, passing them as hints to Deepgram (`&keywords=...`), Groq, local-whisper, and SenseVoice.
- 🎯 **Voice Action Macros (#167)**: User-defined spoken trigger phrases (e.g. "review code", "run tests") expand into structured prompt templates with `{text}` argument replacement.

* 🎙️ **Streaming Dictation with VAD**: Speech is automatically sliced at natural pauses (`vadSilenceMs`, default 700ms) and typed into the composer in real time.
* 🌊 **Voice Notes with Cancel Window**: Record your thought and have it automatically dispatched to the agent after a safety countdown (`autoSendMs`, default 4000ms).
* 🎮 **Tactile Push-to-Talk**:
  * **Mouse**: Hold the wave button — releasing sends the message; dragging pointer away discards.
  * **Keyboard**: Hold <kbd>Ctrl</kbd> (or custom hotkey) for hands-free speaking; press <kbd>Esc</kbd> to cancel.
* ⚡ **Live In-Browser Captions (`browser`)**: Web Speech API speech-to-text with real-time floating captions as you speak (Note: standard browser recognition typically streams audio to vendor servers like Google in Chrome; for true 100% offline privacy, use local `whisper` or `sensevoice`).
* 🛡️ **Ironclad Multi-Provider Fallbacks**: If your primary cloud provider runs out of credits or hits a 429 rate limit, requests seamlessly fail over down the chain.
* 🧠 **Context Glossary Injection**: Automatically extracts code variables and identifiers from your composer draft to steer STT model accuracy on technical jargon.
* 🎵 **Embedded Audio Player**: Preview, scrubber, and playback of your recorded voice message directly in chat and the composer dock.
* 🔇 **Hardware Noise Suppression Toggle**: Configurable in settings to toggle browser-level noise suppression, echo cancellation, and auto gain control.
* 📊 **Provider Latency & Health Dashboard**: Live visual telemetry of provider latency (ms), success rates, and errors directly within the settings UI.
* 🔒 **Zero API Key Leakage**: Keys are resolved on the host via `ctx.credentials` (`credentialRef`) and never transmitted to browser clients.
* 🖥️ **Offline Local Whisper Server**: Automatically boots and manages [whisper.cpp](https://github.com/ggerganov/whisper.cpp) (`whisper-server`) with on-the-fly `ffmpeg` transcode.
* ⚡ **SenseVoice-ONNX / Sherpa-ONNX** *(0.8.11, updated 0.8.32)*: Ultra-fast (~50–100ms) non-autoregressive local STT engine with 1-click automatic model installation to `~/.dsh/models/sensevoice`.
* 🎙️ **Gated Turn-Taking & Echo Prevention** *(0.8.32)*: Automatically mutes the mic while the assistant is speaking (`dsh:tts:start`/`stop`) and supports speech-triggered Barge-In.
* 👻 **Live Ghost Interim Preview** *(0.8.32)*: Visual real-time preview of spoken words before final chunk transcription.
* ⏱️ **SVG Silence Ring Timer** *(0.8.32)*: Circular animated countdown indicator in the composer dock during the pending message delay.
* 🗣️ **Hands-free Voice Actions** *(0.8.32)*: Spoken commands ("send", "cancel", "clear", "new line") trigger UI actions directly.
* 🧩 **Structured Prompt Voice Selection** *(0.8.32)*: Spoken options automatically select buttons in interactive assistant choice prompts.
* 📖 **Developer Lexicon & IT Jargon Correction** *(0.8.32)*: Phonetic normalization for developer slang (GitHub, Docker, Kubernetes, pnpm) with customizable settings dictionary.
* 🌊 **Liquid Wave & Dynamic Orb Visualizer** *(0.8.12)*: Smooth animated audio visualization in the recording pill with real-time mic volume reactivity. Switch between organic multi-layer liquid waves, pulsating radiant orb, classic bars, or off.
* ☁️ **Cloud Live Streaming (#453)** *(0.10.10)*: `cloudStreaming` holds one Deepgram Live WebSocket per dictation session — interim and final text come from the same connection (the API key travels in the WebSocket subprotocol, never in the URL) and the host falls back to the regular HTTP chunk path on any error. `cloudStreamingProvider: auto | deepgram`; disabled by `localOnly` and honours `deepgramBaseUrl` for proxies/gateways.
* 🎧 **Local Incremental Streaming (#457)** *(0.10.10)*: `localStreaming` re-transcribes the growing audio buffer in windows every `localStreamIntervalMs` (default 700 ms, 250–5000) on the alive local `local-whisper` / `sensevoice` engines and pushes interim text without touching the cloud; the final pass stays the regular HTTP transcription.
* 📄 **File Transcription with Diarization & Export (#454)** *(0.10.10)*: the composer “Transcribe file” button sends an audio/video file to `/dsh-voice/transcribe` with `diarize: true` (Deepgram `utterances`), shows speaker + time segments (jargon dictionary applied) and can insert them or download `.srt` / Markdown generated on the host.
* ✍️ **Correction Learner (#455)** *(0.10.10)*: single-word fixes made to inserted dictation are counted locally (`$DSH_HOME/state/dsh-voice/learning.json`, default `~/.dsh`, threshold 3) and offered in settings as dictionary additions (`learnFromEdits`, `jargonDictionary`).
* ⌨️ **Multiple Push-to-Talk Keys (#456)** *(0.10.10)*: `hotkeys: [{action: dictation|message, hotkey, mode: hold|toggle}]` with a capture editor and conflict warnings; the legacy single `hotkey` still acts as one `message/hold` binding.
* 🔁 **Polish Diff & Edit Commands (#497)**: voice messages show Raw/Polished tabs with an optional word-diff view; dictation keeps a `Polished ⇄ Raw` chip with undo preserved. Say “delete last sentence”, “clear input” or “use raw text” as a standalone command to edit the draft.
* 🧵 **Cohesion Across Pauses (#503)**: `sessionCohesion` and `cohesionWindowSec` pass the last sentences of the current dictation session into the next STT/polish request and remove duplicated boundary words; cloud requests redact secrets/PII.
* 📎 **Active File Context (#507)**: in `bug`/`task` modes, `attachActiveFileContext` (off by default) attaches a relative active file path and up to 500 selected characters to the polish prompt; the recording pill shows a removable badge and cloud prompts are redacted.
* 🧠 **Correction Learning v2 (#477)**: learns 1–3 word phrase fixes (PII/stop-word filtered), suggests them with an inline auto-hiding `Remember: X → Y? [Yes] [No]` chip when `learningThreshold` is reached, and supports bulk accept/dismiss/reset/export on `/dsh-voice/learning`.
* 📚 **Project Glossary & Profiles (#483)**: `projectGlossary` indexes manifest scripts/dependencies, README headings/code and top-level `src`/`lib` modules safely (cache, symlink protection, redaction) with per-workspace language/mode/customPrompt/extraTerms profiles; settings show term count and refresh.
* 🔎 **Voice Notes Search (#492)**: opt-in `enableVoiceNotesSearch` persists local notes/drafts (atomic 0600) and exposes read-only `search_voice_notes` with date/mode/query filters, PII redaction and a 4000-char output cap.
* 🤖 **Agent tool**: `search_voice_notes(query?, sinceDays?, mode?, limit?)` returns redacted local note snippets only when `enableVoiceNotesSearch` is enabled.
* 🎞 **Video audio extraction (#501)**: `allowVideoExtraction` (default true) extracts mono 16 kHz audio from MP4/MKV/MOV with ffmpeg `-vn`, bounded by `maxAudioDurationSec`; videos without audio return structured `NO_AUDIO_STREAM`.
* ✂️ **Long-audio chunking (#480)**: audio over `chunkDurationSec` (default 600 s) or 20 MB is split near ffmpeg-detected silence with temp cleanup, shifted SRT/Markdown timestamps, `chunksCount`, and `transcribe_audio(diarize, format)` support.
* 🗣 **Local offline diarization & speaker rename (#485)**: pinned diarization-segmentation/embedding models in Model Manager; missing models degrade with `diarizationHint`; speaker names map across SRT/Markdown/plain and the file preview panel.
* 🎙 **Local Silero VAD ONNX & Web Worker (#478)**: Model Manager installs `silero-vad-v5` and the onnxruntime-web runtime assets (pinned SHA-256); the host serves them at `/dsh-voice/vad/model` and `/dsh-voice/vad/runtime/*`; inference runs in a Web Worker and works offline under `localOnly`, falling back to the RMS/ZCR heuristic when assets are missing.
* 🔇 **RNNoise WASM & microphone check (#490)**: `noiseSuppressionMode` (`browser`, `rnnoise`, `off`; legacy `noiseSuppression` boolean still honoured); RNNoise runs in an AudioWorklet with browser fallback, and Hardware settings include a 3-second microphone check showing dBFS levels, a verdict and a suggested noise gate.
* 🖥 **Tab audio capture (#505)**: enable `tabCaptureEnabled` to show a capture button that records a browser tab (optionally mixed with the microphone), transcribes in chunks, shows a live transcript panel and exports Markdown/SRT.
* 🗣 **Spoken formatting commands (#504)**: `spokenFormatting` turns phrases like “new line”, “new paragraph”, “bullet point”, “heading”, “open code block” (RU/EN) into Markdown before polish; verbatim mode and ordinary sentences are unaffected.
* 🧠 **Adaptive routing & circuit breaker (#479)**: `adaptiveRouting: off | circuit-breaker | latency`; OPEN providers cool down 30s→60s→300s, config errors stay locked until reset, latency sorting never crosses privacy classes, and the dashboard shows pause badges with Reset (`POST /dsh-voice/providers/reset-circuit`).
* 🔄 **Multi-provider cloud live streaming (#488)**: `cloudStreamingProvider: auto | deepgram | openai | custom` with Deepgram, OpenAI Realtime (PCM16) and validated custom WS adapters; API keys travel only in subprotocols, and a WS failure falls back to the HTTP chain without losing the phrase.
* 🪄 **Two-pass dictation (#494)**: `twoPassRefine` shows a live draft during speech and replaces it with the accurate `refineChain` result on pause; manual edits are kept with an “Apply refined text” button, and cancel restores the base draft.
* 💰 **Monthly budget & soft downgrade (#498)**: `monthlyBudgetUsd`, `budgetWarnPercent`, `budgetFallbackMode` (`block` / `local-only` / `warn`), persisted monthly aggregation (0600), forecast in `/dsh-voice/status`, dashboard budget lines and a local-only downgrade notice.

---

## 📝 Architecture & Features (0.9.x)

10-point feature epic & SenseVoice 1-Click Installer (Issue #129):

| Area | Feature | Description |
|------|---------|-------------|
| Local ASR | **1-Click SenseVoice-Small** | Automated download and extraction of `model.int8.onnx` and `tokens.txt` directly to `~/.dsh/models/sensevoice` via host loopback endpoint. |
| Turn-Taking | **Gated Mode** | Microphone input is muted when assistant audio starts (`dsh:tts:start`) and unmuted on `dsh:tts:stop`, eliminating acoustic feedback. |
| Interruption | **Barge-In** | Speaking immediately signals assistant TTS to pause and abort current speech playback. |
| Feedback | **Ghost Interim Preview** | Semi-transparent live text preview in composer pill during recognition before sentence finalizing. |
| Countdown | **SVG Silence Ring** | Circular SVG progress ring visually ticking down pending auto-send delay. |
| Control | **Hands-free Actions** | Spoken control words ("send", "cancel", "clear", "new line") trigger actions instead of becoming message text. |
| Prompts | **Structured Prompts** | Spoken replies automatically match and submit options in active harness interactive prompts. |
| Vocabulary | **IT Jargon Normalizer** | Auto-corrects spoken developer slang to canonical spelling (GitHub, Docker, Kubernetes, etc.) with custom dictionary in Settings. |
| Configuration | **Individual Toggles** | Dedicated switches for every enhancement in Settings card with native `--dsw-alias-*` token styling. |

---

## 📝 What's New in 0.8.19

Quality batch after the v0.8.18 review (Gitea #79–#87, PR #88):

| Area | Change |
|------|--------|
| Settings placeholders | Model/path hints resolve through locale at **render time** — no frozen i18n keys (#79) |
| Model field hints | `whisperModel` / `sensevoiceModel` show path-to-model copy, not binary-autostart hints (#82) |
| Visualizer | Liquid wave / dynamic orb read **DSH theme tokens** instead of hardcoded hex (#80) |
| Style isolation | Injected CSS uses `data-dsh-plugin="dsh-voice"` so neighbour HMR cleanup cannot strip styles (#81) |
| Source language | Code comments, errors, and tests are English; EN edit-command phrases added. Spoken RU STT patterns remain for recognition (#86) |
| Locales | **Changed:** the full inline `ru` dictionary was removed. English is the only bundled locale. Install the translation plugin for Russian UI (#85) |
| Client source | Browser client is built from ordered `lib/client-src/*.js` fragments via `npm run build:client` (#87) |
| Process docs | Standardized internal project documentation and test suites (#83) |

> [!IMPORTANT]
> **v0.8.19 locale behavior:** without a translation plugin the Web UI stays in English. Session/edit **spoken** command phrases still match Russian speech for STT where documented; interface labels do not ship a second dictionary.

---

## 🎮 Four Ways to Speak

| Mode | Gesture / Trigger | Behavior |
|---|---|---|
| **Dictation** | Click <kbd>🎙️ Mic</kbd> | Speech is sliced on pauses (`vadSilenceMs`) and typed live into composer |
| **Voice Message** | Click <kbd>🌊 Wave</kbd> | Records until stopped, then sends after cancel window (`autoSendMs`) |
| **Mouse PTT** | Hold <kbd>🌊 Wave</kbd> | Records while held; release sends message, drag off button to discard |
| **Keyboard PTT** | Hold <kbd>Ctrl</kbd> | Hands-free recording; release sends message, press <kbd>Esc</kbd> to discard |

> [!TIP]
> You can customize the keyboard modifier in settings (`hotkey`: `Control`, `Alt`, `Shift`, or any `KeyboardEvent.code`).

---

## 🛠️ Supported Providers Matrix

| Provider Key | Service Backend | Default Model | Credential Ref | Features & Notes |
|---|---|---|---|---|
| `browser-webgpu` | In-Browser WebGPU/WASM Whisper | `onnx-community/whisper-tiny` | *None* | 100% private offline client-side GPU transcription; falls back to server chain |
| `browser` | Web Speech API | Native Browser | *None* | Zero latency, floating live captions in Chrome (vendor server-based; not offline) |
| `deepgram` | Deepgram API | `nova-2` | `DEEPGRAM_API_KEY` | Ultra-fast cloud transcription |
| `groq` | Groq Whisper | `whisper-large-v3-turbo` | `GROQ_API_KEY` | Near-instant inference speed |
| `hf` | HuggingFace Inference | `openai/whisper-large-v3` | `HF_TOKEN` | High-accuracy open Whisper |
| `local-whisper` | Local whisper.cpp | Server defined | *None* | 100% private, offline, no internet needed |
| `sensevoice` | SenseVoice-ONNX / Sherpa-ONNX | `SenseVoiceSmall` | *None* | Ultra-fast (~50ms) local STT; supports Rockchip RK3588 NPU (rknpu), OpenVINO, CUDA |

### 🚀 Ready-Made Presets (Plug & Play)

Just specify the name in your fallback chain and add the corresponding API key:
* `openai` (`whisper-1`) → `OPENAI_API_KEY`
* `siliconflow` (`SenseVoiceSmall`) → `SILICONFLOW_API_KEY`
* `mistral` (`voxtral-mini-latest`) → `MISTRAL_API_KEY`
* `openrouter` (`google/gemini-2.5-flash`) → `OPENROUTER_API_KEY`
* `deepinfra` (`whisper-large-v3-turbo`) → `DEEPINFRA_API_KEY`
* `fireworks` (`whisper-v3-turbo`) → `FIREWORKS_API_KEY`

---

## 🔐 Privacy, Cost & Local Models (0.10.0)

- **Provider privacy badges** — every fallback row is marked `local`, `browser`, `cloud`, or `custom`. A cloud warning appears in the chain editor and in the recording pill whenever audio can leave the host.
- **Secret & PII redaction** — with `redactPII` (default on), API keys, tokens, e-mail addresses and Luhn-valid card numbers become `[secret]`, `[email]`, `[card]` before transcript text or STT prompts reach a cloud endpoint or the harness LLM. Loopback polish endpoints receive raw text. Counts go to `$DSH_HOME/state/dsh-voice/redactions.jsonl` (default `~/.dsh`); raw values are never stored.
- **Cost & failover dashboard** — `costTracking` (default on) estimates cloud STT cost per request from audio duration and a built-in price table. The provider dashboard shows total/recent cost, per-provider cost, and the last failover attempts with reasons.
- **Local Model Manager** — one catalog for whisper.cpp `ggml` tiny/base/small, SenseVoice-Small and Whisper Large-v3-Turbo. Every entry has a pinned SHA-256; downloads resume from `.part` files, fall back to a mirror, and show disk usage. Install, activate, or remove a model from the settings card; activation sets `whisperModel`/`sensevoiceModel` and starts the daemon.
- **Real Silero VAD** — the default `vadEngine: "silero"` runs Silero VAD v5 through `onnxruntime-web` (512-sample frames at 16 kHz, resampled from the analyser). If WebAssembly, the runtime or the model is unavailable, the RMS/ZCR heuristic is used transparently. `vadEngine` also accepts `"heuristic"` and `"amplitude"`.
- **Network note** — the first Silero use downloads the runtime and model from jsDelivr; set `vadModelUrl` to a self-hosted ONNX model for offline deployments. VAD never uploads audio. Cloud STT and polish calls happen only through the providers you configure.
- **Local-only mode** — `localOnly` filters both chains to the local engines: `local-whisper`, `sensevoice`, and `browser-webgpu`. Cloud and custom providers are skipped; when no local engine remains, the request is rejected instead of silently going to the cloud.
- **LAN access** — `GET /dsh-voice/status` issues the session token only to loopback callers. Direct non-loopback callers must present a valid `x-dsh-voice-token` for mutations and WebSocket streaming; the supported `dsh-lanmode` bridge reaches the host over loopback.

## 🧠 Voice Actions, Glossary & Budgets (0.10.4)

- **Voice drafts** — say “create issue: …”, “commit message: …”, “checklist …”, or “bug: …” (RU/EN/ZH) and the LLM inserts an editable Markdown draft into the composer.
- **Voice text editing** — select text and say “shorter”, “formal”, “translate to English”, or “translate to Russian”; the selection is rewritten through `/dsh-voice/edit` (native undo works).
- **Workspace glossary** — terms from the current draft/session are stored per project and reused in STT prompts. Disable with `workspaceGlossary`.
- **Audio preprocessing** — browser high-pass/low-pass plus compressor, and ffmpeg loudnorm for local WAV. Toggles: `audioPreprocess`, `audioCompressor`, `audioNormalize`.
- **Cloud interim streaming** — `cloudInterim` lets cloud providers produce interim previews when no local engine is alive; `cloudInterimIntervalMs` throttles it.
- **Reliability controls** — `circuitBreaker` skips repeatedly failing providers for a cooldown; `dailyBudgetUsd` stops cloud providers when today’s estimated spend reaches the cap (local/browser keep working).

## 📦 Quick Installation

```bash
dsh plugin --profile web add @goodandready/dsh-voice
```

> [!IMPORTANT]
> Restart DSH Web UI after installation (`systemctl --user restart dsh-web`) and refresh your browser tab.

---

## ⚙️ Configuration

Open **Settings → Plugins → Plugin settings → Voice** in the Web UI:

```yaml
- id: dsh-voice
  config:
    dictation:
      language: "" # auto-detect by default; or specify "en", "ru", "zh", etc.
      vadSilenceMs: 700
      chain:
        - provider: deepgram
        - provider: groq
        - provider: local-whisper
    message:
      language: "" # auto-detect by default; or specify "en", "ru", "zh", etc.
      autoSendMs: 4000
      chain:
        - provider: openai
        - provider: local-whisper
    hotkey: Control
    autoStart: true
    whisperModel: /models/ggml-medium-q8_0.bin
    # Composer button visibility toggles (default: true)
    showDictationModeButton: true # Mode selector pill ([Clean], [Task], [Bug], [Note], [Verbatim])
    showDictationButton: true     # Voice typing / mic button
    showMessageButton: true       # Voice note / message button
    # 0.10.10 feature block
    cloudStreaming: false         # Deepgram live WebSocket stream (interim + final from one connection)
    cloudStreamingProvider: auto  # auto | deepgram
    localStreaming: false         # incremental local interim text from local engines
    localStreamIntervalMs: 700    # 250..5000 ms
    learnFromEdits: true          # learn frequent term fixes from edits, suggest dictionary additions
    hotkeys: []                   # [{ action: dictation|message, hotkey: "Control+Space", mode: hold|toggle }]
    sessionCohesion: true         # carry the last sentences into the next chunk for continuity
    cohesionWindowSec: 30         # reset cohesion context after 30 s without dictation
    attachActiveFileContext: false # bug/task: attach relative file path + up to 500 selected characters
    learningThreshold: 3          # repeated edits before suggesting a learned 1-3 word replacement
    projectGlossary: true         # index terms from the active workspace manifests/README/src/lib
    maxProjectTerms: 80           # maximum extracted project terms
    enableVoiceNotesSearch: false # opt-in local note history + read-only search_voice_notes tool
    allowVideoExtraction: true    # extract audio from MP4/MKV/MOV via ffmpeg
    maxAudioDurationSec: 7200     # maximum audio/video duration processed
    chunkDurationSec: 600         # long-audio chunk target near silence
```

> **Composer button visibility (#326, #328)**:
> The `showDictationModeButton`, `showDictationButton`, and `showMessageButton` settings allow independently toggling the visibility of voice action buttons in the composer area (`conversation.input.right`).
> - When a button is disabled, it is cleanly removed from the interface across both current and newly opened chat tabs.
> - When all three buttons are disabled, the container returns `null` and unmounts with zero DOM footprint.
> - Settings persist reliably across application restarts in both Desktop and Web profiles (saved in `cordis.patch.yml`).
> - Underlying voice functionality (including keyboard push-to-talk with `hotkey: Control`, Silero VAD, and STT pipelines) remains fully active.
> - Primary navigation buttons (`Remote`, `Tasks`, `Kanban`, `Scheduled Tasks`) belong to separate core slots and remain completely unaffected.

> **Note on language handling**: Setting `language: ""` (default) allows providers to auto-detect the spoken language. Spoken numeral normalization (`wordsToDigits`) and standard Russian tech slang correction (`DEFAULT_JARGON_DICTIONARY`) activate conditionally only when Russian is selected or auto-detected in the transcript, ensuring non-Russian speech is never distorted.

---

## 🤖 Agent Tool & HTTP API

### Agent Tool (`transcribe_audio`)
Registers `transcribe_audio(file_path, language?)` in `ctx.tools`, allowing agents to analyze audio files, interview recordings, and voice notes directly from disk. Path containment is strictly enforced against the configured `allowedAudioDirs`, `~/.dsh`, and the system `tmpdir` (`os.tmpdir()`) — the process working directory is never an allowed root — with symlink traversal escape prevention and magic-byte audio format validation.

### Internal HTTP & WebSocket Endpoints
* `WebSocket /dsh-voice/ws/stream` — RFC 6455 WebSocket streaming channel (HTTP Upgrade) for real-time dictation with interim transcription previews (`{ type: 'interim', text }`) and final transcript dispatch (`{ type: 'final', text, action, provider }`). Authenticated via `hasSameOrigin` or `x-dsh-voice-token` (#282, #292).
* `POST /dsh-voice/transcribe` — `{ dataBase64, mimeType, mode, diarize? }` → `{ ok, text, provider, tookMs, segments?, diarized?, srt?, markdown?, plain? }` (`diarize: true` asks Deepgram for `utterances` → speaker/time segments, jargon-corrected, plus host-built SRT/Markdown/plain exports)
* `POST /dsh-voice/polish` — `{ text }` → `{ ok, text }`
* `GET /dsh-voice/status` — Returns daemon status, active chains, SenseVoice and `effectiveSensevoiceProvider`. Requires a trusted same-origin or loopback caller; emits `sessionToken` exclusively to loopback callers (#292).
* `POST /dsh-voice/tts` — `{ text }` (trusted, ≤4000 chars) → `audio/mpeg`/`audio/wav` from the `ttsChain`, or `{ ok, browserSpeech: true, text, voice }` for `browser-speech`; honors markdown/code preparation, `redactPII`, `localOnly` and `dailyBudgetUsd` (#482).
* `POST /dsh-voice/trigger` — opt-in loopback `{ action: toggle|start|stop|cancel|cycle_mode, mode? }` with `x-dsh-voice-token` or session cookie; returns `{ ok, deliveredClients, action }` (#502).
* `GET /dsh-voice/events` — SSE stream (`event: trigger`) delivering external triggers to exactly one active/focused UI tab (#502).
* `GET /dsh-voice/config/export` — sanitized versioned profile (secrets/absolute paths/local URLs stripped; `?includeLocalUrls=1` loopback-only) (#499).
* `POST /dsh-voice/config/import` — `{ settings, mode: merge|replace, dryRun? }` with diff preview, BaseConfig validation, 256 KB limit, prototype-pollution guard, loopback-only sensitive fields (#499).
* `GET /dsh-voice/config/presets` — built-in Privacy Local-Only, Fast Cloud Dev, and Meeting & Notes presets (#499).
* `POST /dsh-voice/productivity/reset` — trusted POST clears numeric productivity counters and removes `productivity.json` (#508).
* `GET /dsh-voice/status` — also returns `productivity` (today/last7Days/allTime numeric aggregates), `productivityStatsEnabled`, and `typingWpmBaseline` (#508).
* `GET/PUT/POST /dsh-voice/config` — Reads live configuration; `PUT`/`POST` persist it across the network with automatic session token rotation (#292).
* `GET/POST /dsh-voice/sensevoice-installer` — SenseVoice 1-click model installation status and trigger (protected by `isTrustedCaller`, model paths redacted).
* `GET/POST /dsh-voice/glossary?key=...` — Per-project STT glossary read and merge.
* `GET/POST /dsh-voice/learning` — Correction learner: `GET` lists learned replacement suggestions; `POST` with `{ action: 'observe', before, after }`, `{ action: 'accept', from, to }` (adds to `jargonDictionary`), `{ action: 'dismiss', from, to }` or `{ action: 'clear' }`.
* `POST /dsh-voice/draft` — Issue/commit/checklist/bug Markdown drafts.
* `POST /dsh-voice/edit` — Rewrite the selected text.
* `GET /dsh-voice/providers/health` — Provider latency and health snapshot.
* `GET /dsh-voice/vad/status` — Client-selectable VAD engines and model URL.
* `GET /dsh-voice/diagnostics/export` — Anonymized diagnostics report.
* `POST /dsh-voice/benchmark` — Hardware RTF benchmark (loopback only).
* `POST /api/dsh-voice/update` — Triggers plugin self-update to latest compatible npm version (protected by local caller verification and profile lock check).
* `GET /api/dsh-voice/update` — Returns update check status (current version, latest version, updateAvailable).

> **Security & Quota Protections (#292, #293)**: State-changing HTTP routes and WebSocket upgrades enforce strict same-origin verification and token authentication against reverse LAN bridges (such as `dsh-lanmode`), preventing unauthorized configuration changes or quota depletion. Real-time interim WebSocket streaming processes only the latest audio chunk ($O(N)$ linear byte consumption) and restricts recognition strictly to local engines (`local-whisper`, `sensevoice`, `browser-webgpu`), ensuring zero cloud quota consumption during interim speech preview.

### 🔒 Profile Lock & Controlled Operator Recovery Policy
When updating or installing plugins, DeepSeek Harness profiles coordinate concurrent operations using `<profile-dir>/package.json.lock` (for example, `~/.dsh/profiles/<profile>/package.json.lock`).
* **Canonical Contender Policy**: The contender process never deletes or unlinks an existing lockfile. Automatic stale lock removal by contenders is prohibited to eliminate TOCTOU (Time-of-Check to Time-of-Use) race conditions and prevent unintended lockfile clobbering.
* **Diagnostics**: If `<profile-dir>/package.json.lock` is present, update attempts return `409 Conflict` with clear diagnostics:
  - If held by an active process, the PID is reported.
  - If filesystem inspection encounters access errors (`EACCES`, `EIO`), the operation fails closed with the error code preserved. Filesystem errors require inspecting filesystem health, permissions, or mount options — **do not** remove the lockfile in response to `EACCES`/`EIO`.
* **Controlled Operator Recovery Workflow**:
  If a previous installation was forcefully interrupted (e.g. system crash, OOM kill) leaving a stale lockfile, recovery is strictly an operator action and must follow this controlled procedure:
  1. **Establish Exclusive Maintenance**: Ensure no concurrent processes, CLI commands (`dsh plugin add`), web UI operations, or automated updaters are running or scheduled to start for the target profile.
  2. **Verify Quiescence and Ownership**: Check for active processes (`pgrep`, `ps`, `fuser`, or `lsof`) to confirm that no live process is currently performing package operations in the target profile directory. Lock age alone or observing an unparsed PID is **not** sufficient justification to delete a lock while another installer could start. If quiescence or non-ownership cannot be verified, do not remove the lock.
  3. **Remove Confirmed Orphan Lock**: Only after confirming the lock is an orphan and exclusive maintenance is established, remove the specific profile lock without recursive or force flags:
     ```bash
     rm ~/.dsh/profiles/<profile>/package.json.lock
     ```
  4. **Resume Operations**: Re-enable installations and retry the plugin update.

---

## 📄 License

MIT © [GooDAnDReaDY](https://github.com/GooDAnDReaDY)
