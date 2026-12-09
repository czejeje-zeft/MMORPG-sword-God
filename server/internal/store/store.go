package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	_ "modernc.org/sqlite"
)

// Reserved system double-entry ledger accounts.
const (
	AccountMintReserve      = "SYS_MINT_RESERVE"
	AccountVillageTreasury  = "SYS_VILLAGE_TREASURY"
	AccountMotelInn         = "BLD_TRAVELERS_MOTEL"
	AccountRestaurant       = "BLD_GOLDEN_HEARTH"
	AccountAcademy          = "BLD_VILLAGE_ACADEMY"
	AccountKnightDojo       = "BLD_KNIGHT_DOJO"
	GenesisTreasuryCopper   = int64(500_000) // 50 Gold = 5,000 Silver = 500,000 Copper backed by village ore reserve
	NewcomerStipendCopper   = int64(50)      // 50 Copper starting coin paid from Village Treasury
)

// PresenceState enforces the hardcore No-Logout & Safe-Rest rules.
type PresenceState string

const (
	PresenceOnlineActive          PresenceState = "ONLINE_ACTIVE"
	PresenceSafeSleepMotel        PresenceState = "SAFE_SLEEP_MOTEL"
	PresenceShortBreakRestaurant  PresenceState = "SHORT_BREAK_RESTAURANT"
	PresenceDisconnectedVulnerable PresenceState = "DISCONNECTED_VULNERABLE"
	PresenceEvictedExposed        PresenceState = "EVICTED_EXPOSED"
	PresenceDeadPermanent         PresenceState = "DEAD_PERMANENT"
)

// CriminalFlag tracks Village Witness Law escalation.
type CriminalFlag string

const (
	FlagLawful          CriminalFlag = "LAWFUL"
	FlagOrangeAggressor CriminalFlag = "ORANGE_AGGRESSOR"
	FlagRedPlayer       CriminalFlag = "RED_PLAYER"
)

var (
	ErrInsufficientFunds  = errors.New("insufficient copper balance")
	ErrItemOwnershipMismatch = errors.New("item ownership mismatch or already moved (anti-dupe guard)")
	ErrCharacterDead      = errors.New("character is permanently dead")
	ErrRoomOccupied       = errors.New("motel room is already rented")
	ErrNoActiveLease      = errors.New("no valid locked motel lease for safe sleep")
	ErrAlreadyHasLiving   = errors.New("account already has an active living character")
)

// AppearanceSpec is permanently locked on One-Time Character Creation.
type AppearanceSpec struct {
	PresetID   string  `json:"preset_id,omitempty"`
	FacePreset string  `json:"face_preset"`
	EyeColor   string  `json:"eye_color"`
	HairStyle  string  `json:"hair_style"`
	HairColor  string  `json:"hair_color"`
	SkinTone   string  `json:"skin_tone"`
	HeightCm   float64 `json:"height_cm"`
	Build      string  `json:"build"` // Lean, Balanced, Athletic, Broad
	Birthmark  string  `json:"birthmark"`
	OutfitTint string  `json:"outfit_tint,omitempty"`
}

// CharacterRecord mirrors the persistent character row.
type CharacterRecord struct {
	ID              string         `json:"id"`
	AccountID       string         `json:"account_id"`
	Name            string         `json:"name"`
	Appearance      AppearanceSpec `json:"appearance"`
	InnateTrait     string         `json:"innate_trait"`
	VoiceProfile    string         `json:"voice_profile"`
	PresenceState   PresenceState  `json:"presence_state"`
	CriminalFlag    CriminalFlag   `json:"criminal_flag"`
	BountyCopper    int64          `json:"bounty_copper"`
	HP              float64        `json:"hp"`
	MaxHP           float64        `json:"max_hp"`
	Stamina         float64        `json:"stamina"`
	MaxStamina      float64        `json:"max_stamina"`
	Energy          float64        `json:"energy"`
	Hunger          float64        `json:"hunger"`
	Thirst          float64        `json:"thirst"`
	BleedRate       float64        `json:"bleed_rate"`
	Warmth          float64        `json:"warmth"`
	PosX            float64        `json:"pos_x"`
	PosY            float64        `json:"pos_y"`
	PosZ            float64        `json:"pos_z"`
	Yaw             float64        `json:"yaw"`
	CreatedAt       time.Time      `json:"created_at"`
	DiedAt          *time.Time     `json:"died_at,omitempty"`
}

// ItemInstance represents a unique UUIDv7 serialized physical item.
type ItemInstance struct {
	ItemUUID      string  `json:"item_uuid"`
	TemplateID    string  `json:"template_id"`
	Name          string  `json:"name"`
	Category      string  `json:"category"`
	EquipSlot     string  `json:"equip_slot"`
	OwnerEntityID string  `json:"owner_entity_id"`
	ContainerType string  `json:"container_type"`
	Quantity      int     `json:"quantity"`
	Durability    float64 `json:"durability"`
	Freshness     float64 `json:"freshness"`
	QualityGrade  float64 `json:"quality_grade"`
	WeightKg      float64 `json:"weight_kg"`
	CrafterID     string  `json:"crafter_id"`
}

// FallenEntry represents an inscription on the Hall of the Fallen monument.
type FallenEntry struct {
	MonumentID    int64     `json:"monument_id"`
	CharID        string    `json:"char_id"`
	CharName      string    `json:"char_name"`
	DaysSurvived  float64   `json:"days_survived"`
	HighestTitle  string    `json:"highest_title"`
	CauseOfDeath  string    `json:"cause_of_death"`
	KillerName    string    `json:"killer_name"`
	LocationBiome string    `json:"location_biome"`
	DiedAt        time.Time `json:"died_at"`
}

// Store wraps an ACID SQLite WAL database (with PostgreSQL schema parity).
type Store struct {
	db *sql.DB
	mu sync.Mutex // serializes write transactions cleanly on SQLite WAL under 100-bot concurrency
}

// NewUUIDv7 generates a monotonically sortable UUIDv7 for items, corpses, and transactions.
func NewUUIDv7() string {
	u, err := uuid.NewV7()
	if err != nil {
		return uuid.NewString()
	}
	return u.String()
}

// PurseAccountID returns the deterministic wallet ID for a character's physical carried coin pouch.
func PurseAccountID(charID string) string { return "PURSE_" + charID }

// VaultAccountID returns the deterministic wallet ID for a character's Village Treasury vault.
func VaultAccountID(charID string) string { return "VAULT_" + charID }

// CorpseAccountID returns the deterministic wallet ID holding dropped coin on a dead body.
func CorpseAccountID(corpseID string) string { return "CORPSE_" + corpseID }

// Open initializes the database, runs schema migrations, and seeds genesis accounts & motel rooms.
func Open(dsn string) (*Store, error) {
	if !strings.Contains(dsn, "_busy_timeout") && !strings.Contains(dsn, ":memory:") {
		sep := "?"
		if strings.Contains(dsn, "?") {
			sep = "&"
		}
		dsn = dsn + sep + "_busy_timeout=5000"
	}
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	db.SetMaxOpenConns(1) // SQLite WAL single-writer guarantees zero SQLITE_BUSY under -race

	if _, err := db.Exec(SQLiteSchema); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("apply schema: %w", err)
	}

	s := &Store{db: db}
	if err := s.seedGenesis(context.Background()); err != nil {
		_ = db.Close()
		return nil, fmt.Errorf("seed genesis: %w", err)
	}
	return s, nil
}

// Close closes the underlying database connection cleanly.
func (s *Store) Close() error {
	return s.db.Close()
}

// DB exposes read-only access for specialized queries if needed.
func (s *Store) DB() *sql.DB { return s.db }

func (s *Store) seedGenesis(ctx context.Context) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	sysAccounts := []struct {
		id        string
		ownerType string
		ownerID   string
	}{
		{AccountMintReserve, "MINT", "VILLAGE_MINT"},
		{AccountVillageTreasury, "TREASURY", "DESA_PEMULA"},
		{AccountMotelInn, "BUILDING", "TRAVELERS_MOTEL"},
		{AccountRestaurant, "BUILDING", "GOLDEN_HEARTH"},
		{AccountAcademy, "BUILDING", "VILLAGE_ACADEMY"},
		{AccountKnightDojo, "BUILDING", "KNIGHT_DOJO"},
	}
	for _, a := range sysAccounts {
		if _, err := tx.ExecContext(ctx,
			`INSERT OR IGNORE INTO economy_accounts (id, owner_type, owner_id, balance_copper) VALUES (?, ?, ?, 0)`,
			a.id, a.ownerType, a.ownerID,
		); err != nil {
			return err
		}
	}

	// Mint initial backed village treasury reserve exactly once (double-entry audited).
	var existingMints int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM economy_ledger WHERE reason_code = 'MINT_GENESIS'`).Scan(&existingMints); err != nil {
		return err
	}
	if existingMints == 0 {
		if err := transferTx(ctx, tx, NewUUIDv7(), AccountMintReserve, AccountVillageTreasury, GenesisTreasuryCopper, "MINT_GENESIS", "DESA_PEMULA_RESERVE"); err != nil {
			return err
		}
	}

	// Seed 40 physical rooms at Traveler's Rest Motel (28 Standard, 10 Medium, 2 Deluxe).
	for room := 1; room <= 40; room++ {
		tier := "STANDARD"
		rate := int64(100) // 1 Silver / day
		if room >= 29 && room <= 38 {
			tier = "MEDIUM"
			rate = 180 // 1.8 Silver / day (includes storage chest)
		} else if room >= 39 {
			tier = "DELUXE"
			rate = 320 // 3.2 Silver / day (includes strongbox)
		}
		if _, err := tx.ExecContext(ctx,
			`INSERT OR IGNORE INTO motel_leases (room_number, tier, daily_rate_copper, locked) VALUES (?, ?, ?, 0)`,
			room, tier, rate,
		); err != nil {
			return err
		}
	}

	// Seed World-Capped Permadeath-Bound Unique Meta Skill slots.
	uniqueCaps := map[string]int{
		"UNIQUE_DUAL_BLADES":       2,
		"UNIQUE_BLADE_SAINT_PARRY": 2,
		"UNIQUE_SHADOW_STEP":       2,
		"UNIQUE_APEX_BLOODHOUND":   2,
		"UNIQUE_GRAND_FORGE_SOUL":  2,
	}
	for skillID, capN := range uniqueCaps {
		for idx := 1; idx <= capN; idx++ {
			if _, err := tx.ExecContext(ctx,
				`INSERT OR IGNORE INTO unique_skills_registry (unique_skill_id, slot_index) VALUES (?, ?)`,
				skillID, idx,
			); err != nil {
				return err
			}
		}
	}

	return tx.Commit()
}

// EnsureEconomyAccount creates a zero-balance double-entry wallet if it does not yet exist.
func (s *Store) EnsureEconomyAccount(ctx context.Context, id, ownerType, ownerID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	_, err := s.db.ExecContext(ctx,
		`INSERT OR IGNORE INTO economy_accounts (id, owner_type, owner_id, balance_copper) VALUES (?, ?, ?, 0)`,
		id, ownerType, ownerID,
	)
	return err
}

// BalanceOf returns the authoritative copper balance of an economy account.
func (s *Store) BalanceOf(ctx context.Context, accountID string) (int64, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	var bal int64
	err := s.db.QueryRowContext(ctx, `SELECT balance_copper FROM economy_accounts WHERE id = ?`, accountID).Scan(&bal)
	return bal, err
}

// TransferCopper atomically moves copper between two accounts and appends an immutable double-entry ledger row.
func (s *Store) TransferCopper(ctx context.Context, txGroup, fromAcct, toAcct string, amount int64, reason, refEntity string) error {
	if amount <= 0 {
		return errors.New("transfer amount must be positive")
	}
	if fromAcct == toAcct {
		return errors.New("cannot transfer copper to same account")
	}
	if txGroup == "" {
		txGroup = NewUUIDv7()
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if err := transferTx(ctx, tx, txGroup, fromAcct, toAcct, amount, reason, refEntity); err != nil {
		return err
	}
	return tx.Commit()
}

// MintOreToTreasury is the ONLY legal currency faucet (smelting mined Copper/Silver/Gold Ore at Village Mint).
func (s *Store) MintOreToTreasury(ctx context.Context, amountCopper int64, oreRef string) error {
	return s.TransferCopper(ctx, NewUUIDv7(), AccountMintReserve, AccountVillageTreasury, amountCopper, "MINT_ORE", oreRef)
}

func transferTx(ctx context.Context, tx *sql.Tx, txGroup, fromAcct, toAcct string, amount int64, reason, refEntity string) error {
	var ownerType string
	var bal int64
	if err := tx.QueryRowContext(ctx, `SELECT owner_type, balance_copper FROM economy_accounts WHERE id = ?`, fromAcct).Scan(&ownerType, &bal); err != nil {
		return fmt.Errorf("lookup source account %s: %w", fromAcct, err)
	}
	if ownerType != "MINT" && bal < amount {
		return fmt.Errorf("%w: account %s has %d, needs %d", ErrInsufficientFunds, fromAcct, bal, amount)
	}

	if _, err := tx.ExecContext(ctx, `UPDATE economy_accounts SET balance_copper = balance_copper - ? WHERE id = ?`, amount, fromAcct); err != nil {
		return err
	}
	res, err := tx.ExecContext(ctx, `UPDATE economy_accounts SET balance_copper = balance_copper + ? WHERE id = ?`, amount, toAcct)
	if err != nil {
		return err
	}
	if rows, _ := res.RowsAffected(); rows != 1 {
		return fmt.Errorf("destination account %s not found", toAcct)
	}
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO economy_ledger (tx_group_id, from_account_id, to_account_id, amount_copper, reason_code, ref_entity_id) VALUES (?, ?, ?, ?, ?, ?)`,
		txGroup, fromAcct, toAcct, amount, reason, refEntity,
	); err != nil {
		return err
	}
	return nil
}

// ConservationReport proves mathematical RMT currency conservation across the entire server.
type ConservationReport struct {
	TotalMintedCopper      int64 `json:"total_minted_copper"`
	TotalCirculatingCopper int64 `json:"total_circulating_copper"`
	MintContraBalance      int64 `json:"mint_contra_balance"`
	NetSystemSum           int64 `json:"net_system_sum"` // MUST ALWAYS BE 0
	TotalLedgerEntries     int64 `json:"total_ledger_entries"`
	Conserved              bool  `json:"conserved"`
}

// VerifyLedgerConservation audits all economy accounts and ledger rows.
// In a bug-free RMT double-entry system: NetSystemSum == 0 and TotalCirculatingCopper == TotalMintedCopper.
func (s *Store) VerifyLedgerConservation(ctx context.Context) (ConservationReport, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var r ConservationReport
	if err := s.db.QueryRowContext(ctx, `SELECT COALESCE(SUM(balance_copper), 0) FROM economy_accounts WHERE owner_type != 'MINT'`).Scan(&r.TotalCirculatingCopper); err != nil {
		return r, err
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COALESCE(balance_copper, 0) FROM economy_accounts WHERE id = ?`, AccountMintReserve).Scan(&r.MintContraBalance); err != nil {
		return r, err
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COALESCE(SUM(amount_copper), 0) FROM economy_ledger WHERE from_account_id = ?`, AccountMintReserve).Scan(&r.TotalMintedCopper); err != nil {
		return r, err
	}
	if err := s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM economy_ledger`).Scan(&r.TotalLedgerEntries); err != nil {
		return r, err
	}
	r.NetSystemSum = r.TotalCirculatingCopper + r.MintContraBalance
	r.Conserved = (r.NetSystemSum == 0) && (r.TotalCirculatingCopper == r.TotalMintedCopper)
	return r, nil
}

// CreateAccount ensures an account row exists for testing or authentication.
func (s *Store) CreateAccount(ctx context.Context, username string) (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	id := NewUUIDv7()
	_, err := s.db.ExecContext(ctx, `INSERT INTO accounts (id, username) VALUES (?, ?)`, id, username)
	if err != nil {
		return "", err
	}
	return id, nil
}

// GetOrCreateAccount returns existing account ID for username, or creates one atomically.
func (s *Store) GetOrCreateAccount(ctx context.Context, username string) (string, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var id string
	err := s.db.QueryRowContext(ctx, `SELECT id FROM accounts WHERE username = ?`, username).Scan(&id)
	if err == nil {
		return id, false, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return "", false, err
	}
	id = NewUUIDv7()
	if _, err := s.db.ExecContext(ctx, `INSERT INTO accounts (id, username) VALUES (?, ?)`, id, username); err != nil {
		return "", false, err
	}
	return id, true, nil
}

// CreateCharacterOnce enforces One-Time Character Creation (appearance & innate trait locked forever).
func (s *Store) CreateCharacterOnce(ctx context.Context, accountID, name string, app AppearanceSpec, innateTrait, voiceProfile string, spawnX, spawnY, spawnZ float64) (*CharacterRecord, error) {
	appJSON, err := json.Marshal(app)
	if err != nil {
		return nil, err
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	var livingCount int
	if err := tx.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM characters WHERE account_id = ? AND presence_state != 'DEAD_PERMANENT'`,
		accountID,
	).Scan(&livingCount); err != nil {
		return nil, err
	}
	if livingCount > 0 {
		return nil, ErrAlreadyHasLiving
	}

	charID := NewUUIDv7()
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO characters (id, account_id, name, immutable_appearance, innate_trait, voice_profile, presence_state, criminal_flag, pos_x, pos_y, pos_z)
		 VALUES (?, ?, ?, ?, ?, ?, 'ONLINE_ACTIVE', 'LAWFUL', ?, ?, ?)`,
		charID, accountID, name, string(appJSON), innateTrait, voiceProfile, spawnX, spawnY, spawnZ,
	); err != nil {
		return nil, err
	}

	// Create Purse (carried, dropped on death) and Treasury Vault (forfeited on death) wallets.
	purseID := PurseAccountID(charID)
	vaultID := VaultAccountID(charID)
	if _, err := tx.ExecContext(ctx, `INSERT INTO economy_accounts (id, owner_type, owner_id, balance_copper) VALUES (?, 'PLAYER_PURSE', ?, 0)`, purseID, charID); err != nil {
		return nil, err
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO economy_accounts (id, owner_type, owner_id, balance_copper) VALUES (?, 'PLAYER_VAULT', ?, 0)`, vaultID, charID); err != nil {
		return nil, err
	}

	// Pay newcomer stipend (50 Copper) strictly from Village Treasury via double-entry ledger.
	if err := transferTx(ctx, tx, NewUUIDv7(), AccountVillageTreasury, purseID, NewcomerStipendCopper, "NEWCOMER_STIPEND", charID); err != nil {
		return nil, err
	}

	// Issue starter serialized UUIDv7 outfit & basic knife (crafted by village guild).
	starterItems := []ItemInstance{
		{ItemUUID: NewUUIDv7(), TemplateID: "tunic_linen_starter", Name: "Homespun Linen Tunic", Category: "OUTFIT", EquipSlot: "UNDER_TUNIC", OwnerEntityID: charID, ContainerType: "PLAYER_EQUIP", Quantity: 1, Durability: 100, Freshness: 100, QualityGrade: 1.0, WeightKg: 0.8, CrafterID: "NPC_TAILOR_GUILD"},
		{ItemUUID: NewUUIDv7(), TemplateID: "boots_leather_worn", Name: "Worn Travel Boots", Category: "OUTFIT", EquipSlot: "BOOTS", OwnerEntityID: charID, ContainerType: "PLAYER_EQUIP", Quantity: 1, Durability: 100, Freshness: 100, QualityGrade: 1.0, WeightKg: 1.1, CrafterID: "NPC_TANNER_GUILD"},
		{ItemUUID: NewUUIDv7(), TemplateID: "knife_iron_utility", Name: "Iron Utility Knife", Category: "WEAPON", EquipSlot: "PRIMARY_WEAPON", OwnerEntityID: charID, ContainerType: "PLAYER_EQUIP", Quantity: 1, Durability: 100, Freshness: 100, QualityGrade: 1.0, WeightKg: 0.6, CrafterID: "NPC_BLACKSMITH_GUILD"},
		{ItemUUID: NewUUIDv7(), TemplateID: "bread_village_loaf", Name: "Village Wheat Loaf", Category: "FOOD", EquipSlot: "", OwnerEntityID: charID, ContainerType: "PLAYER_BAG", Quantity: 2, Durability: 100, Freshness: 100, QualityGrade: 1.0, WeightKg: 0.5, CrafterID: "NPC_BAKERY"},
	}
	for _, it := range starterItems {
		if err := insertItemTx(ctx, tx, it); err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	return &CharacterRecord{
		ID:            charID,
		AccountID:     accountID,
		Name:          name,
		Appearance:    app,
		InnateTrait:   innateTrait,
		VoiceProfile:  voiceProfile,
		PresenceState: PresenceOnlineActive,
		CriminalFlag:  FlagLawful,
		HP:            100,
		MaxHP:         100,
		Stamina:       100,
		MaxStamina:    100,
		Energy:        100,
		Hunger:        100,
		Thirst:        100,
		Warmth:        100,
		PosX:          spawnX,
		PosY:          spawnY,
		PosZ:          spawnZ,
		CreatedAt:     time.Now().UTC(),
	}, nil
}

// CreateItemInstance persists a new UUIDv7 physical item atomically.
func (s *Store) CreateItemInstance(ctx context.Context, it ItemInstance) (string, error) {
	if it.ItemUUID == "" {
		it.ItemUUID = NewUUIDv7()
	}
	if it.Quantity <= 0 {
		it.Quantity = 1
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer tx.Rollback()
	if err := insertItemTx(ctx, tx, it); err != nil {
		return "", err
	}
	if err := tx.Commit(); err != nil {
		return "", err
	}
	return it.ItemUUID, nil
}

func insertItemTx(ctx context.Context, tx *sql.Tx, it ItemInstance) error {
	_, err := tx.ExecContext(ctx,
		`INSERT INTO item_instances (item_uuid, template_id, name, category, equip_slot, owner_entity_id, container_type, quantity, durability, freshness, quality_grade, weight_kg, crafter_id)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		it.ItemUUID, it.TemplateID, it.Name, it.Category, it.EquipSlot, it.OwnerEntityID, it.ContainerType, it.Quantity, it.Durability, it.Freshness, it.QualityGrade, it.WeightKg, it.CrafterID,
	)
	return err
}

// TransferItemAtomic moves a UUIDv7 item ONLY IF it is currently owned by expectedOwner.
// Guarantees zero item duplication even under concurrent trade/loot races.
func (s *Store) TransferItemAtomic(ctx context.Context, itemUUID, expectedOwner, newOwner, newContainer string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	res, err := s.db.ExecContext(ctx,
		`UPDATE item_instances SET owner_entity_id = ?, container_type = ?, equip_slot = ''
		 WHERE item_uuid = ? AND owner_entity_id = ?`,
		newOwner, newContainer, itemUUID, expectedOwner,
	)
	if err != nil {
		return err
	}
	rows, _ := res.RowsAffected()
	if rows != 1 {
		return ErrItemOwnershipMismatch
	}
	return nil
}

// ListOwnedItems returns all UUIDv7 item instances currently owned by entityID.
func (s *Store) ListOwnedItems(ctx context.Context, entityID string) ([]ItemInstance, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	rows, err := s.db.QueryContext(ctx,
		`SELECT item_uuid, template_id, name, category, equip_slot, owner_entity_id, container_type, quantity, durability, freshness, quality_grade, weight_kg, crafter_id
		 FROM item_instances WHERE owner_entity_id = ?`,
		entityID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []ItemInstance
	for rows.Next() {
		var it ItemInstance
		if err := rows.Scan(&it.ItemUUID, &it.TemplateID, &it.Name, &it.Category, &it.EquipSlot, &it.OwnerEntityID, &it.ContainerType, &it.Quantity, &it.Durability, &it.Freshness, &it.QualityGrade, &it.WeightKg, &it.CrafterID); err != nil {
			return nil, err
		}
		out = append(out, it)
	}
	return out, rows.Err()
}

// RentMotelRoom leases one of the 40 physical rooms at Traveler's Rest Motel.
// Splits payment automatically into 95% Motel Inn revenue + 5% Village Treasury tax via double-entry ledger.
func (s *Store) RentMotelRoom(ctx context.Context, charID string, roomNumber, days int, now time.Time) (int64, error) {
	if days <= 0 || days > 14 {
		return 0, errors.New("lease days must be between 1 and 14")
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()

	var flag string
	var state string
	if err := tx.QueryRowContext(ctx, `SELECT criminal_flag, presence_state FROM characters WHERE id = ?`, charID).Scan(&flag, &state); err != nil {
		return 0, err
	}
	if PresenceState(state) == PresenceDeadPermanent {
		return 0, ErrCharacterDead
	}
	if CriminalFlag(flag) == FlagRedPlayer {
		return 0, errors.New("motel refuses service to exiled Red Players")
	}

	var dailyRate int64
	var tenant sql.NullString
	if err := tx.QueryRowContext(ctx, `SELECT daily_rate_copper, tenant_char_id FROM motel_leases WHERE room_number = ?`, roomNumber).Scan(&dailyRate, &tenant); err != nil {
		return 0, err
	}
	if tenant.Valid && tenant.String != "" && tenant.String != charID {
		return 0, ErrRoomOccupied
	}

	totalCost := dailyRate * int64(days)
	tax := (totalCost * 5) / 100
	innShare := totalCost - tax
	txGroup := NewUUIDv7()

	if err := transferTx(ctx, tx, txGroup, PurseAccountID(charID), AccountMotelInn, innShare, "MOTEL_RENT", fmt.Sprintf("ROOM_%d", roomNumber)); err != nil {
		return 0, err
	}
	if tax > 0 {
		if err := transferTx(ctx, tx, txGroup, PurseAccountID(charID), AccountVillageTreasury, tax, "TAX", fmt.Sprintf("MOTEL_ROOM_%d", roomNumber)); err != nil {
			return 0, err
		}
	}

	expiresAt := now.Add(time.Duration(days) * 24 * time.Hour)
	graceUntil := expiresAt.Add(6 * time.Hour)
	if _, err := tx.ExecContext(ctx,
		`UPDATE motel_leases SET tenant_char_id = ?, locked = 1, expires_at = ?, grace_until = ? WHERE room_number = ?`,
		charID, expiresAt.UTC(), graceUntil.UTC(), roomNumber,
	); err != nil {
		return 0, err
	}

	return totalCost, tx.Commit()
}

// EnterMotelSafeSleep verifies an active paid locked room lease before safely hibernating the character.
func (s *Store) EnterMotelSafeSleep(ctx context.Context, charID string, now time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var roomNum int
	var expiresAt time.Time
	err = tx.QueryRowContext(ctx,
		`SELECT room_number, expires_at FROM motel_leases WHERE tenant_char_id = ? AND locked = 1`,
		charID,
	).Scan(&roomNum, &expiresAt)
	if err != nil || now.UTC().After(expiresAt) {
		return ErrNoActiveLease
	}

	if _, err := tx.ExecContext(ctx,
		`UPDATE characters SET presence_state = 'SAFE_SLEEP_MOTEL', energy = 100.0, stamina = max_stamina WHERE id = ? AND presence_state != 'DEAD_PERMANENT'`,
		charID,
	); err != nil {
		return err
	}
	return tx.Commit()
}

// EnterRestaurantShortBreak activates up to 45 real minutes of protected short rest at The Golden Hearth.
func (s *Store) EnterRestaurantShortBreak(ctx context.Context, charID string, now time.Time) (time.Time, error) {
	until := now.UTC().Add(45 * time.Minute)
	s.mu.Lock()
	defer s.mu.Unlock()

	res, err := s.db.ExecContext(ctx,
		`UPDATE characters SET presence_state = 'SHORT_BREAK_RESTAURANT', short_break_until = ?
		 WHERE id = ? AND presence_state != 'DEAD_PERMANENT' AND criminal_flag != 'RED_PLAYER'`,
		until, charID,
	)
	if err != nil {
		return time.Time{}, err
	}
	if n, _ := res.RowsAffected(); n != 1 {
		return time.Time{}, errors.New("cannot enter restaurant short break (dead or exiled Red Player)")
	}
	return until, nil
}

// HandleUnsafeDisconnect marks a player disconnecting outside Motel/Restaurant as DISCONNECTED_VULNERABLE
// at their exact coordinates (never despawns from danger!).
func (s *Store) HandleUnsafeDisconnect(ctx context.Context, charID string, x, y, z float64) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	_, err := s.db.ExecContext(ctx,
		`UPDATE characters SET presence_state = 'DISCONNECTED_VULNERABLE', pos_x = ?, pos_y = ?, pos_z = ?
		 WHERE id = ? AND presence_state = 'ONLINE_ACTIVE'`,
		x, y, z, charID,
	)
	return err
}

// ProcessMotelEvictions checks expired Motel leases past their 6-hour grace window and moves tenants to EVICTED_EXPOSED.
func (s *Store) ProcessMotelEvictions(ctx context.Context, now time.Time) ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	rows, err := tx.QueryContext(ctx,
		`SELECT room_number, tenant_char_id FROM motel_leases WHERE tenant_char_id IS NOT NULL AND grace_until < ?`,
		now.UTC(),
	)
	if err != nil {
		return nil, err
	}
	type eviction struct {
		room int
		char string
	}
	var list []eviction
	for rows.Next() {
		var e eviction
		if err := rows.Scan(&e.room, &e.char); err != nil {
			rows.Close()
			return nil, err
		}
		list = append(list, e)
	}
	rows.Close()

	evicted := make([]string, 0, len(list))
	for _, e := range list {
		if _, err := tx.ExecContext(ctx,
			`UPDATE motel_leases SET tenant_char_id = NULL, locked = 0, expires_at = NULL, grace_until = NULL WHERE room_number = ?`,
			e.room,
		); err != nil {
			return nil, err
		}
		if _, err := tx.ExecContext(ctx,
			`UPDATE characters SET presence_state = 'EVICTED_EXPOSED' WHERE id = ? AND presence_state = 'SAFE_SLEEP_MOTEL'`,
			e.char,
		); err != nil {
			return nil, err
		}
		evicted = append(evicted, e.char)
	}

	return evicted, tx.Commit()
}

// PermadeathResult summarizes an atomic True Permadeath execution.
type PermadeathResult struct {
	CorpseID         string  `json:"corpse_id"`
	DroppedItems     int     `json:"dropped_items"`
	DroppedCopper    int64   `json:"dropped_copper"`
	ForfeitedVault   int64   `json:"forfeited_vault_copper"`
	ReleasedUniques  int     `json:"released_unique_skills"`
	MonumentID       int64   `json:"monument_id"`
	DaysSurvived     float64 `json:"days_survived"`
}

// ExecutePermadeath atomically performs True Permadeath inside ONE ACID transaction:
// 1. Permanently marks character DEAD_PERMANENT
// 2. Spawns physical world_corpse at exact death (x,y,z) with 45 real-min loot window
// 3. Moves 100% of carried UUIDv7 items + carried purse copper onto the corpse
// 4. Forfeits any Treasury Vault copper legally to Village Treasury (ESTATE_FORFEIT)
// 5. Releases any Motel lease and World-Capped Unique Meta Skills
// 6. Inscribes permanent epitaph onto Hall of the Fallen monument
func (s *Store) ExecutePermadeath(ctx context.Context, charID, highestTitle, causeOfDeath, killerName, biome string, x, y, z float64, now time.Time) (*PermadeathResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	var charName string
	var state string
	var createdAt time.Time
	if err := tx.QueryRowContext(ctx,
		`SELECT name, presence_state, created_at FROM characters WHERE id = ?`, charID,
	).Scan(&charName, &state, &createdAt); err != nil {
		return nil, err
	}
	if PresenceState(state) == PresenceDeadPermanent {
		return nil, ErrCharacterDead
	}

	// 1. Permanently erase active life.
	if _, err := tx.ExecContext(ctx,
		`UPDATE characters SET presence_state = 'DEAD_PERMANENT', hp = 0.0, pos_x = ?, pos_y = ?, pos_z = ?, died_at = ? WHERE id = ?`,
		x, y, z, now.UTC(), charID,
	); err != nil {
		return nil, err
	}

	// 2. Spawn physical lootable corpse (45 real minutes).
	corpseID := NewUUIDv7()
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO world_corpses (corpse_id, source_type, source_name, source_entity_id, pos_x, pos_y, pos_z, weight_kg, freshness, expires_at)
		 VALUES (?, 'PLAYER', ?, ?, ?, ?, ?, 70.0, 100.0, ?)`,
		corpseID, charName, charID, x, y, z, now.UTC().Add(45*time.Minute),
	); err != nil {
		return nil, err
	}

	// 3. Transfer all carried/equipped UUIDv7 items to corpse container.
	itemRes, err := tx.ExecContext(ctx,
		`UPDATE item_instances SET owner_entity_id = ?, container_type = 'CORPSE', equip_slot = '' WHERE owner_entity_id = ?`,
		corpseID, charID,
	)
	if err != nil {
		return nil, err
	}
	droppedItems, _ := itemRes.RowsAffected()

	// Create corpse coin wallet and transfer 100% of carried purse copper onto the corpse.
	corpseWallet := CorpseAccountID(corpseID)
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO economy_accounts (id, owner_type, owner_id, balance_copper) VALUES (?, 'CORPSE', ?, 0)`,
		corpseWallet, corpseID,
	); err != nil {
		return nil, err
	}

	txGroup := NewUUIDv7()
	var purseBal int64
	if err := tx.QueryRowContext(ctx, `SELECT balance_copper FROM economy_accounts WHERE id = ?`, PurseAccountID(charID)).Scan(&purseBal); err != nil {
		return nil, err
	}
	if purseBal > 0 {
		if err := transferTx(ctx, tx, txGroup, PurseAccountID(charID), corpseWallet, purseBal, "CORPSE_DROP", corpseID); err != nil {
			return nil, err
		}
	}

	// 4. Forfeit any banked Treasury Vault savings legally to Village Treasury.
	var vaultBal int64
	if err := tx.QueryRowContext(ctx, `SELECT balance_copper FROM economy_accounts WHERE id = ?`, VaultAccountID(charID)).Scan(&vaultBal); err != nil {
		return nil, err
	}
	if vaultBal > 0 {
		if err := transferTx(ctx, tx, txGroup, VaultAccountID(charID), AccountVillageTreasury, vaultBal, "ESTATE_FORFEIT", charID); err != nil {
			return nil, err
		}
	}

	// 5. Vacate Motel lease and release any World-Capped Unique Meta Skills.
	if _, err := tx.ExecContext(ctx,
		`UPDATE motel_leases SET tenant_char_id = NULL, locked = 0, expires_at = NULL, grace_until = NULL WHERE tenant_char_id = ?`,
		charID,
	); err != nil {
		return nil, err
	}
	uniqRes, err := tx.ExecContext(ctx,
		`UPDATE unique_skills_registry SET holder_char_id = NULL, unlocked_at = NULL WHERE holder_char_id = ?`,
		charID,
	)
	if err != nil {
		return nil, err
	}
	releasedUniques, _ := uniqRes.RowsAffected()

	// 6. Inscribe Hall of the Fallen monument record.
	daysSurvived := now.UTC().Sub(createdAt.UTC()).Hours() / 2.0 // 1 in-game day = 2 real hours
	if daysSurvived < 0 {
		daysSurvived = 0
	}
	if highestTitle == "" {
		highestTitle = "Novice Adventurer"
	}
	monRes, err := tx.ExecContext(ctx,
		`INSERT INTO hall_of_the_fallen (char_id, char_name, days_survived, highest_title, cause_of_death, killer_name, location_biome, died_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		charID, charName, daysSurvived, highestTitle, causeOfDeath, killerName, biome, now.UTC(),
	)
	if err != nil {
		return nil, err
	}
	monID, _ := monRes.LastInsertId()

	if err := tx.Commit(); err != nil {
		return nil, err
	}

	return &PermadeathResult{
		CorpseID:        corpseID,
		DroppedItems:    int(droppedItems),
		DroppedCopper:   purseBal,
		ForfeitedVault:  vaultBal,
		ReleasedUniques: int(releasedUniques),
		MonumentID:      monID,
		DaysSurvived:    daysSurvived,
	}, nil
}

// GetCharacter loads a persistent character record by ID.
func (s *Store) GetCharacter(ctx context.Context, charID string) (*CharacterRecord, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	var c CharacterRecord
	var appJSON string
	var state, flag string
	var diedAt sql.NullTime
	err := s.db.QueryRowContext(ctx,
		`SELECT id, account_id, name, immutable_appearance, innate_trait, voice_profile, presence_state, criminal_flag,
		        bounty_copper, hp, max_hp, stamina, max_stamina, energy, hunger, thirst, bleed_rate, warmth,
		        pos_x, pos_y, pos_z, yaw, created_at, died_at
		 FROM characters WHERE id = ?`, charID,
	).Scan(
		&c.ID, &c.AccountID, &c.Name, &appJSON, &c.InnateTrait, &c.VoiceProfile, &state, &flag,
		&c.BountyCopper, &c.HP, &c.MaxHP, &c.Stamina, &c.MaxStamina, &c.Energy, &c.Hunger, &c.Thirst, &c.BleedRate, &c.Warmth,
		&c.PosX, &c.PosY, &c.PosZ, &c.Yaw, &c.CreatedAt, &diedAt,
	)
	if err != nil {
		return nil, err
	}
	c.PresenceState = PresenceState(state)
	c.CriminalFlag = CriminalFlag(flag)
	if diedAt.Valid {
		t := diedAt.Time
		c.DiedAt = &t
	}
	_ = json.Unmarshal([]byte(appJSON), &c.Appearance)
	return &c, nil
}

// ListFallen returns the latest entries inscribed on the Central Plaza Hall of the Fallen monument.
func (s *Store) ListFallen(ctx context.Context, limit int) ([]FallenEntry, error) {
	if limit <= 0 {
		limit = 25
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	rows, err := s.db.QueryContext(ctx,
		`SELECT monument_id, char_id, char_name, days_survived, highest_title, cause_of_death, killer_name, location_biome, died_at
		 FROM hall_of_the_fallen ORDER BY monument_id DESC LIMIT ?`, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []FallenEntry
	for rows.Next() {
		var e FallenEntry
		if err := rows.Scan(&e.MonumentID, &e.CharID, &e.CharName, &e.DaysSurvived, &e.HighestTitle, &e.CauseOfDeath, &e.KillerName, &e.LocationBiome, &e.DiedAt); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}

// GetLivingCharacterByAccount loads the active living character for an account (if one exists).
func (s *Store) GetLivingCharacterByAccount(ctx context.Context, accountID string) (*CharacterRecord, bool, error) {
	s.mu.Lock()
	var charID string
	err := s.db.QueryRowContext(ctx,
		`SELECT id FROM characters WHERE account_id = ? AND presence_state != 'DEAD_PERMANENT' LIMIT 1`,
		accountID,
	).Scan(&charID)
	s.mu.Unlock()
	if errors.Is(err, sql.ErrNoRows) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	ch, err := s.GetCharacter(ctx, charID)
	if err != nil {
		return nil, false, err
	}
	return ch, true, nil
}

// HadPreviousDeath returns true if this account has at least one fallen character in history.
func (s *Store) HadPreviousDeath(ctx context.Context, accountID string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	var cnt int
	_ = s.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM characters WHERE account_id = ? AND presence_state = 'DEAD_PERMANENT'`, accountID).Scan(&cnt)
	return cnt > 0
}

// WakeCharacter transitions a returning living character back to ONLINE_ACTIVE.
func (s *Store) WakeCharacter(ctx context.Context, charID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	_, err := s.db.ExecContext(ctx,
		`UPDATE characters SET presence_state = 'ONLINE_ACTIVE' WHERE id = ? AND presence_state != 'DEAD_PERMANENT'`,
		charID,
	)
	return err
}

// SyncCharacterVitals saves survival meters and exact coordinates cleanly.
func (s *Store) SyncCharacterVitals(ctx context.Context, charID string, hp, stamina, energy, hunger, thirst, bleed, warmth, x, y, z, yaw float64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	_, err := s.db.ExecContext(ctx,
		`UPDATE characters SET hp = ?, stamina = ?, energy = ?, hunger = ?, thirst = ?, bleed_rate = ?, warmth = ?, pos_x = ?, pos_y = ?, pos_z = ?, yaw = ?
		 WHERE id = ? AND presence_state != 'DEAD_PERMANENT'`,
		hp, stamina, energy, hunger, thirst, bleed, warmth, x, y, z, yaw, charID,
	)
	return err
}

// EquipItemAtomic equips or unequips an owned UUIDv7 item in `targetSlot`, unequipping any prior item in that slot.
func (s *Store) EquipItemAtomic(ctx context.Context, charID, itemUUID, targetSlot string, equip bool) (ItemInstance, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return ItemInstance{}, err
	}
	defer tx.Rollback()

	var it ItemInstance
	err = tx.QueryRowContext(ctx,
		`SELECT item_uuid, template_id, name, category, equip_slot, owner_entity_id, container_type, quantity, durability, freshness, quality_grade, weight_kg, crafter_id
		 FROM item_instances WHERE item_uuid = ? AND owner_entity_id = ?`,
		itemUUID, charID,
	).Scan(&it.ItemUUID, &it.TemplateID, &it.Name, &it.Category, &it.EquipSlot, &it.OwnerEntityID, &it.ContainerType, &it.Quantity, &it.Durability, &it.Freshness, &it.QualityGrade, &it.WeightKg, &it.CrafterID)
	if err != nil {
		return ItemInstance{}, ErrItemOwnershipMismatch
	}
	if equip {
		if targetSlot == "" {
			return ItemInstance{}, errors.New("item is not equippable")
		}
		if _, err := tx.ExecContext(ctx,
			`UPDATE item_instances SET container_type = 'PLAYER_BAG', equip_slot = ''
			 WHERE owner_entity_id = ? AND container_type = 'PLAYER_EQUIP' AND equip_slot = ?`,
			charID, targetSlot,
		); err != nil {
			return ItemInstance{}, err
		}
		if _, err := tx.ExecContext(ctx,
			`UPDATE item_instances SET container_type = 'PLAYER_EQUIP', equip_slot = ? WHERE item_uuid = ?`,
			targetSlot, itemUUID,
		); err != nil {
			return ItemInstance{}, err
		}
		it.ContainerType = "PLAYER_EQUIP"
		it.EquipSlot = targetSlot
	} else {
		if _, err := tx.ExecContext(ctx,
			`UPDATE item_instances SET container_type = 'PLAYER_BAG', equip_slot = '' WHERE item_uuid = ?`,
			itemUUID,
		); err != nil {
			return ItemInstance{}, err
		}
		it.ContainerType = "PLAYER_BAG"
		it.EquipSlot = ""
	}
	if err := tx.Commit(); err != nil {
		return ItemInstance{}, err
	}
	return it, nil
}

// ConsumeItemAtomic decrements quantity or removes a single item instance owned by charID.
func (s *Store) ConsumeItemAtomic(ctx context.Context, charID, itemUUID string) (ItemInstance, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return ItemInstance{}, err
	}
	defer tx.Rollback()

	var it ItemInstance
	err = tx.QueryRowContext(ctx,
		`SELECT item_uuid, template_id, name, category, equip_slot, owner_entity_id, container_type, quantity, durability, freshness, quality_grade, weight_kg, crafter_id
		 FROM item_instances WHERE item_uuid = ? AND owner_entity_id = ?`,
		itemUUID, charID,
	).Scan(&it.ItemUUID, &it.TemplateID, &it.Name, &it.Category, &it.EquipSlot, &it.OwnerEntityID, &it.ContainerType, &it.Quantity, &it.Durability, &it.Freshness, &it.QualityGrade, &it.WeightKg, &it.CrafterID)
	if err != nil {
		return ItemInstance{}, ErrItemOwnershipMismatch
	}
	if it.Quantity > 1 {
		if _, err := tx.ExecContext(ctx, `UPDATE item_instances SET quantity = quantity - 1 WHERE item_uuid = ?`, itemUUID); err != nil {
			return ItemInstance{}, err
		}
	} else {
		if _, err := tx.ExecContext(ctx, `DELETE FROM item_instances WHERE item_uuid = ?`, itemUUID); err != nil {
			return ItemInstance{}, err
		}
	}
	return it, tx.Commit()
}

// ConsumeBagMaterialsAtomic verifies and deducts required quantities across PLAYER_BAG stacks inside ONE ACID transaction.
func (s *Store) ConsumeBagMaterialsAtomic(ctx context.Context, charID string, reqs map[string]int) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	for tplID, need := range reqs {
		if need <= 0 {
			continue
		}
		rows, err := tx.QueryContext(ctx,
			`SELECT item_uuid, quantity FROM item_instances WHERE owner_entity_id = ? AND container_type = 'PLAYER_BAG' AND template_id = ? ORDER BY created_at ASC`,
			charID, tplID,
		)
		if err != nil {
			return err
		}
		type stackRow struct {
			uuid string
			qty  int
		}
		var stacks []stackRow
		avail := 0
		for rows.Next() {
			var r stackRow
			if err := rows.Scan(&r.uuid, &r.qty); err != nil {
				rows.Close()
				return err
			}
			stacks = append(stacks, r)
			avail += r.qty
		}
		rows.Close()
		if avail < need {
			return fmt.Errorf("missing required material %s (have %d, need %d)", tplID, avail, need)
		}

		rem := need
		for _, st := range stacks {
			if rem <= 0 {
				break
			}
			if st.qty <= rem {
				if _, err := tx.ExecContext(ctx, `DELETE FROM item_instances WHERE item_uuid = ?`, st.uuid); err != nil {
					return err
				}
				rem -= st.qty
			} else {
				if _, err := tx.ExecContext(ctx, `UPDATE item_instances SET quantity = quantity - ? WHERE item_uuid = ?`, rem, st.uuid); err != nil {
					return err
				}
				rem = 0
			}
		}
	}
	return tx.Commit()
}

// MotelRoomInfo summarizes one of the 40 physical rooms at Traveler's Rest Motel.
type MotelRoomInfo struct {
	RoomNumber      int    `json:"room_number"`
	Tier            string `json:"tier"`
	DailyRateCopper int64  `json:"daily_rate_copper"`
	Occupied        bool   `json:"occupied"`
	IsMine          bool   `json:"is_mine"`
}

// ListMotelRooms returns availability and pricing for all 40 Motel rooms.
func (s *Store) ListMotelRooms(ctx context.Context, charID string) ([]MotelRoomInfo, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	rows, err := s.db.QueryContext(ctx,
		`SELECT room_number, tier, daily_rate_copper, tenant_char_id FROM motel_leases ORDER BY room_number ASC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]MotelRoomInfo, 0, 40)
	for rows.Next() {
		var r MotelRoomInfo
		var tenant sql.NullString
		if err := rows.Scan(&r.RoomNumber, &r.Tier, &r.DailyRateCopper, &tenant); err != nil {
			return nil, err
		}
		r.Occupied = tenant.Valid && tenant.String != ""
		r.IsMine = tenant.Valid && tenant.String == charID
		out = append(out, r)
	}
	return out, rows.Err()
}

// TransferAllCorpseLoot atomically moves all UUIDv7 items and carried coin from a fallen player's corpse to looterCharID.
func (s *Store) TransferAllCorpseLoot(ctx context.Context, corpseID, looterCharID string) (int, int64, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return 0, 0, err
	}
	defer tx.Rollback()

	res, err := tx.ExecContext(ctx,
		`UPDATE item_instances SET owner_entity_id = ?, container_type = 'PLAYER_BAG', equip_slot = ''
		 WHERE owner_entity_id = ?`,
		looterCharID, corpseID,
	)
	if err != nil {
		return 0, 0, err
	}
	movedItems, _ := res.RowsAffected()

	var corpseCoins int64
	corpseAcct := CorpseAccountID(corpseID)
	err = tx.QueryRowContext(ctx, `SELECT balance_copper FROM economy_accounts WHERE id = ?`, corpseAcct).Scan(&corpseCoins)
	if err == nil && corpseCoins > 0 {
		if err := transferTx(ctx, tx, NewUUIDv7(), corpseAcct, PurseAccountID(looterCharID), corpseCoins, "CORPSE_LOOT", corpseID); err != nil {
			return 0, 0, err
		}
	} else {
		corpseCoins = 0
	}

	return int(movedItems), corpseCoins, tx.Commit()
}
