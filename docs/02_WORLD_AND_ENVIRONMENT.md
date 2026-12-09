# 02 — World Map, Terrain Math & Environmental Architecture

## 1. World Scale & Coordinate System

The world is a seamless **512m × 512m** floating floor island (`X ∈ [-256, 256]`, `Z ∈ [-256, 256]`), surrounded by a breathtaking Aincrad void edge with distant sky clouds, floating islands, and an immense silhouette of **Floor 2 hovering overhead** in the skybox!

- **Units**: 1 Three.js unit = 1 meter (`m`).
- **Player Height**: ~1.75m.
- **Town of Beginnings (*Sword Haven*)**: Centered at `(0, 0)` with flat plateau radius `45m` and safe zone radius `50m`.
- **Outer Rim Boundary**: Soft crystal barrier walls & cliff drop-offs at `|X| > 245` or `|Z| > 245` prevent players from falling off the world edge.

---

## 2. Biome Map Layout (512m × 512m Top-Down)

```mermaid
flowchart TB
    subgraph North["Northern Highlands & Boss Sector (Z: -256 to -90)"]
        Citadel["Grand Boss Citadel: Illfang Arena (0, -205)"]
        Highlands["Obsidian Gorge & Ashlands (Lv 13-18)"]
        Waterfall["Highland Waterfall Source (88, -148)"]
    end

    subgraph Center["Central Heartland (Z: -90 to +90)"]
        WestForest["Whispering Pine & Ancient Forest (-145, -15) Lv 5-9"]
        Town["Town of Beginnings: Sword Haven (0, 0) SAFE ZONE"]
        EastMeadow["Emerald Starter Meadows (130, 10) Lv 1-4"]
        RiverFlow["Winding Aincrad River (X: 88 -> 59 -> -95)"]
    end

    subgraph South["Southern Waters & Ruins (Z: +90 to +256)"]
        CrystalLake["Crystal Lake (-95, +120) Water & Islands"]
        SunkenRuins["Sunken Stone Ruins (+80, +145) Lv 8-13"]
        Dock["Fishing Pier & Watermill (-34, +88 / -52, +112)"]
    end

    Town --> EastMeadow
    Town --> WestForest
    Town --> RiverFlow
    Waterfall --> RiverFlow
    RiverFlow --> CrystalLake
    WestForest --> Highlands
    Highlands --> Citadel
    EastMeadow --> SunkenRuins
    CrystalLake --> SunkenRuins
```

### Coordinate Key Landmarks & Waystones
| Landmark | Coordinates `(X, Z)` | Elevation `Y` | Role / Features |
| :--- | :--- | :--- | :--- |
| **Monument of Life Plaza** | `(0, 0)` | `4.0m` | Spawn point, Respawn Fountain, Teleport Anchor |
| **Player House (Enterable)** | `(-28, 22)` | `4.0m` | Bed (heal/save), Storage Chest, Wardrobe Mirror, Trophy Wall |
| **Adventurer Guild Tavern (Enterable)** | `(24, -18)` | `4.0m` | Quest Board, Tavern Keeper, Party Recruitment NPCs |
| **Blacksmith Forge Pavilion** | `(-24, -20)` | `4.0m` | Weapon Upgrade Anvil (+1..+10), Gear Crafting, Smelter Glow |
| **Potion & Relic Shop** | `(26, 20)` | `4.0m` | Potions, Teleport Crystals, Sell Loot |
| **East Starter Bridge** | `(59, 0)` | `4.0m` | Stone arch bridge crossing the river toward Starter Meadows |
| **South River Bridge** | `(-19.4, 72)` | `3.4m–4.25m` | Stone crossing connecting Town South Gate to Ruins & Lake |
| **Emerald Meadows** | `(130, 10)` | `4.0m–9.0m` | Gentle rolling grass hills, wildflowers, Lv 1–4 Mobs |
| **Whispering Forest & Spirit Shrine** | `(-145, -15)` | `5.0m–14.0m` | Dense pines & oaks, Ancient Shrine Waystone, Lv 5–9 + Mini-Boss |
| **Crystal Lake & Watermill** | `(-95, 120)` / `(-32, 88)` | `-2.75m` (Water at `0.2m`) | Fishing dock, rowboat, central lake island, rotating waterwheel |
| **Northern Waterfall Cliff** | `(88, -148)` | `18.0m` -> `0.2m` | Animated waterfall sheet + mist particles feeding the river |
| **Sunken Ruins** | `(80, 145)` | `2.5m–8.0m` | Fallen columns, rune pedestals, Frost Sentinel Mini-Boss |
| **Obsidian Highlands** | `(-20, -135)` | `12.0m–22.0m` | Dark basalt cliffs, volcanic fissures, Lv 14–18 Mobs |
| **Grand Labyrinth Citadel** | `(0, -205)` | `20.0m` | Massive castle courtyard + Boss Gate (`Illfang the Kobold Lord`) |

---

## 3. Deterministic Analytical Terrain & Water Math

To guarantee **zero floating houses, zero sunken bridges, and seamless river flow**, the height function `getTerrainHeight(x, z)` is purely deterministic and shared between terrain mesh generation, foliage placement, AI pathing, and physics:

1. **Base Multi-Octave Terrain**:
   - Gentle rolling hills using deterministic 2D Simplex/Value noise $H_{base}(x, z) \in [2.5, 12.0]$m.
2. **Biome Elevation Modifiers**:
   - **Northern Highlands Ridge** ($z < -85$): Smoothstep ramp lifting terrain up to $+18$m toward the Grand Citadel plateau at `(0, -205)` (flattened to `20.0m` inside radius `34m`).
   - **Town Plateau** ($r = \sqrt{x^2 + z^2} < 54$m): Smooth Hermite blend (`smoothstep(45, 56, r)`) forcing exact flat elevation `4.0m` inside `r <= 45m`, leaving the river at `X = 59` completely outside town walls!
3. **River Channel & Crystal Lake Carving**:
   - **River Centerline**: Smooth quadratic curve $x_{river}(z) = 59 - 0.7965 z - 0.004057 z^2$ (plus gentle meander $\sin(z \cdot 0.045) \cdot 3.0$ fading smoothly near bridges) passing from Waterfall `(88, -148)` through East Bridge `(59, 0)` and South Bridge `(-19.4, 72)` into Crystal Lake `(-95, 120)`.
   - Distance $d_{river}(x, z)$ carves a smooth U-shaped riverbed down to `Y = -1.45m` (width ~14m).
   - **Crystal Lake Basin**: Centered at `(-95, 120)`, radius ~56m (with an irregular natural shoreline noise offset and a small **Central Shrine Island** rising back up to `Y = 2.8m`!). Basin depth reaches `Y = -2.75m`.
   - **Global Water Plane**: Rendered cleanly at `Y = 0.2m` spanning `410m × 410m` (`X ∈ [-225, 185]`, `Z ∈ [-190, 220]`) to cover the entire river and Crystal Lake south shore, driven by a GPU vertex wave shader.
   - **Swimming Transition**: When player feet dip below `Y = -0.55m`, player smoothly transitions from walking/wading to **Swimming Mode** (horizontal stroke animation, water splash ripples).

---

## 4. Houses, Town Architecture & Enterable Interiors

The user explicitly requested **"houses, forrest, lake, river etc."**. We craft **12 distinct architectural structures** across the world so it feels like a genuine RPG settlement + countryside:

### Town & Countryside Buildings (12 Total)
1. **Player's House (`(-28, 22)`) — FULLY ENTERABLE**:
   - *Design*: Two-story Aincrad medieval cottage (stone foundation, timber-framed cream plaster walls, pitched crimson-slate roof, chimney, porch lanterns, window shutters).
   - *Interior Room (10m × 10m)*: Built from segmented wall colliders leaving a real **2.8m wide open doorway**! Inside: wooden floorboards, warm hearth fireplace, Player Bed (`[F] Rest & Save`), Oak Storage Chest (`[F] Stash`), Full-Length Wardrobe Mirror (`[F] Open Avatar Studio`), Trophy Weapon Wall showing your highest-tier collected weapon!
2. **Adventurer Guild Tavern (`(24, -18)`) — FULLY ENTERABLE**:
   - *Design*: Large timber lodge with outdoor noticeboard, warm interior tables, tavern counter, and Guild Commander NPC!
3. **Lisbeth's Blacksmith Forge (`(-24, -20)`) — OPEN-AIR ENTERABLE PAVILION**:
   - *Design*: Stone hearth with glowing embers, wooden awning, glowing anvil, and Blacksmith Lisbeth NPC.
4. **Alchemist & Merchant Shop (`(26, 20)`)**:
   - Half-timbered shopfront with colorful market canopy, potion crates, and Merchant Agil standing at the market stall.
5–8. **4 Town Citizen Cottages & Inn Rowhouses**:
   - Placed along the cobblestone ring road with varied roof colors (terracotta, slate blue, forest moss) and warm lit windows at night.
9. **Town Watchtowers & Cardinal Gates (North, East, West, South)**:
   - Stone fortified archways marking the boundary of the **Safe Zone** with glowing cyan boundary pylons!
10. **Riverside Watermill House (`(-32, 88)`)**:
    - Countryside wooden cottage situated on the east bank of the river with a stone riverbank foundation plinth and its **rotating 3D Waterwheel** dipping directly into the river edge (`X ≈ -36.3`)!
11. **Lake Fishing Pier & Boathouse (`(-52, 112)`)**:
    - Walkable plank jetty (`Y = 1.02m`) jutting over Crystal Lake with tied wooden rowboat and lantern post.
12. **Forest Ranger Outpost & Ruins Keep (`(-115, -45)` & `(80, 145)`)**:
    - Wooden lookout cabin on stilts in the forest + ancient stone pavilion in the Sunken Ruins.

---

## 5. Foliage, Rocks, & Natural Props (Instanced for 60 FPS)

All repeating nature assets use `THREE.InstancedMesh` so rendering a lush, living open world stays blazingly fast:
- **Pine Trees** (2-tiered stylized cones + bark trunk): up to `360` instances in Whispering Forest & Northern slopes.
- **Broadleaf Oaks & Spirit Trees** (lush layered canopies + trunk): up to `210` instances in Meadows, Town gardens, and Forest Shrine.
- **3-Blade Grass Clusters**: up to `1,600` instanced multi-blade tufts in Meadows/Forest (automatically excluded from roads, town stone, water, Waystones, Floor Seals, and World Chests!).
- **Boulders & Highland Basalt Spires**: up to `220` instanced faceted rocks scaled/rotated deterministically.
- **Stone Road Cobbles & Lantern Posts**: `16` instanced lantern posts along plazas, bridges, pier, and Citadel road!
