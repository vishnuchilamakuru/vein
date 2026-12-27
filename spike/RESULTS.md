# Week-1 spike results

Date: 2026-12-27. Machine: Apple Silicon Mac (arm64), macOS 26.7. Blood 0.0.24 (prebuilt release,
SHA-256 checked, unpacked under `~/self/tools/blood/dist`, nothing added to shell profiles).
All numbers are release builds, warm page cache, single run unless stated. Data is synthetic and
reproducible: `spike/tools/gen_jsonl.py` (1 GiB, 3,566,982 ragged records) and `gen_csv.py`
(1,000,000 rows x 7 columns). Data files are git-ignored (`spike/data/`).

## Verdicts

| Step | Verdict |
|---|---|
| 3. Streaming field index (1 GB JSONL) | **GO** |
| 4. CSV into in-memory SQLite via pkg/bsqlite, GROUP BY | **GO** (watch SQL dialect gaps) |
| 5. Virtualized grid in pkg/ui, 1M rows | **GO WITH CHANGES** (CPU side proven; live run shows no stalls; true vsync-paced smoothness still to be judged by eye) |

## Install (step 1)

Prebuilt `blood-0.0.24-macos-arm64.tar.gz` exists and works; `blood --version` prints 0.0.24 and
`blood new hello && blood run` builds and prints in about 4 s (first build, cold cache). Needs Xcode
Command Line Tools (present). `blood pkg lock` fetches library packages (bsqlite, ui) over the network
at build time only; the apps themselves make no network calls.

## Step 3: streaming field index (`spike/field-index`)

One pass, 4 MiB chunks read with `Fs.read_at`, hand-written byte-level JSON path scanner, path table
in a `Map`, per-field presence count (per record, so `items[].sku` counts once per record), type set
and 3 samples.

| Metric | Result |
|---|---|
| File | 1,073,741,923 bytes, 3,566,982 records |
| Wall time | 1.85 to 1.90 s (3 runs) |
| Throughput | about 1.9 M records/s, about 545 MB/s |
| Peak memory | 5.8 MB max RSS (5.2 MB peak footprint) |
| Paths found | 23 (nested objects, `items[]` arrays, mixed `score` int/str, sparse fields) |

Correctness: counts for `items`, `score` and `user.email` on the first 2,000 records match a Python
`json` reference exactly. Types and samples look right (`score` = int + str; `items[].discount` float,
presence 40%).

Not covered: cold-cache disk read (needs `purge`, which needs sudo; first-touch speed will be limited
by the disk), escape sequences inside keys are kept raw, no UTF-8 validation of the stream, no
validation of malformed JSON (a bad line may produce garbage paths rather than an error), single
thread (parallel chunks are an easy win later). The scanner is about 150 lines.

The PRD risk "streaming JSON parse speed in Blood is unverified" is resolved: it is fast.

## Step 4: CSV into SQLite (`spike/csv-sqlite`)

`bsqlite.Database.open_memory_rw()` (pure-Blood SQLite-compatible engine, not the C library), table
`data(id,customer,region,amount,qty,ts,paid)`, one transaction, rows inserted as 500-row multi-row
`INSERT` statements built from the raw bytes.

| Metric | Result |
|---|---|
| Read file (46 MB) | 14 ms |
| Parse + insert 1,000,000 rows | 630 to 655 ms (3 runs) |
| `SELECT COUNT(*)` | 4.4 ms |
| `GROUP BY region` (5 groups, COUNT/SUM/AVG) | 74 ms |
| `GROUP BY customer ORDER BY sum DESC LIMIT 5` (about 50k groups) | 91 to 94 ms |
| Filtered GROUP BY (`paid = 1 AND amount > 500`) | 64 ms |
| `ORDER BY amount DESC LIMIT 5` | 39 ms |
| Peak memory (whole process, file + DB) | 240 MB max RSS |

Correctness: region and customer aggregates equal the system `sqlite3` 3.45.3 output exactly.
Reference on the same data in the system `sqlite3` (typed table, in-memory): `GROUP BY region` 400 ms,
`GROUP BY customer ... LIMIT 5` 488 ms. So bsqlite was faster on these queries; do not over-read this
(two queries, one dataset, different engine internals).

Findings:
- 240 MB for 1M rows x 7 narrow columns is under the PRD target (300 MB) but not by a lot. Wider tables
  will exceed it; plan for a size warning or sampling mode.
- The CSV split here is naive (no quoted fields, no type detection). `pkg/csv` exists in the Blood
  repo and was not evaluated; the real loader needs quote handling, delimiter and header detection (F1, F4).
- `bsqlite` does not support: `WITH RECURSIVE`, `RIGHT`/`FULL`/`NATURAL` joins, `REGEXP`, `ANALYZE`,
  `EXPLAIN`, `ATTACH`, `json_group_array`/`json_group_object`, `jsonb_*`, custom collations (per its README).
  It does support joins, window functions (11), JSON1 scalar functions and `json_each`/`json_tree`,
  which suits F14. Users who paste SQL written for other engines will hit these; document the dialect.
- Windowed reads for the grid: `LIMIT/OFFSET` is O(offset). Use keyset paging (`WHERE id > ? LIMIT n`)
  or materialize results into a table keyed by rowid. Not measured here.
- `Database` is a linear type: it must be closed on every path (`defer bsqlite.Database.close(move db)`).

## Step 5: grid (`spike/grid-ui`)

The CSV stays as raw bytes plus a `Vec<u64>` of row offsets; only visible rows become text. The list
is a `ui.VList` (Fenwick-tree row heights) shown through `v.list`, 7 columns per row, wheel and
page/home/end input.

| Metric | Result |
|---|---|
| Index 1,000,000 row offsets | 7 to 16 ms |
| Build `VList` for 1M rows | 9 to 13 ms |
| Live window opened (macOS) | yes, process stays up, no open failure (exit code 2 would signal one) |
| Live process RSS, idle | 197 MB (includes 46 MB file bytes, offsets, GPU and window stack) |
| Headless frame build (layout + scene, no GPU, fake font), 600 scrolled frames | avg 156 us, p50 148 us, p95 about 190 us, p99 about 199 us, max 252 us, 0 frames over 20 ms |
| Rows realized per frame | 47 of 1,000,000 |

Sanity checks in the test: 47 rows realized, the list reached row 29,990 after 600 scroll steps.

What this does and does not show: the headless run proves that building a frame for a 1M-row virtual
list is about 0.16 ms of CPU, far below the 16.7 ms budget, and that cost does not depend on row count.
It uses `ui.OutlineText` (a fake font) and no GPU, so real text shaping and GPU presentation are not
included.

Live window run (2026-12-27, run by hand on the dev Mac, `gridui orders.csv 600`, press `b`; two runs):

| Run | frames | avg | p50 | p95 | p99 | max | over 20 ms |
|---|---|---|---|---|---|---|---|
| 1 | 599 | 58 us | 54 us | 79 us | 86 us | 317 us | 0 |
| 2 | 599 | 53 us | 52 us | 72 us | 80 us | 100 us | 0 |

How to read this: the number is the gap between consecutive scroll messages handled by the app, which is
the CPU work per step in the live loop (scroll plus the next frame's build). It is not vsync-paced
present time, so it does not prove 60 fps on screen. What it does show: in a real window, with the real
font and 1M rows, there were no stalls (nothing near 16.7 ms, max 0.3 ms), and the cost matches the
headless estimate. Whether the scroll looks smooth on a trackpad is still a by-eye check; a vsync-paced
measure needs a present-time counter, which `pkg/ui` does not expose yet.

Findings:
- `pkg/ui` has no built-in frame-time counter; the spike measures intervals itself.
- Variable-width columns, resizing, selection and a header that scrolls horizontally are not covered;
  on Linux the UI README says there is no horizontal scrolling. That matters for wide tables.
- Per-cell nodes (3 per cell) are fine at 47 rows x 7 columns; a wide table with 50+ columns would need
  column virtualization.
- `v.editor` (multiline editor) exists in `pkg/ui`; not evaluated here, so PRD risk 1 stays open.

## Other Blood findings

- Compiler errors are specific and fixable; most time went to ownership rules (linear `fd` and `db`
  must be closed via `defer`; no view held across a mutation) and `needs`/`fails` clauses.
- `dbg` is stripped in release builds; use `Stdio.write_out` inside `provide { std.sys.Host }`.
- `Env.arg(0)` is the first user argument (not the program name).
- `blood test` runs from the package folder; relative data paths differ from `blood run`.
- No sudo, no system packages were installed.

## pkg/csv evaluation (2026-12-27, `spike/csv-eval`)

Verdict: **GO, use `pkg/csv` as the loader** (replaces the unquoted splitter in `spike/csv-sqlite`).
Delimiter detection is **not** in the package (no sniffer); a 25-line prototype on top of `Cursor.next_row` works.

| Check | Result |
|---|---|
| Quoted comma, doubled quote (`"say ""hi"""`) | correct fields; doubled quotes stay raw in the span (`Quoting.Escaped`), so call `unescape_into` when a value is shown or stored |
| Newline inside quotes, CRLF, final row without newline | correct |
| UTF-8 BOM | skipped with `csv.bom_len(data)` as the cursor start (not automatic) |
| Ragged rows, empty fields, blank line | fields kept as is; blank line = 0 fields; no padding, the loader must pad |
| Unclosed quote | `Error.UnclosedQuote { line, offset }` (exact position) |
| Bare quote in plain field | permissive (default) keeps it literally; `strict_quotes: true` gives `BareQuote { line, offset }` |
| TSV / `;` / `|` | via `Options.delimiter` (`Options.tsv()` helper) |
| Delimiter sniffing (prototype: try `, TAB ; |` on the first 200 rows, pick the one with the most rows of the same field count > 1) | right on comma, tab, semicolon, pipe and on `;` data containing quoted commas; a one-column file falls back to comma (fine). 15 us on the 46 MB file |
| Speed, 1M rows, 48 MB, release | `count_rows` 2 ms; full `next_row` walk (7M fields) 20 ms; file read 14 ms |

Notes: the parse cost is now negligible next to the SQLite insert (about 630 ms), so step 4's load time is
all in bsqlite. Default limits (16 MiB per field, 65,536 fields per row) are fine for the app; surface
`FieldTooLarge` / `TooManyFields` as a friendly error. Not covered: other encodings (UTF-16, Latin-1),
comment lines, header detection, type inference.

## Suggested next steps

1. Done: live window benchmark recorded above. Remaining: judge trackpad scrolling by eye.
2. Cold-cache run of step 3 (`sudo purge` first) to get a disk-bound number for the demo.
3. Done: `pkg/csv` evaluated, use it as the loader (see above). Remaining: wire it into the app, add type inference.
4. Measure SQL window paging (keyset) on a 1M-row result and a JOIN across two 1M-row tables.
