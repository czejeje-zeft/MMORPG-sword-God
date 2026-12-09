package law

import (
	"context"
	"testing"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/npc"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

func TestWitnessPerceptionRedPlayerExileAndAntiCollusionBounty(t *testing.T) {
	ctx := context.Background()
	st, err := store.Open(":memory:")
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer st.Close()

	grid := world.NewSpatialGrid()
	soc, err := npc.NewSociety(ctx, st, grid)
	if err != nil {
		t.Fatalf("seed society: %v", err)
	}
	clk := world.NewClock()
	clk.SetHour(1, 10.0) // Daytime bustling market
	soc.Tick(ctx, 20.0, clk.Snapshot())

	eng := NewEngine(st, soc)

	// Create Killer, Victim, Friend (colluder), and Lawful Bounty Hunter.
	createHero := func(u, n string) string {
		a, _ := st.CreateAccount(ctx, u)
		c, err := st.CreateCharacterOnce(ctx, a, n, store.AppearanceSpec{FacePreset: "f1"}, "KEEN_EYE", "v1", 0, 2, 0)
		if err != nil {
			t.Fatalf("create %s: %v", n, err)
		}
		return c.ID
	}
	killerID := createHero("u_pk", "ShadowPK")
	victimID := createHero("u_vic", "MerchantJoe")
	friendID := createHero("u_pal", "FakeFriend")
	hunterID := createHero("u_bh", "PaladinVex")

	// Position crime right next to an awake Market Vendor in broad daylight!
	vendors := soc.ByRole(npc.RoleMarketVendor)
	cx, cz := vendors[0].X+4.0, vendors[0].Z+4.0

	// 1. Witnessed murder inside Desa Pemula -> flags killer RED_PLAYER & dispatches Knights!
	rep := eng.EvaluateViolence(ctx, killerID, victimID, false, false, CrimeMurder, cx, cz, clk.Snapshot(), nil)
	if !rep.Witnessed || rep.NewFlag != store.FlagRedPlayer || rep.BountyAdded <= 0 {
		t.Fatalf("expected witnessed murder to flag RED_PLAYER with bounty, got %+v", rep)
	}
	if rep.KnightsDispatched == 0 {
		t.Fatalf("expected Knight squad dispatched to village murder, got 0")
	}

	// 2. Lawful Bounty Hunter slaying the Red Player incurs ZERO criminal penalty!
	retaliate := eng.EvaluateViolence(ctx, hunterID, killerID, false, false, CrimeMurder, cx, cz, clk.Snapshot(), nil)
	if retaliate.Witnessed || retaliate.NewFlag != store.FlagLawful {
		t.Fatalf("killing a Red Player must be 100%% penalty-free, got %+v", retaliate)
	}

	// 3. Anti-Collusion Guard: recent party/trade friend CANNOT farm the bounty!
	eng.RecordAssociation(friendID, killerID)
	if _, err := eng.ClaimRedPlayerBounty(ctx, friendID, killerID); err == nil {
		t.Fatal("expected anti-collusion rule to block bounty claim by associate")
	}

	// 4. Genuine Lawful Bounty Hunter claims the Village Treasury bounty cleanly!
	paid, err := eng.ClaimRedPlayerBounty(ctx, hunterID, killerID)
	if err != nil || paid != rep.BountyAdded {
		t.Fatalf("expected lawful bounty payout %d, got %d err=%v", rep.BountyAdded, paid, err)
	}

	cons, err := st.VerifyLedgerConservation(ctx)
	if err != nil || !cons.Conserved {
		t.Fatalf("RMT ledger conservation failed after bounty payout: %+v", cons)
	}
}
