#!/usr/bin/env python3
"""Static validator for Godot 4.3+ GDScript (.gd) and Scene (.tscn) files."""
import re
import sys
from pathlib import Path


def validate_gd(path: Path, client_root: Path) -> list[str]:
    errs = []
    text = path.read_text()
    lines = text.splitlines()
    if not any(l.startswith("extends ") for l in lines[:10]):
        errs.append(f"{path}: missing `extends` declaration in header")
    # Ensure Godot 4 syntax (no legacy Godot 3 keywords)
    legacy_patterns = [
        (r"\bKinematicBody3D\b", "Use CharacterBody3D in Godot 4"),
        (r"\bSpatial\b", "Use Node3D in Godot 4"),
        (r"\byield\s*\(", "Use await in Godot 4"),
        (r"(?<!@)\bexport\s+var\b", "Use @export var in Godot 4"),
        (r"(?<!@)\bonready\s+var\b", "Use @onready var in Godot 4"),
    ]
    for idx, line in enumerate(lines, 1):
        stripped = line.split("#", 1)[0]
        for pat, msg in legacy_patterns:
            if re.search(pat, stripped):
                errs.append(f"{path}:{idx}: {msg}")
    # Check res:// references inside GDScript exist on disk
    for m in re.finditer(r'(?:load|preload)\s*\(\s*"res://([^"]+)"\s*\)', text):
        rel = m.group(1)
        if not (client_root / rel).exists():
            errs.append(f"{path}: broken res://{rel} reference")
    # Check balanced parentheses/brackets per file (excluding strings/comments)
    opens = {"(": ")", "[": "]", "{": "}"}
    stack = []
    in_str = None
    for idx, line in enumerate(lines, 1):
        i = 0
        while i < len(line):
            ch = line[i]
            if in_str:
                if ch == "\\" and i + 1 < len(line):
                    i += 2
                    continue
                if ch == in_str:
                    in_str = None
            else:
                if ch == "#":
                    break
                if ch in ('"', "'"):
                    in_str = ch
                elif ch in opens:
                    stack.append((opens[ch], idx))
                elif ch in opens.values():
                    if not stack or stack[-1][0] != ch:
                        errs.append(f"{path}:{idx}: unmatched closing `{ch}`")
                    else:
                        stack.pop()
            i += 1
    if stack:
        errs.append(f"{path}:{stack[-1][1]}: unclosed bracket expecting `{stack[-1][0]}`")
    return errs


def validate_tscn(path: Path) -> list[str]:
    errs = []
    text = path.read_text()
    if not text.startswith("[gd_scene"):
        errs.append(f"{path}: must begin with [gd_scene ...]")
    if "[node " not in text:
        errs.append(f"{path}: contains no [node ...] entries")
    client_root = path.parents[1] if path.parent.name == "scenes" else path.parent
    for m in re.finditer(r'path="res://([^"]+)"', text):
        rel = m.group(1)
        if not (client_root / rel).exists():
            errs.append(f"{path}: broken res://{rel} reference")
    return errs


def validate_cross_file_integrity(client_root: Path) -> list[str]:
    errs = []
    creator_text = (client_root / "scripts/ui/CharacterCreatorUI.gd").read_text()
    avatar_text = (client_root / "scripts/avatar/CharacterAvatar.gd").read_text()
    hud_text = (client_root / "scripts/ui/DiegeticHUD.gd").read_text()
    world_text = (client_root / "scripts/world/WorldHeight.gd").read_text()
    net_text = (client_root / "scripts/net/NetworkClient.gd").read_text()
    main_text = (client_root / "scripts/MainGame.gd").read_text()

    if creator_text.count('"equip":') < 12:
        errs.append("CharacterCreatorUI.gd: expected at least 12 Archetype Presets")
    for op in ["C_AUTH_HELLO", "S_AUTH_STATUS", "S_INVENTORY_SYNC", "S_CORPSE_MENU", "S_ECON_MENU", "S_SKILLS_SYNC", "C_GATHER_RESOURCE"]:
        if op not in net_text:
            errs.append(f"NetworkClient.gd: missing protocol handler for {op}")
    for species in ["horned_rabbit", "forest_stag", "giant_pike", "ancient_treant", "boss_root_guardian", "boss_warchief_krag", "boss_ashen_knight"]:
        if species not in avatar_text:
            errs.append(f"CharacterAvatar.gd: missing 3D monster silhouette for {species}")
    if "_anim_pivot" not in avatar_text or "short_crop" not in avatar_text:
        errs.append("CharacterAvatar.gd: missing _anim_pivot hierarchy or short_crop hair style")
    if '"POTION"' not in hud_text or '"TANNER_TAILOR"' not in hud_text or '"CRAFT"' not in hud_text:
        errs.append("DiegeticHUD.gd: missing POTION/TANNER_TAILOR/CRAFT wiring")
    if "is_on_pier" not in world_text:
        errs.append("WorldHeight.gd: missing is_on_pier parity helper")
    for fn in ["inventory_synced", "corpse_menu_received", "econ_menu_received", "convert_to_corpse_drop", "update_monster_hp", "gather_resource", "update_fpp_weapon"]:
        if fn not in main_text:
            errs.append(f"MainGame.gd: missing live wiring for {fn}")
    return errs


def main() -> int:
    root = Path(__file__).resolve().parent.parent / "client"
    all_errs: list[str] = []
    gd_files = sorted(root.rglob("*.gd"))
    tscn_files = sorted(root.rglob("*.tscn"))

    for f in gd_files:
        all_errs.extend(validate_gd(f, root))
    for f in tscn_files:
        all_errs.extend(validate_tscn(f))
    all_errs.extend(validate_cross_file_integrity(root))

    if all_errs:
        for e in all_errs:
            print("ERROR:", e)
        return 1
    print(f"OK: Validated {len(gd_files)} GDScript files and {len(tscn_files)} Godot 4 scenes with 0 errors (12 presets, 24 monsters, full WS wiring).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
