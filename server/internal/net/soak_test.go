package net

import (
	"context"
	"fmt"
	"math"
	"sort"
	"testing"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/law"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/npc"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

func TestFullWorld100Player156NPC220MonsterSoakAndRMTConservation(t *testing.T) {
	ctx := context.Background()
	gs, err := NewGameServer(ctx, ":memory:")
	if err != nil {
		t.Fatalf("boot server: %v", err)
	}
	defer gs.Close()

	// Seed 100 real concurrent players across Desa Pemula & Wilderness!
	charIDs := make([]string, 100)
	for i := 0; i < 100; i++ {
		accID, err := gs.Store.CreateAccount(ctx, fmt.Sprintf("soak_u_%03d", i))
		if err != nil {
			t.Fatalf("create account %d: %v", i, err)
		}
		ang := float64(i) * (2.0 * math.Pi / 100.0)
		rad := 120.0 + float64(i%5)*160.0
		x, z := math.Cos(ang)*rad, math.Sin(ang)*rad
		ch, err := gs.Store.CreateCharacterOnce(ctx, accID, fmt.Sprintf("Swordsman_%03d", i), store.AppearanceSpec{
			FacePreset: "anime_01", HeightCm: 172,
		}, "IRON_LUNGS", "v1", x, world.HeightAt(x, z), z)
		if err != nil {
			t.Fatalf("create char %d: %v", i, err)
		}
		charIDs[i] = ch.ID
		body := &world.PlayerBody{
			CharID: ch.ID, Name: ch.Name, InnateTrait: ch.InnateTrait,
			X: x, Y: world.HeightAt(x, z), Z: z,
			HP: 100, MaxHP: 100, Stamina: 100, MaxStamina: 100,
			Energy: 95, Hunger: 85, Thirst: 85, Warmth: 100, Alive: true,
		}
		gs.mu.Lock()
		gs.players[ch.ID] = body
		gs.mu.Unlock()
		gs.Grid.Upsert(ch.ID, world.EntityPlayer, x, z)
	}

	// Simulate real cross-system activity: Butcher carcass sales, Restaurant meals, Motel rentals,
	// Restaurant Request-to-Talk, PvP Witness -> Red Player + Auto Combat Voice, and Permadeath!
	now := time.Now().UTC()
	butchers := gs.Society.ByRole(npc.RoleButcher)
	for i := 0; i < 10; i++ {
		if _, err := gs.Society.SellMonsterCorpseToButcher(ctx, charIDs[i], butchers[i%len(butchers)].ID, "boar_corpse_whole", 95, 1.2, 30, false); err != nil {
			t.Fatalf("boar corpse sale %d failed: %v", i, err)
		}
		if _, err := gs.Society.SellMonsterCorpseToButcher(ctx, charIDs[i], butchers[i%len(butchers)].ID, "wolf_corpse_whole", 95, 1.2, 30, false); err != nil {
			t.Fatalf("wolf corpse sale %d failed: %v", i, err)
		}
		_, _, err = gs.Society.BuyRestaurantMeal(ctx, charIDs[i], "hearty_boar_stew")
		if err != nil {
			t.Fatalf("restaurant meal %d failed: %v", i, err)
		}
		if _, err := gs.Store.RentMotelRoom(ctx, charIDs[i], i+1, 1, now); err != nil {
			t.Fatalf("motel rent %d failed: %v", i, err)
		}
	}

	// Witnessed PvP murder in the Market + Auto Combat Hot-Mic + Permadeath of victim!
	gs.Clock.SetHour(1, 11.0)
	gs.Society.Tick(ctx, 1.0, gs.Clock.Snapshot())
	vendors := gs.Society.ByRole(npc.RoleMarketVendor)
	gs.Voice.ActivateCombatVoice(charIDs[20], charIDs[21], now)
	crime := gs.Law.EvaluateViolence(ctx, charIDs[20], charIDs[21], false, false, law.CrimeMurder, vendors[0].X+3, vendors[0].Z+3, gs.Clock.Snapshot(), nil)
	if !crime.Witnessed || crime.NewFlag != store.FlagRedPlayer {
		t.Fatalf("expected witnessed murder -> RED_PLAYER, got %+v", crime)
	}
	if _, err := gs.Store.ExecutePermadeath(ctx, charIDs[21], "Novice", "Murdered in Market", "Swordsman_020", "DESA_PEMULA", vendors[0].X+3, 2.0, vendors[0].Z+3, now); err != nil {
		t.Fatalf("permadeath failed: %v", err)
	}

	// Run 60 full 20 Hz ticks (includes 15x 5Hz monster passes & 3x 1Hz 156-NPC economy/eviction passes).
	durations := make([]time.Duration, 60)
	for i := 0; i < 60; i++ {
		durations[i] = gs.StepTick(ctx, now.Add(time.Duration(i*50)*time.Millisecond))
	}
	sort.Slice(durations, func(i, j int) bool { return durations[i] < durations[j] })
	p50 := durations[len(durations)/2]
	p99 := durations[len(durations)-1]
	t.Logf("FULL-WORLD SOAK (100 Players + %d NPCs + %d Monsters): P50=%v, P99=%v (budget 50ms)",
		gs.Society.Count(), gs.Monsters.Count(), p50, p99)

	// Verify exact RMT Double-Entry Ledger conservation across the entire server!
	rep, err := gs.Store.VerifyLedgerConservation(ctx)
	if err != nil || !rep.Conserved || rep.NetSystemSum != 0 {
		t.Fatalf("RMT LEDGER CONSERVATION VIOLATION: %+v err=%v", rep, err)
	}
	t.Logf("RMT DOUBLE-ENTRY LEDGER VERIFIED: minted=%d, circulating=%d, entries=%d, net_sum=%d",
		rep.TotalMintedCopper, rep.TotalCirculatingCopper, rep.TotalLedgerEntries, rep.NetSystemSum)
}
