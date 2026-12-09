package npc

import (
	"context"
	"testing"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

func Test156NPCSociety24HourCycleAndClosedLoopEconomy(t *testing.T) {
	ctx := context.Background()
	st, err := store.Open(":memory:")
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer st.Close()

	grid := world.NewSpatialGrid()
	soc, err := NewSociety(ctx, st, grid)
	if err != nil {
		t.Fatalf("seed 156 NPCs: %v", err)
	}
	if soc.Count() != 156 {
		t.Fatalf("expected exactly 156 living NPC citizens, got %d", soc.Count())
	}
	kids := soc.ByRole(RoleSchoolChild)
	if len(kids) != 22 {
		t.Fatalf("expected 22 village schoolchildren, got %d", len(kids))
	}

	// Simulate morning 09:00 -> kids MUST be attending Village School!
	clk := world.NewClock()
	clk.SetHour(1, 9.0)
	soc.Tick(ctx, 1.0, clk.Snapshot())
	for _, k := range kids {
		if k.Activity != ActAttendingSch {
			t.Fatalf("expected child %s at school at 09:00, got %s", k.Name, k.Activity)
		}
	}

	// Simulate 12:30 noon -> kids at schoolyard recess play!
	clk.SetHour(1, 12.5)
	soc.Tick(ctx, 1.0, clk.Snapshot())
	if kids[0].Activity != ActRecessPlay {
		t.Fatalf("expected child recess at 12:30, got %s", kids[0].Activity)
	}

	// Simulate 22:30 night -> kids sleeping safely at home!
	clk.SetHour(1, 22.5)
	soc.Tick(ctx, 1.0, clk.Snapshot())
	if kids[0].Activity != ActSleeping {
		t.Fatalf("expected child sleeping home at 22:30, got %s", kids[0].Activity)
	}

	// Simulate full 24-hour production & trade soak + player selling Wild Boar carcass to Butcher + buying Boar Stew!
	accID, _ := st.CreateAccount(ctx, "hunter_01")
	ch, _ := st.CreateCharacterOnce(ctx, accID, "Renji", store.AppearanceSpec{FacePreset: "f1"}, "SILVER_TONGUE", "v1", 0, 2, 0)

	butchers := soc.ByRole(RoleButcher)
	earned, err := soc.SellMonsterCorpseToButcher(ctx, ch.ID, butchers[0].ID, "boar_corpse_whole", 96.0, 1.3, 40, true)
	if err != nil || earned <= 0 {
		t.Fatalf("sell boar corpse to butcher failed: earned=%d err=%v", earned, err)
	}

	for h := 6; h <= 20; h++ {
		clk.SetHour(2, float64(h))
		soc.Tick(ctx, 1.0, clk.Snapshot())
	}

	paid, dish, err := soc.BuyRestaurantMeal(ctx, ch.ID, "hearty_boar_stew")
	if err != nil || paid <= 0 || dish.EnergyRestore <= 0 {
		t.Fatalf("buy restaurant boar stew failed: paid=%d dish=%+v err=%v", paid, dish, err)
	}

	// Verify strict RMT Double-Entry Ledger conservation across all 156 NPC wallets + Treasury + Player!
	rep, err := st.VerifyLedgerConservation(ctx)
	if err != nil || !rep.Conserved {
		t.Fatalf("RMT conservation broken after 24h NPC economy soak: %+v err=%v", rep, err)
	}
}
