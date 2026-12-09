package skills

import (
	"context"
	"testing"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
)

func TestClasslessFocusSpecializationSafeDojoCapAndUniqueSkillCap(t *testing.T) {
	ctx := context.Background()
	st, err := store.Open(":memory:")
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	defer st.Close()

	eng := NewEngine(st)

	// Maximum 3 Core Focus disciplines enforced.
	if err := eng.SetFocusSkills("hero1", []string{"one_handed_sword", "parry_poise", "footwork", "alchemy"}); err == nil {
		t.Fatal("expected error when attempting to focus more than 3 skills")
	}
	if err := eng.SetFocusSkills("hero1", []string{"one_handed_sword", "parry_poise", "footwork"}); err != nil {
		t.Fatalf("set focus skills: %v", err)
	}

	// Focused skill advances dramatically faster than unfocused skill!
	resFocused, _ := eng.AwardPractice("hero1", "one_handed_sword", 100, 10, 95, false)
	resUnfocused, _ := eng.AwardPractice("hero1", "alchemy", 100, 10, 95, false)
	if resFocused.XPGained <= resUnfocused.XPGained*2.5 {
		t.Fatalf("expected focused XP (%.1f) >> unfocused XP (%.1f)", resFocused.XPGained, resUnfocused.XPGained)
	}

	// Safe Knight Dojo / Academy training stops cleanly at Lv 25 (requires real combat for Lv 26+).
	for i := 0; i < 400; i++ {
		_, _ = eng.AwardPractice("hero1", "parry_poise", 120, 10, 100, true)
	}
	if lv := eng.LevelOf("hero1", "parry_poise"); lv != 25 {
		t.Fatalf("expected safe Dojo training to cap cleanly at Lv 25, got Lv %d", lv)
	}
	resCap, _ := eng.AwardPractice("hero1", "parry_poise", 120, 10, 100, true)
	if !resCap.CappedBySafe {
		t.Fatal("expected CappedBySafe=true once Lv 25 reached in Dojo")
	}

	// World-Capped Unique Meta Skill (UNIQUE_DUAL_BLADES cap=2) released on holder Permadeath!
	makeMaster := func(uname, cname string) string {
		a, _ := st.CreateAccount(ctx, uname)
		c, err := st.CreateCharacterOnce(ctx, a, cname, store.AppearanceSpec{FacePreset: "f1"}, "IRON_LUNGS", "v1", 0, 2, 0)
		if err != nil {
			t.Fatalf("create %s: %v", cname, err)
		}
		_ = eng.SetFocusSkills(c.ID, []string{"one_handed_sword", "footwork"})
		eng.mu.Lock()
		eng.ensureCharLocked(c.ID)["one_handed_sword"] = &SkillProgress{SkillID: "one_handed_sword", Level: 85, IsFocused: true}
		eng.ensureCharLocked(c.ID)["footwork"] = &SkillProgress{SkillID: "footwork", Level: 75, IsFocused: true}
		eng.mu.Unlock()
		return c.ID
	}

	m1 := makeMaster("m1", "Kirito_1")
	m2 := makeMaster("m2", "Asuna_2")
	m3 := makeMaster("m3", "Eugeo_3")

	ok1, err := eng.TryUnlockUniqueSkill(ctx, m1, "UNIQUE_DUAL_BLADES")
	ok2, _ := eng.TryUnlockUniqueSkill(ctx, m2, "UNIQUE_DUAL_BLADES")
	ok3, _ := eng.TryUnlockUniqueSkill(ctx, m3, "UNIQUE_DUAL_BLADES")
	if err != nil || !ok1 || !ok2 || ok3 {
		t.Fatalf("expected cap=2 for UNIQUE_DUAL_BLADES: ok1=%v ok2=%v ok3=%v err=%v", ok1, ok2, ok3, err)
	}

	// Holder m1 suffers True Permadeath -> slot automatically returns to world pool -> m3 can now unlock it!
	pRes, err := st.ExecutePermadeath(ctx, m1, "Master Swordsman", "Slain by The Ashen Knight", "The Ashen Knight", "DUNGEON_SUNKEN_VAULT", 1260, 10, 1410, time.Now())
	if err != nil || pRes.ReleasedUniques != 1 {
		t.Fatalf("expected permadeath to release 1 Unique Meta Skill, res=%+v err=%v", pRes, err)
	}
	ok3After, err := eng.TryUnlockUniqueSkill(ctx, m3, "UNIQUE_DUAL_BLADES")
	if err != nil || !ok3After {
		t.Fatalf("expected m3 to claim released Unique Skill after m1 permadeath, ok=%v err=%v", ok3After, err)
	}
}
