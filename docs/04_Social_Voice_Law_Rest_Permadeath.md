# Sword God Online (v2) — Master Bible, Volume 4
## Real-Time Voice & Social Consent, Village Law, Safe Rest & True Permadeath

> **Scope of Volume 4**: The complete engineering and gameplay specification for player-to-player real-time voice communication (including consent-based open-world talking and automatic PvP/1v1 duel voice), the Village Witness & Knight Justice system, hardcore no-logout safe-rest rules, and atomic permadeath execution.

---

## 1. Real-Time Voice & Social Consent Architecture

Voice chat in open-world MMORPGs usually fails in one of two ways: either nobody talks (dead world), or everyone screams music in the town square (immersion ruined). **Sword God Online (v2)** solves this with a **3-Channel Contextual Voice Protocol** that feels straight out of an anime world.

### 1.1 The Three Voice Channels

| Channel | Activation Trigger | Consent Popup Needed? | Spatial / Range Behavior |
| :--- | :--- | :---: | :--- |
| **1. Party Voice** | Players join a formal Party (`2–6` players) | Accepted on Party Invite | Clear voice among party members (spatial 3D within `40 m`; muffled/radio-crystal tone at longer wilderness range, or configurable). |
| **2. Open-World Social Talk** | Any player approaches another player anywhere in the world (`≤ 3.5 m`) and initiates interaction | **YES — Automatic Non-Intrusive Popup** | Opens real-time 3D proximity voice (`0–12 m`) + contextual animation (e.g., sitting together at a Restaurant table!). Auto-closes cleanly if either walks away (`> 15 m`) or clicks *End Talk*. |
| **3. Combat / PvP / 1v1 Duel Voice** | PvP damage occurs, lethal weapon clash triggers, Red Player ambush starts, or a **1v1 Combat Challenge** begins | **NO — Automatically ON** | Immediately bridges live proximity voice (`0–25 m`) between active combatants so threats, negotiations, mercy pleas, and 1v1 duel banter happen raw in real time! |

### 1.2 Open-World "Request to Talk" Flow (Restaurant & Everywhere Else)

```mermaid
sequenceDiagram
    participant A as Player A (Seated Eating at Restaurant)
    participant S as Go Authoritative Server
    participant B as Player B (Approaching Stranger)

    B->>S: Walk within 3.5m of Player A + Interact ("Approach to Talk")
    S->>S: Verify not blocked, not on 60s decline cooldown, not in Combat
    S->>A: Push Compact Toast Popup: "[Player B] wants to talk / join your table. [Accept Y] [Decline N]"
    alt Player A Accepts (Presses Y)
        A->>S: TALK_ACCEPT(session_id)
        S->>S: Create VoiceSession(A, B) + Assign Empty Adjacent Chair (if at Restaurant/Bench)
        S->>B: Trigger Contextual Animation ("Pull Out Chair & Sit Down") + Open Opus Voice Stream
        S->>A: Open Opus Voice Stream + Subtle Active-Speaker Indicator
        Note over A,B: Real-time 3D voice & local chat active! Can invite a 3rd player or trade directly across the table.
        A->>S: Stand Up / Walk > 15m / Click End Talk
        S->>B: Gracefully Close VoiceSession
    else Player A Declines (Presses N) or Timeout (15s)
        A->>S: TALK_DECLINE(session_id)
        S->>B: Subtle Message: "[Player A] is busy right now." + Start 60s Anti-Spam Cooldown
    end
```

- **Works Identically Everywhere**:
  - **At the Restaurant**: Accepting automatically seats Player B at an open chair across your table (if chairs are free) so you physically share a meal while talking!
  - **At the Market / Blacksmith**: Standing face-to-face negotiating a bulk Wolf Pelt or Dungeon Ore trade.
  - **In the Wilderness / Campfire / Dungeon Entrance**: Two rival parties meeting at a dark cave mouth can request to talk to form a temporary truce — or decline and draw steel!
- **Anti-Spam & Anti-Harassment Safeguards**:
  - Declining or ignoring a request applies an automatic **`60-second` cooldown** per requester.
  - Players can **Mute** or **Block** abusive accounts (blocks future non-combat talk requests and lets them mute incoming audio even during combat if needed for player safety, while keeping a clear HUD indicator).

### 1.3 Automatic PvP & 1v1 Combat Voice Override (`COMBAT_HOT_MIC`)
- **Trigger Conditions (Server-Authoritative)**:
  1. Player A lands a hit or hostile action (e.g., failed pickpocket caught red-handed) on Player B.
  2. Two players accept an official **1v1 Duel / Sparring Challenge** (either Wooden Weapons at the Knight Training Center or Steel Duel outside the village).
  3. A **Red Player** enters lethal combat distance (`< 18 m`) with drawn steel against a bounty hunter or victim.
- **Behavior**:
  - The server instantaneously routes Opus voice packets between all active combatants (`COMBAT_VOICE_ACTIVE`) with **zero popup confirmation delay**.
  - A crisp red-amber **Live Combat Mic** pulse appears subtly in the bottom corner so both players immediately know their mic is live (respects OS/headset hardware mute switch and Push-to-Talk preference if user explicitly opted into PTT in settings, while receiving enemy voice automatically!).
  - Persists for `15 seconds` after combat ends (or until one party flees `> 30 m` or dies) — allowing legendary final words before permadeath or a negotiated ceasefire!

### 1.4 Technical Voice Server Design (IP-Safe & Low Bandwidth)
- **Zero Peer-to-Peer IP Leaks**: In a future-RMT permadeath game, peer-to-peer voice would let attackers see a victim's IP address and DDoS them mid-fight to steal their gear! Therefore, **all voice runs through a lightweight Opus UDP Relay (SFU) built directly into the Go server**.
- **Bandwidth Budget**: Encoded with **Opus VoIP profile (`16–20 kbps`, `20 ms` frames, DTX silence suppression)** — an active speaker uses only `~2.2 KB/s`. Even if 40 players speak simultaneously on a 100-player server, total server voice relay bandwidth is `< 1.5 Mbps` and CPU usage is near zero (pure packet forwarding, zero server audio decoding!).

---

## 2. Village Law, Witness Perception & Red Player (PK) Justice

### 2.1 The Philosophy of Law in *Desa Pemula*
- **No Invisible Forcefield**: You *can* unsheathe a blade and stab someone inside the Market or a quiet residential alley.
- **Consequences Come From Real Witnesses**: The village has `156` living citizens, children, shopkeepers, and `24` Knights — plus other real players. Committing violence in daylight means almost certain eyewitness detection!

### 2.2 Server-Authoritative Witness Perception Algorithm
Whenever any player performs a **Criminal Act** (`UNPROVOKED_ATTACK`, `MURDER`, `CAUGHT_PICKPOCKET`, `FORCED_LOCKPICK`, `HARMING_NPC_OR_CHILD`):
1. The server queries the **Spatial Hash Grid** for all living NPCs and Players within **`45 m`**.
2. For each candidate witness $w$, the server runs a fast raycast + perception check:
   - **Visual Detection**: Distance $\le R_{\text{vis}}$ (`28 m` daytime, `14 m` night, `+10 m` near street lantern/torch), target inside witness's `110°` forward vision cone, and unobstructed line-of-sight raycast (buildings/walls truly block sight!).
   - **Audio Detection**: Distance $\le R_{\text{hear}}$ (`42 m` for sword clashes/screams/combat voice; `12 m` for stealthy knife/pickpocket). Hearing triggers an NPC to **turn and investigate** (`INVESTIGATE_SOUND`), spotting the criminal if they don't flee immediately!
3. **Witness Reaction Chain**:
   - **Citizen / Merchant / Child Witness**: Gasps/shouts (*"Murder! Guards! Help!"*), drops tasks, and sprints toward the nearest **Knight Patrol** or **Garrison** to file a verbal report (if the criminal is fast/ruthless, escaping unseen before a witness reaches a Knight is possible in dark outer alleys — pure anime thriller tension!).
   - **Knight Witness (Direct Sight)**: Immediately blows the **Brass Alarm Horn** (`80 m` audio alert calling 3–5 nearby Knights) and registers the crime instantaneously in the **Village Crime Ledger**!

### 2.3 Criminal Flag State Machine & Penalties

```mermaid
stateDiagram-v2
    [*] --> LAWFUL: New Character Spawn (White/Green Name)
    LAWFUL --> ORANGE_AGGRESSOR: Witnessed Assault / Theft / Pickpocket (No Kill)
    ORANGE_AGGRESSOR --> LAWFUL: Surrender to Knights + Pay Fine/Jail OR Evade Unseen 15 Game Mins
    ORANGE_AGGRESSOR --> RED_PLAYER: Victim Dies OR Kills Witness/Knight
    LAWFUL --> RED_PLAYER: Witnessed Murder of Innocent Player or Any Village NPC/Child
    RED_PLAYER --> DEAD_PERMANENT: Killed by Knights or Bounty-Hunting Players (100% Loot + Gold Bounty)
```

| Criminal Status | Nameplate Color | Village NPC Behavior | PvP & Loot Rules |
| :--- | :---: | :--- | :--- |
| **Lawful Citizen** | Neutral / Clean | Full access to Market, Restaurant, Motel, Academy, Knight Training, Treasury Vault. | Attacking them inside village / near witnesses flags attacker Orange/Red. |
| **Orange (Aggressor)** | **Amber / Orange** | Merchants close shutters; Knights sprint to arrest/disarm (`"Drop your weapon!"`). | Lawful players may strike back in **Self-Defense** with zero penalty. |
| **Red (Player Killer / PK)** | **Crimson Red** (Visible + Wanted Poster on Plaza Board) | **Total Village Exile**: Motel, Restaurant, Market, Blacksmith, Healer refuse service and scream for Knights on sight. Knights engage **to kill/execute on sight**. | **Open Season Anywhere**: Any player can attack/kill a Red Player with **0% criminal risk**, claim **100% of their gear/bag/coin**, and collect the **Village Treasury Gold Bounty** by bringing proof/server kill confirmation to the Knight Captain! |

> [!WARNING]
> **Anti-Exploit Guard (No "Fake Friend" Bounty Farming)**:
> The Village Treasury Bounty for killing a Red Player is funded from **real confiscated crime fines + victim value**, capped strictly below the Red Player's lost gear/time investment, and **never pays out to party members or accounts with recent shared trade history** — closing any RMT bounty-farming loophole!

### 2.4 Knight Squad Tactical AI (Coordinated Law Enforcement)
Knights are formidable, disciplined soldiers (`Lv 55–80` equivalent martial skill, steel plate, shields, spears, crossbows at Gate Towers):
- **Role Formation**: When an Alarm Horn sounds, `2` Shield-Knights advance to lock down the Red Player's front, `1–2` Spear/Sword Knights flank, and Gate Tower Archers cover the exit road.
- **No Cheap Teleporting**: Knights physically sprint from nearby patrol routes and the Garrison — meaning a clever Red Player can attempt a desperate parkour/alleyway escape out the walls, while staying to fight inside the village is near-suicidal!

---

## 3. Hardcore No-Logout & Safe Rest Engine

You **cannot escape danger by closing the game**. Your physical body belongs to the world at all times.

### 3.1 Character Presence State Machine

| State | How Triggered | Body in World? | Vulnerability | Duration / Expiry |
| :--- | :--- | :---: | :--- | :--- |
| **`ONLINE_ACTIVE`** | Playing normally | Yes | Full normal rules | Continuous while connected |
| **`SAFE_SLEEP_MOTEL`** | Rent physical Motel Room → Lock Door → Use Bed → Click *Deep Rest* | Safely hibernated inside locked room (not targetable) | **100% Safe** (heals HP & restores Energy to `100%`) | Valid until paid **Rent Lease expires** (`1`, `3`, or `7` real days) + `6-hour` grace warning |
| **`SHORT_BREAK_RESTAURANT`** | Sit at Restaurant table with active meal/drink order → Click *Short Break* or close game | Seated calmly at table (`Protected by Tavern Guard`) | **Safe from PvP & Theft** during window | Up to **`45` real minutes** (cannot be chained infinitely; meant for real-life coffee/meal/errand breaks!) |
| **`DISCONNECTED_VULNERABLE`** | Alt+F4, crash, power cut, or closing client **outside** Motel/Restaurant | **YES — Avatar remains physically at last exact `(X, Y, Z)`** (kneeling/unconscious after `5 sec`) | **100% VULNERABLE** to wilderness monsters, Red Players, thieves, pickpockets, and hunger/bleeding! | Persists indefinitely until you reconnect — or until something kills you! |
| **`EVICTED_EXPOSED`** | Motel rent expires + grace period passes while offline | Innkeeper moves your unconscious body to Motel courtyard/street | Vulnerable to theft & attack (protected only by normal Village Witness law) | Until you log back in and re-rent or move |

- **Disconnect Grace for Accidental Brief Internet Drops**: If a player has an accidental `10-second` Wi-Fi hiccup in safe countryside, their character stands defensively (`auto-guard` stance if stamina available) for `5 seconds` before collapsing to `DISCONNECTED_VULNERABLE` — preventing unfair instant death from a 2-second packet drop, while **completely eliminating combat-logging** (closing the game mid-fight leaves you completely defenseless!).

---

## 4. True Permadeath & The Hall of the Fallen

When any character's HP reaches `0` (from monster mauling, bleeding out in the Deep Forest, starvation, dungeon trap, PvP murder, or Knight execution):

### 4.1 Atomic Permadeath Transaction (PostgreSQL ACID)
Inside a single indivisible database transaction:
1. Character `status` flips permanently to `DEAD_PERMANENT` (cannot ever be logged into again).
2. All equipped weapons, layered outfits, backpack items, monster corpses, and carried Copper/Silver/Gold coins are transferred atomically from `character_inventory` to a newly spawned **`world_corpse_container`** at exact `(X, Y, Z)`.
3. Any unspent **Village Treasury Vault** balance owned by the dead character transfers legally via double-entry ledger to the **Village Treasury (`ESTATE_FORFEIT`)**; any active Motel room lease is terminated and room keys return to the Innkeeper.
4. Any **World-Capped Unique Meta Skill** held by the character is released back to the global discovery pool.
5. An immortal tribute entry is inscribed into **`hall_of_the_fallen`** (displayed physically on the stone **Memorial Monument** in the Central Town Square!):
   - *Character Name, Days Survived, Highest Mastery Title, Notable Feats, Exact Cause of Death & Location (e.g., "Slain by Shadow Panther in Twilight Canopy" or "Executed by Knight Captain for Murder").*

### 4.2 Corpse Loot & Decay Window
- Your physical dead body stays in the world for **`45` real minutes** (`15` mins if picked completely clean).
- Victors, party allies (trying to recover a fallen friend's legendary family blade!), or opportunistic scavengers can physically loot every single item on the corpse.
- If you died alone deep inside a hidden dungeon and nobody reaches your body within `45` real minutes, your gear permanently decomposes — acting as an authentic **macroeconomic sink** that preserves long-term item value for the future RMT economy!
- On your next login, the desktop client presents a solemn anime-style epitaph screen and guides you smoothly into **One-Time Character Creation** to begin a brand-new life.
