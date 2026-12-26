# Vein: Product Requirements (v0.1 draft)

*Name: "Vein": open a data file, query it with SQL, instantly. Written in Blood. Status: requirements + mockups only, no code.*

## 1. One-liner
Open any CSV or JSON file instantly and explore it with SQL, in a native app that stays smooth on millions of rows.

## 2. Problem
Developers get big data files (exports, dumps, logs-as-CSV). Spreadsheets choke on them; importing into a database is slow and fiddly; command-line tools are hard to explore with.

## 3. Target users
- Backend/data-adjacent developers and QA/support engineers who receive exports.
- Indie hackers and analysts who want a fast local tool, no cloud, no account.

## 4. Goals and non-goals
Goals: instant open, smooth scrolling on 1M+ rows, SQL on the file with zero setup, local-only, one-command install, shareable demo numbers (open time, rows, memory).
Non-goals (v1): editing the source file, charts, joins across many files UI, cloud sync, Windows, accounts, telemetry.

## 5. Scope

### v0.1 (first public release, target 4-5 weeks incl. folder mode; estimate)
| ID | Requirement | Acceptance |
|---|---|---|
| F1 | Open CSV/TSV via drag-drop, file dialog, or CLI `vein file.csv` | Window shows grid within 1 s for a 100 MB file; header and delimiter auto-detected |
| F2 | Open JSON array and JSON Lines | Top-level keys become columns; nested values shown as text |
| F3 | Virtual grid | Scrolls 1M rows without dropped frames; memory bounded (target < 300 MB for 1M rows, to be measured) |
| F4 | Column type detection | Integer, decimal, date/time, boolean, text; shown as a type badge; user can override |
| F5 | SQL box | Runs against table `data`; Cmd/Ctrl+Enter runs; result replaces grid; shows row count and elapsed ms; cancel a running query |
| F6 | Column sidebar | Lists columns with types; click inserts the name into SQL |
| F7 | Header sort + quick filter | Sorting/filtering generates visible SQL, no hidden state |
| F8 | Column profile panel | Per column: min, max, nulls, distinct count, top 5 values |
| F9 | Export result | CSV and JSON (file or clipboard) |
| F10 | Saved queries and notes | Save query with name and markdown note, stored in a `.vein/` folder next to the file (plain files) |
| F11 | Recent files | Welcome screen lists last 10 files |
| F12 | Light/dark theme + Settings | Light is the default; Dark and System are options in Settings. Settings page: theme, density, text size, file/folder defaults, privacy (no telemetry), language (English only in v0.1) |
| F13 | Folder mode | See 5b (D1-D7); a v0.1 release requirement |
| F14 | JSON field search | See 5d (S1-S5); field-name search + filters in v0.1 |

### v0.2+
Parquet; Excel; query history; value search across whole file; saved searches; search across all files in folder mode; search all columns; keyboard command palette; Linux packaging polish; optional MCP server with per-query approval.


### 5b. Folder mode (IN v0.1)
Open a folder, see which files Vein can read, tick the ones to enable, and query them together.

| ID | Requirement | Acceptance |
|---|---|---|
| D1 | Open folder (dialog, drag-drop, `vein ./dir`) | Eligible files listed in under 100 ms for 10k files; scan reads names and sizes only |
| D2 | Eligible types | v0.1: CSV/TSV, JSON, JSON Lines, Markdown (front-matter + body as a `notes` table). Stretch for v0.1, else v0.2: SQLite. Later: Parquet, XLSX, logs |
| D3 | Selection | Checkbox per file/type; only ticked files are opened; unticked contents are never read |
| D4 | Scan options | v0.1: include subfolders, skip `.git`/`node_modules`, size cap. Stretch: glob (`events/*.jsonl` becomes one table) |
| D5 | One table per file | Name from file name, editable; all tables in one SQL session, so joins across files work |
| D6 | Show everything | Sidebar tree of tables and columns; click a table to open its grid |
| D7 | Workspace file | Selection saved to `.vein/workspace.toml`, restored when the folder is reopened |

Unsupported files are counted but never touched. Everything stays local and read-only.

### 5c. More feature ideas (backlog, after v0.1)
- Folder-wide search across all enabled tables and notes.
- Join hints: columns with the same name or values across files (`customer_id`) offered as ready JOINs.
- Watch folder: refresh when a file changes; mark stale queries.
- Data quality view: duplicates, nulls, mixed types, outliers per column.
- Compare two files or two versions of one file (rows added/removed/changed).
- Query history and a command palette (Cmd+K).
- Export to SQLite or Parquet to share a cleaned set.
- Markdown notes pinned to tables and columns (what a field means).
- Read-only MCP server so an AI agent can query enabled tables, with per-query approval.
- Sampling mode for huge files (query first N MB instantly, full load in background).

## 6. Non-functional requirements
- Platforms: macOS arm64, Linux x86-64 (Blood tier support). Windows later.
- Performance targets (to publish only after measured): cold start < 150 ms to window; open 100 MB CSV < 1 s to first rows; scroll 60 fps on 1M rows.
- Privacy: no network access at all; no telemetry; files never leave the machine.
- Safety: the source file is opened read-only; SQL runs on an in-memory copy.
- Distribution: single binary, Homebrew tap, `.deb`/AppImage, SHA-256 checksums published.
- Licence: MIT.

## 7. Architecture sketch (non-binding)
- Blood + `pkg/ui` (Elm-style `draw`/`on`).
- Parse file into a columnar in-memory store; load into SQLite (`pkg/bsqlite`) for SQL.
- Grid pulls row windows from the store/result via paging (`LIMIT/OFFSET` or cursor), rendered with `v.list` virtualization.
- Saved queries/notes: `.vein/queries/*.sql` with front-matter + markdown notes.

## 8. Risks / open questions
1. Multiline SQL editor widget maturity in `pkg/ui` (fallback: single-line SQL field for v0.1).
2. Loading 1M rows into SQLite fast enough: measured in the week-1 spike (`spike/RESULTS.md`): 1M x 7 columns loads in about 0.65 s and uses about 240 MB; GROUP BY about 75 ms. Wider tables will exceed the 300 MB target; plan a warning or sampling mode. The SQL engine is pure-Blood `bsqlite`, which lacks `WITH RECURSIVE`, `RIGHT`/`FULL` joins and `REGEXP`.
3. Blood churn: pin compiler version; budget upgrade time.
4. Competing tools exist (DuckDB CLI, VisiData, DB Browser for SQLite, small CSV viewers); differentiate on speed, polish, saved queries + notes.
5. Linux UI build dependencies (Clang 19+, Vulkan, wgpu-native) complicate packaging.

## 9. Screens (see `../mockups/`)
1. Welcome / drop zone (empty state)
1b. Folder mode: eligible files with checkboxes
2. Explorer (grid + SQL + columns)
3. Column profile
4. Saved queries and notes
5. Export dialog
6. Field search (JSON / JSONL)
7. Settings

## 10. Demo script (30 s video)
0. Drop a folder; Vein lists 10 eligible files in milliseconds; tick 5.
1. Open the 1.2M-row orders CSV; overlay shows "Opened in 0.4 s" and memory.
2. Scroll the grid fast; show smooth scroll.
3. Type a JOIN across orders and customers, run, result in ms.
4. Click a column to show profile.
5. Save the query with a note; export CSV.
End card: "Open source, MIT, written in Blood" + install command.

## Future: localisation (post-v0.1)
- v0.1 ships **English only** (default and only language). All UI strings go through one string table from day one so translations can be added later.
- Planned enhancement: language switcher (e.g. Hindi, Spanish) via community-contributed string files; no change to file formats or `.vein/` data.
- The playful tone (e.g. Hinglish microcopy) can return as an optional "fun" locale, not the default.

## Chrome extras (in mockup, v0.1 candidates)
- Command palette (Cmd/Ctrl+K): jump to screens, toggle Zen, toggle theme.
- Zen mode: hides sidebar, toolbar, status bar; Esc exits.
- Privacy banner: "100% local" under the toolbar.
- Footer: GitHub repo, contact, Buy me a coffee (URLs are placeholders until the owner supplies them).


### 5d. JSON field search (F14)
Find any field in a large JSON/JSONL file and filter the results, without knowing the schema first.
- **S1 Field index (v0.1):** one streaming pass builds a list of all paths (`user.email`, `items[].sku`), each with type(s), presence count/percent and sample values. Results appear while scanning; progress bar shown.
- **S2 Field-name search (v0.1):** type-ahead match on path (substring, case-insensitive; `*` wildcard).
- **S3 Filters (v0.1):** chips for type, present/missing, and presence threshold; value filter on a chosen field (equals, contains, range).
- **S4 Actions (v0.1):** per result: add as column, filter on it, open profile, copy path. "Turn into SQL" converts the active filters into a `WHERE` clause in the explorer.
- **S5 Value search (v0.2):** search values across the whole file, optionally limited to one field; streams partial results; saved searches; folder-wide in folder mode.
- Arrays: `items[]` is one path. Ragged records are normal; missing fields show a "present in N%" badge.
- Risk resolved: the week-1 spike indexed a 1 GB JSONL file (3.57M ragged records) in about 1.9 s with 5.8 MB of memory (warm cache; see `spike/RESULTS.md`). Cold-disk speed is still to be measured.
