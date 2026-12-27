# Vein demo video: plan (60 seconds)

**Honest status:** this is a plan only. Nothing here has been recorded, and the app has so far only been checked headless (no one has watched the live window). The owner records the video after the live look in `docs/TODO.md`. Before shooting, run every step below once by hand; where the real result differs from "Expect", fix the storyboard (or the app), not the other way round. Timings are targets, not measurements.

## Sample files
Made by `scripts/make-demo-data.sh OUT_DIR` (needs `sh` and `python3`; reuses `spike/tools/gen_csv.py` and `gen_jsonl.py`, fixed seed, so every run gives the same data):

| File | What | Size |
|---|---|---|
| `orders.csv` | 1,000,000 rows: id, customer, region, amount, qty, ts, paid | about 48 MB |
| `events.jsonl` | ragged, nested JSON Lines (about 3.5M records, 22 field paths such as `user.email`, `items[].sku`) | about 1 GB |
| `semicolon.csv` | 3 rows, `;` delimiter (optional extra shot) | tiny |
| `notes.md` | Markdown (fills out the sidebar) | tiny |

```
scripts/make-demo-data.sh ~/vein-demo        # 1 GB JSONL takes a few minutes
scripts/make-demo-data.sh ~/vein-demo 256    # smaller JSONL for rehearsals
```
Build and start: `export PATH=$HOME/self/tools/blood/dist:$PATH; cd app && blood build vein.main -o /tmp/vein-bin && /tmp/vein-bin ~/vein-demo`.

## Before recording
- Use a fresh settings file so "Recent" is clean: `VEIN_SETTINGS=/tmp/vein-demo-settings.txt /tmp/vein-bin ~/vein-demo`.
- Window 1100 x 700 (the default), light theme, screen recorder at 1080p, system sounds off. Run the shots once first so file caches are warm; say so in the video notes if you do not.
- Keep the cursor still between actions; type slowly enough to read.

## Storyboard

| # | Time | Shot | Do | Expect on screen | Caption |
|---|---|---|---|---|---|
| 1 | 0:00-0:05 | Cold open | Launch Vein on the demo folder. | Sidebar with 4 files, `orders.csv` grid already showing, header row. | "Vein: open a folder, see your data." |
| 2 | 0:05-0:12 | 1M rows, instantly | Scroll the grid hard with the trackpad, then press End, then Home. | Smooth scroll; the info line reads about "1000000 rows, 7 columns, loaded in ~200 ms". | "A million rows. No spinner." |
| 3 | 0:12-0:17 | Resize a column | Drag the grip at the end of the `customer` header wider. | Column widens live; grip turns red while hovered. | "Drag to resize. It remembers." |
| 4 | 0:17-0:30 | SQL | Click the SQL bar, type `SELECT region, SUM(amount) AS total FROM data GROUP BY region ORDER BY total DESC`, press Enter. | Loading % with Cancel for a moment, then a 5-row result and "5 rows, 2 columns, N ms". Click "Back to table". | "Plain SQL over the file. No import step." |
| 5 | 0:30-0:36 | Open the big JSONL | Click `events.jsonl` in the sidebar. | Rows view of the JSONL records appears (flattened columns). | "Now a 1 GB JSON Lines file." |
| 6 | 0:36-0:46 | Field search | Click "Fields". Wait for indexing (progress %), type `email` in the field box, click `user.email`. | "Indexing fields... N%", then about "22 fields, ~3.5M records, indexed in ~2 s" (measured headless; see `spike/RESULTS.md`), list narrows to `user.email` with types and samples. | "Every field in a 1 GB file, found in about two seconds." |
| 7 | 0:46-0:52 | Field to query | With `user.email` selected click "Where contains" after typing `example.com`. | Switches to Rows/results with a generated `SELECT ... WHERE ... LIKE` query and rows (the file loads into SQL first, with progress). | "Click a field, get the query." |
| 8 | 0:52-0:57 | Palette | Press Cmd+K, type `orders`, Enter. (If the box needs a click first, show that click; the live look decides.) | Palette box with `Recent: orders.csv` first, then `Open  orders.csv`; Enter returns to the orders grid. | "Cmd+K to jump anywhere." |
| 9 | 0:57-1:00 | Dark theme + end card | Click "Dark theme". Hold 2 s. | Whole UI switches to dark. End card text: name, "local-only, written in Blood", repo URL. | "Local only. Your data never leaves the machine." |

Cut candidates if over 60 s: shot 3, shot 7. Optional extra if under: `semicolon.csv` (delimiter picked automatically).

## Things to check on the first rehearsal
- Shot 7: the SQL load of the 1 GB JSONL may take long; if it does, trim it (use a smaller JSONL for the video) or keep only the "Show as column" action.
- Shot 6: indexing time on a warm vs cold cache differs (cold-cache run is an open item in `docs/TODO.md`).
- Shot 8: whether the palette needs a click before typing.
- Anything that looks slow, flickers or truncates: write it in `docs/TODO.md` rather than hiding it in the edit.

## Not done here
No screen recording, voice-over, music, thumbnail or upload. The captions above are draft text for the owner to edit.
