package skills

import (
	"context"
	"errors"
	"math"
	"sync"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
)

// Discipline groups the classless skills organically without locking players into classes.
type Discipline string

const (
	DiscMartial    Discipline = "MARTIAL"
	DiscWilderness Discipline = "WILDERNESS"
	DiscCraft      Discipline = "CRAFT"
	DiscSocial     Discipline = "SOCIAL"
	DiscShadow     Discipline = "SHADOW"
)

// SkillDef describes a single learnable skill (Lv 0..100).
type SkillDef struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Discipline Discipline `json:"discipline"`
}

// AllSkills defines the complete classless catalog (27 skills across 5 disciplines).
var AllSkills = map[string]SkillDef{
	"one_handed_sword": {ID: "one_handed_sword", Name: "One-Handed Sword", Discipline: DiscMartial},
	"two_handed_sword": {ID: "two_handed_sword", Name: "Two-Handed Greatsword", Discipline: DiscMartial},
	"dagger":           {ID: "dagger", Name: "Dagger & Short Blade", Discipline: DiscMartial},
	"spear":            {ID: "spear", Name: "Spear & Polearm", Discipline: DiscMartial},
	"shield_guard":     {ID: "shield_guard", Name: "Shield & Bulwark", Discipline: DiscMartial},
	"bow_archery":      {ID: "bow_archery", Name: "Bow & Archery", Discipline: DiscMartial},
	"unarmed":          {ID: "unarmed", Name: "Unarmed & Grappling", Discipline: DiscMartial},
	"parry_poise":      {ID: "parry_poise", Name: "Parry & Poise Control", Discipline: DiscMartial},
	"footwork":         {ID: "footwork", Name: "Footwork & Evasion", Discipline: DiscMartial},

	"butchery":      {ID: "butchery", Name: "Corpse Butchery & Skinning", Discipline: DiscWilderness},
	"tracking":      {ID: "tracking", Name: "Tracking & Trail Reading", Discipline: DiscWilderness},
	"herbalism":     {ID: "herbalism", Name: "Herbalism & Botany", Discipline: DiscWilderness},
	"survival_camp": {ID: "survival_camp", Name: "Wilderness Campcraft", Discipline: DiscWilderness},
	"fishing":       {ID: "fishing", Name: "River & Lake Fishing", Discipline: DiscWilderness},
	"endurance":     {ID: "endurance", Name: "Endurance & Swimming", Discipline: DiscWilderness},

	"blacksmithing":  {ID: "blacksmithing", Name: "Blacksmithing & Repair", Discipline: DiscCraft},
	"leather_tailor": {ID: "leather_tailor", Name: "Leatherworking & Tailoring", Discipline: DiscCraft},
	"cooking":        {ID: "cooking", Name: "Cooking & Preservation", Discipline: DiscCraft},
	"alchemy":        {ID: "alchemy", Name: "Alchemy & Medicine", Discipline: DiscCraft},
	"carpentry":      {ID: "carpentry", Name: "Carpentry & Fletching", Discipline: DiscCraft},

	"appraisal":   {ID: "appraisal", Name: "Appraisal", Discipline: DiscSocial},
	"bartering":   {ID: "bartering", Name: "Bartering & Commerce", Discipline: DiscSocial},
	"cartography": {ID: "cartography", Name: "Cartography & Mapmaking", Discipline: DiscSocial},
	"first_aid":   {ID: "first_aid", Name: "First Aid & Field Medicine", Discipline: DiscSocial},

	"stealth":       {ID: "stealth", Name: "Stealth & Camouflage", Discipline: DiscShadow},
	"pickpocketing": {ID: "pickpocketing", Name: "Pickpocketing", Discipline: DiscShadow},
	"lockpicking":   {ID: "lockpicking", Name: "Lockpicking", Discipline: DiscShadow},
}

// SkillProgress holds one character's live mastery in a skill.
type SkillProgress struct {
	SkillID   string  `json:"skill_id"`
	Level     int     `json:"level"`
	XP        float64 `json:"xp"`
	IsFocused bool    `json:"is_focused"`
}

// MasteryTier maps skill level (0..100) to its anime-fantasy rank title.
func MasteryTier(level int) string {
	switch {
	case level >= 95:
		return "Grandmaster"
	case level >= 80:
		return "Master"
	case level >= 60:
		return "Expert"
	case level >= 40:
		return "Journeyman"
	case level >= 20:
		return "Apprentice"
	default:
		return "Novice"
	}
}

// XPRequired implements Volume 3 Section 3.1 exact exponential curve:
// XP_req(L) = 100 * (1 + 0.085*L + 0.0022*L^2.4)
func XPRequired(level int) float64 {
	l := float64(level)
	return 100.0 * (1.0 + 0.085*l + 0.0022*math.Pow(l, 2.4))
}

// ChallengeFactor prevents rabbit-grinding to Grandmaster: practicing far below your current
// mastery yields negligible XP (~0.02x), while real challenge grants full/bonus mastery!
func ChallengeFactor(challengeLevel, currentLevel int) float64 {
	diff := float64(challengeLevel - currentLevel)
	switch {
	case diff >= 10:
		return 1.35
	case diff >= -5:
		return 1.0
	case diff >= -15:
		return 0.45
	case diff >= -25:
		return 0.15
	default:
		return 0.02
	}
}

// Engine manages Focus-Based Skill Progression, Academy/Knight Dojo safe training,
// and World-Capped Permadeath-Bound Unique Meta Skills.
type Engine struct {
	mu     sync.RWMutex
	store  *store.Store
	skills map[string]map[string]*SkillProgress // charID -> skillID -> progress
}

// NewEngine constructs the classless Focus Progression Engine.
func NewEngine(st *store.Store) *Engine {
	return &Engine{
		store:  st,
		skills: make(map[string]map[string]*SkillProgress),
	}
}

func (e *Engine) ensureCharLocked(charID string) map[string]*SkillProgress {
	m := e.skills[charID]
	if m == nil {
		m = make(map[string]*SkillProgress)
		e.skills[charID] = m
	}
	return m
}

// SetFocusSkills pins up to 3 Core Focus Disciplines (earning 1.0x full mastery vs 0.35x unfocused).
func (e *Engine) SetFocusSkills(charID string, skillIDs []string) error {
	if len(skillIDs) > 3 {
		return errors.New("maximum 3 Core Focus skills allowed at once")
	}
	for _, id := range skillIDs {
		if _, ok := AllSkills[id]; !ok {
			return errors.New("unknown skill_id: " + id)
		}
	}
	e.mu.Lock()
	defer e.mu.Unlock()
	m := e.ensureCharLocked(charID)
	for _, p := range m {
		p.IsFocused = false
		e.persistSkillLocked(charID, p)
	}
	for _, id := range skillIDs {
		p := m[id]
		if p == nil {
			p = &SkillProgress{SkillID: id}
			m[id] = p
		}
		p.IsFocused = true
		e.persistSkillLocked(charID, p)
	}
	return nil
}

func (e *Engine) persistSkillLocked(charID string, p *SkillProgress) {
	if e.store == nil || e.store.DB() == nil {
		return
	}
	foc := 0
	if p.IsFocused {
		foc = 1
	}
	_, _ = e.store.DB().Exec(
		`INSERT INTO character_skills (char_id, skill_id, level, xp, is_focused)
		 VALUES (?, ?, ?, ?, ?)
		 ON CONFLICT(char_id, skill_id) DO UPDATE SET level = excluded.level, xp = excluded.xp, is_focused = excluded.is_focused`,
		charID, p.SkillID, p.Level, p.XP, foc,
	)
}

// LoadCharacter hydrates saved skill mastery from SQLite when a living character logs back in.
func (e *Engine) LoadCharacter(ctx context.Context, charID string) error {
	if e.store == nil || e.store.DB() == nil {
		return nil
	}
	rows, err := e.store.DB().QueryContext(ctx,
		`SELECT skill_id, level, xp, is_focused FROM character_skills WHERE char_id = ?`, charID,
	)
	if err != nil {
		return err
	}
	defer rows.Close()

	e.mu.Lock()
	defer e.mu.Unlock()
	m := e.ensureCharLocked(charID)
	for rows.Next() {
		var sid string
		var lv, foc int
		var xp float64
		if err := rows.Scan(&sid, &lv, &xp, &foc); err == nil {
			m[sid] = &SkillProgress{SkillID: sid, Level: lv, XP: xp, IsFocused: foc == 1}
		}
	}
	return rows.Err()
}

// SkillView represents a UI-ready skill row for S_SKILLS_SYNC.
type SkillView struct {
	SkillID     string  `json:"skill_id"`
	Name        string  `json:"name"`
	Discipline  string  `json:"discipline"`
	Level       int     `json:"level"`
	XP          float64 `json:"xp"`
	XPNext      float64 `json:"xp_next"`
	IsFocused   bool    `json:"is_focused"`
	MasteryTier string  `json:"mastery_tier"`
}

// Snapshot returns all 27 skills, focused IDs, and unlocked World-Capped Unique Meta Skills.
func (e *Engine) Snapshot(ctx context.Context, charID string) ([]SkillView, []string, []string) {
	e.mu.RLock()
	m := e.skills[charID]
	views := make([]SkillView, 0, len(AllSkills))
	var focused []string
	for id, def := range AllSkills {
		lv := 0
		xp := 0.0
		isF := false
		if m != nil {
			if p := m[id]; p != nil {
				lv = p.Level
				xp = p.XP
				isF = p.IsFocused
			}
		}
		if isF {
			focused = append(focused, id)
		}
		views = append(views, SkillView{
			SkillID:     id,
			Name:        def.Name,
			Discipline:  string(def.Discipline),
			Level:       lv,
			XP:          xp,
			XPNext:      XPRequired(lv),
			IsFocused:   isF,
			MasteryTier: MasteryTier(lv),
		})
	}
	e.mu.RUnlock()

	var uniques []string
	if e.store != nil && e.store.DB() != nil {
		rows, err := e.store.DB().QueryContext(ctx,
			`SELECT unique_skill_id FROM unique_skills_registry WHERE holder_char_id = ?`, charID,
		)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var uid string
				if rows.Scan(&uid) == nil {
					uniques = append(uniques, uid)
				}
			}
		}
	}
	return views, focused, uniques
}

// HighestTitle returns the character's proudest Mastery Title for Hall of the Fallen inscriptions.
func (e *Engine) HighestTitle(charID string) string {
	e.mu.RLock()
	defer e.mu.RUnlock()
	m := e.skills[charID]
	bestLv := 0
	bestName := "Adventurer"
	for id, p := range m {
		if p.Level > bestLv {
			bestLv = p.Level
			if def, ok := AllSkills[id]; ok {
				bestName = def.Name
			}
		}
	}
	if bestLv == 0 {
		return "Novice Adventurer"
	}
	return MasteryTier(bestLv) + " (" + bestName + ")"
}

// LevelOf returns a character's current level in skillID.
func (e *Engine) LevelOf(charID, skillID string) int {
	e.mu.RLock()
	defer e.mu.RUnlock()
	if m := e.skills[charID]; m != nil {
		if p := m[skillID]; p != nil {
			return p.Level
		}
	}
	return 0
}

// PracticeResult summarizes a skill practice/training XP award.
type PracticeResult struct {
	SkillID      string  `json:"skill_id"`
	XPGained     float64 `json:"xp_gained"`
	NewLevel     int     `json:"new_level"`
	LeveledUp    bool    `json:"leveled_up"`
	MasteryTier  string  `json:"mastery_tier"`
	CappedBySafe bool    `json:"capped_by_safe_training"`
	XP           float64 `json:"xp"`
	XPNext       float64 `json:"xp_next"`
	IsFocused    bool    `json:"focused"`
}

// AwardPractice grants organic Skill-By-Doing XP.
// When isSafeTraining is true (Knight Training Center wooden sparring or Village Academy seminar),
// grants a 1.5x rookie boost up to Lv 25 — beyond Lv 25 requires real live world experience!
func (e *Engine) AwardPractice(charID, skillID string, baseXP float64, challengeLevel int, energyPct float64, isSafeTraining bool) (PracticeResult, error) {
	if _, ok := AllSkills[skillID]; !ok {
		return PracticeResult{}, errors.New("unknown skill: " + skillID)
	}
	e.mu.Lock()
	defer e.mu.Unlock()

	m := e.ensureCharLocked(charID)
	p := m[skillID]
	if p == nil {
		p = &SkillProgress{SkillID: skillID}
		m[skillID] = p
	}
	if p.Level >= 100 {
		return PracticeResult{SkillID: skillID, NewLevel: 100, MasteryTier: MasteryTier(100), XPNext: XPRequired(100), IsFocused: p.IsFocused}, nil
	}

	// Safe Academy / Dojo foundation cap (Lv 25).
	if isSafeTraining && p.Level >= 25 {
		return PracticeResult{
			SkillID:      skillID,
			NewLevel:     p.Level,
			MasteryTier:  MasteryTier(p.Level),
			CappedBySafe: true,
			XP:           p.XP,
			XPNext:       XPRequired(p.Level),
			IsFocused:    p.IsFocused,
		}, nil
	}

	focusMult := 0.35
	if p.IsFocused {
		focusMult = 1.0
	}
	energyMult := math.Max(0.35, math.Min(1.15, energyPct/90.0))
	challengeMult := ChallengeFactor(challengeLevel, p.Level)
	safeMult := 1.0
	if isSafeTraining {
		safeMult = 1.5
		challengeMult = 1.0 // Structured Knight/Academy drills always teach cleanly up to Lv 25
	}

	gain := baseXP * focusMult * energyMult * challengeMult * safeMult
	p.XP += gain

	leveled := false
	for p.Level < 100 {
		if isSafeTraining && p.Level >= 25 {
			p.XP = 0
			break
		}
		req := XPRequired(p.Level)
		if p.XP < req {
			break
		}
		p.XP -= req
		p.Level++
		leveled = true
	}
	e.persistSkillLocked(charID, p)

	return PracticeResult{
		SkillID:     skillID,
		XPGained:    gain,
		NewLevel:    p.Level,
		LeveledUp:   leveled,
		MasteryTier: MasteryTier(p.Level),
		XP:          p.XP,
		XPNext:      XPRequired(p.Level),
		IsFocused:   p.IsFocused,
	}, nil
}

// TryUnlockUniqueSkill atomically claims one of the server's finite World-Capped Unique Meta Skill slots
// (e.g., UNIQUE_DUAL_BLADES cap = 2 living holders) inside SQLite/PostgreSQL.
func (e *Engine) TryUnlockUniqueSkill(ctx context.Context, charID, uniqueSkillID string) (bool, error) {
	if e.store == nil {
		return false, errors.New("store unavailable")
	}
	// Verify character meets organic Grandmaster/Master prerequisites before claiming slot!
	if uniqueSkillID == "UNIQUE_DUAL_BLADES" {
		if e.LevelOf(charID, "one_handed_sword") < 80 || e.LevelOf(charID, "footwork") < 70 {
			return false, errors.New("prerequisites not met: requires Lv 80 One-Handed Sword and Lv 70 Footwork")
		}
	}

	var slotIdx int
	err := e.store.DB().QueryRowContext(ctx,
		`SELECT slot_index FROM unique_skills_registry WHERE unique_skill_id = ? AND holder_char_id IS NULL ORDER BY slot_index ASC LIMIT 1`,
		uniqueSkillID,
	).Scan(&slotIdx)
	if err != nil {
		return false, nil // World cap full! Must wait until a holder suffers permadeath.
	}

	res, err := e.store.DB().ExecContext(ctx,
		`UPDATE unique_skills_registry SET holder_char_id = ?, unlocked_at = CURRENT_TIMESTAMP
		 WHERE unique_skill_id = ? AND slot_index = ? AND holder_char_id IS NULL`,
		charID, uniqueSkillID, slotIdx,
	)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}
