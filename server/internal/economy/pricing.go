package economy

import "math"

// ItemTemplate defines base intrinsic economics, weight, spoilage, and nourishment stats.
type ItemTemplate struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	Category      string  `json:"category"` // WEAPON, OUTFIT, FOOD, CORPSE, MATERIAL, HERB, ORE, POTION
	EquipSlot     string  `json:"equip_slot,omitempty"`
	BaseCopper    int64   `json:"base_copper"`
	Elasticity    float64 `json:"elasticity"`      // 0.35 staples .. 0.65 luxuries
	WeightKg      float64 `json:"weight_kg"`
	SpoilHoursIG  float64 `json:"spoil_hours_ig"`  // 0 = non-perishable
	HungerRestore float64 `json:"hunger_restore"`
	ThirstRestore float64 `json:"thirst_restore"`
	EnergyRestore float64 `json:"energy_restore"`
	WarmthRestore float64 `json:"warmth_restore"`
}

// Catalog holds the authoritative closed-loop economic templates shared by NPCs, crafting, and players.
var Catalog = map[string]ItemTemplate{
	"wheat_grain":         {ID: "wheat_grain", Name: "Golden Wheat Sheaf", Category: "MATERIAL", BaseCopper: 3, Elasticity: 0.38, WeightKg: 0.8, SpoilHoursIG: 72},
	"carrot_bundle":       {ID: "carrot_bundle", Name: "Fresh Farm Carrots", Category: "FOOD", BaseCopper: 4, Elasticity: 0.40, WeightKg: 0.6, SpoilHoursIG: 36, HungerRestore: 14, ThirstRestore: 5, EnergyRestore: 6},
	"bread_village_loaf":  {ID: "bread_village_loaf", Name: "Village Wheat Loaf", Category: "FOOD", BaseCopper: 6, Elasticity: 0.38, WeightKg: 0.4, SpoilHoursIG: 24, HungerRestore: 28, EnergyRestore: 14},
	"raw_boar_meat":       {ID: "raw_boar_meat", Name: "Raw Boar Cut", Category: "MATERIAL", BaseCopper: 18, Elasticity: 0.48, WeightKg: 1.5, SpoilHoursIG: 8},
	"raw_wolf_meat":       {ID: "raw_wolf_meat", Name: "Raw Wolf Cut", Category: "MATERIAL", BaseCopper: 12, Elasticity: 0.48, WeightKg: 1.2, SpoilHoursIG: 8},
	"raw_venison":         {ID: "raw_venison", Name: "Prime Forest Venison", Category: "MATERIAL", BaseCopper: 26, Elasticity: 0.52, WeightKg: 1.6, SpoilHoursIG: 8},
	"hearty_boar_stew":    {ID: "hearty_boar_stew", Name: "Hearty Boar Stew", Category: "FOOD", BaseCopper: 28, Elasticity: 0.45, WeightKg: 0.7, SpoilHoursIG: 3, HungerRestore: 65, ThirstRestore: 25, EnergyRestore: 45, WarmthRestore: 35},
	"spiced_ale_mug":      {ID: "spiced_ale_mug", Name: "Spiced Tavern Ale", Category: "FOOD", BaseCopper: 8, Elasticity: 0.42, WeightKg: 0.5, SpoilHoursIG: 12, HungerRestore: 6, ThirstRestore: 42, EnergyRestore: 18, WarmthRestore: 20},
	"smoked_boar_jerky":   {ID: "smoked_boar_jerky", Name: "Smoked Boar Jerky", Category: "FOOD", BaseCopper: 24, Elasticity: 0.45, WeightKg: 0.3, SpoilHoursIG: 168, HungerRestore: 38, EnergyRestore: 20},
	"boar_corpse_whole":   {ID: "boar_corpse_whole", Name: "Whole Wild Boar Carcass", Category: "CORPSE", BaseCopper: 95, Elasticity: 0.55, WeightKg: 58.0, SpoilHoursIG: 2.5},
	"wolf_corpse_whole":   {ID: "wolf_corpse_whole", Name: "Whole Gray Wolf Carcass", Category: "CORPSE", BaseCopper: 75, Elasticity: 0.55, WeightKg: 36.0, SpoilHoursIG: 2.5},
	"wolf_pelt_intact":    {ID: "wolf_pelt_intact", Name: "Intact Gray Wolf Pelt", Category: "MATERIAL", BaseCopper: 48, Elasticity: 0.58, WeightKg: 2.5},
	"shadow_pelt":         {ID: "shadow_pelt", Name: "Midnight Shadow Panther Pelt", Category: "MATERIAL", BaseCopper: 260, Elasticity: 0.65, WeightKg: 3.2},
	"crimson_bloodroot":   {ID: "crimson_bloodroot", Name: "Crimson Bloodroot Herb", Category: "HERB", BaseCopper: 90, Elasticity: 0.65, WeightKg: 0.2, SpoilHoursIG: 48},
	"coagulant_salve":     {ID: "coagulant_salve", Name: "Wound Coagulant Salve", Category: "POTION", BaseCopper: 65, Elasticity: 0.55, WeightKg: 0.25},
	"iron_ore":            {ID: "iron_ore", Name: "Raw Iron Ore", Category: "ORE", BaseCopper: 22, Elasticity: 0.50, WeightKg: 3.0},
	"silver_ore":          {ID: "silver_ore", Name: "Pure Silver Ore", Category: "ORE", BaseCopper: 180, Elasticity: 0.60, WeightKg: 3.5},
	"gold_ore":            {ID: "gold_ore", Name: "Raw Gold Ore", Category: "ORE", BaseCopper: 950, Elasticity: 0.65, WeightKg: 4.5},
	"cloak_wolf_hide":     {ID: "cloak_wolf_hide", Name: "Reinforced Wolf-Hide Cloak", Category: "OUTFIT", EquipSlot: "CLOAK", BaseCopper: 340, Elasticity: 0.58, WeightKg: 2.8},
	"sword_wooden_dojo":   {ID: "sword_wooden_dojo", Name: "Oak Training Sword", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", BaseCopper: 35, Elasticity: 0.35, WeightKg: 1.1},
	"sword_iron_long":     {ID: "sword_iron_long", Name: "Tempered Iron Longsword", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", BaseCopper: 950, Elasticity: 0.55, WeightKg: 2.1},
	"blade_silver_fang":   {ID: "blade_silver_fang", Name: "Silver-Edged Alpha Fang Blade", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", BaseCopper: 4800, Elasticity: 0.65, WeightKg: 2.3},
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
