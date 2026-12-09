package store

import (
	"context"
	"fmt"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func openTestStore(t *testing.T) *Store {
	t.Helper()
	s, err := Open(":memory:")
	if err != nil {
		t.Fatalf("open in-memory store: %v", err)
	}
	t.Cleanup(func() { _ = s.Close() })
	return s
}

func TestDoubleEntryLedgerConservation1000Trades(t *testing.T) {
	ctx := context.Background()
	s := openTestStore(t)

	// Mint additional silver ore from Sunken Silver Vault.
	if err := s.MintOreToTreasury(ctx, 25_000, "ORE_SUNKEN_VAULT_001"); err != nil {
		t.Fatalf("mint ore: %v", err)
	}

	// Create 20 player accounts + characters (each receives 50 C stipend from Treasury).
	chars := make([]*CharacterRecord, 20)
	for i := 0; i < 20; i++ {
		accID, err := s.CreateAccount(ctx, fmt.Sprintf("user_%02d", i))
		if err != nil {
			t.Fatalf("create account: %v", err)
		}
		ch, err := s.CreateCharacterOnce(ctx, accID, fmt.Sprintf("Hero_%02d", i), AppearanceSpec{
			FacePreset: "anime_01", EyeColor: "#2e6fd8", HairStyle: "spiky_mid", HairColor: "#1c1c24", HeightCm: 174, Build: "Balanced",
		}, "STEADY_HANDS", "voice_a", 0, 2, 0)
		if err != nil {
			t.Fatalf("create char: %v", err)
		}
		chars[i] = ch
	}

	// Enforce One-Time Character Creation: cannot create a second character while first is alive.
	if _, err := s.CreateCharacterOnce(ctx, chars[0].AccountID, "DuplicateHero", AppearanceSpec{}, "KEEN_EYE", "voice_a", 0, 2, 0); err != ErrAlreadyHasLiving {
		t.Fatalf("expected ErrAlreadyHasLiving, got %v", err)
	}

	// Execute 1,000 rapid player-to-player & village trades.
	for i := 0; i < 1000; i++ {
		from := chars[i%len(chars)]
		to := chars[(i+1)%len(chars)]
		if err := s.TransferCopper(ctx, "", PurseAccountID(from.ID), PurseAccountID(to.ID), 5, "TRADE", fmt.Sprintf("T_%d", i)); err != nil {
			t.Fatalf("trade %d failed: %v", i, err)
		}
	}

	rep, err := s.VerifyLedgerConservation(ctx)
	if err != nil {
		t.Fatalf("verify conservation: %v", err)
	}
	if !rep.Conserved || rep.NetSystemSum != 0 {
		t.Fatalf("RMT LEDGER CONSERVATION BROKEN: %+v", rep)
	}
	expectedMint := GenesisTreasuryCopper + 25_000
	if rep.TotalMintedCopper != expectedMint || rep.TotalCirculatingCopper != expectedMint {
		t.Fatalf("expected exact minted=%d, got %+v", expectedMint, rep)
	}
}

func TestUUIDv7AntiDupeConcurrentTransfer(t *testing.T) {
	ctx := context.Background()
	s := openTestStore(t)

	swordUUID, err := s.CreateItemInstance(ctx, ItemInstance{
		TemplateID:    "blade_silver_fang",
		Name:          "Silver-Edged Alpha Fang Blade",
		Category:      "WEAPON",
		OwnerEntityID: "PLAYER_OWNER",
		ContainerType: "PLAYER_BAG",
		Quantity:      1,
		Durability:    100,
		QualityGrade:  1.65,
		WeightKg:      2.4,
		CrafterID:     "BLACKSMITH_GARRICK",
	})
	if err != nil {
		t.Fatalf("create sword: %v", err)
	}

	// 16 concurrent goroutines attempt to claim/trade the exact same UUIDv7 sword at once!
	var successes atomic.Int32
	var wg sync.WaitGroup
	for i := 0; i < 16; i++ {
		wg.Add(1)
		buyer := fmt.Sprintf("BUYER_%02d", i)
		go func(b string) {
			defer wg.Done()
			if err := s.TransferItemAtomic(ctx, swordUUID, "PLAYER_OWNER", b, "PLAYER_BAG"); err == nil {
				successes.Add(1)
			}
		}(buyer)
	}
	wg.Wait()

	if successes.Load() != 1 {
		t.Fatalf("ANTI-DUPE FAILURE: expected strictly 1 successful transfer, got %d", successes.Load())
	}
}

func TestSafeRestMotelEvictionAndAtomicPermadeath(t *testing.T) {
	ctx := context.Background()
	s := openTestStore(t)

	accID, _ := s.CreateAccount(ctx, "kirito_test")
	ch, err := s.CreateCharacterOnce(ctx, accID, "Kaze", AppearanceSpec{FacePreset: "f2", HeightCm: 172}, "IRON_LUNGS", "v1", 0, 2, 0)
	if err != nil {
		t.Fatalf("create char: %v", err)
	}

	// Fund player with 500 C from Treasury (e.g., bounty/trade) and put 200 C into Vault.
	if err := s.TransferCopper(ctx, "", AccountVillageTreasury, PurseAccountID(ch.ID), 500, "TRADE", "BOAR_CARCASS"); err != nil {
		t.Fatalf("fund purse: %v", err)
	}
	if err := s.TransferCopper(ctx, "", PurseAccountID(ch.ID), VaultAccountID(ch.ID), 200, "VAULT_DEPOSIT", ch.ID); err != nil {
		t.Fatalf("deposit vault: %v", err)
	}

	now := time.Now().UTC()
	// Trying to sleep without renting a Motel room MUST fail.
	if err := s.EnterMotelSafeSleep(ctx, ch.ID, now); err != ErrNoActiveLease {
		t.Fatalf("expected ErrNoActiveLease without room rental, got %v", err)
	}

	// Rent Room 12 for 1 day (100 C: 95 C Motel + 5 C Treasury Tax).
	cost, err := s.RentMotelRoom(ctx, ch.ID, 12, 1, now)
	if err != nil || cost != 100 {
		t.Fatalf("rent motel room failed: cost=%d err=%v", cost, err)
	}
	if err := s.EnterMotelSafeSleep(ctx, ch.ID, now); err != nil {
		t.Fatalf("enter motel safe sleep failed: %v", err)
	}

	// Simulate lease + 6h grace expiring -> Innkeeper evicts tenant to EVICTED_EXPOSED!
	evicted, err := s.ProcessMotelEvictions(ctx, now.Add(31*time.Hour))
	if err != nil || len(evicted) != 1 || evicted[0] != ch.ID {
		t.Fatalf("expected tenant eviction after lease+grace expiry, got %v err=%v", evicted, err)
	}

	// Simulate True Permadeath in Deep Forest!
	res, err := s.ExecutePermadeath(ctx, ch.ID, "Apprentice Swordsman", "Mauled by Shadow Panther", "Shadow Panther", "DEEP_ANCIENT_FOREST", -1220, 8.5, 1180, now.Add(32*time.Hour))
	if err != nil {
		t.Fatalf("execute permadeath failed: %v", err)
	}
	if res.DroppedItems != 4 {
		t.Fatalf("expected 4 starter items dropped onto corpse, got %d", res.DroppedItems)
	}
	if res.DroppedCopper != 250 { // 50 stipend + 500 earned - 200 vault - 100 motel = 250 carried
		t.Fatalf("expected 250 carried copper on corpse, got %d", res.DroppedCopper)
	}
	if res.ForfeitedVault != 200 {
		t.Fatalf("expected 200 vault copper forfeited to Treasury, got %d", res.ForfeitedVault)
	}

	// Corpse now owns the 4 physical items and 250 copper; dead character owns 0 items and 0 copper.
	corpseItems, _ := s.ListOwnedItems(ctx, res.CorpseID)
	if len(corpseItems) != 4 {
		t.Fatalf("expected 4 items on corpse container, got %d", len(corpseItems))
	}
	corpseBal, _ := s.BalanceOf(ctx, CorpseAccountID(res.CorpseID))
	if corpseBal != 250 {
		t.Fatalf("expected 250 copper on corpse wallet, got %d", corpseBal)
	}

	// Hall of the Fallen contains permanent tribute.
	fallen, err := s.ListFallen(ctx, 10)
	if err != nil || len(fallen) != 1 || fallen[0].CharName != "Kaze" {
		t.Fatalf("expected Hall of the Fallen entry for Kaze, got %+v err=%v", fallen, err)
	}

	// Account can now create a brand-new character after permadeath!
	if _, err := s.CreateCharacterOnce(ctx, accID, "Kaze_Reborn", AppearanceSpec{FacePreset: "f5"}, "KEEN_EYE", "v2", 0, 2, 0); err != nil {
		t.Fatalf("expected new character creation allowed after permadeath, got %v", err)
	}

	// Verify mathematical conservation still equals EXACTLY 0 drift after stipend, trades, motel rent, tax, corpse drop & vault forfeit!
	rep, err := s.VerifyLedgerConservation(ctx)
	if err != nil || !rep.Conserved {
		t.Fatalf("ledger conservation failed after permadeath lifecycle: %+v err=%v", rep, err)
	}
}
