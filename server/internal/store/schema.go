package store

// SQLiteSchema defines the ACID relational schema for local/dev/CI and small VPS deployments.
// Every coin move is enforced by double-entry ledger rows and CHECK constraints.
// Every item instance has a unique UUIDv7 primary key so item duplication is structurally impossible.
const SQLiteSchema = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS accounts (
	id TEXT PRIMARY KEY,
	username TEXT NOT NULL UNIQUE,
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS economy_accounts (
	id TEXT PRIMARY KEY,
	owner_type TEXT NOT NULL, -- 'MINT', 'TREASURY', 'BUILDING', 'NPC', 'PLAYER_PURSE', 'PLAYER_VAULT', 'CORPSE'
	owner_id TEXT NOT NULL,
	balance_copper INTEGER NOT NULL DEFAULT 0 CHECK (owner_type = 'MINT' OR balance_copper >= 0),
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS economy_ledger (
	tx_id INTEGER PRIMARY KEY AUTOINCREMENT,
	tx_group_id TEXT NOT NULL,
	from_account_id TEXT NOT NULL REFERENCES economy_accounts(id),
	to_account_id TEXT NOT NULL REFERENCES economy_accounts(id),
	amount_copper INTEGER NOT NULL CHECK (amount_copper > 0),
	reason_code TEXT NOT NULL, -- 'MINT_ORE', 'TRADE', 'TAX', 'MOTEL_RENT', 'RESTAURANT_MEAL', 'TUITION', 'BOUNTY', 'ESTATE_FORFEIT', 'NEWCOMER_STIPEND', 'CORPSE_DROP', 'CORPSE_LOOT'
	ref_entity_id TEXT NOT NULL DEFAULT '',
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ledger_group ON economy_ledger(tx_group_id);
CREATE INDEX IF NOT EXISTS idx_ledger_from ON economy_ledger(from_account_id);
CREATE INDEX IF NOT EXISTS idx_ledger_to ON economy_ledger(to_account_id);

CREATE TABLE IF NOT EXISTS characters (
	id TEXT PRIMARY KEY,
	account_id TEXT NOT NULL REFERENCES accounts(id),
	name TEXT NOT NULL UNIQUE,
	immutable_appearance TEXT NOT NULL, -- Locked forever at creation (JSON)
	innate_trait TEXT NOT NULL,         -- Locked forever at creation
	voice_profile TEXT NOT NULL,        -- Locked forever at creation
	presence_state TEXT NOT NULL DEFAULT 'ONLINE_ACTIVE', -- 'ONLINE_ACTIVE', 'SAFE_SLEEP_MOTEL', 'SHORT_BREAK_RESTAURANT', 'DISCONNECTED_VULNERABLE', 'EVICTED_EXPOSED', 'DEAD_PERMANENT'
	criminal_flag TEXT NOT NULL DEFAULT 'LAWFUL', -- 'LAWFUL', 'ORANGE_AGGRESSOR', 'RED_PLAYER'
	bounty_copper INTEGER NOT NULL DEFAULT 0,
	hp REAL NOT NULL DEFAULT 100.0,
	max_hp REAL NOT NULL DEFAULT 100.0,
	stamina REAL NOT NULL DEFAULT 100.0,
	max_stamina REAL NOT NULL DEFAULT 100.0,
	energy REAL NOT NULL DEFAULT 100.0,
	hunger REAL NOT NULL DEFAULT 100.0,
	thirst REAL NOT NULL DEFAULT 100.0,
	bleed_rate REAL NOT NULL DEFAULT 0.0,
	warmth REAL NOT NULL DEFAULT 100.0,
	pos_x REAL NOT NULL DEFAULT 0.0,
	pos_y REAL NOT NULL DEFAULT 2.0,
	pos_z REAL NOT NULL DEFAULT 0.0,
	yaw REAL NOT NULL DEFAULT 0.0,
	short_break_until TIMESTAMP,
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
	died_at TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_chars_account ON characters(account_id);
CREATE INDEX IF NOT EXISTS idx_chars_presence ON characters(presence_state);

CREATE TABLE IF NOT EXISTS item_instances (
	item_uuid TEXT PRIMARY KEY, -- UUIDv7 unique serial per item/stack
	template_id TEXT NOT NULL,
	name TEXT NOT NULL,
	category TEXT NOT NULL, -- 'WEAPON', 'OUTFIT', 'FOOD', 'CORPSE', 'MATERIAL', 'HERB', 'ORE', 'POTION', 'MAP'
	equip_slot TEXT NOT NULL DEFAULT '', -- 9-layer outfit/weapon slot if equipped
	owner_entity_id TEXT NOT NULL,
	container_type TEXT NOT NULL, -- 'PLAYER_BAG', 'PLAYER_EQUIP', 'NPC_SHOP', 'CORPSE', 'MOTEL_CHEST'
	quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
	durability REAL NOT NULL DEFAULT 100.0,
	freshness REAL NOT NULL DEFAULT 100.0,
	quality_grade REAL NOT NULL DEFAULT 1.0,
	weight_kg REAL NOT NULL DEFAULT 0.5,
	crafter_id TEXT NOT NULL DEFAULT '',
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_items_owner ON item_instances(owner_entity_id, container_type);

CREATE TABLE IF NOT EXISTS motel_leases (
	room_number INTEGER PRIMARY KEY CHECK (room_number >= 1 AND room_number <= 40),
	tier TEXT NOT NULL, -- 'STANDARD', 'MEDIUM', 'DELUXE'
	daily_rate_copper INTEGER NOT NULL,
	tenant_char_id TEXT REFERENCES characters(id),
	locked INTEGER NOT NULL DEFAULT 0,
	expires_at TIMESTAMP,
	grace_until TIMESTAMP
);

CREATE TABLE IF NOT EXISTS world_corpses (
	corpse_id TEXT PRIMARY KEY,
	source_type TEXT NOT NULL, -- 'PLAYER', 'MONSTER'
	source_name TEXT NOT NULL,
	source_entity_id TEXT NOT NULL,
	pos_x REAL NOT NULL,
	pos_y REAL NOT NULL,
	pos_z REAL NOT NULL,
	weight_kg REAL NOT NULL,
	freshness REAL NOT NULL DEFAULT 100.0,
	butchered INTEGER NOT NULL DEFAULT 0,
	expires_at TIMESTAMP NOT NULL,
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hall_of_the_fallen (
	monument_id INTEGER PRIMARY KEY AUTOINCREMENT,
	char_id TEXT NOT NULL UNIQUE,
	char_name TEXT NOT NULL,
	days_survived REAL NOT NULL,
	highest_title TEXT NOT NULL,
	cause_of_death TEXT NOT NULL,
	killer_name TEXT NOT NULL DEFAULT '',
	location_biome TEXT NOT NULL,
	died_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crime_records (
	crime_id INTEGER PRIMARY KEY AUTOINCREMENT,
	criminal_char_id TEXT NOT NULL REFERENCES characters(id),
	victim_id TEXT NOT NULL,
	crime_type TEXT NOT NULL, -- 'ASSAULT', 'MURDER', 'PICKPOCKET', 'NPC_HARM'
	witness_count INTEGER NOT NULL DEFAULT 1,
	bounty_copper INTEGER NOT NULL DEFAULT 0,
	resolved INTEGER NOT NULL DEFAULT 0,
	created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS character_skills (
	char_id TEXT NOT NULL REFERENCES characters(id),
	skill_id TEXT NOT NULL,
	level INTEGER NOT NULL DEFAULT 0 CHECK (level >= 0 AND level <= 100),
	xp REAL NOT NULL DEFAULT 0.0,
	is_focused INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (char_id, skill_id)
);

CREATE TABLE IF NOT EXISTS unique_skills_registry (
	unique_skill_id TEXT NOT NULL,
	slot_index INTEGER NOT NULL,
	holder_char_id TEXT REFERENCES characters(id),
	unlocked_at TIMESTAMP,
	PRIMARY KEY (unique_skill_id, slot_index)
);
`
