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
- Grid (pkg/ui VList): headless frame about 156 us average. GO WITH CHANGES until live smoothness is measured.

## Open items
- **Live grid scroll check is not done.** Run `gridui spike/data/orders.csv 600` and press `b`. Record the printed line in spike/RESULTS.md.
- A `--auto` flag was tried and dropped: `ui.app.run` has no startup hook, and a hand-copied run loop stalls the frame driver. Options: press `b` by hand, grant terminal Accessibility so an agent can send the key, or ask the Blood authors for an init hook.
- Not started: cold-cache field-index run, trying pkg/csv, keyset paging and JOIN measurements.

## Links
- Repo: https://github.com/vishnuchilamakuru/vein
