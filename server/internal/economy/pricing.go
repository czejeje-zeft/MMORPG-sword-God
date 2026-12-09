package economy

import "math"

// ItemTemplate defines base intrinsic economics, weight, spoilage, gear bonuses, and nourishment stats.
type ItemTemplate struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	Category      string  `json:"category"` // WEAPON, ARTIFACT, OUTFIT, FOOD, CORPSE, MATERIAL, HERB, ORE, POTION
	EquipSlot     string  `json:"equip_slot,omitempty"`
	WeaponClass   string  `json:"weapon_class,omitempty"` // one_handed_sword, two_handed_sword, dagger, spear, bow_archery, shield_guard
	ReachMeters   float64 `json:"reach_m,omitempty"`
	BaseCopper    int64   `json:"base_copper"`
	Elasticity    float64 `json:"elasticity"` // 0.35 staples .. 0.65 luxuries
	WeightKg      float64 `json:"weight_kg"`
	SpoilHoursIG  float64 `json:"spoil_hours_ig"` // 0 = non-perishable
	AttackBonus   float64 `json:"attack_bonus,omitempty"`
	DefenseBonus  float64 `json:"defense_bonus,omitempty"`
	CarryBonusKg  float64 `json:"carry_bonus_kg,omitempty"`
	WarmthBonus   float64 `json:"warmth_bonus,omitempty"`
	IsWooden      bool    `json:"is_wooden,omitempty"`
	HungerRestore float64 `json:"hunger_restore,omitempty"`
	ThirstRestore float64 `json:"thirst_restore,omitempty"`
	EnergyRestore float64 `json:"energy_restore,omitempty"`
	WarmthRestore float64 `json:"warmth_restore,omitempty"`
	HPRestore     float64 `json:"hp_restore,omitempty"`
	StopsBleed    bool    `json:"stops_bleed,omitempty"`
}

// Catalog holds the authoritative closed-loop economic templates shared by NPCs, crafting, mob drops, and players.
var Catalog = map[string]ItemTemplate{
	// Staples, Raw Materials & Carcasses
	"wheat_grain":         {ID: "wheat_grain", Name: "Golden Wheat Sheaf", Category: "MATERIAL", BaseCopper: 3, Elasticity: 0.38, WeightKg: 0.8, SpoilHoursIG: 72},
	"carrot_bundle":       {ID: "carrot_bundle", Name: "Fresh Farm Carrots", Category: "FOOD", BaseCopper: 4, Elasticity: 0.40, WeightKg: 0.6, SpoilHoursIG: 36, HungerRestore: 14, ThirstRestore: 5, EnergyRestore: 6},
	"bread_village_loaf":  {ID: "bread_village_loaf", Name: "Village Wheat Loaf", Category: "FOOD", BaseCopper: 6, Elasticity: 0.38, WeightKg: 0.4, SpoilHoursIG: 24, HungerRestore: 28, EnergyRestore: 14},
	"emerald_river_fish":  {ID: "emerald_river_fish", Name: "Fresh Emerald River Fish", Category: "FOOD", BaseCopper: 16, Elasticity: 0.46, WeightKg: 0.9, SpoilHoursIG: 10, HungerRestore: 24, ThirstRestore: 8, EnergyRestore: 16},
	"raw_boar_meat":       {ID: "raw_boar_meat", Name: "Raw Boar Cut", Category: "MATERIAL", BaseCopper: 18, Elasticity: 0.48, WeightKg: 1.5, SpoilHoursIG: 8},
	"raw_wolf_meat":       {ID: "raw_wolf_meat", Name: "Raw Wolf Cut", Category: "MATERIAL", BaseCopper: 12, Elasticity: 0.48, WeightKg: 1.2, SpoilHoursIG: 8},
	"raw_venison":         {ID: "raw_venison", Name: "Prime Forest Venison", Category: "MATERIAL", BaseCopper: 26, Elasticity: 0.52, WeightKg: 1.6, SpoilHoursIG: 8},
	"hearty_boar_stew":    {ID: "hearty_boar_stew", Name: "Hearty Boar Stew", Category: "FOOD", BaseCopper: 28, Elasticity: 0.45, WeightKg: 0.7, SpoilHoursIG: 3, HungerRestore: 65, ThirstRestore: 25, EnergyRestore: 45, WarmthRestore: 35, HPRestore: 14},
	"spiced_ale_mug":      {ID: "spiced_ale_mug", Name: "Spiced Tavern Ale", Category: "FOOD", BaseCopper: 8, Elasticity: 0.42, WeightKg: 0.5, SpoilHoursIG: 12, HungerRestore: 6, ThirstRestore: 42, EnergyRestore: 18, WarmthRestore: 20},
	"smoked_boar_jerky":   {ID: "smoked_boar_jerky", Name: "Smoked Boar Jerky", Category: "FOOD", BaseCopper: 24, Elasticity: 0.45, WeightKg: 0.3, SpoilHoursIG: 168, HungerRestore: 38, EnergyRestore: 20},
	"boar_corpse_whole":   {ID: "boar_corpse_whole", Name: "Whole Wild Boar Carcass", Category: "CORPSE", BaseCopper: 95, Elasticity: 0.55, WeightKg: 58.0, SpoilHoursIG: 2.5},
	"wolf_corpse_whole":   {ID: "wolf_corpse_whole", Name: "Whole Gray Wolf Carcass", Category: "CORPSE", BaseCopper: 75, Elasticity: 0.55, WeightKg: 36.0, SpoilHoursIG: 2.5},
	"wolf_pelt_intact":    {ID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Category: "MATERIAL", BaseCopper: 48, Elasticity: 0.58, WeightKg: 2.5},
	"shadow_pelt":         {ID: "shadow_pelt", Name: "Midnight Shadow Panther Pelt", Category: "MATERIAL", BaseCopper: 260, Elasticity: 0.65, WeightKg: 3.2},
	"crimson_bloodroot":   {ID: "crimson_bloodroot", Name: "Crimson Bloodroot Herb", Category: "HERB", BaseCopper: 90, Elasticity: 0.65, WeightKg: 0.2, SpoilHoursIG: 48},
	"coagulant_salve":     {ID: "coagulant_salve", Name: "Wound Coagulant Salve", Category: "POTION", BaseCopper: 65, Elasticity: 0.55, WeightKg: 0.25, HPRestore: 35, StopsBleed: true},
	"potion_slime_gel":    {ID: "potion_slime_gel", Name: "Refined Slime Healing Gel", Category: "POTION", BaseCopper: 42, Elasticity: 0.50, WeightKg: 0.25, HPRestore: 24, EnergyRestore: 10},
	"bandage_linen":       {ID: "bandage_linen", Name: "Clean Linen Bandage", Category: "POTION", BaseCopper: 16, Elasticity: 0.40, WeightKg: 0.15, HPRestore: 12, StopsBleed: true},
	"iron_ore":            {ID: "iron_ore", Name: "Raw Iron Ore", Category: "ORE", BaseCopper: 22, Elasticity: 0.50, WeightKg: 3.0},
	"silver_ore":          {ID: "silver_ore", Name: "Pure Silver Ore", Category: "ORE", BaseCopper: 180, Elasticity: 0.60, WeightKg: 3.5},
	"gold_ore":            {ID: "gold_ore", Name: "Raw Gold Ore", Category: "ORE", BaseCopper: 950, Elasticity: 0.65, WeightKg: 4.5},

	// 9-Layer Outfit & Armor Pieces (Visual + Functional)
	"tunic_linen_starter":   {ID: "tunic_linen_starter", Name: "Homespun Linen Tunic", Category: "OUTFIT", EquipSlot: "UNDER_TUNIC", BaseCopper: 45, Elasticity: 0.40, WeightKg: 0.8},
	"tunic_crimson_duelist": {ID: "tunic_crimson_duelist", Name: "Crimson Duelist Coat", Category: "OUTFIT", EquipSlot: "UNDER_TUNIC", BaseCopper: 380, Elasticity: 0.52, WeightKg: 1.1, DefenseBonus: 3},
	"tunic_ranger_moss":     {ID: "tunic_ranger_moss", Name: "Moss-Green Forest Tunic", Category: "OUTFIT", EquipSlot: "UNDER_TUNIC", BaseCopper: 260, Elasticity: 0.48, WeightKg: 0.9, DefenseBonus: 2, WarmthBonus: 0.15},
	"trousers_wool_travel":  {ID: "trousers_wool_travel", Name: "Woven Travel Trousers", Category: "OUTFIT", EquipSlot: "TROUSERS", BaseCopper: 60, Elasticity: 0.42, WeightKg: 0.9, WarmthBonus: 0.10},
	"trousers_leather_scout":{ID: "trousers_leather_scout", Name: "Reinforced Scout Leggings", Category: "OUTFIT", EquipSlot: "TROUSERS", BaseCopper: 290, Elasticity: 0.50, WeightKg: 1.2, DefenseBonus: 3},
	"boots_leather_worn":    {ID: "boots_leather_worn", Name: "Worn Travel Boots", Category: "OUTFIT", EquipSlot: "BOOTS", BaseCopper: 55, Elasticity: 0.42, WeightKg: 1.1},
	"boots_iron_shod":       {ID: "boots_iron_shod", Name: "Iron-Shod Vanguard Boots", Category: "OUTFIT", EquipSlot: "BOOTS", BaseCopper: 320, Elasticity: 0.52, WeightKg: 2.1, DefenseBonus: 4},
	"boots_shadow_soft":     {ID: "boots_shadow_soft", Name: "Silent Panther-Hide Boots", Category: "OUTFIT", EquipSlot: "BOOTS", BaseCopper: 540, Elasticity: 0.60, WeightKg: 0.9, DefenseBonus: 3},
	"chest_boar_leather":    {ID: "chest_boar_leather", Name: "Boar-Hide Leather Jerkin", Category: "OUTFIT", EquipSlot: "CHEST_ARMOR", BaseCopper: 420, Elasticity: 0.52, WeightKg: 3.2, DefenseBonus: 6, WarmthBonus: 0.15},
	"chest_iron_brigandine": {ID: "chest_iron_brigandine", Name: "Iron-Studded Brigandine", Category: "OUTFIT", EquipSlot: "CHEST_ARMOR", BaseCopper: 1150, Elasticity: 0.56, WeightKg: 5.8, DefenseBonus: 12},
	"chest_chitin_cuirass":  {ID: "chest_chitin_cuirass", Name: "Tunnel Centipede Chitin Cuirass", Category: "OUTFIT", EquipSlot: "CHEST_ARMOR", BaseCopper: 2100, Elasticity: 0.62, WeightKg: 3.8, DefenseBonus: 15},
	"chest_knight_steel":    {ID: "chest_knight_steel", Name: "Burnished Steel Breastplate", Category: "OUTFIT", EquipSlot: "CHEST_ARMOR", BaseCopper: 3400, Elasticity: 0.64, WeightKg: 7.5, DefenseBonus: 20},
	"cloak_traveler_wool":   {ID: "cloak_traveler_wool", Name: "Traveler's Weathered Cloak", Category: "OUTFIT", EquipSlot: "CLOAK", BaseCopper: 140, Elasticity: 0.45, WeightKg: 1.6, WarmthBonus: 0.35},
	"cloak_wolf_hide":       {ID: "cloak_wolf_hide", Name: "Reinforced Wolf-Hide Cloak", Category: "OUTFIT", EquipSlot: "CLOAK", BaseCopper: 340, Elasticity: 0.58, WeightKg: 2.8, DefenseBonus: 3, WarmthBonus: 0.60},
	"cloak_shadow_panther":  {ID: "cloak_shadow_panther", Name: "Midnight Shadow Panther Cloak", Category: "OUTFIT", EquipSlot: "CLOAK", BaseCopper: 1650, Elasticity: 0.65, WeightKg: 2.0, AttackBonus: 4, DefenseBonus: 6, WarmthBonus: 0.55},
	"gloves_leather_wraps":  {ID: "gloves_leather_wraps", Name: "Swordsman's Leather Gauntlets", Category: "OUTFIT", EquipSlot: "GLOVES", BaseCopper: 130, Elasticity: 0.46, WeightKg: 0.6, AttackBonus: 2, DefenseBonus: 2},
	"gloves_steel_gauntlets":{ID: "gloves_steel_gauntlets", Name: "Knight-Forged Steel Gauntlets", Category: "OUTFIT", EquipSlot: "GLOVES", BaseCopper: 680, Elasticity: 0.55, WeightKg: 1.5, AttackBonus: 3, DefenseBonus: 5},
	"belt_scabbard_cross":   {ID: "belt_scabbard_cross", Name: "Cross-Back Sword Harness", Category: "OUTFIT", EquipSlot: "BELT_SCABBARD", BaseCopper: 160, Elasticity: 0.48, WeightKg: 0.9, CarryBonusKg: 4.0},
	"backpack_explorer_pack":{ID: "backpack_explorer_pack", Name: "Field Explorer Pack & Bedroll", Category: "OUTFIT", EquipSlot: "BACKPACK", BaseCopper: 220, Elasticity: 0.48, WeightKg: 1.5, CarryBonusKg: 18.0},
	"backpack_pelt_sling":   {ID: "backpack_pelt_sling", Name: "Hunter's Reinforced Corpse Sling", Category: "OUTFIT", EquipSlot: "BACKPACK", BaseCopper: 480, Elasticity: 0.54, WeightKg: 1.8, CarryBonusKg: 30.0},

	// 17+ Distinct Weapons & Shields Across All Martial Classes (Crafted + Mob/Boss Drops)
	"knife_iron_utility":          {ID: "knife_iron_utility", Name: "Iron Utility Knife", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "dagger", ReachMeters: 2.2, BaseCopper: 85, Elasticity: 0.42, WeightKg: 0.6, AttackBonus: 12},
	"sword_wooden_dojo":           {ID: "sword_wooden_dojo", Name: "Oak Training Sword", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "one_handed_sword", ReachMeters: 2.6, BaseCopper: 35, Elasticity: 0.35, WeightKg: 1.1, AttackBonus: 10, IsWooden: true},
	"dagger_bone_hunting":         {ID: "dagger_bone_hunting", Name: "Boar-Bone Skinning Dagger", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "dagger", ReachMeters: 2.2, BaseCopper: 165, Elasticity: 0.48, WeightKg: 0.6, AttackBonus: 16},
	"sword_goblin_scimitar":       {ID: "sword_goblin_scimitar", Name: "Jagged Goblin Scimitar", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "one_handed_sword", ReachMeters: 2.6, BaseCopper: 290, Elasticity: 0.50, WeightKg: 1.6, AttackBonus: 19},
	"dagger_shadow":               {ID: "dagger_shadow", Name: "Silent Shadow Stiletto", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "dagger", ReachMeters: 2.3, BaseCopper: 520, Elasticity: 0.58, WeightKg: 0.5, AttackBonus: 22},
	"bow_ashwood_hunter":          {ID: "bow_ashwood_hunter", Name: "Ashwood Hunter Longbow", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "bow_archery", ReachMeters: 18.0, BaseCopper: 480, Elasticity: 0.54, WeightKg: 1.3, AttackBonus: 21},
	"spear_iron_hunter":           {ID: "spear_iron_hunter", Name: "Forged Iron Hunting Spear", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "spear", ReachMeters: 3.4, BaseCopper: 460, Elasticity: 0.52, WeightKg: 2.6, AttackBonus: 24},
	"greatsword_iron_heavy":       {ID: "greatsword_iron_heavy", Name: "Heavy Iron Claymore", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "two_handed_sword", ReachMeters: 3.0, BaseCopper: 680, Elasticity: 0.54, WeightKg: 4.0, AttackBonus: 30},
	"sword_iron_long":             {ID: "sword_iron_long", Name: "Tempered Iron Longsword", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "one_handed_sword", ReachMeters: 2.7, BaseCopper: 950, Elasticity: 0.55, WeightKg: 2.1, AttackBonus: 26},
	"spear_catacomb_steel":        {ID: "spear_catacomb_steel", Name: "Ancient Catacomb Spear", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "spear", ReachMeters: 3.5, BaseCopper: 1450, Elasticity: 0.58, WeightKg: 2.8, AttackBonus: 31},
	"spear_blood_tusk":            {ID: "spear_blood_tusk", Name: "Blood-Tusk Bone Halberd", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "spear", ReachMeters: 3.6, BaseCopper: 2250, Elasticity: 0.62, WeightKg: 3.4, AttackBonus: 36},
	"bow_heartwood_master":        {ID: "bow_heartwood_master", Name: "Heartwood Master Recurve", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "bow_archery", ReachMeters: 18.0, BaseCopper: 2900, Elasticity: 0.64, WeightKg: 1.4, AttackBonus: 38},
	"blade_silver_fang":           {ID: "blade_silver_fang", Name: "Silver-Edged Alpha Fang Blade", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "one_handed_sword", ReachMeters: 2.7, BaseCopper: 4800, Elasticity: 0.65, WeightKg: 2.3, AttackBonus: 42},
	"rapier_lambent_light":        {ID: "rapier_lambent_light", Name: "Lambent Light Mithril-Steel Rapier", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "one_handed_sword", ReachMeters: 2.8, BaseCopper: 6400, Elasticity: 0.65, WeightKg: 1.5, AttackBonus: 46},
	"cleaver_warchief_krag":       {ID: "cleaver_warchief_krag", Name: "War-Chief Krag's Great Cleaver", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "two_handed_sword", ReachMeters: 3.1, BaseCopper: 7200, Elasticity: 0.65, WeightKg: 4.4, AttackBonus: 52},
	"greatsword_ashen_knight":     {ID: "greatsword_ashen_knight", Name: "Ashen Knight's Relic Greatsword", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "two_handed_sword", ReachMeters: 3.2, BaseCopper: 9800, Elasticity: 0.65, WeightKg: 4.8, AttackBonus: 58},
	"sword_elucidator_masterwork": {ID: "sword_elucidator_masterwork", Name: "Obsidian Elucidator Longsword", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", WeaponClass: "one_handed_sword", ReachMeters: 2.8, BaseCopper: 12500, Elasticity: 0.65, WeightKg: 2.4, AttackBonus: 62},
	"shield_oak_kite":             {ID: "shield_oak_kite", Name: "Iron-Rimmed Oak Kite Shield", Category: "WEAPON", EquipSlot: "SECONDARY_WEAPON", WeaponClass: "shield_guard", BaseCopper: 310, Elasticity: 0.48, WeightKg: 3.2, DefenseBonus: 9},
	"shield_iron_kite":            {ID: "shield_iron_kite", Name: "Sentinel Forged Tower Shield", Category: "WEAPON", EquipSlot: "SECONDARY_WEAPON", WeaponClass: "shield_guard", BaseCopper: 1350, Elasticity: 0.58, WeightKg: 4.6, DefenseBonus: 16},

	// 13 Unique World & Mob-Dropped Artifacts (EquipSlot: ARTIFACT)
	"artifact_lucky_horn":       {ID: "artifact_lucky_horn", Name: "Horned Rabbit Lucky Talisman", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 110, Elasticity: 0.62, WeightKg: 0.15, CarryBonusKg: 5.0},
	"artifact_amber_charm":      {ID: "artifact_amber_charm", Name: "Sunlit Fox Amber Charm", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 240, Elasticity: 0.62, WeightKg: 0.15, WarmthBonus: 0.25},
	"artifact_dew_core":         {ID: "artifact_dew_core", Name: "Pure Slime Dew-Core", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 190, Elasticity: 0.60, WeightKg: 0.20, DefenseBonus: 2},
	"artifact_tusk_pendant":     {ID: "artifact_tusk_pendant", Name: "Ivory Boar-Tusk Pendant", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 420, Elasticity: 0.62, WeightKg: 0.25, AttackBonus: 4},
	"artifact_river_tear":       {ID: "artifact_river_tear", Name: "Emerald River Tear Relic", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 680, Elasticity: 0.64, WeightKg: 0.20, DefenseBonus: 4, WarmthBonus: 0.20},
	"artifact_wolf_fang_totem":  {ID: "artifact_wolf_fang_totem", Name: "Gray Wolf Fang Totem", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 760, Elasticity: 0.64, WeightKg: 0.25, AttackBonus: 6},
	"artifact_moonpetal_brooch": {ID: "artifact_moonpetal_brooch", Name: "Moonpetal & Royal Honey Relic", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 920, Elasticity: 0.64, WeightKg: 0.15, DefenseBonus: 5, WarmthBonus: 0.25},
	"artifact_bear_claw_crest":  {ID: "artifact_bear_claw_crest", Name: "Timber Bear Claw Crest", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 1650, Elasticity: 0.65, WeightKg: 0.40, AttackBonus: 8, CarryBonusKg: 12.0},
	"artifact_night_eye_gem":    {ID: "artifact_night_eye_gem", Name: "Night-Eye Obsidian Gem", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 2200, Elasticity: 0.65, WeightKg: 0.20, AttackBonus: 10},
	"artifact_goblin_warhorn":   {ID: "artifact_goblin_warhorn", Name: "War-Chief's Brass Warhorn", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 2850, Elasticity: 0.65, WeightKg: 0.80, AttackBonus: 11, DefenseBonus: 5},
	"artifact_silver_signet":    {ID: "artifact_silver_signet", Name: "Ancient Sunken Silver Signet", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 3400, Elasticity: 0.65, WeightKg: 0.15, DefenseBonus: 10},
	"artifact_heart_root_core":  {ID: "artifact_heart_root_core", Name: "Heart-Root Guardian Core", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 5600, Elasticity: 0.65, WeightKg: 0.65, DefenseBonus: 14, WarmthBonus: 0.40},
	"artifact_sword_god_crest":  {ID: "artifact_sword_god_crest", Name: "Crest of the Sword God", Category: "ARTIFACT", EquipSlot: "ARTIFACT", BaseCopper: 11000, Elasticity: 0.65, WeightKg: 0.30, AttackBonus: 16, DefenseBonus: 12},
}

// WeaponSkillAndReach resolves the active martial skill & physical reach for a weapon template ID.
func WeaponSkillAndReach(weaponTemplateID string) (skillID string, reachMeters float64) {
	if weaponTemplateID == "" {
		return "unarmed", 2.0
	}
	if tpl, ok := Catalog[weaponTemplateID]; ok {
		sk := tpl.WeaponClass
		if sk == "" {
			sk = "one_handed_sword"
		}
		reach := tpl.ReachMeters
		if reach <= 0 {
			reach = 2.6
		}
		return sk, reach
	}
	return "one_handed_sword", 2.6
}

// CraftIngredient specifies one required material & quantity for an Artisan recipe.
type CraftIngredient struct {
	TemplateID string `json:"template_id"`
	Name       string `json:"name"`
	Qty        int    `json:"qty"`
}

// CraftRecipe defines an authoritative Village Artisan crafting blueprint backed by UUIDv7 materials & RMT fees.
type CraftRecipe struct {
	RecipeID   string            `json:"recipe_id"`
	Station    string            `json:"station"` // BLACKSMITH, ALCHEMIST_HEALER, TANNER_TAILOR, BUTCHER, MILLER_BAKER, CARPENTER
	OutputID   string            `json:"output_id"`
	OutputName string            `json:"output_name"`
	SkillID    string            `json:"skill_id"`
	FeeCopper  int64             `json:"fee_copper"`
	Inputs     []CraftIngredient `json:"inputs"`
}

// CraftCatalog defines all craftable village gear, potions, rations, and bows.
var CraftCatalog = []CraftRecipe{
	{
		RecipeID: "craft_sword_iron_long", Station: "BLACKSMITH", OutputID: "sword_iron_long", OutputName: "Tempered Iron Longsword",
		SkillID: "blacksmithing", FeeCopper: 25,
		Inputs: []CraftIngredient{{TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 2}},
	},
	{
		RecipeID: "craft_spear_iron_hunter", Station: "BLACKSMITH", OutputID: "spear_iron_hunter", OutputName: "Forged Iron Hunting Spear",
		SkillID: "blacksmithing", FeeCopper: 20,
		Inputs: []CraftIngredient{{TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 2}},
	},
	{
		RecipeID: "craft_greatsword_iron_heavy", Station: "BLACKSMITH", OutputID: "greatsword_iron_heavy", OutputName: "Heavy Iron Claymore",
		SkillID: "blacksmithing", FeeCopper: 35,
		Inputs: []CraftIngredient{{TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 4}},
	},
	{
		RecipeID: "craft_chest_iron_brigandine", Station: "BLACKSMITH", OutputID: "chest_iron_brigandine", OutputName: "Iron-Studded Brigandine",
		SkillID: "blacksmithing", FeeCopper: 40,
		Inputs: []CraftIngredient{{TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 3}, {TemplateID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Qty: 1}},
	},
	{
		RecipeID: "craft_blade_silver_fang", Station: "BLACKSMITH", OutputID: "blade_silver_fang", OutputName: "Silver-Edged Alpha Fang Blade",
		SkillID: "blacksmithing", FeeCopper: 80,
		Inputs: []CraftIngredient{{TemplateID: "silver_ore", Name: "Pure Silver Ore", Qty: 2}, {TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 1}},
	},
	{
		RecipeID: "craft_coagulant_salve", Station: "ALCHEMIST_HEALER", OutputID: "coagulant_salve", OutputName: "Wound Coagulant Salve",
		SkillID: "alchemy", FeeCopper: 12,
		Inputs: []CraftIngredient{{TemplateID: "crimson_bloodroot", Name: "Crimson Bloodroot Herb", Qty: 1}},
	},
	{
		RecipeID: "craft_potion_slime_gel", Station: "ALCHEMIST_HEALER", OutputID: "potion_slime_gel", OutputName: "Refined Slime Healing Gel",
		SkillID: "alchemy", FeeCopper: 14,
		Inputs: []CraftIngredient{{TemplateID: "crimson_bloodroot", Name: "Crimson Bloodroot Herb", Qty: 1}, {TemplateID: "carrot_bundle", Name: "Fresh Farm Carrots", Qty: 1}},
	},
	{
		RecipeID: "craft_cloak_wolf_hide", Station: "TANNER_TAILOR", OutputID: "cloak_wolf_hide", OutputName: "Reinforced Wolf-Hide Cloak",
		SkillID: "leather_tailor", FeeCopper: 20,
		Inputs: []CraftIngredient{{TemplateID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Qty: 2}},
	},
	{
		RecipeID: "craft_cloak_shadow_panther", Station: "TANNER_TAILOR", OutputID: "cloak_shadow_panther", OutputName: "Midnight Shadow Panther Cloak",
		SkillID: "leather_tailor", FeeCopper: 45,
		Inputs: []CraftIngredient{{TemplateID: "shadow_pelt", Name: "Midnight Shadow Panther Pelt", Qty: 1}, {TemplateID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Qty: 1}},
	},
	{
		RecipeID: "craft_backpack_pelt_sling", Station: "TANNER_TAILOR", OutputID: "backpack_pelt_sling", OutputName: "Hunter's Reinforced Corpse Sling",
		SkillID: "leather_tailor", FeeCopper: 25,
		Inputs: []CraftIngredient{{TemplateID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Qty: 2}},
	},
	{
		RecipeID: "craft_smoked_boar_jerky", Station: "BUTCHER", OutputID: "smoked_boar_jerky", OutputName: "Smoked Boar Jerky",
		SkillID: "cooking", FeeCopper: 4,
		Inputs: []CraftIngredient{{TemplateID: "raw_boar_meat", Name: "Raw Boar Cut", Qty: 1}},
	},
	{
		RecipeID: "craft_smoked_wolf_jerky", Station: "BUTCHER", OutputID: "smoked_boar_jerky", OutputName: "Smoked Wolf Jerky",
		SkillID: "cooking", FeeCopper: 4,
		Inputs: []CraftIngredient{{TemplateID: "raw_wolf_meat", Name: "Raw Wolf Cut", Qty: 1}},
	},
	{
		RecipeID: "craft_bread_village_loaf", Station: "MILLER_BAKER", OutputID: "bread_village_loaf", OutputName: "Village Wheat Loaf",
		SkillID: "cooking", FeeCopper: 2,
		Inputs: []CraftIngredient{{TemplateID: "wheat_grain", Name: "Golden Wheat Sheaf", Qty: 2}},
	},
	{
		RecipeID: "craft_bow_ashwood_hunter", Station: "CARPENTER", OutputID: "bow_ashwood_hunter", OutputName: "Ashwood Hunter Longbow",
		SkillID: "carpentry", FeeCopper: 30,
		Inputs: []CraftIngredient{{TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 1}, {TemplateID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Qty: 1}},
	},
	{
		RecipeID: "craft_shield_oak_kite", Station: "CARPENTER", OutputID: "shield_oak_kite", OutputName: "Iron-Rimmed Oak Kite Shield",
		SkillID: "carpentry", FeeCopper: 18,
		Inputs: []CraftIngredient{{TemplateID: "iron_ore", Name: "Raw Iron Ore", Qty: 1}},
	},
}

// RecipesForStation returns all recipes craftable at the given NPC role/station.
func RecipesForStation(station string) []CraftRecipe {
	var out []CraftRecipe
	for _, r := range CraftCatalog {
		if r.Station == station {
			out = append(out, r)
		}
	}
	return out
}

// FindRecipe returns a CraftRecipe by ID.
func FindRecipe(recipeID string) (CraftRecipe, bool) {
	for _, r := range CraftCatalog {
		if r.RecipeID == recipeID {
			return r, true
		}
	}
	return CraftRecipe{}, false
}

// DynamicSellPrice implements Volume 2 Section 3.1 exact supply/demand pricing formula:
// P_sell = P_base * clamp(((S_target + 1) / (S_cur + 1))^alpha, 0.55, 2.40) * M_quality * (1 + taxRate)
func DynamicSellPrice(baseCopper int64, targetStock, currentStock int, alpha, qualityGrade, taxRate float64) int64 {
	if baseCopper <= 0 {
		return 1
	}
	if alpha <= 0 {
		alpha = 0.45
	}
	if qualityGrade <= 0 {
		qualityGrade = 1.0
	}
	ratio := float64(targetStock+1) / float64(currentStock+1)
	demandFactor := math.Pow(ratio, alpha)
	if demandFactor < 0.55 {
		demandFactor = 0.55
	} else if demandFactor > 2.40 {
		demandFactor = 2.40
	}
	price := float64(baseCopper) * demandFactor * qualityGrade * (1.0 + taxRate)
	if price < 1.0 {
		return 1
	}
	return int64(math.Round(price))
}

// DynamicBuyOffer calculates what an NPC merchant/butcher pays a player for goods or corpses.
// Improves from 0.72 up to 0.85 based on Bartering skill (0..100) and Silver Tongue trait.
func DynamicBuyOffer(sellPrice int64, barteringLevel int, hasSilverTongue bool, freshness float64) int64 {
	spread := 0.72 + float64(barteringLevel)*0.0011
	if hasSilverTongue {
		spread += 0.04
	}
	if spread > 0.85 {
		spread = 0.85
	}
	freshFactor := math.Max(0.25, math.Min(1.0, freshness/100.0))
	offer := float64(sellPrice) * spread * freshFactor
	if offer < 1.0 {
		return 1
	}
	return int64(math.Round(offer))
}

// DecayFreshness reduces item freshness based on elapsed in-game hours.
func DecayFreshness(currentFreshness, spoilHoursIG, elapsedGameHours float64) float64 {
	if spoilHoursIG <= 0 || currentFreshness <= 0 {
		return currentFreshness
	}
	loss := (elapsedGameHours / spoilHoursIG) * 100.0
	next := currentFreshness - loss
	if next < 0 {
		return 0
	}
	return next
}
