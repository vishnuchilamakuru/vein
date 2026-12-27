#!/bin/sh
# Generate the demo files: orders.csv (1M rows) and events.jsonl (about 1 GB).
# Usage: scripts/make-demo-data.sh OUT_DIR [JSONL_MB=1024]
# Needs only sh and python3. Reuses spike/tools/gen_csv.py and gen_jsonl.py (deterministic, seed 1).
set -eu
out="${1:?usage: make-demo-data.sh OUT_DIR [JSONL_MB]}"
mb="${2:-1024}"
here="$(cd "$(dirname "$0")" && pwd)"
tools="$here/../spike/tools"
mkdir -p "$out"
[ -f "$out/orders.csv" ] || python3 "$tools/gen_csv.py" "$out/orders.csv" 1000000
[ -f "$out/events.jsonl" ] || python3 "$tools/gen_jsonl.py" "$out/events.jsonl" "$mb"
# small extras for the folder view
[ -f "$out/notes.md" ] || printf '# Demo notes\n\nVein opens CSV, TSV, JSON, JSONL and Markdown.\n' > "$out/notes.md"
[ -f "$out/semicolon.csv" ] || printf 'id;name;city\n1;Asha;Pune\n2;Ravi;Delhi\n3;Mia;Oslo\n' > "$out/semicolon.csv"
ls -l "$out"
