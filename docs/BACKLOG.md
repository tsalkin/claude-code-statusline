# BACKLOG

The project's open items, one row each. The single source for the fleet dashboard's table:
`scripts/backlog-slice.py` carries every row below into the slice
(`~/.claude/shared/dashboard/slices/claude-code-statusline.json`, records `kind: "пункт"`).
Run it whenever a row is added, changed or closed, and at every `/restart`.

**Columns.** № — `BL-N`, never reused. Horizon — `сейчас`, `дальше`, `потом`. Urgency (this project's rule):
**P0** — holds a release or people; **P1** — the handoff's next step; **P2** — in work; **P3** — no movement.
Due — `YYYY-MM-DD` or `—`. Waits — `владелец`, `снаружи`, a project's name, or `—`. Depends — ids,
comma-separated (`BL-2`, `tsalkin-ai/BL-9`), or `—`. Parent — `N1` (the directory), `N2` (pace-band) or `L1`
(each Claude Code version), as in the slice. Начал — `владелец` (his word) or `сессия проекта`: an item the owner ordered is closed only by him. «срочность не проверена» in the title's note means a guess.
Решение — the owner's decision the row carries out, as the question registry has it: `2563 А`, several comma-separated, or `—`.
From 12.12 every decision of the owner that needs work gets a row here within 7 days (hub «2564 А»): done at once in the
session — a closed row `сделано`; a decision needing no work — a closed row «работа не нужна: …». The slice carries
the column as `decisions`; the hub shows a decision without a row as «⚠ Решено, а пункта работы нет».

Triage of old notes: 11.12, one session (hub letter «2516 А»). What it closed is in «Closed» with the reason.

## Open

| № | Пункт | Горизонт | Срочность | Срок | Ждёт | Зависит от | Родитель | Начал | Начато | Источник | Решение |
|---|---|---|---|---|---|---|---|---|---|---|---|
| BL-1 | После ключа № 2 прочитать журнал ключей `pace:seven_day.keys`; проверить, что `returned` не удвоен (наблюдения 1–2 R-Sl1) | сейчас | P1 | 2026-12-16 | снаружи | — | N2 | сессия проекта | 2026-12-08 | docs/DEVLOG.md, 08.12, «To read after key № 2» | 2279 В |
| BL-2 | Подключить push-вебхук каталога к репозиторию | потом | P3 | — | владелец | — | N1 | владелец | 2026-10-03 | docs/RESUME.md, «Push webhook»: выбран владельцем, нужны права администратора GitHub | — |
| BL-3 | Посмотреть вживую: /pace пишет «ждёт разрешения» у сессии, стоящей на запросе | дальше | P3 | — | владелец | — | N2 | сессия проекта | 2026-12-01 | docs/RESUME.md 01.12, «Live check of 0.22.0» | — |
| BL-4 | Прогон строки на Linux и Windows, чтобы README снова говорил «работает на» | потом | P3 | — | владелец | — | N1 | сессия проекта | 2026-12-03 | docs/RESUME.md 03.12, «README platforms line» | — |
| BL-7 | Идея: график темпа картинкой в нижней ячейке (`cellPixels`, `Image`) | потом | P3 | — | — | — | N2 | сессия проекта | 2026-12-11 | docs/DEVLOG.md, 11.12 | — |
| BL-8 | Идея: короткая цифра темпа рядом с полем ввода (`BesidePrompt`) | потом | P3 | — | — | — | N2 | сессия проекта | 2026-11-24 | docs/DEVLOG.md, 2.1.331 | — |
| BL-9 | Идея: /pace во весь экран (`placement: 'full'`) | потом | P3 | — | — | — | N2 | сессия проекта | 2026-12-02 | docs/RESUME.md 02.12, «Ideas not asked» | — |
| BL-10 | Идея: разбивка контекста по категориям (`ContextCategory.id`) | потом | P3 | — | — | — | N2 | сессия проекта | 2026-12-02 | docs/RESUME.md 02.12, «Ideas not asked» | — |
| BL-11 | Идея: простаивающие сессии в записи флота (`session.state`) | потом | P3 | — | — | — | N2 | сессия проекта | 2026-12-01 | docs/RESUME.md 01.12, 2.1.333 | — |
| BL-12 | Идея: сравнение с заменой для общей недели флота | потом | P3 | — | — | — | N2 | сессия проекта | 2026-12-01 | docs/RESUME.md 01.12, 2.1.333 | — |
| BL-13 | Идея: попадание в кеш (`promptCache`) в строке | потом | P3 | — | — | — | N1 | сессия проекта | 2026-12-01 | docs/RESUME.md 01.12, 2.1.333 | — |
| BL-14 | Идея: отдельная подпись для предложенной цели в «ждёт ответа» (сигнал Редакции) | потом | P3 | — | владелец | — | N2 | сессия проекта | 2026-12-02 | docs/RESUME.md 02.12, «Owner's choice still open» | — |

## Closed

| № | Пункт | Горизонт | Закрыто | Довод | Решение |
|---|---|---|---|---|---|
| BL-24 | Отправить в каталог pace-band 0.23.8 и накопленные документы (`!git push`) | сделано | 2026-12-12 | Владелец отправил 12.12: `origin/main` = `0f3c67c` (`git ls-remote`), в каталоге pace-band 0.23.8 | 2563 А |
| BL-6 | Идея: хвост /pace уступает строку в режиме команд `!` (`PromptHint.isShellMode`) | сделано | 2026-12-12 | pace-band 0.23.8 (`fe0bb7b`): в режиме `!` мод не дописывает прогноз и `/pace`; чужой хвост не трогает; старые движки флаг не ставят. Тест в `pane.test.ts`, обратный ход красный, проверка 2.1.346/2.1.345 зелёная | — |
| BL-5 | Удалить ветку `r-sl1`: её тест уже в `main` (`38ea2f4`) | сделано | 2026-12-12 | Ветка была только локальной; от общей точки с `main` отличалась одним файлом `pace-view.test.ts`, равным ему в `38ea2f4` (он в `main`). Удалена `git branch -D` (была `5724793`, вернуть — `git branch r-sl1 5724793`, пока коммит в reflog) | — |
| BL-15 | Живая проверка точки сжатия: сначала `/390K`–`/400K`, потом около `/393K` (1822 Б) | сделано | 2026-12-11 | Закрыто кодом: с 0.23.5 строка держит диапазон точки на сессию и сужает его, точка оседает и стоит (наблюдение 5 R-Sl1, DEVLOG 06.12, тест) | — |
| BL-16 | Живая проверка 1809 Б: предупреждение монитора GSD около 255K на окне 1M | отменено | 2026-12-11 | Повод потерян: проверку предлагала сессия, не заказывал владелец; приблизительный счёт для 2.1.335 и старше ушёл — во флоте сессии на 2.1.337 и новее (`fleet-versions.sh` 11.12) | — |
| BL-17 | Живая проверка таймера: строка без команды `statusLine` обновляет минуты `⏱` без хода | отменено | 2026-12-11 | Повод потерян: проверка сессии от 25.11, не заказана владельцем; с 0.18 строку рисует мод, таймер держат тесты `refresh.test.ts` | — |
| BL-18 | Проверить журнал расхода (`pace-band.ledger`) после включения в /config | отменено | 2026-12-11 | Это опция владельца, не задача: включать или нет — его выбор; работа журнала держится тестами `ledger.test.ts` | — |
| BL-19 | Увидеть живую строку суб-агента с типом агента | сделано | 2026-12-11 | Увидено 18.10 (агентом): ход с суб-агентом показал его долю, docs/RESUME.md, «Seen live 18.10» | — |
| BL-20 | Идеи 2.1.290–2.1.292: подсказка `/pace en\|ru\|auto` при наборе, одна команда установки в README, типы `ThemeKey`/`Color` | отменено | 2026-12-11 | Повод потерян: идеи сессии от 07.10, владельцу два месяца не предлагались; при нужде — DEVLOG 07.10 | — |
| BL-21 | Идея 2.1.322: полоса, свёрнутая человеком, прячет предупреждение | отменено | 2026-12-11 | Повод потерян: идея сессии от 11.11, не предлагалась; предупреждение о нехватке приходит и уведомлением | — |
| BL-22 | Вернуться к `autoCompactWindow` у строк суб-агентов, когда поле появится | отменено | 2026-12-11 | Входит в линию L1: каждая новая версия Claude Code сверяется со строкой; отдельный пункт не нужен | — |
| BL-23 | Попросить Anthropic (issue на GitHub) о поле простойного сжатия в данных строки | отменено | 2026-12-11 | Владелец 17.10 выбрал только вариант 1, без обращения наружу (docs/RESUME.md, «Not taken 17.10») | — |
