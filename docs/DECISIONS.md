# Vein: decisions and project notes

A running log so any session (human or agent) can pick the project up cold.

## Decisions
- **Blood only.** Vein is built entirely in the Blood language (v0.0.24, pre-alpha). The pitch is performance: opens fast, scrolls a million rows smoothly.
- **Product:** a local-only data file explorer. Opens CSV, TSV, JSON, JSONL and Markdown files or whole folders and queries them with SQL. No cloud, no account.
- **Name:** Vein (renamed from earlier candidates).
- **Folder mode is in v0.1.** JSON field search (F14) is in the PRD.
- **Look and tone:** ilovedevtools.com-inspired, playful. Light theme by default, dark and system selectable in Settings.
- **English only in v0.1.** Localisation is planned for a later release.
- **Chrome extras:** privacy banner, ⌘K palette, Zen mode, footer with GitHub, X, Issues and Buy me a coffee.
- **Contact:** via X (@vishnuchi) and GitHub Issues. No email address anywhere in the repo or its history.
- **License:** MIT.
- **Git identity:** commits use the GitHub noreply address.
- **Strategy:** ship small projects weekly with demo videos, list them as "built with Blood". A larger open-source tool is the second aim.

## Week-1 spike (see spike/RESULTS.md)
- Field index over 1 GB JSONL: about 1.9 s, 5.8 MB peak memory. GO.
- CSV into bsqlite, 1M rows: about 0.65 s, GROUP BY 64 to 94 ms. GO. Missing SQL features: WITH RECURSIVE, RIGHT/FULL joins, REGEXP, EXPLAIN, ATTACH, json_group_*.
- Grid (pkg/ui VList): headless frame about 156 us average. Live window run (2026-12-27): about 55 us average, max 317 us, 0 frames over 20 ms. GO WITH CHANGES: not vsync-paced, so judge trackpad scrolling by eye.

## Build log
- 2026-12-27: v0.1 skeleton in `app/` (branch `feat/v0.1-skeleton`): folder scan, file list sidebar, virtual grid with header, light theme. Run: `cd app && blood build vein.main -o vein && ./vein <file-or-folder>`. Tests: `cd app && blood test`.
- 2026-12-27: CSV quoting (RFC 4180: quoted delimiters, doubled quotes, line breaks inside cells; CSV only, not TSV). 1M-row, 48 MB CSV loads in about 205 ms. Also fixed a trailing line break being kept in the last row's last cell.
- 2026-12-27: SQL query bar (branch `feat/sql-bar`). Type a query against the table `data`, press Enter or Run; results use the same virtual grid (first 100000 rows kept), "Back to table" returns. Column types are inferred from the first 200 rows (INTEGER, REAL, else TEXT; "007" stays text). The loaded table is written once per file to a scratch database file (`/tmp/vein-cache.db`) and each query reopens it, because app state cannot hold the linear `Database` handle. 1M-row CSV loads into SQL in about 2.5 s (the UI waits during that first run). Errors show "SQL error near character N". Not done: cancel a long query, a result cap warning in the query itself, cleanup of the scratch file on exit.
- 2026-12-27: JSON field search (branch `feat/field-search`). JSON and JSONL files get a Rows / Fields switch. Fields indexes the file in one streaming pass (1 GB JSONL, 3.57M records, 22 paths: 2.3 s) and lists each path with types, presence and samples. Filters: name search (substring, `*` wildcard, case-insensitive), type chips, presence chips (any, 50%+, 90%+, 100%). Not done: add as column, filter on value, open profile, copy path, "turn into SQL" (S3 value filter and S4 actions); the window waits during the first index.
- 2026-12-27: Field actions (branch `feat/field-actions`). Click a field in the Fields view, optionally type a value, then choose Show as column, Where equals or Where contains. Vein writes the SQL (`json_extract` over the one-column table `data`; one `[]` level uses `json_each`) into the query bar and runs it, so "turn into SQL" and the filters are the same thing. Files over 1 GB still get the Fields view but not SQL. Not done: copy path (the UI package has no clipboard call that I found), open profile, more than one `[]` level, range filters.
- 2026-12-27: Real `.json` files (branch `feat/json-files`). A top-level array is split into one record per element, anything else is one record; each record is flattened onto one line in memory, so Rows, Fields, the field actions and SQL all work on it like JSONL. The 1 GB limit applies, and the whole file is read into memory. Not done: a top-level object whose single key holds the record array (for example `{"data": [...]}`) is still one record.
- 2026-12-27: Background work (branch `feat/background-work`). The UI package has no thread or task effect, so long jobs run as slices: each slice is one message, and the next is scheduled with `cmds.after(1 ms)`, so the window redraws between slices. The field index reads one 4 MiB chunk per slice (about 10 ms each) and shows "Indexing fields... N%". The SQL load inserts 20000 rows per slice and shows "Loading N%". Both have a Cancel chip, and a generation counter drops slices of a cancelled job or of a file you left. A `.json` file is still indexed in one call. First slice deletes the old cache file instead of `DROP TABLE` (dropping a 1M-row table cost 0.9 s). Measured on the 1M-row CSV: load 2.2 s in 50 slices, worst slice 61 ms. Not done: cancel a running query, and reading a large file into memory (`load_table`) is still one blocking step.
- 2026-12-27: CSV robustness (branch `feat/csv-robustness`). A UTF-8 byte order mark is skipped. The CSV delimiter is picked from the header line (the one of `,` `;` tab `|` that occurs most outside quotes; ties go to comma). Rows shorter than the header show empty cells and extra fields are ignored. If the first 4 MiB of a CSV or TSV is not valid UTF-8 the file is read as Latin-1 (converted once at load) and the info line says so; Windows-1252 specifics (such as the euro sign) are not handled. Not done: a manual delimiter or encoding override, UTF-16 files.
- 2026-12-27: Dark theme (branch `feat/dark-theme`). All colors now come from one palette (`theme.blood`, `pal(dark)`), so every screen has a light and a dark look. A "Dark theme" / "Light theme" chip at the bottom of the sidebar switches it. Light stays the default. Text inputs get a panel background and light text in dark mode (not seen live yet; the native field may ignore it). Not done: follow the system setting, remember the choice between runs (no settings file yet), a Settings page.
- 2026-12-27: Command palette (branch `feat/command-palette`). Cmd+K (or the "Commands" chip in the sidebar) replaces the window with a centred box: type to filter, Up/Down to move, Enter to run, Esc to close, click to pick. Every item is just an existing Msg (open a file, show rows or fields, back to table, toggle theme, run SQL, quit), so the palette has no logic of its own; the query matches every typed word anywhere in the label, case-insensitive. Escape closes the palette instead of quitting while it is open. Known limit: the UI package gives no way to focus the box from the update step, so after opening you click the box once before typing (not seen live). Not done: field search items, recent files, fuzzy ranking.
- 2026-12-27: Unwrap `{"data": [...]}` (branch `feat/json-unwrap`). A top-level object that holds exactly one array of objects is opened as one record per array element when that member is the object's only member, or is named `data`, `results`, `result`, `records`, `rows`, `entries`, `hits`, `list` or `documents`; the other members (such as `total`) are dropped. `items` is deliberately not on the list, because an order with an `items` array is one record. Two candidate arrays, arrays of plain values and nested wrappers stay one record. Not done: choosing the array by hand, keeping the sibling members as columns.
- Known gaps: Settings, dark theme, column resize.

## Open items
- Live grid scroll check done (numbers in spike/RESULTS.md). Remaining: judge trackpad scrolling by eye.
- A `--auto` flag was tried and dropped: `ui.app.run` has no startup hook, and a hand-copied run loop stalls the frame driver. Pressing `b` by hand works.
- pkg/csv evaluated: use it as the loader (quoting correct; the package has no delimiter sniffer, prototype in spike/csv-eval). Not started: cold-cache field-index run (needs sudo purge), keyset paging and JOIN measurements.

## Links
- Repo: https://github.com/vishnuchilamakuru/vein
