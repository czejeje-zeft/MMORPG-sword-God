package voice

import (
	"testing"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

func Test3ChannelVoiceConsentRestaurantSeatingAndAutoCombatHotMic(t *testing.T) {
	rel := NewRelay()
	now := time.Now()

	// Scenario 1: Player A is eating at Golden Hearth Restaurant Table #4 -> Player B approaches within 3.5m!
	req, err := rel.RequestToTalk("player_B", "Kenji", "player_A", world.Vec3{X: -150, Z: -120}, world.Vec3{X: -152, Z: -120}, "REST_TABLE_04", now)
	if err != nil || req.Context != ContextRestaurantTable {
		t.Fatalf("expected RESTAURANT_TABLE consent popup, got %+v err=%v", req, err)
	}

	// Before acceptance, B CANNOT transmit voice to A!
	if peers := rel.ResolveOpusRecipients("player_B"); len(peers) != 0 {
		t.Fatalf("voice MUST stay silent until consent accepted, got peers=%v", peers)
	}

	// Player A accepts -> B is assigned Chair 2 at Table 4 and live voice opens immediately!
	ch, err := rel.RespondToTalk(req.SessionID, "player_A", true, now.Add(2*time.Second))
	if err != nil || ch == nil || ch.AssignedSeatID != "REST_TABLE_04_CHAIR_2" {
		t.Fatalf("expected table chair assignment & active voice, got %+v err=%v", ch, err)
	}
	if peers := rel.ResolveOpusRecipients("player_B"); len(peers) != 1 || peers[0] != "player_A" {
		t.Fatalf("expected player_A in B's Opus recipients after accept, got %v", peers)
	}

	// Walking > 15m apart automatically closes the social talk session cleanly.
	rel.SweepMaintenance(map[string]world.Vec3{
		"player_A": {X: -152, Z: -120},
		"player_B": {X: -120, Z: -120}, // 32m away
	}, now.Add(10*time.Second))
	if peers := rel.ResolveOpusRecipients("player_B"); len(peers) != 0 {
		t.Fatalf("expected social voice to close >15m apart, got %v", peers)
	}

	// Scenario 2: Declining triggers a 60s anti-spam cooldown!
	req2, err := rel.RequestToTalk("player_C", "Spammer", "player_A", world.Vec3{X: 0, Z: 0}, world.Vec3{X: 1, Z: 0}, "", now)
	if err != nil {
		t.Fatalf("req2 failed: %v", err)
	}
	_, _ = rel.RespondToTalk(req2.SessionID, "player_A", false, now.Add(1*time.Second))
	if _, err := rel.RequestToTalk("player_C", "Spammer", "player_A", world.Vec3{X: 0, Z: 0}, world.Vec3{X: 1, Z: 0}, "", now.Add(10*time.Second)); err == nil {
		t.Fatal("expected 60s anti-spam decline cooldown to reject immediate re-request")
	}

	// Scenario 3: PvP / 1v1 Combat Challenge AUTOMATICALLY activates COMBAT_HOT_MIC with ZERO popup!
	combatCh := rel.ActivateCombatVoice("player_X", "player_Y", now)
	if combatCh.Mode != ModeCombatHotMic {
		t.Fatalf("expected COMBAT_HOT_MIC channel, got %s", combatCh.Mode)
	}
	if peers := rel.ResolveOpusRecipients("player_X"); len(peers) != 1 || peers[0] != "player_Y" {
		t.Fatalf("expected automatic combat hot-mic between X and Y without consent popup, got %v", peers)
	}
}
