package net

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"time"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

type botWaypoint struct {
	CharID string
	Anchor world.Vec3
	Radius float64
	Phase  float64
	Speed  float64
}

type presetAdventurer struct {
	Username   string
	Name       string
	Trait      string
	Appearance store.AppearanceSpec
	Equip      map[string]string
	Anchor     world.Vec3
}

// TwelveArchetypePresets mirrors the 12 customizable player presets from docs/06.
var TwelveArchetypePresets = []presetAdventurer{
	{
		Username: "adv_kirito", Name: "Kuroto", Trait: "IRON_LUNGS",
		Appearance: store.AppearanceSpec{PresetID: "black_swordsman", FacePreset: "anime_01", EyeColor: "#505a68", HairStyle: "spiky", HairColor: "#14161f", SkinTone: "#f2d1be", HeightCm: 175, Build: "Balanced", Birthmark: "None", OutfitTint: "#1c202c"},
		Equip:      map[string]string{"UNDER_TUNIC": "tunic_linen_starter", "CLOAK": "cloak_shadow_panther", "CHEST_ARMOR": "chest_boar_leather", "PRIMARY_WEAPON": "sword_elucidator_masterwork", "ARTIFACT": "artifact_night_eye_gem"},
		Anchor:     world.Vec3{X: -14, Z: -18},
	},
	{
		Username: "adv_asuna", Name: "Airi", Trait: "KEEN_EYE",
		Appearance: store.AppearanceSpec{PresetID: "flash_duelist", FacePreset: "anime_girl", EyeColor: "#8b5a2b", HairStyle: "long_straight", HairColor: "#b86b3a", SkinTone: "#fae0cf", HeightCm: 168, Build: "Lean", Birthmark: "None", OutfitTint: "#9e242a"},
		Equip:      map[string]string{"UNDER_TUNIC": "tunic_crimson_duelist", "CLOAK": "cloak_traveler_wool", "CHEST_ARMOR": "chest_knight_steel", "PRIMARY_WEAPON": "rapier_lambent_light", "ARTIFACT": "artifact_moonpetal_brooch"},
		Anchor:     world.Vec3{X: -175, Z: -74}, // Restaurant Terrace
	},
	{
		Username: "adv_klein", Name: "Rengoku", Trait: "BROAD_SHOULDERS",
		Appearance: store.AppearanceSpec{PresetID: "crimson_vanguard", FacePreset: "anime_02", EyeColor: "#c87a1c", HairStyle: "spiky", HairColor: "#942424", SkinTone: "#e4b99b", HeightCm: 186, Build: "Broad", Birthmark: "Left Brow Scar", OutfitTint: "#6e2220"},
		Equip:      map[string]string{"CHEST_ARMOR": "chest_iron_brigandine", "PRIMARY_WEAPON": "cleaver_warchief_krag", "ARTIFACT": "artifact_tusk_pendant"},
		Anchor:     world.Vec3{X: 188, Z: 170}, // Knight Dojo
	},
	{
		Username: "adv_sinon", Name: "Midori", Trait: "KEEN_EYE",
		Appearance: store.AppearanceSpec{PresetID: "emerald_ranger", FacePreset: "anime_girl", EyeColor: "#248f5a", HairStyle: "ponytail", HairColor: "#2e7858", SkinTone: "#f2d1be", HeightCm: 170, Build: "Lean", Birthmark: "Cheek Freckles", OutfitTint: "#285838"},
		Equip:      map[string]string{"UNDER_TUNIC": "tunic_ranger_moss", "CLOAK": "cloak_wolf_hide", "PRIMARY_WEAPON": "bow_heartwood_master", "ARTIFACT": "artifact_lucky_horn"},
		Anchor:     world.Vec3{X: -480, Z: 14}, // Near West Gate
	},
	{
		Username: "adv_silica", Name: "Lumi", Trait: "NIGHT_SIGHT",
		Appearance: store.AppearanceSpec{PresetID: "silver_shadow", FacePreset: "anime_girl", EyeColor: "#7842b8", HairStyle: "bob", HairColor: "#d6dce8", SkinTone: "#fae0cf", HeightCm: 165, Build: "Lean", Birthmark: "None", OutfitTint: "#2e3242"},
		Equip:      map[string]string{"CHEST_ARMOR": "chest_chitin_cuirass", "PRIMARY_WEAPON": "dagger_shadow", "ARTIFACT": "artifact_dew_core"},
		Anchor:     world.Vec3{X: 28, Z: -16},
	},
	{
		Username: "adv_eugeo", Name: "Aoi", Trait: "IRON_LUNGS",
		Appearance: store.AppearanceSpec{PresetID: "sapphire_lancer", FacePreset: "anime_03", EyeColor: "#2b6cd4", HairStyle: "swept", HairColor: "#305898", SkinTone: "#f2d1be", HeightCm: 181, Build: "Athletic", Birthmark: "None", OutfitTint: "#26487a"},
		Equip:      map[string]string{"CHEST_ARMOR": "chest_knight_steel", "PRIMARY_WEAPON": "spear_catacomb_steel", "SECONDARY_WEAPON": "shield_iron_kite", "ARTIFACT": "artifact_river_tear"},
		Anchor:     world.Vec3{X: 196, Z: 166}, // Knight Dojo
	},
	{
		Username: "adv_alice", Name: "Koharu", Trait: "STEADY_HANDS",
		Appearance: store.AppearanceSpec{PresetID: "amber_herbalist", FacePreset: "anime_girl", EyeColor: "#d49a2a", HairStyle: "braided", HairColor: "#d6ad4e", SkinTone: "#fae0cf", HeightCm: 163, Build: "Lean", Birthmark: "None", OutfitTint: "#6c5838"},
		Equip:      map[string]string{"UNDER_TUNIC": "tunic_linen_starter", "BACKPACK": "backpack_explorer_pack", "PRIMARY_WEAPON": "dagger_bone_hunting", "ARTIFACT": "artifact_amber_charm"},
		Anchor:     world.Vec3{X: -320, Z: 62}, // Near Alchemist
	},
	{
		Username: "adv_agil", Name: "Goro", Trait: "SILVER_TONGUE",
		Appearance: store.AppearanceSpec{PresetID: "golden_quartermaster", FacePreset: "anime_04", EyeColor: "#8a5a18", HairStyle: "swept", HairColor: "#c8a258", SkinTone: "#b6805a", HeightCm: 177, Build: "Balanced", Birthmark: "Heterochromia", OutfitTint: "#5a2b62"},
		Equip:      map[string]string{"CLOAK": "cloak_traveler_wool", "BACKPACK": "backpack_pelt_sling", "PRIMARY_WEAPON": "sword_iron_long", "ARTIFACT": "artifact_silver_signet"},
		Anchor:     world.Vec3{X: 145, Z: -145}, // Grand Market
	},
	{
		Username: "adv_ren", Name: "Kuroha", Trait: "NIGHT_SIGHT",
		Appearance: store.AppearanceSpec{PresetID: "obsidian_ronin", FacePreset: "anime_05", EyeColor: "#1a2434", HairStyle: "topknot", HairColor: "#14161f", SkinTone: "#e4b99b", HeightCm: 179, Build: "Athletic", Birthmark: "Silver Lock", OutfitTint: "#202a46"},
		Equip:      map[string]string{"CLOAK": "cloak_shadow_panther", "PRIMARY_WEAPON": "blade_silver_fang", "ARTIFACT": "artifact_sword_god_crest"},
		Anchor:     world.Vec3{X: 0, Z: 465}, // North Gate
	},
	{
		Username: "adv_lisbeth", Name: "Tetsu", Trait: "STEADY_HANDS",
		Appearance: store.AppearanceSpec{PresetID: "forge_apprentice", FacePreset: "anime_06", EyeColor: "#6e4228", HairStyle: "short_crop", HairColor: "#8f3c26", SkinTone: "#e4b99b", HeightCm: 183, Build: "Broad", Birthmark: "None", OutfitTint: "#3d2d24"},
		Equip:      map[string]string{"CHEST_ARMOR": "chest_boar_leather", "GLOVES": "gloves_steel_gauntlets", "PRIMARY_WEAPON": "sword_iron_long", "ARTIFACT": "artifact_goblin_warhorn"},
		Anchor:     world.Vec3{X: 332, Z: 62}, // Near Blacksmith
	},
	{
		Username: "adv_argo", Name: "Sora", Trait: "SILVER_TONGUE",
		Appearance: store.AppearanceSpec{PresetID: "skyward_cartographer", FacePreset: "anime_girl", EyeColor: "#2490a6", HairStyle: "twin_tails", HairColor: "#4694c4", SkinTone: "#fae0cf", HeightCm: 172, Build: "Balanced", Birthmark: "Cheek Freckles", OutfitTint: "#22647a"},
		Equip:      map[string]string{"BACKPACK": "backpack_explorer_pack", "CLOAK": "cloak_traveler_wool", "PRIMARY_WEAPON": "bow_ashwood_hunter", "ARTIFACT": "artifact_heart_root_core"},
		Anchor:     world.Vec3{X: -12, Z: -460}, // Near South Gate
	},
	{
		Username: "adv_leafa", Name: "Takeru", Trait: "BROAD_SHOULDERS",
		Appearance: store.AppearanceSpec{PresetID: "twilight_tracker", FacePreset: "anime_03", EyeColor: "#c49622", HairStyle: "ponytail", HairColor: "#4e3e32", SkinTone: "#cfa07e", HeightCm: 180, Build: "Athletic", Birthmark: "None", OutfitTint: "#5a3c22"},
		Equip:      map[string]string{"CLOAK": "cloak_wolf_hide", "CHEST_ARMOR": "chest_boar_leather", "PRIMARY_WEAPON": "spear_blood_tusk", "ARTIFACT": "artifact_bear_claw_crest"},
		Anchor:     world.Vec3{X: 465, Z: 10}, // Near East Gate
	},
}

// SeedAdventurerBots spawns `count` customizable AI Adventurer characters across Desa Pemula
// using real accounts & 50C Treasury stipends (100% RMT Double-Entry Ledger conserved!).
func (g *GameServer) SeedAdventurerBots(ctx context.Context, count int) error {
	if count <= 0 {
		return nil
	}
	for i := 0; i < count; i++ {
		p := TwelveArchetypePresets[i%len(TwelveArchetypePresets)]
		uname := fmt.Sprintf("%s_%02d", p.Username, i+1)
		cname := p.Name
		if i >= len(TwelveArchetypePresets) {
			cname = fmt.Sprintf("%s_%02d", p.Name, i+1)
		}

		accID, _, err := g.Store.GetOrCreateAccount(ctx, uname)
		if err != nil {
			return err
		}
		ch, ok, err := g.Store.GetLivingCharacterByAccount(ctx, accID)
		if err != nil {
			return err
		}
		if !ok {
			spawnY := world.SurfaceHeightAt(p.Anchor.X, p.Anchor.Z)
			ch, err = g.Store.CreateCharacterOnce(ctx, accID, cname, p.Appearance, p.Trait, "voice_a", p.Anchor.X, spawnY, p.Anchor.Z)
			if err != nil {
				return err
			}
		}
		appRaw, _ := json.Marshal(ch.Appearance)
		equipCopy := make(map[string]string, len(p.Equip))
		for k, v := range p.Equip {
			equipCopy[k] = v
		}
		body := &world.PlayerBody{
			CharID:         ch.ID,
			Name:           ch.Name,
			InnateTrait:    ch.InnateTrait,
			AppearanceJSON: string(appRaw),
			Equipment:      equipCopy,
			WeaponDamage:   24,
			ArmorDefense:   10,
			X:              ch.PosX,
			Y:              ch.PosY,
			Z:              ch.PosZ,
			HP:             ch.HP,
			MaxHP:          ch.MaxHP,
			Stamina:        ch.Stamina,
			MaxStamina:     ch.MaxStamina,
			Energy:         ch.Energy,
			Hunger:         ch.Hunger,
			Thirst:         ch.Thirst,
			Warmth:         ch.Warmth,
			HasWarmCloak:   equipCopy["CLOAK"] != "",
			Alive:          true,
		}
		g.mu.Lock()
		g.players[ch.ID] = body
		g.botDrivers = append(g.botDrivers, &botWaypoint{
			CharID: ch.ID,
			Anchor: p.Anchor,
			Radius: 18.0 + float64(i%4)*4.0,
			Phase:  float64(i) * 0.7,
			Speed:  0.42,
		})
		g.mu.Unlock()
		g.Grid.Upsert(ch.ID, world.EntityPlayer, body.X, body.Z)
	}
	return nil
}

func (g *GameServer) stepBotsLocked(dt float64) {
	for _, b := range g.botDrivers {
		body := g.players[b.CharID]
		if body == nil || !body.Alive {
			continue
		}
		b.Phase += dt * b.Speed
		nx := b.Anchor.X + math.Cos(b.Phase)*b.Radius
		nz := b.Anchor.Z + math.Sin(b.Phase*0.7)*b.Radius
		dx := nx - body.X
		dz := nz - body.Z
		body.X = nx
		body.Z = nz
		body.Y = world.SurfaceHeightAt(nx, nz)
		body.Yaw = math.Atan2(-dx, -dz)
		// Keep AI bots nourished during long server uptimes so they continue patrolling smoothly.
		if body.Hunger < 40 {
			body.Hunger = 85
		}
		if body.Thirst < 40 {
			body.Thirst = 85
		}
		g.Grid.Upsert(body.CharID, world.EntityPlayer, body.X, body.Z)
	}
}

func (g *GameServer) isBotCharLocked(charID string) bool {
	for _, b := range g.botDrivers {
		if b.CharID == charID {
			return true
		}
	}
	return false
}

// AutoRespondBotTalk simulates an AI Adventurer accepting a player's Request-to-Talk popup cleanly!
func (g *GameServer) maybeAutoAcceptBotTalk(ctx context.Context, sessionID, targetCharID string, requesterSess *clientSession) {
	g.mu.RLock()
	isBot := g.isBotCharLocked(targetCharID)
	g.mu.RUnlock()
	if !isBot {
		return
	}
	if ch, err := g.Voice.RespondToTalk(sessionID, targetCharID, true, time.Now()); err == nil && ch != nil {
		if requesterSess != nil {
			requesterSess.sendJSON("S_VOICE_STATE", ch)
		}
	}
	_ = ctx
}
