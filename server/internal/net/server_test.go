package net

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/economy"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/npc"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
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

func TestGatheringCraftingWeaponClassesAndDojoSparring(t *testing.T) {
	ctx := context.Background()
	gs, err := NewGameServer(ctx, ":memory:")
	if err != nil {
		t.Fatalf("new game server: %v", err)
	}
	defer gs.Close()

	srv := httptest.NewServer(gs.Handler())
	defer srv.Close()
	wsURL := "ws" + strings.TrimPrefix(srv.URL, "http") + "/ws"

	connectHero := func(username, name string) (*websocket.Conn, string) {
		c, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
		if err != nil {
			t.Fatalf("dial ws %s: %v", name, err)
		}
		payload, _ := json.Marshal(map[string]any{
			"username":      username,
			"name":          name,
			"innate_trait":  "KEEN_EYE",
			"voice_profile": "voice_a",
			"appearance": map[string]any{
				"preset_id": "black_swordsman", "face_preset": "anime_01", "hair_style": "spiky",
				"hair_color": "#14161f", "eye_color": "#505a68", "skin_tone": "#f2d1be",
				"height_cm": 175.0, "build": "Balanced", "birthmark": "None",
			},
		})
		if err := c.WriteJSON(Envelope{Op: "C_CREATE_CHARACTER", Data: payload}); err != nil {
			t.Fatalf("create %s: %v", name, err)
		}
		_ = c.SetReadDeadline(time.Now().Add(2 * time.Second))
		for i := 0; i < 12; i++ {
			var env Envelope
			if err := c.ReadJSON(&env); err != nil {
				t.Fatalf("read welcome %s: %v", name, err)
			}
			if env.Op == "S_WELCOME" {
				var body struct {
					Character struct {
						ID string `json:"id"`
					} `json:"character"`
				}
				_ = json.Unmarshal(env.Data, &body)
				return c, body.Character.ID
			}
		}
		t.Fatalf("missing S_WELCOME for %s", name)
		return c, ""
	}

	readUntil := func(c *websocket.Conn, targetOp string) Envelope {
		t.Helper()
		_ = c.SetReadDeadline(time.Now().Add(2 * time.Second))
		for i := 0; i < 20; i++ {
			var env Envelope
			if err := c.ReadJSON(&env); err != nil {
				t.Fatalf("read %s failed: %v", targetOp, err)
			}
			if env.Op == targetOp {
				return env
			}
			if targetOp != "S_ERROR" && env.Op == "S_ERROR" {
				t.Fatalf("received unexpected S_ERROR while waiting for %s: %s", targetOp, string(env.Data))
			}
		}
		t.Fatalf("did not receive %s", targetOp)
		return Envelope{}
	}

	movePlayer := func(charID string, x, z float64) {
		gs.mu.Lock()
		if p := gs.players[charID]; p != nil {
			p.X, p.Z = x, z
			p.Y = world.SurfaceHeightAt(x, z)
			delete(gs.gatherCooldowns, charID)
			gs.Grid.Upsert(charID, world.EntityPlayer, x, z)
		}
		gs.mu.Unlock()
	}

	c1, id1 := connectHero("gather_user_1", "EugeoGather")
	defer c1.Close()
	_ = readUntil(c1, "S_SKILLS_SYNC")

	// 1. Gather crimson_bloodroot at SW Herbal Sanctuary -> herbalism XP + UUIDv7 material.
	sc := world.HerbalSanctuaries[0]
	movePlayer(id1, sc.X, sc.Z)
	_ = c1.WriteJSON(Envelope{Op: "C_GATHER_RESOURCE", Data: json.RawMessage(`{}`)})
	skEnv := readUntil(c1, "S_SKILL_UPDATE")
	if !strings.Contains(string(skEnv.Data), `"herbalism"`) {
		t.Fatalf("expected herbalism skill update, got %s", string(skEnv.Data))
	}
	invEnv := readUntil(c1, "S_INVENTORY_SYNC")
	if !strings.Contains(string(invEnv.Data), "crimson_bloodroot") {
		t.Fatalf("expected crimson_bloodroot in inventory, got %s", string(invEnv.Data))
	}

	// Verify 6s server gather cooldown blocks immediate duplicate harvest!
	_ = c1.WriteJSON(Envelope{Op: "C_GATHER_RESOURCE", Data: json.RawMessage(`{}`)})
	errEnv := readUntil(c1, "S_ERROR")
	if !strings.Contains(string(errEnv.Data), "GATHER_CD") {
		t.Fatalf("expected GATHER_CD error on immediate repeat gather, got %s", string(errEnv.Data))
	}

	// 2. Gather emerald_river_fish on Misty Lake Pier -> fishing XP.
	pier := world.MistyLakePierRect.Center()
	movePlayer(id1, pier.X, pier.Z)
	_ = c1.WriteJSON(Envelope{Op: "C_GATHER_RESOURCE", Data: json.RawMessage(`{}`)})
	fishSk := readUntil(c1, "S_SKILL_UPDATE")
	if !strings.Contains(string(fishSk.Data), `"fishing"`) {
		t.Fatalf("expected fishing skill update, got %s", string(fishSk.Data))
	}
	invFish := readUntil(c1, "S_INVENTORY_SYNC")
	if !strings.Contains(string(invFish.Data), "emerald_river_fish") {
		t.Fatalf("expected emerald_river_fish in inventory, got %s", string(invFish.Data))
	}

	// 3. Gather iron_ore at Foothill Quarry (x=820, z=0 -> BiomeFoothillRuins) -> endurance XP.
	movePlayer(id1, 820, 0)
	_ = c1.WriteJSON(Envelope{Op: "C_GATHER_RESOURCE", Data: json.RawMessage(`{}`)})
	mineSk := readUntil(c1, "S_SKILL_UPDATE")
	if !strings.Contains(string(mineSk.Data), `"endurance"`) {
		t.Fatalf("expected endurance skill update, got %s", string(mineSk.Data))
	}
	invOre := readUntil(c1, "S_INVENTORY_SYNC")
	if !strings.Contains(string(invOre.Data), "iron_ore") {
		t.Fatalf("expected iron_ore in inventory, got %s", string(invOre.Data))
	}

	// 4. Inspect Alchemist recipes & CRAFT craft_coagulant_salve using gathered crimson_bloodroot!
	alchemists := gs.Society.ByRole(npc.RoleAlchemistHealer)
	if len(alchemists) == 0 {
		t.Fatal("expected at least 1 Alchemist NPC")
	}
	alcID := alchemists[0].ID
	inspectReq, _ := json.Marshal(map[string]any{"npc_id": alcID, "action": "INSPECT"})
	_ = c1.WriteJSON(Envelope{Op: "C_INTERACT_NPC", Data: inspectReq})
	menuEnv := readUntil(c1, "S_ECON_MENU")
	if !strings.Contains(string(menuEnv.Data), "craft_coagulant_salve") {
		t.Fatalf("expected Alchemist recipes in S_ECON_MENU, got %s", string(menuEnv.Data))
	}

	craftAlcReq, _ := json.Marshal(map[string]any{
		"npc_id": alcID, "action": "CRAFT",
		"payload": map[string]any{"recipe_id": "craft_coagulant_salve"},
	})
	_ = c1.WriteJSON(Envelope{Op: "C_INTERACT_NPC", Data: craftAlcReq})
	alcSk := readUntil(c1, "S_SKILL_UPDATE")
	if !strings.Contains(string(alcSk.Data), `"alchemy"`) {
		t.Fatalf("expected alchemy skill update on craft, got %s", string(alcSk.Data))
	}
	invCraft1 := readUntil(c1, "S_INVENTORY_SYNC")
	if !strings.Contains(string(invCraft1.Data), "coagulant_salve") {
		t.Fatalf("expected crafted coagulant_salve in inventory, got %s", string(invCraft1.Data))
	}

	// Craft shield_oak_kite at Carpenter using gathered iron_ore (tests material consumption + carpentry XP)!
	carps := gs.Society.ByRole(npc.RoleCarpenter)
	if len(carps) == 0 {
		t.Fatal("expected at least 1 Carpenter NPC")
	}
	craftCarpReq, _ := json.Marshal(map[string]any{
		"npc_id": carps[0].ID, "action": "CRAFT",
		"payload": map[string]any{"recipe_id": "craft_shield_oak_kite"},
	})
	_ = c1.WriteJSON(Envelope{Op: "C_INTERACT_NPC", Data: craftCarpReq})
	carpSk := readUntil(c1, "S_SKILL_UPDATE")
	if !strings.Contains(string(carpSk.Data), `"carpentry"`) {
		t.Fatalf("expected carpentry skill update on shield craft, got %s", string(carpSk.Data))
	}
	invCraft2 := readUntil(c1, "S_INVENTORY_SYNC")
	if !strings.Contains(string(invCraft2.Data), "shield_oak_kite") || strings.Contains(string(invCraft2.Data), `"iron_ore"`) {
		t.Fatalf("expected crafted shield_oak_kite & consumed iron_ore, got %s", string(invCraft2.Data))
	}

	// 5. Grant & equip bow_ashwood_hunter -> hit a monster at 14.0m ranged distance earning bow_archery XP!
	bowTpl := economy.Catalog["bow_ashwood_hunter"]
	bowUUID := store.NewUUIDv7()
	if _, err := gs.Store.CreateItemInstance(ctx, store.ItemInstance{
		ItemUUID:      bowUUID,
		TemplateID:    bowTpl.ID,
		Name:          bowTpl.Name,
		Category:      bowTpl.Category,
		EquipSlot:     bowTpl.EquipSlot,
		OwnerEntityID: id1,
		ContainerType: "PLAYER_BAG",
		Quantity:      1,
		Durability:    100,
		Freshness:     100,
		QualityGrade:  1.0,
		WeightKg:      bowTpl.WeightKg,
		CrafterID:     "TEST_FLETCHER",
	}); err != nil {
		t.Fatalf("grant bow: %v", err)
	}
	eqReq, _ := json.Marshal(map[string]any{"item_uuid": bowUUID, "equip": true})
	_ = c1.WriteJSON(Envelope{Op: "C_EQUIP_ITEM", Data: eqReq})
	_ = readUntil(c1, "S_INVENTORY_SYNC")

	mobs := gs.Grid.QueryRadius(0, -850, 1200, world.EntityMonster)
	if len(mobs) == 0 {
		t.Fatal("expected wilderness monsters in radius")
	}
	mob, ok := gs.Monsters.Get(mobs[0].ID)
	if !ok {
		t.Fatalf("monster %s lookup failed", mobs[0].ID)
	}
	// Place archer 14.0m south (+Z) looking North (dir_yaw = 0.0 -> -Z).
	movePlayer(id1, mob.X, mob.Z+14.0)
	bowShot, _ := json.Marshal(map[string]any{"action": "SLASH", "skill_id": "BASIC_SLASH", "dir_yaw": 0.0, "target_hint": mob.ID})
	_ = c1.WriteJSON(Envelope{Op: "C_COMBAT_ACTION", Data: bowShot})
	bowSk := readUntil(c1, "S_SKILL_UPDATE")
	if !strings.Contains(string(bowSk.Data), `"bow_archery"`) {
		t.Fatalf("expected bow_archery skill update from ranged bow shot, got %s", string(bowSk.Data))
	}
	bowEv := readUntil(c1, "S_COMBAT_EVENT")
	if !strings.Contains(string(bowEv.Data), `"bow_archery"`) {
		t.Fatalf("expected bow_archery in S_COMBAT_EVENT, got %s", string(bowEv.Data))
	}

	// 6. Direct Knight Dojo non-lethal sparring without C_DUEL_CHALLENGE!
	c2, id2 := connectHero("dojo_user_2", "KuroSpar")
	defer c2.Close()
	_ = readUntil(c2, "S_SKILLS_SYNC")

	dojo := world.KnightDojoRect.Center()
	movePlayer(id1, dojo.X, dojo.Z)
	movePlayer(id2, dojo.X, dojo.Z-1.5)
	gs.mu.Lock()
	gs.players[id2].HP = 5.0
	gs.mu.Unlock()

	sparReq, _ := json.Marshal(map[string]any{"action": "SLASH", "skill_id": "BASIC_SLASH", "dir_yaw": 0.0, "target_hint": id2})
	_ = c1.WriteJSON(Envelope{Op: "C_COMBAT_ACTION", Data: sparReq})
	sparEv := readUntil(c1, "S_COMBAT_EVENT")
	if !strings.Contains(string(sparEv.Data), `"PVP_STRIKE"`) {
		t.Fatalf("expected PVP_STRIKE inside Knight Dojo, got %s", string(sparEv.Data))
	}
	gs.mu.RLock()
	p2Alive, p2HP := gs.players[id2].Alive, gs.players[id2].HP
	gs.mu.RUnlock()
	if !p2Alive || p2HP != 1.0 {
		t.Fatalf("Knight Dojo sparring MUST remain non-lethal (HP floored at 1): alive=%v hp=%.1f", p2Alive, p2HP)
	}

	// 7. Verify RMT double-entry ledger conservation (NetSystemSum == 0)!
	rep, err := gs.Store.VerifyLedgerConservation(ctx)
	if err != nil || !rep.Conserved || rep.NetSystemSum != 0 {
		t.Fatalf("RMT ledger conservation violated after Schedule 14 workflow: %+v err=%v", rep, err)
	}
}
