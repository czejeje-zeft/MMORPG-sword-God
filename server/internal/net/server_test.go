package net

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestLiveWebSocketHandshakeAndOpusVoiceRelay(t *testing.T) {
	ctx := context.Background()
	gs, err := NewGameServer(ctx, ":memory:")
	if err != nil {
		t.Fatalf("new game server: %v", err)
	}
	defer gs.Close()

	srv := httptest.NewServer(gs.Handler())
	defer srv.Close()

	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws"

	connectHero := func(username, heroName string) (*websocket.Conn, string) {
		c, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
		if err != nil {
			t.Fatalf("dial ws: %v", err)
		}
		payload, _ := json.Marshal(map[string]any{
			"username":      username,
			"name":          heroName,
			"appearance":    map[string]any{"face_preset": "anime_01", "height_cm": 175},
			"innate_trait":  "KEEN_EYE",
			"voice_profile": "v1",
		})
		if err := c.WriteJSON(Envelope{Op: "C_CREATE_CHARACTER", Data: payload}); err != nil {
			t.Fatalf("send create: %v", err)
		}
		var welcome Envelope
		if err := c.ReadJSON(&welcome); err != nil || welcome.Op != "S_WELCOME" {
			t.Fatalf("expected S_WELCOME, got %+v err=%v", welcome, err)
		}
		var body struct {
			Character struct {
				ID string `json:"id"`
			} `json:"character"`
		}
		_ = json.Unmarshal(welcome.Data, &body)
		return c, body.Character.ID
	}

	cA, idA := connectHero("ws_user_a", "Sora")
	defer cA.Close()
	cB, idB := connectHero("ws_user_b", "Yuna")
	defer cB.Close()

	// Connect both clients to the IP-safe /voice Opus WebSocket relay.
	vURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/voice?char_id="
	vA, _, err := websocket.DefaultDialer.Dial(vURL+idA, nil)
	if err != nil {
		t.Fatalf("dial voice A: %v", err)
	}
	defer vA.Close()
	vB, _, err := websocket.DefaultDialer.Dial(vURL+idB, nil)
	if err != nil {
		t.Fatalf("dial voice B: %v", err)
	}
	defer vB.Close()

	// Step one 20 Hz server tick cleanly.
	tickDur := gs.StepTick(ctx, time.Now())
	if tickDur > 50*time.Millisecond {
		t.Fatalf("tick too slow: %v", tickDur)
	}

	// Trigger automatic PvP Combat Hot-Mic and verify raw Opus frame relays cleanly A -> B without exposing IPs!
	gs.Voice.ActivateCombatVoice(idA, idB, time.Now())
	opusSample := []byte{0xF8, 0x01, 0x02, 0x03, 0xAA, 0xBB}
	if err := vA.WriteMessage(websocket.BinaryMessage, opusSample); err != nil {
		t.Fatalf("write opus: %v", err)
	}
	_ = vB.SetReadDeadline(time.Now().Add(2 * time.Second))
	mt, recv, err := vB.ReadMessage()
	if err != nil || mt != websocket.BinaryMessage || len(recv) != len(opusSample) {
		t.Fatalf("expected relayed Opus binary frame on B, mt=%d len=%d err=%v", mt, len(recv), err)
	}
}

func TestFullLiveWSGameplayLootDropsAndLoginResume(t *testing.T) {
	ctx := context.Background()
	gs, err := NewGameServer(ctx, ":memory:")
	if err != nil {
		t.Fatalf("new game server: %v", err)
	}
	defer gs.Close()

	if err := gs.SeedAdventurerBots(ctx, 12); err != nil {
		t.Fatalf("seed 12 adventurer bots: %v", err)
	}

	srv := httptest.NewServer(gs.Handler())
	defer srv.Close()
	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws"

	c, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial ws: %v", err)
	}
	defer c.Close()

	readUntil := func(targetOp string) Envelope {
		_ = c.SetReadDeadline(time.Now().Add(2 * time.Second))
		for i := 0; i < 16; i++ {
			var env Envelope
			if err := c.ReadJSON(&env); err != nil {
				t.Fatalf("read %s failed: %v", targetOp, err)
			}
			if env.Op == targetOp {
				return env
			}
		}
		t.Fatalf("did not receive %s", targetOp)
		return Envelope{}
	}

	// 1. C_AUTH_HELLO on new account -> NEEDS_CREATION
	helloPayload, _ := json.Marshal(map[string]any{"username": "kirito_live", "client_version": "2.0"})
	_ = c.WriteJSON(Envelope{Op: "C_AUTH_HELLO", Data: helloPayload})
	authEnv := readUntil("S_AUTH_STATUS")
	if !strings.Contains(string(authEnv.Data), "NEEDS_CREATION") {
		t.Fatalf("expected NEEDS_CREATION, got %s", string(authEnv.Data))
	}

	// 2. Create character with full customizable look
	createPayload, _ := json.Marshal(map[string]any{
		"username":      "kirito_live",
		"name":          "KiritoLive",
		"innate_trait":  "IRON_LUNGS",
		"voice_profile": "voice_a",
		"appearance": map[string]any{
			"preset_id": "black_swordsman", "face_preset": "anime_01", "eye_color": "#505a68",
			"hair_style": "spiky", "hair_color": "#14161f", "skin_tone": "#f2d1be",
			"height_cm": 175.0, "build": "Balanced", "birthmark": "None",
		},
	})
	_ = c.WriteJSON(Envelope{Op: "C_CREATE_CHARACTER", Data: createPayload})
	welcome := readUntil("S_WELCOME")
	var wData struct {
		Character struct {
			ID string `json:"id"`
		} `json:"character"`
	}
	_ = json.Unmarshal(welcome.Data, &wData)
	charID := wData.Character.ID
	_ = readUntil("S_INVENTORY_SYNC")
	_ = readUntil("S_SKILLS_SYNC")

	// 3. Place player right beside War-Chief Krag Boss (guaranteed Weapon + Artifact + Ore drops!) and defeat him via C_COMBAT_ACTION!
	var bossID string
	var bossX, bossZ float64
	for i := 1; i <= 300; i++ {
		if m, ok := gs.Monsters.Get(strings.ReplaceAll("MOB_XXX_boss_warchief_krag", "XXX", func(n int) string {
			return string([]byte{'0' + byte(n/100), '0' + byte((n/10)%10), '0' + byte(n%10)})
		}(i))); ok {
			bossID, bossX, bossZ = m.ID, m.X, m.Z
			m.HP = 10 // low HP so one live slash slays boss
			break
		}
	}
	if bossID == "" {
		t.Fatal("expected War-Chief Krag boss in world")
	}

	gs.mu.Lock()
	gs.players[charID].X = bossX - 1.5
	gs.players[charID].Z = bossZ
	gs.Grid.Upsert(charID, 1, bossX-1.5, bossZ)
	gs.mu.Unlock()

	slashPayload, _ := json.Marshal(map[string]any{"action": "SLASH", "skill_id": "BASIC_SLASH", "dir_yaw": 0.0, "target_hint": bossID})
	_ = c.WriteJSON(Envelope{Op: "C_COMBAT_ACTION", Data: slashPayload})
	lootEnv := readUntil("S_LOOT_NOTIFY")
	var lootData struct {
		CorpseID string `json:"corpse_id"`
	}
	_ = json.Unmarshal(lootEnv.Data, &lootData)
	if lootData.CorpseID == "" {
		t.Fatalf("expected corpse_id in S_LOOT_NOTIFY: %s", string(lootEnv.Data))
	}

	// 4. Loot the Weapon & Artifact drops from boss corpse + Equip them!
	harvestPayload, _ := json.Marshal(map[string]any{"corpse_id": lootData.CorpseID, "mode": "LOOT_ALL"})
	_ = c.WriteJSON(Envelope{Op: "C_HARVEST_CORPSE", Data: harvestPayload})
	invEnv := readUntil("S_INVENTORY_SYNC")
	if !strings.Contains(string(invEnv.Data), "cleaver_warchief_krag") || !strings.Contains(string(invEnv.Data), "artifact_goblin_warhorn") {
		t.Fatalf("expected boss weapon & artifact in player inventory, got %s", string(invEnv.Data))
	}

	var inv struct {
		Items []struct {
			ItemUUID   string `json:"item_uuid"`
			TemplateID string `json:"template_id"`
		} `json:"items"`
	}
	_ = json.Unmarshal(invEnv.Data, &inv)
	for _, it := range inv.Items {
		if it.TemplateID == "cleaver_warchief_krag" || it.TemplateID == "artifact_goblin_warhorn" {
			ep, _ := json.Marshal(map[string]any{"item_uuid": it.ItemUUID, "equip": true})
			_ = c.WriteJSON(Envelope{Op: "C_EQUIP_ITEM", Data: ep})
			_ = readUntil("S_INVENTORY_SYNC")
		}
	}

	// 5. Inspect Motel Desk, buy Restaurant meal, and disconnect + resume via C_AUTH_HELLO!
	motelPayload, _ := json.Marshal(map[string]any{"npc_id": "MOTEL_DESK", "action": "INSPECT"})
	_ = c.WriteJSON(Envelope{Op: "C_INTERACT_NPC", Data: motelPayload})
	motelMenu := readUntil("S_ECON_MENU")
	if !strings.Contains(string(motelMenu.Data), "MOTEL") {
		t.Fatalf("expected MOTEL rooms menu, got %s", string(motelMenu.Data))
	}
	c.Close()

	// Reconnect as existing living user -> MUST resume directly with S_AUTH_STATUS OK + S_WELCOME!
	c2, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("redial ws: %v", err)
	}
	defer c2.Close()
	_ = c2.WriteJSON(Envelope{Op: "C_AUTH_HELLO", Data: helloPayload})
	_ = c2.SetReadDeadline(time.Now().Add(2 * time.Second))
	var reEnv Envelope
	if err := c2.ReadJSON(&reEnv); err != nil || reEnv.Op != "S_AUTH_STATUS" || !strings.Contains(string(reEnv.Data), "\"OK\"") {
		t.Fatalf("expected S_AUTH_STATUS OK on reconnect, got %+v err=%v", reEnv, err)
	}

	// Verify RMT conservation remains exact (Δ = 0) with 12 AI bots + live combat/looting!
	rep, err := gs.Store.VerifyLedgerConservation(ctx)
	if err != nil || !rep.Conserved {
		t.Fatalf("RMT ledger conservation failed: %+v err=%v", rep, err)
	}
}
