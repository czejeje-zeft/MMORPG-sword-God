package voice

import (
	"errors"
	"fmt"
	"math"
	"sync"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

// ChannelMode defines the 3 contextual voice channels from Volume 4.
type ChannelMode string

const (
	ModeParty        ChannelMode = "PARTY"
	ModeSocialTalk   ChannelMode = "SOCIAL"         // Universal Open-World "Request to Talk" (Restaurant & everywhere!)
	ModeCombatHotMic ChannelMode = "COMBAT_HOT_MIC" // Automatic PvP & 1v1 Duel voice override (NO popup needed!)
)

// TalkContext informs the client UI whether to animate pulling up a Restaurant table chair.
type TalkContext string

const (
	ContextOpenWorld       TalkContext = "OPEN_WORLD"
	ContextRestaurantTable TalkContext = "RESTAURANT_TABLE"
)

// TalkRequest represents a pending open-world consent popup sent to target player.
type TalkRequest struct {
	SessionID     string      `json:"session_id"`
	FromCharID    string      `json:"from_id"`
	FromName      string      `json:"from_name"`
	TargetCharID  string      `json:"target_id"`
	Context       TalkContext `json:"context"`
	TableID       string      `json:"table_id,omitempty"`
	CreatedAt     time.Time   `json:"created_at"`
	ExpiresAt     time.Time   `json:"expires_at"`
}

// ActiveChannel represents a live server-relayed Opus audio bridge (zero P2P IP exposure!).
type ActiveChannel struct {
	ChannelID      string          `json:"channel_id"`
	Mode           ChannelMode     `json:"mode"`
	Members        map[string]bool `json:"members"`
	AssignedSeatID string          `json:"seat_id,omitempty"`
	ExpiresAt      *time.Time      `json:"expires_at,omitempty"`
}

// Relay enforces all 3 voice channels, Restaurant table seating, 60-second anti-spam decline cooldowns,
// 15-meter social walk-away auto-close, and IP-safe Opus frame recipient routing.
type Relay struct {
	mu               sync.RWMutex
	parties          map[string]string         // charID -> partyID
	partyChannels    map[string]*ActiveChannel // partyID -> channel
	pendingRequests  map[string]*TalkRequest   // sessionID -> pending popup
	socialChannels   map[string]*ActiveChannel // channelID -> open-world talk channel
	combatChannels   map[string]*ActiveChannel // channelID -> automatic PvP / 1v1 hot-mic channel
	declineCooldowns map[string]time.Time      // "from|target" -> cooldown expiry (60s)
	blockedPairs     map[string]bool           // "blocker|blocked" -> true
	tableSeatSeq     map[string]int            // tableID -> next chair seat index (1..4)
}

// NewRelay constructs the IP-safe 3-Channel Voice Relay.
func NewRelay() *Relay {
	return &Relay{
		parties:          make(map[string]string),
		partyChannels:    make(map[string]*ActiveChannel),
		pendingRequests:  make(map[string]*TalkRequest),
		socialChannels:   make(map[string]*ActiveChannel),
		combatChannels:   make(map[string]*ActiveChannel),
		declineCooldowns: make(map[string]time.Time),
		blockedPairs:     make(map[string]bool),
		tableSeatSeq:     make(map[string]int),
	}
}

// SetParty assigns players to a Party Voice channel (max 6 members).
func (r *Relay) SetParty(partyID string, memberIDs []string) error {
	if len(memberIDs) > 6 {
		return errors.New("maximum 6 members per party")
	}
	r.mu.Lock()
	defer r.mu.Unlock()

	ch := &ActiveChannel{
		ChannelID: "PARTY_" + partyID,
		Mode:      ModeParty,
		Members:   make(map[string]bool, len(memberIDs)),
	}
	for _, id := range memberIDs {
		ch.Members[id] = true
		r.parties[id] = partyID
	}
	r.partyChannels[partyID] = ch
	return nil
}

// BlockUser prevents abusive accounts from sending open-world Talk Requests.
func (r *Relay) BlockUser(blockerID, blockedID string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.blockedPairs[blockerID+"|"+blockedID] = true
}

// RequestToTalk implements Universal Open-World Consent Talking (Restaurant table & everywhere else!).
// Validates proximity (<= 3.5m), block list, and 60s decline cooldown before emitting a popup to Target.
func (r *Relay) RequestToTalk(fromID, fromName, targetID string, fromPos, targetPos world.Vec3, targetSeatedTableID string, now time.Time) (*TalkRequest, error) {
	if fromID == targetID {
		return nil, errors.New("cannot request to talk to yourself")
	}
	if math.Hypot(fromPos.X-targetPos.X, fromPos.Z-targetPos.Z) > 3.5 {
		return nil, errors.New("must approach within 3.5m to request to talk")
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	if r.blockedPairs[targetID+"|"+fromID] {
		return nil, errors.New("player is not accepting talk requests")
	}
	cdKey := fromID + "|" + targetID
	if until, ok := r.declineCooldowns[cdKey]; ok && now.Before(until) {
		return nil, errors.New("request cooldown active (60s after decline)")
	}

	ctxKind := ContextOpenWorld
	if targetSeatedTableID != "" {
		ctxKind = ContextRestaurantTable
	}
	req := &TalkRequest{
		SessionID:    "TALK_" + store.NewUUIDv7(),
		FromCharID:   fromID,
		FromName:     fromName,
		TargetCharID: targetID,
		Context:      ctxKind,
		TableID:      targetSeatedTableID,
		CreatedAt:    now,
		ExpiresAt:    now.Add(15 * time.Second),
	}
	r.pendingRequests[req.SessionID] = req
	return req, nil
}

// RespondToTalk handles the target's [Y] Accept or [N] Decline response.
// On Accept: opens real-time voice channel and assigns an open adjacent Restaurant chair if seated!
// On Decline: enforces a 60-second anti-spam cooldown against the requester.
func (r *Relay) RespondToTalk(sessionID, responderID string, accept bool, now time.Time) (*ActiveChannel, error) {
	r.mu.Lock()
	defer r.mu.Unlock()

	req, ok := r.pendingRequests[sessionID]
	if !ok {
		return nil, errors.New("talk request expired or not found")
	}
	if req.TargetCharID != responderID {
		return nil, errors.New("only the approached player can respond")
	}
	delete(r.pendingRequests, sessionID)

	if now.After(req.ExpiresAt) || !accept {
		r.declineCooldowns[req.FromCharID+"|"+req.TargetCharID] = now.Add(60 * time.Second)
		return nil, nil
	}

	seatID := ""
	if req.Context == ContextRestaurantTable && req.TableID != "" {
		nextSeat := (r.tableSeatSeq[req.TableID] % 3) + 2 // Seat 1 is host; guests take Chairs 2..4
		r.tableSeatSeq[req.TableID] = nextSeat
		seatID = fmt.Sprintf("%s_CHAIR_%d", req.TableID, nextSeat)
	}

	ch := &ActiveChannel{
		ChannelID:      sessionID,
		Mode:           ModeSocialTalk,
		Members:        map[string]bool{req.FromCharID: true, req.TargetCharID: true},
		AssignedSeatID: seatID,
	}
	r.socialChannels[ch.ChannelID] = ch
	return ch, nil
}

// ActivateCombatVoice IMMEDIATELY bridges live proximity voice between PvP combatants or 1v1 Duelists
// WITHOUT requiring a consent popup! Persists for 15 seconds past the last combat action.
func (r *Relay) ActivateCombatVoice(charA, charB string, now time.Time) *ActiveChannel {
	r.mu.Lock()
	defer r.mu.Unlock()

	exp := now.Add(15 * time.Second)
	for _, ch := range r.combatChannels {
		if ch.Members[charA] && ch.Members[charB] {
			ch.ExpiresAt = &exp
			return ch
		}
	}
	ch := &ActiveChannel{
		ChannelID: "COMBAT_MIC_" + store.NewUUIDv7(),
		Mode:      ModeCombatHotMic,
		Members:   map[string]bool{charA: true, charB: true},
		ExpiresAt: &exp,
	}
	r.combatChannels[ch.ChannelID] = ch
	return ch
}

// EndSocialTalk gracefully closes an active open-world talk session requested by either participant.
func (r *Relay) EndSocialTalk(sessionID, charID string) []string {
	r.mu.Lock()
	defer r.mu.Unlock()
	ch, ok := r.socialChannels[sessionID]
	if !ok || !ch.Members[charID] {
		return nil
	}
	peers := make([]string, 0, len(ch.Members))
	for m := range ch.Members {
		peers = append(peers, m)
	}
	delete(r.socialChannels, sessionID)
	return peers
}

// SweepMaintenance expires old combat channels (>15s idle) and closes social talks if participants walk >15m apart.
func (r *Relay) SweepMaintenance(positions map[string]world.Vec3, now time.Time) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for id, req := range r.pendingRequests {
		if now.After(req.ExpiresAt) {
			delete(r.pendingRequests, id)
		}
	}
	for id, ch := range r.combatChannels {
		if ch.ExpiresAt != nil && now.After(*ch.ExpiresAt) {
			delete(r.combatChannels, id)
		}
	}
	for id, ch := range r.socialChannels {
		var pts []world.Vec3
		for m := range ch.Members {
			if p, ok := positions[m]; ok {
				pts = append(pts, p)
			}
		}
		if len(pts) == 2 && math.Hypot(pts[0].X-pts[1].X, pts[0].Z-pts[1].Z) > 15.0 {
			delete(r.socialChannels, id)
		}
	}
}

// ResolveOpusRecipients returns every player currently authorized to receive an Opus voice packet
// from senderID across Party, accepted Social Talk, and automatic Combat Hot-Mic channels!
// Server relays frames directly so client IP addresses are NEVER exposed peer-to-peer.
func (r *Relay) ResolveOpusRecipients(senderID string) []string {
	r.mu.RLock()
	defer r.mu.RUnlock()

	seen := make(map[string]bool)
	collect := func(ch *ActiveChannel) {
		if ch == nil || !ch.Members[senderID] {
			return
		}
		for peer := range ch.Members {
			if peer != senderID {
				seen[peer] = true
			}
		}
	}

	if pid, ok := r.parties[senderID]; ok {
		collect(r.partyChannels[pid])
	}
	for _, ch := range r.socialChannels {
		collect(ch)
	}
	for _, ch := range r.combatChannels {
		collect(ch)
	}

	out := make([]string, 0, len(seen))
	for peer := range seen {
		out = append(out, peer)
	}
	return out
}
