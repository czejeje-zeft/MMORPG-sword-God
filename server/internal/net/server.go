package net

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/combat"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/law"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/monster"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/npc"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/skills"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/voice"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

// Envelope matches proto/protocol.md.
type Envelope struct {
	Op   string          `json:"op"`
	Seq  uint64          `json:"seq,omitempty"`
	Ts   int64           `json:"ts,omitempty"`
	Data json.RawMessage `json:"data,omitempty"`
}

type clientSession struct {
	charID  string
	conn    *websocket.Conn
	voiceWS *websocket.Conn
	sendMu  sync.Mutex
	input   world.MoveInput
}

func (c *clientSession) sendJSON(op string, payload any) {
	raw, err := json.Marshal(payload)
	if err != nil {
		return
	}
	env := Envelope{Op: op, Ts: time.Now().UnixMilli(), Data: raw}
	c.sendMu.Lock()
	defer c.sendMu.Unlock()
	if c.conn != nil {
		_ = c.conn.WriteJSON(env)
	}
}

func (c *clientSession) sendVoiceFrame(opusFrame []byte) {
	c.sendMu.Lock()
	defer c.sendMu.Unlock()
	if c.voiceWS != nil {
		_ = c.voiceWS.WriteMessage(websocket.BinaryMessage, opusFrame)
	}
}

// GameServer unifies all 7 authoritative sub-engines on a 20 Hz simulation loop.
type GameServer struct {
	Store    *store.Store
	Grid     *world.SpatialGrid
	Clock    *world.Clock
	Society  *npc.Society
	Monsters *monster.Ecosystem
	Law      *law.Engine
	Skills   *skills.Engine
	Combat   *combat.Engine
	Voice    *voice.Relay

	mu       sync.RWMutex
	players  map[string]*world.PlayerBody
	sessions map[string]*clientSession
	tickNum  uint64
	lastTick time.Duration
	upgrader websocket.Upgrader
}

// NewGameServer wires all 7 authoritative engines and seeds the 156-NPC living village & 24 monster species.
func NewGameServer(ctx context.Context, dsn string) (*GameServer, error) {
	st, err := store.Open(dsn)
	if err != nil {
		return nil, err
	}
	grid := world.NewSpatialGrid()
	clk := world.NewClock()
	soc, err := npc.NewSociety(ctx, st, grid)
	if err != nil {
		_ = st.Close()
		return nil, err
	}
	eco := monster.NewEcosystem(grid)
	lawEng := law.NewEngine(st, soc)
	skEng := skills.NewEngine(st)
	cmbEng := combat.NewEngine()
	vRelay := voice.NewRelay()

	return &GameServer{
		Store:    st,
		Grid:     grid,
		Clock:    clk,
		Society:  soc,
		Monsters: eco,
		Law:      lawEng,
		Skills:   skEng,
		Combat:   cmbEng,
		Voice:    vRelay,
		players:  make(map[string]*world.PlayerBody, 128),
		sessions: make(map[string]*clientSession, 128),
		upgrader: websocket.Upgrader{CheckOrigin: func(r *http.Request) bool { return true }},
	}, nil
}

// Close releases database resources cleanly.
func (g *GameServer) Close() error {
	return g.Store.Close()
}

// RunLoop runs the authoritative 20 Hz simulation tick until ctx is cancelled.
func (g *GameServer) RunLoop(ctx context.Context) {
	ticker := time.NewTicker(50 * time.Millisecond) // 20 Hz
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			g.StepTick(ctx, now)
		}
	}
}

// StepTick advances all authoritative engines deterministically by 1 tick (50ms).
func (g *GameServer) StepTick(ctx context.Context, now time.Time) time.Duration {
	start := time.Now()
	const dt = 0.05

	g.Clock.Advance(dt)
	clkSnap := g.Clock.Snapshot()

	g.mu.Lock()
	g.tickNum++
	tNum := g.tickNum
	activeList := make([]*world.PlayerBody, 0, len(g.players))
	posMap := make(map[string]world.Vec3, len(g.players))
	for cid, body := range g.players {
		var in world.MoveInput
		if sess, ok := g.sessions[cid]; ok {
			in = sess.input
		}
		died, cause := body.StepSimulation(dt, in, clkSnap, g.Grid)
		if died {
			g.triggerPermadeathLocked(ctx, body, cause, "", now)
		}
		activeList = append(activeList, body)
		posMap[cid] = world.Vec3{X: body.X, Y: body.Y, Z: body.Z}
	}
	g.mu.Unlock()

	// 5 Hz Monster Behavior Tree & ecological attacks (every 4th tick).
	if tNum%4 == 0 {
		hits := g.Monsters.Tick(0.20, activeList, clkSnap)
		if len(hits) > 0 {
			g.mu.Lock()
			for _, h := range hits {
				if p, ok := g.players[h.TargetID]; ok && p.Alive {
					p.HP -= h.Damage
					if h.Bleed {
						p.BleedRate += 0.8
					}
					if p.HP <= 0 {
						p.HP = 0
						p.Alive = false
						g.triggerPermadeathLocked(ctx, p, "Slain by "+h.MonsterName, h.MonsterName, now)
					}
				}
			}
			g.mu.Unlock()
		}
	}

	// 1 Hz 156-NPC Living Society, Closed-Loop Economy, Voice Maintenance & Motel Evictions (every 20th tick).
	if tNum%20 == 0 {
		g.Society.Tick(ctx, 1.0, clkSnap)
		g.Voice.SweepMaintenance(posMap, now)
		_, _ = g.Store.ProcessMotelEvictions(ctx, now)
	}

	// Broadcast 20 Hz Spatial-Filtered Snapshots (120m radius) to connected sessions.
	g.broadcastSnapshots(tNum, clkSnap)

	dur := time.Since(start)
	g.mu.Lock()
	g.lastTick = dur
	g.mu.Unlock()
	return dur
}

func (g *GameServer) triggerPermadeathLocked(ctx context.Context, body *world.PlayerBody, cause, killer string, now time.Time) {
	biome := string(world.BiomeAt(body.X, body.Z))
	res, err := g.Store.ExecutePermadeath(ctx, body.CharID, "Adventurer", cause, killer, biome, body.X, body.Y, body.Z, now)
	if err != nil {
		return
	}
	g.Grid.Remove(body.CharID)
	if sess, ok := g.sessions[body.CharID]; ok {
		sess.sendJSON("S_PERMADEATH", map[string]any{
			"cause_of_death": cause,
			"killer_name":    killer,
			"days_survived":  res.DaysSurvived,
			"monument_id":    res.MonumentID,
			"corpse_id":      res.CorpseID,
		})
	}
}

func (g *GameServer) broadcastSnapshots(tick uint64, clk world.ClockSnapshot) {
	g.mu.RLock()
	defer g.mu.RUnlock()

	for cid, sess := range g.sessions {
		body := g.players[cid]
		if body == nil || sess.conn == nil {
			continue
		}
		nearby := g.Grid.QueryRadius(body.X, body.Z, world.DefaultSyncRadius, 0)
		rich := make([]map[string]any, 0, len(nearby))
		for _, n := range nearby {
			entry := map[string]any{
				"ID":   n.ID,
				"Kind": n.Kind,
				"X":    n.X,
				"Z":    n.Z,
			}
			switch n.Kind {
			case world.EntityNPC:
				if r, ok := g.Society.Get(n.ID); ok {
					entry["Name"] = r.Name
					entry["Role"] = string(r.Role)
					entry["IsChild"] = r.IsChild
					entry["IsKnight"] = r.IsKnight
					entry["Yaw"] = r.Yaw
				}
			case world.EntityMonster:
				if m, ok := g.Monsters.Get(n.ID); ok {
					entry["Name"] = m.Spec.Name
					entry["Species"] = m.Spec.ID
					entry["Yaw"] = m.Yaw
				}
			case world.EntityPlayer:
				if p, ok := g.players[n.ID]; ok {
					entry["Name"] = p.Name
					entry["Flag"] = string(g.Law.FlagOf(n.ID))
					entry["Yaw"] = p.Yaw
				}
			}
			rich = append(rich, entry)
		}
		sess.sendJSON("S_WORLD_SNAPSHOT", map[string]any{
			"tick":         tick,
			"world_time":   clk,
			"self":         body,
			"nearby_count": len(rich),
			"nearby":       rich,
		})
	}
}

// Handler exposes HTTP health, RMT ledger telemetry, WebSocket gameplay (/ws), and IP-safe Opus Voice Relay (/voice).
func (g *GameServer) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"status": "ok", "version": "v2.0"})
	})
	mux.HandleFunc("/metrics", func(w http.ResponseWriter, r *http.Request) {
		rep, _ := g.Store.VerifyLedgerConservation(r.Context())
		g.mu.RLock()
		pCount := len(g.players)
		lastTickMs := float64(g.lastTick.Microseconds()) / 1000.0
		g.mu.RUnlock()

		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"players_online": pCount,
			"npcs_living":    g.Society.Count(),
			"monsters_alive": g.Monsters.Count(),
			"world_clock":    g.Clock.Snapshot(),
			"last_tick_ms":   lastTickMs,
			"rmt_ledger":     rep,
		})
	})
	mux.HandleFunc("/ws", g.handleGameplayWS)
	mux.HandleFunc("/voice", g.handleVoiceWS)
	return mux
}

func (g *GameServer) handleGameplayWS(w http.ResponseWriter, r *http.Request) {
	conn, err := g.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer conn.Close()

	var activeCharID string
	for {
		var env Envelope
		if err := conn.ReadJSON(&env); err != nil {
			break
		}
		switch env.Op {
		case "C_CREATE_CHARACTER":
			var req struct {
				Username    string               `json:"username"`
				Name        string               `json:"name"`
				Appearance  store.AppearanceSpec `json:"appearance"`
				InnateTrait string               `json:"innate_trait"`
				VoiceProf   string               `json:"voice_profile"`
			}
			if err := json.Unmarshal(env.Data, &req); err != nil {
				continue
			}
			accID, err := g.Store.CreateAccount(r.Context(), req.Username)
			if err != nil {
				continue
			}
			ch, err := g.Store.CreateCharacterOnce(r.Context(), accID, req.Name, req.Appearance, req.InnateTrait, req.VoiceProf, 0, world.HeightAt(0, 0), 0)
			if err != nil {
				continue
			}
			activeCharID = ch.ID
			body := &world.PlayerBody{
				CharID: ch.ID, Name: ch.Name, InnateTrait: ch.InnateTrait,
				X: ch.PosX, Y: ch.PosY, Z: ch.PosZ,
				HP: ch.HP, MaxHP: ch.MaxHP, Stamina: ch.Stamina, MaxStamina: ch.MaxStamina,
				Energy: ch.Energy, Hunger: ch.Hunger, Thirst: ch.Thirst, Warmth: ch.Warmth, Alive: true,
			}
			sess := &clientSession{charID: ch.ID, conn: conn}
			g.mu.Lock()
			g.players[ch.ID] = body
			g.sessions[ch.ID] = sess
			g.mu.Unlock()
			g.Grid.Upsert(ch.ID, world.EntityPlayer, body.X, body.Z)
			sess.sendJSON("S_WELCOME", map[string]any{"character": ch, "world_time": g.Clock.Snapshot()})

		case "C_MOVE_INPUT":
			if activeCharID == "" {
				continue
			}
			var in world.MoveInput
			if json.Unmarshal(env.Data, &in) == nil {
				g.mu.Lock()
				if s, ok := g.sessions[activeCharID]; ok {
					s.input = in
				}
				g.mu.Unlock()
			}

		case "C_TALK_REQUEST":
			if activeCharID == "" {
				continue
			}
			var req struct {
				TargetCharID string `json:"target_char_id"`
			}
			if json.Unmarshal(env.Data, &req) == nil {
				g.mu.RLock()
				me := g.players[activeCharID]
				tgt := g.players[req.TargetCharID]
				tgtSess := g.sessions[req.TargetCharID]
				g.mu.RUnlock()
				if me != nil && tgt != nil && tgtSess != nil {
					if tr, err := g.Voice.RequestToTalk(me.CharID, me.Name, tgt.CharID, world.Vec3{X: me.X, Y: me.Y, Z: me.Z}, world.Vec3{X: tgt.X, Y: tgt.Y, Z: tgt.Z}, tgt.SeatedTableID, time.Now()); err == nil {
						tgtSess.sendJSON("S_TALK_INCOMING", tr)
					}
				}
			}

		case "C_TALK_RESPONSE":
			if activeCharID == "" {
				continue
			}
			var req struct {
				SessionID string `json:"session_id"`
				Accept    bool   `json:"accept"`
			}
			if json.Unmarshal(env.Data, &req) == nil {
				if ch, err := g.Voice.RespondToTalk(req.SessionID, activeCharID, req.Accept, time.Now()); err == nil && ch != nil {
					g.mu.RLock()
					for memberID := range ch.Members {
						if s, ok := g.sessions[memberID]; ok {
							s.sendJSON("S_VOICE_STATE", ch)
						}
					}
					g.mu.RUnlock()
				}
			}
		}
	}

	// Hardcore No-Logout Rule: disconnecting outside Motel/Restaurant leaves body DISCONNECTED_VULNERABLE!
	if activeCharID != "" {
		g.mu.Lock()
		if body, ok := g.players[activeCharID]; ok && body.Alive {
			body.VulnerableDisc = true
			_ = g.Store.HandleUnsafeDisconnect(context.Background(), activeCharID, body.X, body.Y, body.Z)
		}
		delete(g.sessions, activeCharID)
		g.mu.Unlock()
		log.Printf("[disconnect] character %s left vulnerable in world (unless in Motel/Restaurant safe rest)", activeCharID)
	}
}

func (g *GameServer) handleVoiceWS(w http.ResponseWriter, r *http.Request) {
	charID := r.URL.Query().Get("char_id")
	if charID == "" {
		http.Error(w, "missing char_id", http.StatusBadRequest)
		return
	}
	conn, err := g.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	defer conn.Close()

	g.mu.Lock()
	if sess, ok := g.sessions[charID]; ok {
		sess.voiceWS = conn
	}
	g.mu.Unlock()

	for {
		mt, opusFrame, err := conn.ReadMessage()
		if err != nil {
			break
		}
		if mt != websocket.BinaryMessage || len(opusFrame) == 0 {
			continue
		}
		// IP-Safe Server Forwarding: route Opus audio ONLY to authorized Party, Accepted Social, or Combat Hot-Mic peers!
		peers := g.Voice.ResolveOpusRecipients(charID)
		g.mu.RLock()
		for _, peerID := range peers {
			if peerSess, ok := g.sessions[peerID]; ok {
				peerSess.sendVoiceFrame(opusFrame)
			}
		}
		g.mu.RUnlock()
	}
}
