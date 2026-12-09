package monster

import (
	"fmt"
	"math"
	"sync"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

// SpeciesSpec defines one of the 24 ecological monster species across Farms, River, Forest, Deep Forest & 3 Dungeons.
type SpeciesSpec struct {
	ID              string      `json:"id"`
	Name            string      `json:"name"`
	HomeBiome       world.Biome `json:"home_biome"`
	Tier            int         `json:"tier"` // 1..5 (5 = Dungeon Boss)
	MaxHP           float64     `json:"max_hp"`
	Damage          float64     `json:"damage"`
	Speed           float64     `json:"speed"`
	AggroRange      float64     `json:"aggro_range"`
	PackAnimal      bool        `json:"pack_animal"`
	Nocturnal       bool        `json:"nocturnal"`
	IsBoss          bool        `json:"is_boss"`
	InflictsBleed   bool        `json:"inflicts_bleed"`
	CanParry        bool        `json:"can_parry"` // The Ashen Knight boss actively parries!
	CorpseWeightKg  float64     `json:"corpse_weight_kg"`
	CorpseTemplate  string      `json:"corpse_template"`
	ButcherYieldID  string      `json:"butcher_yield_id"`
	ButcherYieldQty int         `json:"butcher_yield_qty"`
	CarryCap        int         `json:"carry_cap"` // Regional ecological population cap
}

// All24Species holds the complete Volume 5 Monster Taxonomy (24 distinct species).
var All24Species = []SpeciesSpec{
	// Ring 1: Outer Farmlands (4 species)
	{ID: "horned_rabbit", Name: "Horned Field Rabbit", HomeBiome: world.BiomeOuterFarmlands, Tier: 1, MaxHP: 28, Damage: 4, Speed: 6.2, AggroRange: 0, CorpseWeightKg: 3, CorpseTemplate: "raw_boar_meat", ButcherYieldID: "raw_boar_meat", ButcherYieldQty: 1, CarryCap: 16},
	{ID: "crop_fox", Name: "Crop Fox", HomeBiome: world.BiomeOuterFarmlands, Tier: 1, MaxHP: 42, Damage: 7, Speed: 6.0, AggroRange: 9, Nocturnal: true, CorpseWeightKg: 7, CorpseTemplate: "wolf_pelt_intact", ButcherYieldID: "wolf_pelt_intact", ButcherYieldQty: 1, CarryCap: 10},
	{ID: "meadow_slime", Name: "Meadow Slime", HomeBiome: world.BiomeOuterFarmlands, Tier: 1, MaxHP: 45, Damage: 6, Speed: 2.2, AggroRange: 8, Nocturnal: true, CorpseWeightKg: 5, CorpseTemplate: "coagulant_salve", ButcherYieldID: "coagulant_salve", ButcherYieldQty: 1, CarryCap: 12},
	{ID: "young_boar", Name: "Stray Young Boar", HomeBiome: world.BiomeOuterFarmlands, Tier: 1, MaxHP: 70, Damage: 12, Speed: 5.2, AggroRange: 12, CorpseWeightKg: 24, CorpseTemplate: "boar_corpse_whole", ButcherYieldID: "raw_boar_meat", ButcherYieldQty: 2, CarryCap: 10},

	// Ring 2: Boar Meadows & Emerald Riverlands (5 species)
	{ID: "adult_boar", Name: "Adult Wild Boar", HomeBiome: world.BiomeBoarMeadows, Tier: 2, MaxHP: 130, Damage: 20, Speed: 5.8, AggroRange: 15, InflictsBleed: true, CorpseWeightKg: 58, CorpseTemplate: "boar_corpse_whole", ButcherYieldID: "raw_boar_meat", ButcherYieldQty: 4, CarryCap: 18},
	{ID: "river_slime", Name: "River Slime", HomeBiome: world.BiomeEmeraldRiver, Tier: 2, MaxHP: 80, Damage: 12, Speed: 2.8, AggroRange: 11, CorpseWeightKg: 8, CorpseTemplate: "coagulant_salve", ButcherYieldID: "coagulant_salve", ButcherYieldQty: 1, CarryCap: 12},
	{ID: "dire_frog", Name: "Dire Swamp Frog", HomeBiome: world.BiomeEmeraldRiver, Tier: 2, MaxHP: 95, Damage: 16, Speed: 4.5, AggroRange: 14, CorpseWeightKg: 22, CorpseTemplate: "raw_boar_meat", ButcherYieldID: "raw_boar_meat", ButcherYieldQty: 2, CarryCap: 10},
	{ID: "forest_stag", Name: "Forest Stag", HomeBiome: world.BiomeBoarMeadows, Tier: 2, MaxHP: 115, Damage: 18, Speed: 7.4, AggroRange: 0, CorpseWeightKg: 75, CorpseTemplate: "raw_venison", ButcherYieldID: "raw_venison", ButcherYieldQty: 4, CarryCap: 10},
	{ID: "giant_pike", Name: "Giant Emerald Pike", HomeBiome: world.BiomeEmeraldRiver, Tier: 2, MaxHP: 75, Damage: 15, Speed: 5.5, AggroRange: 12, CorpseWeightKg: 14, CorpseTemplate: "raw_venison", ButcherYieldID: "raw_venison", ButcherYieldQty: 2, CarryCap: 8},

	// Ring 2: Pine Woods & Foothill Ruins (4 species)
	{ID: "gray_wolf", Name: "Gray Forest Wolf", HomeBiome: world.BiomePineWoods, Tier: 2, MaxHP: 110, Damage: 19, Speed: 6.8, AggroRange: 18, PackAnimal: true, Nocturnal: true, InflictsBleed: true, CorpseWeightKg: 36, CorpseTemplate: "wolf_corpse_whole", ButcherYieldID: "wolf_pelt_intact", ButcherYieldQty: 1, CarryCap: 20},
	{ID: "goblin_scavenger", Name: "Goblin Scavenger", HomeBiome: world.BiomeFoothillRuins, Tier: 2, MaxHP: 90, Damage: 16, Speed: 5.1, AggroRange: 16, PackAnimal: true, CorpseWeightKg: 32, CorpseTemplate: "iron_ore", ButcherYieldID: "iron_ore", ButcherYieldQty: 1, CarryCap: 16},
	{ID: "goblin_slinger", Name: "Goblin Slinger", HomeBiome: world.BiomeFoothillRuins, Tier: 2, MaxHP: 75, Damage: 14, Speed: 5.3, AggroRange: 22, PackAnimal: true, CorpseWeightKg: 28, CorpseTemplate: "iron_ore", ButcherYieldID: "iron_ore", ButcherYieldQty: 1, CarryCap: 10},
	{ID: "hornet_swarm", Name: "Woodland Hornet Swarm", HomeBiome: world.BiomePineWoods, Tier: 3, MaxHP: 85, Damage: 18, Speed: 6.6, AggroRange: 14, CorpseWeightKg: 2, CorpseTemplate: "crimson_bloodroot", ButcherYieldID: "crimson_bloodroot", ButcherYieldQty: 1, CarryCap: 8},

	// Ring 3: Deep Ancient Forest (6 species)
	{ID: "alpha_dire_wolf", Name: "Alpha Dire Wolf", HomeBiome: world.BiomeDeepForest, Tier: 4, MaxHP: 240, Damage: 34, Speed: 7.4, AggroRange: 24, PackAnimal: true, Nocturnal: true, InflictsBleed: true, CorpseWeightKg: 68, CorpseTemplate: "wolf_corpse_whole", ButcherYieldID: "wolf_pelt_intact", ButcherYieldQty: 2, CarryCap: 8},
	{ID: "timber_bear", Name: "Timber Bear", HomeBiome: world.BiomeDeepForest, Tier: 4, MaxHP: 420, Damage: 46, Speed: 5.4, AggroRange: 18, InflictsBleed: true, CorpseWeightKg: 190, CorpseTemplate: "raw_boar_meat", ButcherYieldID: "raw_boar_meat", ButcherYieldQty: 8, CarryCap: 6},
	{ID: "shadow_panther", Name: "Shadow Panther", HomeBiome: world.BiomeDeepForest, Tier: 4, MaxHP: 220, Damage: 38, Speed: 8.2, AggroRange: 22, Nocturnal: true, InflictsBleed: true, CorpseWeightKg: 54, CorpseTemplate: "shadow_pelt", ButcherYieldID: "shadow_pelt", ButcherYieldQty: 1, CarryCap: 8},
	{ID: "blood_tusk_boar", Name: "Blood-Tusk Razorback", HomeBiome: world.BiomeDeepForest, Tier: 4, MaxHP: 310, Damage: 42, Speed: 6.4, AggroRange: 20, InflictsBleed: true, CorpseWeightKg: 135, CorpseTemplate: "raw_boar_meat", ButcherYieldID: "raw_boar_meat", ButcherYieldQty: 6, CarryCap: 6},
	{ID: "hobgoblin_raider", Name: "Hobgoblin Raider", HomeBiome: world.BiomeDeepForest, Tier: 4, MaxHP: 260, Damage: 35, Speed: 5.5, AggroRange: 20, PackAnimal: true, CorpseWeightKg: 72, CorpseTemplate: "iron_ore", ButcherYieldID: "iron_ore", ButcherYieldQty: 2, CarryCap: 8},
	{ID: "ancient_treant", Name: "Ancient Moss Treant", HomeBiome: world.BiomeDeepForest, Tier: 4, MaxHP: 480, Damage: 50, Speed: 2.9, AggroRange: 14, CorpseWeightKg: 210, CorpseTemplate: "crimson_bloodroot", ButcherYieldID: "crimson_bloodroot", ButcherYieldQty: 2, CarryCap: 4},

	// 3 Hidden Dungeons & Bosses (5 species)
	{ID: "skeleton_sentinel", Name: "Skeleton Sentinel", HomeBiome: world.BiomeDungeonCatacomb, Tier: 4, MaxHP: 210, Damage: 32, Speed: 4.9, AggroRange: 20, CorpseWeightKg: 20, CorpseTemplate: "silver_ore", ButcherYieldID: "silver_ore", ButcherYieldQty: 1, CarryCap: 8},
	{ID: "tunnel_centipede", Name: "Giant Tunnel Centipede", HomeBiome: world.BiomeDungeonCatacomb, Tier: 4, MaxHP: 250, Damage: 34, Speed: 6.1, AggroRange: 18, InflictsBleed: true, CorpseWeightKg: 48, CorpseTemplate: "coagulant_salve", ButcherYieldID: "coagulant_salve", ButcherYieldQty: 2, CarryCap: 6},
	{ID: "boss_root_guardian", Name: "Root-Bound Guardian", HomeBiome: world.BiomeDungeonCatacomb, Tier: 5, MaxHP: 1450, Damage: 64, Speed: 4.2, AggroRange: 26, IsBoss: true, CorpseWeightKg: 300, CorpseTemplate: "silver_ore", ButcherYieldID: "silver_ore", ButcherYieldQty: 6, CarryCap: 1},
	{ID: "boss_warchief_krag", Name: "War-Chief Krag", HomeBiome: world.BiomeDungeonWarren, Tier: 5, MaxHP: 1650, Damage: 70, Speed: 5.4, AggroRange: 28, IsBoss: true, PackAnimal: true, InflictsBleed: true, CorpseWeightKg: 140, CorpseTemplate: "silver_ore", ButcherYieldID: "silver_ore", ButcherYieldQty: 8, CarryCap: 1},
	{ID: "boss_ashen_knight", Name: "The Ashen Knight", HomeBiome: world.BiomeDungeonVault, Tier: 5, MaxHP: 1900, Damage: 76, Speed: 6.0, AggroRange: 28, IsBoss: true, CanParry: true, InflictsBleed: true, CorpseWeightKg: 110, CorpseTemplate: "gold_ore", ButcherYieldID: "gold_ore", ButcherYieldQty: 3, CarryCap: 1},
}

// BehaviorState tracks the current Behavior Tree leaf for each live monster.
type BehaviorState string

const (
	StateGrazePatrol BehaviorState = "GRAZE_PATROL"
	StatePursue      BehaviorState = "PURSUE"
	StateFlank       BehaviorState = "PACK_FLANK"
	StateAttack      BehaviorState = "ATTACK"
	StateFlee        BehaviorState = "FLEE_WOUNDED"
	StateDead        BehaviorState = "DEAD"
)

// Entity represents one live monster in the 2.5km x 2.5km wilderness or 3 hidden dungeons.
type Entity struct {
	ID            string        `json:"id"`
	Spec          SpeciesSpec   `json:"spec"`
	X             float64       `json:"x"`
	Y             float64       `json:"y"`
	Z             float64       `json:"z"`
	HomeX         float64       `json:"home_x"`
	HomeZ         float64       `json:"home_z"`
	Yaw           float64       `json:"yaw"`
	HP            float64       `json:"hp"`
	State         BehaviorState `json:"state"`
	TargetCharID  string        `json:"target_char_id,omitempty"`
	AttackCD      float64       `json:"attack_cd"`
}

// Corpse represents a physical weighted dead beast waiting to be carried whole or field-butchered.
type Corpse struct {
	ID            string  `json:"corpse_id"`
	SpeciesID     string  `json:"species_id"`
	SpeciesName   string  `json:"species_name"`
	X             float64 `json:"x"`
	Y             float64 `json:"y"`
	Z             float64 `json:"z"`
	WeightKg      float64 `json:"weight_kg"`
	Freshness     float64 `json:"freshness"` // 100 -> 0 over 2.5 in-game hours
	Butchered     bool    `json:"butchered"`
	CarriedByChar string  `json:"carried_by,omitempty"`
	YieldItemID   string  `json:"yield_item_id"`
	YieldQty      int     `json:"yield_qty"`
}

// Ecosystem runs the 5 Hz Behavior Tree & corpse spoilage simulation for all ~220 wilderness/dungeon monsters.
type Ecosystem struct {
	mu       sync.RWMutex
	grid     *world.SpatialGrid
	monsters map[string]*Entity
	corpses  map[string]*Corpse
}

// NewEcosystem populates the concentric wilderness & 3 hidden dungeons according to ecological carrying capacities.
func NewEcosystem(grid *world.SpatialGrid) *Ecosystem {
	eco := &Ecosystem{
		grid:     grid,
		monsters: make(map[string]*Entity, 240),
		corpses:  make(map[string]*Corpse, 64),
	}

	// Anchor coordinates for each concentric ring & dungeon.
	anchorFor := func(b world.Biome, k int) (float64, float64) {
		ang := float64(k) * 0.6180339887 * 2.0 * math.Pi
		switch b {
		case world.BiomeOuterFarmlands:
			r := 575.0 + float64(k%5)*32.0
			return math.Cos(ang) * r, math.Sin(ang) * r
		case world.BiomeBoarMeadows:
			return -420.0 + float64((k*97)%840), -780.0 - float64((k*43)%270)
		case world.BiomeEmeraldRiver:
			return -820.0 - float64((k*53)%240), -520.0 + float64((k*89)%1040)
		case world.BiomePineWoods:
			return -480.0 + float64((k*101)%960), 770.0 + float64((k*47)%280)
		case world.BiomeFoothillRuins:
			return 780.0 + float64((k*61)%260), -460.0 + float64((k*83)%920)
		case world.BiomeDeepForest:
			r := 1220.0 + float64(k%6)*78.0
			return math.Cos(ang) * r, math.Sin(ang) * r
		case world.BiomeDungeonCatacomb:
			return world.DungeonCatacombEntrance.X + float64((k%4)-2)*14.0, world.DungeonCatacombEntrance.Z + float64((k/4)-1)*14.0
		case world.BiomeDungeonWarren:
			return world.DungeonWarrenEntrance.X + float64((k%4)-2)*14.0, world.DungeonWarrenEntrance.Z + float64((k/4)-1)*14.0
		case world.BiomeDungeonVault:
			return world.DungeonVaultEntrance.X + float64((k%4)-2)*14.0, world.DungeonVaultEntrance.Z + float64((k/4)-1)*14.0
		default:
			return 0, -850
		}
	}

	seq := 0
	for _, sp := range All24Species {
		for k := 0; k < sp.CarryCap; k++ {
			seq++
			x, z := anchorFor(sp.HomeBiome, k)
			x, z = world.ClampWorld(x, z)
			// Strict Village Law: monsters NEVER spawn inside the 1km x 1km walled Starter Village!
			if world.IsInsideVillage(x, z) {
				z = -620.0
			}
			m := &Entity{
				ID:    fmt.Sprintf("MOB_%03d_%s", seq, sp.ID),
				Spec:  sp,
				X:     x,
				Y:     world.HeightAt(x, z),
				Z:     z,
				HomeX: x,
				HomeZ: z,
				HP:    sp.MaxHP,
				State: StateGrazePatrol,
			}
			eco.monsters[m.ID] = m
			if grid != nil {
				grid.Upsert(m.ID, world.EntityMonster, m.X, m.Z)
			}
		}
	}
	return eco
}

// Count returns total living monsters in the world (~220).
func (e *Ecosystem) Count() int {
	e.mu.RLock()
	defer e.mu.RUnlock()
	return len(e.monsters)
}

// Get returns a monster by ID.
func (e *Ecosystem) Get(id string) (*Entity, bool) {
	e.mu.RLock()
	defer e.mu.RUnlock()
	m, ok := e.monsters[id]
	return m, ok
}

// Tick executes the 5 Hz Monster Behavior Tree (blood-scent tracking, pack flanking, nocturnal shift,
// wounded retreat, village-wall blocking, and corpse freshness decay).
func (e *Ecosystem) Tick(dt float64, players []*world.PlayerBody, clk world.ClockSnapshot) []AttackHit {
	e.mu.Lock()
	defer e.mu.Unlock()

	var hits []AttackHit
	for _, m := range e.monsters {
		if m.State == StateDead || m.HP <= 0 {
			continue
		}
		if m.AttackCD > 0 {
			m.AttackCD -= dt
		}

		// Leaf 1: Wounded wildlife (<20% HP, non-boss) retreats toward den!
		if !m.Spec.IsBoss && m.HP < m.Spec.MaxHP*0.20 {
			m.State = StateFlee
			m.TargetCharID = ""
			stepToward(m, m.HomeX, m.HomeZ, m.Spec.Speed*1.1, dt, e.grid)
			continue
		}

		// Leaf 2: Scan nearby players with Blood-Scent (2x detection on bleeding players!) & Nocturnal expansion.
		var bestTarget *world.PlayerBody
		bestDist := 1e9
		if m.Spec.AggroRange > 0 {
			baseRange := m.Spec.AggroRange
			if clk.IsNight && m.Spec.Nocturnal {
				baseRange *= 1.45
			}
			for _, p := range players {
				if !p.Alive || world.IsInsideVillage(p.X, p.Z) {
					continue // Monsters respect the walled village palisades!
				}
				d := math.Hypot(p.X-m.X, p.Z-m.Z)
				effRange := baseRange
				if p.BleedRate > 0 {
					effRange *= 2.0 // Blood Scent doubles predator detection radius!
				}
				if d <= effRange && d < bestDist {
					bestDist = d
					bestTarget = p
				}
			}
		}

		if bestTarget != nil {
			m.TargetCharID = bestTarget.CharID
			if bestDist <= 2.6 {
				m.State = StateAttack
				if m.AttackCD <= 0 {
					m.AttackCD = 1.6
					hits = append(hits, AttackHit{
						MonsterID:   m.ID,
						MonsterName: m.Spec.Name,
						TargetID:    bestTarget.CharID,
						Damage:      m.Spec.Damage,
						Bleed:       m.Spec.InflictsBleed,
					})
				}
			} else {
				// Pack animals coordinate flanking offset around target!
				tx, tz := bestTarget.X, bestTarget.Z
				if m.Spec.PackAnimal {
					m.State = StateFlank
					e.signalPackLocked(bestTarget.CharID, m.X, m.Z)
					flankAng := math.Atan2(m.Z-bestTarget.Z, m.X-bestTarget.X) + 0.55
					tx = bestTarget.X + math.Cos(flankAng)*2.2
					tz = bestTarget.Z + math.Sin(flankAng)*2.2
				} else {
					m.State = StatePursue
				}
				stepToward(m, tx, tz, m.Spec.Speed, dt, e.grid)
			}
			continue
		}

		// Leaf 3: Graze / Patrol home territory.
		m.State = StateGrazePatrol
		m.TargetCharID = ""
		if math.Hypot(m.X-m.HomeX, m.Z-m.HomeZ) > 35.0 {
			stepToward(m, m.HomeX, m.HomeZ, m.Spec.Speed*0.5, dt, e.grid)
		}
	}

	// Decay physical monster corpses (2.5 in-game hours = ~25 real minutes).
	elapsedIGHours := (dt / 3600.0) * 12.0
	for id, c := range e.corpses {
		c.Freshness -= (elapsedIGHours / 2.5) * 100.0
		if c.Freshness <= 0 {
			delete(e.corpses, id)
			if e.grid != nil {
				e.grid.Remove(id)
			}
		}
	}

	return hits
}

// AttackHit reports an authoritative monster melee impact to the combat engine.
type AttackHit struct {
	MonsterID   string
	MonsterName string
	TargetID    string
	Damage      float64
	Bleed       bool
}

func (e *Ecosystem) signalPackLocked(targetCharID string, sx, sz float64) {
	for _, ally := range e.monsters {
		if ally.State == StateGrazePatrol && ally.Spec.PackAnimal && math.Hypot(ally.X-sx, ally.Z-sz) <= 32.0 {
			ally.TargetCharID = targetCharID
			ally.State = StateFlank
		}
	}
}

func stepToward(m *Entity, tx, tz, speed, dt float64, grid *world.SpatialGrid) {
	dx := tx - m.X
	dz := tz - m.Z
	dist := math.Hypot(dx, dz)
	if dist < 0.1 {
		return
	}
	step := math.Min(dist, speed*dt)
	nx := m.X + (dx/dist)*step
	nz := m.Z + (dz/dist)*step
	// Hard physical wall barrier: monsters NEVER enter the 1km x 1km Starter Village!
	if world.IsInsideVillage(nx, nz) {
		return
	}
	m.X, m.Z = world.ClampWorld(nx, nz)
	m.Y = world.HeightAt(m.X, m.Z)
	m.Yaw = math.Atan2(dx, dz)
	if grid != nil {
		grid.Upsert(m.ID, world.EntityMonster, m.X, m.Z)
	}
}

// ApplyDamage deals authoritative damage to a monster and spawns a physical weighted Corpse on death.
func (e *Ecosystem) ApplyDamage(monsterID string, dmg float64) (killed bool, corpse *Corpse) {
	e.mu.Lock()
	defer e.mu.Unlock()

	m, ok := e.monsters[monsterID]
	if !ok || m.State == StateDead {
		return false, nil
	}
	m.HP -= dmg
	if m.HP > 0 {
		return false, nil
	}
	m.HP = 0
	m.State = StateDead
	if e.grid != nil {
		e.grid.Remove(m.ID)
	}

	c := &Corpse{
		ID:          "CORPSE_" + store.NewUUIDv7(),
		SpeciesID:   m.Spec.ID,
		SpeciesName: m.Spec.Name,
		X:           m.X,
		Y:           m.Y,
		Z:           m.Z,
		WeightKg:    m.Spec.CorpseWeightKg,
		Freshness:   100.0,
		YieldItemID: m.Spec.ButcherYieldID,
		YieldQty:    m.Spec.ButcherYieldQty,
	}
	e.corpses[c.ID] = c
	if e.grid != nil {
		e.grid.Upsert(c.ID, world.EntityCorpse, c.X, c.Z)
	}
	return true, c
}

// FieldButcher extracts clean meat/pelts/ores from a dead monster corpse scaled by Butchery skill (0..100).
func (e *Ecosystem) FieldButcher(corpseID string, butcheryLevel int, steadyHands bool) (itemTemplateID string, qty int, qualityGrade float64, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	c, ok := e.corpses[corpseID]
	if !ok {
		return "", 0, 0, fmt.Errorf("corpse %s not found or already rotted", corpseID)
	}
	if c.Butchered {
		return "", 0, 0, fmt.Errorf("corpse %s already butchered", corpseID)
	}
	c.Butchered = true
	grade := 0.70 + float64(butcheryLevel)*0.009
	if steadyHands {
		grade += 0.10
	}
	if grade > 1.75 {
		grade = 1.75
	}
	qtyOut := c.YieldQty
	if butcheryLevel >= 60 {
		qtyOut++
	}
	return c.YieldItemID, qtyOut, grade, nil
}
