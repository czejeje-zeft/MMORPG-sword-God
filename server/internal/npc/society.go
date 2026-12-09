package npc

import (
	"context"
	"errors"
	"fmt"
	"math"
	"sync"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/economy"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/store"
	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

// Role defines every authentic social, economic, family, school, and law profession in Desa Pemula.
type Role string

const (
	RoleChief            Role = "VILLAGE_CHIEF"
	RoleTreasuryClerk    Role = "TREASURY_CLERK"
	RoleTownCrier        Role = "TOWN_CRIER"
	RoleKnightCaptain    Role = "KNIGHT_CAPTAIN"
	RoleDrillInstructor  Role = "KNIGHT_INSTRUCTOR"
	RoleKnightPatrol     Role = "KNIGHT_PATROL"
	RoleKnightSquire     Role = "KNIGHT_SQUIRE"
	RoleAcademyScholar   Role = "ACADEMY_SCHOLAR"
	RoleSchoolChild      Role = "SCHOOL_CHILD"
	RoleFarmer           Role = "FARMER"
	RoleRancher          Role = "RANCHER"
	RoleWoodcutter       Role = "WOODCUTTER"
	RoleMiner            Role = "MINER"
	RoleHunterFisher     Role = "HUNTER_FISHER"
	RoleButcher          Role = "BUTCHER"
	RoleMillerBaker      Role = "MILLER_BAKER"
	RoleBlacksmith       Role = "BLACKSMITH"
	RoleTannerTailor     Role = "TANNER_TAILOR"
	RoleAlchemistHealer  Role = "ALCHEMIST_HEALER"
	RoleCarpenter        Role = "CARPENTER"
	RoleMarketVendor     Role = "MARKET_VENDOR"
	RoleRestaurantStaff  Role = "RESTAURANT_STAFF"
	RoleMotelStaff       Role = "MOTEL_STAFF"
	RolePorter           Role = "CART_PORTER"
	RoleElderHomemaker   Role = "ELDER_HOMEMAKER"
)

// Activity tracks what an NPC is physically doing right now on the 24-hour clock.
type Activity string

const (
	ActSleeping      Activity = "SLEEPING_HOME"
	ActWorking       Activity = "WORKING"
	ActAttendingSch  Activity = "ATTENDING_SCHOOL"
	ActRecessPlay    Activity = "SCHOOLYARD_PLAY"
	ActEatingLunch   Activity = "EATING_RESTAURANT"
	ActShopping      Activity = "SHOPPING_MARKET"
	ActFamilyDinner  Activity = "FAMILY_DINNER"
	ActPatrolling    Activity = "KNIGHT_PATROL"
	ActPursuingCrim  Activity = "KNIGHT_PURSUIT"
	ActDrilling      Activity = "DOJO_DRILLING"
	ActFleeingReport Activity = "REPORTING_CRIME"
)

// Resident represents one of the 156 living NPC citizens of Desa Pemula.
type Resident struct {
	ID            string         `json:"id"`
	Name          string         `json:"name"`
	Age           int            `json:"age"`
	HouseholdID   int            `json:"household_id"` // 1..48
	Role          Role           `json:"role"`
	IsChild       bool           `json:"is_child"`
	IsKnight      bool           `json:"is_knight"`
	WalletID      string         `json:"wallet_id"`
	HomePos       world.Vec3     `json:"home_pos"`
	WorkPos       world.Vec3     `json:"work_pos"`
	X             float64        `json:"x"`
	Y             float64        `json:"y"`
	Z             float64        `json:"z"`
	Yaw           float64        `json:"yaw"`
	TargetX       float64        `json:"target_x"`
	TargetZ       float64        `json:"target_z"`
	Activity      Activity       `json:"activity"`
	ShiftNight    bool           `json:"shift_night"`
	PursuitTarget string         `json:"pursuit_target,omitempty"`
	Inventory     map[string]int `json:"inventory"`
	TargetStock   map[string]int `json:"target_stock"`
}

// Society manages all 156 living residents across 48 households, their 24h schedules,
// and closed-loop real-world production & trade backed by the ACID double-entry store.
type Society struct {
	mu           sync.RWMutex
	store        *store.Store
	grid         *world.SpatialGrid
	residents    []*Resident
	byID         map[string]*Resident
	villageTax   float64 // 0.05 (5%) dynamic sales tax controlled by Village Chief
	lastProdHour int
}

// NewSociety deterministically seeds all 156 residents across 48 real family households
// and initializes their finite double-entry wallets from the Village Treasury reserve.
func NewSociety(ctx context.Context, st *store.Store, grid *world.SpatialGrid) (*Society, error) {
	soc := &Society{
		store:        st,
		grid:         grid,
		residents:    make([]*Resident, 0, 156),
		byID:         make(map[string]*Resident, 156),
		villageTax:   0.05,
		lastProdHour: -1,
	}

	type blueprint struct {
		role        Role
		count       int
		ageBase     int
		workRect    world.Rect2D
		workOffsetX float64
		workOffsetZ float64
		seedCopper  int64
		stock       map[string]int
	}

	// Exact 156-NPC census matching Master Bible Volume 2 Section 4.1!
	specs := []blueprint{
		{RoleChief, 1, 52, world.ChiefManorRect, 0, 0, 2000, nil},
		{RoleTreasuryClerk, 2, 41, world.ChiefManorRect, 18, -10, 800, nil},
		{RoleTownCrier, 2, 33, world.Rect2D{MinX: -30, MaxX: 30, MinZ: -30, MaxZ: 30}, 0, 0, 150, nil},
		{RoleKnightCaptain, 1, 39, world.KnightDojoRect, 0, 0, 1500, nil},
		{RoleDrillInstructor, 3, 34, world.KnightDojoRect, -30, 25, 600, map[string]int{"sword_wooden_dojo": 12}},
		{RoleKnightPatrol, 16, 26, world.KnightDojoRect, 20, -20, 350, nil},
		{RoleKnightSquire, 6, 17, world.KnightDojoRect, -15, -15, 120, nil},
		{RoleAcademyScholar, 4, 46, world.SchoolAcademyRect, 0, 0, 600, nil},
		{RoleSchoolChild, 22, 8, world.SchoolAcademyRect, -20, 15, 15, nil},
		{RoleFarmer, 14, 32, world.Rect2D{MinX: -280, MaxX: 280, MinZ: -680, MaxZ: -540}, 0, 0, 450, map[string]int{"wheat_grain": 24, "carrot_bundle": 18}},
		{RoleRancher, 6, 36, world.Rect2D{MinX: -660, MaxX: -540, MinZ: -320, MaxZ: 180}, 0, 0, 480, map[string]int{"raw_boar_meat": 6}},
		{RoleWoodcutter, 5, 29, world.Rect2D{MinX: -320, MaxX: 280, MinZ: 560, MaxZ: 680}, 0, 0, 320, nil},
		{RoleMiner, 5, 31, world.Rect2D{MinX: 560, MaxX: 690, MinZ: -180, MaxZ: 220}, 0, 0, 420, map[string]int{"iron_ore": 14}},
		{RoleHunterFisher, 6, 28, world.Rect2D{MinX: -680, MaxX: -560, MinZ: -200, MaxZ: 200}, 0, 0, 380, map[string]int{"raw_venison": 4}},
		{RoleButcher, 4, 38, world.ButcherRect, 0, 0, 4500, map[string]int{"raw_boar_meat": 16, "smoked_boar_jerky": 14}},
		{RoleMillerBaker, 4, 35, world.MillBakeryRect, 0, 0, 2200, map[string]int{"bread_village_loaf": 28}},
		{RoleBlacksmith, 5, 42, world.BlacksmithRect, 0, 0, 6500, map[string]int{"sword_wooden_dojo": 6, "sword_iron_long": 5, "spear_iron_hunter": 3, "greatsword_iron_heavy": 2, "shield_oak_kite": 4, "chest_iron_brigandine": 3, "boots_iron_shod": 4, "gloves_steel_gauntlets": 3, "belt_scabbard_cross": 4, "iron_ore": 12}},
		{RoleTannerTailor, 5, 33, world.TannerTailorRect, 0, 0, 3200, map[string]int{"tunic_crimson_duelist": 3, "tunic_ranger_moss": 4, "trousers_wool_travel": 6, "trousers_leather_scout": 4, "boots_leather_worn": 6, "chest_boar_leather": 3, "cloak_traveler_wool": 5, "cloak_wolf_hide": 4, "gloves_leather_wraps": 5, "backpack_explorer_pack": 5, "backpack_pelt_sling": 3, "wolf_pelt_intact": 6}},
		{RoleAlchemistHealer, 4, 44, world.AlchemistRect, 0, 0, 3000, map[string]int{"coagulant_salve": 12, "potion_slime_gel": 10, "bandage_linen": 20, "crimson_bloodroot": 4}},
		{RoleCarpenter, 3, 37, world.CarpenterRect, 0, 0, 1200, map[string]int{"sword_wooden_dojo": 10, "bow_ashwood_hunter": 4, "shield_oak_kite": 4}},
		{RoleMarketVendor, 14, 31, world.GrandMarketRect, 0, 0, 2600, map[string]int{"bread_village_loaf": 12, "carrot_bundle": 12, "smoked_boar_jerky": 8, "bandage_linen": 10, "cloak_traveler_wool": 3, "backpack_explorer_pack": 3}},
		{RoleRestaurantStaff, 6, 29, world.RestaurantRect, 0, 0, 3800, map[string]int{"hearty_boar_stew": 18, "spiced_ale_mug": 30, "bread_village_loaf": 16, "smoked_boar_jerky": 10}},
		{RoleMotelStaff, 4, 36, world.MotelRect, 0, 0, 1800, nil},
		{RolePorter, 4, 24, world.GrandMarketRect, -35, 10, 260, nil},
		{RoleElderHomemaker, 10, 58, world.PlazaCenterRect(), 0, 0, 400, nil},
	}

	firstNames := []string{"Alden", "Bram", "Celia", "Dorian", "Elena", "Fiora", "Garrick", "Hana", "Ivor", "Juna", "Kael", "Lina", "Maren", "Nolan", "Orin", "Pia", "Quinn", "Rowan", "Sera", "Taro", "Una", "Vance", "Wren", "Yuki"}
	familyNames := []string{"Ashford", "Brook", "Cinder", "Dale", "Elmwood", "Frost", "Greenfield", "Hawthorn", "Ironwood", "Kestrel", "Lark", "Meadows", "North", "Oakley", "Pine", "Rivers", "Stone", "Thorn", "Vale", "West", "Yarrow", "Barley", "Copper", "Miller"}

	idx := 0
	for _, sp := range specs {
		for k := 0; k < sp.count; k++ {
			idx++
			hh := ((idx - 1) % 48) + 1
			home := world.HouseholdPos(hh)
			wc := sp.workRect.Center()
			wx := wc.X + sp.workOffsetX + float64((k%4)-2)*10.0
			wz := wc.Z + sp.workOffsetZ + float64((k/4)-1)*10.0
			work := world.Vec3{X: wx, Y: world.SurfaceHeightAt(wx, wz), Z: wz}

			npcID := fmt.Sprintf("NPC_%03d_%s", idx, sp.role)
			walletID := "WALLET_" + npcID
			if err := st.EnsureEconomyAccount(ctx, walletID, "NPC", npcID); err != nil {
				return nil, err
			}
			bal, _ := st.BalanceOf(ctx, walletID)
			if bal == 0 && sp.seedCopper > 0 {
				if err := st.TransferCopper(ctx, "", store.AccountVillageTreasury, walletID, sp.seedCopper, "NPC_WORKING_CAPITAL", npcID); err != nil {
					return nil, err
				}
			}

			inv := make(map[string]int)
			tgt := make(map[string]int)
			for itemID, qty := range sp.stock {
				inv[itemID] = qty
				tgt[itemID] = qty
			}

			startX, startZ := work.X, work.Z
			// Place some elders, town criers, and patrol Knights right around Central Plaza & Restaurant for immediate bustling life!
			if sp.role == RoleElderHomemaker && k < 5 {
				startX = -32.0 + float64(k)*16.0
				startZ = -12.0 + float64((k%2)*24)
			} else if sp.role == RoleKnightPatrol && k < 4 {
				startX = -22.0 + float64(k)*15.0
				startZ = 18.0
			} else if sp.role == RoleSchoolChild && k < 6 {
				startX = -65.0 + float64(k)*10.0
				startZ = 42.0
			}
			r := &Resident{
				ID:          npcID,
				Name:        fmt.Sprintf("%s %s", firstNames[idx%len(firstNames)], familyNames[(hh-1)%len(familyNames)]),
				Age:         sp.ageBase + (k % 6),
				HouseholdID: hh,
				Role:        sp.role,
				IsChild:     sp.role == RoleSchoolChild,
				IsKnight:    sp.role == RoleKnightCaptain || sp.role == RoleDrillInstructor || sp.role == RoleKnightPatrol || sp.role == RoleKnightSquire,
				WalletID:    walletID,
				HomePos:     home,
				WorkPos:     work,
				X:           startX,
				Y:           world.SurfaceHeightAt(startX, startZ),
				Z:           startZ,
				TargetX:     work.X,
				TargetZ:     work.Z,
				Activity:    ActWorking,
				ShiftNight:  sp.role == RoleKnightPatrol && k%2 == 1,
				Inventory:   inv,
				TargetStock: tgt,
			}
			soc.residents = append(soc.residents, r)
			soc.byID[r.ID] = r
			if grid != nil {
				grid.Upsert(r.ID, world.EntityNPC, r.X, r.Z)
			}
		}
	}

	return soc, nil
}

// Count returns total living NPC citizens (156).
func (s *Society) Count() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return len(s.residents)
}

// Get returns a single living resident by ID.
func (s *Society) Get(id string) (*Resident, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	r, ok := s.byID[id]
	return r, ok
}

// Residents returns a snapshot slice of all residents for witness/AI/network inspection.
func (s *Society) Residents() []*Resident {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]*Resident, len(s.residents))
	copy(out, s.residents)
	return out
}

// ByRole returns all residents matching role.
func (s *Society) ByRole(role Role) []*Resident {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var out []*Resident
	for _, r := range s.residents {
		if r.Role == role {
			out = append(out, r)
		}
	}
	return out
}

// Tick advances all 156 NPCs' 24-hour family/school/artisan/Knight schedules, locomotion,
// and closed-loop supply-chain production at 1 Hz (< 1 ms CPU).
func (s *Society) Tick(ctx context.Context, dt float64, clk world.ClockSnapshot) {
	s.mu.Lock()
	defer s.mu.Unlock()

	hour := clk.HourOfDay
	schoolCenter := world.SchoolAcademyRect.Center()
	restCenter := world.RestaurantRect.Center()
	marketCenter := world.GrandMarketRect.Center()

	for i, r := range s.residents {
		// Knights actively chasing a Red Player hold their tactical pursuit waypoint!
		if r.Activity == ActPursuingCrim && r.PursuitTarget != "" {
			moveResident(r, dt, 6.4, s.grid)
			continue
		}

		// Assign authentic 24-hour schedule destination by role & household rhythm.
		switch {
		case r.IsChild:
			switch {
			case hour >= 7.75 && hour < 12.0:
				r.Activity = ActAttendingSch
				r.TargetX, r.TargetZ = schoolCenter.X+float64((i%5)-2)*7.0, schoolCenter.Z+float64((i/5)%3)*6.0
			case hour >= 12.0 && hour < 13.0:
				r.Activity = ActRecessPlay
				r.TargetX, r.TargetZ = schoolCenter.X-30.0+float64((i%6)*6), schoolCenter.Z-25.0
			case hour >= 13.0 && hour < 14.0:
				r.Activity = ActAttendingSch
				r.TargetX, r.TargetZ = schoolCenter.X, schoolCenter.Z
			case hour >= 14.0 && hour < 19.0:
				r.Activity = ActFamilyDinner
				r.TargetX, r.TargetZ = r.HomePos.X+6.0, r.HomePos.Z+4.0
			default:
				r.Activity = ActSleeping
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			}
		case r.Role == RoleKnightPatrol:
			if (r.ShiftNight && (hour >= 19.0 || hour < 7.0)) || (!r.ShiftNight && hour >= 7.0 && hour < 19.0) {
				r.Activity = ActPatrolling
				gate := world.VillageGates[i%len(world.VillageGates)]
				// Patrol smoothly between assigned gate and Market/Plaza perimeter.
				phase := math.Sin(hour*1.2 + float64(i))
				r.TargetX = gate.X * (0.55 + 0.35*phase)
				r.TargetZ = gate.Z * (0.55 + 0.35*phase)
			} else {
				r.Activity = ActSleeping
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			}
		case r.Role == RoleDrillInstructor || r.Role == RoleKnightSquire:
			if hour >= 6.5 && hour < 18.5 {
				r.Activity = ActDrilling
				r.TargetX, r.TargetZ = r.WorkPos.X, r.WorkPos.Z
			} else {
				r.Activity = ActSleeping
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			}
		case r.Role == RoleRestaurantStaff:
			if hour >= 6.0 && hour < 23.5 {
				r.Activity = ActWorking
				r.TargetX, r.TargetZ = r.WorkPos.X, r.WorkPos.Z
			} else {
				r.Activity = ActSleeping
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			}
		case r.Role == RoleElderHomemaker:
			switch {
			case hour >= 9.0 && hour < 11.5:
				r.Activity = ActShopping
				r.TargetX, r.TargetZ = marketCenter.X+float64((i%4)-2)*10.0, marketCenter.Z
			case hour >= 12.0 && hour < 13.5:
				r.Activity = ActEatingLunch
				r.TargetX, r.TargetZ = restCenter.X+float64((i%4)-2)*5.0, restCenter.Z
			case hour >= 13.5 && hour < 20.5:
				r.Activity = ActFamilyDinner
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			default:
				r.Activity = ActSleeping
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			}
		default:
			// Farmers, Artisans, Merchants, Scholars, Chief
			switch {
			case hour >= 6.0 && hour < 12.0:
				r.Activity = ActWorking
				r.TargetX, r.TargetZ = r.WorkPos.X, r.WorkPos.Z
			case hour >= 12.0 && hour < 13.0:
				r.Activity = ActEatingLunch
				r.TargetX, r.TargetZ = restCenter.X+float64((i%6)-3)*4.0, restCenter.Z+float64((i%3)-1)*4.0
			case hour >= 13.0 && hour < 18.5:
				r.Activity = ActWorking
				r.TargetX, r.TargetZ = r.WorkPos.X, r.WorkPos.Z
			case hour >= 18.5 && hour < 21.0:
				r.Activity = ActFamilyDinner
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			default:
				r.Activity = ActSleeping
				r.TargetX, r.TargetZ = r.HomePos.X, r.HomePos.Z
			}
		}

		speed := 3.4
		if r.IsChild && r.Activity == ActRecessPlay {
			speed = 4.2
		}
		moveResident(r, dt, speed, s.grid)
	}

	// Hourly closed-loop supply-chain production tick (Farms -> Mill/Bakery -> Butcher -> Restaurant -> Market).
	curHourInt := int(hour) + clk.DayNumber*24
	if curHourInt != s.lastProdHour {
		s.lastProdHour = curHourInt
		s.runSupplyChainHourLocked(ctx, hour)
	}
}

func moveResident(r *Resident, dt, speed float64, grid *world.SpatialGrid) {
	dx := r.TargetX - r.X
	dz := r.TargetZ - r.Z
	dist := math.Hypot(dx, dz)
	if dist > 0.5 {
		step := math.Min(dist, speed*dt)
		r.X += (dx / dist) * step
		r.Z += (dz / dist) * step
		r.Y = world.SurfaceHeightAt(r.X, r.Z)
		r.Yaw = math.Atan2(-dx, -dz)
		if grid != nil {
			grid.Upsert(r.ID, world.EntityNPC, r.X, r.Z)
		}
	}
}

// runSupplyChainHourLocked executes real-world NPC-to-NPC physical production & trade using finite double-entry wallets.
func (s *Society) runSupplyChainHourLocked(ctx context.Context, hour float64) {
	if hour < 6.0 || hour > 21.0 {
		return
	}
	var farmers, bakers, butchers, chefs []*Resident
	for _, r := range s.residents {
		switch r.Role {
		case RoleFarmer:
			farmers = append(farmers, r)
		case RoleMillerBaker:
			bakers = append(bakers, r)
		case RoleButcher:
			butchers = append(butchers, r)
		case RoleRestaurantStaff:
			chefs = append(chefs, r)
		}
	}

	// 1. Farmers harvest real crops during daytime.
	for _, f := range farmers {
		if f.Inventory["wheat_grain"] < 30 {
			f.Inventory["wheat_grain"] += 2
		}
		if f.Inventory["carrot_bundle"] < 24 {
			f.Inventory["carrot_bundle"] += 1
		}
	}
	// 2. Bakers buy wheat from Farmers and bake fresh Village Wheat Loaves.
	if len(farmers) > 0 && len(bakers) > 0 {
		f, b := farmers[0], bakers[0]
		if f.Inventory["wheat_grain"] >= 2 && b.Inventory["bread_village_loaf"] < 35 {
			if err := s.store.TransferCopper(ctx, "", b.WalletID, f.WalletID, 6, "NPC_WHOLESALE", "wheat_grain"); err == nil {
				f.Inventory["wheat_grain"] -= 2
				b.Inventory["bread_village_loaf"] += 3
			}
		}
	}
	// 3. Restaurant Chef buys raw meat from Butcher + carrots from Farmer to cook real Hearty Boar Stew!
	if len(butchers) > 0 && len(chefs) > 0 && len(farmers) > 0 {
		bu, ch, fa := butchers[0], chefs[0], farmers[0]
		if bu.Inventory["raw_boar_meat"] >= 1 && fa.Inventory["carrot_bundle"] >= 1 && ch.Inventory["hearty_boar_stew"] < 24 {
			if err := s.store.TransferCopper(ctx, "", ch.WalletID, bu.WalletID, 18, "NPC_WHOLESALE", "raw_boar_meat"); err == nil {
				if err2 := s.store.TransferCopper(ctx, "", ch.WalletID, fa.WalletID, 4, "NPC_WHOLESALE", "carrot_bundle"); err2 == nil {
					bu.Inventory["raw_boar_meat"]--
					fa.Inventory["carrot_bundle"]--
					ch.Inventory["hearty_boar_stew"] += 2
				}
			}
		}
	}
}

// SellMonsterCorpseToButcher lets a player sell a hunted monster carcass to a Village Butcher
// paid strictly out of the Butcher's finite double-entry wallet, expanding real village meat supply!
func (s *Society) SellMonsterCorpseToButcher(ctx context.Context, charID, butcherID, corpseTemplateID string, freshness, qualityGrade float64, barteringLv int, silverTongue bool) (int64, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	bu, ok := s.byID[butcherID]
	if !ok || bu.Role != RoleButcher {
		return 0, errors.New("target NPC is not a Village Butcher")
	}
	tpl, ok := economy.Catalog[corpseTemplateID]
	if !ok {
		return 0, errors.New("unknown carcass template")
	}
	curMeat := bu.Inventory["raw_boar_meat"]
	sellAnchor := economy.DynamicSellPrice(tpl.BaseCopper, 12, curMeat, tpl.Elasticity, qualityGrade, s.villageTax)
	offer := economy.DynamicBuyOffer(sellAnchor, barteringLv, silverTongue, freshness)

	// Finite wallet check: Butcher CANNOT print magic money!
	if err := s.store.TransferCopper(ctx, "", bu.WalletID, store.PurseAccountID(charID), offer, "CORPSE_SALE", corpseTemplateID); err != nil {
		return 0, fmt.Errorf("butcher lacks coin to buy carcass right now: %w", err)
	}
	// Butcher breaks carcass down into real meat cuts for the Restaurant & Market!
	cuts := 4
	if corpseTemplateID == "wolf_corpse_whole" {
		cuts = 3
	}
	bu.Inventory["raw_boar_meat"] += cuts
	return offer, nil
}

// BuyRestaurantMeal purchases a real physical dish from The Golden Hearth Restaurant stock,
// splitting revenue + Village Tax cleanly via double-entry ledger, and returning nourishment stats.
func (s *Society) BuyRestaurantMeal(ctx context.Context, charID, dishTemplateID string) (int64, economy.ItemTemplate, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	tpl, ok := economy.Catalog[dishTemplateID]
	if !ok {
		return 0, economy.ItemTemplate{}, errors.New("unknown restaurant dish")
	}
	// Find a Restaurant Staff NPC with real physical stock of this dish!
	var seller *Resident
	for _, r := range s.residents {
		if r.Role == RoleRestaurantStaff && r.Inventory[dishTemplateID] > 0 {
			seller = r
			break
		}
	}
	if seller == nil {
		return 0, economy.ItemTemplate{}, errors.New("dish sold out — kitchen needs fresh meat or crops from hunters and farmers")
	}

	price := economy.DynamicSellPrice(tpl.BaseCopper, seller.TargetStock[dishTemplateID], seller.Inventory[dishTemplateID], tpl.Elasticity, 1.0, s.villageTax)
	tax := int64(math.Round(float64(price) * s.villageTax))
	net := price - tax
	txGroup := store.NewUUIDv7()

	if err := s.store.TransferCopper(ctx, txGroup, store.PurseAccountID(charID), seller.WalletID, net, "RESTAURANT_MEAL", dishTemplateID); err != nil {
		return 0, economy.ItemTemplate{}, err
	}
	if tax > 0 {
		if err := s.store.TransferCopper(ctx, txGroup, store.PurseAccountID(charID), store.AccountVillageTreasury, tax, "TAX", dishTemplateID); err != nil {
			return 0, economy.ItemTemplate{}, err
		}
	}
	seller.Inventory[dishTemplateID]--
	return price, tpl, nil
}

// DispatchKnightsToCrime redirects the closest available patrol Knights to pursue a witnessed Red/Orange criminal.
func (s *Society) DispatchKnightsToCrime(criminalCharID string, crimeX, crimeZ float64, squadSize int) int {
	s.mu.Lock()
	defer s.mu.Unlock()

	dispatched := 0
	for _, r := range s.residents {
		if !r.IsKnight || r.Activity == ActPursuingCrim {
			continue
		}
		if math.Hypot(r.X-crimeX, r.Z-crimeZ) <= 380.0 {
			r.Activity = ActPursuingCrim
			r.PursuitTarget = criminalCharID
			r.TargetX = crimeX
			r.TargetZ = crimeZ
			dispatched++
			if dispatched >= squadSize {
				break
			}
		}
	}
	return dispatched
}

// ShopMenuItem describes a physical item currently stocked by an NPC with dynamic supply/demand pricing.
type ShopMenuItem struct {
	TemplateID string `json:"template_id"`
	Name       string `json:"name"`
	Category   string `json:"category"`
	EquipSlot  string `json:"equip_slot,omitempty"`
	Stock      int    `json:"stock"`
	PriceCopper int64 `json:"price_copper"`
}

// InspectNPCMenu returns live finite wallet, inventory & dynamic prices for an NPC merchant/artisan/waitstaff.
func (s *Society) InspectNPCMenu(ctx context.Context, npcID string) (res *Resident, wallet int64, items []ShopMenuItem, err error) {
	s.mu.RLock()
	r, ok := s.byID[npcID]
	if !ok {
		s.mu.RUnlock()
		return nil, 0, nil, errors.New("NPC not found")
	}
	copyInv := make(map[string]int, len(r.Inventory))
	for k, v := range r.Inventory {
		copyInv[k] = v
	}
	copyTgt := make(map[string]int, len(r.TargetStock))
	for k, v := range r.TargetStock {
		copyTgt[k] = v
	}
	tax := s.villageTax
	s.mu.RUnlock()

	wallet, _ = s.store.BalanceOf(ctx, r.WalletID)
	items = make([]ShopMenuItem, 0, len(copyInv))
	for tid, qty := range copyInv {
		if qty <= 0 {
			continue
		}
		tpl, ok := economy.Catalog[tid]
		if !ok {
			continue
		}
		tgt := copyTgt[tid]
		if tgt <= 0 {
			tgt = qty
		}
		p := economy.DynamicSellPrice(tpl.BaseCopper, tgt, qty, tpl.Elasticity, 1.0, tax)
		items = append(items, ShopMenuItem{
			TemplateID:  tid,
			Name:        tpl.Name,
			Category:    tpl.Category,
			EquipSlot:   tpl.EquipSlot,
			Stock:       qty,
			PriceCopper: p,
		})
	}
	return r, wallet, items, nil
}

// BuyItemFromNPC purchases one unit of physical stock from an NPC via double-entry ledger + spawns UUIDv7 item.
func (s *Society) BuyItemFromNPC(ctx context.Context, charID, npcID, templateID string) (int64, store.ItemInstance, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	r, ok := s.byID[npcID]
	if !ok {
		return 0, store.ItemInstance{}, errors.New("NPC not found")
	}
	if r.Inventory[templateID] <= 0 {
		return 0, store.ItemInstance{}, errors.New("item out of stock at this merchant")
	}
	tpl, ok := economy.Catalog[templateID]
	if !ok {
		return 0, store.ItemInstance{}, errors.New("unknown item template")
	}
	tgt := r.TargetStock[templateID]
	if tgt <= 0 {
		tgt = r.Inventory[templateID]
	}
	price := economy.DynamicSellPrice(tpl.BaseCopper, tgt, r.Inventory[templateID], tpl.Elasticity, 1.0, s.villageTax)
	tax := int64(math.Round(float64(price) * s.villageTax))
	net := price - tax
	txGroup := store.NewUUIDv7()

	if err := s.store.TransferCopper(ctx, txGroup, store.PurseAccountID(charID), r.WalletID, net, "TRADE", templateID); err != nil {
		return 0, store.ItemInstance{}, err
	}
	if tax > 0 {
		if err := s.store.TransferCopper(ctx, txGroup, store.PurseAccountID(charID), store.AccountVillageTreasury, tax, "TAX", templateID); err != nil {
			return 0, store.ItemInstance{}, err
		}
	}
	r.Inventory[templateID]--

	it := store.ItemInstance{
		ItemUUID:      store.NewUUIDv7(),
		TemplateID:    tpl.ID,
		Name:          tpl.Name,
		Category:      tpl.Category,
		EquipSlot:     "",
		OwnerEntityID: charID,
		ContainerType: "PLAYER_BAG",
		Quantity:      1,
		Durability:    100,
		Freshness:     100,
		QualityGrade:  1.0,
		WeightKg:      tpl.WeightKg,
		CrafterID:     r.ID,
	}
	if _, err := s.store.CreateItemInstance(ctx, it); err != nil {
		return 0, store.ItemInstance{}, err
	}
	return price, it, nil
}

// SellItemToNPC sells an owned UUIDv7 item (looted weapon, artifact, pelt, or material) to an NPC paid from the NPC's finite wallet.
func (s *Society) SellItemToNPC(ctx context.Context, charID, npcID, itemUUID string, barteringLv int, silverTongue bool) (int64, string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	r, ok := s.byID[npcID]
	if !ok {
		return 0, "", errors.New("NPC not found")
	}
	it, err := s.store.ConsumeItemAtomic(ctx, charID, itemUUID)
	if err != nil {
		return 0, "", err
	}
	tpl, ok := economy.Catalog[it.TemplateID]
	if !ok {
		return 0, "", errors.New("item template cannot be appraised")
	}
	curStock := r.Inventory[tpl.ID]
	tgt := r.TargetStock[tpl.ID]
	if tgt <= 0 {
		tgt = 6
	}
	sellAnchor := economy.DynamicSellPrice(tpl.BaseCopper, tgt, curStock, tpl.Elasticity, it.QualityGrade, s.villageTax)
	offer := economy.DynamicBuyOffer(sellAnchor, barteringLv, silverTongue, it.Freshness)

	if err := s.store.TransferCopper(ctx, "", r.WalletID, store.PurseAccountID(charID), offer, "TRADE", tpl.ID); err != nil {
		// Refund consumed item if merchant wallet cannot afford it!
		_, _ = s.store.CreateItemInstance(ctx, it)
		return 0, "", fmt.Errorf("merchant %s lacks coin right now: %w", r.Name, err)
	}
	r.Inventory[tpl.ID]++
	return offer, it.Name, nil
}

// MintOreAtChief smelts raw Iron/Silver/Gold Ore at the Village Mint (the ONLY legal currency faucet) and pays the miner.
func (s *Society) MintOreAtChief(ctx context.Context, charID, itemUUID string) (int64, string, error) {
	it, err := s.store.ConsumeItemAtomic(ctx, charID, itemUUID)
	if err != nil {
		return 0, "", err
	}
	tpl, ok := economy.Catalog[it.TemplateID]
	if !ok || tpl.Category != "ORE" {
		_, _ = s.store.CreateItemInstance(ctx, it)
		return 0, "", errors.New("only raw Iron, Silver, or Gold Ore can be smelted at the Village Mint")
	}
	mintValue := tpl.BaseCopper
	if err := s.store.MintOreToTreasury(ctx, mintValue, it.ItemUUID); err != nil {
		return 0, "", err
	}
	minerShare := (mintValue * 85) / 100
	if minerShare < 1 {
		minerShare = 1
	}
	if err := s.store.TransferCopper(ctx, "", store.AccountVillageTreasury, store.PurseAccountID(charID), minerShare, "MINT_PAYOUT", it.TemplateID); err != nil {
		return 0, "", err
	}
	return minerShare, tpl.Name, nil
}

// KnightStrike reports an active Knight Guard strike against a witnessed Red/Orange criminal.
type KnightStrike struct {
	KnightID   string
	KnightName string
	TargetID   string
	Damage     float64
}

// UpdateKnightPursuit keeps pursuing Knights locked onto moving criminals and emits melee strikes within 2.8m.
func (s *Society) UpdateKnightPursuit(players map[string]*world.PlayerBody, flagFn func(string) store.CriminalFlag) []KnightStrike {
	s.mu.Lock()
	defer s.mu.Unlock()

	var strikes []KnightStrike
	for _, r := range s.residents {
		if r.Activity != ActPursuingCrim || r.PursuitTarget == "" {
			continue
		}
		p, ok := players[r.PursuitTarget]
		if !ok || !p.Alive || flagFn(r.PursuitTarget) == store.FlagLawful {
			r.Activity = ActPatrolling
			r.PursuitTarget = ""
			continue
		}
		r.TargetX = p.X
		r.TargetZ = p.Z
		if math.Hypot(p.X-r.X, p.Z-r.Z) <= 2.8 {
			strikes = append(strikes, KnightStrike{
				KnightID:   r.ID,
				KnightName: r.Name,
				TargetID:   p.CharID,
				Damage:     28.0,
			})
		}
	}
	return strikes
}

// CraftItemAtNPC crafts an item from economy.CraftCatalog at a matching Village Artisan station,
// consuming UUIDv7 bag materials atomically and splitting the crafting fee into NPC wallet + 5% Village Treasury tax.
func (s *Society) CraftItemAtNPC(ctx context.Context, charID, npcID, recipeID string, craftSkillLv int) (store.ItemInstance, economy.CraftRecipe, int64, error) {
	s.mu.Lock()
	r, ok := s.byID[npcID]
	taxRate := s.villageTax
	s.mu.Unlock()
	if !ok {
		return store.ItemInstance{}, economy.CraftRecipe{}, 0, errors.New("NPC not found")
	}

	rec, ok := economy.FindRecipe(recipeID)
	if !ok {
		return store.ItemInstance{}, economy.CraftRecipe{}, 0, errors.New("unknown crafting recipe")
	}
	if string(r.Role) != rec.Station {
		return store.ItemInstance{}, rec, 0, fmt.Errorf("%s cannot craft %s (visit %s)", r.Name, rec.OutputName, rec.Station)
	}
	outTpl, ok := economy.Catalog[rec.OutputID]
	if !ok {
		return store.ItemInstance{}, rec, 0, errors.New("output template missing")
	}

	// Verify funds before consuming materials!
	purseBal, err := s.store.BalanceOf(ctx, store.PurseAccountID(charID))
	if err != nil {
		return store.ItemInstance{}, rec, 0, err
	}
	if purseBal < rec.FeeCopper {
		return store.ItemInstance{}, rec, 0, fmt.Errorf("%w: crafting fee is %d Copper", store.ErrInsufficientFunds, rec.FeeCopper)
	}

	reqs := make(map[string]int, len(rec.Inputs))
	for _, in := range rec.Inputs {
		reqs[in.TemplateID] += in.Qty
	}
	if err := s.store.ConsumeBagMaterialsAtomic(ctx, charID, reqs); err != nil {
		return store.ItemInstance{}, rec, 0, err
	}

	if rec.FeeCopper > 0 {
		tax := int64(math.Round(float64(rec.FeeCopper) * taxRate))
		net := rec.FeeCopper - tax
		txGroup := store.NewUUIDv7()
		if net > 0 {
			if err := s.store.TransferCopper(ctx, txGroup, store.PurseAccountID(charID), r.WalletID, net, "CRAFT_FEE", rec.RecipeID); err != nil {
				return store.ItemInstance{}, rec, 0, err
			}
		}
		if tax > 0 {
			if err := s.store.TransferCopper(ctx, txGroup, store.PurseAccountID(charID), store.AccountVillageTreasury, tax, "TAX", rec.RecipeID); err != nil {
				return store.ItemInstance{}, rec, 0, err
			}
		}
	}

	grade := 1.0 + float64(craftSkillLv)*0.005
	it := store.ItemInstance{
		ItemUUID:      store.NewUUIDv7(),
		TemplateID:    outTpl.ID,
		Name:          outTpl.Name,
		Category:      outTpl.Category,
		EquipSlot:     "",
		OwnerEntityID: charID,
		ContainerType: "PLAYER_BAG",
		Quantity:      1,
		Durability:    100,
		Freshness:     100,
		QualityGrade:  grade,
		WeightKg:      outTpl.WeightKg,
		CrafterID:     charID,
	}
	if _, err := s.store.CreateItemInstance(ctx, it); err != nil {
		return store.ItemInstance{}, rec, 0, err
	}
	return it, rec, rec.FeeCopper, nil
}

