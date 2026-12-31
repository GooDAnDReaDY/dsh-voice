# 📦 @goodandready/dsh-voice

<div align="center">

<h3>Потоковая диктовка без задержек и мультиязычный голосовой ввод для DeepSeek Harness</h3>

<p align="center">
  <a href="https://www.npmjs.com/package/@goodandready/dsh-voice"><img src="https://img.shields.io/npm/v/@goodandready/dsh-voice.svg?style=for-the-badge&color=6366f1&labelColor=1e1b4b" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=for-the-badge&color=10b981&labelColor=064e3b" alt="license"></a>
  <a href="https://github.com/topics/dsh-plugin"><img src="https://img.shields.io/badge/DSH-Plugin-8b5cf6.svg?style=for-the-badge&labelColor=2e1065" alt="DSH Plugin"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node-20%2B-f59e0b.svg?style=for-the-badge&labelColor=451a03" alt="Node version"></a>
</p>

<p align="center">
  <a href="https://goodandready.app/"><img src="https://img.shields.io/badge/Все_проекты_автора-goodandready.app-ff4500.svg?style=for-the-badge&logo=rocket&logoColor=white&labelColor=1a1a2e" alt="Все проекты автора"></a>
</p>

<p align="center">
  <a href="README.md"><b>🇬🇧 English</b></a> •
  <a href="README.ru.md"><b>🇷🇺 Русский</b></a> •
  <a href="README.zh.md"><b>🇨🇳 中文说明</b></a>
</p>

<table align="center">
  <tr>
    <td align="center">
      ⭐ <strong>Если вам нравится этот плагин, поставьте ему звезду на GitHub</strong> — это покажет мне, что плагин вам полезен, и будет мотивировать меня развивать его дальше.
      <br><br>
      🐛 <strong>Если вы нашли баг или хотите предложить новый функционал</strong>, создайте issue на GitHub на любом языке — я рассмотрю ваше предложение и реализую полезные идеи в одной из следующих версий плагина.
    </td>
  </tr>
</table>

</div>

---

## Требования
### Совместимость с хостом
DSH host: 0.2.x, 0.3.x и 0.4.0-rc.x, включая предрелизы — `engines.dsh: ">=0.2.1-rc.2 <0.3.0-0 || >=0.3.0-0 <0.4.0-0 || >=0.3.1-0 <0.4.0-0 || >=0.3.2-0 <0.4.0-0 || >=0.3.3-0 <0.4.0-0 || >=0.3.4-0 <0.4.0-0 || >=0.3.5-0 <0.4.0-0 || >=0.3.6-0 <0.4.0-0 || >=0.3.7-0 <0.4.0-0 || >=0.3.8-0 <0.4.0-0 || >=0.3.9-0 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0"`.

### Доступ к микрофону и Secure Context
Современные веб-браузеры требуют безопасный контекст (**Secure Context**: `https://` или `http://localhost` / `http://127.0.0.1`) для захвата аудио с микрофона (`navigator.mediaDevices.getUserMedia`). При открытии DSH в локальной сети по обычному HTTP (например, `http://192.168.1.x:3080` через `dsh-lanmode`) браузер блокирует микрофон. Для работы в LAN настройте HTTPS (через reverse proxy, например caddy/nginx) либо укажите адрес в настройках браузера (`chrome://flags/#unsafely-treat-insecure-origin-as-secure`).

## ⚡ Обзор

- **Что это:** `@goodandready/dsh-voice` — плагин голосового ввода для DeepSeek Harness: потоковая диктовка с нарезкой по паузам, голосовые сообщения и цепочки резервных STT-провайдеров (Deepgram, Groq, HuggingFace, локальный whisper.cpp, SenseVoice и собственные OpenAI-совместимые endpoint'ы).
- **Зачем:** он убирает ручной набор в веб-интерфейсе DSH и зависимость от одного поставщика распознавания: каждая запись проходит через цепочку фолбеков, а приватность, стоимость и локальные модели управляются из одного места.
- **Что полезного даёт:** диктовка и голосовые заметки работают без переключения приложений; при сбое или лимите облачного провайдера запись не теряется; локальные движки и режим `localOnly` позволяют работать офлайн, а редакция секретов и PII не отправляет лишнее в облако.

**`dsh-voice`** добавляет полноценные голосовые возможности в веб-интерфейс **DeepSeek Harness**. Будь то непрерывная диктовка с нарезкой фраз по естественным паузам или голосовые сообщения с удобными жестами Push-to-Talk (мышь и клавиатура) — `dsh-voice` гарантирует сохранность каждой записи благодаря **автоматическим цепочкам отказоустойчивости**.

```mermaid
graph LR
    subgraph Client [Браузер Web UI]
        Mic[🎙️ Микрофон диктовки] -->|Нарезка фраз VAD| Stream[Аудио-чанки]
        Wave[🌊 Голосовое сообщение] -->|Зажатие / Отпускание| PTT[Push-to-Talk]
    end

    subgraph Host [Бэкенд DSH Host]
        Stream --> FFMPEG[Транскодер ffmpeg 16кГц]
        PTT --> FFMPEG
        FFMPEG --> Chain{Цепочка фолбеков}
        
        Chain -->|1-й приоритет| P1[Deepgram / Nova-2]
        Chain -.->|При лимитах / 429| P2[Groq / Whisper Turbo]
        Chain -.->|При сбое| P3[Локальный whisper.cpp]
    end

    subgraph Output [Результат]
        P1 --> Composer[💬 Строка ввода чата]
        P2 --> Composer
        P3 --> Composer
    end

    style Client fill:#1e1e2e,stroke:#89b4fa,stroke-width:2px,color:#cdd6f4
    style Host fill:#181825,stroke:#cba6f7,stroke-width:2px,color:#cdd6f4
    style Output fill:#11111b,stroke:#a6e3a1,stroke-width:2px,color:#cdd6f4
```

---

## 📝 Что нового в 0.10.21
- 📊 **Голосовая статистика продуктивности (#508)**: `lib/stats.js` агрегирует успешные STT-диагностики в блоки `today`, `last7Days` и `allTime`: `totalWords`, `totalSessions`, `totalAudioSec`, `avgWpm`, `fillersRemovedCount`, `estimatedTimeSavedMin` (базовая скорость печати `typingWpmBaseline`, по умолчанию 40 слов/мин). Счётчики атомарно сохраняются с правами `0600` в `$DSH_HOME/state/dsh-voice/productivity.json` (только числа и дневные бакеты — без текстов транскриптов, путей и PII) и переживают рестарты; сбор отключается через `productivityStatsEnabled: false`.
- 🧹 **Счётчик слов-паразитов**: `cleanFillerWordsWithStats`/`countFillersRemoved` в `lib/normalize.js` считают удалённые филлеры, сохраняя контракт `cleanFillerWords`; не-verbatim транскрибация на хосте очищает филлеры и передаёт счётчик в диагностику (TTS и benchmark исключены).
- 📈 **API и карточка настроек**: `GET /dsh-voice/status` возвращает числовой блок `productivity`, `productivityStatsEnabled` и `typingWpmBaseline`; доверенный `POST /dsh-voice/productivity/reset` очищает файл; в дашборде настроек компактная сводка Productivity с кнопкой сброса.
- 🛠️ **Исправления аудита (#588–#592)**: экспорт диагностики учитывает настроенные baseline/флаг отключения; live WebSocket cloud и fallback финалы очищают/считают филлеры и пишут productivity; effect ProductivityCard возвращает undefined; флаг сбора синхронизируется с live config при старте/изменениях; старые дневные бакеты (>31 дня) удаляются при сохранении totals.
- 🪟 **Запуск локальных демонов на Windows (#26)**: `shellQuote` платформо-зависимый (PowerShell `''` vs POSIX `'\''`), `shellCommandPrefix` добавляет call operator `& ` на win32, общие builders формируют команды Whisper (`whisper-server.exe`) и SenseVoice (`sherpa-onnx-offline-http-server.exe`), при этом Linux/macOS сохраняют POSIX-кавычки без `&`.

## 📝 Что нового в 0.10.20
- 🔊 **Двусторонний голосовой режим (#482)**: `POST /dsh-voice/tts` и цепочка `ttsChain` — `browser-speech` (`window.speechSynthesis`) работает из коробки, плюс локальные `piper`/`kokoro` (`ttsBaseUrl`, OpenAI-совместимый `/audio/speech`), облачные `openai-tts`, `deepgram-aura` и кастомные `ttsProviders`. Текст очищается от markdown и длинных код-блоков («Код-блок пропущен»), перед облачным TTS выполняется `redactPII`, `localOnly` блокирует облако, стоимость учитывается в `pricing.js` и `dailyBudgetUsd`; в клиенте кнопка «Озвучить», тумблер `ttsAutoSpeak` и barge-in (`dsh:tts:cancel`) мгновенно останавливает озвучку при голосе пользователя и начинает запись.
- ⌨️ **Внешний trigger для хоткеев (#502)**: opt-in `externalTriggerEnabled` (по умолчанию false) включает строго loopback `POST /dsh-voice/trigger` (`toggle`, `start`, `stop`, `cancel`, `cycle_mode`, опционально `mode`) с проверкой `x-dsh-voice-token` или cookie сессии; SSE `/dsh-voice/events` доставляет команду ровно в одну активную/сфокусированную вкладку. Примеры для AutoHotkey / macOS Shortcuts / Linux xbindkeys:
  ```bash
  TOKEN=$(curl -s http://127.0.0.1:3000/dsh-voice/status | jq -r .sessionToken)
  curl -s -X POST http://127.0.0.1:3000/dsh-voice/trigger \
    -H "Content-Type: application/json" -H "X-DSH-Voice-Token: $TOKEN" \
    -d '{"action":"toggle"}'
  ```
  - **AutoHotkey (Windows)**: `^!v::Run, curl.exe -s -X POST http://127.0.0.1:3000/dsh-voice/trigger -H "Content-Type: application/json" -H "X-DSH-Voice-Token: <TOKEN>" -d "{\"action\":\"toggle\"}"`
  - **macOS Shortcuts**: действие «Run Shell Script» с командой `curl` выше (`start`/`stop` для push-to-talk) и горячая клавиша.
  - **Linux xbindkeys** (`~/.xbindkeysrc`): `"curl -s -X POST http://127.0.0.1:3000/dsh-voice/trigger -H 'Content-Type: application/json' -H 'X-DSH-Voice-Token: <TOKEN>' -d '{\"action\":\"toggle\"}'"` + `Alt+v`.
- 🗂️ **Переносимые профили настроек и пресеты (#499)**: `GET /dsh-voice/config/export` возвращает версионированный JSON (`schemaVersion: 1`) без секретов, имён key-env, абсолютных путей и локальных URL (`?includeLocalUrls=1` только loopback); `POST /dsh-voice/config/import` поддерживает `dryRun` с diff, `merge` (сохраняет словари/макросы/хоткеи) и `replace`, валидацию BaseConfig, лимит 256 КБ, защиту от prototype pollution и loopback для чувствительных полей. В UI — Экспорт/Импорт и 3 пресета в 1 клик: **Privacy Local-Only**, **Fast Cloud Dev**, **Meeting & Notes**.
- 🛠️ **Исправления аудита (#580–#584)**: удалённые `piper`/`kokoro` endpoint'ы теперь считаются облачными для `localOnly`, `redactPII` и бюджета; импорт проверяет `schemaVersion` на верхнем уровне и в обёртке; merge сохраняет `dictationPrompts` и `vocabulary`; SSE-клиенты и ping-таймеры trigger закрываются при dispose; TTS fetch абортится через 30 с и переходит к fallback.

## 📝 Что нового в 0.10.19
- 🌐 **Live Translate и code-switching (#487)**: `translateTo` (`off|en|ru|zh`) и per-request override. Нативный перевод STT при наличии (локальный whisper `translate=true`, Groq/OpenAI-совместимые `/audio/translations`) и LLM-фоллбэк с сохранением технических терминов, идентификаторов `camelCase`/`snake_case` и `jargonDictionary`; перед удалённым переводом работает `redactPII`, при `localOnly` доступны только локальный Whisper/loopback LLM, `verbatim` сохраняет оригинал; тоггл в композере (`RU→EN`), select в настройках и действие `translate` в `hotkeys[]`.
- ⚡ **Песочница макросов и именованные слоты (#491)**: триггеры макросов поддерживают именованные `{slot}` (ReDoS-безопасное ограниченное сопоставление), встроенные `{date}`, `{time}`, `{mode}`, опциональный `autoSend` (по умолчанию false, деструктивные slash-команды требуют подтверждения), трассировку `testVoiceMacros`; в настройках появились живая песочница «Проверить фразу», 4 пресета в 1 клик и чекбокс autoSend.
- 🔍 **Подсветка неуверенных слов (#495)**: слова с confidence от Deepgram/Whisper нормализуются в `lowConfidenceWords` по `confidenceThreshold` (0.65 по умолчанию) и редактируются при `redactPII`; в редактируемом превью неуверенные слова подчёркнуты тонким пунктиром (только CSS-переменные темы), показывают уверенность при наведении и открывают правку по клику; при отсутствии confidence предупреждений нет.
- 🛠️ **Исправления аудита (#572–#576)**: линейный ReDoS-безопасный матчер слотов; verbatim отключает native перевод; не-native пресеты остаются на `/audio/transcriptions`; multi-chunk words/translated агрегируются со смещениями; macro autoSend вызывает submit через fallback `voice.inputActions`.

## 📝 Что нового в 0.10.18
- 💤 **Idle Sleep локальных демонов (#493)**: `daemonIdleTimeoutMin` (0 выкл, 5–240) переводит простаивающие whisper/SenseVoice в состояние `SLEEPING` и безопасно останавливает процесс (SIGTERM → SIGKILL), активные транскрибации блокируют сон; следующий запрос прозрачно пробуждает демон, `/dsh-voice/status` отдаёт состояния, `POST /dsh-voice/daemon/sleep` и `/wake` управляют вручную, карточка статуса показывает «Спит/Просыпается».
- 🖥️ **Hardware Auto-Advisor (#489)**: `lib/hardware-advisor.js` кэшированно определяет `arch/cores/ramGb/accelerator` (CUDA через `nvidia-smi` с таймаутом 1с, Apple Silicon Metal, CPU fallback) без имени хоста и путей; `GET /dsh-voice/models` возвращает `hardwareSummary` и рекомендацию `recommended|compatible|heavy|insufficient_ram` + RTF для каждой модели; Model Manager показывает бейдж «Рекомендуется» и предупреждение о RAM.
- 🩺 **Самодиагностика «Проверить всё» (#500)**: `POST /dsh-voice/self-check` за ≤5 сек проверяет ffmpeg, локальные демоны/модели, ключи провайдеров активных цепочек, конфликты `localOnly`, дневной бюджет и запись в state-каталог, возвращая безопасные коды/подсказки без секретов и абсолютных путей; в настройках кнопка «Проверить всё» объединяет браузерные проверки микрофона/WebAudio и копируемый чек-лист.
- 🎯 **Бенчмарк точности WER/CER (#506)**: `lib/wer.js` (нормализация RU/EN + Левенштейн) и `POST /dsh-voice/benchmark/accuracy` сравнивают до 6 провайдеров с учётом `localOnly`, лимита аудио и `dailyBudgetUsd` и записью стоимости; в настройках — эталонная фраза с 3 пресетами, запись 5 секунд и таблица Провайдер / WER % / Задержка / Цена.
- 🛠️ **Исправления аудита (#564–#568)**: local streaming будит спящие демоны до первого interim; self-check очищает таймеры и отменяет позднюю работу после таймаута; hardware advisor учитывает доступную RAM (`freemem`); sleep не помечает внешний неуправляемый демон спящим; installer `hardwareSummary`/`recommendation` покрыт тестами.

## 📝 Что нового в 0.10.17
- 🎙️ **Audio Vault и повтор (#481)**: последние записи хранятся локально в IndexedDB браузера (`audioVaultEnabled`, `audioVaultLimit` 1–20, `audioVaultTtlHours`, ротация 25 МБ); при сбое расшифровки показывается бейдж «Повторить» с выбором провайдера и режима диктовки, секция Audio Vault предлагает прослушивание, повтор и «Очистить всё»; повтор идёт через `/dsh-voice/transcribe` с `localOnly`, бюджетом и `redactPII`.
- 📥 **Voice Inbox — папка наблюдения (#496)**: `inboxEnabled` и `inboxDir` (только loopback); файлы верхнего уровня проверяются `audio-guard` (симлинки и не-аудио отклоняются), обрабатываются последовательно, результат пишется рядом как `.transcript.md|.srt|.txt`, реестр — `$DSH_HOME/state/dsh-voice/inbox-state.json`; маршруты `GET /dsh-voice/inbox/status`, `POST /dsh-voice/inbox/scan`; соблюдаются `localOnly` и `dailyBudgetUsd`.
- 🧾 **Протокол митинга (#486)**: `summarize: meeting|brief|off` в `POST /dsh-voice/transcribe` и `transcribe_audio`, плюс `POST /dsh-voice/meeting-notes`; структурированный Markdown, map-reduce для длинных транскриптов, `redactPII` перед удалённым LLM, loopback `polishBaseUrl` при `localOnly`; вкладки «Транскрипт»/«Протокол» с копированием и вставкой в черновик.
- 📱 **Микрофон телефона (LAN companion) (#484)**: `companionEnabled` (по умолчанию выключено) — pairing только с loopback (`POST /dsh-voice/companion/pair`, одноразовый токен на 2 минуты + QR), exchange на аудио-сессию (30 минут неактивности), мобильная push-to-talk страница `/dsh-voice/companion`, WebSocket-стриминг в композер через SSE `/dsh-voice/companion/events`, отзыв (`POST /dsh-voice/companion/revoke`). Companion-токен не даёт доступа к config/admin; микрофон на телефоне требует HTTPS или localhost.

## ✨ Ключевые возможности
- 🎙️ **5 режимов диктовки (#264, #346)**: «Дословно» (0 вызовов LLM, чистый STT), «Чистый текст» (пунктуация и удаление мусорных слов), «Задача агенту» (структурированная формулировка проблемы, целей и критериев), «Отчёт о баге» (структурированные шаги воспроизведения и ошибки) и «Заметка» (ключевые мысли и задачи). Настраиваемые шаблоны с кнопкой сброса к стандартам.
- ⚡ **Контекстный бустинг лексикона (#167)**: сбор терминов и идентификаторов из активного черновика, последних сообщений чата и блоков кода в DOM, с передачей в Deepgram (`&keywords`), Groq (`prompt`), local-whisper и SenseVoice.
- 🎯 **Голосовые макросы (#167)**: настраиваемые шаблоны голосовых действий («сделай ревью», «запусти тесты»), автоматически раскрывающиеся в структурированные промпты с подстановкой `{text}`.

* 🎙️ **Потоковая диктовка с VAD**: аудиопоток режется по естественным паузам речи (`vadSilenceMs`, по умолчанию 700 мс) и мгновенно печатается в поле ввода.
* 🌊 **Голосовые заметки с окном отмены**: запишите законченную мысль — сообщение автоматически уйдёт агенту по истечении таймера (`autoSendMs`, по умолчанию 4000 мс).
* 🎮 **Тактильный Push-to-Talk**:
  * **Мышь**: зажмите кнопку волны — запись идёт пока кнопка зажата; отпускание отправляет, увод курсора отменяет запись.
  * **Клавиатура**: зажмите <kbd>Ctrl</kbd> для записи без мыши; нажмите <kbd>Esc</kbd> для отмены.
* ⚡ **Субтитры браузера в реальном времени (`browser`)**: распознавание Web Speech API с плавающими субтитрами в реальном времени (Внимание: стандартный браузерный движок в Chrome отправляет аудио на серверы Google; для полностью локальной приватной работы без внешних вызовов используйте локальный `whisper` или `sensevoice`).
* 🛡️ **Надёжные цепочки фолбеков**: при исчерпании квоты или ошибке 429 плагин мгновенно обращается к следующему провайдеру в списке.
* 🧠 **Контекстный словарь (Context Glossary)**: автоматическое извлечение переменных и технических терминов из черновика композера для точного распознавания редких слов и кода.
* 🎵 **Встроенный аудиоплеер**: предпросмотр и воспроизведение записанного голосового сообщения в чате и доке перед отправкой или для переслушивания.
* 🔇 **Аппаратное шумоподавление**: переключатель в настройках для включения/выключения браузерного шумоподавления, эхоподавления и АРУ.
* 📊 **Дашборд задержки и здоровья провайдеров**: мониторинг скорости ответа (мс), процента успешных транскрипций и ошибок в реальном времени.
* 🔒 **Безопасность API-ключей**: ключи читаются на сервере через `ctx.credentials` и никогда не попадают в браузер клиента.
* 🖥️ **Автозапуск локального whisper.cpp**: управление жизненным циклом `whisper-server` с авто-конвертацией через `ffmpeg`.
* ⚡ **SenseVoice-ONNX / Sherpa-ONNX** *(0.8.11, обновлено 0.8.32)*: сверхбыстрый (~50–100мс) неавторегрессивный локальный STT с установкой модели SenseVoice-Small в 1 клик в `~/.dsh/models/sensevoice`.
* 🎙️ **Gated Turn-Taking и защита от эха** *(0.8.32)*: автоматическое выключение микрофона во время ответа ассистента (`dsh:tts:start`/`stop`) и поддержка прерывания речи (Barge-In).
* 👻 **Живой предпросмотр (Ghost Interim Preview)** *(0.8.32)*: визуальное отображение распознаваемых слов в реальном времени до фиксации фрагмента.
* ⏱️ **Кольцевой таймер тишины (SVG Silence Ring)** *(0.8.32)*: круговая анимация обратного отсчёта до авто-отправки в полоске композера.
* 🗣️ **Голосовые команды управления (Hands-free Actions)** *(0.8.32)*: фразы «отправь», «отмена», «очисти», «с новой строки» выполняют действия напрямую, не попадая в текст сообщения.
* 🧩 **Голосовой выбор в интерактивах (Structured Prompts)** *(0.8.32)*: произнесение вариантов ответов нажимает соответствующие кнопки в активных модальных окнах ассистента.
* 📖 **Словарь IT-жаргона и сленга разработчиков** *(0.8.32)*: фонетическое исправление сленга (гитхаб -> GitHub, кубер -> Kubernetes, пнпм -> pnpm) с возможностью добавления своих правил в настройках.
* 🌊 **Анимированные визуализаторы Liquid Wave и Dynamic Orb** *(0.8.12)*: живая интерактивная анимация звуковой волны в полоске записи с откликом на громкость микрофона. Выбор стиля: текучая волна, пульсирующая сфера, классические столбики или выключен.
* ☁️ **Облачный live-стриминг (#453)** *(0.10.10)*: `cloudStreaming` держит одно Deepgram Live WebSocket-соединение на сессию диктовки — interim и финальный текст приходят из него же (API-ключ передаётся сабпротоколом WebSocket, не в URL), при любой ошибке хост откатывается на обычный HTTP-путь по чанкам. `cloudStreamingProvider: auto | deepgram`; отключается при `localOnly` и учитывает `deepgramBaseUrl` для прокси/шлюзов.
* 🎧 **Локальный инкрементальный стриминг (#457)** *(0.10.10)*: `localStreaming` перераспознаёт накопленный буфер окнами каждые `localStreamIntervalMs` (по умолчанию 700 мс, 250–5000) на живых локальных `local-whisper` / `sensevoice` и отдаёт промежуточный текст без облака; финальный проход — прежний HTTP.
* 📄 **Транскрипция файлов с диаризацией и экспортом (#454)** *(0.10.10)*: кнопка «Транскрибировать файл» в композере отправляет аудио/видео в `/dsh-voice/transcribe` с `diarize: true` (Deepgram `utterances`), показывает сегменты со спикером и временем (с применением словаря), умеет вставить их в поле или скачать `.srt` / Markdown, собранные на хосте.
* ✍️ **Самообучение словаря (#455)** *(0.10.10)*: исправления отдельных слов во вставленной диктовке учитываются локально (`$DSH_HOME/state/dsh-voice/learning.json`, по умолчанию `~/.dsh`, порог 3) и предлагаются в настройках для добавления в `jargonDictionary` (`learnFromEdits`).
* ⌨️ **Несколько клавиш push-to-talk (#456)** *(0.10.10)*: `hotkeys: [{action: dictation|message, hotkey, mode: hold|toggle}]` с редактором захвата клавиш и предупреждением о конфликтах; прежний `hotkey` работает как один биндинг `message/hold`.
* 🔁 **Сравнение полировки и голосовые правки**: в черновике доступны вкладки «Оригинал/Полировка» с подсветкой различий, а в доке — переключатель `Polished ⇄ Raw` с сохранением undo; команды «удали последнее предложение», «очисти поле» и «верни оригинал» работают как отдельные фразы.
* 🧵 **Связность длинной диктовки**: `sessionCohesion` и `cohesionWindowSec` передают контекст последних предложений в STT/полировку и убирают повторы на стыке фрагментов; для облачных моделей контекст проходит `redactPII`.
* 📎 **Контекст активного файла**: в режимах `bug`/`task` настройка `attachActiveFileContext` (по умолчанию выключена) прикрепляет относительный путь файла и до 500 выделенных символов к промпту; бейдж в пилюле можно отвязать в один клик, а облачный контекст редактируется.
* 🧠 **Correction Learning v2**: изучение замен 1–3 слов с фильтрацией PII/стоп-слов, inline-чип подтверждения в композере при достижении `learningThreshold`, массовые действия `/dsh-voice/learning`.
* 📚 **Проектный словарь и профили**: `projectGlossary` безопасно индексирует манифесты (scripts/dependencies), заголовки/код README и модули верхних уровней `src`/`lib` с кэшем, защитой symlink и redaction; хранит профили воркспейса (`language`, `dictationMode`, `customPrompt`, `extraTerms`).
* 🔎 **Поиск голосовых заметок**: opt-in `enableVoiceNotesSearch` сохраняет локальные заметки/черновики (0600) и даёт read-only инструмент `search_voice_notes` с фильтрами по дате/режиму/запросу, редакцией PII и лимитом 4000 символов.
* 🎞 **Извлечение аудио из видео**: `allowVideoExtraction` (по умолчанию вкл.) извлекает mono 16 kHz WAV из MP4/MKV/MOV через ffmpeg `-vn` с лимитом `maxAudioDurationSec`; без аудиодорожки — структурированная ошибка `NO_AUDIO_STREAM`.
* ✂️ **Нарезка длинного аудио**: файлы > `chunkDurationSec` (600 с) или >20 МБ режутся у пауз ffmpeg с очисткой temp, смещением таймкодов SRT/Markdown, `chunksCount` и `transcribe_audio(diarize, format)`.
* 🗣 **Локальная диаризация и переименование спикеров**: модели segmentation/embedding с pinned SHA-256 в Model Manager; при отсутствии — `diarizationHint`; карта имён применяется в SRT/Markdown/plain и панели превью файла.
* 🎙 **Локальный Silero VAD ONNX и Web Worker (#478)**: Model Manager устанавливает `silero-vad-v5` и ассеты runtime onnxruntime-web (pinned SHA-256); хост раздаёт их по `/dsh-voice/vad/model` и `/dsh-voice/vad/runtime/*`; инференс выполняется в Web Worker и работает офлайн при `localOnly` с откатом на RMS/ZCR-эвристику.
* 🔇 **RNNoise WASM и проверка микрофона (#490)**: `noiseSuppressionMode` (`browser`, `rnnoise`, `off`; старый boolean `noiseSuppression` поддерживается); RNNoise работает в AudioWorklet с откатом на браузерный NS, а в настройках есть 3-секундная проверка микрофона с dBFS, вердиктом и рекомендуемым noise gate.
* 🖥 **Захват звука вкладки (#505)**: при `tabCaptureEnabled` появляется кнопка захвата вкладки браузера (с опциональным микшированием микрофона), чанковая транскрибация, живая панель транскрипта и экспорт Markdown/SRT.
* 🗣 **Голосовые команды форматирования (#504)**: `spokenFormatting` превращает фразы «новая строка», «новый абзац», «пункт списка», «заголовок», «открой блок кода» (RU/EN) в Markdown до полировки; режим verbatim и обычные предложения не затрагиваются.
* 🧠 **Адаптивная маршрутизация и circuit breaker (#479)**: `adaptiveRouting: off | circuit-breaker | latency`; OPEN-провайдеры остывают 30s→60s→300s, ошибки конфигурации держатся до сброса, сортировка по задержке не пересекает классы приватности, а дашборд показывает бейджи паузы и кнопку сброса (`POST /dsh-voice/providers/reset-circuit`).
* 🔄 **Мультипровайдерный облачный live-стриминг (#488)**: `cloudStreamingProvider: auto | deepgram | openai | custom` с адаптерами Deepgram, OpenAI Realtime (PCM16) и валидированным custom WS; ключи передаются только в subprotocol, а сбой WS откатывается на HTTP-цепочку без потери фразы.
* 🪄 **Двухпроходная диктовка (#494)**: `twoPassRefine` показывает живой черновик во время речи и заменяет его точным результатом `refineChain` на паузе; ручные правки сохраняются с кнопкой «Применить уточнённый текст», отмена возвращает исходный черновик.
* 💰 **Месячный бюджет и мягкий даунгрейд (#498)**: `monthlyBudgetUsd`, `budgetWarnPercent`, `budgetFallbackMode` (`block` / `local-only` / `warn`), помесячная агрегация с правами 0600, прогноз в `/dsh-voice/status`, строки бюджета в дашборде и уведомление о переходе на локальные провайдеры.

---

## 📝 Архитектура и возможности (0.9.x)

Пакет из 10 улучшений и установка SenseVoice в 1 клик (Issue #129):

| Область | Функция | Описание |
|---------|---------|----------|
| Локальный STT | **Установка SenseVoice в 1 клик** | Автоматическая загрузка и распаковка `model.int8.onnx` и `tokens.txt` в `~/.dsh/models/sensevoice` через защищённый loopback-маршрут. |
| Координация речи | **Gated Turn-Taking** | Микрофон глушится при воспроизведении ответа ассистента (`dsh:tts:start`) и включается обратно при `dsh:tts:stop`, исключая эхо и зацикливание. |
| Прерывание | **Barge-In** | Начало речи пользователя мгновенно прерывает воспроизведение ответа синтезатора речи. |
| Обратная связь | **Ghost-предпросмотр** | Полупрозрачный текст живого распознавания прямо в пилюле композера до окончания фразы. |
| Обратный отсчёт | **SVG Silence Ring** | Круговой векторный индикатор оставшегося времени до автоматической отправки сообщения. |
| Управление | **Голосовые действия** | Команды «отправь», «отмена», «очисти» выполняют команды UI без вставки текста в поле ввода. |
| Интерактивы | **Структурированные промпты** | Голосовой выбор вариантов ответов во всплывающих вопросах ассистента. |
| Словарь | **Коррекция IT-жаргона** | Автоматическая замена сленга программистов на правильное написание с редактором правил в настройках. |
| Конфигурация | **Индивидуальные переключатели** | Каждая функция отдельно включается и выключается в карточке настроек. |

---

## 📝 Что нового в 0.8.19

Quality-батч после ревью v0.8.18 (Gitea #79–#87, PR #88):

| Область | Изменение |
|---------|-----------|
| Подсказки в настройках | Хинты моделей/путей резолвятся через locale **в момент рендера** — без «замёрзших» i18n-ключей (#79) |
| Поля моделей | `whisperModel` / `sensevoiceModel` показывают подсказку пути к модели, а не к бинарю (#82) |
| Визуализатор | Liquid wave / dynamic orb читают **токены темы DSH**, без жёстких hex-цветов (#80) |
| Изоляция стилей | CSS-теги несут `data-dsh-plugin="dsh-voice"` — соседний HMR не снимет стили (#81) |
| Язык исходников | Комментарии, ошибки и тесты — английские; добавлены EN-фразы edit-команд. Устные RU-паттерны для STT сохранены (#86) |
| Локали | **Изменение:** полный inline-словарь `ru` удалён. В комплекте только English. Для русского UI ставьте translation-плагин (#85) |
| Исходники клиента | Браузерный клиент собирается из `lib/client-src/*.js` через `npm run build:client` (#87) |
| Документация процесса | Стандартизирована внутренняя проектная документация и наборы тестов (#83) |

> [!IMPORTANT]
> **Поведение локалей в v0.8.19:** без translation-плагина интерфейс Web UI остаётся английским. Устные **командные** фразы для STT по-прежнему распознают русскую речь там, где это задокументировано; второй словарь UI в пакет не входит.

---

## 🎮 4 способа голосового ввода

| Режим | Жест / Активация | Поведение |
|---|---|---|
| **Диктовка** | Клик <kbd>🎙️ Микрофон</kbd> | Речь режется по паузам (`vadSilenceMs`) и вставляется прямо в строку ввода |
| **Голосовое сообщение** | Клик <kbd>🌊 Волна</kbd> | Запись до нажатия стоп, затем отправка с окном отмены (`autoSendMs`) |
| **PTT Мышью** | Зажатие <kbd>🌊 Волна</kbd> | Запись пока зажата кнопка; отпускание отправляет, увод мыши сбрасывает |
| **PTT Клавиатурой** | Зажатие <kbd>Ctrl</kbd> | Запись без мыши; отпускание отправляет, нажатие <kbd>Esc</kbd> отменяет |

> [!TIP]
> Клавиатурную клавишу можно легко переопределить в настройках (`hotkey`: `Control`, `Alt`, `Shift` или любой код клавиши).

---

## 🛠️ Матрица поддерживаемых провайдеров

| Ключ | Сервис | Модель по умолчанию | Переменная секрета | Особенности |
|---|---|---|---|---|
| `browser-webgpu` | WebGPU/WASM Whisper в браузере | `onnx-community/whisper-tiny` | *Не требуется* | 100% приватное офлайн распознавание на GPU клиента; авто-фоллбек на серверную цепочку |
| `browser` | Web Speech API | Нативная в браузере | *Не требуется* | Нулевая задержка, живые субтитры в Chrome (обработка на серверах вендора; не является офлайн) |
| `deepgram` | Deepgram API | `nova-2` | `DEEPGRAM_API_KEY` | Сверхбыстрая облачная транскрипция |
| `groq` | Groq Whisper | `whisper-large-v3-turbo` | `GROQ_API_KEY` | Мгновенная скорость генерации |
| `hf` | HuggingFace Inference | `openai/whisper-large-v3` | `HF_TOKEN` | Высокоточный облачный Whisper |
| `local-whisper` | Локальный whisper.cpp | из параметров сервера | *Не требуется* | 100% приватность, оффлайн, без интернета |
| `sensevoice` | SenseVoice-ONNX / Sherpa-ONNX | `SenseVoiceSmall` | *Не требуется* | Сверхбыстрый (~50мс) локальный STT; ускорение на Rockchip RK3588 NPU (rknpu), OpenVINO, CUDA |

### 🚀 Готовые пресеты (Plug & Play)

Достаточно указать имя в цепочке и добавить API-ключ:
* `openai` (`whisper-1`) → `OPENAI_API_KEY`
* `siliconflow` (`SenseVoiceSmall`) → `SILICONFLOW_API_KEY`
* `mistral` (`voxtral-mini-latest`) → `MISTRAL_API_KEY`
* `openrouter` (`google/gemini-2.5-flash`) → `OPENROUTER_API_KEY`
* `deepinfra` (`whisper-large-v3-turbo`) → `DEEPINFRA_API_KEY`
* `fireworks` (`whisper-v3-turbo`) → `FIREWORKS_API_KEY`

---

## 🔐 Приватность, стоимость и локальные модели (0.10.0)

- **Метки приватности провайдеров** — каждая строка цепочки помечена `local`, `browser`, `cloud` или `custom`. Если аудио может уйти в облако, в редакторе цепочки и в пилюле записи появляется предупреждение.
- **Редакция секретов и PII** — при `redactPII` (включено по умолчанию) API-ключи, токены, e-mail и номера карт с валидным Luhn заменяются на `[secret]`, `[email]`, `[card]` до отправки текста или STT-промптов в облачный endpoint или harness-модель. Локальный loopback-endpoint получает исходный текст. В `$DSH_HOME/state/dsh-voice/redactions.jsonl` (по умолчанию `~/.dsh`) пишутся только счётчики, сами значения не сохраняются.
- **Панель стоимости и failover** — `costTracking` (включено по умолчанию) оценивает стоимость облачного STT по длительности аудио и встроенному тарифу. Дашборд показывает общую и недавнюю стоимость, расход по провайдерам и последние переключения с причинами.
- **Менеджер локальных моделей** — единый каталог whisper.cpp `ggml` tiny/base/small, SenseVoice-Small и Whisper Large-v3-Turbo. У каждой модели закреплён SHA-256; загрузка продолжается с `.part`, переключается на зеркало и показывает занятое место. Установка, активация и удаление — из карточки настроек; активация выставляет `whisperModel`/`sensevoiceModel` и запускает демон.
- **Настоящий Silero VAD** — `vadEngine: "silero"` (по умолчанию) запускает Silero VAD v5 через `onnxruntime-web` (кадры 512 отсчётов на 16 кГц с ресемплингом из анализатора). Если WebAssembly, runtime или модель недоступны, прозрачно используется эвристика RMS/ZCR. Также доступны `"heuristic"` и `"amplitude"`.
- **Сеть** — при первом использовании Silero runtime и модель скачиваются с jsDelivr; для офлайна укажите `vadModelUrl` на собственный ONNX-файл. Сам VAD аудио никуда не отправляет. Облачные STT и polish работают только через настроенных вами провайдеров.
- **Режим только локально** — `localOnly` оставляет в обеих цепочках только локальные движки: `local-whisper`, `sensevoice` и `browser-webgpu`. Облачные и custom-провайдеры пропускаются; если локального движка не осталось, запрос отклоняется, а не уходит молча в облако.
- **LAN-доступ** — `GET /dsh-voice/status` выдаёт session token только loopback-вызовам. Прямые non-loopback вызовы обязаны передавать валидный `x-dsh-voice-token` для мутаций и WebSocket; поддерживаемый мост `dsh-lanmode` приходит на хост через loopback.

## 🧠 Голосовые действия, словарь и бюджеты (0.10.4)

- **Голосовые черновики** — «создай issue: …», «commit message: …», «чеклист …», «баг: …» (RU/EN/ZH): LLM вставляет редактируемый Markdown-черновик в композер.
- **Голосовое редактирование** — выделите текст и скажите «сократи», «формально», «переведи на английский/русский»: выделение перепишется через `/dsh-voice/edit` (работает нативный undo).
- **Словарь рабочего пространства** — термины из текущего черновика/сессии сохраняются на проект и подмешиваются в STT-промпты. Отключается через `workspaceGlossary`.
- **Аудиопрепроцессинг** — браузерные high-pass/low-pass и компрессор, плюс ffmpeg loudnorm для локального WAV. Тумблеры: `audioPreprocess`, `audioCompressor`, `audioNormalize`.
- **Облачный interim-стриминг** — `cloudInterim` разрешает облачные промежуточные превью, когда локальный движок недоступен; `cloudInterimIntervalMs` ограничивает частоту.
- **Надёжность** — `circuitBreaker` пропускает часто падающих провайдеров на cooldown; `dailyBudgetUsd` отключает облако при достижении дневного лимита (локальные/браузерные продолжают работать).

## 📦 Быстрая установка

```bash
dsh plugin --profile web add @goodandready/dsh-voice
```

> [!IMPORTANT]
> Перезапустите Web UI после установки (`systemctl --user restart dsh-web`) и обновите страницу в браузере.

---

## ⚙️ Настройка конфигурации

Откройте **Настройки → Плагины → Настройки плагинов → Голос** в Web UI:

```yaml
- id: dsh-voice
  config:
    dictation:
      language: "" # автоопределение по умолчанию; или укажите "ru", "en", "zh" и др.
      vadSilenceMs: 700
      chain:
        - provider: deepgram
        - provider: groq
        - provider: local-whisper
    message:
      language: "" # автоопределение по умолчанию; или укажите "ru", "en", "zh" и др.
      autoSendMs: 4000
      chain:
        - provider: openai
        - provider: local-whisper
    hotkey: Control
    autoStart: true
    whisperModel: /models/ggml-medium-q8_0.bin
    # Переключатели видимости кнопок в строке ввода (по умолчанию: true)
    showDictationModeButton: true # Переключатель режима диктовки ([Clean], [Task], [Bug], [Note], [Verbatim])
    showDictationButton: true     # Кнопка голосового ввода (микрофон)
    showMessageButton: true       # Кнопка голосового сообщения
    # Блок возможностей 0.10.10
    cloudStreaming: false         # Deepgram live WebSocket-стрим (interim и финал из одного соединения)
    cloudStreamingProvider: auto  # auto | deepgram
    localStreaming: false         # инкрементальный локальный interim-текст
    localStreamIntervalMs: 700    # 250..5000 мс
    learnFromEdits: true          # учиться на исправлениях и предлагать добавления в словарь
    hotkeys: []                   # [{ action: dictation|message, hotkey: "Control+Space", mode: hold|toggle }]
    sessionCohesion: true         # переносить последние предложения в следующий фрагмент для связности
    cohesionWindowSec: 30         # сбрасывать контекст связности после 30 с без диктовки
    attachActiveFileContext: false # bug/task: прикреплять относительный путь файла и до 500 выделенных символов
    learningThreshold: 3          # повторений правки до предложения многословной замены
    projectGlossary: true         # индексировать термины из манифестов/README/src/lib проекта
    maxProjectTerms: 80           # максимум извлекаемых терминов проекта
    enableVoiceNotesSearch: false # локальная история заметок + read-only инструмент search_voice_notes
    allowVideoExtraction: true    # извлекать аудио из MP4/MKV/MOV через ffmpeg
    maxAudioDurationSec: 7200     # максимальная длительность аудио/видео
    chunkDurationSec: 600         # целевой размер чанка длинного аудио по тишине
```

> **Видимость кнопок поля ввода (#326, #328)**:
> Параметры `showDictationModeButton`, `showDictationButton` и `showMessageButton` позволяют независимо настраивать отображение голосовых кнопок в правой части поля ввода (`conversation.input.right`).
> - При отключении любого тумблера соответствующая кнопка скрывается как в текущем диалоге, так и в новых чатах.
> - При отключении всех трёх кнопок контейнер возвращает `null` и выгружается с нулевым следом в DOM.
> - Настройки надёжно сохраняются при перезапуске приложения и DSH как в Desktop, так и в Web профилях (в `cordis.patch.yml`).
> - Базовые возможности плагина (горячая клавиша по умолчанию `hotkey: Control`, Silero VAD, STT цепочки) остаются полностью функциональными.
> - Основные навигационные кнопки (`Remote`, `Tasks`, `Kanban`, `Scheduled Tasks`) используют собственные системные слоты и остаются полностью нетронутыми.

> **Примечание по языку**: Значение `language: ""` (по умолчанию) включает автоопределение языка провайдером. Нормализация числительных словами в цифры и стандартный словарь технического сленга применяются адаптивно только при распознавании русской речи, исключая искажение англоязычного текста.

---

## 🤖 Инструмент агента и HTTP API

### Инструмент агента (`transcribe_audio`)
Регистрирует `transcribe_audio(file_path, language?)` в `ctx.tools` (с проверкой границ разрешённых каталогов `allowedAudioDirs`, `~/.dsh` и системного `tmpdir` (`os.tmpdir()`); рабочий каталог процесса никогда не входит в разрешённые корни, с защитой от симлинков и валидацией сигнатур аудиофайлов), позволяя агентам распознавать аудиофайлы, интервью и записи с диска.

### Внутренние HTTP и WebSocket эндпоинты
* `WebSocket /dsh-voice/ws/stream` — канал RFC 6455 (HTTP Upgrade) для потоковой диктовки: промежуточные превью (`{ type: 'interim', text }`) и финальный текст (`{ type: 'final', text, action, provider }`). Проверка через `hasSameOrigin` или `x-dsh-voice-token` (#282, #292).
* `POST /dsh-voice/transcribe` — `{ dataBase64, mimeType, mode, diarize? }` → `{ ok, text, provider, tookMs, segments?, diarized?, srt?, markdown?, plain? }` (`diarize: true` запрашивает у Deepgram `utterances` → сегменты со спикером и временем с применением словаря, плюс собранные на хосте SRT/Markdown/plain)
* `POST /dsh-voice/polish` — `{ text }` → `{ ok, text }`
* `GET /dsh-voice/status` — состояние демонов, цепочки, конфигурация SenseVoice, реалтайма и effectiveSensevoiceProvider. Требует доверенного same-origin или loopback-вызова; `sessionToken` выдаётся только loopback-вызовам (#292).
* `POST /dsh-voice/tts` — `{ text }` (trusted, ≤4000 символов) → `audio/mpeg`/`audio/wav` из `ttsChain` или `{ ok, browserSpeech: true, text, voice }` для `browser-speech`; учитывает markdown/код-блоки, `redactPII`, `localOnly` и `dailyBudgetUsd` (#482).
* `POST /dsh-voice/trigger` — opt-in loopback `{ action: toggle|start|stop|cancel|cycle_mode, mode? }` с `x-dsh-voice-token` или cookie сессии; возвращает `{ ok, deliveredClients, action }` (#502).
* `GET /dsh-voice/events` — SSE-поток (`event: trigger`) для доставки внешних триггеров ровно в одну активную/сфокусированную вкладку (#502).
* `GET /dsh-voice/config/export` — очищенный версионированный профиль без секретов/абсолютных путей/локальных URL (`?includeLocalUrls=1` только loopback) (#499).
* `POST /dsh-voice/config/import` — `{ settings, mode: merge|replace, dryRun? }` с diff-предпросмотром, валидацией BaseConfig, лимитом 256 КБ, защитой от prototype pollution и loopback для чувствительных полей (#499).
* `GET /dsh-voice/config/presets` — встроенные пресеты Privacy Local-Only, Fast Cloud Dev, Meeting & Notes (#499).
* `POST /dsh-voice/productivity/reset` — доверенный POST очищает числовые счётчики продуктивности и удаляет `productivity.json` (#508).
* `GET /dsh-voice/status` — также отдаёт `productivity` (числовые агрегаты today/last7Days/allTime), `productivityStatsEnabled` и `typingWpmBaseline` (#508).
* `GET/PUT/POST /dsh-voice/config` — получение и сохранение конфигурации плагина с ротацией session token (#292).
* `GET/POST /dsh-voice/sensevoice-installer` — статус и установка модели SenseVoice в 1 клик (защита `isTrustedCaller`, пути моделей редактируются).
* `GET/POST /dsh-voice/glossary?key=...` — чтение и объединение проектного STT-словаря.
* `GET/POST /dsh-voice/learning` — correction learner: `GET` отдаёт выученные предложения замен; `POST` с `{ action: 'observe', before, after }`, `{ action: 'accept', from, to }` (добавляет в `jargonDictionary`), `{ action: 'dismiss', from, to }` или `{ action: 'clear' }`.
* `POST /dsh-voice/draft` — Markdown-черновики issue/commit/чеклиста/бага.
* `POST /dsh-voice/edit` — переписывание выделенного текста.
* `GET /dsh-voice/providers/health` — снимок задержки и здоровья провайдеров.
* `GET /dsh-voice/vad/status` — доступные VAD-движки и URL модели.
* `GET /dsh-voice/diagnostics/export` — обезличенный диагностический отчёт.
* `POST /dsh-voice/benchmark` — аппаратный RTF-бенчмарк (только loopback).
* `POST /api/dsh-voice/update` — запуск обновления плагина до актуальной версии из npm (с проверкой прав и блокировки профиля).
* `GET /api/dsh-voice/update` — проверка наличия обновлений.

### 🔒 Политика блокировок профиля и контролируемое восстановление оператором
При установке и обновлении плагинов DeepSeek Harness синхронизирует параллельные процессы через `<profile-dir>/package.json.lock` (например, `~/.dsh/profiles/<profile>/package.json.lock`).
* **Канонический принцип претендента**: Процесс-претендент никогда не удаляет чужой lock-файл. Автоматическое удаление чужих блокировок претендентом запрещено для исключения TOCTOU-гонок и повреждения состояния профиля.
* **Диагностика**: При наличии lock-файла запрос на обновление возвращает `409 Conflict` с подробной информацией:
  - Если блокировка удерживается активным процессом, выводится его PID.
  - При ошибках файловой системы (`EACCES`, `EIO`) операция завершается безопасно (fail-closed) с сохранением кода ошибки. Ошибки ФС требуют проверки прав доступа, состояния диска или опций монтирования — **не удаляйте** lock-файл при ошибках `EACCES`/`EIO`.
* **Регламент контролируемого восстановления оператором**:
  Если предыдущий процесс установки аварийно оборвался (например, OOM или сбой питания) и оставил зависший lock-файл, снятие блокировки выполняет оператор по следующему регламенту:
  1. **Обеспечение эксклюзивного окна обслуживания**: Убедитесь, что никакие параллельные процессы, команды CLI (`dsh plugin add`), веб-интерфейс или фоновые апдейтеры не выполняют установку и не могут запуститься для данного профиля.
  2. **Проверка отсутствия живого владельца (quiescence)**: Проверьте с помощью `pgrep`, `ps`, `fuser` или `lsof`, что в каталоге профиля действительно нет активных процессов-установщиков. Сам по себе возраст файла или нераспарсенный PID **не являются** достаточным основанием для удаления lock-файла, пока не исключён параллельный запуск другого процесса. Если состояние покоя не подтверждено, удаление запрещено.
  3. **Удаление только подтверждённого осиротевшего lock-файла**: Только после подтверждения статуса сироты удалите конкретный файл блокировки без рекурсивных и force-флагов:
     ```bash
     rm ~/.dsh/profiles/<profile>/package.json.lock
     ```
  4. **Возобновление работы**: Разрешите запуск процессов установки и повторите обновление плагина.

---

## 📄 Лицензия

MIT © [GooDAnDReaDY](https://github.com/GooDAnDReaDY)
