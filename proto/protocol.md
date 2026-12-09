# Sword God Online (v2) — Shared Client-Server Wire Protocol (`v2.0`)

All gameplay control messages travel as compact framed JSON/MessagePack over **WebSocket (`ws://<host>:7777/ws`)**, while low-latency real-time **Opus VoIP frames (`16–20 kbps`, `20 ms`)** travel over **UDP (`:7778`)** or binary WebSocket frames (`/voice`) relayed strictly through the Go server so client IP addresses are never exposed peer-to-peer.

---

## Envelope Format
```json
{
  "op": "C_MOVE_INPUT",
  "seq": 1042,
  "ts": 1765280000123,
  "data": {}
}
```

## Client → Server Operations (`C_*`)
| Opcode | Payload Summary | Server Validation |
| :--- | :--- | :--- |
| `C_AUTH_HELLO` | `{ username, client_version }` | Authenticates/registers account; resumes living character + syncs bag/skills or emits `S_AUTH_STATUS { status: "NEEDS_CREATION" }`. |
| `C_CREATE_CHARACTER` | `{ username, name, appearance, innate_trait, voice_profile }` | One-time locked creation; spawns character in *Desa Pemula* Central Plaza with starter outfit & weapon. |
| `C_MOVE_INPUT` | `{ dir_x, dir_z, yaw, sprint, jump, stance }` | Validated at `20 Hz` against max speed, encumbrance, stamina & server heightmap/wall gates. |
| `C_COMBAT_ACTION` | `{ action: "SLASH"|"HEAVY"|"PARRY"|"BLOCK"|"BLOCK_END"|"DODGE"|"SKILL", skill_id, dir_yaw, target_hint }` | Authoritative PvE/PvP/Dojo hitbox, weapon-class reach (`18 m` for bows, `3.4 m` spears), `dir_yaw` aim-cone filtering, `180 ms` parry window, Boss parry, mob loot/corpse drops & weapon/shield/unarmed skill XP. |
| `C_DUEL_CHALLENGE` | `{ target_char_id, mode: "WOODEN_YIELD"|"STEEL_YIELD"|"LETHAL" }` | Starts 1v1 combat challenge; activates automatic `COMBAT_HOT_MIC`. |
| `C_INTERACT_NPC` | `{ npc_id, action, payload }` | Inspect/Trade/Craft (`BUY`, `SELL_ITEM`, `SELL_CARCASS`, `MINT_ORE`, `CRAFT`), Restaurant order/seat, Motel lease/sleep, Academy seminar, Knight drill, Bounty/Monument view. |
| `C_GATHER_RESOURCE` | `{ node_hint }` | Harvests `crimson_bloodroot` at Herbal Sanctuaries (`herbalism`), catches fish at Misty Lake Pier/Emerald River (`fishing`), or mines Iron/Silver Ore at Foothill Quarry (`endurance`) with cooldown & skill XP. |
| `C_HARVEST_CORPSE` | `{ corpse_id, mode: "LOOT_ALL"|"FIELD_BUTCHER"|"CARRY_WHOLE"|"DROP_CARCASS" }` | Loots dropped UUIDv7 Weapons, Artifacts, Coin & Materials, field-butchers carcasses, or slings whole corpse on back. |
| `C_EQUIP_ITEM` | `{ item_uuid, equip: true|false }` | Equips/unequips Weapons, 9-Layer Outfits/Armor & Artifacts, updating stats and visible avatar appearance for all nearby players. |
| `C_USE_ITEM` | `{ item_uuid }` | Consumes food/drink/potion/coagulant salve to restore Hunger, Thirst, Energy, Warmth, HP, or stop bleeding. |
| `C_SAFE_REST` | `{ mode: "MOTEL_SLEEP"|"RESTAURANT_BREAK"|"WAKE", room_or_table_id }` | Verifies paid Motel room lock or active Restaurant meal order before safe hibernation. |
| `C_TALK_REQUEST` | `{ target_char_id }` | Checks `≤ 3.5 m`, not blocked, not on 60s decline cooldown → pushes `S_TALK_INCOMING`. |
| `C_TALK_RESPONSE` | `{ session_id, accept: true|false }` | On `true`: assigns Restaurant chair (if seated) & opens live voice channel; on `false`: 60s cooldown. |
| `C_TALK_END` | `{ session_id }` | Gracefully ends open-world voice session. |
| `C_SET_FOCUS_SKILLS` | `{ skill_ids: [s1, s2, s3] }` | Sets up to 3 Core Focus disciplines cleanly. |
| `C_PARTY_ACTION` | `{ action: "INVITE"|"ACCEPT"|"LEAVE", target_char_id }` | Manages 2–6 player party & Party Voice channel. |

## Server → Client Operations (`S_*`)
| Opcode | Payload Summary | Purpose |
| :--- | :--- | :--- |
| `S_AUTH_STATUS` | `{ status: "NEEDS_CREATION"|"DEAD_PREVIOUS"|"OK", account_id, message }` | Guides client smoothly into Character Creator or existing living character. |
| `S_WELCOME` | `{ character, purse_copper, vault_copper, equipment, world_time, weather }` | Initial state sync on login/creation. |
| `S_WORLD_SNAPSHOT` | `{ tick, world_time, weather, self, nearby[] }` | `20 Hz` interest-filtered players (with 9-layer equip), 156 NPCs, 24-species monsters (with HP), and lootable corpses/drops within `120 m`. |
| `S_INVENTORY_SYNC` | `{ purse_copper, vault_copper, carry_kg, max_carry_kg, items[] }` | Authoritative UUIDv7 bag, equipped 9-layer gear, weapons, artifacts & carried carcasses. |
| `S_SKILLS_SYNC` | `{ skills[], focus_ids[], unique_skills[] }` | Full 27-skill mastery state & 3 Focus slots. |
| `S_COMBAT_EVENT` | `{ attacker_id, target_id, type, skill_id, damage, parried, blocked, poise_broken, bleed, lethal }` | Triggers VFX sparks, parry rings, stagger, and floating combat feedback. |
| `S_CORPSE_MENU` | `{ corpse_id, species_name, weight_kg, freshness, butchered, drops[], coins_copper }` | Shows physical mob/player corpse drops (Weapons, Artifacts, Materials, Coins). |
| `S_LOOT_NOTIFY` | `{ message, items[], copper }` | Notifies player when looting Weapons, Artifacts, or selling Carcasses/Ore. |
| `S_LAW_ALERT` | `{ criminal_id, flag: "ORANGE"|"RED", witness_count, bounty_copper, location }` | Notifies witnesses, updates crimson nameplates & Knight horn alerts. |
| `S_TALK_INCOMING` | `{ session_id, from_id, from_name, context: "RESTAURANT_TABLE"|"OPEN_WORLD" }` | Displays non-intrusive `[Y] Accept / [N] Decline` popup. |
| `S_DUEL_INVITE` | `{ from_id, from_name, mode }` | Optional 1v1 challenge banner (`[U]` accept). |
| `S_VOICE_STATE` | `{ active_channels: [{ channel_id, mode: "PARTY"|"SOCIAL"|"COMBAT_HOT_MIC", peers[], seat_id }] }` | Controls client mic/audio routing & glowing **Live Combat Mic** indicator. |
| `S_ECON_MENU` | `{ npc_id, npc_name, shop_type, npc_wallet_copper, items[], recipes[], menu_dishes[], rooms[], bounties[], fallen[] }` | Real live physical stock, artisan crafting recipes & dynamic prices from NPC wallet/inventory, Motel desk, Dojo/Academy & Monuments. |
| `S_SKILL_UPDATE` | `{ skill_id, level, xp, xp_next, focused, mastery_tier, leveled_up }` | Updates classless progression journal & level-up toast. |
| `S_PERMADEATH` | `{ epitaph, cause_of_death, killer_name, days_survived, monument_id }` | Displays solemn epitaph screen & transitions to new One-Time Character Creation. |
| `S_ERROR` | `{ code, message }` | Clear non-fatal notification (e.g., duplicate character name, insufficient funds/stamina, exiled Red Player). |

