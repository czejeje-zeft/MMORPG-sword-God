-- Sword God Online (v2) — Production PostgreSQL 16 ACID Schema (RMT-Ready)
-- Exact relational parity with server/internal/store/schema.go

CREATE TABLE IF NOT EXISTS accounts (
	id UUID PRIMARY KEY,
	username TEXT NOT NULL UNIQUE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS economy_accounts (
	id TEXT PRIMARY KEY,
	owner_type TEXT NOT NULL,
	owner_id TEXT NOT NULL,
	balance_copper BIGINT NOT NULL DEFAULT 0 CHECK (owner_type = 'MINT' OR balance_copper >= 0),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS economy_ledger (
	tx_id BIGSERIAL PRIMARY KEY,
	tx_group_id UUID NOT NULL,
	from_account_id TEXT NOT NULL REFERENCES economy_accounts(id),
	to_account_id TEXT NOT NULL REFERENCES economy_accounts(id),
	amount_copper BIGINT NOT NULL CHECK (amount_copper > 0),
	reason_code TEXT NOT NULL,
	ref_entity_id TEXT NOT NULL DEFAULT '',
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pg_ledger_group ON economy_ledger(tx_group_id);
CREATE INDEX IF NOT EXISTS idx_pg_ledger_from ON economy_ledger(from_account_id);
CREATE INDEX IF NOT EXISTS idx_pg_ledger_to ON economy_ledger(to_account_id);

CREATE TABLE IF NOT EXISTS characters (
	id UUID PRIMARY KEY,
	account_id UUID NOT NULL REFERENCES accounts(id),
	name TEXT NOT NULL UNIQUE,
	immutable_appearance JSONB NOT NULL,
	innate_trait TEXT NOT NULL,
	voice_profile TEXT NOT NULL,
	presence_state TEXT NOT NULL DEFAULT 'ONLINE_ACTIVE',
	criminal_flag TEXT NOT NULL DEFAULT 'LAWFUL',
	bounty_copper BIGINT NOT NULL DEFAULT 0,
	hp DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	max_hp DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	stamina DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	max_stamina DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	energy DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	hunger DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	thirst DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	bleed_rate DOUBLE PRECISION NOT NULL DEFAULT 0.0,
	warmth DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	pos_x DOUBLE PRECISION NOT NULL DEFAULT 0.0,
	pos_y DOUBLE PRECISION NOT NULL DEFAULT 2.0,
	pos_z DOUBLE PRECISION NOT NULL DEFAULT 0.0,
	yaw DOUBLE PRECISION NOT NULL DEFAULT 0.0,
	short_break_until TIMESTAMPTZ,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	died_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS item_instances (
	item_uuid UUID PRIMARY KEY,
	template_id TEXT NOT NULL,
	name TEXT NOT NULL,
	category TEXT NOT NULL,
	equip_slot TEXT NOT NULL DEFAULT '',
	owner_entity_id TEXT NOT NULL,
	container_type TEXT NOT NULL,
	quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
	durability DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	freshness DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	quality_grade DOUBLE PRECISION NOT NULL DEFAULT 1.0,
	weight_kg DOUBLE PRECISION NOT NULL DEFAULT 0.5,
	crafter_id TEXT NOT NULL DEFAULT '',
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pg_items_owner ON item_instances(owner_entity_id, container_type);

CREATE TABLE IF NOT EXISTS motel_leases (
	room_number INT PRIMARY KEY CHECK (room_number BETWEEN 1 AND 40),
	tier TEXT NOT NULL,
	daily_rate_copper BIGINT NOT NULL,
	tenant_char_id UUID REFERENCES characters(id),
	locked BOOLEAN NOT NULL DEFAULT FALSE,
	expires_at TIMESTAMPTZ,
	grace_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS world_corpses (
	corpse_id UUID PRIMARY KEY,
	source_type TEXT NOT NULL,
	source_name TEXT NOT NULL,
	source_entity_id TEXT NOT NULL,
	pos_x DOUBLE PRECISION NOT NULL,
	pos_y DOUBLE PRECISION NOT NULL,
	pos_z DOUBLE PRECISION NOT NULL,
	weight_kg DOUBLE PRECISION NOT NULL,
	freshness DOUBLE PRECISION NOT NULL DEFAULT 100.0,
	butchered BOOLEAN NOT NULL DEFAULT FALSE,
	expires_at TIMESTAMPTZ NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hall_of_the_fallen (
	monument_id BIGSERIAL PRIMARY KEY,
	char_id UUID NOT NULL UNIQUE,
	char_name TEXT NOT NULL,
	days_survived DOUBLE PRECISION NOT NULL,
	highest_title TEXT NOT NULL,
	cause_of_death TEXT NOT NULL,
	killer_name TEXT NOT NULL DEFAULT '',
	location_biome TEXT NOT NULL,
	died_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crime_records (
	crime_id BIGSERIAL PRIMARY KEY,
	criminal_char_id UUID NOT NULL REFERENCES characters(id),
	victim_id TEXT NOT NULL,
	crime_type TEXT NOT NULL,
	witness_count INT NOT NULL DEFAULT 1,
	bounty_copper BIGINT NOT NULL DEFAULT 0,
	resolved BOOLEAN NOT NULL DEFAULT FALSE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS character_skills (
	char_id UUID NOT NULL REFERENCES characters(id),
	skill_id TEXT NOT NULL,
	level INT NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 100),
	xp DOUBLE PRECISION NOT NULL DEFAULT 0.0,
	is_focused BOOLEAN NOT NULL DEFAULT FALSE,
	PRIMARY KEY (char_id, skill_id)
);

CREATE TABLE IF NOT EXISTS unique_skills_registry (
	unique_skill_id TEXT NOT NULL,
	slot_index INT NOT NULL,
	holder_char_id UUID REFERENCES characters(id),
	unlocked_at TIMESTAMPTZ,
	PRIMARY KEY (unique_skill_id, slot_index)
);
