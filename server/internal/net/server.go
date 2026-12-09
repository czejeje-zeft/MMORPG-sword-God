package net

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/combat"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/economy"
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

func (c *clientSession) sendErr(code, msg string) {
	c.sendJSON("S_ERROR", map[string]any{"code": code, "message": msg})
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

	mu              sync.RWMutex
	players         map[string]*world.PlayerBody
	sessions        map[string]*clientSession
	botDrivers      []*botWaypoint
	gatherCooldowns map[string]time.Time
	gatherSeq       uint64
	tickNum         uint64
	lastTick        time.Duration
	upgrader        websocket.Upgrader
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
		Store:           st,
		Grid:            grid,
		Clock:           clk,
		Society:         soc,
		Monsters:        eco,
		Law:             lawEng,
		Skills:          skEng,
		Combat:          cmbEng,
		Voice:           vRelay,
		players:         make(map[string]*world.PlayerBody, 128),
		sessions:        make(map[string]*clientSession, 128),
		gatherCooldowns: make(map[string]time.Time, 64),
		upgrader:        websocket.Upgrader{CheckOrigin: func(r *http.Request) bool { return true }},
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
	g.stepBotsLocked(dt)
	activeList := make([]*world.PlayerBody, 0, len(g.players))
	posMap := make(map[string]world.Vec3, len(g.players))
	for cid, body := range g.players {
		if g.isBotCharLocked(cid) {
			activeList = append(activeList, body)
			posMap[cid] = world.Vec3{X: body.X, Y: body.Y, Z: body.Z}
			continue
		}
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
			var combatEvents []struct {
				sess *clientSession
				ev   map[string]any
			}
			g.mu.Lock()
			for _, h := range hits {
				p, ok := g.players[h.TargetID]
				if !ok || !p.Alive {
					continue
				}
				finalDmg, parried, blocked := g.Combat.ComputeIncomingDamage(p, h.Damage, now)
				sess := g.sessions[h.TargetID]
				if parried {
					g.Monsters.StaggerMonster(h.MonsterID, 1.2)
					res, _ := g.Skills.AwardPractice(p.CharID, "parry_poise", 24, 15, p.Energy, false)
					if sess != nil {
						combatEvents = append(combatEvents, struct {
							sess *clientSession
							ev   map[string]any
						}{sess, map[string]any{
							"attacker_id": h.MonsterID, "target_id": p.CharID,
							"type": "MONSTER_PARRIED", "damage": 0.0, "parried": true, "poise_broken": true,
						}})
						combatEvents = append(combatEvents, struct {
							sess *clientSession
							ev   map[string]any
						}{sess, map[string]any{"_op": "S_SKILL_UPDATE", "_payload": res}})
					}
					continue
				}
				if blocked && p.Equipment["SECONDARY_WEAPON"] != "" {
					sRes, _ := g.Skills.AwardPractice(p.CharID, "shield_guard", 18, 15, p.Energy, false)
					if sess != nil {
						combatEvents = append(combatEvents, struct {
							sess *clientSession
							ev   map[string]any
						}{sess, map[string]any{"_op": "S_SKILL_UPDATE", "_payload": sRes}})
					}
				}
				p.HP -= finalDmg
				if h.Bleed && !blocked {
					p.BleedRate += 0.8
				}
				lethal := false
				if p.HP <= 0 {
					p.HP = 0
					p.Alive = false
					lethal = true
					g.triggerPermadeathLocked(ctx, p, "Slain by "+h.MonsterName, h.MonsterName, now)
				}
				if sess != nil {
					combatEvents = append(combatEvents, struct {
						sess *clientSession
						ev   map[string]any
					}{sess, map[string]any{
						"attacker_id": h.MonsterID, "target_id": p.CharID,
						"type": "MONSTER_HIT", "damage": finalDmg, "blocked": blocked, "bleed": h.Bleed && !blocked, "lethal": lethal,
					}})
				}
			}
			g.mu.Unlock()
			for _, ce := range combatEvents {
				if op, ok := ce.ev["_op"].(string); ok && op == "S_SKILL_UPDATE" {
					ce.sess.sendJSON("S_SKILL_UPDATE", ce.ev["_payload"])
				} else {
					ce.sess.sendJSON("S_COMBAT_EVENT", ce.ev)
				}
			}
		}
	}

	// 1 Hz 156-NPC Living Society, Closed-Loop Economy, Law Decay, Knight Pursuit, Voice Maintenance & Motel Evictions.
	if tNum%20 == 0 {
		g.Society.Tick(ctx, 1.0, clkSnap)
		g.Law.TickOrangeDecay(ctx, 1.0)
		g.Voice.SweepMaintenance(posMap, now)
		_, _ = g.Store.ProcessMotelEvictions(ctx, now)

		g.mu.Lock()
		kStrikes := g.Society.UpdateKnightPursuit(g.players, g.Law.FlagOf)
		for _, ks := range kStrikes {
			if p, ok := g.players[ks.TargetID]; ok && p.Alive {
				p.HP -= ks.Damage
				if s := g.sessions[ks.TargetID]; s != nil {
					s.sendJSON("S_COMBAT_EVENT", map[string]any{
						"attacker_id": ks.KnightID, "target_id": p.CharID,
						"type": "KNIGHT_EXECUTION", "damage": ks.Damage, "lethal": p.HP <= 0,
					})
				}
				if p.HP <= 0 {
					p.HP = 0
					p.Alive = false
					g.triggerPermadeathLocked(ctx, p, "Executed by Desa Pemula Knight Patrol", ks.KnightName, now)
				}
			}
		}
		g.mu.Unlock()
	}

	// Persist active online players' positions & vitals every 10s cleanly.
	if tNum%200 == 0 {
		g.mu.RLock()
		snapPlayers := make([]*world.PlayerBody, 0, len(g.sessions))
		for cid := range g.sessions {
			if p, ok := g.players[cid]; ok && p.Alive {
				snapPlayers = append(snapPlayers, p)
			}
		}
		g.mu.RUnlock()
		for _, p := range snapPlayers {
			_ = g.Store.SyncCharacterVitals(ctx, p.CharID, p.HP, p.Stamina, p.Energy, p.Hunger, p.Thirst, p.BleedRate, p.Warmth, p.X, p.Y, p.Z, p.Yaw)
		}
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
	title := g.Skills.HighestTitle(body.CharID)
	res, err := g.Store.ExecutePermadeath(ctx, body.CharID, title, cause, killer, biome, body.X, body.Y, body.Z, now)
	if err != nil {
		return
	}
	g.Grid.Remove(body.CharID)
	g.Monsters.RegisterPlayerCorpse(res.CorpseID, body.Name, body.X, body.Y, body.Z)
	delete(g.players, body.CharID)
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

func (g *GameServer) hydrateBodyEquipment(ctx context.Context, body *world.PlayerBody) ([]store.ItemInstance, error) {
	items, err := g.Store.ListOwnedItems(ctx, body.CharID)
	if err != nil {
		return nil, err
	}
	equip := make(map[string]string, 10)
	var atkBonus, defBonus, carryBonus, totalKg float64
	warmCloak := false
	for _, it := range items {
		tpl, ok := economy.Catalog[it.TemplateID]
		if ok {
			totalKg += tpl.WeightKg * float64(it.Quantity)
		} else {
			totalKg += it.WeightKg * float64(it.Quantity)
		}
		if it.ContainerType == "PLAYER_EQUIP" {
			slot := it.EquipSlot
			if slot == "" && ok {
				slot = tpl.EquipSlot
			}
			if slot != "" {
				equip[slot] = it.TemplateID
			}
			if ok {
				atkBonus += tpl.AttackBonus
				defBonus += tpl.DefenseBonus
				carryBonus += tpl.CarryBonusKg
				if tpl.WarmthBonus >= 0.3 {
					warmCloak = true
				}
			}
		}
	}
	if atkBonus < 8 {
		atkBonus = 10
	}

	g.mu.Lock()
	carriedID := body.CarriedCorpse
	if carriedID != "" {
		if c, ok := g.Monsters.GetCorpse(carriedID); ok {
			totalKg += c.WeightKg
		}
	}
	body.Equipment = equip
	body.WeaponDamage = atkBonus
	body.ArmorDefense = defBonus
	body.CarryBonusKg = carryBonus
	body.HasWarmCloak = warmCloak
	body.CarryWeightKg = totalKg
	g.mu.Unlock()
	return items, nil
}

func (g *GameServer) sendInventoryAndSkills(ctx context.Context, sess *clientSession, body *world.PlayerBody) {
	if sess == nil || body == nil {
		return
	}
	items, _ := g.hydrateBodyEquipment(ctx, body)
	purse, _ := g.Store.BalanceOf(ctx, store.PurseAccountID(body.CharID))
	vault, _ := g.Store.BalanceOf(ctx, store.VaultAccountID(body.CharID))

	g.mu.RLock()
	carryKg := body.CarryWeightKg
	maxCarryKg := body.MaxCarryCapacityKg()
	equipCopy := make(map[string]string, len(body.Equipment))
	for k, v := range body.Equipment {
		equipCopy[k] = v
	}
	g.mu.RUnlock()

	sess.sendJSON("S_INVENTORY_SYNC", map[string]any{
		"purse_copper": purse,
		"vault_copper": vault,
		"carry_kg":     carryKg,
		"max_carry_kg": maxCarryKg,
		"equipment":    equipCopy,
		"items":        items,
	})
	skViews, focused, uniques := g.Skills.Snapshot(ctx, body.CharID)
	sess.sendJSON("S_SKILLS_SYNC", map[string]any{
		"skills":        skViews,
		"focus_ids":     focused,
		"unique_skills": uniques,
	})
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
					entry["HP"] = m.HP
					entry["MaxHP"] = m.Spec.MaxHP
					entry["Tier"] = m.Spec.Tier
					entry["ParryActive"] = m.ParryActive
				}
			case world.EntityPlayer:
				if p, ok := g.players[n.ID]; ok {
					entry["Name"] = p.Name
					entry["Flag"] = string(g.Law.FlagOf(n.ID))
					entry["Yaw"] = p.Yaw
					entry["Equipment"] = p.Equipment
					if p.AppearanceJSON != "" {
						entry["Appearance"] = json.RawMessage(p.AppearanceJSON)
					}
				}
			case world.EntityCorpse:
				if c, ok := g.Monsters.GetCorpse(n.ID); ok {
					dropsCount := 0
					for _, d := range c.Drops {
						if !d.Claimed {
							dropsCount++
						}
					}
					entry["Name"] = c.SpeciesName
					entry["Species"] = c.SpeciesID
					entry["SourceType"] = c.SourceType
					entry["WeightKg"] = c.WeightKg
					entry["Butchered"] = c.Butchered
					entry["DropsCount"] = dropsCount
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

	sess := &clientSession{conn: conn}
	var activeCharID string

	for {
		var env Envelope
		if err := conn.ReadJSON(&env); err != nil {
			break
		}
		switch env.Op {
		case "C_AUTH_HELLO":
			var req struct {
				Username      string `json:"username"`
				ClientVersion string `json:"client_version"`
			}
			if err := json.Unmarshal(env.Data, &req); err != nil || strings.TrimSpace(req.Username) == "" {
				sess.sendErr("BAD_AUTH", "username is required")
				continue
			}
			accID, _, err := g.Store.GetOrCreateAccount(r.Context(), strings.TrimSpace(req.Username))
			if err != nil {
				sess.sendErr("AUTH_ERR", err.Error())
				continue
			}
			ch, ok, err := g.Store.GetLivingCharacterByAccount(r.Context(), accID)
			if err != nil {
				sess.sendErr("AUTH_ERR", err.Error())
				continue
			}
			if !ok {
				status := "NEEDS_CREATION"
				msg := "Create your one-time permanent citizen identity."
				if g.Store.HadPreviousDeath(r.Context(), accID) {
					status = "DEAD_PREVIOUS"
					msg = "Your previous character suffered True Permadeath. Begin a new life."
				}
				sess.sendJSON("S_AUTH_STATUS", map[string]any{"status": status, "account_id": accID, "message": msg})
				continue
			}

			_ = g.Store.WakeCharacter(r.Context(), ch.ID)
			_ = g.Skills.LoadCharacter(r.Context(), ch.ID)
			appRaw, _ := json.Marshal(ch.Appearance)
			activeCharID = ch.ID
			sess.charID = ch.ID

			body := &world.PlayerBody{
				CharID: ch.ID, Name: ch.Name, InnateTrait: ch.InnateTrait, AppearanceJSON: string(appRaw),
				X: ch.PosX, Y: ch.PosY, Z: ch.PosZ, Yaw: ch.Yaw,
				HP: ch.HP, MaxHP: ch.MaxHP, Stamina: ch.Stamina, MaxStamina: ch.MaxStamina,
				Energy: ch.Energy, Hunger: ch.Hunger, Thirst: ch.Thirst, BleedRate: ch.BleedRate, Warmth: ch.Warmth, Alive: true,
			}
			_, _ = g.hydrateBodyEquipment(r.Context(), body)
			g.mu.Lock()
			g.players[ch.ID] = body
			g.sessions[ch.ID] = sess
			g.mu.Unlock()
			g.Grid.Upsert(ch.ID, world.EntityPlayer, body.X, body.Z)
			sess.sendJSON("S_AUTH_STATUS", map[string]any{"status": "OK", "account_id": accID})
			sess.sendJSON("S_WELCOME", map[string]any{"character": ch, "equipment": body.Equipment, "world_time": g.Clock.Snapshot()})
			g.sendInventoryAndSkills(r.Context(), sess, body)

		case "C_CREATE_CHARACTER":
			var req struct {
				Username    string               `json:"username"`
				Name        string               `json:"name"`
				Appearance  store.AppearanceSpec `json:"appearance"`
				InnateTrait string               `json:"innate_trait"`
				VoiceProf   string               `json:"voice_profile"`
			}
			if err := json.Unmarshal(env.Data, &req); err != nil {
				sess.sendErr("BAD_PAYLOAD", "invalid creation payload")
				continue
			}
			uname := strings.TrimSpace(req.Username)
			if uname == "" {
				uname = strings.ToLower(strings.TrimSpace(req.Name))
			}
			accID, _, err := g.Store.GetOrCreateAccount(r.Context(), uname)
			if err != nil {
				sess.sendErr("ACCOUNT_ERR", err.Error())
				continue
			}
			ch, err := g.Store.CreateCharacterOnce(r.Context(), accID, strings.TrimSpace(req.Name), req.Appearance, req.InnateTrait, req.VoiceProf, 0, world.SurfaceHeightAt(0, -18), -18)
			if err != nil {
				sess.sendErr("CREATE_FAILED", err.Error())
				continue
			}
			appRaw, _ := json.Marshal(ch.Appearance)
			activeCharID = ch.ID
			sess.charID = ch.ID
			body := &world.PlayerBody{
				CharID: ch.ID, Name: ch.Name, InnateTrait: ch.InnateTrait, AppearanceJSON: string(appRaw),
				X: ch.PosX, Y: ch.PosY, Z: ch.PosZ,
				HP: ch.HP, MaxHP: ch.MaxHP, Stamina: ch.Stamina, MaxStamina: ch.MaxStamina,
				Energy: ch.Energy, Hunger: ch.Hunger, Thirst: ch.Thirst, Warmth: ch.Warmth, Alive: true,
			}
			_, _ = g.hydrateBodyEquipment(r.Context(), body)
			g.mu.Lock()
			g.players[ch.ID] = body
			g.sessions[ch.ID] = sess
			g.mu.Unlock()
			g.Grid.Upsert(ch.ID, world.EntityPlayer, body.X, body.Z)
			sess.sendJSON("S_WELCOME", map[string]any{"character": ch, "equipment": body.Equipment, "world_time": g.Clock.Snapshot()})
			g.sendInventoryAndSkills(r.Context(), sess, body)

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

		case "C_COMBAT_ACTION":
			if activeCharID == "" {
				continue
			}
			var req struct {
				Action     string  `json:"action"`
				SkillID    string  `json:"skill_id"`
				DirYaw     float64 `json:"dir_yaw"`
				TargetHint string  `json:"target_hint"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			g.handleCombatAction(r.Context(), activeCharID, sess, req.Action, req.SkillID, req.DirYaw, req.TargetHint)

		case "C_DUEL_CHALLENGE":
			if activeCharID == "" {
				continue
			}
			var req struct {
				TargetCharID string          `json:"target_char_id"`
				Mode         combat.DuelMode `json:"mode"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			if req.Mode == "" {
				req.Mode = combat.DuelWoodenYield
			}
			g.handleDuelChallenge(activeCharID, sess, req.TargetCharID, req.Mode)

		case "C_HARVEST_CORPSE":
			if activeCharID == "" {
				continue
			}
			var req struct {
				CorpseID string `json:"corpse_id"`
				Mode     string `json:"mode"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			g.handleHarvestCorpse(r.Context(), activeCharID, sess, req.CorpseID, req.Mode)

		case "C_GATHER_RESOURCE":
			if activeCharID == "" {
				continue
			}
			var req struct {
				NodeHint string `json:"node_hint"`
			}
			_ = json.Unmarshal(env.Data, &req)
			g.handleGatherResource(r.Context(), activeCharID, sess, req.NodeHint)

		case "C_EQUIP_ITEM":
			if activeCharID == "" {
				continue
			}
			var req struct {
				ItemUUID string `json:"item_uuid"`
				Equip    bool   `json:"equip"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			g.handleEquipItem(r.Context(), activeCharID, sess, req.ItemUUID, req.Equip)

		case "C_USE_ITEM":
			if activeCharID == "" {
				continue
			}
			var req struct {
				ItemUUID string `json:"item_uuid"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			g.handleUseItem(r.Context(), activeCharID, sess, req.ItemUUID)

		case "C_INTERACT_NPC":
			if activeCharID == "" {
				continue
			}
			var req struct {
				NPCID   string         `json:"npc_id"`
				Action  string         `json:"action"`
				Payload map[string]any `json:"payload"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			g.handleInteractNPC(r.Context(), activeCharID, sess, req.NPCID, req.Action, req.Payload)

		case "C_SAFE_REST":
			if activeCharID == "" {
				continue
			}
			var req struct {
				Mode          string `json:"mode"`
				RoomOrTableID string `json:"room_or_table_id"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			g.handleSafeRest(r.Context(), activeCharID, sess, req.Mode, req.RoomOrTableID)

		case "C_SET_FOCUS_SKILLS":
			if activeCharID == "" {
				continue
			}
			var req struct {
				SkillIDs []string `json:"skill_ids"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			if err := g.Skills.SetFocusSkills(activeCharID, req.SkillIDs); err != nil {
				sess.sendErr("FOCUS_ERR", err.Error())
				continue
			}
			skViews, focused, uniques := g.Skills.Snapshot(r.Context(), activeCharID)
			sess.sendJSON("S_SKILLS_SYNC", map[string]any{"skills": skViews, "focus_ids": focused, "unique_skills": uniques})

		case "C_PARTY_ACTION":
			if activeCharID == "" {
				continue
			}
			var req struct {
				Action       string `json:"action"`
				TargetCharID string `json:"target_char_id"`
			}
			if json.Unmarshal(env.Data, &req) != nil {
				continue
			}
			if req.Action == "INVITE" || req.Action == "ACCEPT" {
				pid := "P_" + activeCharID
				members := []string{activeCharID}
				if req.TargetCharID != "" {
					members = append(members, req.TargetCharID)
				}
				if err := g.Voice.SetParty(pid, members); err == nil {
					g.Law.RecordAssociation(activeCharID, req.TargetCharID)
					sess.sendJSON("S_VOICE_STATE", map[string]any{"channel_id": "PARTY_" + pid, "mode": voice.ModeParty})
				}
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
				if me != nil && tgt != nil {
					if tr, err := g.Voice.RequestToTalk(me.CharID, me.Name, tgt.CharID, world.Vec3{X: me.X, Y: me.Y, Z: me.Z}, world.Vec3{X: tgt.X, Y: tgt.Y, Z: tgt.Z}, tgt.SeatedTableID, time.Now()); err == nil {
						if tgtSess != nil {
							tgtSess.sendJSON("S_TALK_INCOMING", tr)
						} else {
							g.maybeAutoAcceptBotTalk(r.Context(), tr.SessionID, tgt.CharID, sess)
						}
					} else {
						sess.sendErr("TALK_ERR", err.Error())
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

		case "C_TALK_END":
			if activeCharID == "" {
				continue
			}
			var req struct {
				SessionID string `json:"session_id"`
			}
			if json.Unmarshal(env.Data, &req) == nil {
				peers := g.Voice.EndSocialTalk(req.SessionID, activeCharID)
				g.mu.RLock()
				for _, pid := range peers {
					if s, ok := g.sessions[pid]; ok {
						s.sendJSON("S_VOICE_STATE", map[string]any{"mode": ""})
					}
				}
				g.mu.RUnlock()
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

func withinAimCone(attX, attZ, dirYaw, tgtX, tgtZ, halfAngleDeg float64) bool {
	dx := tgtX - attX
	dz := tgtZ - attZ
	dist := math.Hypot(dx, dz)
	if dist < 1.6 {
		return true
	}
	fx := -math.Sin(dirYaw)
	fz := -math.Cos(dirYaw)
	dot := (dx/dist)*fx + (dz/dist)*fz
	cosLim := math.Cos(halfAngleDeg * math.Pi / 180.0)
	return dot >= cosLim
}

func (g *GameServer) handleCombatAction(ctx context.Context, charID string, sess *clientSession, action, skillID string, dirYaw float64, targetHint string) {
	now := time.Now()
	switch action {
	case "PARRY":
		g.Combat.OpenParryWindow(charID, now)
		return
	case "BLOCK":
		g.Combat.SetBlocking(charID, true)
		return
	case "BLOCK_END":
		g.Combat.SetBlocking(charID, false)
		return
	case "DODGE":
		var dodgeEnergy, dodgeX, dodgeZ float64
		var okDodge bool
		g.mu.Lock()
		p := g.players[charID]
		if p != nil && p.Alive && p.Stamina >= 12 {
			p.Stamina -= 12
			nx, nz := world.ClampWorld(p.X-math.Sin(dirYaw)*2.4, p.Z-math.Cos(dirYaw)*2.4)
			if world.CanCrossVillageWall(p.X, p.Z, nx, nz) {
				p.X, p.Z = nx, nz
				p.Y = world.SurfaceHeightAt(nx, nz)
				g.Grid.Upsert(p.CharID, world.EntityPlayer, p.X, p.Z)
			}
			dodgeEnergy, dodgeX, dodgeZ, okDodge = p.Energy, p.X, p.Z, true
		}
		g.mu.Unlock()
		if okDodge {
			res, _ := g.Skills.AwardPractice(charID, "footwork", 16, 15, dodgeEnergy, world.KnightDojoRect.Contains(dodgeX, dodgeZ))
			sess.sendJSON("S_SKILL_UPDATE", res)
		}
		return
	}

	if skillID == "" {
		if action == "HEAVY" {
			skillID = "HEAVY_CLEAVE"
		} else {
			skillID = "BASIC_SLASH"
		}
	}

	g.mu.RLock()
	att := g.players[charID]
	if att == nil || !att.Alive {
		g.mu.RUnlock()
		return
	}
	attX, attZ, attEnergy, wepDmg, attName := att.X, att.Z, att.Energy, att.WeaponDamage, att.Name
	primaryWep := att.Equipment["PRIMARY_WEAPON"]
	isWooden := primaryWep == "sword_wooden_dojo"
	spec, activeSkill, effReach, ok := combat.ResolveWeaponSkillSpec(skillID, primaryWep)
	if !ok {
		skillID = "BASIC_SLASH"
		spec, activeSkill, effReach, _ = combat.ResolveWeaponSkillSpec(skillID, primaryWep)
	}

	coneDeg := 82.0
	if activeSkill == "bow_archery" {
		coneDeg = 38.0
	}
	inDojo := world.KnightDojoRect.Contains(attX, attZ)
	nearby := g.Grid.QueryRadius(attX, attZ, effReach+2.5, 0)

	var tgtPlayer *world.PlayerBody
	var tgtPlayerDist = 1e9
	var tgtMobID string
	var tgtMobDist = 1e9
	for _, n := range nearby {
		if n.ID == charID {
			continue
		}
		d := math.Hypot(n.X-attX, n.Z-attZ)
		if targetHint != "" && n.ID == targetHint {
			if n.Kind == world.EntityPlayer {
				if p, ok := g.players[n.ID]; ok && p.Alive {
					tgtPlayer = p
					tgtPlayerDist = d
					break
				}
			} else if n.Kind == world.EntityMonster {
				tgtMobID = n.ID
				tgtMobDist = d
				break
			}
		}
		if targetHint == "" && !withinAimCone(attX, attZ, dirYaw, n.X, n.Z, coneDeg) {
			continue
		}
		if n.Kind == world.EntityMonster && d < tgtMobDist {
			tgtMobID = n.ID
			tgtMobDist = d
		} else if n.Kind == world.EntityPlayer && d < tgtPlayerDist {
			if p, ok := g.players[n.ID]; ok && p.Alive {
				tFlag := g.Law.FlagOf(p.CharID)
				canHitPlayer := g.Combat.ActiveDuel(charID, p.CharID) != nil ||
					!world.IsInsideVillage(attX, attZ) ||
					inDojo ||
					tFlag == store.FlagRedPlayer ||
					tFlag == store.FlagOrangeAggressor ||
					targetHint == p.CharID
				if canHitPlayer {
					tgtPlayer = p
					tgtPlayerDist = d
				}
			}
		}
	}
	g.mu.RUnlock()

	if wepDmg <= 0 {
		wepDmg = 10.0
	}
	swLv := g.Skills.LevelOf(charID, activeSkill)

	// 1. Resolve PvP / 1v1 Dojo Duel / Bounty Strike if a player target is prioritized
	if tgtPlayer != nil && (tgtMobID == "" || tgtPlayerDist <= tgtMobDist) {
		g.mu.Lock()
		out, err := g.Combat.ResolvePlayerWeaponStrike(att, tgtPlayer, skillID, primaryWep, swLv, wepDmg, isWooden || inDojo, now)
		if err == nil && out.LethalKill {
			g.triggerPermadeathLocked(ctx, tgtPlayer, "Slain in combat by "+attName, attName, now)
		}
		tgtX, tgtZ, tgtCharID, tgtEnergy := tgtPlayer.X, tgtPlayer.Z, tgtPlayer.CharID, tgtPlayer.Energy
		tgtHasShield := tgtPlayer.Equipment["SECONDARY_WEAPON"] != ""
		g.mu.Unlock()
		if err != nil {
			sess.sendErr("COMBAT_ERR", err.Error())
			return
		}
		// Automatic COMBAT_HOT_MIC on lethal PvP or duel hit!
		ch := g.Voice.ActivateCombatVoice(charID, tgtCharID, now)
		sess.sendJSON("S_VOICE_STATE", ch)
		g.mu.RLock()
		tgtSess := g.sessions[tgtCharID]
		allPlayers := make([]*world.PlayerBody, 0, len(g.players))
		for _, p := range g.players {
			allPlayers = append(allPlayers, p)
		}
		g.mu.RUnlock()
		if tgtSess != nil {
			tgtSess.sendJSON("S_VOICE_STATE", ch)
		}

		// Defender parry / shield XP
		if out.Parried {
			pRes, _ := g.Skills.AwardPractice(tgtCharID, "parry_poise", 24, 20, tgtEnergy, inDojo && isWooden)
			if tgtSess != nil {
				tgtSess.sendJSON("S_SKILL_UPDATE", pRes)
			}
		} else if out.Blocked && tgtHasShield {
			sRes, _ := g.Skills.AwardPractice(tgtCharID, "shield_guard", 18, 20, tgtEnergy, inDojo && isWooden)
			if tgtSess != nil {
				tgtSess.sendJSON("S_SKILL_UPDATE", sRes)
			}
		}

		// Witness Perception & Knight Law (if NOT wooden training & NOT yield duel)
		if !isWooden && !inDojo && g.Combat.ActiveDuel(charID, tgtCharID) == nil && out.Hit {
			kind := law.CrimeAssault
			if out.LethalKill {
				kind = law.CrimeMurder
			}
			rep := g.Law.EvaluateViolence(ctx, charID, tgtCharID, false, false, kind, tgtX, tgtZ, g.Clock.Snapshot(), allPlayers)
			if rep.Witnessed {
				sess.sendJSON("S_LAW_ALERT", map[string]any{
					"criminal_id": charID, "flag": rep.NewFlag, "witness_count": rep.WitnessCount, "bounty_copper": rep.BountyAdded,
				})
			}
		}

		res, _ := g.Skills.AwardPractice(charID, activeSkill, 26, 25, attEnergy, inDojo && isWooden)
		sess.sendJSON("S_SKILL_UPDATE", res)
		ev := map[string]any{
			"attacker_id": charID, "target_id": tgtCharID, "type": "PVP_STRIKE",
			"skill_id": skillID, "weapon_skill": activeSkill, "damage": out.DamageDealt, "parried": out.Parried, "blocked": out.Blocked,
			"poise_broken": out.PoiseBroken, "bleed": out.BleedApplied, "lethal": out.LethalKill,
			"x": tgtX, "z": tgtZ,
		}
		sess.sendJSON("S_COMBAT_EVENT", ev)
		if tgtSess != nil {
			tgtSess.sendJSON("S_COMBAT_EVENT", ev)
		}
		return
	}

	// 2. Resolve PvE strike against Monster
	if tgtMobID == "" {
		// Still emit swing miss / Dojo dummy practice!
		if inDojo {
			res, _ := g.Skills.AwardPractice(charID, activeSkill, 18, 15, attEnergy, true)
			sess.sendJSON("S_SKILL_UPDATE", res)
		}
		sess.sendJSON("S_COMBAT_EVENT", map[string]any{"attacker_id": charID, "type": "SWING", "skill_id": skillID, "weapon_skill": activeSkill, "damage": 0.0, "x": attX, "z": attZ})
		return
	}

	mob, ok := g.Monsters.Get(tgtMobID)
	if !ok {
		return
	}
	if tgtMobDist > spec.ReachMeters+1.4 {
		sess.sendJSON("S_COMBAT_EVENT", map[string]any{"attacker_id": charID, "type": "OUT_OF_RANGE", "skill_id": skillID, "damage": 0.0})
		return
	}

	staggered := g.Monsters.IsStaggered(tgtMobID)
	g.mu.Lock()
	_, dmg, err := g.Combat.PreparePlayerWeaponStrike(att, skillID, primaryWep, swLv, wepDmg, staggered, now)
	g.mu.Unlock()
	if err != nil {
		sess.sendErr("COMBAT_ERR", err.Error())
		return
	}

	ignoreParry := skillID == "VORPAL_STRIKE" || skillID == "GUARD_COUNTER" || activeSkill == "bow_archery"
	parriedByBoss, killed, corpse := g.Monsters.ApplyPlayerStrike(tgtMobID, charID, dmg, ignoreParry)
	if parriedByBoss {
		g.Combat.StaggerFighter(charID, 1100*time.Millisecond, now)
		sess.sendJSON("S_COMBAT_EVENT", map[string]any{
			"attacker_id": tgtMobID, "target_id": charID, "type": "BOSS_PARRIED",
			"skill_id": skillID, "damage": 0.0, "parried": true, "poise_broken": true,
			"x": mob.X, "z": mob.Z,
		})
		return
	}

	res, _ := g.Skills.AwardPractice(charID, activeSkill, 22+float64(mob.Spec.Tier)*8.0, mob.Spec.Tier*18, attEnergy, false)
	sess.sendJSON("S_SKILL_UPDATE", res)
	sess.sendJSON("S_COMBAT_EVENT", map[string]any{
		"attacker_id": charID, "target_id": tgtMobID, "target_name": mob.Spec.Name,
		"type": "PVE_STRIKE", "skill_id": skillID, "weapon_skill": activeSkill, "damage": dmg, "lethal": killed,
		"x": mob.X, "z": mob.Z,
	})
	if killed && corpse != nil {
		dropNames := make([]string, 0, len(corpse.Drops))
		for _, d := range corpse.Drops {
			dropNames = append(dropNames, fmt.Sprintf("%s x%d", d.Name, d.Qty))
		}
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{
			"corpse_id": corpse.ID,
			"message":   fmt.Sprintf("Slain %s! Press [G] near body to loot: %s", mob.Spec.Name, strings.Join(dropNames, ", ")),
			"items":     corpse.Drops,
		})
	}
}

func (g *GameServer) handleDuelChallenge(charID string, sess *clientSession, targetID string, mode combat.DuelMode) {
	now := time.Now()
	g.mu.RLock()
	me := g.players[charID]
	if targetID == "" && me != nil {
		best := 1e9
		for id, p := range g.players {
			if id == charID || !p.Alive {
				continue
			}
			d := math.Hypot(p.X-me.X, p.Z-me.Z)
			if d <= 8.0 && d < best {
				best = d
				targetID = id
			}
		}
	}
	tgt := g.players[targetID]
	tgtSess := g.sessions[targetID]
	g.mu.RUnlock()
	if me == nil || tgt == nil {
		sess.sendErr("DUEL_ERR", "no challenger within 8m")
		return
	}
	g.Combat.StartDuel(me.CharID, tgt.CharID, mode, now)
	ch := g.Voice.ActivateCombatVoice(me.CharID, tgt.CharID, now)
	sess.sendJSON("S_VOICE_STATE", ch)
	sess.sendJSON("S_DUEL_INVITE", map[string]any{"from_id": tgt.CharID, "from_name": tgt.Name, "mode": mode, "started": true})
	if tgtSess != nil {
		tgtSess.sendJSON("S_VOICE_STATE", ch)
		tgtSess.sendJSON("S_DUEL_INVITE", map[string]any{"from_id": me.CharID, "from_name": me.Name, "mode": mode, "started": true})
	}
}

func (g *GameServer) handleHarvestCorpse(ctx context.Context, charID string, sess *clientSession, corpseID, mode string) {
	g.mu.RLock()
	body := g.players[charID]
	if body == nil {
		g.mu.RUnlock()
		return
	}
	bx, by, bz, bEnergy, bTrait, carriedID := body.X, body.Y, body.Z, body.Energy, body.InnateTrait, body.CarriedCorpse
	g.mu.RUnlock()

	if mode == "DROP_CARCASS" {
		if carriedID == "" {
			return
		}
		g.Monsters.DropWholeCorpse(carriedID, false, bx, by, bz)
		g.mu.Lock()
		body.CarriedCorpse = ""
		g.mu.Unlock()
		g.sendInventoryAndSkills(ctx, sess, body)
		return
	}

	c, ok := g.Monsters.GetCorpse(corpseID)
	if !ok {
		sess.sendErr("CORPSE_ERR", "corpse or drop container not found")
		return
	}
	if math.Hypot(c.X-bx, c.Z-bz) > 6.5 {
		sess.sendErr("CORPSE_ERR", "move closer to loot corpse")
		return
	}

	switch mode {
	case "INSPECT":
		var coinBal int64
		if c.SourceType == "PLAYER" {
			coinBal, _ = g.Store.BalanceOf(ctx, store.CorpseAccountID(c.ID))
		}
		sess.sendJSON("S_CORPSE_MENU", map[string]any{
			"corpse_id":    c.ID,
			"source_type":  c.SourceType,
			"species_name": c.SpeciesName,
			"weight_kg":    c.WeightKg,
			"freshness":    c.Freshness,
			"butchered":    c.Butchered,
			"drops":        c.Drops,
			"coins_copper": coinBal,
		})

	case "LOOT_ALL":
		if c.SourceType == "PLAYER" {
			moved, coins, err := g.Store.TransferAllCorpseLoot(ctx, c.ID, charID)
			if err != nil {
				sess.sendErr("LOOT_ERR", err.Error())
				return
			}
			sess.sendJSON("S_LOOT_NOTIFY", map[string]any{
				"message": fmt.Sprintf("Looted %d UUIDv7 items & %d Copper from %s", moved, coins, c.SpeciesName),
				"copper":  coins,
			})
			g.sendInventoryAndSkills(ctx, sess, body)
			return
		}
		drops, err := g.Monsters.ClaimCorpseDrops(c.ID)
		if err != nil {
			sess.sendErr("LOOT_ERR", err.Error())
			return
		}
		for _, d := range drops {
			tpl, ok := economy.Catalog[d.TemplateID]
			if !ok {
				continue
			}
			for q := 0; q < d.Qty; q++ {
				// Stackable materials/consumables can hold Quantity; Weapons/Artifacts/Outfits always 1 UUIDv7 each!
				qtyEach := 1
				if tpl.Category == "MATERIAL" || tpl.Category == "ORE" || tpl.Category == "FOOD" {
					qtyEach = d.Qty
					q = d.Qty // single stack insert
				}
				_, _ = g.Store.CreateItemInstance(ctx, store.ItemInstance{
					ItemUUID:      store.NewUUIDv7(),
					TemplateID:    tpl.ID,
					Name:          tpl.Name,
					Category:      tpl.Category,
					OwnerEntityID: charID,
					ContainerType: "PLAYER_BAG",
					Quantity:      qtyEach,
					Durability:    100,
					Freshness:     100,
					QualityGrade:  1.0,
					WeightKg:      tpl.WeightKg,
					CrafterID:     "DROP_" + c.SpeciesID,
				})
			}
		}
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{
			"message": fmt.Sprintf("Looted %d drops from %s!", len(drops), c.SpeciesName),
			"items":   drops,
		})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "FIELD_BUTCHER":
		if c.SourceType != "MONSTER" {
			return
		}
		bLv := g.Skills.LevelOf(charID, "butchery")
		tplID, qty, grade, err := g.Monsters.FieldButcher(c.ID, bLv, bTrait == "STEADY_HANDS")
		if err != nil {
			sess.sendErr("BUTCHER_ERR", err.Error())
			return
		}
		tpl := economy.Catalog[tplID]
		_, _ = g.Store.CreateItemInstance(ctx, store.ItemInstance{
			ItemUUID:      store.NewUUIDv7(),
			TemplateID:    tplID,
			Name:          tpl.Name,
			Category:      tpl.Category,
			OwnerEntityID: charID,
			ContainerType: "PLAYER_BAG",
			Quantity:      qty,
			Durability:    100,
			Freshness:     c.Freshness,
			QualityGrade:  grade,
			WeightKg:      tpl.WeightKg,
			CrafterID:     charID,
		})
		res, _ := g.Skills.AwardPractice(charID, "butchery", 28, 20, bEnergy, false)
		sess.sendJSON("S_SKILL_UPDATE", res)
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{
			"message": fmt.Sprintf("Field-butchered %s: %dx %s (Grade %.2fx)", c.SpeciesName, qty, tpl.Name, grade),
		})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "CARRY_WHOLE":
		if carriedID != "" {
			sess.sendErr("CARRY_ERR", "already hauling a carcass — deliver or drop it first")
			return
		}
		taken, err := g.Monsters.TakeWholeCorpse(c.ID, charID)
		if err != nil {
			sess.sendErr("CARRY_ERR", err.Error())
			return
		}
		g.mu.Lock()
		body.CarriedCorpse = taken.ID
		g.mu.Unlock()
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{
			"message": fmt.Sprintf("Slung %.0f kg %s over shoulders — haul to Village Butcher!", taken.WeightKg, taken.SpeciesName),
		})
		g.sendInventoryAndSkills(ctx, sess, body)
	}
}

func (g *GameServer) handleEquipItem(ctx context.Context, charID string, sess *clientSession, itemUUID string, equip bool) {
	items, err := g.Store.ListOwnedItems(ctx, charID)
	if err != nil {
		return
	}
	var target *store.ItemInstance
	for i := range items {
		if items[i].ItemUUID == itemUUID {
			target = &items[i]
			break
		}
	}
	if target == nil {
		sess.sendErr("EQUIP_ERR", "item not found in bag")
		return
	}
	slot := target.EquipSlot
	if slot == "" {
		if tpl, ok := economy.Catalog[target.TemplateID]; ok {
			slot = tpl.EquipSlot
		}
	}
	if _, err := g.Store.EquipItemAtomic(ctx, charID, itemUUID, slot, equip); err != nil {
		sess.sendErr("EQUIP_ERR", err.Error())
		return
	}
	g.mu.RLock()
	body := g.players[charID]
	g.mu.RUnlock()
	if body != nil {
		g.sendInventoryAndSkills(ctx, sess, body)
	}
}

func (g *GameServer) handleUseItem(ctx context.Context, charID string, sess *clientSession, itemUUID string) {
	it, err := g.Store.ConsumeItemAtomic(ctx, charID, itemUUID)
	if err != nil {
		sess.sendErr("USE_ERR", err.Error())
		return
	}
	tpl, ok := economy.Catalog[it.TemplateID]
	if !ok {
		return
	}
	var curEnergy float64
	g.mu.Lock()
	body := g.players[charID]
	if body != nil && body.Alive {
		body.ConsumeMeal(tpl.HungerRestore, tpl.ThirstRestore, tpl.EnergyRestore, tpl.WarmthRestore)
		if tpl.HPRestore > 0 {
			body.HP = math.Min(body.MaxHP, body.HP+tpl.HPRestore)
		}
		if tpl.StopsBleed {
			body.BleedRate = 0
		}
		curEnergy = body.Energy
	}
	g.mu.Unlock()
	if tpl.StopsBleed {
		skRes, _ := g.Skills.AwardPractice(charID, "first_aid", 20, 15, curEnergy, false)
		sess.sendJSON("S_SKILL_UPDATE", skRes)
	}
	if body != nil {
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Used %s", tpl.Name)})
		g.sendInventoryAndSkills(ctx, sess, body)
	}
}

func (g *GameServer) handleGatherResource(ctx context.Context, charID string, sess *clientSession, nodeHint string) {
	now := time.Now()
	g.mu.Lock()
	body := g.players[charID]
	if body == nil || !body.Alive {
		g.mu.Unlock()
		return
	}
	if nextAt, ok := g.gatherCooldowns[charID]; ok && now.Before(nextAt) {
		rem := time.Until(nextAt).Seconds()
		g.mu.Unlock()
		sess.sendErr("GATHER_CD", fmt.Sprintf("Catching breath — gather ready in %.1fs", rem))
		return
	}
	bx, bz, bEnergy, bTrait := body.X, body.Z, body.Energy, body.InnateTrait
	g.gatherSeq++
	seq := g.gatherSeq
	g.mu.Unlock()

	var itemID, skillID, verb string
	qty := 1
	bonusArtifact := ""

	nearSanctuary := nodeHint == "HERB"
	for _, sc := range world.HerbalSanctuaries {
		if math.Hypot(bx-sc.X, bz-sc.Z) <= 24.0 {
			nearSanctuary = true
			break
		}
	}
	pierCenter := world.MistyLakePierRect.Center()
	nearPierOrRiver := nodeHint == "FISH" ||
		world.IsOnPier(bx, bz) ||
		math.Hypot(bx-pierCenter.X, bz-pierCenter.Z) <= 28.0 ||
		world.BiomeAt(bx, bz) == world.BiomeEmeraldRiver ||
		world.IsInWater(bx, bz)
	nearQuarry := nodeHint == "MINE" ||
		world.BiomeAt(bx, bz) == world.BiomeFoothillRuins ||
		math.Hypot(bx-world.DungeonWarrenEntrance.X, bz-world.DungeonWarrenEntrance.Z) <= 45.0 ||
		math.Hypot(bx-world.DungeonVaultEntrance.X, bz-world.DungeonVaultEntrance.Z) <= 45.0

	switch {
	case nearSanctuary:
		itemID = "crimson_bloodroot"
		skillID = "herbalism"
		verb = "Harvested"
		if g.Skills.LevelOf(charID, "herbalism") >= 40 || bTrait == "KEEN_EYE" {
			qty = 2
		}
	case nearPierOrRiver:
		itemID = "emerald_river_fish"
		skillID = "fishing"
		verb = "Caught"
		if g.Skills.LevelOf(charID, "fishing") >= 25 && seq%8 == 0 {
			bonusArtifact = "artifact_river_tear"
		}
	case nearQuarry:
		itemID = "iron_ore"
		skillID = "endurance"
		verb = "Mined"
		if math.Hypot(bx-world.DungeonVaultEntrance.X, bz-world.DungeonVaultEntrance.Z) <= 45.0 || (g.Skills.LevelOf(charID, "endurance") >= 25 && seq%5 == 0) {
			itemID = "silver_ore"
		}
	default:
		sess.sendErr("GATHER_ERR", "Move to a Herbal Sanctuary, Misty Lake Pier/River, or Foothill Quarry to gather.")
		return
	}

	g.mu.Lock()
	g.gatherCooldowns[charID] = now.Add(6 * time.Second)
	g.mu.Unlock()

	tpl := economy.Catalog[itemID]
	_, err := g.Store.CreateItemInstance(ctx, store.ItemInstance{
		ItemUUID:      store.NewUUIDv7(),
		TemplateID:    tpl.ID,
		Name:          tpl.Name,
		Category:      tpl.Category,
		OwnerEntityID: charID,
		ContainerType: "PLAYER_BAG",
		Quantity:      qty,
		Durability:    100,
		Freshness:     100,
		QualityGrade:  1.0,
		WeightKg:      tpl.WeightKg,
		CrafterID:     "GATHER_" + charID,
	})
	if err != nil {
		sess.sendErr("GATHER_ERR", err.Error())
		return
	}

	msg := fmt.Sprintf("%s %dx %s!", verb, qty, tpl.Name)
	if bonusArtifact != "" {
		if artTpl, ok := economy.Catalog[bonusArtifact]; ok {
			_, _ = g.Store.CreateItemInstance(ctx, store.ItemInstance{
				ItemUUID:      store.NewUUIDv7(),
				TemplateID:    artTpl.ID,
				Name:          artTpl.Name,
				Category:      artTpl.Category,
				OwnerEntityID: charID,
				ContainerType: "PLAYER_BAG",
				Quantity:      1,
				Durability:    100,
				Freshness:     100,
				QualityGrade:  1.15,
				WeightKg:      artTpl.WeightKg,
				CrafterID:     "RELIC_LAKE",
			})
			msg += " + RARE ARTIFACT: " + artTpl.Name + "!"
		}
	}

	skRes, _ := g.Skills.AwardPractice(charID, skillID, 28, 20, bEnergy, false)
	sess.sendJSON("S_SKILL_UPDATE", skRes)
	sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": msg})
	g.sendInventoryAndSkills(ctx, sess, body)
}

func (g *GameServer) handleInteractNPC(ctx context.Context, charID string, sess *clientSession, npcID, action string, payload map[string]any) {
	g.mu.RLock()
	body := g.players[charID]
	if body == nil {
		g.mu.RUnlock()
		return
	}
	bEnergy, bTrait, carriedID := body.Energy, body.InnateTrait, body.CarriedCorpse
	g.mu.RUnlock()
	flag := g.Law.FlagOf(charID)

	// Landmarks: Bounty Board, Hall of the Fallen, Motel Desk & Fallback Stations
	if npcID == "HALL_OF_FALLEN" {
		fallen, _ := g.Store.ListFallen(ctx, 25)
		sess.sendJSON("S_ECON_MENU", map[string]any{
			"npc_id": "HALL_OF_FALLEN", "npc_name": "Hall of the Fallen Memorial", "shop_type": "MONUMENT", "fallen": fallen,
		})
		return
	}
	if npcID == "BOUNTY_BOARD" {
		sess.sendJSON("S_ECON_MENU", map[string]any{
			"npc_id": "BOUNTY_BOARD", "npc_name": "Desa Pemula Bounty Board", "shop_type": "BOUNTIES", "bounties": g.Law.ActiveBounties(),
		})
		return
	}
	if npcID == "MOTEL_DESK" {
		rooms, _ := g.Store.ListMotelRooms(ctx, charID)
		sess.sendJSON("S_ECON_MENU", map[string]any{
			"npc_id": "MOTEL_DESK", "npc_name": "Traveler's Rest Motel Desk", "shop_type": "MOTEL", "rooms": rooms,
		})
		return
	}
	if npcID == "RESTAURANT_TERRACE" {
		if staff := g.Society.ByRole(npc.RoleRestaurantStaff); len(staff) > 0 {
			npcID = staff[0].ID
		}
	} else if npcID == "DOJO_YARD" {
		if drills := g.Society.ByRole(npc.RoleDrillInstructor); len(drills) > 0 {
			npcID = drills[0].ID
		}
	}

	if flag == store.FlagRedPlayer {
		sess.sendErr("EXILED_RED_PLAYER", "Desa Pemula refuses all service to exiled Red Players!")
		return
	}

	res, wallet, items, err := g.Society.InspectNPCMenu(ctx, npcID)
	if err != nil {
		sess.sendErr("NPC_ERR", err.Error())
		return
	}

	switch action {
	case "", "INSPECT":
		menu := map[string]any{
			"npc_id":            res.ID,
			"npc_name":          res.Name,
			"shop_type":         string(res.Role),
			"npc_wallet_copper": wallet,
			"items":             items,
			"recipes":           economy.RecipesForStation(string(res.Role)),
			"carried_corpse":    carriedID,
		}
		if res.Role == npc.RoleMotelStaff {
			rooms, _ := g.Store.ListMotelRooms(ctx, charID)
			menu["rooms"] = rooms
			menu["shop_type"] = "MOTEL"
		} else if res.Role == npc.RoleRestaurantStaff {
			menu["menu_dishes"] = items
			menu["shop_type"] = "RESTAURANT"
		} else if res.Role == npc.RoleAcademyScholar {
			menu["shop_type"] = "ACADEMY"
		} else if res.IsKnight {
			menu["shop_type"] = "DOJO"
			menu["bounties"] = g.Law.ActiveBounties()
		}
		sess.sendJSON("S_ECON_MENU", menu)

	case "BUY":
		tid, _ := payload["template_id"].(string)
		if res.Role == npc.RoleRestaurantStaff && (tid == "hearty_boar_stew" || tid == "spiced_ale_mug") {
			paid, dish, err := g.Society.BuyRestaurantMeal(ctx, charID, tid)
			if err != nil {
				sess.sendErr("BUY_ERR", err.Error())
				return
			}
			g.mu.Lock()
			body.ConsumeMeal(dish.HungerRestore, dish.ThirstRestore, dish.EnergyRestore, dish.WarmthRestore)
			if dish.HPRestore > 0 {
				body.HP = math.Min(body.MaxHP, body.HP+dish.HPRestore)
			}
			curEnergy := body.Energy
			g.mu.Unlock()
			sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Enjoyed %s for %d Copper (Energy %.0f%%)", dish.Name, paid, curEnergy)})
			g.sendInventoryAndSkills(ctx, sess, body)
			return
		}
		paid, bought, err := g.Society.BuyItemFromNPC(ctx, charID, npcID, tid)
		if err != nil {
			sess.sendErr("BUY_ERR", err.Error())
			return
		}
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Bought %s for %d Copper", bought.Name, paid)})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "CRAFT":
		recipeID, _ := payload["recipe_id"].(string)
		recPreview, _ := economy.FindRecipe(recipeID)
		craftLv := g.Skills.LevelOf(charID, recPreview.SkillID)
		crafted, rec, feePaid, err := g.Society.CraftItemAtNPC(ctx, charID, npcID, recipeID, craftLv)
		if err != nil {
			sess.sendErr("CRAFT_ERR", err.Error())
			return
		}
		skRes, _ := g.Skills.AwardPractice(charID, rec.SkillID, 32, 22, bEnergy, false)
		sess.sendJSON("S_SKILL_UPDATE", skRes)
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{
			"message": fmt.Sprintf("Crafted %s (Grade %.2fx) for %d Copper!", crafted.Name, crafted.QualityGrade, feePaid),
		})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "SELL_ITEM":
		uuidStr, _ := payload["item_uuid"].(string)
		bLv := g.Skills.LevelOf(charID, "bartering")
		earned, itemName, err := g.Society.SellItemToNPC(ctx, charID, npcID, uuidStr, bLv, bTrait == "SILVER_TONGUE")
		if err != nil {
			sess.sendErr("SELL_ERR", err.Error())
			return
		}
		skRes, _ := g.Skills.AwardPractice(charID, "bartering", 20, 15, bEnergy, false)
		sess.sendJSON("S_SKILL_UPDATE", skRes)
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Sold %s for %d Copper", itemName, earned), "copper": earned})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "SELL_CARCASS":
		if carriedID == "" {
			sess.sendErr("BUTCHER_ERR", "not hauling any monster carcass")
			return
		}
		c, ok := g.Monsters.GetCorpse(carriedID)
		if !ok {
			g.mu.Lock()
			body.CarriedCorpse = ""
			g.mu.Unlock()
			return
		}
		tplID := c.CorpseTemplate
		if tplID == "" {
			tplID = "boar_corpse_whole"
		}
		bLv := g.Skills.LevelOf(charID, "bartering")
		earned, err := g.Society.SellMonsterCorpseToButcher(ctx, charID, npcID, tplID, c.Freshness, 1.15, bLv, bTrait == "SILVER_TONGUE")
		if err != nil {
			sess.sendErr("BUTCHER_ERR", err.Error())
			return
		}
		g.Monsters.DropWholeCorpse(c.ID, true, 0, 0, 0)
		g.mu.Lock()
		body.CarriedCorpse = ""
		g.mu.Unlock()
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Sold %s carcass to Butcher for %d Copper!", c.SpeciesName, earned), "copper": earned})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "MINT_ORE":
		uuidStr, _ := payload["item_uuid"].(string)
		earned, oreName, err := g.Society.MintOreAtChief(ctx, charID, uuidStr)
		if err != nil {
			sess.sendErr("MINT_ERR", err.Error())
			return
		}
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Smelted %s at Village Mint: received %d Copper!", oreName, earned), "copper": earned})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "RENT_MOTEL":
		roomNum := int(toFloat(payload["room_number"]))
		days := int(toFloat(payload["days"]))
		if days <= 0 {
			days = 1
		}
		cost, err := g.Store.RentMotelRoom(ctx, charID, roomNum, days, time.Now())
		if err != nil {
			sess.sendErr("MOTEL_ERR", err.Error())
			return
		}
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Rented Motel Room #%d (%d day) for %d Copper", roomNum, days, cost)})
		g.sendInventoryAndSkills(ctx, sess, body)

	case "SEMINAR", "DOJO_DRILL":
		skillID, _ := payload["skill_id"].(string)
		if skillID == "" {
			if action == "SEMINAR" {
				skillID = "appraisal"
			} else {
				skillID = "one_handed_sword"
			}
		}
		fee := int64(12)
		dest := store.AccountKnightDojo
		if action == "SEMINAR" {
			fee = 15
			dest = store.AccountAcademy
		}
		if err := g.Store.TransferCopper(ctx, "", store.PurseAccountID(charID), dest, fee, "TUITION", skillID); err != nil {
			sess.sendErr("TUITION_ERR", err.Error())
			return
		}
		skRes, err := g.Skills.AwardPractice(charID, skillID, 120, 15, bEnergy, true)
		if err != nil {
			sess.sendErr("SKILL_ERR", err.Error())
			return
		}
		sess.sendJSON("S_SKILL_UPDATE", skRes)
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Completed safe training in %s (Lv %d)", skillID, skRes.NewLevel)})
		g.sendInventoryAndSkills(ctx, sess, body)
	}
}

func (g *GameServer) handleSafeRest(ctx context.Context, charID string, sess *clientSession, mode, roomOrTable string) {
	g.mu.Lock()
	body := g.players[charID]
	g.mu.Unlock()
	if body == nil {
		return
	}
	switch mode {
	case "MOTEL_SLEEP":
		if err := g.Store.EnterMotelSafeSleep(ctx, charID, time.Now()); err != nil {
			sess.sendErr("SAFE_REST_ERR", err.Error())
			return
		}
		g.mu.Lock()
		body.Energy = 100
		body.Stamina = body.MaxStamina
		body.HP = body.MaxHP
		body.BleedRate = 0
		g.mu.Unlock()
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": "Entered SAFE_SLEEP_MOTEL — Energy 100%, body safely hibernated in locked room."})
	case "RESTAURANT_BREAK":
		until, err := g.Store.EnterRestaurantShortBreak(ctx, charID, time.Now())
		if err != nil {
			sess.sendErr("SAFE_REST_ERR", err.Error())
			return
		}
		g.mu.Lock()
		if roomOrTable == "" {
			roomOrTable = "REST_TABLE_01"
		}
		body.SeatedTableID = roomOrTable
		g.mu.Unlock()
		sess.sendJSON("S_LOOT_NOTIFY", map[string]any{"message": fmt.Sprintf("Seated at Golden Hearth (%s) — Short Break protected until %s", roomOrTable, until.Format("15:04"))})
	case "WAKE":
		_ = g.Store.WakeCharacter(ctx, charID)
		g.mu.Lock()
		body.SeatedTableID = ""
		g.mu.Unlock()
	}
}

func toFloat(v any) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case int:
		return float64(x)
	default:
		return 0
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
