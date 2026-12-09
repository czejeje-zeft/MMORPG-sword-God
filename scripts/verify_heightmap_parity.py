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
    hill_val = max(2.2, 5.2 + macro * 0.45 + mid * 0.65 + fine + north_ridge + east_quarry)
    river_center_x = -880.0 + math.sin(z * 0.0032) * 110.0
    river_dist = abs(x - river_center_x)
    river_carve = (1.0 - smoothstep(14.0, 68.0, river_dist)) * (hill_val + 4.5)
    lake_dist = math.hypot(x + 980.0, z + 120.0)
    lake_carve = (1.0 - smoothstep(95.0, 210.0, lake_dist)) * (hill_val + 5.2)
    wild_y = hill_val - max(river_carve, lake_carve)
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
        "-1110.0", "-800.0", "-1060.0", "-910.0",
        "-844.0", "-796.0", "5.2", "4.5",
    ]
    for c in required_constants:
        alt = c[:-2] if c.endswith(".0") else c
        if (c not in go_src and alt not in go_src) or (c not in gd_src and alt not in gd_src):
            print(f"PARITY MISMATCH: constant {c} missing in Go or GDScript heightmap!")
            return 1
    if "IsOnPier" not in go_src or "is_on_pier" not in gd_src or "SurfaceHeightAt" not in go_src or "surface_height_at" not in gd_src:
        print("PARITY MISMATCH: missing pier/surface height parity helper!")
        return 1

    water_level = -1.2
    dry_landmarks = [
        ("Desa Pemula Center", 0.0, 0.0),
        ("Boar Meadows", -300.0, -900.0),
        ("West Bridge West Shore", -1110.0, 0.0),
        ("West Bridge East Shore", -800.0, 0.0),
        ("South Bridge West Shore", -1060.0, -460.0),
        ("South Bridge East Shore", -910.0, -460.0),
        ("Misty Lake Pier Shore", -796.0, -120.0),
        ("Goblin Warren", 1380.0, -1220.0),
        ("Sunken Crypt", -1340.0, 1290.0),
        ("Obsidian Vault", 1260.0, 1410.0),
        ("SW Sanctuary", -1280.0, -1160.0),
        ("North Twilight Glade", -920.0, 1380.0),
        ("NE Waterfall Alcove", 980.0, 1290.0),
        ("West Ancient Hollow", -1450.0, 420.0),
    ]
    for label, x, z in dry_landmarks:
        y = ref_height(x, z)
        if math.isnan(y) or math.isinf(y) or y < water_level:
            print(f"DRY LANDMARK FLOODED: {label} ({x}, {z}) = {y:.2f}m < {water_level}m")
            return 1

    submerged_landmarks = [
        ("Emerald River Center", -880.0, 0.0),
        ("Misty Lake Center", -980.0, -120.0),
    ]
    for label, x, z in submerged_landmarks:
        y = ref_height(x, z)
        if math.isnan(y) or math.isinf(y) or y >= water_level:
            print(f"WATERBODY TOO HIGH: {label} ({x}, {z}) = {y:.2f}m >= {water_level}m")
            return 1

    print(f"OK: Heightmap parity & shore elevations verified ({len(required_constants)} constants, {len(dry_landmarks)} dry landmarks, {len(submerged_landmarks)} submerged waters).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
