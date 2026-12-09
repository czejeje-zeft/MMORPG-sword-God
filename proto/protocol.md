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
| `C_AUTH_HELLO` | `{ account_id, token, client_version }` | Authenticates account; returns active living character or `NEEDS_CREATION`. |
| `C_CREATE_CHARACTER` | `{ name, appearance, innate_trait, voice_profile }` | One-time locked creation; spawns character in *Desa Pemula* Central Plaza. |
| `C_MOVE_INPUT` | `{ move_x, move_z, yaw, sprint, jump, stance }` | Validated at `20 Hz` against max speed, encumbrance, stamina & server heightmap. |
| `C_COMBAT_ACTION` | `{ action: "SLASH"|"HEAVY"|"PARRY"|"BLOCK"|"DODGE"|"SKILL", skill_id, dir_yaw, target_hint }` | Authoritative hitbox, stamina/poise, `180 ms` parry window, wooden vs. lethal check. |
| `C_DUEL_CHALLENGE` | `{ target_char_id, mode: "WOODEN_YIELD"|"STEEL_YIELD"|"LETHAL" }` | Starts 1v1 combat challenge; activates automatic `COMBAT_HOT_MIC`. |
| `C_INTERACT_NPC` | `{ npc_id, action, payload }` | Trade (buy/sell/butcher corpse), Restaurant order/seat, Motel lease, Academy seminar, Knight drill. |
| `C_HARVEST_CORPSE` | `{ corpse_id, mode: "CARRY_WHOLE"|"FIELD_BUTCHER"|"LOOT_ALL" }` | Checks weight limit, *Butchery* skill grade, corpse decay timer & ACID ownership transfer. |
| `C_SAFE_REST` | `{ mode: "MOTEL_SLEEP"|"RESTAURANT_BREAK", room_or_table_id }` | Verifies paid Motel room lock or active Restaurant meal order before safe hibernation. |
| `C_TALK_REQUEST` | `{ target_char_id }` | Checks `≤ 3.5 m`, not blocked, not on 60s decline cooldown → pushes `S_TALK_INCOMING`. |
| `C_TALK_RESPONSE` | `{ session_id, accept: true|false }` | On `true`: assigns Restaurant chair (if seated) & opens live voice channel; on `false`: 60s cooldown. |
| `C_TALK_END` | `{ session_id }` | Gracefully ends open-world voice session. |
| `C_SET_FOCUS_SKILLS` | `{ skill_ids: [s1, s2, s3] }` | Sets up to 3 Core Focus disciplines (respects retraining cooldown). |
| `C_PARTY_ACTION` | `{ action: "INVITE"|"ACCEPT"|"LEAVE", target_char_id }` | Manages 2–6 player party & Party Voice channel. |

## Server → Client Operations (`S_*`)
| Opcode | Payload Summary | Purpose |
| :--- | :--- | :--- |
| `S_WELCOME` | `{ character, world_time, weather, rooms_summary, fallen_count }` | Initial state sync on login. |
| `S_WORLD_SNAPSHOT` | `{ tick, world_time, weather, self, players[], npcs[], monsters[], corpses[] }` | `20 Hz` interest-filtered entities within `120 m` of player. |
| `S_COMBAT_EVENT` | `{ attacker_id, target_id, type, damage, parried, poise_broken, bleed, lethal }` | Triggers VFX sparks, parry rings, stagger, and damage feedback. |
| `S_LAW_ALERT` | `{ criminal_id, flag: "ORANGE"|"RED", witness_count, bounty_copper, location }` | Notifies witnesses, updates crimson nameplates & Knight horn alerts. |
| `S_TALK_INCOMING` | `{ session_id, from_id, from_name, context: "RESTAURANT_TABLE"|"OPEN_WORLD" }` | Displays non-intrusive `[Y] Accept / [N] Decline` popup. |
| `S_VOICE_STATE` | `{ active_channels: [{ channel_id, mode: "PARTY"|"SOCIAL"|"COMBAT_HOT_MIC", peers[], seat_id }] }` | Controls client mic/audio routing & glowing **Live Combat Mic** indicator. |
| `S_ECON_MENU` | `{ npc_id, shop_type, npc_wallet_copper, items[], menu_dishes[], rooms[] }` | Real live physical stock & dynamic prices from NPC wallet/inventory. |
| `S_SKILL_UPDATE` | `{ skill_id, level, xp, xp_next, focused, unique_unlocked }` | Updates classless progression journal. |
| `S_PERMADEATH` | `{ epitaph, cause_of_death, killer_name, days_survived, monument_id }` | Displays solemn epitaph screen & transitions to new One-Time Character Creation. |
