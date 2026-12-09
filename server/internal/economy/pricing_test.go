package economy

import "testing"

func TestDynamicPricingElasticityAndSpoilage(t *testing.T) {
	// Low stock drives prices UP; surplus drives prices DOWN, clamped cleanly within [0.55x, 2.40x].
	scarce := DynamicSellPrice(100, 20, 0, 0.55, 1.0, 0.05)
	balanced := DynamicSellPrice(100, 20, 20, 0.55, 1.0, 0.05)
	surplus := DynamicSellPrice(100, 20, 120, 0.55, 1.0, 0.05)

	if !(scarce > balanced && balanced > surplus) {
		t.Fatalf("expected scarce (%d) > balanced (%d) > surplus (%d)", scarce, balanced, surplus)
	}
	if surplus < 55 || scarce > 260 {
		t.Fatalf("pricing bounds violated: scarce=%d surplus=%d", scarce, surplus)
	}

	// Higher Bartering + Silver Tongue improves buyback offer; rotting freshness lowers it.
	freshOffer := DynamicBuyOffer(100, 80, true, 100.0)
	staleOffer := DynamicBuyOffer(100, 0, false, 40.0)
	if freshOffer <= staleOffer || freshOffer > 85 {
		t.Fatalf("unexpected buyback spread: fresh=%d stale=%d", freshOffer, staleOffer)
	}

	// Raw carcass decays to 0 after 2.5 in-game hours.
	if DecayFreshness(100.0, 2.5, 2.5) != 0.0 {
		t.Fatal("expected carcass freshness to reach 0 after 2.5 in-game hours")
	}
}
