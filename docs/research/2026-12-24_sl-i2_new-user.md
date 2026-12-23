# Сл-И2 · новый человек ставит строку: где спотыкается и что поправить

Снято 24.12.2026, 01:23–01:33 GMT+8 (время поправлено основной сессией: прогон начат в 01:23). Задание: `docs/research/2026-12-18_sl-i2_new-user_PROMPT.md`. Предмет: удалённый `main` = `57968f1` (это видит чужой человек), Claude Code 2.1.357 и 2.1.356. Локальный `main` впереди, пользователю каталога он пока не виден.

**Коротко.**
- Установка проходит без ошибок на обеих версиях. После неё человеку не говорят, что делать дальше и что строка появится сама.
- Главное место непонимания — лимиты. В одной строке `42%` у контекста значит «потрачено», а `H:70%` — «осталось», и слова об этом нет. Наша же панель `/pace` пишет наоборот: `30% used`, и окна зовёт `5h` и `7d`.
- Расшифровка знаков есть только в README. Внутри Claude Code её взять негде.
- Три команды установки можно заменить одной: проверена на обеих версиях, код 0.

Опора: «код» — `путь:строка` в `57968f1`; «вывод» — команда этого прогона; «документ» — помечено отдельно.

## 1. Первая установка

### 1.1. Что выводит Claude Code

Прибор `scripts/sandbox-install.sh`, чистый `CLAUDE_CONFIG_DIR`, каталог из клона `57968f1`. Код возврата 0 на обеих версиях; без номера версии и имени временной папки выводы совпадают (`diff` пуст).

**2.1.357, дословно**

```text
== Claude Code 2.1.357, catalog tsalkin at 57968f1
Adding marketplace…✔ Successfully added marketplace: tsalkin (declared in user settings)
== install pace-statusline@tsalkin
Installing plugin "pace-statusline@tsalkin"...✔ Successfully installed plugin: pace-statusline@tsalkin (scope: user) (+ 1 optional dependency: pace-band)
== plugin list
Installed plugins:

  ❯ pace-band@tsalkin
    Version: 0.27.0
    Read from: /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T/sandbox-install.BVTMFe/catalog/experiments/statusline-band
    Scope: user
    Status: ✔ enabled

  ❯ pace-statusline@tsalkin
    Version: 57968f175967
    Read from: /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T/sandbox-install.BVTMFe/catalog
    Scope: user
    Status: ✔ enabled

Built-in plugins:

  ❯ cc-plugin-agents-md@builtin
    Status: ✔ enabled

  ❯ cc-plugin-flag-gate@builtin
    Status: ✔ enabled

  ❯ cc-plugin-flag@builtin
    Status: ✔ enabled

  ❯ cc-plugin-plugin-authoring@builtin
    Status: ✔ enabled

  ❯ cc-plugin-privacy@builtin
    Status: ✔ enabled

  ❯ cc-plugin-telemetry@builtin
    Status: ✔ enabled

  ❯ cc-plugin-verbs@builtin
    Status: ✔ enabled

== sandbox: /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T//sandbox-install.BVTMFe (config /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T//sandbox-install.BVTMFe/cfg; plugins in /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T//sandbox-install.BVTMFe/cfg/plugins/cache/tsalkin)
```

**2.1.356, дословно**

```text
== Claude Code 2.1.356, catalog tsalkin at 57968f1
Adding marketplace…✔ Successfully added marketplace: tsalkin (declared in user settings)
== install pace-statusline@tsalkin
Installing plugin "pace-statusline@tsalkin"...✔ Successfully installed plugin: pace-statusline@tsalkin (scope: user) (+ 1 optional dependency: pace-band)
== plugin list
Installed plugins:

  ❯ pace-band@tsalkin
    Version: 0.27.0
    Read from: /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T/sandbox-install.MjN1rh/catalog/experiments/statusline-band
    Scope: user
    Status: ✔ enabled

  ❯ pace-statusline@tsalkin
    Version: 57968f175967
    Read from: /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T/sandbox-install.MjN1rh/catalog
    Scope: user
    Status: ✔ enabled

Built-in plugins:

  ❯ cc-plugin-agents-md@builtin
    Status: ✔ enabled

  ❯ cc-plugin-flag-gate@builtin
    Status: ✔ enabled

  ❯ cc-plugin-flag@builtin
    Status: ✔ enabled

  ❯ cc-plugin-plugin-authoring@builtin
    Status: ✔ enabled

  ❯ cc-plugin-privacy@builtin
    Status: ✔ enabled

  ❯ cc-plugin-telemetry@builtin
    Status: ✔ enabled

  ❯ cc-plugin-verbs@builtin
    Status: ✔ enabled

== sandbox: /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T//sandbox-install.MjN1rh (config /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T//sandbox-install.MjN1rh/cfg; plugins in /var/folders/mw/wr6xnhv50yq46nyr77nzczy00000gn/T//sandbox-install.MjN1rh/cfg/plugins/cache/tsalkin)
```

Что замечает новый человек:
- Успех назван, следующий шаг — нет. Ни слова о `/pace-statusline:setup`, `/pace` и о том, что строка появится сама.
- Версия `pace-statusline` — хеш `57968f175967`, у `pace-band` — номер `0.27.0`.
- В `settings.json` записаны только `enabledPlugins` и `extraKnownMarketplaces`. `statusLine` нет.

### 1.2. Та же установка одной командой

Сверх задания, в той же чистой папке. Каталог взят с настоящего GitHub:

```bash
claude plugin install pace-statusline --marketplace tsalkin/claude-code-statusline
```

2.1.357 и 2.1.356, вывод одинаков, код 0:

```text
Adding marketplace…
SSH not configured, cloning via HTTPS: https://github.com/tsalkin/claude-code-statusline.git
Refreshing marketplace cache (timeout: 120s)…
Cloning repository (timeout: 120s): https://github.com/tsalkin/claude-code-statusline.git
Clone complete, validating marketplace…
✔ Successfully added marketplace: tsalkin (declared in user settings)
Installing plugin "pace-statusline@tsalkin"...✔ Successfully installed plugin: pace-statusline@tsalkin (scope: user) (+ 1 optional dependency: pace-band)
```

По документации форма из оболочки работает с 2.1.292: https://code.claude.com/docs/en/plugins/install . Форму внутри сессии (`/plugin install … --marketplace …`) я не запускал.

### 1.3. Что спрашивает и пишет setup

Живьём навык не запускался: в песочнице нет входа, `claude -p` заданием запрещён. Ниже — шаги из `skills/setup/SKILL.md` и вывод установщика, который он вызывает.

1. Проверяет `jq`. Нет — подсказывает команду установки и останавливается.
2. Спрашивает: «also show custom rows for subagents (model, effort, context, token growth per agent)?» и советует «да».
3. Показывает пробный прогон, затем пишет настройки:

```text
claude-code-statusline: plugin pace-statusline@tsalkin
settings: …/cfg/settings.json
statusLine: (none) → bash "…/cfg/plugins/data/pace-statusline-tsalkin/launch.sh"
subagentStatusLine: (none) → bash "…/cfg/plugins/data/pace-statusline-tsalkin/launch.sh" subagent-statusline.sh
Dry run: nothing written.
```

При записи добавляются строки `launcher: …`, `backup: …/settings.json.bak-statusline-<время>` и `Done. The status line changes with the next assistant message.` (код 0).

4. Чужую строку не затирает (код 1):

```text
statusLine is already set to something else: npx ccstatusline@latest
Nothing changed. Run again with --force to replace it (a backup is kept).
```

Замечания:
- Первая строка вывода — старое имя `claude-code-statusline`; человек ставил `pace-statusline`.
- Знаки setup не объясняет, за настройками отсылает в README.
- Вопрос о рядах субагентов касается устаревшей настройки. Она убрана в 2.1.323 (журнал изменений Claude Code), вернулась в 2.1.326 как устаревшая (README:96). В бинарнике 2.1.357 текст «subagentStatusLine is deprecated» есть. Мод рисует эти ряды сам, когда настройка не задана (README:96), и на 2.1.326+ вопрос новичку, скорее всего, лишний.

### 1.4. Что появляется в строке

С 2.1.332 в терминале строку без setup рисует мод (README:110, `register.tsx:925–1010`). Живой экран не снимался: я подал в `statusline.sh` вход той же формы, что собирает мод (`linePayload`).

До первого сообщения:

```text
[Opus 5.6] | ⚡auto | ▱▱▱▱▱▱ 0% (0) | ⏱ 0m
myproject | git:(main)
```

После первого ответа:

```text
[Opus 5.6] | ⚡high | ▱▱▱▱▱▱ 5% (50K) | H:97% 3h46m W:88% | ⏱ 0m
myproject | git:(main)
```

- `⚡auto` — не показание. Поля `effort` ещё нет, и скрипт подставляет «auto» (`statusline.sh:189`). После ответа `auto` сменяется на `high`, хотя человек ничего не менял. Тот же вид первого экрана записан живьём 25.11 (документ, `docs/DEVLOG.md:765–785`, 25.11.2026).
- Лимитов до ответа нет, и строка не говорит почему. По документации `rate_limits` приходит только подписчикам и только после первого ответа: https://code.claude.com/docs/en/statusline .
- Без `jq` вся строка — `[statusline] jq not found - install jq` (код 0). Способа установки в ней нет.

## 2. Каждый знак: поймёт ли без README

Рендер в чистом `HOME`, часы `1790000000`, `TZ=UTC`, цвета сняты в python.

```text
empty.json
⚡auto | ▱▱▱▱▱▱ 0% (0) | ⏱ 0m
myproject | git:(main)

cold.json
[Opus 5] | ⚡xhigh | ▰▰▰▰▰▱ 88% (175K/200K) | ◈cold 175K | H:15% W:35% | ⏱ 0m
myproject | git:(main)

full.json
[Opus 5 (1M context)] | ⚡high✦ | ▰▰▰▱▱▱ 42% (420K/1000K) | ◈95% | H:70% 2h10m W:88% | ⏱ 0m
myproject | git:(main) | ⑂ feature-x
```

| Образец | Знак | Поймёт? | Почему |
|---|---|---|---|
| cold, full | `[Opus 5]`, `[Opus 5 (1M context)]` | да | имя модели словами |
| empty | `⚡auto` | нет | выглядит как выбранный режим, а это «данных нет» |
| cold, full | `⚡xhigh`, `⚡high` | двусмысленно | слово известно тому, кто менял `/effort`; молния не подсказывает, что это усилие |
| full | `✦` | нет | без слова; значит «расширенное мышление включено» |
| все | полоса `▰▰▰▱▱▱` | двусмысленно | видно, что чего-то столько-то; что это контекст, не сказано |
| empty | `0% (0)` | двусмысленно | ноль чего — не названо |
| cold, full | `88%`, `42%` | двусмысленно | потрачено; рядом стоят проценты остатка |
| cold, full | `(175K/200K)`, `(420K/1000K)` | двусмысленно | похоже на токены; второе число — граница окна или точка сжатия, это не видно |
| full | `◈95%` | нет | доля попаданий в кэш; третий процент без подписи |
| cold | `◈cold 175K` | нет | «холодно» без слова «кэш»; что 175K будут записаны заново, не догадаться |
| cold, full | `H:15%`, `H:70%` | двусмысленно | H читается как «час», окно пятичасовое; осталось или потрачено — не сказано |
| full | `2h10m` | двусмысленно | время до сброса; можно прочесть как прошедшее |
| cold, full | `W:35%`, `W:88%` | двусмысленно | неделю угадать можно, направление — нет |
| все | `⏱ 0m` | двусмысленно | время чего (сессии, ответа), не сказано; ноль ничего не сообщает |
| все | `myproject`, `git:(main)` | да | привычный вид |
| full | `⑂ feature-x` | двусмысленно | похоже на ветку; значит рабочую копию (worktree) |

Цвет в `cold.json` помогает: красные `H:15%` и `◈cold`, жёлтый `W:35%`. Красный у `H:15%` подсказывает «мало осталось», но в `full.json` зелёные `H:70%` и `W:88%` этой подсказки не дают.

Знаки вне трёх образцов (`rich.json`): `⇡40%`, `→14:43`, `✗tools+1` — без README не понять. `H:20% 3h0m ⇡40%` ставит рядом остаток и опережение расхода: стрелка вверх у числа, которое падает.

**Русская строка.** Окна подписаны `Ч:` и `Н:` (`statusline.sh`, таблица слов). Кириллическая `Н:` (неделя) на вид совпадает с латинской `H:` (час) английской строки. Кто видел снимок из английского README, прочтёт недельный остаток как часовой:

```text
[Opus 5] | ⚡xhigh | ▰▰▰▰▰▱ 88% (175K/200K) | ◈остыл 175K | Ч:15% Н:35% | ⏱ 0м
```

**Расхождение внутри продукта.** `/pace` подписывает окна `5h`/`7d` (по-русски `5ч`/`7д`) и пишет `30% used · …% elapsed` (`words.ts:208–209`, `329–330`). Строка для того же окна пишет `H:70%`.

## 3. Аналоги, декабрь 2026

Звёзды, лицензия и последний коммит — `gh api`, 24.12.2026. Шаги и вид строки — по README проектов; сами аналоги не ставились.

| Проект | Звёзды · лицензия · последний коммит | До первой строки | Лимиты, контекст, стоимость | Как объясняет знаки |
|---|---|---|---|---|
| [claude-hud](https://github.com/jarrodwatts/claude-hud) | 29438 · MIT · 17.12 (`34bd955`) | 4 команды в Claude Code, с `/reload-plugins` и `/hud` | `Context █████░░░░░ 45% │ Usage ██░░░░░░░░ 25% (resets in 1h 30m)`; использовано | слова в строке; `/hud` разбирает последнюю показанную строку |
| [ccusage](https://github.com/ccusage/ccusage) | 20026 · MIT · 23.12 (`6046651`) | правка `settings.json` руками | `$1.23 session / $0.06 today / $0.06 block (1h 0m left)`, контекст `50,000 (25%)`; процентов подписки нет | слова `session`, `today`, `left` в строке ([руководство](https://ccusage.com/guide/statusline)) |
| [ccstatusline](https://github.com/sirmalloc/ccstatusline) | 13833 · MIT · 06.11 (`0c94df7`; отправка 21.12) | `npx -y ccstatusline@latest`, меню с живым просмотром | блок `5h:`, неделя, прогноз, контекст, стоимость | подписи у блоков, их можно менять; у процента контекста слово `used` или `left` |
| [CCometixLine](https://github.com/Haleclipse/CCometixLine) | 3592 · MIT по README, файла LICENSE в корне нет · 01.11 (`1749ff8`) | `npm install -g` и `ccline` (мастер) | `5h`/`7d`: использовано против прошедшего времени, `⇡8%` / `⇣` | `ccline preview`; `?` — справка в настройщике |
| [claude-powerline](https://github.com/Owloops/claude-powerline) | 1190 · MIT · 20.12 (`dbbeb01`) | 3 команды и мастер `/powerline` | `◱ 23% (4h 12m)`; использовано | в строке знаки без слов, расшифровка в README |
| [coralline](https://github.com/Nanako0129/coralline) | 560 · MIT · 23.12 (`3fb51ce`) | одна фраза Claude или `curl \| bash` | 5 ч и 7 д с отсчётом, срок до 100 % | мастер с просмотром |
| [cship](https://github.com/stephenleo/cship) | 436 · Apache-2.0 · 23.12 (`28651a1`) | `curl \| bash` | модули на выбор | команда `cship explain`: каждый модуль на образце |
| [claude-code-usage-bar](https://github.com/leeguooooo/claude-code-usage-bar) | 399 · MIT · 23.12 (`a58d389`) | одна команда и перезапуск | `5h[ 27% ]⏰1h28m →42% \| 7d[ 79% ]… \| cache 4m23s \| $ 1.42` | `5h`, `7d`, `cache` словами; `cs preview`, `cs doctor` |
| [claude-pace](https://github.com/Astro-Han/claude-pace) | 249 · MIT · 23.12 (`503c995`) | 4 команды или `npx claude-pace` | `5h`/`7d` использовано, `⇡15%` перерасход, `⇣15%` запас; без данных `--` | разбор примера в первых строках README |
| [claude-statusline](https://github.com/dr-jun/claude-statusline) | 228 · MIT · 02.12 (`40a3a3b`) | одна команда, выбор размера и вида | `5H`/`7D`, `cache 92%` | есть вид «simple text» |

Две мелкие находки:
- [claude-statusline-burnrate](https://github.com/Gui-Gou/claude-statusline-burnrate) (23 звезды): картинка «every stat explained» первым экраном README.
- [ultramod](https://github.com/mertkayacs/ultramod) (12 звёзд): установка одной командой `--marketplace`, та же форма, что проверена в 1.2.

**Общее.** Окна у проверенных зовутся `5h`/`7d` или словами. Процент лимита по умолчанию — использованная часть у всех, чьё направление видно из README; у coralline не проверено. Так же говорят поле `rate_limits.*.used_percentage` и сам Claude Code (в бинарнике 2.1.357 строка «% of your … % used · resets»). Остаток тоже встречается, но выбором: ccstatusline переключает направление и подписывает контекст словом `used` или `left` (README, строки 255 и 314). claude-powerline в текстовом виде показывает остаток контекста (README, строка 283). Лимит остатком по умолчанию и без слова в README аналогов я не нашёл.

### На что жалуются люди

- **Направление и подпись времени.** [claude-hud #240](https://github.com/jarrodwatts/claude-hud/issues/240): `(2h 43m / 5h)` читали как прошедшее, исправили на `resets in`. [ccstatusline #391](https://github.com/sirmalloc/ccstatusline/issues/391): путают использованное и оставшееся. [ccstatusline #124](https://github.com/sirmalloc/ccstatusline/issues/124) (13 голосов): просили оставшееся время.
- **Окно без имени.** [claude-hud #897](https://github.com/jarrodwatts/claude-hud/issues/897): у пятичасового окна не было подписи, добавили `5h`.
- **Лимитов нет, и непонятно почему.** [claude-hud #883](https://github.com/jarrodwatts/claude-hud/issues/883): ключ API или прокси, поле не приходит.
- **Пусто до первого ответа — «плагин сломан».** [claude-code #30266](https://github.com/anthropics/claude-code/issues/30266), закрыта без исправления. [claude-hud #212](https://github.com/jarrodwatts/claude-hud/issues/212): просили подсказку о перезапуске.
- **Команда настройки не находится сразу после установки.** [claude-hud #222](https://github.com/jarrodwatts/claude-hud/issues/222). С 2.1.268 перезагрузка плагинов после `/plugin` не нужна, с 2.1.339 открытые сессии подхватывают их сами (журнал изменений Claude Code).
- **Папке не дано доверие — строка пуста.** [claude-code #92911](https://github.com/anthropics/claude-code/issues/92911); то же в [документации](https://code.claude.com/docs/en/statusline).
- **Плагин не может записать `statusLine`.** [claude-code #65513](https://github.com/anthropics/claude-code/issues/65513), отклонено.
- **Затёрли чужую строку.** [claude-hud #545](https://github.com/jarrodwatts/claude-hud/issues/545). У нас закрыто: отказ без `--force` и копия.
- **Windows и Git Bash.** [claude-hud #861](https://github.com/jarrodwatts/claude-hud/issues/861). У себя не проверял.

В нашем репозитории 0 обращений и 0 звёзд (`gh api`, 24.12). Точки 1–12 ниже выведены из разбора и чужих жалоб, а не из слов наших пользователей.

## 4. Таблица правок

По пользе для нового человека. Цена: малая — одно место и ожидаемые тексты тестов; средняя — несколько файлов или новая настройка; большая — отдельная подсистема. Оценки мои, правки не пробовались.

| № | Где спотыкается | Что видно сейчас | Как у аналогов | Правка | Цена | Чем проверить |
|---|---|---|---|---|---|---|
| 1 | Осталось или потрачено | `42% … H:70% 2h10m W:88%` | использовано; `Usage 25% (resets in 1h 30m)`; у ccstatusline выбор со словом `used`/`left` | строка: `5h 30% used 2h10m · 7d 12% used`, прежний вид — настройкой. Меньший шаг: слово `left` у остатка | средняя; слово `left` — малая | `full`, `cold`, `rich`; пороги `STATUSLINE_LIMIT_*` по-прежнему считают остаток; `/pace` и строка дают одно число |
| 2 | Имя окна | `H:`, `W:`; по-русски `Ч:`, `Н:` | `5h`, `7d` | строка: `5h`/`7d` и `5ч`/`7д`, как в `/pace` | малая | `tests/run.sh`, ожидаемые тексты на двух языках, узкие `fit-*` |
| 3 | Негде спросить, что значит знак | расшифровка только в README | `cship explain`, `/hud`, `ccline preview` | мод: `/pace line` — текущая строка по частям, по фразе на знак, без запроса к модели; для setup — `statusline.sh --explain` | средняя | тест: у каждого блока строки есть фраза, на двух языках |
| 4 | Установка в три команды и глубоко в README | `## Install` на строке 98, `jq` — на 148 | одна команда у coralline, usage-bar, ultramod | README: наверх одну команду из 1.2, строку «нужен `jq`» и пример с подписями под ним | малая | `sandbox-install.sh` и команда из 1.2 на двух версиях |
| 5 | Первый экран | `⚡auto \| ▱▱▱▱▱▱ 0% (0) \| ⏱ 0m`, лимитов нет | claude-pace: `--` вместо лимитов | строка: без поля `effort` блок не печатать; до первого ответа вместо лимитов `limits after the first reply` | малая | `empty`, `minimal`, вход мода до хода; у ключа API фраза после ответа исчезает |
| 6 | После установки тишина | `✔ Successfully installed plugin…` | claude-hud ведёт к `/hud` | мод: один раз показать «`/pace` — лимиты, `/pace line` — что значат знаки»; то же последним шагом setup | средняя | чистая папка: показ один раз, у старых пользователей не всплывает |
| 7 | Кэш | `◈95%`, `◈cold 175K` | `cache 92%`, `cache COLD` | строка: `cache 95%`, `cache cold 175K` | малая, плюс 5 знаков ширины | ожидаемые тексты, `fit-*` |
| 8 | Опережение | `H:20% 3h0m ⇡40%` | `⇡15%` рядом с использованным | вместе с № 1: `5h 80% used ⇡40%`; слово «ahead» — в `/pace line` | малая после № 1 | `rich` |
| 9 | Что за полоса | `▰▰▰▱▱▱ 42% (420K/1000K)` | `Context … 45%` | строка: `ctx` перед полосой | малая, плюс 4 знака | ожидаемые тексты, `fit-*` |
| 10 | Вопрос setup о рядах субагентов | «Recommend yes» | — | setup: на 2.1.326+ с включённым модом не спрашивать | малая | чистая папка: `subagentStatusLine` не пишется, ряды рисует мод |
| 11 | Нет `jq` | `[statusline] jq not found - install jq` | — | строка: добавить команду для системы (`brew install jq`) | малая | запуск без `jq` в `PATH` |
| 12 | Время | `⏱ 0m` | слово `session` у ccusage | строка: меньше минуты не печатать | малая | `empty`, `full` |

Не вошло в 12: старое имя в первой строке установщика, хеш вместо версии, слово о доверии папке в README (`trust` там не встречается).

### Три главные

1. **Лимиты: `5h`/`7d` и названное направление (№ 1 и 2).** Лимиты — то, ради чего строку ставят, и здесь ошибка дороже всего: `H:70%` можно прочесть как «потрачено 70 %» при остатке 70 %. На то же жаловались у claude-hud и ccstatusline. Советую «использовано»: так совпадут контекст, `/pace`, Claude Code, аналоги и стрелка `⇡`. **Это решение владельца:** он читает остаток каждый день, и смена направления перевернёт числа у него и у тех, кто строку уже поставил. Поэтому — с настройкой прежнего вида и записью в журнале изменений.
2. **Расшифровка внутри Claude Code (№ 3).** Единственная правка, которая закрывает все знаки сразу, включая редкие (`✗tools`, `→14:43`, `⑂`). Строка остаётся короткой, и README для понимания не нужен — это прямо слова В1.
3. **Одна команда наверху README (№ 4).** Самая дешёвая: код не меняется, команда уже проверена на обеих версиях. Шагов становится один вместо трёх, `setup` остаётся тем, кому нужны кэш, имя сессии и PR.

Порядок: № 4 и № 2 можно делать сразу, № 1 — после решения владельца, затем № 3, чтобы не писать расшифровку дважды.

## 5. Слова владельца

- **В1** («И внешние пользователи каталога… первая установка, строка понятна без README, функции под боли чужих людей. Позже понадобится README, а может быть, и возврат к спискам (D7)») — **сделано** в части исследования: установка снята, знаки разобраны, боли собраны, правки предложены. Сами правки отложены: их делает основная сессия. Возврат к спискам (D7) не разбирал, задание его не просило.
- **В2** («отдельно сделай упор на исследованиях особенно с сильными моделями») — **сделано**: отдельный исследовательский прогон, модель Opus 5.6.

## 6. Отчёт исполнителя

**1. СДЕЛАНО**
- Проба установки на 2.1.357 и 2.1.356, вывод установщика, отказ на чужой строке.
- Рендер трёх образцов и ещё `minimal`, `rich`, двух входов мода, русской строки и запуска без `jq`.
- 10 аналогов в таблице и 2 мелкие находки, жалобы со ссылками.
- Таблица из 12 правок и три главные.
- Записаны этот файл и письмо в пул. Код, README, бэклог и настройки не менялись, коммитов нет.

**2. ДОКАЗАТЕЛЬСТВА**
- `git ls-remote origin main` → `57968f17596772e504ae10b6aec001871ff0990a`.
- `sandbox-install.sh`: код 0 на 357 и 356. Одна команда с `--marketplace`: код 0 на обеих.
- Установщик: код 0; на чужой строке код 1. Рендеры: код 0. Без `jq`: код 0.
- Адреса источников стоят у утверждений.
- **Не проверено:** живой экран `/plugin`, setup и строки мода; форма `/plugin install … --marketplace` внутри сессии; виден ли setup сразу после установки; строка мода без `jq`; Windows; установка самих аналогов; строка при ключе API.

**3. РАСХОЖДЕНИЯ С ЗАДАНИЕМ**
- Строка рисовалась не прямым `bash statusline.sh < образец`, а в чистом `HOME` и `TMPDIR`: прямой вызов пишет в `~/.claude` владельца и берёт его данные темпа.
- «Что спрашивает setup» взято из текста навыка: живьём его без входа не запустить.
- «12 образцов» — это 12 записей в `tests/fixtures`, среди них папка `bin/` и `STATE.md`.
- Сверх задания проверена установка одной командой (1.2).

**4. ЧТО СТОИЛО ДОРОГО**
- Чтение README двенадцати проектов и жалоб: один раз переполнило контекст, часть сверок пришлось повторить.

**5. ПРЕДПОЛАГАЕМЫЙ КОРЕНЬ**
- Строка выросла из личного прибора: владелец знает знаки, поэтому подписи уходили ради ширины. `/pace` писался позже и уже словами, отсюда две терминологии в одном продукте. Это предположение, по истории коммитов не проверял.

**6. ЧТО ПРОВЕРИТЬ СЛЕДУЮЩЕМУ**
- Снять живой первый экран в новой папке на 2.1.357: до сообщения, после первого ответа, после setup.
- Перед № 1 найти всех, кто читает текст строки или её числа (`grep`), и решить судьбу `STATUSLINE_LIMIT_OK` и `STATUSLINE_LIMIT_WARN`.
- Перед № 10 убедиться на живой сессии, что без `subagentStatusLine` ряды рисует мод.
- Перед № 6 узнать, чем мод может показать одноразовую подсказку.
