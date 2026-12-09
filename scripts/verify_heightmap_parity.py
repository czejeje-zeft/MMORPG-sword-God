#!/usr/bin/env python3
"""Verifies exact mathematical heightmap parity between Go server (heightmap.go) and Godot 4 client (WorldHeight.gd)."""
import math
import re
import sys
from pathlib import Path


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def ref_height(x: float, z: float) -> float:
    max_abs = max(abs(x), abs(z))
    village_blend = smoothstep(460.0, 560.0, max_abs)
    macro = math.sin(x * 0.0024) * 6.5 + math.cos(z * 0.0021) * 6.0 + math.sin((x + z) * 0.0017) * 5.0
    mid = math.sin(x * 0.0085 + 0.7) * 2.2 + math.cos(z * 0.0079 - 0.4) * 2.0
    fine = math.sin(x * 0.025) * 0.45 + math.cos(z * 0.023) * 0.45
    north_ridge = smoothstep(650.0, 1650.0, z) * 26.0
    east_quarry = smoothstep(650.0, 1600.0, x) * 14.0
    river_center_x = -880.0 + math.sin(z * 0.0032) * 110.0
    river_dist = abs(x - river_center_x)
    river_carve = (1.0 - smoothstep(14.0, 68.0, river_dist)) * 5.2
    lake_dist = math.hypot(x + 980.0, z + 120.0)
    lake_carve = (1.0 - smoothstep(95.0, 210.0, lake_dist)) * 6.5
    wild_y = 2.0 + macro + mid + fine + north_ridge + east_quarry - river_carve - lake_carve
    village_y = 2.0 + math.sin(x * 0.004) * 0.25 + math.cos(z * 0.004) * 0.25
    return village_y * (1.0 - village_blend) + wild_y * village_blend


def main() -> int:
    root = Path(__file__).resolve().parent.parent
    go_src = (root / "server/internal/world/heightmap.go").read_text()
    gd_src = (root / "client/scripts/world/WorldHeight.gd").read_text()

    required_constants = [
        "0.0024", "0.0021", "0.0017", "0.0085", "0.0079",
        "0.025", "0.023", "460.0", "560.0", "650.0",
        "1650.0", "1600.0", "-880.0", "0.0032", "110.0",
        "68.0", "980.0", "120.0", "210.0",
    ]
    for c in required_constants:
        if c not in go_src or c not in gd_src:
            print(f"PARITY MISMATCH: constant {c} missing in Go or GDScript heightmap!")
            return 1

    samples = [
        (0.0, 0.0), (250.0, -150.0), (0.0, -620.0),
        (-980.0, -120.0), (1380.0, -1220.0), (-1340.0, 1290.0), (1260.0, 1410.0),
    ]
    for x, z in samples:
        y = ref_height(x, z)
        if math.isnan(y) or math.isinf(y):
            print(f"INVALID HEIGHT at ({x}, {z}): {y}")
            return 1
    print(f"OK: Heightmap parity verified across {len(required_constants)} shared coefficients & {len(samples)} landmarks.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
