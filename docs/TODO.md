# Vein: to-do and handover (2026-12-27)

State: v0.1 skeleton is on main (7a8ac40, pushed). Branch `spike/csv-eval` (5c242c7) is LOCAL ONLY, not pushed, no PR: it adds `spike/csv-eval`, a RESULTS.md section and a DECISIONS.md line. Push and open a PR when wanted.
Blood 0.0.24 is at `~/self/tools/blood/dist/blood`; PATH line: `export PATH="$HOME/self/tools/blood/dist:$PATH"`. Test data is in `spike/data/` (gitignored; regenerate with `spike/tools/gen_jsonl.py` and `gen_csv.py`). Details: `spike/RESULTS.md`, `docs/DECISIONS.md`.

## Do by hand (needs the user)
- [ ] Cold-cache run of the field indexer: `sudo purge`, then `/usr/bin/time -l <fieldindex binary> spike/data/events.jsonl` (build from `spike/field-index`). Send the wall time; record it in `spike/RESULTS.md` step 3. (sudo password was declined in the agent, so it must be run by the user.)
- [ ] Judge trackpad scrolling smoothness by eye in the live `gridui` window (`pkg/ui` has no present-time counter).
- [ ] Add the PATH line above to the shell profile.
- [ ] Decide: push `spike/csv-eval` and open a PR, or merge locally.

## Spike measurements still open
- [ ] Keyset paging (SQL window) on a 1M-row result via bsqlite.
- [ ] JOIN across two 1M-row tables in bsqlite (RIGHT/FULL joins are unsupported).

## Wire into the app (from the spike results)
- [ ] Use `pkg/csv` as the CSV/TSV loader (replace the unquoted splitter in `spike/csv-sqlite`): skip BOM with `csv.bom_len`, call `unescape_into` for doubled quotes, pad ragged rows, surface `UnclosedQuote`/`FieldTooLarge`/`TooManyFields` as friendly errors.
- [ ] Delimiter sniffing: pkg/csv has none; promote the prototype in `spike/csv-eval/main.blood` (`, TAB ; |`, first 200 rows).
- [ ] CSV type inference (INTEGER/REAL/TEXT) for the SQLite table; header detection.
- [ ] JSONL field index: malformed-line handling, wire into the app's field browser.
- [ ] bsqlite dialect gaps to design around: no `WITH RECURSIVE`, RIGHT/FULL/NATURAL joins, REGEXP, `json_group_array`/`json_group_object`, `jsonb_*`, ATTACH, EXPLAIN, ANALYZE.
- [ ] Grid: variable-width columns, resize, selection, horizontal scroll (not available on Linux in pkg/ui).
- [ ] Other encodings (UTF-16, Latin-1) and comment lines in CSV.

## Older open items
- [ ] Verify README/footer links are final (main has MIT license + real repo link + coffee/contact links; check nothing still a placeholder).
- [ ] Republish the mockup artifact (https://claude.ai/artifact/AAhd9iobkWkMNW4EYVmUZT) from a staging copy if the mockup changes.
