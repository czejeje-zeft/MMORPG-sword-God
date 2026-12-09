package world

import (
	"math"
)

// MoveInput represents validated client locomotion intent at 20 Hz.
type MoveInput struct {
	DirX   float64 `json:"dir_x"` // normalized -1..1
	DirZ   float64 `json:"dir_z"` // normalized -1..1
	Yaw    float64 `json:"yaw"`
	Sprint bool    `json:"sprint"`
}

// PlayerBody holds authoritative real-time movement & 6-meter biological survival state.
type PlayerBody struct {
	CharID         string            `json:"char_id"`
	Name           string            `json:"name"`
	InnateTrait    string            `json:"innate_trait"`
	AppearanceJSON string            `json:"appearance_json,omitempty"`
	Equipment      map[string]string `json:"equipment,omitempty"` // slot -> template_id
	WeaponDamage   float64           `json:"weapon_damage"`
	ArmorDefense   float64           `json:"armor_defense"`
	CarryBonusKg   float64           `json:"carry_bonus_kg"`
	X              float64           `json:"x"`
	Y              float64           `json:"y"`
	Z              float64           `json:"z"`
	Yaw            float64           `json:"yaw"`
	HP             float64           `json:"hp"`
	MaxHP          float64           `json:"max_hp"`
	Stamina        float64           `json:"stamina"`
	MaxStamina     float64           `json:"max_stamina"`
	Energy         float64           `json:"energy"`   // 0..100; caps MaxStamina!
	Hunger         float64           `json:"hunger"`   // 0..100
	Thirst         float64           `json:"thirst"`   // 0..100
	BleedRate      float64           `json:"bleed"`    // HP/sec lost when wounded
	Warmth         float64           `json:"warmth"`   // 0..100
	CarryWeightKg  float64           `json:"carry_kg"` // physical load including hauled monster corpse
	HasWarmCloak   bool              `json:"has_warm_cloak"`
	SeatedTableID  string            `json:"seated_table_id,omitempty"`
	CarriedCorpse  string            `json:"carried_corpse_id,omitempty"`
	VulnerableDisc bool              `json:"vulnerable_disconnected"`
	Alive          bool              `json:"alive"`
}

// MaxCarryCapacityKg returns physical carry threshold before heavy encumbrance slows movement.
func (p *PlayerBody) MaxCarryCapacityKg() float64 {
	capKg := 45.0 + p.CarryBonusKg
	if p.InnateTrait == "BROAD_SHOULDERS" {
		capKg += 15.0
	}
	return capKg
}

// EffectiveMaxStamina caps Stamina directly by current biological Energy (minimum 20%).
func (p *PlayerBody) EffectiveMaxStamina() float64 {
	ratio := math.Max(0.20, math.Min(1.0, p.Energy/100.0))
	return p.MaxStamina * ratio
}

// StepSimulation advances one player's authoritative movement & 6 biological survival meters by dt seconds (0.05s at 20 Hz).
// Returns (diedThisTick bool, deathCause string).
func (p *PlayerBody) StepSimulation(dt float64, in MoveInput, clk ClockSnapshot, grid *SpatialGrid) (bool, string) {
	if !p.Alive {
		return false, ""
	}

	// 1. Authoritative Movement Validation (cannot move while unsafely disconnected or seated).
	moving := false
	sprinting := false
	if !p.VulnerableDisc && p.SeatedTableID == "" {
		mag := math.Hypot(in.DirX, in.DirZ)
		if mag > 0.01 {
			moving = true
			nx := in.DirX / math.Max(1.0, mag)
			nz := in.DirZ / math.Max(1.0, mag)

			baseSpeed := 4.8 // m/s brisk walk/jog
			if in.Sprint && p.Stamina > 5.0 {
				sprinting = true
				baseSpeed = 7.6
			}
			// Physical carry-weight encumbrance (e.g., hauling a 58kg Wild Boar corpse!).
			maxCarry := p.MaxCarryCapacityKg()
			if p.CarryWeightKg > maxCarry {
				overload := (p.CarryWeightKg - maxCarry) / maxCarry
				encFactor := math.Max(0.35, 1.0-overload*0.48)
				baseSpeed *= encFactor
				sprinting = false
			}
			// Swimming slows speed and drains stamina.
			inWater := IsInWater(p.X, p.Z)
			if inWater {
				baseSpeed *= 0.55
			}

			nextX, nextZ := ClampWorld(p.X+nx*baseSpeed*dt, p.Z+nz*baseSpeed*dt)
			if CanCrossVillageWall(p.X, p.Z, nextX, nextZ) {
				p.X = nextX
				p.Z = nextZ
				p.Y = SurfaceHeightAt(p.X, p.Z)
			}
		}
		p.Yaw = in.Yaw
	}

	// 2. Stamina & Energy Dynamics.
	drainMult := 1.0
	if p.InnateTrait == "IRON_LUNGS" {
		drainMult = 0.88
	}
	inWater := IsInWater(p.X, p.Z)
	if sprinting {
		p.Stamina -= 14.0 * drainMult * dt
		p.Energy -= 0.08 * dt
	} else if inWater && moving {
		p.Stamina -= 8.0 * drainMult * dt
		p.Energy -= 0.06 * dt
	} else {
		regen := 16.0
		if p.Hunger > 75.0 && p.Thirst > 70.0 {
			regen *= 1.15 // Well-Fed buff
		}
		p.Stamina += regen * dt
	}

	effMaxStam := p.EffectiveMaxStamina()
	if p.Stamina < 0 {
		p.Stamina = 0
	} else if p.Stamina > effMaxStam {
		p.Stamina = effMaxStam
	}

	// 3. Hunger, Thirst & Warmth/Cold Energy Drain.
	// 100 -> 0 over ~1.5 in-game days (~3 real hours = 10,800s -> ~0.0092/sec).
	p.Hunger = math.Max(0, p.Hunger-0.0092*dt)
	p.Thirst = math.Max(0, p.Thirst-0.0125*dt)

	coldFactor := clk.ColdFactor
	if p.HasWarmCloak && coldFactor > 1.0 {
		coldFactor = 1.0 + (coldFactor-1.0)*0.40 // Cloak mitigates 60% of cold/rain chill
	}
	if inWater {
		coldFactor += 0.6
	}
	if coldFactor > 1.25 {
		p.Warmth = math.Max(0, p.Warmth-(coldFactor-1.25)*0.35*dt)
	} else {
		p.Warmth = math.Min(100, p.Warmth+0.4*dt)
	}

	energyDrain := 0.0055 * coldFactor
	if p.Hunger < 15.0 || p.Thirst < 15.0 {
		energyDrain *= 2.8
	}
	if p.Warmth < 30.0 {
		energyDrain *= 2.0
	}
	p.Energy = math.Max(0, p.Energy-energyDrain*dt)

	// 4. Lethal Biological Threats (Severe Bleeding & Starvation/Dehydration).
	deathCause := ""
	if p.BleedRate > 0 {
		p.HP -= p.BleedRate * dt
		if p.HP <= 0 {
			deathCause = "Bled out from untreated wounds"
		}
	}
	if p.HP > 0 && (p.Hunger <= 0 || p.Thirst <= 0) {
		p.HP -= 0.35 * dt
		if p.HP <= 0 {
			deathCause = "Succumbed to starvation and dehydration"
		}
	}

	// Update 35x35 spatial interest hash grid.
	if grid != nil {
		grid.Upsert(p.CharID, EntityPlayer, p.X, p.Z)
	}

	if p.HP <= 0 {
		p.HP = 0
		p.Alive = false
		return true, deathCause
	}
	return false, ""
}

// ConsumeMeal applies a real NPC-cooked meal or drink (e.g., Golden Hearth Boar Stew).
func (p *PlayerBody) ConsumeMeal(hungerGain, thirstGain, energyGain, warmthGain float64) {
	p.Hunger = math.Min(100, p.Hunger+hungerGain)
	p.Thirst = math.Min(100, p.Thirst+thirstGain)
	p.Energy = math.Min(100, p.Energy+energyGain)
	p.Warmth = math.Min(100, p.Warmth+warmthGain)
}
