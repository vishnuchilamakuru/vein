# Vein: to-do and handover (2026-12-27)

**FROZEN (2026-12-27): no new features, no demo video for now.** Decision after a review: the project drifted into many small features, and a Numbers-style editor is the wrong target (the Blood UI toolkit has no clipboard, only a single-line text field and no charts). Vein stays as a fast local viewer and SQL tool. Resume only if the user says so; the first step then is the hand check below, then the video.

State: `main` = `origin/main` at 8ee6d46. v0.1 app is in `app/`: folder or file open, virtual grid, SQL bar, JSON field search with actions and profile, real `.json` files (unwrap, pick array by hand), CSV robustness and overrides, background slicing with progress and Cancel, dark and system theme, Cmd+K palette, column resize and fit, paging keys, settings file and page, cancel query, paper-terminal UI (`kit.blood`), column menu, filter chips, clickable distinct values. 39 tests pass (`cd app && blood test`).
Blood 0.0.24 is at `~/self/tools/blood/dist/blood`; PATH line: `export PATH="$HOME/self/tools/blood/dist:$PATH"`. Build: `cd app && blood build vein.main -o /tmp/vein-bin`. Test data is in `spike/data/` (gitignored; regenerate with `spike/tools/gen_jsonl.py` and `gen_csv.py`). Details: `spike/RESULTS.md`, `docs/DECISIONS.md` (one entry per feature). Unmerged work, both pushed and not merged: `feat/parallel-index` (093745c, thread-pool JSONL field index, 15.5 s to 3.7 s on 1 GiB, 41 tests) and `feat/sqlite-sync-off` (1162f79, `PRAGMA synchronous=OFF` in the SQL load, about 20% faster). Parallel SQL-load parsing was measured and rejected (see DECISIONS).

## Do by hand (needs the user)
- [ ] The live look (also the column menu, filter chips and clickable distinct values by hand; layout bugs are only seen in the real window): run `/tmp/vein-bin spike/data` and check progress text and Cancel on `orders.csv` (SQL) and `events.jsonl` (Fields), dark theme (especially the text inputs), the Cmd+K palette (does the box need a click before typing?), a semicolon CSV, layout, focus and Enter. Everything since the skeleton was only checked headless.
- [ ] Judge trackpad scrolling smoothness by eye.
- [ ] Cold-cache run of the field indexer: `sudo purge`, then time the index of `spike/data/events.jsonl` (needs the user's sudo password).
- [ ] Add the PATH line above to the shell profile.
- [ ] GitHub privacy: turn on "Keep my email addresses private" and "Block command line pushes that expose my email".

## Next features (parked while frozen)
- [ ] Filter operators (>, <, not empty), multi-value "is one of", sort and filter on SQL result headers, Export, Save query, Zen mode, thousands separators.
- [ ] Not planned: a Numbers-style editable spreadsheet (see DECISIONS).
- [x] Column resize, keyboard paging, double-click a grip to fit a column. [x] Fit all columns (palette). [x] Follow the system theme (macOS, GNOME). [x] Saved widths for SQL results.
- [x] Remember the theme and column widths (settings file). [x] Settings page.
- [x] Cancel a long running query (child process). [x] Delete the scratch cache file (`/tmp/vein-cache.db`) on exit. [x] Remove stale per-window caches at startup (`/tmp/vein-cache-<pid>.db`).
- [x] Palette extras: field-search items, recent files, ranking (headless only; look at it live).
- [x] Field search: range filters, up to 4 `[]` levels. [x] Field profile. [ ] Copy path (no clipboard call in the UI package so far).
- [ ] JSON: pick the wrapped array by hand, keep sibling members as columns.
- [x] CSV: manual delimiter and encoding override, UTF-16. [ ] Windows-1252 specifics, comment lines, saving the choice.
- [x] Reading a big file (`load_table`) is sliced now. [x] `.json` conversion, Latin-1 and UTF-16 conversion and the `.json` field index are sliced. [ ] Still one step: the first read chunk.
- [x] Demo video prep: storyboard and data script (`docs/DEMO.md`, `scripts/make-demo-data.sh`). [ ] Record it after the live look.

## Spike measurements still open
- [ ] Keyset paging (SQL window) on a 1M-row result via bsqlite.
- [ ] JOIN across two 1M-row tables in bsqlite (RIGHT/FULL joins are unsupported).
- bsqlite gaps to design around: no `WITH RECURSIVE`, RIGHT/FULL/NATURAL joins, REGEXP, `json_group_array`/`json_group_object`, `jsonb_*`, ATTACH, EXPLAIN, ANALYZE.

## Older open items
- [ ] Verify README/footer links are final (nothing still a placeholder).
- [ ] Republish the mockup artifact (https://claude.ai/artifact/AAhd9iobkWkMNW4EYVmUZT) if the mockup changes.
