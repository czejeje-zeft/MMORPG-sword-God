package law

import (
	"context"
	"errors"
	"math"
	"sync"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/npc"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

// CrimeKind classifies illegal acts monitored by the Witness Perception Engine.
type CrimeKind string

const (
	CrimeAssault    CrimeKind = "ASSAULT"
	CrimeMurder     CrimeKind = "MURDER"
	CrimePickpocket CrimeKind = "PICKPOCKET"
	CrimeNPCHarm    CrimeKind = "NPC_HARM"
)

// CrimeReport summarizes an authoritative witness evaluation & law enforcement response.
type CrimeReport struct {
	Witnessed       bool               `json:"witnessed"`
	WitnessCount    int                `json:"witness_count"`
	KnightWitnesses int                `json:"knight_witnesses"`
	NewFlag         store.CriminalFlag `json:"new_flag"`
	BountyAdded     int64              `json:"bounty_added"`
	KnightsDispatched int              `json:"knights_dispatched"`
}

// Engine enforces Desa Pemula's Witness Perception, Orange/Red Player (PK) flags,
// Village Exile, Knight Squad pursuit, and anti-collusion Treasury Bounties.
type Engine struct {
	mu             sync.RWMutex
	store          *store.Store
	society        *npc.Society
	flags          map[string]store.CriminalFlag
	bounties       map[string]int64
	orangeDecaySec map[string]float64
	recentPartners map[string]map[string]bool // Anti-collusion tracker (party/recent trade partners cannot farm each other's bounties!)
}

// NewEngine initializes the Village Justice & Witness Perception engine.
func NewEngine(st *store.Store, soc *npc.Society) *Engine {
	return &Engine{
		store:          st,
		society:        soc,
		flags:          make(map[string]store.CriminalFlag),
		bounties:       make(map[string]int64),
		orangeDecaySec: make(map[string]float64),
		recentPartners: make(map[string]map[string]bool),
	}
}

// FlagOf returns the live criminal standing of a character.
func (e *Engine) FlagOf(charID string) store.CriminalFlag {
	e.mu.RLock()
	defer e.mu.RUnlock()
	if f, ok := e.flags[charID]; ok {
		return f
	}
	return store.FlagLawful
}

// BountyOf returns the active Treasury Gold/Silver bounty on a Red Player.
func (e *Engine) BountyOf(charID string) int64 {
	e.mu.RLock()
	defer e.mu.RUnlock()
	return e.bounties[charID]
}

// WantedEntry summarizes an active Bounty Board entry.
type WantedEntry struct {
	CharID       string `json:"char_id"`
	Flag         string `json:"flag"`
	BountyCopper int64  `json:"bounty_copper"`
}

// ActiveBounties lists all wanted Orange/Red offenders for the Central Plaza Bounty Board.
func (e *Engine) ActiveBounties() []WantedEntry {
	e.mu.RLock()
	defer e.mu.RUnlock()
	out := make([]WantedEntry, 0, len(e.bounties))
	for cid, b := range e.bounties {
		if b > 0 && e.flags[cid] != store.FlagLawful {
			out = append(out, WantedEntry{CharID: cid, Flag: string(e.flags[cid]), BountyCopper: b})
		}
	}
	return out
}

// TickOrangeDecay cools down ORANGE_AGGRESSOR flags after 15 in-game minutes (75 real seconds) unseen.
func (e *Engine) TickOrangeDecay(ctx context.Context, dtSec float64) {
	e.mu.Lock()
	var cleared []string
	for cid, rem := range e.orangeDecaySec {
		if e.flags[cid] != store.FlagOrangeAggressor {
			delete(e.orangeDecaySec, cid)
			continue
		}
		rem -= dtSec
		if rem <= 0 {
			e.flags[cid] = store.FlagLawful
			delete(e.orangeDecaySec, cid)
			cleared = append(cleared, cid)
		} else {
			e.orangeDecaySec[cid] = rem
		}
	}
	e.mu.Unlock()
	if e.store != nil && e.store.DB() != nil {
		for _, cid := range cleared {
			_, _ = e.store.DB().ExecContext(ctx, `UPDATE characters SET criminal_flag = 'LAWFUL' WHERE id = ?`, cid)
		}
	}
}

// RecordAssociation logs party or recent trade pairs to block fake-friend RMT bounty farming.
func (e *Engine) RecordAssociation(charA, charB string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.recentPartners[charA] == nil {
		e.recentPartners[charA] = make(map[string]bool)
	}
	if e.recentPartners[charB] == nil {
		e.recentPartners[charB] = make(map[string]bool)
	}
	e.recentPartners[charA][charB] = true
	e.recentPartners[charB][charA] = true
}

// EvaluateViolence checks line-of-sight (110° cone + building occlusion) and hearing radius (42m combat / 14m stealth)
// across all 156 living village NPCs and nearby player witnesses.
// Attacking/killing an existing RED_PLAYER is 100% legal and NEVER flags the attacker!
func (e *Engine) EvaluateViolence(ctx context.Context, attackerID, victimID string, victimIsNPC, victimIsChild bool, crime CrimeKind, crimeX, crimeZ float64, clk world.ClockSnapshot, nearbyPlayers []*world.PlayerBody) CrimeReport {
	// Zero-risk law: attacking or killing a Red Player is ALWAYS legal anywhere!
	if !victimIsNPC && e.FlagOf(victimID) == store.FlagRedPlayer {
		return CrimeReport{Witnessed: false, NewFlag: e.FlagOf(attackerID)}
	}

	visRadius := clk.VisibilityMeters // 28m daytime, 14m night
	hearRadius := 42.0
	if crime == CrimePickpocket {
		hearRadius = 12.0
	}

	witnesses := 0
	knightWitnesses := 0

	// 1. Check all 156 NPC citizens (Merchants, Farmers, Children, Elders, Knights).
	for _, r := range e.society.Residents() {
		if r.Activity == npc.ActSleeping {
			continue
		}
		dist := math.Hypot(r.X-crimeX, r.Z-crimeZ)
		if dist > hearRadius {
			continue
		}
		heard := dist <= hearRadius
		seen := false
		if dist <= visRadius && world.HasLineOfSight(r.X, r.Z, crimeX, crimeZ) {
			if withinVisionCone(r.X, r.Z, r.Yaw, crimeX, crimeZ, 110.0) || dist <= 6.0 {
				seen = true
			}
		}
		if seen || (heard && crime != CrimePickpocket) {
			witnesses++
			if r.IsKnight {
				knightWitnesses++
			}
		}
	}

	// 2. Check nearby living player eyewitnesses.
	for _, p := range nearbyPlayers {
		if !p.Alive || p.CharID == attackerID || p.CharID == victimID {
			continue
		}
		dist := math.Hypot(p.X-crimeX, p.Z-crimeZ)
		if dist <= visRadius && world.HasLineOfSight(p.X, p.Z, crimeX, crimeZ) {
			witnesses++
		}
	}

	// Harming a village child inside Desa Pemula triggers instant full-village alarm!
	if victimIsChild && world.IsInsideVillage(crimeX, crimeZ) && witnesses == 0 {
		witnesses = 1
	}

	if witnesses == 0 {
		return CrimeReport{Witnessed: false, NewFlag: e.FlagOf(attackerID)}
	}

	e.mu.Lock()
	curFlag := e.flags[attackerID]
	if curFlag == "" {
		curFlag = store.FlagLawful
	}
	newFlag := curFlag
	var bountyAdd int64

	switch crime {
	case CrimeMurder, CrimeNPCHarm:
		newFlag = store.FlagRedPlayer
		bountyAdd = 400 // 4 Silver base murder bounty
		if victimIsChild {
			bountyAdd = 2500 // 25 Silver extreme bounty
		}
	case CrimeAssault, CrimePickpocket:
		if curFlag == store.FlagLawful {
			newFlag = store.FlagOrangeAggressor
		}
		bountyAdd = 80
	}

	e.flags[attackerID] = newFlag
	e.bounties[attackerID] += bountyAdd
	if newFlag == store.FlagOrangeAggressor {
		e.orangeDecaySec[attackerID] = 75.0
	} else if newFlag == store.FlagRedPlayer {
		delete(e.orangeDecaySec, attackerID)
	}
	e.mu.Unlock()

	// Persist flag & crime record in ACID database.
	if e.store != nil {
		_, _ = e.store.DB().ExecContext(ctx,
			`UPDATE characters SET criminal_flag = ?, bounty_copper = bounty_copper + ? WHERE id = ?`,
			string(newFlag), bountyAdd, attackerID,
		)
		_, _ = e.store.DB().ExecContext(ctx,
			`INSERT INTO crime_records (criminal_char_id, victim_id, crime_type, witness_count, bounty_copper) VALUES (?, ?, ?, ?, ?)`,
			attackerID, victimID, string(crime), witnesses, bountyAdd,
		)
	}

	// Dispatch Knight Squad when crime occurs inside or near Desa Pemula!
	squadSize := 2
	if newFlag == store.FlagRedPlayer {
		squadSize = 5
	}
	dispatched := 0
	if world.IsInsideVillage(crimeX, crimeZ) || knightWitnesses > 0 {
		dispatched = e.society.DispatchKnightsToCrime(attackerID, crimeX, crimeZ, squadSize)
	}

	return CrimeReport{
		Witnessed:         true,
		WitnessCount:      witnesses,
		KnightWitnesses:   knightWitnesses,
		NewFlag:           newFlag,
		BountyAdded:       bountyAdd,
		KnightsDispatched: dispatched,
	}
}

// ClaimRedPlayerBounty pays out the Village Treasury bounty to a lawful bounty hunter who slays a Red Player,
// enforcing strict anti-collusion checks so friends cannot farm RMT bounty silver!
func (e *Engine) ClaimRedPlayerBounty(ctx context.Context, hunterCharID, slainRedCharID string) (int64, error) {
	e.mu.Lock()
	defer e.mu.Unlock()

	if e.flags[slainRedCharID] != store.FlagRedPlayer {
		return 0, errors.New("target was not a Red Player")
	}
	bounty := e.bounties[slainRedCharID]
	if bounty <= 0 {
		return 0, errors.New("no active bounty on target")
	}
	if hunterCharID == slainRedCharID || (e.recentPartners[hunterCharID] != nil && e.recentPartners[hunterCharID][slainRedCharID]) {
		return 0, errors.New("bounty payout denied by anti-collusion rule (recent party/trade association)")
	}

	if err := e.store.TransferCopper(ctx, "", store.AccountVillageTreasury, store.PurseAccountID(hunterCharID), bounty, "BOUNTY", slainRedCharID); err != nil {
		return 0, err
	}
	e.bounties[slainRedCharID] = 0
	return bounty, nil
}

func withinVisionCone(ox, oz, yaw, tx, tz, fovDegrees float64) bool {
	dx := tx - ox
	dz := tz - oz
	targetAngle := math.Atan2(dx, dz)
	diff := math.Atan2(math.Sin(targetAngle-yaw), math.Cos(targetAngle-yaw))
	return math.Abs(diff)*180.0/math.Pi <= fovDegrees*0.5
}
