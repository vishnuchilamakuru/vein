#!/usr/bin/env python3
"""Generate a ragged, nested JSONL file of roughly the requested size.

Usage: gen_jsonl.py OUT.jsonl [TARGET_MB=1024] [SEED=1]
Deterministic for a given seed. Records vary: optional fields, nested objects,
arrays of objects, mixed types (a field that is sometimes int, sometimes str).
"""
import json, random, sys

out = sys.argv[1]
target = int(sys.argv[2] if len(sys.argv) > 2 else 1024) * 1024 * 1024
rnd = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
words = "alpha beta gamma delta kappa sigma omega orbit vector matrix tensor lattice".split()
cities = ["Pune", "Hyderabad", "Delhi", "Mumbai", "Chennai", "Berlin", "Austin", "Oslo"]
n = 0
size = 0
with open(out, "w", buffering=1 << 20) as f:
    while size < target:
        n += 1
        r = {"id": n, "ts": 1700000000 + n * 7, "kind": rnd.choice(["click", "view", "buy", "refund"])}
        u = {"name": f"user{rnd.randint(1, 500000)}", "age": rnd.randint(18, 90)}
        if rnd.random() < 0.8: u["email"] = f"{u['name']}@example.com"
        if rnd.random() < 0.3: u["address"] = {"city": rnd.choice(cities), "zip": str(rnd.randint(10000, 99999))}
        if rnd.random() < 0.1: u["tags"] = [rnd.choice(words) for _ in range(rnd.randint(0, 4))]
        r["user"] = u
        if rnd.random() < 0.7:
            r["items"] = [{"sku": f"SKU-{rnd.randint(1, 99999)}", "qty": rnd.randint(1, 9),
                           "price": round(rnd.uniform(1, 500), 2),
                           **({"discount": rnd.random()} if rnd.random() < 0.2 else {})}
                          for _ in range(rnd.randint(1, 8))]
        if rnd.random() < 0.5: r["score"] = rnd.randint(0, 100) if rnd.random() < 0.9 else str(rnd.randint(0, 100))
        if rnd.random() < 0.05: r["note"] = " ".join(rnd.choice(words) for _ in range(rnd.randint(5, 40)))
        if rnd.random() < 0.02: r["flag"] = None
        if rnd.random() < 0.3: r["ok"] = rnd.random() < 0.5
        line = json.dumps(r, separators=(",", ":"), ensure_ascii=False) + "\n"
        f.write(line)
        size += len(line.encode())
print(f"{n} records, {size} bytes", file=sys.stderr)
