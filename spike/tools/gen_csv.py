#!/usr/bin/env python3
"""Generate a CSV of N rows (default 1,000,000): id,customer,region,amount,qty,ts,paid.
Usage: gen_csv.py OUT.csv [ROWS=1000000] [SEED=1]"""
import random, sys
out = sys.argv[1]
rows = int(sys.argv[2]) if len(sys.argv) > 2 else 1_000_000
rnd = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
regions = ["north", "south", "east", "west", "central"]
with open(out, "w", buffering=1 << 20) as f:
    f.write("id,customer,region,amount,qty,ts,paid\n")
    for i in range(1, rows + 1):
        f.write(f"{i},cust{rnd.randint(1, 50000)},{rnd.choice(regions)},{rnd.uniform(1, 999):.2f},"
                f"{rnd.randint(1, 20)},{1700000000 + i * 3},{'true' if rnd.random() < .7 else 'false'}\n")
