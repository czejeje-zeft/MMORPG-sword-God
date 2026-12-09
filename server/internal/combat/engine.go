package combat

import (
	"errors"
	"math"
	"sync"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/economy"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

// SwordSkillSpec defines an unlockable anime-inspired weapon technique.
type SwordSkillSpec struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	RequiredSkill string  `json:"required_skill"`
	RequiredLevel int     `json:"required_level"`
	StaminaCost   float64 `json:"stamina_cost"`
	DamageMult    float64 `json:"damage_mult"`
	PoiseDamage   float64 `json:"poise_damage"`
	ReachMeters   float64 `json:"reach_m"`
	BleedChance   float64 `json:"bleed_chance"`
	CooldownSec   float64 `json:"cooldown_sec"`
}

// SwordSkills catalog (ergonomic active techniques unlocked purely by practicing mastery).
var SwordSkills = map[string]SwordSkillSpec{
	"BASIC_SLASH":    {ID: "BASIC_SLASH", Name: "Directional Slash", RequiredSkill: "one_handed_sword", RequiredLevel: 0, StaminaCost: 11, DamageMult: 1.0, PoiseDamage: 18, ReachMeters: 2.6, BleedChance: 0.12, CooldownSec: 0.45},
	"HEAVY_CLEAVE":   {ID: "HEAVY_CLEAVE", Name: "Heavy Cleave", RequiredSkill: "one_handed_sword", RequiredLevel: 0, StaminaCost: 22, DamageMult: 1.55, PoiseDamage: 38, ReachMeters: 2.8, BleedChance: 0.25, CooldownSec: 0.95},
	"SLANT":          {ID: "SLANT", Name: "Slant", RequiredSkill: "one_handed_sword", RequiredLevel: 10, StaminaCost: 18, DamageMult: 1.45, PoiseDamage: 28, ReachMeters: 3.5, BleedChance: 0.20, CooldownSec: 2.5},
	"HORIZONTAL_ARC": {ID: "HORIZONTAL_ARC", Name: "Horizontal Arc", RequiredSkill: "one_handed_sword", RequiredLevel: 20, StaminaCost: 24, DamageMult: 1.50, PoiseDamage: 34, ReachMeters: 3.2, BleedChance: 0.22, CooldownSec: 4.0},
	"GUARD_COUNTER":  {ID: "GUARD_COUNTER", Name: "Flash Riposte", RequiredSkill: "parry_poise", RequiredLevel: 30, StaminaCost: 14, DamageMult: 2.05, PoiseDamage: 48, ReachMeters: 3.0, BleedChance: 0.35, CooldownSec: 3.0},
	"SONIC_LEAP":     {ID: "SONIC_LEAP", Name: "Sonic Leap", RequiredSkill: "one_handed_sword", RequiredLevel: 35, StaminaCost: 28, DamageMult: 1.85, PoiseDamage: 42, ReachMeters: 5.5, BleedChance: 0.28, CooldownSec: 6.0},
	"VORPAL_STRIKE":  {ID: "VORPAL_STRIKE", Name: "Vorpal Strike", RequiredSkill: "one_handed_sword", RequiredLevel: 60, StaminaCost: 38, DamageMult: 2.55, PoiseDamage: 72, ReachMeters: 4.8, BleedChance: 0.50, CooldownSec: 9.0},
}

// ResolveWeaponSkillSpec maps an equipped weapon template + requested skill onto its authoritative skill discipline and effective reach.
func ResolveWeaponSkillSpec(skillID, weaponTemplateID string) (spec SwordSkillSpec, activeSkill string, effReach float64, ok bool) {
	spec, ok = SwordSkills[skillID]
	if !ok {
		return spec, "", 0, false
	}
	wepSkill, wepReach := economy.WeaponSkillAndReach(weaponTemplateID)
	activeSkill = spec.RequiredSkill
	if skillID != "GUARD_COUNTER" {
		activeSkill = wepSkill
	}
	effReach = spec.ReachMeters
	if wepSkill == "bow_archery" {
		if wepReach > effReach {
			effReach = wepReach
		}
	} else if wepSkill == "unarmed" {
		if skillID == "BASIC_SLASH" || skillID == "HEAVY_CLEAVE" {
			effReach = wepReach
		}
	} else if wepReach > effReach {
		effReach = wepReach
	}
	spec.RequiredSkill = activeSkill
	spec.ReachMeters = effReach
	return spec, activeSkill, effReach, true
}

// DuelMode governs official 1v1 Combat Challenges.
type DuelMode string

const (
	DuelWoodenYield DuelMode = "WOODEN_YIELD" // Knight Dojo non-lethal training (floors at 1 HP)
	DuelSteelYield  DuelMode = "STEEL_YIELD"  // First-blood / yield at 15% HP
	DuelLethal      DuelMode = "LETHAL"       // True Permadeath duel!
)

// DuelSession tracks an active official 1v1 challenge.
type DuelSession struct {
	CharA     string
	CharB     string
	Mode      DuelMode
	StartedAt time.Time
}

// FighterState tracks transient authoritative parry, guard, and poise-stagger windows.
type FighterState struct {
	ParryOpenedAt time.Time
	Blocking      bool
	StaggerUntil  time.Time
}

// StrikeOutcome is returned to the server broadcast and permadeath/law pipelines.
type StrikeOutcome struct {
	Hit            bool    `json:"hit"`
	Parried        bool    `json:"parried"`
	Blocked        bool    `json:"blocked"`
	PoiseBroken    bool    `json:"poise_broken"`
	DamageDealt    float64 `json:"damage_dealt"`
	BleedApplied   bool    `json:"bleed_applied"`
	NonLethalYield bool    `json:"non_lethal_yield"`
	LethalKill     bool    `json:"lethal_kill"`
}

// Engine resolves server-authoritative melee/ranged hits, 180ms Active Parries, Poise Break,
// Wooden-Weapon Non-Lethal Dojo Sparring, and 1v1 Duel challenges.
type Engine struct {
	mu       sync.RWMutex
	fighters map[string]*FighterState
	duels    map[string]*DuelSession // charID -> active duel
}

// NewEngine creates the authoritative combat resolver.
func NewEngine() *Engine {
	return &Engine{
		fighters: make(map[string]*FighterState),
		duels:    make(map[string]*DuelSession),
	}
}

func (e *Engine) fighterLocked(charID string) *FighterState {
	f := e.fighters[charID]
	if f == nil {
		f = &FighterState{}
		e.fighters[charID] = f
	}
	return f
}

// OpenParryWindow starts the 180ms Active Parry frame for defenderID.
func (e *Engine) OpenParryWindow(defenderID string, now time.Time) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.fighterLocked(defenderID).ParryOpenedAt = now
}

// SetBlocking toggles directional guard stance.
func (e *Engine) SetBlocking(charID string, blocking bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.fighterLocked(charID).Blocking = blocking
}

// StartDuel registers a 1v1 combat challenge between charA and charB.
func (e *Engine) StartDuel(charA, charB string, mode DuelMode, now time.Time) *DuelSession {
	e.mu.Lock()
	defer e.mu.Unlock()
	d := &DuelSession{CharA: charA, CharB: charB, Mode: mode, StartedAt: now}
	e.duels[charA] = d
	e.duels[charB] = d
	return d
}

// ActiveDuel returns the active 1v1 duel between two combatants if present.
func (e *Engine) ActiveDuel(charA, charB string) *DuelSession {
	e.mu.RLock()
	defer e.mu.RUnlock()
	d := e.duels[charA]
	if d != nil && ((d.CharA == charA && d.CharB == charB) || (d.CharA == charB && d.CharB == charA)) {
		return d
	}
	return nil
}

// ConsumeActiveParry returns true and consumes the defender's 180ms Active Parry if currently open.
// Works uniformly for both PvP and PvE monster attacks!
func (e *Engine) ConsumeActiveParry(defenderID string, now time.Time) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	st := e.fighters[defenderID]
	if st == nil || st.ParryOpenedAt.IsZero() {
		return false
	}
	if now.Sub(st.ParryOpenedAt) <= 180*time.Millisecond {
		st.ParryOpenedAt = time.Time{}
		return true
	}
	return false
}

// ComputeIncomingDamage applies directional guard/block and equipped ArmorDefense against monster hits.
func (e *Engine) ComputeIncomingDamage(defender *world.PlayerBody, rawDamage float64, now time.Time) (finalDmg float64, parried bool, blocked bool) {
	if e.ConsumeActiveParry(defender.CharID, now) {
		return 0, true, false
	}
	e.mu.Lock()
	st := e.fighterLocked(defender.CharID)
	isBlocking := st.Blocking && !now.Before(st.StaggerUntil)
	e.mu.Unlock()

	mitigated := rawDamage * (100.0 / (100.0 + math.Max(0, defender.ArmorDefense)*2.2))
	if isBlocking {
		if defender.Stamina >= rawDamage*0.5 {
			defender.Stamina -= rawDamage * 0.5
			return mitigated * 0.25, false, true
		}
		defender.Stamina = 0
		e.mu.Lock()
		e.fighterLocked(defender.CharID).StaggerUntil = now.Add(900 * time.Millisecond)
		e.mu.Unlock()
	}
	return mitigated, false, false
}

// PreparePlayerSkillStrike validates stamina, stagger, and skill mastery for PvE strikes against monsters.
func (e *Engine) PreparePlayerSkillStrike(attacker *world.PlayerBody, skillID string, attackerSkillLevel int, weaponBaseDamage float64, monsterStaggered bool, now time.Time) (spec SwordSkillSpec, dmg float64, err error) {
	spec, dmg, err = e.PreparePlayerWeaponStrike(attacker, skillID, "", attackerSkillLevel, weaponBaseDamage, monsterStaggered, now)
	return spec, dmg, err
}

// PreparePlayerWeaponStrike validates stamina, stagger, and weapon-class mastery for PvE strikes (including 18m Bows, Spears, 2H Greatswords, Daggers & Unarmed).
func (e *Engine) PreparePlayerWeaponStrike(attacker *world.PlayerBody, skillID, weaponTemplateID string, attackerSkillLevel int, weaponBaseDamage float64, monsterStaggered bool, now time.Time) (spec SwordSkillSpec, dmg float64, err error) {
	resolved, _, _, ok := ResolveWeaponSkillSpec(skillID, weaponTemplateID)
	if !ok {
		return spec, 0, errors.New("unknown sword skill: " + skillID)
	}
	spec = resolved
	if attackerSkillLevel < spec.RequiredLevel {
		return spec, 0, errors.New("insufficient mastery level for weapon skill")
	}
	if !attacker.Alive {
		return spec, 0, errors.New("combatant is dead")
	}

	e.mu.Lock()
	attState := e.fighterLocked(attacker.CharID)
	if now.Before(attState.StaggerUntil) {
		e.mu.Unlock()
		return spec, 0, errors.New("attacker is poise-staggered")
	}
	e.mu.Unlock()

	stamCost := spec.StaminaCost * (1.0 - float64(attackerSkillLevel)*0.0025)
	if attacker.Stamina < stamCost {
		return spec, 0, errors.New("insufficient stamina")
	}
	attacker.Stamina -= stamCost

	if weaponBaseDamage <= 0 {
		weaponBaseDamage = 10.0
	}
	dmg = weaponBaseDamage * spec.DamageMult * (1.0 + float64(attackerSkillLevel)*0.0085)
	if monsterStaggered {
		dmg *= 1.45
	}
	return spec, dmg, nil
}

// StaggerFighter applies a brief poise stagger (e.g., when Ashen Knight boss parries a reckless swing!).
func (e *Engine) StaggerFighter(charID string, dur time.Duration, now time.Time) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.fighterLocked(charID).StaggerUntil = now.Add(dur)
}

// ResolvePlayerStrike executes an authoritative melee/Sword-Skill strike (backwards-compatible helper).
func (e *Engine) ResolvePlayerStrike(
	attacker, defender *world.PlayerBody,
	skillID string,
	attackerSkillLevel int,
	weaponBaseDamage float64,
	isWoodenTrainingWeapon bool,
	now time.Time,
) (StrikeOutcome, error) {
	return e.ResolvePlayerWeaponStrike(attacker, defender, skillID, "", attackerSkillLevel, weaponBaseDamage, isWoodenTrainingWeapon, now)
}

// ResolvePlayerWeaponStrike executes an authoritative melee/ranged/Sword-Skill strike from attacker onto defender.
// Honors:
//   - Weapon-class reach (`18m` for bows, `3.4-3.6m` spears, `3.0-3.2m` greatswords, `2.2m` daggers, `2.0m` unarmed)
//   - 180ms Active Parry window -> 0 damage + 1.1s Poise Break stagger on attacker!
//   - Non-lethal Wooden Training Weapons & Yield Duels -> HP floors safely at 1 (or 15% for Steel Yield), ZERO permadeath!
//   - Lethal combat -> reaching 0 HP returns LethalKill=true for atomic Permadeath!
func (e *Engine) ResolvePlayerWeaponStrike(
	attacker, defender *world.PlayerBody,
	skillID string,
	weaponTemplateID string,
	attackerSkillLevel int,
	weaponBaseDamage float64,
	isWoodenTrainingWeapon bool,
	now time.Time,
) (StrikeOutcome, error) {
	spec, _, _, ok := ResolveWeaponSkillSpec(skillID, weaponTemplateID)
	if !ok {
		return StrikeOutcome{}, errors.New("unknown sword skill: " + skillID)
	}
	if attackerSkillLevel < spec.RequiredLevel {
		return StrikeOutcome{}, errors.New("insufficient mastery level for weapon skill")
	}
	if !attacker.Alive || !defender.Alive {
		return StrikeOutcome{}, errors.New("combatant is dead")
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	attState := e.fighterLocked(attacker.CharID)
	defState := e.fighterLocked(defender.CharID)

	if now.Before(attState.StaggerUntil) {
		return StrikeOutcome{}, errors.New("attacker is poise-staggered")
	}
	// Stamina efficiency improves with Mastery (up to -25% stamina cost at Lv 100).
	stamCost := spec.StaminaCost * (1.0 - float64(attackerSkillLevel)*0.0025)
	if attacker.Stamina < stamCost {
		return StrikeOutcome{}, errors.New("insufficient stamina")
	}
	attacker.Stamina -= stamCost

	// Range validation against server positions.
	dist := math.Hypot(defender.X-attacker.X, defender.Z-attacker.Z)
	if dist > spec.ReachMeters+0.6 {
		return StrikeOutcome{Hit: false}, nil
	}

	// 1. Check 180ms Active Parry Window!
	if !defState.ParryOpenedAt.IsZero() && now.Sub(defState.ParryOpenedAt) <= 180*time.Millisecond {
		defState.ParryOpenedAt = time.Time{} // consume parry
		attState.StaggerUntil = now.Add(1100 * time.Millisecond)
		return StrikeOutcome{
			Hit:         true,
			Parried:     true,
			PoiseBroken: true,
			DamageDealt: 0,
		}, nil
	}

	// Base damage scaled organically by Mastery (1.0x at Lv 0 -> 1.85x at Lv 100).
	dmg := weaponBaseDamage * spec.DamageMult * (1.0 + float64(attackerSkillLevel)*0.0085)
	if now.Before(defState.StaggerUntil) {
		dmg *= 1.45 // Punishing Riposte bonus against a poise-broken foe!
	}

	// 2. Check directional Guard/Block.
	blocked := false
	poiseBroken := false
	if defState.Blocking && !now.Before(defState.StaggerUntil) {
		if defender.Stamina >= spec.PoiseDamage*0.55 {
			defender.Stamina -= spec.PoiseDamage * 0.55
			dmg *= 0.25
			blocked = true
		} else {
			// Guard Break!
			defender.Stamina = 0
			defState.StaggerUntil = now.Add(900 * time.Millisecond)
			poiseBroken = true
		}
	}

	// 3. Enforce Non-Lethal Wooden Training Weapon & Yield Duel Protection (0% permadeath!).
	duel := e.duels[attacker.CharID]
	inYieldDuel := duel != nil && ((duel.CharA == defender.CharID || duel.CharB == defender.CharID) && duel.Mode != DuelLethal)
	nonLethal := isWoodenTrainingWeapon || inYieldDuel

	hpFloor := 0.0
	if isWoodenTrainingWeapon || (inYieldDuel && duel.Mode == DuelWoodenYield) {
		hpFloor = 1.0
	} else if inYieldDuel && duel.Mode == DuelSteelYield {
		hpFloor = defender.MaxHP * 0.15
	}

	defender.HP -= dmg
	out := StrikeOutcome{
		Hit:         true,
		Blocked:     blocked,
		PoiseBroken: poiseBroken,
		DamageDealt: dmg,
	}

	if nonLethal {
		if defender.HP <= hpFloor {
			defender.HP = hpFloor
			out.NonLethalYield = true
			if inYieldDuel {
				delete(e.duels, duel.CharA)
				delete(e.duels, duel.CharB)
			}
		}
		return out, nil
	}

	// Lethal combat: sharp steel unblocked heavy hits inflict bleeding wounds!
	if !blocked && spec.BleedChance >= 0.25 {
		defender.BleedRate += 0.9
		out.BleedApplied = true
	}
	if defender.HP <= 0 {
		defender.HP = 0
		defender.Alive = false
		out.LethalKill = true
		if duel != nil {
			delete(e.duels, duel.CharA)
			delete(e.duels, duel.CharB)
		}
	}
	return out, nil
}
