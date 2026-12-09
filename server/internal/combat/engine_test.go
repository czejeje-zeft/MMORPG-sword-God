package combat

import (
	"testing"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

func TestActiveParryPoiseBreakAndWoodenDojoNonLethalSparring(t *testing.T) {
	eng := NewEngine()
	now := time.Now()

	a := &world.PlayerBody{CharID: "p1", X: 0, Z: 0, HP: 100, MaxHP: 100, Stamina: 100, MaxStamina: 100, Energy: 100, Alive: true}
	b := &world.PlayerBody{CharID: "p2", X: 1.8, Z: 0, HP: 100, MaxHP: 100, Stamina: 100, MaxStamina: 100, Energy: 100, Alive: true}

	// 1. Defender opens 180ms Active Parry window 90ms before impact -> 0 damage + Poise Break stagger!
	eng.OpenParryWindow(b.CharID, now)
	out, err := eng.ResolvePlayerStrike(a, b, "BASIC_SLASH", 15, 22, false, now.Add(90*time.Millisecond))
	if err != nil || !out.Parried || !out.PoiseBroken || out.DamageDealt != 0 {
		t.Fatalf("expected clean Active Parry with 0 damage & Poise Break, got %+v err=%v", out, err)
	}

	// Staggered attacker cannot swing during 1.1s stagger window!
	if _, err := eng.ResolvePlayerStrike(a, b, "BASIC_SLASH", 15, 22, false, now.Add(500*time.Millisecond)); err == nil {
		t.Fatal("expected staggered attacker to be blocked from attacking")
	}

	// 2. Knight Training Center Non-Lethal Wooden Weapon Sparring: HP floors safely at 1 (0% permadeath!).
	eng.StartDuel(a.CharID, b.CharID, DuelWoodenYield, now.Add(2*time.Second))
	b.HP = 8.0
	tSpar := now.Add(2500 * time.Millisecond)
	sparOut, err := eng.ResolvePlayerStrike(a, b, "SLANT", 15, 25, true, tSpar)
	if err != nil || !sparOut.NonLethalYield || sparOut.LethalKill || !b.Alive || b.HP != 1.0 {
		t.Fatalf("wooden training sword MUST NOT trigger permadeath: out=%+v hp=%.1f alive=%v err=%v", sparOut, b.HP, b.Alive, err)
	}

	// 3. Lethal steel strike outside Yield duel drops target to 0 HP -> triggers Permadeath flag!
	b.HP = 10.0
	lethalOut, err := eng.ResolvePlayerStrike(a, b, "VORPAL_STRIKE", 65, 35, false, tSpar.Add(2*time.Second))
	if err != nil || !lethalOut.LethalKill || b.Alive {
		t.Fatalf("expected lethal steel strike to trigger permadeath: out=%+v alive=%v err=%v", lethalOut, b.Alive, err)
	}
}

func TestWeaponClassReachAndSkillRouting(t *testing.T) {
	cases := []struct {
		tpl      string
		wantSk   string
		minReach float64
	}{
		{"greatsword_iron_heavy", "two_handed_sword", 3.0},
		{"spear_catacomb_steel", "spear", 3.4},
		{"dagger_shadow", "dagger", 2.0},
		{"bow_heartwood_master", "bow_archery", 18.0},
	}
	for _, tc := range cases {
		_, activeSk, effReach, ok := ResolveWeaponSkillSpec("BASIC_SLASH", tc.tpl)
		if !ok || activeSk != tc.wantSk || effReach < tc.minReach {
			t.Fatalf("weapon %s mapped to (%q, %.1fm, ok=%v), want (%q, >=%.1fm)", tc.tpl, activeSk, effReach, ok, tc.wantSk, tc.minReach)
		}
	}

	eng := NewEngine()
	now := time.Now()
	archer := &world.PlayerBody{CharID: "archer", X: 0, Z: 0, HP: 100, MaxHP: 100, Stamina: 100, MaxStamina: 100, Energy: 100, Alive: true}
	target := &world.PlayerBody{CharID: "target", X: 15.0, Z: 0, HP: 120, MaxHP: 120, Stamina: 100, MaxStamina: 100, Energy: 100, Alive: true}

	// Melee longsword cannot connect at 15.0m range.
	missOut, err := eng.ResolvePlayerWeaponStrike(archer, target, "BASIC_SLASH", "sword_iron_long", 20, 22, false, now)
	if err != nil || missOut.Hit {
		t.Fatalf("expected melee sword miss at 15m, got %+v err=%v", missOut, err)
	}

	// Longbow cleanly connects at 15.0m range!
	bowOut, err := eng.ResolvePlayerWeaponStrike(archer, target, "BASIC_SLASH", "bow_heartwood_master", 20, 22, false, now.Add(500*time.Millisecond))
	if err != nil || !bowOut.Hit || bowOut.DamageDealt <= 0 {
		t.Fatalf("expected longbow hit at 15m, got %+v err=%v", bowOut, err)
	}
}
