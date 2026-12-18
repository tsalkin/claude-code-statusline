# Сл-И5 · Где читаются лимиты подписок GPT и Gemini — отчёт исследования

**Дата:** 18.12.2026, GMT+8. **Исполнитель:** прогон `sdk-run.py`, Opus 5.5 · high, без Fable и внешних моделей.
**Задание:** `docs/research/` — промпт Сл-И5 (BL-38, решение владельца «3204 А»). Записано только два файла: этот отчёт и письмо в пул.
**Первоисточники на момент чтения:** `openai/codex` main `2d53b8c1`, `google-gemini/gemini-cli` main `d2cc59ad`, страницы antigravity.google/docs (`.md`-версии, скачаны 18.12), help.openai.com, developers.googleblog.com.

## Коротко

1. **ChatGPT Business (Codex) читается точно, без ключей и без запросов.** Codex на каждый ответ модели пишет в журнал сессии событие `event_msg` / `token_count` с полем `rate_limits`: окна (`used_percent`, `window_minutes`, `resets_at`), `plan_type`, кредиты. С декабря лимит **общий для ChatGPT и Codex** (статья OpenAI), так что это показание охватывает и чат — но только на момент последнего запуска Codex.
2. **Google AI Pro (Antigravity) на диск квоту сам не пишет.** Квота точно видна внутри `agy`: в `/usage`, в `agy usage --json` и в JSON, который `agy` передаёт **своей статусной строке** (поле `quota`: `remaining_fraction`, `reset_time`, `reset_in_seconds`; поле `plan_tier`). Без настройки владельца на диске есть только отказ «Individual quota reached … Resets in 3h4m24s» в логе `agy` — при исчерпании.
3. **Gemini CLI у владельца не стоит** (`gemini not found`), а с 18.06.2026 Google перестал обслуживать в нём Pro и Ultra (блог Google). Путь Gemini — только Antigravity.
4. **ChatGPT и Gemini в браузере и приложениях: открытого способа нет.** Остаток виден только в «Settings → Usage» под входом владельца. Для ChatGPT это закрывается косвенно: лимит общий с Codex.
5. **Посылка задания разошлась в двух пунктах** (раздел «Расхождения»): Codex запускался в декабре (14.12), а «quota» в журналах Antigravity — текст бесед, а не запись квоты.

## 1. Codex (ChatGPT)

### 1.1. Где и когда пишется событие (исходник)

| Что | Где в исходнике (`openai/codex@2d53b8c1`) |
|---|---|
| Событие `TokenCountEvent { info, rate_limits }` | `codex-rs/protocol/src/protocol.rs:2761–2764` |
| `RateLimitSnapshot`: `limit_id`, `limit_name`, `normal_model_slug` (новое, на диске владельца ещё нет), `primary`, `secondary`, `credits`, `individual_limit`, `spend_control_reached`, `plan_type`, `rate_limit_reached_type` | `protocol.rs:2767–2781` |
| `RateLimitWindow`: `used_percent` (может быть больше 100), `window_minutes`, `resets_at` (Unix, секунды) | `protocol.rs:2810–2819` |
| `CreditsSnapshot`: `has_credits`, `unlimited`, `balance` (строка) | `protocol.rs:2822–2826` |
| `SpendControlLimitSnapshot` (для `individual_limit`): `unit`, `limit`, `used`, `remaining_percent`, `resets_at` | `protocol.rs:2838–2845` |
| Откуда: заголовки ответа `x-codex-primary-used-percent`, `-window-minutes`, `-reset-at`, то же для `secondary`; другие семейства `x-<limit>-…` дают отдельные снимки со своим `limit_id` | `codex-rs/codex-api/src/rate_limits.rs:23–83` |
| Второй путь — событие `codex.rate_limits` по websocket | `rate_limits.rs:135–169` |
| Когда: `update_rate_limits` → `send_token_count_event` на каждом обновлении | `codex-rs/core/src/session/mod.rs:6731–6766` |
| Пишется ли в журнал: `EventMsg::TokenCount` сохраняется при любом режиме истории (Legacy и Paginated) | `codex-rs/rollout/src/policy.rs:150–156` |
| `plan_type` — перечень: `free`, `go`, `plus`, `pro`, `team`, `business`, `enterprise`, …; `team` — рабочее пространство («workspace account») | `codex-rs/protocol/src/account.rs:12–52`, `is_team_like` `:86–90`, `is_workspace_account` `:111`, тест `:241` |

На последней версии main событие пишется. Есть и служебный метод app-server `account/rateLimits/read`, который ходит в `…/wham/usage` с входом владельца (`codex-rs/backend-client/src/client/rate_limit_resets.rs:130–131`, `codex-rs/app-server/README.md:1169–1171`). Это запрос к сервису от имени владельца — по условиям задания не вызывался.

### 1.2. Сверка с диском (только поля, числа, время)

- Журналы: `/Users/maxipro/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` (1 файл) и `rollout-*.jsonl.zst` (29 файлов, сжаты zstd — читать `zstd -dc`). Папка — **дата начала сессии**: возобновлённая сессия дописывает старый файл.
- Пишут все три клиента владельца: `Codex Desktop`, `codex_work_desktop` (настольное приложение), `codex-tui`, `codex_exec` (пакетный режим). Версии в журналах: 0.146.0-alpha … 0.166.0. Установлен `codex` 0.166.0 (`~/.codex/packages/standalone/releases/`).
- Последнее показание: файл `2026/09/24/rollout-2026-09-24T22-36-34-…jsonl`, изменён 14.12 07:25, 61 событие `rate_limits`; последнее — 14.12 07:25:36 GMT+8:
  `limit_id: codex`, `plan_type: team`, `primary {used_percent 6.0, window_minutes 300, resets_at 1797222319 = 14.12 12:25}`, `secondary {used_percent 6.0, window_minutes 10080, resets_at 1797784060 = 21.12 00:27}`, `credits {has_credits false, unlimited false, balance null}`, `individual_limit null`, `spend_control_reached null`, `rate_limit_reached_type null`.
- **План сменился** в той же сессии: до 14.12 00:25 GMT+8 — `plan_type: plus`, одно окно `primary {window_minutes 10080}` и `secondary: null` (последнее: 2.0 %, сброс 19.12 15:21); с 14.12 07:25 — `team`, окна 300 и 10080, недельный сброс другой (21.12 00:27). Другой сброс недели — признак другого счёта, а не смены тарифа того же счёта (оценка).
- История `plus`: 02.08 — 30.11 только недельное окно; 30.11 15:28 — 65 %, сброс 01.12 14:52.
- Последнего показания вне журналов нет: `logs_2.sqlite` (таблица `logs`), `state_5.sqlite`, `sqlite/codex.db` — таблиц о лимитах нет; поиск `used_percent|rate_limit|resets_at` по `~/.codex` вне `sessions/` дал только кэши плагинов и справки.

### 1.3. Что это значит для сборщика

- Окно определять по `window_minutes`, а не по месту: у `plus` недельное окно лежало в `primary`.
- Ключ показания — `limit_id` (может прийти несколько семейств), `plan_type` хранить при каждом показании.
- `used_percent` бывает больше 100.
- Показание свежо только до следующего чата: лимит общий с ChatGPT (раздел 3), а чат на диск ничего не пишет. После `resets_at` известно лишь, что окно обнулилось.
- Хаб уже гоняет `codex exec` через `vneshnij.py` (решение «3202 А») — каждый такой запуск сам кладёт свежее показание в журнал, без лишних запросов.

## 2. Gemini (Google AI Pro)

### 2.1. Откуда берётся квота

- **Gemini CLI** (`google-gemini/gemini-cli@d2cc59ad`): `/stats model` берёт квоту запросом `POST cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota` (`packages/core/src/code_assist/server.ts:73–74`, `:367–371`). Ответ — `buckets[]` с полями `remainingAmount`, `remainingFraction`, `resetTime`, `tokenType`, `modelId` (`packages/core/src/code_assist/types.ts:250–265`). Хранится в памяти (`this.lastRetrievedQuota`, `packages/core/src/config/config.ts:2347–2391`); в этом отрывке записи на диск нет, полный поиск по репозиторию не делал. На Маке Gemini CLI нет; следы в `~/.gemini` (`tmp`, `history`, `projects.json`) — от 05.10.
- **Gemini CLI для Pro и Ultra закрыт:** «On June 18, 2026, Gemini CLI and Gemini Code Assist IDE extensions will stop serving requests for Google AI Pro and Ultra» — developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/ (скачано 18.12, код 200). Посылка 3 подтверждена первоисточником.
- **Antigravity: окна.** antigravity.google/docs/plans: Pro — «quota, refreshed every five hours until the weekly limit is reached» и недельный предел; Ultra — то же, выше; Free и AI Plus — только недельная квота. `/usage` в документации: «The models in a group share a weekly limit and a five-hour limit», группы — модели Gemini и отдельно Claude и GPT (antigravity.google/docs/cli/commands/usage). Численных пределов Google не публикует.
- **Antigravity CLI (`agy`) показывает квоту тремя путями** (antigravity.google/docs/cli/commands/usage, …/cli/statusline):
  1. `/usage` (`/quota`) — панель, при открытии обновляет квоту «on disk and from the backend service»;
  2. `agy usage --json` (с версии 1.5.22) — строка на каждый предел: группа моделей, предел, остаток (процент или счёт), сброс;
  3. **JSON статусной строки**: если в `~/.gemini/antigravity-cli/settings.json` задан `statusLine.command`, `agy` при каждой смене состояния передаёт на stdin JSON с полями `quota` (ведро → `remaining_fraction` или `remaining_amount`, `reset_time`, `reset_in_seconds`, `disabled`), `plan_tier`, `version`, а также `email` (документация, строки 90, 97–98; пример: ведро `gemini-weekly`). Скрипт запускается не чаще раза в 300 мс, обрывается через 5 с.
  Квота обновляется по ходу длинных ходов (CHANGELOG `agy`, строка 66: «so `/usage`, `/quota`, and custom `statusLine` commands stay current»).
- Имена полей подтверждены и в бинарнике `~/.local/bin/agy` (поиск `json:"…"` через mmap): `remaining_fraction`, `remaining_amount`, `reset_time`, `reset_in_seconds`, `quota_buckets`, `quota_summary`, `remaining_percentage`. К какой структуре какое относится, бинарник не говорит.

### 2.2. Что лежит на диске (`~/.gemini`)

- **Продукт в декабре — Antigravity CLI.** Логи `~/.gemini/antigravity-cli/log/cli-*.log`: октябрь — 16 пакетных и 6 живых запусков, ноябрь — 30 и 2, декабрь — 42 и 3 (12.12: 20 пакетных, 18.12: 5). Версии в логах: 1.5.27 … 1.6.0; `agy` обновлён 18.12 10:31. Antigravity IDE (`~/.gemini/antigravity-ide`) — последние изменения 30.08, сбой 26.10; папка `~/.gemini/antigravity` — май.
- **Квота на диск не пишется.** Поиск `gemini-weekly|remaining_fraction|remainingFraction|reset_in_seconds|quota_summary` по `~/.gemini` (без журналов бесед, логов, файлов входа и браузерного профиля) — совпадений, относящихся к квоте, нет: `conversation_summaries.db` совпал только по «5h» в тексте сводок, остальное — CHANGELOG, встроенная справка, `get-shit-done`. Файлы состояния `jetski_state.pbtxt`, `antigravity_state.pbtxt` — только поля онбординга и миграций; `jetbox_summaries_proto.pb` — слов quota/remaining/reset нет. `statusLine` у владельца не настроен (в `settings.json` только `colorScheme`, `trustedWorkspaces`).
- **В логе есть отказ при исчерпании.** 12.12 22:21:29 GMT+8 (время лога — местное, принято за GMT+8), шесть пакетных запусков подряд: `ResourceExhausted, HTTP 429` и `Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 3h4m24s.` (`log/cli-20261212_222125.log` и соседние). Ещё пять ответов `429 RESOURCE_EXHAUSTED` 12.12–13.12 — на служебный `writeTrajectoryAcls`, ход при этом шёл дальше. Других записей о квоте в логах нет: обычные запросы квоты (`fetchAvailableModels`, `loadCodeAssist`) логируются только адресом, без ответа.
- **Посылка 2 — ложный след.** «quota» в `brain/*/.system_generated/logs/transcript_full.jsonl` (15 из 69 файлов): поля `PLANNER_RESPONSE/thinking` (13), `PLANNER_RESPONSE/tool_calls[]/args/items[]/reason` (6), `USER_INPUT/content` (2). Это текст рассуждений модели и ввода, записи квоты там нет.
- **План по файлам:** лог входа — `authMethod=consumer` (личный счёт, не Workspace). Отказ со сбросом через 3 ч — признак окна в 5 часов, то есть Pro или Ultra (оценка: может быть и конец недельного окна). Поле плана прямо на диске нет; `plan_tier` есть только в JSON статусной строки.

### 2.3. Правила Google о чтении квоты

- FAQ Antigravity (antigravity.google/docs/faq, строки 370–378): нельзя использовать токены входа вне среды Antigravity. Разрешено запускать неизменённый `agy` через поддерживаемые интерфейсы: обёртку через ACP, вызов как инструмента из другой среды, пакетный режим `agy -p`, «supported customization and extension mechanisms» (перечислены агенты, MCP, навыки, правила, хуки, плагины; статусная строка поимённо не названа, но это документированная настройка).
- Форум Google (discuss.ai.google.dev/t/203283, ответ 23.11, отвечающий **не помечен как сотрудник**): «even for read-only commands like `/usage` or `/credits`, wrapping `agy -p` inside a third-party application is not supported under consumer plans», «there is no native ACP method or public API to expose consumer quota». Вопрос о стороннем показе квоты из статусной строки (тред 178823, 18.08) — без ответа.
- Вывод: **сборщик через `statusLine`** — документированная настройка самого `agy`, лишних запросов не делает; это самый защитимый путь. **Опрос `agy usage --json` из прибора хаба** — серая зона: FAQ разрешает `agy -p`, форум прямо называет обёртку `/usage` неподдерживаемой. Решать владельцу (вопрос 3 ниже).

## 3. ChatGPT и Gemini в браузере и приложениях

- **ChatGPT:** «Starting in December, Plus, Pro, and Business plans’ usage allowance will be shared across ChatGPT and Codex»; «Open Settings → Usage to check your remaining allowance and reset times»; окна: Plus и Business Standard — пять часов и неделя, Pro и Business Premium — только неделя (help.openai.com/en/articles/20001625, «Updated: 24 hours ago» на 18.12). Открытого способа без входа владельца нет. Но раз лимит общий, показание Codex (раздел 1) — это и остаток чата на момент последнего запуска Codex. Окна `team` у владельца (300 + 10080) совпадают с Business Standard.
- **Gemini в приложении и браузере:** открытого способа видеть остаток без входа владельца не нашёл. Пул квоты Antigravity — отдельный предмет документации Antigravity; общий ли он с приложением Gemini, не проверено.
- Настольные приложения хранят данные в `~/Library/Application Support/…` — это вне границ задания, не открывал.
- Итог: для приложений остаётся ручной ввод; для ChatGPT — косвенно через Codex.

## 4. Таблица источников (для раздела 2 `docs/MULTI-LLM-LIMITS-DESIGN.md`)

| Подписка | Окно | Источник (путь или поле) | Формат | Когда пишется | Когда устаревает | Точность | Проверено чем |
|---|---|---|---|---|---|---|---|
| ChatGPT Business (`team`), Codex и чат | 5 ч | `~/.codex/sessions/**/rollout-*.jsonl[.zst]`, `payload.rate_limits` у `event_msg/token_count`, окно с `window_minutes == 300` | JSON-строка; `used_percent` (float, может быть >100), `resets_at` (Unix, с) | на каждый ответ модели в любом клиенте Codex (desktop, TUI, `exec`) | при любом чате в ChatGPT (лимит общий); после `resets_at` известно только обнуление | замер на момент события | `protocol.rs:2767–2819`, `policy.rs:150`; журнал 14.12 07:25: 6.0 %, сброс 14.12 12:25 |
| ChatGPT Business, Codex и чат | неделя | то же, `window_minutes == 10080` (у `plus` лежало в `primary`) | то же | то же | то же | замер | журнал 14.12 07:25: 6.0 %, сброс 21.12 00:27 |
| ChatGPT, тариф | — | `rate_limits.plan_type` | строка из перечня | с каждым показанием | при смене счёта (видели 14.12: `plus` → `team`) | замер | `account.rs:12–52`; журнал |
| ChatGPT, кредиты и лимит трат | — | `rate_limits.credits`, `individual_limit`, `spend_control_reached`, `rate_limit_reached_type` | объекты, `balance` — строка | с каждым показанием | как выше | замер (у владельца `null` или `false`) | `protocol.rs:2775–2845`; журнал |
| Google AI Pro, Antigravity, модели Gemini | 5 ч и неделя | JSON статусной строки `agy`: `quota.<ведро>.remaining_fraction` или `remaining_amount`, `reset_time`, `reset_in_seconds`; `plan_tier` | JSON на stdin команды `statusLine.command` | при каждой смене состояния живой сессии `agy`, не чаще раза в 300 мс; **в `agy -p` не запускается** (CHANGELOG, строка 453) | с концом живой сессии; пакетные запуски хаба его не обновляют | замер — после настройки (сейчас не настроено) | antigravity.google/docs/cli/statusline (стр. 45–69, 90, 97–98, 142–146); имена — бинарник `agy` |
| Google AI Pro, Antigravity, модели Claude и GPT | 5 ч и неделя | то же, своё ведро (имя ведра не проверено) | то же | то же | то же | то же | antigravity.google/docs/cli/commands/usage |
| Google AI Pro, Antigravity | оба | `agy usage --json` | JSON, строка на предел | по вызову (запрос к сервису от имени владельца) | по вызову | замер | документация; **не запускалось** — запрет задания; правила — серая зона (2.3) |
| Google AI Pro, Antigravity | исчерпание | `~/.gemini/antigravity-cli/log/cli-*.log`: `Individual quota reached … Resets in <XhYmZs>` | текст лога, время местное | только при отказе | сразу после сброса | замер отказа, остатка нет | лог 12.12 22:21 |
| Gemini CLI | день или запросы | `/stats model` → `retrieveUserQuota` | в памяти, на диск не пишется | — | — | нет: продукт для Pro/Ultra закрыт с 18.06.2026, на Маке не стоит | `types.ts:250–265`, `config.ts:2347–2391`; блог Google |
| ChatGPT в браузере и приложениях | 5 ч и неделя | «Settings → Usage» под входом | — | — | — | нет (косвенно — через Codex, лимит общий) | help.openai.com/en/articles/20001625 |
| Gemini в браузере и приложениях | — | открытого источника нет | — | — | — | нет, ручной ввод | поиск 18.12 |

**Поправка к разделу 1 проекта:** строка «Gemini (Google AI Pro/Ultra), CLI — 1500/2000 запросов в день» устарела: для Pro этот путь закрыт 18.06.2026. Строку «Antigravity — `transcript_full.jsonl` mention quota» стоит заменить на `statusLine` и лог отказов. У Codex окно определять по `window_minutes`.

## 5. Что осталось неизвестным — и какой вопрос это закроет

1. **Действует ли ещё ChatGPT Plus рядом с Business?** На диске до 14.12 00:25 — `plus`, с 07:25 — `team` с другим недельным сбросом. Вопрос владельцу: «Plus ещё оплачен, или вы перешли на Business? Codex должен работать от Business?» Ответ решает, одно окно ChatGPT в общем файле или два.
2. **План Google — Pro, не Ultra?** Письмо хаба «3202 А» называет Google AI Pro; на диске — `consumer` и отказ со сбросом через 3 ч (совместимо с Pro и Ultra). Вопрос: «Подтвердите: Google AI Pro, оплаченный, не пробный?» У пробного Pro квота меньше (antigravity.google/docs/plans).
3. **Каким путём читать квоту Antigravity?** Вопрос владельцу: «Разрешаете ли настроить `statusLine` в `agy` (скрипт пишет квоту и тариф в файл, адрес почты отбрасывает), и допустим ли редкий опрос `agy usage --json` хабом при спорном ответе на форуме Google?» Первое — документированная настройка, но работает только в живых сессиях, а их в декабре 3 из 45. Второе даёт свежесть и для пакетных запусков, но с риском по правилам.
4. **Имена вёдер квоты у владельца** (`gemini-weekly` — из примера документации; есть ли `gemini-5h`, ведро Claude и GPT) — закроет первый запуск сборщика через `statusLine` или один вывод `agy usage --json`.
5. **Общий ли пул квоты Antigravity с приложением Gemini** — не проверено; закрывается справкой Google One или сравнением показаний до и после работы в приложении.
6. **Свежесть Codex при работе только в чате** — сборщик видит показание лишь после запуска Codex. Закрывается только служебным `wham/usage` (запрос от имени владельца — нужно его решение) или ручным вводом.

## 6. Статус слов владельца

- **В1** (график на панели вместе с лимитами GPT и Gemini, хаб — координатор): **отложено** — это исследование даёт только источники; сборка блока в `/pace` и письмо хабу — следующие шаги по «3204 А».
- **В2** (короткое исследование источников: где Antigravity или Gemini CLI пишут квоту; на каком продукте план Google; как Codex пишет лимиты на последних версиях): **сделано** — разделы 1–4; план Google — Antigravity, Pro по письму хаба (подтверждение — вопрос 2); письмо хабу с проектом — не в этом прогоне (отложено, следующий шаг сессии).
