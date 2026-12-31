## 0.10.21 (2026-12-29)

### Added
- Voice Productivity Stats (#508): `lib/stats.js` numeric aggregates (today/7 days/all-time) for `totalWords`, `totalSessions`, `totalAudioSec`, `avgWpm`, `fillersRemovedCount`, `estimatedTimeSavedMin` with `typingWpmBaseline` default 40; atomic `0600` `$DSH_HOME/state/dsh-voice/productivity.json` containing only numeric counters, reloadable across restarts, reset/clear and collection disable (`productivityStatsEnabled`).
- Filler counter in `lib/normalize.js` (`cleanFillerWordsWithStats`, `countFillersRemoved`) and host transcription integration (`fillersRemoved`, `productivityEnabled`); `/dsh-voice/status` exposes `productivity`, `productivityStatsEnabled`, `typingWpmBaseline`; anonymized diagnostics export includes productivity.
- Trusted `POST /dsh-voice/productivity/reset`; settings Productivity card with Reset and `productivityStatsEnabled` checkbox.

### Tests
- Added `test/features-01021.test.mjs`; `npm test` 638/638 pass.

### Fixed
- Audit R10 (#588): `/dsh-voice/diagnostics/export` passes `cfg: live()`, so `typingWpmBaseline` and `productivityStatsEnabled` match `/status`.
- Audit R10 (#589): live WebSocket `/dsh-voice/ws/stream` cloud-live and fallback finals clean/count fillers and record `wordCount`, `audioMs`, `fillersRemoved`, `productivityEnabled` via `recordStreamDiagnostic`.
- Audit R10 (#590): `ProductivityCard` effect wraps `load()` (`useEffect(() => { load() }, [])`) instead of returning a Promise.
- Audit R10 (#591): `statsTracker.setProductivityEnabled` is synchronized from live config at startup and on settings/config change (autostart lifecycle preserved).
- Audit R10 (#592): `productivity.json` prunes daily buckets older than 31 days while preserving all-time totals.
- Audit regression coverage `test/audit-01021.test.mjs` (5 tests); `npm test` 643/643 pass.
- Windows (#26): platform-aware `shellQuote` (`''` apostrophe escaping on win32, POSIX `'\''` on Linux/macOS), `shellCommandPrefix` (`& ` call operator on win32), pure `buildWhisperServerCommand`/`buildSensevoiceServerCommand` builders and `buildSensevoiceArgs` platform propagation; both local daemons start under PowerShell while Linux commands stay POSIX-compatible. `test/windows-shell-26.test.mjs` (3 tests, win32+linux command strings; PowerShell parser 0 errors for Whisper/SenseVoice); `npm test` 646/646 pass.

## 0.10.20 (2026-12-29)

### Added
- Two-way TTS pipeline (#482): `lib/tts.js` provider chain (`browser-speech`, local `piper`/`kokoro` via `ttsBaseUrl`, `openai-tts`, `deepgram-aura`, custom `ttsProviders`), `prepareTtsText` markdown/code-block cleanup, per-cloud-provider `redactPII`, `localOnly` and budget filtering, `estimateTtsCostUsd` pricing and daily budget diagnostics; trusted `POST /dsh-voice/tts` (≤4000 chars) returns audio or browser-speech JSON; client Speak button, `ttsAutoSpeak`, barge-in cancel hook.
- Loopback external trigger (#502): schema `externalTriggerEnabled` (default false), strictly loopback `POST /dsh-voice/trigger` with token/cookie auth and action validation, SSE `/dsh-voice/events` delivery to one active/focused tab, client EventSource receiver; curl/AutoHotkey/Shortcuts/xbindkeys docs.
- Portable config profiles (#499): export (`schemaVersion: 1`) strips secrets/key-env names/absolute paths/local URLs with loopback-only `includeLocalUrls`; import supports `dryRun` diff, `merge`/`replace`, BaseConfig validation, 256 KB limit, prototype-pollution guard, loopback-only sensitive fields, token rotation; three built-in presets and UI Export/Import/Presets.

### Tests
- Added `test/features-01020.test.mjs`; `npm test` 625/625 pass.

### Fixed
- Audit R9 (#580): remote `piper`/`kokoro` TTS endpoints are no longer classified as local — `localOnly`, `redactPII` and budget filtering now apply based on `isLocalUrl(ttsBaseUrl)`.
- Audit R9 (#581): `POST /dsh-voice/config/import` validates `schemaVersion` at both top level and inside `profile`; unsupported versions return 400 `schema-version`.
- Audit R9 (#582): config `merge` preserves existing `dictationPrompts` (object merge) and `vocabulary` (deduplicated union), while `replace` still replaces.
- Audit R9 (#583): trigger SSE clients and ping timers are closed on route/plugin dispose (`trigger.closeAll()` + cleanup effect).
- Audit R9 (#584): TTS provider attempts enforce a 30 s AbortController timeout with fallback and route abort propagation on response close.
- Audit regression coverage `test/audit-01020.test.mjs` (6 tests); `npm test` 631/631 pass.

## 0.10.19 (2026-12-29)

### Added
- Live Translate and code-switching (#487): `translateTo: off|en|ru|zh` with per-request override; native STT translate for local-whisper/Groq/OpenAI-compatible (`/audio/translations`), LLM post-translate in polish preserving technical terms/code identifiers/jargon with `redactPII`, `localOnly` restricted to local Whisper/loopback LLM, `verbatim` explicit skip; composer toggle (RU→EN), settings select and `hotkeys[]` translate action.
- Macro sandbox and multi-slot macros (#491): named `{slot}` triggers with ReDoS-safe bounded non-greedy groups, `{date}/{time}/{mode}` variables, `autoSend` default false with destructive-command confirmation, `testVoiceMacros` trace, `MACRO_PRESETS`, trusted `/dsh-voice/macros/test` + `/presets`, settings sandbox with live preview, one-click presets and autoSend checkbox.
- Word-level confidence highlighting (#495): `lib/confidence.js`, Deepgram words + Whisper verbose_json normalization across Groq/local-whisper/OpenAI-compatible, `confidenceThreshold` (default 0.65), `/transcribe` `lowConfidenceWords`, redaction of words under `redactPII`, editable preview dashed theme-var underline with tooltip/edit, no warnings when confidence absent.

### Fixed
- Audit R8 (#572): replaced regex slot matching with deterministic linear `buildSlotPlan`/`matchSlotPlan` token matcher (ReDoS-safe, no backtracking; 1999-char adversarial input <100 ms).
- Audit R8 (#573): `verbatim` + `translateTo` now sends `translateTo:'off'` to providers in host-routes and server-tools, preserving original text with zero native/LLM translation.
- Audit R8 (#574): `ProviderRegistry.buildRunners` disables native translate for non-native OpenAI-compatible presets (siliconflow etc.) so they stay on `/audio/transcriptions` and LLM fallback; native remains for builtins/openai/custom transcriptions.
- Audit R8 (#575): `mergeChunkedResults` aggregates `words` across chunks with time offsets and sets `translated:true` only when all chunks report native translation.
- Audit R8 (#576): macro `autoSend` submit falls back to `voice.inputActions` when the target has no actions, keeping destructive confirmation.

### Tests
- Added `test/audit-01019.test.mjs` and `test/features-01019.test.mjs`; `npm test` 613/613 pass.

## 0.10.18 (2026-12-29)

### Added
- Idle Sleep and on-demand wake (#493): `daemonIdleTimeoutMin` (0 off, 5-240); `ProcessSupervisor` `SLEEPING` state; `lib/local-daemon.js` tracks `lastActivityAt`/`activeRequests`, serializes sleep/wake with per-daemon locks, stops idle children via SIGTERM then SIGKILL, and wakes on the next transcription request; `/dsh-voice/status` adds `whisperState`, `sensevoiceState`, `idleTimeoutMin`; trusted loopback `POST /dsh-voice/daemon/sleep` and `/wake`; UI Sleeping/Waking badges and idle-timeout field.
- Hardware Auto-Advisor (#489): `lib/hardware-advisor.js` caches `arch/cores/ramGb/accelerator` (1s `nvidia-smi` timeout, Apple Silicon Metal, CPU fallback) with no host identifiers; model catalog adds `ramMb/diskMb/gpuBenefit`; `GET /dsh-voice/models` and `/dsh-voice/sensevoice-installer` expose `hardwareSummary` and per-model `recommended|compatible|heavy|insufficient_ram` + `estimatedRtf`; Model Manager shows Recommended badge and RAM warning.
- One-Click Self-Check (#500): `lib/self-check.js` aggregates ffmpeg, local daemons/models, provider keys via `ProviderRegistry.checkHealth`, `localOnly` conflict, daily budget and state-dir writability within 5 seconds with safe codes and hints (no secrets/absolute paths/stack traces); trusted `POST /dsh-voice/self-check`; settings "Check everything" combines browser checks (HTTPS, mediaDevices, permission, input devices, AudioWorklet/WASM, MediaRecorder) with copyable checklist.
- Accuracy benchmark WER/CER (#506): `lib/wer.js` RU/EN normalization and Levenshtein WER/CER; trusted `POST /dsh-voice/benchmark/accuracy` with audio size limit, max 6 providers, localOnly cloud exclusion, daily budget respecting and per-run cost diagnostics; UI reference phrase + presets, 5-second comparison recording and Provider/WER %/Latency/Cost table.

### Fixed
- Audit R7 (#564): local streaming now wakes sleeping local daemons via `selectLocalStreamEntries` + `ensureWhisper/ensureSensevoice` passed from host routes into `registerStreamUpgrade`, so the first interim after Idle Sleep is local instead of skipped.
- Audit R7 (#565): `lib/self-check.js` `withTimeout` clears its timer on success and timeout; the overall timeout sets `cancelled` so late checks/results do not mutate the returned report or continue into state-directory checks.
- Audit R7 (#566): `lib/hardware-advisor.js` reads `os.freemem()` and recommends models by effective available RAM (internal `availableRamGb`, fallback total); `hardwareSummary` still exposes only safe `arch/cores/ramGb/accelerator`.
- Audit R7 (#567): `sleepOne` refuses to mark an external/unowned daemon as `SLEEPING` (no owned child), returning false and keeping `RUNNING` instead of a false sleeping status.
- Audit R7 (#568): added `test/audit-01018.test.mjs` covering local stream wake, self-check timer cleanup/cancellation, freemem matrix, external daemon sleep refusal and installers' `hardwareSummary`/`recommendation` contract.

### Tests
- Added `test/features-01018.test.mjs` and `test/audit-01018.test.mjs`; `npm test` 597/597 pass.

## 0.10.17 (2026-12-29)
- Meeting notes pipeline (#486): `lib/meeting-notes.js` adds `summarize: meeting|brief|off` to `POST /dsh-voice/transcribe` and `transcribe_audio`, plus trusted `POST /dsh-voice/meeting-notes`; structured Markdown (Summary, Decisions, Action items table, Open questions & risks, Key timestamps); system prompt separated from untrusted `<transcript_data>`; map-reduce chunks at 6000 chars merged deterministically; `redactPII` before non-loopback endpoints; `localOnly` requires a loopback `polishBaseUrl`; file preview gains Transcript/Protocol tabs with Copy and Insert.
- LAN companion microphone (#484): `companionEnabled` (default false) gates `/dsh-voice/companion*` (404 when disabled); loopback-only `POST /dsh-voice/companion/pair` issues a one-time 32-byte pairing token (TTL 2 min) with LAN URL and SVG QR (`lib/qr-svg.js`); `POST /dsh-voice/companion/exchange` trades it for an audio-stream-only companion session (30 min inactivity TTL, revocable); `GET /dsh-voice/companion` serves the self-contained mobile push-to-talk page (`lib/companion-page.js`) streaming over `/dsh-voice/ws/stream`; final phrases broadcast over SSE `/dsh-voice/companion/events` into the desktop composer; `companionEnabled` is a loopback-only sensitive setting; settings UI shows QR, URL and Disconnect; mobile capture needs HTTPS or localhost (documented hint).

### Tests
- Added `test/features-01017.test.mjs` (inbox scan/state/symlink/budget/localOnly, meeting prompt/chunks/merge/redaction/map-reduce/routes, companion token lifecycle/SSE/disabled & loopback-only routes/QR, audio vault rotation and settings mapping); `npm test` 571/571 pass.

## 0.10.17 (2026-12-29)

### Added
- Audio Vault & retry (#481): local browser IndexedDB (`dsh-voice-vault`) keeps recent recordings (`audioVaultEnabled`, `audioVaultLimit` 1-20 default 5, `audioVaultTtlHours` default 24, 25 MB cap with rotation); failures and successful phrases are stored with metadata (`createdAt`, duration, mode/subMode, status, provider, text preview); failed-count badge with Retry (provider and dictation-mode override) in the composer dock; Audio Vault settings section lists entries with Play, Retry and Clear; re-sends go through `/dsh-voice/transcribe` so `localOnly`, budget and `redactPII` still apply.
- Voice Inbox watch-folder (#496): `lib/voice-inbox.js` scans top-level files in `inboxDir`, validates path confinement and magic bytes via `audio-guard` (symlinks and non-audio files skipped), keeps an idempotent `$DSH_HOME/state/dsh-voice/inbox-state.json` ledger (0600, atomic) keyed by `(filename, size, mtime)`, writes `<base>.transcript.md|.srt|.txt` next to the source, processes files sequentially through the transcribe pipeline (`localOnly`/`dailyBudgetUsd` respected); trusted `GET /dsh-voice/inbox/status`, `POST /dsh-voice/inbox/scan` and a poller every `inboxPollSec`; `inboxDir`/`inboxEnabled` are loopback-only sensitive settings; settings UI with Scan now.
## 0.10.16 (2026-12-28)

### Added
- Adaptive provider routing and circuit breaker (#479): `lib/circuit-breaker.js` implements a CLOSED/OPEN/HALF_OPEN FSM with 30s→60s→300s exponential backoff, config-error lock until settings change or manual reset, `adaptiveRouting: off|circuit-breaker|latency` (latency sorts healthy providers inside the same privacy class), strict `localOnly` enforcement, circuit state/cooldown in `/dsh-voice/status` and `/dsh-voice/providers/health`, trusted `POST /dsh-voice/providers/reset-circuit`, dashboard pause badges and Reset buttons.
- Multi-provider cloud live streaming (#488): `lib/cloud-stream-adapters.js` adds Deepgram, OpenAI Realtime (PCM16 via ffmpeg, API key in subprotocols) and custom WS adapters; `cloudStreamingProvider: auto|deepgram|openai|custom`; `auto` picks the first live-capable chain provider with a valid key; a WS failure falls back to the HTTP batch chain without losing audio; custom `wsUrl` is validated (`wss://` or `ws://` on loopback/LAN).
- Two-pass dictation (#494): `twoPassRefine` + `refineChain`; a live draft appears in the composer from interim streaming, the accurate refine pass replaces it softly, manual edits are never overwritten (compact “Apply refined text” button), cancel restores the base draft, and `localOnly`/budget limits are respected.
- Monthly budget, forecast and soft downgrade (#498): `monthlyBudgetUsd`, `budgetWarnPercent` (50–99, default 80), `budgetFallbackMode: block|local-only|warn`; daily/monthly aggregation stored atomically (`0600`) in `$DSH_HOME/state/dsh-voice/budget.json`; `budgetStatus` in `/dsh-voice/status`; dashboard budget lines and downgrade warning; budget settings remain loopback-only.

### Changed
- Client minification no longer preserves function names, freeing ~10 KB of the DSH Store bundle budget; static source-inspection tests read `lib/client-src` fragments.

### Fixed
- R5 audit (#542–#551, #553): `classifyProviderFailure` no longer config-locks on transient `no speech`/`no audio` reasons; `adaptiveRouting: off` keeps the legacy 60s circuit breaker with merged status/reset for both backends; two-pass draft tracking handles a stale captured input, keeps the refine flag on the final tail (`twoPassShouldRefine`) and bounds `ownDrafts`; the dashboard renders daily/monthly budget progress bars; custom WS live streaming falls back to `customProviders[].model`; HALF_OPEN admits one probe at a time; `resolveConfig` sanitizes `baseURL` and `wsUrl` independently; the duplicate `cloudStreamingProvider` key in `/dsh-voice/status` was removed; budget inputs (`dailyBudgetUsd`, `monthlyBudgetUsd`, `budgetWarnPercent`) are numeric fields stored as numbers (#553).

### Fixed
- Audit R6 (#556): `POST /dsh-voice/companion/pair` now requires `isTrustedCaller(req, { loopbackOnly: true })` (loopback + trusted local Host/Origin), blocking foreign Origin/Host and DNS rebinding from obtaining a pairing token; LAN and evil-origin/host requests return 403.
- Audit R6 (#557): Voice Inbox transcript writes use atomic temp file (`flag: wx`) + rename inside `realRoot` and clean up temp on error, so a pre-existing symlink at the transcript path can no longer redirect writes outside `inboxDir`.
- Audit R6 (#558): Audio Vault `vaultSweep()` prunes expired/over-limit entries on load (Notice and Section), Play revokes its blob URL on `ended`, and the Retry provider list is built from `/status` `providers` with fallback.
- Audit R6 (#559): companion SSE uses a single `drop` that removes the listener and clears its interval timer; ping and broadcast write errors drop and clean up the listener.
- Audit R6 (#560): `transcribe_audio` render caps `meetingNotes` at 4000 chars with a truncation marker.
- Audit R6 (#561): added `test/audit-01017.test.mjs` covering companion pair trust, inbox symlink write, vault sweep/providers, SSE drop, summarize via `/transcribe` and `transcribe_audio`, loopback `inboxDir` config guard, companion WS token to SSE broadcast and UI markers.

### Tests
- Added `test/features-01016.test.mjs` and `test/audit-01016.test.mjs`; `npm test` 557/557 pass.

## 0.10.15 (2026-12-28)

### Added
- Local Silero VAD v5 ONNX via Model Manager (#478): `silero-vad-v5` catalog entry with pinned SHA-256, trusted `GET /dsh-voice/vad/model`, local onnxruntime-web runtime assets served from `/dsh-voice/vad/runtime/*`, and `/dsh-voice/vad/status` fields `localModelInstalled`, `modelVersion`, `recommendedEngine`, `localRuntimeInstalled`; client runs inference in a Web Worker with main-thread/heuristic fallback and uses only local routes when `localOnly` is enabled.
- RNNoise WASM noise suppression and microphone check (#490): `noiseSuppressionMode` (`browser|rnnoise|off`) with legacy boolean compatibility, `rnnoise-wasm` catalog entry, local `/dsh-voice/rnnoise/*` routes, an AudioWorklet RNNoise chain with browser fallback, and a 3-second microphone check reporting dBFS, verdict and suggested `noiseGateDb`.
- Tab audio capture (#505): `tabCaptureEnabled`/`tabCaptureMixMic`, explicit Chromium `getDisplayMedia` capture of a browser tab, chunked transcription through `/dsh-voice/transcribe`, live transcript panel with Markdown/SRT export, and track cleanup on stop or source end.
- Spoken formatting commands (#504): `spokenFormatting` converts RU/EN phrases (new line, paragraph, bullet, heading, code block, brackets, colon, semicolon, arrow) into Markdown before polish while skipping `verbatim` mode and false-positive contexts.

### Fixed
- R4 audit (#534–#539): RNNoise AudioWorklet now instantiates the compiled WebAssembly module; the Silero VAD Worker receives verified onnxruntime-web bytes (single load, SHA-256 checked); removing one runtime model no longer deletes sibling assets; tab capture uses sequential chunk offsets and keeps active transcripts from being cleared; the duplicate legacy noise checkbox was removed; local RNNoise WASM is hash-verified on the client.

### Tests
- Added `test/features-01015.test.mjs` and `test/audit-01015.test.mjs`; `npm test` 540/540 pass.

## 0.10.14 (2026-12-28)

### Added
- Long-audio chunking (#480): new `lib/audio-chunker.js` uses ffmpeg `silencedetect` around `chunkDurationSec` (default 600 s) with bounded `maxAudioDurationSec` (7200 s), temp directory cleanup in finally, AbortSignal checks, sequential chunk transcription, shifted timestamps for SRT/Markdown and `chunksCount` diagnostics; `transcribe_audio` adds `diarize` and `format` (`plain|markdown|srt`).
- Video audio extraction (#501): magic-byte detection for MP4/MOV (`ftyp` brands) and Matroska/MKV; `allowVideoExtraction` (default true) gates ffmpeg `-vn -ac 1 -ar 16000 -f wav` extraction with `-t maxAudioDurationSec`; missing audio stream returns structured `NO_AUDIO_STREAM` HTTP 400; integrated in `/dsh-voice/transcribe` and `transcribe_audio`.
- Local offline diarization and speaker renaming (#485): pinned `diarization-segmentation` and `diarization-embedding` SHA-256 catalog models, optional `sherpa-onnx-offline-speaker-diarization` turn parsing/alignment with graceful `diarizationHint` when unavailable, `speakerNames` mapping for SRT/Markdown/plain, trusted `POST /dsh-voice/transcript/export`, and a compact speaker-mapping/export panel in file transcription preview.

### Tests
- Added `test/features-01014.test.mjs` and `test/audit-01014.test.mjs` (audit #527–#531, including speaker-ID underscore preservation and HTML/Markdown name sanitization); `npm test` 527/527 pass.

## 0.10.13 (2026-12-28)

### Added
- Correction Learning v2 (#477): `extractCorrections` captures 1–3 word phrase replacements (RU/EN) with stop-word, numeric and secret/PII filtering via `redactText`; `learningThreshold` (1–10, default 3) is dynamic; `learning-routes` adds `accept_all`, `dismiss_all`, `reset_ignored` and `export`; the composer shows an auto-hiding `Remember: X → Y? [Yes] [No]` chip at threshold.
- Project glossary and profiles (#483): new `lib/project-glossary.js` safely indexes package/pyproject/Cargo manifests, README headings/inline code and top-level `src`/`lib` module names with cache, symlink escape protection, PII filtering and bounded output; `glossary-store` stores per-workspace overrides (`language`, `dictationMode`, `customPrompt`, `extraTerms`); `GET/POST /dsh-voice/glossary/project` and client auto-loading/effective-profile override apply them; settings card shows loaded term count and refresh.
- Voice notes search tool (#492): new `lib/voice-notes.js` stores local notes/drafts (atomic 0600) only when opt-in `enableVoiceNotesSearch` is true and implements bounded, date/mode/query-filtered, PII-redacted search; read-only agent tool `search_voice_notes` refuses calls while disabled, returns redacted snippets with a 4000-character output cap, and is concurrency-safe.

### Tests
- Added `test/features-01013.test.mjs` and `test/audit-01013.test.mjs` (audit #521–#524); `npm test` 517/517 pass.

## 0.10.12 (2026-12-28)

### Added
- Dictation polish comparison: `Polished ⇄ Raw` preview tabs with optional inline word-diff and an idle composer dock chip to switch the inserted dictation between raw and polished text while preserving undo (#497).
- Isolated RU/EN voice edit commands `undo_sentence`, `clear_draft` and `toggle_raw`; commands only fire as standalone utterances (#497).
- Continuous session cohesion: `sessionCohesion` (default `true`) and `cohesionWindowSec` (default 30 s) send up to 400 characters of previous context to STT and polish, with `dedupeBoundaryOverlap()` cleaning repeated boundary words and cloud prompts redacting secrets/PII (#503).
- Code-aware bug/task dictation: `attachActiveFileContext` (default `false`) attaches a sanitized relative active file path and up to 500 selected characters; recording/preview badge detaches it in one click and cloud LLM context is redacted (#507).
- Client build minification with `terser` (devDependency, function names preserved) frees bundle budget while keeping `lib/client.js` under the DSH store limit; source-inspection tests read fragments or whitespace-tolerant patterns.
- DSH 0.4 client activation compatibility (#517): removed the obsolete `timer` service injection (DSH 0.4 exposes `std:timer`) and replaced `ctx.interval` with browser intervals with effect cleanup, so the plugin no longer stays `pending (waiting for service: timer)`; client now injects only `slots`, `configForms`, `locale`.

### Tests
- Added `test/features-01012.test.mjs` and `test/audit-01012.test.mjs` (audit #512–#517); `npm test` 510/510 pass.

## 0.10.11 (2026-12-27)

### Compatibility
- DSH `0.4.0-rc.1`: `engines.dsh` and DSH `@deepseek-ai/dsh-*` peer ranges extended with `>=0.4.0-rc.1 <0.5.0-0` while preserving 0.2/0.3 support (#509).
- Verified DSH 0.4 runtime/UI contracts and added semver regression coverage.

## 0.10.10 (2026-12-25)

### Added
- Cloud live streaming: `cloudStreaming` keeps one Deepgram Live WebSocket per dictation session (API key via subprotocol, respects `deepgramBaseUrl`, disabled by `localOnly`, HTTP fallback on errors) and `cloudStreamingProvider: auto | deepgram` (#453).
- Local incremental streaming: `localStreaming` pushes interim text from alive `local-whisper` / `sensevoice` engines in bounded windows (`localStreamIntervalMs`, 250–5000 ms) (#457).
- File transcription with diarization and export: `/dsh-voice/transcribe` accepts `diarize: true`; Deepgram `utterances` become speaker/time segments; host-built `srt` / `markdown` / `plain` exports are returned and downloadable from the composer (#454).
- Correction learner: single-word edits of inserted dictation are counted in `$DSH_HOME/state/dsh-voice/learning.json` (threshold 3) and offered in settings for `jargonDictionary` (`/dsh-voice/learning`, `learnFromEdits`) (#455).
- Multiple push-to-talk keys: `hotkeys[]` with hold/toggle modes, a capture editor, conflict warnings and legacy `hotkey` fallback (#456).

### Fixed
- Full audit of 0.10.10 (#450, #461–#474): queued pre-open live audio and finish/close lifecycle, `localOnly` guard, idempotent init, skip legacy interim while live, `deepgramBaseUrl` (#461–#465); atomic learning accept with capacity check and returned settings revision (#468, #469); jargon pass and server-side transcript exports (#470, #471); unreachable correction branch removed (#472); `DSH_HOME` for state files and complete updater profile/conflict handling (#450, #473); modifier-safe hotkey capture and multi-binding Shift+Tab dedupe (#466, #467); correction-learner focusout listener disposed (#474).
- Normalized empty catch blocks for the preflight AST scanner (#449, #459).

## [0.10.9] - 2026-12-24

### Added
- Vendored internal dsh-plugin-kit 0.2.0 into lib/kit/ (no runtime package dependency).
- Standard files and scripts/dsh-plugin-check.mjs; npm run check:self.

## 0.10.8 (2026-12-19)

- DSH 0.3 Desktop (#447): write/session guards accept the host-verified dsh-desktop-session cookie on loopback, and updater accepts missing Origin with that cookie; legacy checks remain.

# Changelog
## 0.10.7 (2026-12-17)

Исправления полного аудита 0.10.6 (issue #393–#437; инцидент с томом #438 — инфраструктурный, закрыт отдельно).

### Security
- `isTrustedCaller` и `hasSameOrigin` проверяют Host: допустимы только localhost, loopback, адреса локальных интерфейсов и hostname машины — DNS rebinding больше не открывает маршруты плагина (#393).
- Чувствительные настройки (`customProviders`, `*BaseUrl`, `*Bin`, `localOnly`, `dailyBudgetUsd`, `redactPII`) меняются только с loopback; `customProviders[].baseURL` принимает только http(s) (#406).
- Значения конфига экранируются для shell (одинарные кавычки), `sensevoiceProvider` — enum, неизвестное значение падает в cpu (#405).
- `redactPII` редактирует и ключевые слова Deepgram; токен WebSocket передаётся сабпротоколом, а не в URL; кадры WS ограничены 2 МБ, буфер — 4 МБ; ошибка сокета без обработчика не роняет DSH (#410, #433, #416, #403).
- Ответы установщика и `/status` не раскрывают абсолютные пути (#419).

### Fixed
- SenseVoice/Whisper-Turbo: команда автозапуска снова начинается с исполняемого файла (#404); dispose во время health-poll убивает процесс, SIGKILL-эскалация (#409).
- Каталог моделей видит распакованные SenseVoice/Whisper-Turbo (#408); установщик ограничивает загрузку по размеру, tar по времени, удаляет битый архив (#417).
- POST-маршруты на теле `null`/скаляре отвечают структурированным 400, `Allow` во всех 405; WS-кадры из `head` не теряются, `browser-webgpu` не считается серверным движком (#394, #418).
- `payload.chain` дедуплицируется и ограничен 16 записями; диагностика срезает поля; `runChain` учитывает abort; дневной бюджет считает серверную длительность, неудачные попытки и custom-провайдеров (#407, #411).
- Glossary: защита от `__proto__`/`constructor`, атомарная запись с правами 0600 (#425).
- Клиент: дефолтный хоткей Control не срабатывает на быстрое нажатие и Ctrl-сочетания; голосовая команда во время порезанной диктовки и действия `switch_*`/`undo_chunk`/session-команды корректно завершают запись и `processing`; настройки применяются при старте; таймауты у всех запросов, кнопка Cancel в processing, кнопка голосового сообщения доступна с клавиатуры (#426–#435, #437).
- 8 несуществующих CSS-токенов темы DSH заменены реальными; бюджет бандла и компакция комментариев в сборке (#430, #436).

### Changed
- `engines.dsh` и peer-диапазоны покрывают предрелизы 0.3 без `includePrerelease`; guard-тест проверяет реальное поведение semver (#395).
- lint: синтаксис, необъявленные идентификаторы, маркеры catch и запрет `.worktrees` как временного каталога в тестах (#412, #398).
- pack-check проверяет и запрещённые внутренние файлы (единый источник для CI); CI: actions по SHA, Node 20/22, `npm audit` (#421).
- deploy.sh ставит точную версию, перезапускает сервис и проверяет `/dsh-voice/status` (версия и `ok: true`), возвращает ненулевой код при сбое (#414).
- README (en/ru/zh), DESIGN.md, AGENTS.md, index.md приведены к коду; docs/plans, docs/audit, docs/testing версионируются; добавлены шаблоны `.gitea` (#401, #415, #422).

## 0.10.6 (2026-12-14)

- Fix: восстановлен исходный контракт `bestEffort(label, fn, logger)`, который 0.10.5 по ошибке заменил собственной сигнатурой; `config-routes` и `ws-framer` снова выполняют переданные операции (#390).
- Fix: удаление архива модели вызывается через `bestEffort('sensevoice-archive-unlink', () => unlink(dest))`, причина пишется в лог.
- Note: 0.10.5 помечен deprecated в npm; используйте 0.10.6.

## 0.10.5 (2026-12-14)

- Fix: удаление архива модели после распаковки больше не проглатывается молча — `bestEffort('sensevoice-archive-unlink', error)` оставляет запись с причиной (#390).
- Fix: peer-диапазоны `dsh-tools`, `dsh-credentials`, `dsh-host-webserver`, `dsh-llm` покрывают 0.3 prerelease-line, добавлен semver-гейт (#390).

## 0.10.4 (2026-12-12)

- Fix: `engines.dsh` теперь покрывает предрелизы 0.3 явно (`>=0.2.1-rc.2 <0.4.0-0 || >=0.3.0-alpha.1 <0.4.0-0`). Прежний диапазон не включал `0.3.0-rc.1` по правилам semver для prerelease, из-за чего загрузчик dsh 0.3.0-rc.1 отсекал бандл.

## 0.10.3 (2026-12-12)

- Fix: `engines.dsh` теперь покрывает предрелизы 0.3 явно (`>=0.2.1-rc.2 <0.4.0-0 || >=0.3.0-alpha.1 <0.4.0-0`). Прежний диапазон не включал `0.3.0-rc.1` по правилам semver для prerelease, из-за чего загрузчик dsh 0.3.0-rc.1 отсекал бандл.

## 0.10.2 (2026-12-11)

### Added
- **Cloud interim streaming** (`cloudInterim`, `cloudInterimIntervalMs`): when no local engine is alive, WebSocket interim previews can use the cloud chain with throttling, budget and circuit-breaker enforcement.
- **Audio preprocessing**: client high-pass/low-pass filters and a dynamics compressor before STT (`audioPreprocess`, `audioCompressor`, `audioHighpassHz`, `audioLowpassHz`), plus ffmpeg loudnorm for local WAV (`audioNormalize`).
- **Workspace glossary**: per-project terms extracted from the composer/session are persisted in `~/.dsh/state/dsh-voice/glossary.json` and merged into STT prompts (`/dsh-voice/glossary`, `workspaceGlossary`).
- **Voice drafts**: “создай issue / commit message / чеклист / баг” (and EN/ZH equivalents) generate Markdown drafts through the LLM and insert them into the composer (`/dsh-voice/draft`, `voiceDrafts`).
- **Circuit breaker and daily budget**: failing providers are skipped after repeated errors and retried after a cooldown; a daily USD budget disables cloud providers when exceeded (`circuitBreaker`, `dailyBudgetUsd`, `/status` `costSummary.todayUsd`).
- **Voice editing of selected text**: “сократи / формально / переведи на английский/русский” rewrites the current selection via `/dsh-voice/edit` with native undo (`voiceEditing`).

### Changed
- Client bundle split further: `26-workspace.js` and `39-audio-chain.js` (39 fragments total).
- `lib/client.js` remains within the 250 KiB build budget.

### Tests
- Added `test/features-0102.test.mjs`: guard, budget, glossary persistence, draft prompts, interim policy, new voice actions, daily cost, loudnorm, draft/edit/glossary routes. Full suite: 397/397.

## 0.10.1 (2026-12-11)

### Fixed
- Added `engines.dsh` (`^0.1.7-rc.2 || ^0.2.0-rc.1`) and `engines.node` (`>=20.12.0`) so `dsh-plugin doctor` can state the host requirement.
- Normalized `repository.url` to `git+https://github.com/GooDAnDReaDY/dsh-voice.git`; npm no longer rewrites it during publish.

### Changed
- Removed the unused legacy `startSensevoiceInstall`; the model manager now has a single install path (`installCatalogModel`).
- No user-facing behavior change.

## 0.10.0 (2026-12-11)

### Added
- **Provider privacy classes and cloud warnings**: every fallback row is marked `local`, `browser`, `cloud`, or `custom`; the chain editor and recording pill warn when audio can leave the host (`provider-kinds`, `/status` `providerKinds` and `privacy`).
- **Secret and PII redaction before cloud calls**: API keys, tokens, e-mail addresses and Luhn-valid card numbers are replaced with `[secret]`/`[email]`/`[card]` before transcript text or STT prompts reach a cloud endpoint or the harness LLM. Loopback endpoints keep raw text. Counts are audited in `~/.dsh/state/dsh-voice/redactions.jsonl`; raw values are never stored (`redactPII`, default on).
- **Cost and failover dashboard**: per-request cloud STT cost estimates, total/recent and per-provider cost, plus a failover timeline with provider, next provider, reason and latency (`costTracking`, default on).
- **Unified local model manager**: whisper.cpp `ggml` tiny/base/small, SenseVoice-Small and Whisper Large-v3-Turbo with pinned SHA-256, resumable `.part` downloads, mirror fallback, recursive disk usage, and install/activate/remove actions.
- **Real Silero VAD (ONNX/WASM)**: lazy `onnxruntime-web` plus Silero VAD v5, 512-sample frames at 16 kHz, v5/v4 state shapes, and a transparent RMS/ZCR fallback. New `heuristic` engine and `vadModelUrl` setting; `/vad/status` reports `client-selectable` truthfully.

### Fixed
- **#379** SenseVoice autostart derives `--port` from `sensevoiceUrl` (default 6006); whisper autostart derives its port from `whisperUrl`.
- **#380** `~` expansion works on Windows (`~/` and `~\`) in `transcribe_audio` roots and file paths.
- **#292** `/status` issues the session token only to loopback callers; direct non-loopback mutations and WebSocket upgrades require a valid token.
- **#381** The executable-bit test accepts the git index mode (`100755`) on filesystems without POSIX bits.
- **#383** Removed the duplicated `writeJson` from host routes; all JSON responses use `no-store`.
- **#384** Removed the unreachable `MIME_BY_EXT` fallback in `lib/tool.js`.

### Changed
- `lib/host-routes.js` split into `lib/stream-routes.js` (WebSocket upgrade and interim/final streaming) to stay under the 600-line limit.
- Client bundle safety threshold raised to 245 KiB (hard build limit 250 KiB, store limit 262144 bytes) for the privacy/cost/model UI.
- Docs updated: `docs/design/DESIGN.md`, `README.md`, `README.ru.md`, `README.zh.md`, `index.md`, `AGENTS.md`.

### Tests
- Added `test/privacy-cost-models.test.mjs` covering redaction, provider kinds, pricing, cost/failover/redaction stats, model catalog metadata, resumable downloads with SHA-256, cloud vs loopback polish redaction, Silero ONNX mock, and `/status` privacy fields.

## 0.9.62 (2026-12-04)

- UI: добавлена нативная ссылка `⭐ Star on GitHub` в футер карточки настроек (`starCta`, `en`/`zh`). (Refs: #377)

## 0.9.61

- Chore: добавлен бюджетный guard клиентского бандла — `scripts/check-client-budget.mjs` (лимит 262144 байта, предупреждение с 90%), подключён в `pretest`; тест фиксирует текущий размер (Fixes: #372).
- Docs: RU/ZH фразы в `lib/transcribe-core.js` задокументированы как функциональные данные распознавания речи, а не UI-локализация; добавлен тест-маркер (Fixes: #373).

## [0.9.60] - 2026-11-21

### Added
- **Dynamic Diagnostics & JSONL Persistence (#354)**:
  - Dynamically read package version in `exportAnonymizedReport` directly from package manifest.
  - Record provider `chainAttempts` in `statsTracker.recordDiagnostic` from transcription failover results and errors.
  - Added bounded JSONL persistence for diagnostics (under `~/.dsh/state/dsh-voice/diagnostics.jsonl` with 1MB rotation limit), enabling diagnostics to survive service restarts.

### Fixed
- **Daemon Lifecycle Refactoring & FSM State Integrity (#353)**:
  - Extracted shared `spawnAndAwaitDaemon` in `lib/local-daemon.js` to deduplicate spawn, stdout tracking, and 30s readiness polling between Whisper and SenseVoice.
  - Preserved `ProcessSupervisor` FSM state directly in `getWhisperState()` and `getSensevoiceState()`, eliminating false `CRASHED` state overrides in getters.
  - Unified failure transitions across daemons: `DEGRADED` on health check timeout, `CRASHED` on premature process exit, and `STOPPED` on dispose.
- **Voice Macro Prefix Slicing (#355)**:
  - In `applyVoiceMacros`, match the normalized trigger against the start of clean text and slice the argument using `match[0].length` rather than `macro.trigger.length`, fixing `{text}` placeholder corruption when triggers contain punctuation or whitespace differences.
- **VAD Status Route Method Enforcement (#356)**:
  - Enforced `req.method !== 'GET'` with `405 Method Not Allowed` on `/dsh-voice/vad/status`, aligning with all host routes.
- **Agent Audio Root Security Boundary Hardening (#357)**:
  - Removed `process.cwd()` from default `allowedAudioRoots` in `lib/audio-guard.js` to restrict `transcribe_audio` access to intended safe directories.
  - Symmetrically resolved realpath boundaries for allowed roots in `validateAudioPath` to eliminate false-negative boundary rejections when roots are symlinked (such as macOS `os.tmpdir()`).
  - Added `~` user home directory prefix expansion across `validateAudioPath` and `getAllowedAudioRoots`.

## [0.9.59] - 2026-11-21

### Added
- **Gitea Actions CI Automation (#349)**:
  - Added `.gitea/workflows/test.yml` running automated pipeline gates on push to `main` and pull requests (`npm ci`, `build:check`, `lint`, `npm test`, and package size & file integrity guard).
- **Proactive Provider Health Monitoring (#347)**:
  - Added `checkHealth()` to `ProviderRegistry` executing `validateConfig()` and `healthcheck()` across active provider strategies.
  - Exposing cached `providerHealth` in `/dsh-voice/status` and dedicated endpoint `GET /dsh-voice/providers/health` to alert dashboard to missing credentials before dictation.
- **Client Bundle Fragment Budget & Debug Mapping (#350)**:
  - Added per-fragment size limits (40 KiB warning, 60 KiB max limit) in `scripts/build-client.mjs`.
  - Added `--debug` build mode producing an uncompacted bundle with fragment headers and line mapping for production error diagnosis.

### Fixed
- **LAN Auth Cookie Security Hardening (#348)**:
  - Removed permissive `|| host` fallback in `hasSameOrigin()`, strictly requiring loopback callers when bypassing Origin/Referer verification via `dsh-auth` cookie.
  - Non-loopback LAN requests must now strictly match Origin/Referer against Host header or present a valid session token.
- **Documentation Architecture Synchronization (#351)**:
  - Rebuilt `index.md` module map to document all 30 server modules and 37 client-src fragments.
  - Synchronized `README.md`, `README.ru.md`, and `README.zh.md` to reflect 5 dictation modes and WebSocket upgrade route.
  - Updated `docs/design/DESIGN.md` regarding audited framework `devDependencies`.
- **Client Manifest Parity Enforcement (#352)**:
  - Synchronized `CLIENT_MODULE_MANIFEST` with all 37 modular fragments on disk and enforced bidirectional parity validation during build.

## [0.9.58] - 2026-11-21

### Fixed
- **Status Key Synchronization (#343)**:
  - Added `vadEngine` and `streamingWs` fields to `/dsh-voice/status` payload so client-side VAD and WebSocket controls stay in sync with host state.
  - Added tests in `test/routes.test.mjs` verifying presence of both keys.
- **Accurate Heuristic VAD Documentation & Reporting (#344)**:
  - Updated client-side VAD and `/vad/status` to accurately report `heuristic-rms-zcr` rather than claiming a neural Silero WASM/ONNX model that was not loaded.
  - Updated UI descriptions and labels in EN and ZH locales.
- **Protected Config Revision Reads (#345)**:
  - Imported `bestEffort` from `./best-effort.js` in `lib/config-routes.js` and wired `ctx?.logger` so that any unexpected exception in `settingsService.describe()` logs safely at debug level without triggering a `ReferenceError` that converts successful settings saves into HTTP 500 errors.
  - Added test in `test/config-routes.test.mjs` verifying save succeeds when `describe()` throws.
- **Bug Report Mode Accessibility & Cycler Unification (#346)**:
  - Included `'bug'` dictation mode in `DICTATION_MODES` in `lib/client-src/45-dictation.js` and canonical `lib/dictation-modes.js`, making the bug report mode reachable via the UI cycler button.
  - Recompiled `lib/client.js` maintaining bundle size (230,185 bytes) safely under budget.
  - Updated tests in `test/client-logic.test.mjs`, `test/dictation-modes.test.mjs`, and `test/workspace-glossary-and-prompts.test.mjs`.

## [0.9.57] - 2026-11-12

### Fixed
- **Release Packaging Artifact Confinement (#337)**:
  - Eliminated untracked release tarball from source checkout root and verified `scripts/pack-check.mjs` runs green during `pretest`.
  - Codified the non-negotiable rule in `docs/design/DESIGN.md` that all packaging tarballs must be generated outside the source repository.
- **Documentation Autonomy & Broken Reference Cleanup (#338)**:
  - Removed internal and missing file references (`docs/**`, `index.md`, `AGENTS.md`) from public `README.md` and `README.ru.md`.
  - Documented explicit `.gitignore` exclusion of `docs/testing` and `docs/plans` in `docs/design/DESIGN.md`.
- **Silent Rejection Elimination & Settings Diagnostic Logging (#339)**:
  - Added warning log in `lib/index.js` when config key persistence fails via `scope.set`.
  - Added debug log in `lib/sensevoice-installer.js` when temporary archive cleanup fails.
  - Normalized 16 silent `.catch(() => {})` handlers across `lib/client-src/` with safe fallback returns.
  - Rebuilt `lib/client.js` maintaining bundle size (230,182 bytes) safely below the 225 KiB budget.

## [0.9.56] - 2026-11-10

### Fixed
- **Clean Clone Development & CI Parity (#331)**:
  - Added required Cordis (`@deepseek-ai/cordis: ^4.0.1`) and DSH runtime framework (`@deepseek-ai/dsh-credentials`, `@deepseek-ai/dsh-host-webserver`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/schemastery`) to `devDependencies` in `package.json`.
  - Generated deterministic `package-lock.json` enabling `npm ci` and automated vulnerability scanning via `npm audit` on fresh checkouts.
  - Verified clean clone passes `npm ci` and all 361 tests across 50 test files out of the box.
- **Background Daemon Error Logging & Zero Empty Catches (#332)**:
  - Replaced 7 silent empty catches in speech recognition daemon process management (`lib/local-daemon.js`) with structured `ctx.logger.debug('[voice] ...')` diagnostics.
  - Introduced server utility `lib/best-effort.js` for safe non-critical side effects and WebSocket frame sends.
  - Safely normalized client-side catches in `lib/client-src/` and updated `scripts/build-client.mjs` compaction to preserve syntactic catch statements (`{ 0 }`) while keeping client bundle size under the 225 KiB / 250 KiB budget threshold (230,200 bytes).
  - Preflight audit check now passes with 0 empty catch violations.
- **Dead Export Cleanup & Process Alive Diagnostics (#333)**:
  - Removed unused internal helper `setVoiceSessionToken` from `lib/http-util.js` and cleaned up test imports.
  - Connected `isProcessAlive` in `lib/updater.js` into `checkProfileLock` and `formatLockDiagnostic` to report whether the locking process is actively running during profile lock contention.

## [0.9.55] - 2026-11-05

### Added
- **Verified Composer Button Visibility & Slot Isolation (#328)**:
  - Documented `showDictationModeButton`, `showDictationButton`, and `showMessageButton` settings in `README.md`, `README.ru.md`, `README.zh.md`, and updated `docs/design/DESIGN.md`.
  - Added persistence and restart cycle verification test in `test/input-controls.test.mjs` verifying config save/reload roundtrip and restoration of individual buttons.
  - Added slot registration isolation test verifying voice plugin injects strictly into composer input and plugin settings, with zero injection into primary navigation elements (`navbar.item`, `remote`, `tasks`, `kanban`, `cron`).
  - Proved underlying hotkey (`Control`), VAD, and speech recognition pipelines remain fully operational when buttons are hidden.

## [0.9.54] - 2026-11-05

### Added
- **Independent Composer Button Visibility Controls (#326)**:
  - Added schema configuration properties `showDictationModeButton`, `showDictationButton`, and `showMessageButton` (all default: `true`) in `lib/schema.js` and status routes (`lib/host-routes.js`).
  - Added individual visibility toggles in the plugin settings card (`lib/client-src/72-voice-section.js`) allowing users to independently show or hide the dictation mode cycle button, the voice typing mic button, and the voice message button.
  - Implemented reactive non-disruptive composer rendering in `lib/client-src/41-buttons.js` and `60-composer.js`: buttons update immediately upon saving without page or server restart; when all controls are hidden, the slot safely renders null with zero layout overhead while preserving hotkeys, VAD, and transcription functionality.
  - Added unit test suite `test/input-controls.test.mjs` covering all 8 visibility toggle permutations, null slot fallback, reactive settings dispatch, and symmetric multilingual locales.

## [0.9.53] - 2026-11-05

### Added
- **Hands-Free Agent Actions & Session Commands (#322)**:
  - Added dedicated modular action dispatcher `lib/client-src/44-voice-actions.js` (`executeVoiceAction`, `clearDraft`).
  - Added hands-free agent control commands: `stop_generation` ("останови генерацию", "стоп агент", "stop generation", "stop agent", "停止生成"), `new_chat` ("новый чат", "новый диалог", "new chat", "新建对话"), `clear` ("очисти", "стереть всё", "clear draft", "清空").
  - Added on-the-fly mode switching via speech: `switch_dictation` ("режим диктовки", "switch to dictation", "听写模式") and `switch_voice_note` ("режим голосового", "voice note mode", "切换到语音").
  - Extended server-side and client-side normalization & session command recognizers (`lib/normalize.js`, `lib/transcribe-core.js`) with trailing command extraction and multi-lingual triggers (RU/EN/ZH).
- **Web Audio Cues & Dual Push-to-Talk UX (#323)**:
  - Added zero-dependency acoustic cue synthesizer `lib/client-src/23-audio-cues.js` (`playAudioCue`) using Web Audio API oscillators for micro-feedback on recording start (440Hz->880Hz chirps), stop (700Hz->350Hz), and action success (587Hz->880Hz chime).
  - Added `audioFeedback` toggle in `lib/schema.js`, client settings card (`72-voice-section.js`), and symmetric locale dictionaries (`10-locale.js`).
  - Implemented dual ergonomic Push-to-Talk vs Click-to-Toggle behavior in `lib/client-src/42-hotkey.js` (press-and-hold >350ms activates push-to-talk auto-stop on key/pointer release; short tap keeps recording active until explicit stop).

## [0.9.52] - 2026-11-05

### Added
- **Workspace Glossary & Dev Code Casing (#320)**:
  - Added code casing transformation (`applyCodeCasing`) supporting `camelCase`, `snake_case`, `PascalCase`, `CONSTANT_CASE`, and `kebab-case` with Russian transliteration and dev term dictionary (`юзер айди` -> `userId`, `get auth token` -> `get_auth_token`).
  - Added dynamic workspace vocabulary extraction in client scanning active DOM tab attributes (`[data-filename]`, `[data-path]`, `.tab-active`, `document.title`).
  - Expanded `DEFAULT_BILINGUAL_PROMPT` and keyword pools with modern cloud & developer terms (`k8s`, `kubectl`, `PostgreSQL`, `Redis`, `GraphQL`, `Next.js`, `FastAPI`, `rebase`, `cherry-pick`).
- **Voice-to-Prompt Bug Report Mode & Filler Word Cleaner (#321)**:
  - Added structured `bug` report transformation mode to `ALL_DICTATION_MODES` and `DEFAULT_DICTATION_PROMPTS` generating actionable reports with Problem Summary, Observed Behavior / Error, Steps to Reproduce, and Expected Behavior.
  - Added `cleanFillerWords` for automatic deduplication of adjacent stuttering words and stripping verbal hesitation clutter (both Russian and English verbal fillers) in `normalizePhrase` and client `tidyPhrase`.
  - Added client settings UI support for selecting `bug` mode and customizing its prompt in `72-dictation-modes.js` and `10-locale.js` (en/zh).

## [0.9.51] - 2026-10-31

### Added
- **Unidirectional `SettingsDraftStore` (`#308`)**: Added `lib/client-src/70-draft-store.js` (`createSettingsDraftStore`, `validateSettingsDraft`, `isSettingsDraftDirty`) separating `savedConfig` and `draftConfig` with reactive dirty/validity computation, `patchDraft`, `patchNestedDraft`, `commit`, and `reset` rollback.
- **Design Tokens & Atomic UI Primitives (`#311`)**: Added `DESIGN_TOKENS` (`lib/client-src/22-design-tokens.js`) mapped strictly to DSH CSS variables and reusable atomic primitives (`UiActionButton`, `UiStatusBadge`, `UiSectionCard`, `UiCheckToggle` in `lib/client-src/29-ui-primitives.js`).

## [0.9.50] - 2026-10-31

### Added
- **Modular Client Bundler & Compaction (`#302`)**: Upgraded `scripts/build-client.mjs` with an explicit module manifest (`CLIENT_MODULE_MANIFEST`), AST syntax validation (`vm.Script`), automatic comment & whitespace compaction, and strict `< 250 KiB` budget enforcement (reducing `lib/client.js` size by >40 KiB).
- **Fault-Isolated `VoiceErrorBoundary` (`#303`)**: Extracted `lib/client-src/28-error-boundary.js` (`VoiceErrorBoundary`) and wrapped composer controls, waveform visualizer pill, setup wizard, SenseVoice installer, and plugin settings card with section-tagged error recovery UI.

## [0.9.49] - 2026-10-31

### Added
- **Server Modular Decomposition (`#304`)**: Extracted server daemon lifecycle (`lib/server-daemons.js`), transcription & polish pipeline + agent tool registration (`lib/server-tools.js`), and HTTP/WebSocket route registration with explicit `RouteDeps` (`lib/server-routes.js`), reducing `lib/index.js` below 100 lines.
- **Client API DAO Layer (`#307`)**: Added centralized `apiClient` in `lib/client-src/25-api.js` encapsulating all `/dsh-voice/*`, `/api/dsh-voice/update`, and WebSocket streaming requests with unified session token headers and cache policies.

## 0.9.48 - 2026-10-31

### Added
- **STT Provider Strategy Pattern & Extensible Registry (#306)**: Extracted provider implementations into dedicated `SpeechToTextProvider` strategy classes (`DeepgramProvider`, `GroqProvider`, `HuggingFaceProvider`, `LocalWhisperProvider`, `SenseVoiceProvider`, `OpenAICompatibleProvider`, `BrowserStubProvider`) managed by `ProviderRegistry` in `lib/provider-registry.js`. Added per-provider `validateConfig()` and `healthcheck()` hooks while preserving 100% compatibility with `makeProviders` and fallback chains.
- **Process Supervisor & Lifecycle FSM (#310)**: Added `ProcessSupervisor` and `DAEMON_STATES` (`STOPPED`, `STARTING`, `RUNNING`, `DEGRADED`, `CRASHED`, `RESTARTING`) in `lib/supervisor.js` with transition history, crash counters, periodic heartbeat health checks, and deterministic process cleanup on Cordis `dispose`. Integrated `whisperState` and `sensevoiceState` into `lib/local-daemon.js` and `GET /dsh-voice/status`.

## 0.9.47 - 2026-10-31

### Added
- **Typed Domain Error Hierarchy & Failure Classification (#309)**: Introduced `lib/errors.js` defining `VoiceError`, `ProviderAuthError`, `ProviderQuotaError`, `ProviderRateLimitError`, `ProviderServerError`, `DaemonUnavailableError`, `AudioFormatError`, and `ChainExhaustedError` with `isRetryable`, `shouldFallback()`, and structured JSON serialization. Updated `lib/chain.js`, `lib/provider-http.js`, `lib/providers.js`, and `lib/host-routes.js` so fallback chains classify HTTP status codes (401/402/403/415/422/429/5xx), abort early on non-fallback errors (`shouldFallback() === false`), and attach structured `domainCode`, `isRetryable`, and per-attempt diagnostics to error responses.

### Changed
- **Schemastery Configuration Unification & Deterministic Resolver (#305)**: Unified volatile schema helpers (`markVolatile`, `makeVolatile`, `isVolatileRef`, `plainConfig`) and added `resolveConfig(rawConfig)` in `lib/schema.js`. Consolidated runtime configuration resolution in `lib/index.js` and `lib/config-compat.js`.

## 0.9.46 - 2026-10-30

### Fixed
- **UI Localization Consistency & Missing Keys (#312)**: Added 32 missing UI translation keys to `en` and `zh` dictionaries in `lib/client-src/10-locale.js` (including `hostOnline`, `hostOffline`, `whisperReady`, `whisperStopped`, `macroEmpty`, `npuCpu`, `providersAvailable`, `settingsConflict`, noise gate labels, benchmark telemetry strings, and prompt placeholders). Replaced hardcoded string literals across 10 client modules (`30-core.js`, `72-hardware.js`, `72-sensevoice.js`, `72-wizard.js`, `72-macros.js`, `72-dictation-modes.js`, `72-status-card.js`, `72-voice-section.js`, `72-dashboard.js`, `72-hooks.js`) with proper `t(...)` lookups. Thanks to `@masteor` (masteor/dsh-voice).

### Added
- **Package Locale Metadata Exports (#312)**: Added localized package manifest metadata files `locale/en.json`, `locale/ru.json`, and `locale/zh.json` containing translated plugin catalog titles and descriptions for DSH Plugin Manager. Exported via `package.json` `exports` and included in npm distribution `files`.

## 0.9.45 - 2026-10-27

### Fixed
- **Windows 11 & Desktop Microphone Diagnostics & Permission Guidance (#15, #300)**: Improved diagnosis and user feedback in FirstRunWizard (`lib/client-src/72-wizard.js`) and recording initialization (`lib/client-src/40-recording.js`) when running inside DeepSeek Desktop (`dsh-desktop`, `dsh-app://`) on Windows 11. Instead of displaying a generic `Permission denied` and misleading "browser popup" instruction, the wizard detects Windows desktop environments and provides an actionable hint directing users to Windows Settings → Privacy & Security → Microphone → "Let desktop apps access your microphone", plus a 1-click shortcut button opening `ms-settings:privacy-microphone`. Device constraints fallback to `{ audio: true }` when specific `deviceId` fails to acquire. Thanks to `@most-silence` for reporting (GitHub #15).

## 0.9.44 - 2026-10-26

### Fixed
- **Dictation Chunk Separator in Composer Insertion (#13, #297)**: Fixed consecutive dictation chunks gluing together without spaces (e.g. `hello` + `world` -> `helloworld`) when using token span insertion or `actions.insertText` in DSH 0.2.1-rc.3+. `insertDraftText` in `lib/client-src/30-core.js` now contextually prepends a separator space when the preceding draft does not end with whitespace or opening brackets, and the incoming chunk does not begin with whitespace or punctuation. Thanks to `@masteor` (GitHub PR #13).

### Added
- **Configurable Low-Volume Threshold (#14, #298)**: Added `lowVolumeThreshold` option (range `0..1`, default `0.08`) to `lib/schema.js` and `GET /dsh-voice/status`. In `lib/client-src/40-recording.js`, the quiet audio level indicator checks against `voice.settings.lowVolumeThreshold` rather than a hardcoded `0.08`, allowing users with quiet headsets or built-in microphones to tune sensitivity or set `0` to disable the hint. Thanks to `@masteor` (GitHub PR #14).

## 0.9.43 - 2026-10-26

### Fixed
- **Desktop Shell & Loopback Origin Compatibility (#12, #295)**: Fixed `forbidden source origin` 403 rejection in `isTrustedCaller` and `hasSameOrigin` (`lib/http-util.js`) when recording audio from DeepSeek Desktop (Electron, Tauri, `dsh-app://app`), sandboxed desktop views (`Origin: null`), or loopback hostname aliases (`localhost:3080` vs `127.0.0.1:3080`). Non-HTTP desktop app schemes and authenticated DSH sessions with `dsh-auth-` cookie are now recognized as trusted callers while preserving strict fail-closed cross-site (`Sec-Fetch-Site: cross-site`) and LAN reverse bridge protections. Thanks to `@StatedFast` for reporting (GitHub #12).

## 0.9.42 - 2026-10-22

### Security
- **Reverse Bridge & LAN Origin Authorization Enforcement (#292)**: Enhanced `isTrustedCaller` and added `hasSameOrigin` in `lib/http-util.js`. Disallowed unauthenticated mutating requests (`PUT /config`, `POST /transcribe`, `POST /polish`) and WebSocket stream upgrades over loopback reverse bridges (such as `dsh-lanmode`) when missing valid `Origin`/`Referer` headers matching `Host`. Programmatic LAN requests must present a valid `x-dsh-voice-token`.
- **Session Token Leak Mitigation & Auto-Rotation (#292)**: Restricted `GET /dsh-voice/status` to only emit `sessionToken` when `hasSameOrigin(req)` is verified, preventing unauthorized LAN clients from harvesting WebSocket session tokens. Added automatic session token rotation upon successful configuration persistence in `PUT /dsh-voice/config`.

### Fixed
- **Streaming Dictation Audio Quota & Engine Bounding (#293)**: Fixed `interim` WebSocket streaming in `lib/host-routes.js` to process strictly the latest audio chunk (`streamChunks[streamChunks.length - 1]`) instead of concatenating the cumulative audio history since session start ($O(N)$ linear byte consumption instead of quadratic $O(N^2)$ accumulation).
- **Interim Local Engine Enforcement (#293)**: Restricted real-time `interim` transcription strictly to local/free zero-cost STT engines (`local-whisper`, `sensevoice`, `browser-webgpu`) with active daemon liveness verification. Disallowed calling paid cloud providers (Deepgram, Groq, OpenAI) during interim stream ticks, eliminating unintended cloud quota burn and duplicate HTTP transcription billing.

## 0.9.41 - 2026-10-21

### Fixed
- **Preview Pill Missing Icons (#11, #290)**: Defined `editIcon` and `sendIcon` SVG builders in `lib/client-src/30-core.js`. Resolves `ReferenceError: editIcon is not defined` when rendering editable preview pill (`renderEditablePreviewPill`) after recording a voice message (🌊), preventing the dock slot from crashing and vanishing. Thanks to `@Lordos-dot` for reporting (GitHub #11).

## 0.9.40 - 2026-10-20

### Fixed
- **Credentials String Ref Unwrapping (#10, #288)**: Fixed `resolveKey` in `lib/index.js` where checking `ref.type` on a primitive string reference caused immediate short-circuiting, and resolved credential objects `{ value, source }` from `ctx.credentials.resolve()` were returned directly instead of extracting `.value`. Resolves all cloud STT providers failing with `no <ENV>` error. Thanks to `@masteor` for reporting and initial PR (GitHub #10).

## 0.9.39 - 2026-10-19

### Added
- **Neural Silero VAD In-Browser Module (#279)**: Added neural voice activity detection (`lib/client-src/36-silero-vad.js`) filtering out mechanical keyboard switches, mouse clicks, sighs, and fan noise via harmonic energy estimation and zero-crossing rate (ZCR). Configurable via `vadEngine: 'silero' | 'amplitude'` in `lib/schema.js` and Hardware Settings card (`72-hardware.js`), with dedicated `/dsh-voice/vad/status` health check.
- **Ultra-Low Latency Streaming WebSocket Channel (#282)**: Implemented bidirectional streaming WebSocket protocol (`lib/ws-framer.js`, `lib/client-src/37-ws-stream.js`, `lib/host-routes.js`) under `/dsh-voice/ws/stream` with RFC 6455 framing and handshake key calculation, session token authentication, live interim preview streaming, and seamless HTTP fallback when WebSocket connection is unavailable.
- **Bundle Size Optimization & Fragment Modernization**: Modernized settings and UI fragments with shorthand element factory and destructuring, ensuring `lib/client.js` is compacted to 249 KB (< 250 KB warning limit, 0 warnings in `pack:check`).

## 0.9.34

### Added
- **Per-Recognition Diagnostics & Breakdown Telemetry (#266)**: Added per-recognition latency breakdown metrics (`vadMs`, `sttMs`, `polishMs`, `totalTookMs`), audio payload byte count, recognized word count, provider attempt status, and failure error reasons in `lib/stats.js` and `lib/host-routes.js`.
- **Anonymized Diagnostic Report Export (#266)**: Added 1-click JSON report export button in Provider Dashboard (`ProviderDashboard` in `lib/client-src/72-dashboard.js`) via dedicated endpoint `GET /dsh-voice/diagnostics/export`, redacting all raw audio streams, base64 payloads, and spoken transcript texts while preserving timing metrics, MIME types, and provider error codes.
- **Comprehensive Audit Completion & Verification (#216)**: Finalized all architectural recommendations, security controls (IPv6 ULA, link-local, supply-chain checks), modularity caps (<600 lines per source fragment), full test coverage (281/281 PASS), and zero-Cyrillic source code integrity across the codebase.

## 0.9.33

### Added
- **First-Run Onboarding & Diagnostics Wizard (#265)**: Integrated interactive first-run wizard (`FirstRunWizard` in `lib/client-src/72-wizard.js`) verifying secure context / HTTPS status, browser audio API support, microphone permission state with direct access request, device selector, live visual volume level meter (RMS signal test), active STT provider & processing area indicator (browser, local server, cloud), and 3-second sample transcription round-trip test. Includes launch button in connection card and full canonical EN + ZH translation parity.

### Fixed
- **IPv6 ULA & CIDR Private LAN Protection (#269)**: Extended `isPrivateLan` in `lib/updater.js` to recognize IPv6 Unique Local Addresses (`fc00::/7` including `fd00::/8`), IPv6 Link-Local (`fe80::/10`), IPv4 Link-Local (`169.254.0.0/16`), IPv4-mapped IPv6, and CIDR subnet notation (`/prefix`), hardening update origin trust verification on local IPv6 and hybrid LAN deployments.

## 0.9.32

### Added
- **4 Dictation Post-Processing Modes (#264)**: Developed 4 distinct post-processing modes: `verbatim` (exact STT output, strictly 0 LLM calls, preserving all code symbols), `clean` (tidy punctuation and filler-word removal without altering facts), `task` (structured into Problem/Goal, Expected Outcome, Constraints, Acceptance Criteria without inventing details), and `note` (extracting key thoughts and action points from dictation).
- **Snapshot Isolation & Pre-Recording Mode Selector (#264)**: Added composer mode cycler pill and recording pill badges. The active mode is captured as an immutable snapshot at recording start; in-flight mode changes apply to subsequent recordings while the current recording is processed using its snapshot.
- **Configurable Dictation Prompt Templates (#264)**: Added settings card in plugin configuration allowing custom prompt templates per mode with `{text}` variable substitution and a 1-click restore to built-in defaults.
- **Dynamic Context-Aware Lexicon Boosting (#167)**: Enhanced `extractContextKeywords()` to inspect composer draft, recent session messages, and open DOM code blocks, forwarding technical tokens and code terms to all STT providers (Deepgram `&keywords=...`, Groq `prompt`, local-whisper `prompt`, SenseVoice, and custom OpenAI providers).
- **Voice Action Macros (#167)**: Added voice macros system (`lib/macros.js`) expanding spoken trigger phrases (exact and prefix matches with `{text}` template interpolation) into structured prompts, complete with settings card to add, edit, and delete user macros.
- **Strict `localOnly` Compliance & Fallback Guarantee (#264)**: Enforced strict loopback-only isolation under `localOnly` mode without cloud leakage; in the event of LLM timeout or failure, the verbatim transcription is preserved and presented with a clear fallback indicator.

## 0.9.31

### Added
- **Editable Preview Before Send (`editablePreview`) (#170)**: Interactive confirmation pill displaying recognized STT transcript before submitting to the agent, with inline editing, Raw vs Polished comparison tabs when `polishSend` is enabled, and complete draft restoration on cancel.
- **Auto-Send Countdown Freeze (#170)**: Clicking Edit immediately stops the auto-send countdown timer, allowing deliberate text adjustments without racing the timer.
- **Conversation Session Pinning & Guard (#170)**: Binds recognition preview state to the active conversation session ID. Switching chats pauses auto-send and triggers a `sessionMismatch` warning, eliminating transcript leakage across conversations.

## 0.9.30

### Fixed
- **DSH 0.2 Persistent Shell `timeoutMs` Validation (GH #9, #261)**: Fixed autostart failure with error `"bash-local: request.timeoutMs must be a positive finite number"` on DSH 0.2.x by setting positive finite `timeoutMs: 60000` on both Whisper and SenseVoice daemon specs in `lib/local-daemon.js`, eliminating `timeoutMs: 0` which is rejected by `@deepseek-ai/dsh-tools` shell execution schema.
- **LAN Same-Origin Updater Trust (#258)**: Updated `isTrustedUpdateRequest` in `lib/updater.js` to accept private LAN same-origin requests (`192.168.x.x`, `10.x.x.x`, `172.16-31.x.x`) matching host header, bringing one-click updater security policy into parity with `isTrustedCaller` on `PUT /config` and other administrative endpoints.
- **Client Updater Status Kind & Color Heuristic (#259)**: Replaced fragile substring heuristics (`updaterMsg.includes('fail') || updaterMsg.includes('失败')`) in `lib/client-src/72-updater.js` with structured status state `updaterMsgKind` (`'ok' | 'err' | 'warn'`) in `lib/client-src/72-hooks.js`, ensuring update failure messages correctly render in warning color under Russian and other non-English locales.
- **Stray Release Artifacts Cleaned from Working Tree (#260)**: Removed stray release archive files from repository root and verified clean packaging without unversioned artifacts.

### Added
- **Repository Standard Root Files (#256)**: Added canonical `index.md`, `AGENTS.md`, and executable `deploy.sh` to repository root and tracked them in version control.
- **Browser Secure Context Microphone Documentation (#257)**: Documented browser Secure Context (HTTPS or localhost) requirement for `navigator.mediaDevices.getUserMedia` across `README.md`, `README.ru.md`, and `README.zh.md`, explaining browser security restrictions when accessing DSH over LAN without HTTPS.

## 0.9.29

### Fixed
- **In-Browser WASM Whisper Offline Fallback (#168)**: Implemented graceful fallback to `@huggingface/transformers` with `{ device: 'wasm', dtype: 'q8' }` in `lib/client-src/35-webgpu.js` when `navigator.gpu` is absent or WebGPU pipeline initialization fails. Exposed `isWasmSupported` and `isOfflineSupported` on `voice.webGpu`.
- **Physical RKNN Model Existence Guard (#168)**: Enforced strict physical filesystem check (`existsSync(modelPath)`) in `resolveSensevoiceProvider` and `buildSensevoiceArgs` (`lib/sensevoice-installer.js`) before enabling `--provider=rknn`. Missing or non-existent `.rknn` files truthfully fall back to CPU (`cpu`) rather than claiming an active hardware accelerator. Documented that physical RK3588 NPU acceleration requires compatible RK3588 hardware.

## 0.9.28

### Fixed
- **Truthful Effective Provider & RKNN Fallback (#221)**: Implemented `resolveSensevoiceProvider` in `lib/sensevoice-installer.js` ensuring hardware acceleration configurations (`rknn`/`rknpu`) are backed by compatible `.rknn` model files; automatically and safely falls back to CPU when standard ONNX models are detected. Exposed `effectiveSensevoiceProvider` in `GET /dsh-voice/status` for truthful runtime introspection.
- **Volatile Configuration Box Unwrapping on Live Path (#227)**: Added `isVolatileRef` and `plainConfig` in `lib/index.js` to unwrap Schemastery volatile boxes (`{ get: [Function] }`) on the `live(sctx)` path prior to `BaseConfig` validation and before returning to callers, preserving reactivity while eliminating raw box leakage. Added fallback to `describeRow()?.config`.
- **Linguistic Processing Data Boundary Formalization (#122)**: Documented functional linguistic data boundaries in `docs/design/DESIGN.md`, defining Russian tokens strictly as functional linguistic processing data (voice triggers, stop-words, numerals, punctuation). Enforced zero Cyrillic comments codebase-wide with automated regression test `test/linguistic-data.test.mjs`.
- **Client & Autostart Test Suite Algorithm Deduplication (#214)**: Exported client production utility implementations (`waitStop`, `currentLevel`, `accentColor`, `softColor`) under `exports._test` in `lib/client-src/90-close.js` and rebuilt client bundle. Refactored `test/client-logic.test.mjs` and `test/autostart.test.mjs` to execute real production code rather than local duplicate mock algorithms.

## 0.9.27

### Fixed
- **Parameterized Lock Paths Across All Documentation (#205)**: Replaced personal user path examples in `README.md`, `README.ru.md`, and `README.zh.md` with canonical parameterized profile paths (`~/.dsh/profiles/<profile>/package.json.lock`).
- **Complete Controlled Operator Recovery Workflow (#205)**: Fully documented the 4-step controlled operator recovery procedure: establishing an exclusive maintenance window, verifying process quiescence and non-ownership via system tooling (`ps`/`pgrep`/`lsof`/`fuser`), removing only confirmed orphan lockfiles without recursive/force flags, and resuming operations. Explicitly noted that filesystem errors (`EACCES`/`EIO`) require filesystem inspection rather than lockfile deletion.
- **Controlled Recovery Directives in Diagnostics (#205)**: Updated `formatLockDiagnostic` and EN/ZH client localization strings to direct operators to the documented controlled recovery workflow instead of isolated deletion instructions.

## 0.9.26

### Fixed
- **Neutral Profile Lock Diagnostics & Error Code Preservation (#205, #216)**: Added `formatLockDiagnostic` in `lib/updater.js` providing neutral diagnostics when `package.json.lock` is present (identifying the active PID or specifying operator manual recovery requirements). Ensured filesystem access error codes (such as `EACCES` or `EIO`) are preserved and exposed in `installExact` errors and HTTP 409 API responses.
- **Client Error Formatting & Localization (#205, #216)**: Added localized EN/ZH diagnostic messages in `10-locale.js` and `72-hooks.js` for profile locks and filesystem error codes, rebuilding `lib/client.js`.
- **Documentation of Operator-Recovery Lock Policy (#205, #216)**: Added documentation across `README.md`, `README.ru.md`, and `README.zh.md` detailing the profile lock policy (*contenders never remove existing locks*) and manual operator recovery instructions (`rm <profile-dir>/package.json.lock`).
- **Persisted Install Lifecycle & Fail-Closed Test Suite (#205, #216)**: Added actual sandbox execution tests in `test/updater.test.mjs` verifying fail-closed `checkProfileLock` behavior for `EACCES`/`EIO` and all 4 child lifecycle states in `installExact` (success, nonzero exit, spawn error, timeout SIGTERM->SIGKILL escalation) with foreign lock preservation (245 passing tests).

## 0.9.25

### Fixed
- **Canonical Read-Only Profile Lock Policy (#205, #216)**: Transitioned `checkProfileLock(profileDir)` to a strict read-only lock verification policy adhering to the DSH canonical rule: the contender never removes an existing lock; orphan lock recovery is strictly an operator action. Eliminated sequential PID polling and removed `unlinkSync` entirely, closing the fundamental TOCTOU vulnerability demonstrated by audit probe 83719.
- **Fail-Closed Lock Error Handling (#205, #216)**: Any filesystem error accessing the lockfile (such as `EACCES` or `EIO`) returns `{ locked: true, pid: null, error: err.code }`, fail-closing instead of misinterpreting access errors as an unlocked profile.
- **Child Exit Cleanup Decoupling (#205, #216)**: Removed redundant `checkProfileLock` invocation in `installExact` child process error/exit handlers, ensuring the parent does not touch foreign profile locks on process termination.

## 0.9.24

### Fixed
- **Post-Fifth-Read Lockfile Verification (#205)**: Added post-fifth-read attribute check (`statSync: mtimeMs, size`) and confirmatory PID observation (`readLockPid`) in `checkProfileLock` before removing stale lockfiles. If a concurrent process writes a live successor lock during or after the fifth PID read (reproducing comment #83598 `live_successor_after_final_fifth_read`), the lockfile is preserved on disk, live PID is returned, and `unlinkSync` is aborted. Unlinking now requires unanimous agreement across all five observation steps (`p1 === pid && p2 === pid && p3 === pid && finalPid === pid && postPid === pid`).
- **Audit Probe Coverage for Fifth-Read Seams (#214)**: Added regression coverage in `test/audit-fixes.test.mjs` reproducing the exact `live_successor_after_final_fifth_read` probe from comment #83598 (242 passing tests).

## 0.9.23

### Fixed
- **Profile Lock Final Observation Gap Closure (#205)**: Added immediate pre-unlink PID verification (`finalPid = readLockPid(lockPath)`) in `checkProfileLock`. Eliminates the observation window between `statSync` and `unlinkSync`, preventing successor lockfile deletion when a concurrent installer writes after the final stat check or writes with identical file metadata. Requires unanimous verification across all inspection reads before unlinking stale lockfiles.
- **Audit Probe Coverage for Concurrent Stat Seams (#214)**: Added regression coverage in `test/audit-fixes.test.mjs` reproducing both `after-final-stat` and `same-stat-after-final-read` audit probe scenarios from comments #83241 and #83244 (241 passing tests).

## 0.9.22

### Fixed
- **Lockfile Stat Verification & TOCTOU Elimination (#205)**: Added filesystem metadata verification (`statSync: mtimeMs, size`) in `checkProfileLock` before removing stale lockfiles. If a concurrent writer modifies or acquires `package.json.lock` at any point during inspection (including on final reads), the lockfile is preserved, live PID is re-read, and `{ locked: true, pid }` is reported.
- **Comprehensive Audit Probe Suite (#214)**: Added regression coverage in `test/audit-fixes.test.mjs` matching the final-lock audit probe for 4th-read concurrent lock acquisition (239 passing tests).

## 0.9.21

### Fixed
- **Daemon Readiness Polling Unblocked (#191)**: Guard `child.result()` awaiting in local daemon health polling loops so it only executes when the child process enters a terminal status (`killed`, `completed`, `exited`, `failed` or non-null `exitCode`). When status is `'running'`, polling proceeds unimpeded to verify HTTP readiness without waiting for the process to terminate.
- **Sequential Successor Lock Protection (#205)**: Perform verified sequential reads in `checkProfileLock` before unlinking stale lockfiles. If a concurrent writer claims the lock with a living PID on subsequent checks, preserve the file and report `{ locked: true, pid }`.
- **Audit Probe Regression Coverage (#214)**: Added regression tests verifying daemon startup completion without blocking running processes and successor lock retention across sequential write intervals (238 passing tests).

## 0.9.20

### Fixed
- **Native Multiphase Dictation TokenSpan Refresh (#198)**: Refresh `target.span` via `actions.captureInsertion()` on each successful text insertion in multiphase dictation, ensuring subsequent cut segments and the final tail chunk receive advancing `draftRev` revisions rather than stale revision 1.
- **Rejected Insertion Auto-Send Suppression (#198)**: Suppress transition to `phase: 'pending'` and keep `voice.pending` null when `appendDraft` fails (e.g. revision rejected due to concurrent user edits), preventing `submitPending()` from auto-submitting uninserted voice drafts over user input.
- **Concurrent Live Lock Cleanup Guard (#205)**: Perform a follow-up confirmation read of `readLockPid(lockPath)` before unlinking in `checkProfileLock`; preserve the lockfile and report `{ locked: true, pid }` if a concurrent successor process acquired the lock during stale inspection.
- **Local Daemon Stderr Diagnostics & Result Rejection (#191)**: Call `child.readOutput()` (with fallback to `read()`) and catch `child.result()` rejections across Whisper and SenseVoice daemons, exposing underlying spawn and termination stderr diagnostics instead of masking them behind generic exit messages.
- **Comprehensive Audit Verification Suite (#214)**: Added regression tests in `test/audit-fixes.test.mjs` verifying multiphase TokenSpan progression, rejected-insert pending suppression, successor lock retention, and spawn stderr propagation across 236 passing tests.

## 0.9.19

### Fixed
- **Native TokenSpan & Draft Revision Protection (#198)**: Pass captured native `TokenSpan` into `actions.insertText(text, span)` and eliminate fallback to `setDraft` when `insertText` rejects or throws on revision mismatch, ensuring user draft edits made during recognition are never overwritten.
- **Composer Session Isolation on Chat Switch (#198)**: Bind initiating session target across all pending phases (`message`, `dictation`, browser recognition), ensuring `submitPending()` and spoken composer actions strictly submit to the initiating session rather than the switched active session.
- **Race-Free Profile Lock Cleanup (#205)**: Remove destructive rename coordination in `checkProfileLock` and verify dead PID before unlinking in-place on-disk, completely eliminating the file-absence race window where concurrent successor lockfiles were hidden and overwritten.
- **Modern DSH ShellExecution Async Result Contract (#191)**: Correctly await async `child.result(): Promise<ShellRunResult>` in local daemon handling, extracting exit code and provider `stderr` output instead of masking crashes behind generic failure messages.
- **Sherpa-ONNX RKNN Runtime Guard (#221)**: Guard against passing `--provider=rknn` when loading ordinary `.onnx` models, automatically switching to sibling `.rknn` models if present or falling back to CPU execution to prevent runtime crashes.
- **Authentic Audit Probes Regression Test Suite (#214)**: Added regression tests matching Codex audit probes covering native TokenSpan revision guards, session switch submission isolation, concurrent lock race protection, daemon exitcode/stderr parsing, and RKNN ONNX guards (232 tests passing).

## 0.9.18

### Fixed
- **Browser STT Stop Lifecycle & Final Result Insertion (#225)**: Keep `activeOpId` active during normal `SpeechRecognition.stop()` by transitioning to `phase: 'finishing'`, ensuring the trailing final transcript chunk is safely appended to the initiating composer and queued for dispatch.
- **Microphone Stream & Web Audio Node Leaks (#226)**: Wrap post-`getUserMedia` stream initialization in `openMic` with defensive try/catch, immediately terminating all tracks and closing partially created audio context nodes if `MediaRecorder` or audio graph construction fails.
- **Strict FIFO Dictation Queue (#197)**: Sequentialize phrase chunk processing and tail segment insertion through an unbroken `dictationQueue` promise chain, preventing out-of-order text insertion when cutting long utterances.
- **Composer Session Isolation (#198)**: Bind transcription results to the initiating composer target and insertion span, preventing late STT callbacks from leaking into switched active sessions.
- **Post-Disposal Audio Dispatch Prevention (#203)**: Add strict disposal guards before and after `MediaRecorder.stop()` completion, preventing late stop events from triggering network requests or mutating plugin phase.
- **Modern DSH 0.2 ShellExecution Contract (#191)**: Handle process state (`running`, `completed`, `killed`, `exited`, `failed`) and `done` promise in daemon management without false 30s timeouts, configuring `onExpiry: 'none'`.
- **Middle-Chain WebGPU Fallback & Empty Result Fallthrough (#220)**: Execute head providers via host STT before delegating to in-browser WebGPU, falling through to remaining host providers if WebGPU returns empty text or errors.
- **Concurrent In-Flight Model Load Deduplication (#222)**: Share in-flight model loading Promises in `_webGpuPipelines` across concurrent invocations to prevent redundant network downloads and memory allocations.
- **Atomic Profile Lock Coordination (#205)**: Employ atomic file renaming (`renameSync`) during stale lock inspection to eliminate TOCTOU race windows against live successor processes.
- **Modular Route & Hotkey Decomposition (#180)**: Extract HTTP endpoints to `lib/host-routes.js` (bringing `lib/index.js` to 201 lines) and extract hotkey matching to `lib/client-src/42-hotkey.js`, keeping all source files strictly under project limits.
- **Strict Quality Enforcement & Force Flag Elimination (#214)**: Eliminate `force: true` options across file system operations and tests, verifying clean execution across 227 authentic behavioral tests.

## 0.9.17

### Fixed
- **VoiceSection Render TDZ ReferenceError (#218)**: Reordered state and status fetch declarations before initializing `useSensevoiceInstaller`, eliminating crash on settings view load.
- **VAD Dictation cutPhrase opId ReferenceError (#219)**: Correctly preserved and resolved `opId` in `openMic` and `cutPhrase`, preventing speech segment cutting crashes.
- **WebGPU Chain Ordering & Empty Transcription Fallthrough (#220)**: Respected exact `_activeChain` priority, falling through to host STT on empty WebGPU recognition and querying host STT first when WebGPU is placed as fallback.
- **Sherpa-ONNX RKNN Integration (#221)**: Standardized RK3588 NPU acceleration flags to official `--provider=rknn` and automatically normalized legacy `rknpu` values.
- **Multi-Model WebGPU Pipeline Caching (#222)**: Replaced single pipeline reference with multi-model cache Map keyed by model name, correctly syncing `webgpuModel` and `localOnly` through `modeChain`.
- **Modular Server Daemon Extraction (#180)**: Decomposed daemon process management into `lib/local-daemon.js`, keeping `lib/index.js` and all library modules strictly under 600 lines.
- **Asynchronous Daemon Shell Execution (#191)**: Awaited `ctx.shell.execute` and handled process spawn failures immediately without incurring 30s timeout delays.
- **Browser STT & Disposal Lifecycle Guards (#198, #203)**: Bound recognition actions to operation IDs and set `voice.disposed = true` on unmount to block late insertions.
- **Updater Lock Removal Race Protection (#205)**: Re-verified lock file PID before unlinking stale lock files, preventing deletion of active locks held by successor processes.
- **Local-Only Policy Enforcement (#209)**: Preserved `localOnly` setting in client `modeChain` and filtered out external cloud-based browser recognition when enabled.
- **Authentic Behavioral Execution Tests (#214)**: Added comprehensive Node.js VM execution test suite covering real client components and daemon lifecycle.

## 0.9.13

### Fixed
- **HTTP 413 Connection Teardown (#207)**: Deliver clean HTTP 413 JSON responses with `Connection: close` and gracefully drain/close sockets on oversized request bodies, eliminating premature socket destruction and client `ECONNRESET`.
- **UI Localization Coverage (#212)**: Localize previously hardcoded interface strings (`Voice input`, `Assistant speaking (gated mode)`, `Update completed successfully.`, `(spoken -> replacement)`, `Error:`) through the locale registry `t()` helper, adding symmetric translations to English and Chinese dictionaries.
- **Web Speech Privacy Disclosures (#210)**: Update documentation across `README.md`, `README.ru.md`, and `README.zh.md` to accurately reflect Web Speech API network transmission (vendor cloud processing in Chrome) versus true offline engines (`whisper`, `sensevoice`).
- **Design Contract Synchronization (#187)**: Align `docs/design/DESIGN.md` with live production endpoints (`/config`, `/sensevoice-installer`, `/api/dsh-voice/update`) and modern UI slots (`plugins.item`, `plugins.row.config`).
- **Syntax Gate & Packaging Enforcement (#103)**: Introduce dedicated `scripts/lint.mjs` checking syntax across all files in `lib/`, `scripts/`, and `test/`, and enforce `pack:check` size limits and linting in `pretest`.
- **Behavioral Route & Production Logic Testing (#97, #214)**: Add full behavioral test coverage for host routes (`/status`, `/polish`, `/transcribe`), and eliminate duplicate algorithms in tests by testing real production modules (`tool.js`, `transcribe-core.js`, `client._test`).

## 0.9.12

### Fixed
- **Settings Persistence & Error Propagation (#204)**: Propagate failures when persisting via legacy `scope.set` instead of suppressing them, and prevent duplicate writes when modern `settingsService` has already persisted.
- **Optimistic Concurrency (#215)**: Return revision on `GET /config` and enforce `expectedRevision` checks on save, returning HTTP 409 Conflict on revision mismatch to prevent parallel form submissions from silently overwriting concurrent changes.
- **Canonical Language & Chinese Selector (#208)**: Represent auto-detect as canonical empty string `''` and add Chinese (`zh`) to the language selector, preserving unknown/custom language codes.
- **Web Speech Language Policy (#201)**: Resolve browser recognizer language using document/interface and navigator language when set to auto instead of hardcoding `ru-RU`, documenting Web Speech limitations.
- **Truthful Updater Status (#213)**: Distinguish loading, unknown, check failure, and up-to-date states in `UpdaterCard`, eliminating hardcoded version fallback and false positive success badges.
- **Plugin Lifecycle Event Listeners (#203)**: Encapsulate TTS listeners (`dsh:tts:start`, `dsh:tts:stop`), `settings-saved`, `pagehide`, and `beforeunload` in `ctx.effect` with symmetric disposal and teardown on unmount.
- **Settings CSS Scoping (#211)**: Scope all `.cb-*` style rules to `.dvo-settings-root` and manage the `<style>` tag lifecycle via `ctx.effect` to prevent styles from leaking into adjacent plugin cards.

## 0.9.11

### Fixed
- **Push-to-Talk Hold Gesture (#195)**: Keep `VoiceButtons` mounted during hold, retain pointer capture (`setPointerCapture`), and bind global window listeners for `pointerup`, `pointercancel`, and `blur` to prevent stuck recording states.
- **Modifier-First Hotkey Release (#196)**: Detect modifier key release (`Control`, `Alt`, `Shift`, `Meta`) in compound hotkeys to cleanly terminate push-to-talk holds when the modifier is released before the main key.
- **Dictation FIFO Tail Ordering (#197)**: Sequence the final audio chunk through `dictationQueue` to guarantee strict FIFO text insertion and prevent out-of-order text fragments.
- **Browser Recognizer Lifecycle (#202)**: Set `stopped = true` and call `recognition.abort()` on fatal errors to prevent infinite restart loops, abort previous recognizer on wake-word transition, and await completion of the final audio segment upon stop.
- **Spoken Action Handlers (#199)**: Unify spoken actions (`send`, `clear`) using standard `InputActions` contract (`submit()`, `setDraft('')`), reporting an error if the composer is unavailable.
- **Spoken Newline Formatting (#200)**: Preserve newlines (`
`, `

`) across `tidyPhrase`, `applyVoiceCommands`, and `insertDraftText` without stripping whitespace or inserting spurious spaces.

## 0.9.10

### Fixed
- **ASR Shell Compatibility (#191)**: Support modern DSH 0.2 `ctx.shell.execute` and `ShellExecution` lifecycle for local Whisper and SenseVoice engine autostart.
- **ASR Start Latch (#192)**: Ensure `startingWhisper` and `startingSensevoice` latches are unconditionally released via try/finally across all early exit paths.
- **SenseVoice Settings Persistence (#193)**: Persist SenseVoice installer model path and autostart configuration via modern `SettingsForms` `settingsService` adapter.
- **Composer Reload Settings Sync (#194)**: Synchronize `vadSilenceMs` and `autoSendMs` from host `/status` on page reload without requiring the user to open the settings card.

## 0.9.9

### Fixed
- **Settings Form State (#190)**: Lift jargon state to parent form to prevent `ReferenceError: jargonInput is not defined` when saving settings.
- **Privacy Enforcement (#209)**: Enforce strict `localOnly` mode across Web Speech ASR and text polish helpers to block cloud fallbacks when privacy is enabled.
- **Async STT Cancellation (#198)**: Track active operation ID across async STT processing to prevent late insertion or auto-sending of canceled speech.
- **Updater Lock Hygiene (#205)**: Preserve unparsed or empty lockfiles during atomic lock checks in plugin updater to prevent premature lock deletion.
- **Updater Timeout Escalation (#206)**: Await child process exit on updater timeout and escalate SIGTERM to SIGKILL after 1s grace period.

## 0.9.8

### Fixed
- **Peer gate on DSH 0.2.0-rc.1** (#58): DSH skips a profile bundle whose `peerDependencies` exclude the running version, so this plugin was absent from the profile with no error in the UI. Every `@deepseek-ai/dsh-*` peer now names both the 0.1.7-rc.2 and 0.2.0-rc.1 lines, because semver does not admit a prerelease of the next minor into a range that does not name it.

Notable changes to `@goodandready/dsh-voice`.

## 0.9.7

### Fixed
- **Lifecycle effect disposal.** Wrap client slot injections (`conversation.input.right`, `conversation.input.dock`, `plugins.item`, `plugins.row.config`, `settings.plugin.item`) and host volatile event listeners (`loader/volatile-update`, `settings/document-updated`, `config`) in `ctx.effect` returning disposers to prevent listener and slot leaks across plugin reloads (#183).
- **Localization translator prop inheritance.** Pass `t` prop to `ChainEditor` and `CustomEditor` to ensure nested components utilize the contextual translator, preventing variable shadowing and untranslated labels (#185).

### Refactored
- **Client code modularity.** Decompose monolithic 1023-line `72-voice-section.js` down to 540 lines across 7 modular fragments: `72-status-card.js`, `72-hardware.js`, `72-hooks.js`, `72-sensevoice.js`, `72-jargon.js`, `72-dashboard.js`, and `72-updater.js` (#184).
- **Dead import elimination.** Remove 11 unused imports in `lib/index.js` and `lib/sensevoice-installer.js` (#186).

### Documentation
- **Design contract completeness.** Update `docs/design/DESIGN.md` to document all live HTTP endpoints (`/config`, `/sensevoice-installer`, `/update`), tool schemas (`transcribe_audio`), and client slot seats (#187).

## 0.9.6

### Fixed
- **SenseVoice installer archive path validation & auto-extraction.** Robust archive extraction and cleanup (#178, #179).
- **Language detection & audio architecture enhancements.** Enhanced language detection fallback and robust ffmpeg conversion (#180, #181).

## 0.9.4

### Security
- **Route caller verification hardening.** Evaluate `Sec-Fetch-Site: cross-site | same-site` rejection and `Origin`/`Referer` validation against `Host` prior to loopback address checking in `isTrustedCaller`, and enforce `Content-Type: application/json` or `application/octet-stream` for POST/PUT/PATCH mutations to prevent simple cross-site form CSRF behind reverse proxies (#173).

### Fixed
- **Base64-expanded payload body limit and 413 error status.** Expand body read cap in `/dsh-voice/transcribe` to `Math.ceil((maxFileBytes * 4) / 3) + 64 KiB` to support base64-encoded audio up to 25 MiB, and return structured HTTP 413 (`code: 'too-large'`) when body size limit is exceeded (#174).
- **Public recognition language default & conditional Russian normalization.** Decouple default `language` in `dictation` and `message` configurations to `''` (`auto`), enabling automatic language detection across providers. Gate Russian numeric parsing (`wordsToDigits`) and tech slang replacements (`applyJargonDictionary`) behind `isRussianLang` checks, activating them only when language is Russian or contains Cyrillic characters (#175).
- **Self-updater lockfile resilience & supply-chain policy preservation.** Retain pnpm supply-chain verification by removing `--config.minimumReleaseAge=0` from updater arguments. Add `checkProfileLock` to return HTTP 409 when `package.json.lock` is held by a running PID, and clean up abandoned lockfiles on timeout or process exit (#176).

## 0.9.3

### Fixed
- **Hotkey lifecycle cleanup singleton.** Ensure existing `keydown`/`keyup` document event listeners are cleaned up across plugin reloads, hotkey rebinds, and composer unmounts using a dedicated singleton (`clearGlobalHotkey` / `window.__dsh_voice_hotkey_cleanup`) (#171).
- **Composer editable key filtering.** Allow multi-key combinations (e.g. `Ctrl+Space`, `Alt+V`) and function keys (`F1`-`F12`) to trigger voice recording inside textareas and contenteditable inputs, while preventing accidental triggers on standard typing and suppressing character insertion (#171).
- **Immediate hotkey persistence & multi-key combo capture.** Capture key combinations in Settings UI, update active listener immediately upon key binding without requiring manual save, and synchronize persisted settings (#171).

## 0.9.2

### Fixed
- **Voice actions client delivery.** Forward `action` from `sendAudio` in `lib/client-src/30-core.js` so hands-free spoken actions (`send`, `cancel`, `clear`, `newline`) execute properly in the client recording loop (#156).
- **Jargon editor input state decoupling.** Maintain distinct raw editing state `[jargonInput, setJargonInput]` in `VoiceSection` to prevent partial keystrokes from being wiped out before delimiters are typed (#157).
- **SenseVoice mandatory tokens parameter.** Wire `findTokensFile` into `startSensevoice` in `lib/index.js`, passing mandatory `--tokens` to `sherpa-onnx-offline-http-server` on startup (#158).
- **SenseVoice installer archive cleanup.** Unlink `sensevoice.tar.bz2` immediately after extraction and on download failure, reclaiming ~150 MB disk space (#159).
- **Status fetch recovery.** Reset `chainsPromise = null` on error in `modeChain()`, preventing temporary network hiccups from permanently disabling voice recording (#160).
- **Chinese voice commands & structured prompts.** Add Chinese speech commands to `extractVoiceActions` (`发送`, `取消`, `清空`, `换行`) and `submitToStructuredPrompt` (`是`, `好`, `确认`, `同意`, `不`, `否`, `取消`) (#163).

### Refactored
- **Lifecycle tool disposal.** Wrap `ctx.tools.register(transcribe_audio)` in `ctx.effect`, ensuring clean tool unregistration during plugin reload (#161).
- **Code hygiene & deduplication.** Remove duplicate `isAutoLang` definition in `lib/index.js`, importing the canonical helper from `./provider-http.js` (#162).
- **Client build parity check.** Add `scripts/build-client.mjs --check`, `npm run build:check`, and `test/build-parity.test.mjs` to ensure generated `lib/client.js` stays in sync with `lib/client-src/` (#164).

## 0.9.1

### Security
- **Route source authorization hardening.** Strictly reject `sec-fetch-site: same-site` cross-origin requests on POST routes (`/dsh-voice/transcribe`, `/dsh-voice/polish`, `/dsh-voice/config`, `/dsh-voice/sensevoice-installer`), enforcing strict same-origin or loopback caller verification (#117).
- **SenseVoice installer status protection & path redaction.** Guard `/dsh-voice/sensevoice-installer` GET and POST with trusted caller verification (403 for untrusted requests) and redact absolute filesystem paths from model and token status responses to prevent server directory layout disclosure (#153).
- **Audio tool path boundary & magic-byte validation.** Enforce strict boundary validation (`isPathUnderRoots`) against allowed roots (`allowedAudioDirs`, `~/.dsh`, `tmpdir`, `cwd`) before `stat`/`read` in `transcribe_audio` tool, protect against realpath symlink traversal escapes, and validate audio magic bytes independently of file extension (#152).

### Fixed
- **Jargon editor placeholder localization.** Localize user dictionary placeholder examples in English and Chinese locale dictionaries (`jargonPlaceholder`) instead of hardcoding Russian literals (#151).
- **Release artifact hygiene & package verification.** Relocate release archives outside the source tree, exclude `*.tgz` and `.worktrees/` via `.gitignore`, and update `npm run pack:check` to guard against stray tarballs and support npm 12 pack JSON output (#154).

## 0.9.0

### Added
- **Host settings persistence route (`/dsh-voice/config`).** Added dedicated host route for reading (`GET`) and updating (`PUT`/`POST`) plugin configuration directly on the server, solving DSH network limitations where client-side settings persistence is blocked in non-loopback environments (Gitea #149).
- **Security & validation for config routes.** Implemented fail-closed caller verification (`isTrustedCaller`), allowed HTTP method enforcement, 503 handling when settings service is unavailable, and full schema validation against `BaseConfig`.

### Changed
- **Client settings card (`VoiceSection`) network-ready.** Fetches `/dsh-voice/config` on mount to render and populate settings even when kernel `configForms` reports `unavailable` or `writable: false` over the network. Saves directly via HTTP `PUT /dsh-voice/config` with clear error toasts on failure and loopback `scope.set` best-effort sync.

### Fixed
- **Hotkey typing collision guard.** In `installHotkey`, non-modifier hotkeys (such as letter keys) no longer trigger voice recording when typing inside text inputs, textareas, or `contenteditable` elements.

## 0.8.38

### Fixed
- **whisper-server & SenseVoice autostart on deferred settings loading.** Autostart is wired to trigger once Cordis `settings` service finishes deferred initialization, on `scope.watch()` settings updates, and on `loader/volatile-update`, `settings/document-updated`, and `config` events (GooDAnDReaDY/dsh-voice#8, Gitea #147).
- **Extended autostart healthcheck timeout.** Increased healthcheck timeout from 10s to 30s to reliably support cold model loading on Apple Silicon (Metal) and CPU.
- **Premature child process exit detection.** Added immediate exit code check so failed binary launches fail fast with a descriptive error instead of waiting for the full timeout.

## 0.8.37

### Fixed
- **Settings form appears on DSH 0.1.7-rc.1.** Config fields are declared with `.volatile()` so `@deepseek-ai/dsh-settings` recognizes the plugin's editable configuration schema and announces the `dsh-voice` namespace to client forms (GooDAnDReaDY/dsh-voice#7, Gitea #145).
- **Volatile configuration decoding.** `createConfigReader` unwraps volatile `.get()` nodes on modern DSH cores while caching resolved values across requests.
- **Client slot cleanup.** Removed dead `settings.plugin.item` registration while preserving `plugins.item` and `plugins.row.config`.

## 0.8.36

### Fixed
- Settings no longer wait on the removed settingsScope service. The client uses configForms (#143).

## 0.8.35

### Fixed
- **Windows: hide console windows for spawned processes.** Pass `{ windowsHide: true }` to `ffmpeg` audio conversion in `lib/wav.js` and `tar` archive extraction in `lib/sensevoice-installer.js`. On Windows under Electron (DSH Desktop GUI), this prevents the brief black console window (`conhost.exe`) flash when invoking child processes (GooDAnDReaDY/dsh-voice#6, Gitea #141).

## 0.8.34

### Fixed
- **localOnly accepts SenseVoice.** A chain that uses only the local SenseVoice engine no longer fails closed with a whisper-only error.
- **SenseVoice installer lifecycle.** The download waits for disk backpressure and closes the file if the transfer fails. Reloading the plugin removes the installer route.
- **Health checks no longer leave timers behind** when whisper.cpp or SenseVoice is down.
- **Jargon replacements reuse compiled expressions** instead of building a new RegExp for every phrase.
- **Docs no longer advertise `/dsh-voice/realtime`.** That WebSocket route is not implemented.
- **GitHub mirror keeps `lib/*.js`.** The publication allowlist expands npm `files` globs, so the plugin sources are part of the sanitized tree.

## 0.8.33

### Fixed
- **Settings reachable again on the plugin's own page**: the current DSH core
  (0.1.6-alpha.2) renders a plugin's configuration page only for entries registered
  in the plugin-list seat `plugins.item` — that is how `dsh-agentrouter` and
  `dsh-agent-orchestrator` show their settings, while the row seat and the legacy
  card alone leave the page without the form. The view-aware `PluginCard` is now
  registered there too (`id: 'dsh-voice'`, order 60, static label); the row seat and
  `settings.plugin.item` stay as fallbacks. The change lives in
  `lib/client-src/73-plugin-card.js` and `lib/client.js` was rebuilt.

## 0.8.32

### Added
- **1-Click SenseVoice-Small Installer**: On-demand download and unpacking of the ultra-fast local SenseVoice-Small ONNX model (`model.int8.onnx`, `tokens.txt`) to `~/.dsh/models/sensevoice` via loopback endpoint `/dsh-voice/sensevoice-installer`.
- **Gated Turn-Taking & Echo Prevention**: Automatically mutes the microphone input when the assistant is speaking (`dsh:tts:start` and `dsh:tts:stop`), avoiding acoustic echo and feedback into transcripts.
- **Barge-In Speech Interruption**: True voice barge-in support allowing immediate interruption of ongoing assistant speech when the user begins talking.
- **Live Ghost Text Interim Preview**: Dynamic interim transcript preview inside the recording pill before the final sentence chunk is finalized.
- **SVG Silence Ring Timer**: Visual circular SVG timer animation in the composer dock during the pending auto-send delay.
- **Hands-free Voice Action Commands**: Voice-triggered control commands ("send", "cancel", "clear", "new line") executing directly without cluttering draft text.
- **Interactive Structured Prompt Voice Answers**: Spoken phrases can automatically select and trigger options in active modal question prompts.
- **Developer Lexicon & IT Jargon Correction**: Phonetic auto-correction of programming slang and technical terms (GitHub, Docker, Kubernetes, pnpm, etc.) with customizable dictionary editing in Settings.
- **Individual Toggle Switches**: Every enhancement feature can be independently toggled on or off directly in the Settings Card.

## 0.8.31

### Fixed
- **The plugin no longer breaks the whole client layer**: the two composer
  registrations (`conversation.input.right`, `conversation.input.dock`) declared
  `label` but no `locale`, so the core resolved the label through an empty inject
  face and threw `cannot get property "t" without inject` while building the slot
  snapshot. That exception aborted the client batch, which is why the Settings
  sections and every plugin settings card disappeared. Both entries now declare
  `locale: NS`.
- **Settings reachable again**: the settings card registered into
  `settings.plugin.item`, a slot the current DSH core (0.1.6-alpha.2) no longer
  renders. The surface now registers into the Plugins page row seat
  `plugins.row.config` first, keyed `@goodandready/dsh-voice#dsh-voice`
  (`rowConfigKey(package, rowId)`): the plugin's row gains a configure control whose
  page is the settings form (`view: 'page'`, open and without our card chrome) plus
  a one-line state for `view: 'summary'`. The legacy seat stays as a fallback.

### Added
- This changelog.


## [0.9.38] - 2026-10-19

### Added
- **Visual Microphone Clipping & Low Volume Indicator (#283)**:
  - Real-time time-domain analysis in `currentLevel(rec)` using `AnalyserNode.getByteTimeDomainData` detecting digital clipping (samples reaching <= 1 or >= 254 on 8-bit scale).
  - Weak signal detection when speech was present (`hadSpeech`) but RMS amplitude is below 0.08 (< -38 dBFS).
  - Smooth 800ms decay smoothing to prevent rapid UI flickering.
  - Dynamic visualizer wave/orb tinting using DSH CSS variable tokens (`var(--dsw-alias-state-warning-primary)` for clipping and `var(--dsw-alias-label-secondary)` for weak signal).
  - Status indicator badges in recording pill with tooltips: `Clipping` / `Low signal`.
  - Diagnostic metrics tracking in `statsTracker.recordDiagnostic` and `/dsh-voice/transcribe` (`clipping`, `lowVolume`).
- **Undo Last Chunk via Voice Command & Shift+Tab (#285)**:
  - Spoken undo triggers in Russian, English, and Chinese: `отмени последнее`, `сотри последнее`, `удали последнее`, `откати последнее`, `undo`, `undo last`, `undo chunk`, `撤销`, `撤销上一句` in `extractVoiceActions` (`lib/normalize.js`) and `SESSION_COMMANDS` (`lib/transcribe-core.js`).
  - Supports both standalone voice command and trailing trigger syntax without inserting aborted speech.
  - Global hotkey `Shift+Tab` during active dictation / recording immediately rolls back the last inserted text chunk and focuses the composer.
  - Interactive undo button next to Stop in dictation recording pill when history is available.
  - Rich feedback badge in composer pill displaying the rolled-back chunk text: `Insert undone: "[chunk]"`.

## [0.9.37] - 2026-10-18

### Added
- **Bilingual Developer Context Prompt (#280)**:
  - Added `bilingualDeveloperPrompt` and `bilingualCustomPrompt` in `lib/schema.js` and `buildTranscriptionPrompt()` in `lib/transcribe-core.js`.
  - Injects bilingual developer primer (git, docker, npm, pnpm, PR, API, JSON, async/await) into STT prompts (Groq, OpenAI, local-whisper, SenseVoice, Deepgram keywords) for Russian and mixed-language dictation.
  - Eliminates Cyrillic transliteration of English CLI commands, package names, and technical terms.
  - Settings UI toggle in hardware options card with customizable prompt support.
- **1-Click Microphone Noise Floor Auto-Calibration (#281)**:
  - Added 2-second ambient noise calibration tool (`calibrateNoise` in `lib/client-src/72-hooks.js` and `72-hardware.js`).
  - Measures room background noise level using Web Audio API `AnalyserNode` and automatically calculates optimal `noiseGateDb` threshold (RMS ambient + 5 dB, clamped to [-55 dB, -25 dB]).
  - Provides visual progress feedback, success badge, and automatic settings persistence.

## [0.9.36] - 2026-10-14

### Security & Hardening (#277)
- **LAN Access Protection & Session Tokens**:
  - Mutating and quota-consuming endpoints (`/transcribe`, `/polish`) require a cryptographically secure session auth token (`x-dsh-voice-token`) for non-loopback LAN callers, preventing unauthorized STT/LLM quota burn.
  - Model installer (`/dsh-voice/sensevoice-installer`) and express hardware benchmark (`/dsh-voice/benchmark`) strictly enforced to `loopbackOnly: true`.
- **Model Checksum Pinning & Secure Extraction**:
  - Pinned SHA-256 digests verified for SenseVoice and Whisper Large-v3-Turbo model archives before extraction. Mismatched downloads are immediately rejected and purged.
  - Added `--no-same-owner` flag to tar extraction to prevent permission/symlink exploitation.
- **Daemon Command Sanitization**:
  - Strictly sanitized language and parameter arguments in `lib/local-daemon.js` to eliminate shell argument injection vectors.
- **Dead Code Cleanup**:
  - Removed duplicate listener blocks and legacy settings registration attempts in `lib/index.js`.

## [0.9.35] - 2026-10-13

### Added
- **1-Click Whisper Large-v3-Turbo Installer (#274)**:
  - Automated download and extraction of quantized `sherpa-onnx-whisper-turbo.tar.bz2` models (`turbo-encoder.int8.onnx`, `turbo-decoder.int8.onnx`, `turbo-tokens.txt`) to `~/.dsh/models/whisper-turbo`.
  - Intelligent dual-architecture argument builder in `buildSensevoiceArgs`: dynamically detects Whisper vs SenseVoice models and passes appropriate flags (`--whisper-encoder` / `--whisper-decoder` vs `--sense-voice-model`).
  - Model preset switcher in settings card UI (`SenseVoice-Small` vs `Whisper Large-v3-Turbo`).
- **Hardware Acceleration Backends & Express Benchmark (#275)**:
  - Added native support for `coreml` (Apple Silicon), `openvino` (Intel), and `cuda` (NVIDIA) execution providers in `resolveSensevoiceProvider` and settings select dropdown.
  - Dedicated express hardware benchmark endpoint `POST /dsh-voice/benchmark` testing Real-Time Factor (RTF) and inference latency on a 1.0s synthetic 16kHz WAV sample.
  - Instant hardware benchmark trigger button and metrics card in settings UI showing RTF, latency (ms), hardware platform and CPU cores.

