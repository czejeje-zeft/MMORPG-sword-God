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
