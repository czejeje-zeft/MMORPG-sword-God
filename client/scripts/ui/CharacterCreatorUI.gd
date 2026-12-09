class_name CharacterCreatorUI
extends CanvasLayer

## Sleek One-Time Character Creation Studio docked cleanly on the right side
## with 12 Iconic Anime-Fantasy Archetype Presets + deep biological & outfit customization,
## instant Account Resume login, and live 3D avatar preview on sunlit Desa Pemula!

signal character_submitted(payload: Dictionary)
signal login_requested(username: String)
signal preview_changed(appearance: Dictionary, equip: Dictionary)

var _panel: PanelContainer
var _username_input: LineEdit
var _resume_btn: Button
var _preset_opt: OptionButton
var _name_input: LineEdit
var _trait_opt: OptionButton
var _face_opt: OptionButton
var _hair_style_opt: OptionButton
var _hair_opt: OptionButton
var _eye_opt: OptionButton
var _skin_opt: OptionButton
var _build_opt: OptionButton
var _birthmark_opt: OptionButton
var _outfit_opt: OptionButton
var _voice_opt: OptionButton
var _height_slider: HSlider
var _height_label: Label
var _status_label: Label
var _submit_btn: Button

const INNATE_TRAITS: Array[String] = [
	"KEEN_EYE",
	"IRON_LUNGS",
	"STEADY_HANDS",
	"NIGHT_SIGHT",
	"SILVER_TONGUE",
	"BROAD_SHOULDERS",
]

const FACE_PRESETS: Array[String] = [
	"anime_01",
	"anime_girl",
	"anime_02",
	"anime_03",
	"anime_04",
	"anime_05",
	"anime_06",
]

const HAIR_STYLES: Array[String] = [
	"spiky",
	"long_straight",
	"ponytail",
	"twin_tails",
	"bob",
	"topknot",
	"braided",
	"swept",
	"short_crop",
]

const HAIR_COLORS: Array[String] = [
	"#14161f",
	"#b86b3a",
	"#942424",
	"#2e7858",
	"#d6dce8",
	"#305898",
	"#d6ad4e",
	"#4e3e32",
]

const EYE_COLORS: Array[String] = [
	"#505a68",
	"#8b5a2b",
	"#c87a1c",
	"#248f5a",
	"#7842b8",
	"#2b6cd4",
	"#d49a2a",
	"#2490a6",
]

const SKIN_TONES: Array[String] = [
	"#fae0cf",
	"#f2d1be",
	"#e4b99b",
	"#cfa07e",
	"#b6805a",
	"#8c5b3e",
]

const BUILDS: Array[String] = [
	"Lean",
	"Balanced",
	"Athletic",
	"Broad",
]

const BIRTHMARKS: Array[String] = [
	"None",
	"Left Brow Scar",
	"Cheek Freckles",
	"Heterochromia",
	"Silver Lock",
	"Runic Birthmark",
]

const OUTFIT_TINTS: Array[String] = [
	"#1c202c",
	"#9e242a",
	"#6e2220",
	"#285838",
	"#2e3242",
	"#26487a",
	"#5a2b62",
	"#5a3c22",
]

const VOICE_PROFILES: Array[String] = [
	"voice_a",
	"voice_b",
	"voice_c",
	"voice_d",
]

const TWELVE_PRESETS: Array[Dictionary] = [
	{"id": "black_swordsman", "label": "1. Black Swordsman", "name": "Kuroto", "trait": "IRON_LUNGS", "face": "anime_01", "hair_s": "spiky", "hair_c": "#14161f", "eye": "#505a68", "skin": "#f2d1be", "height": 175.0, "build": "Balanced", "mark": "None", "tint": "#1c202c", "equip": {"UNDER_TUNIC": "tunic_linen_starter", "CLOAK": "cloak_shadow_panther", "CHEST_ARMOR": "chest_boar_leather", "PRIMARY_WEAPON": "sword_elucidator_masterwork", "ARTIFACT": "artifact_night_eye_gem"}},
	{"id": "flash_duelist", "label": "2. Flash Duelist", "name": "Airi", "trait": "KEEN_EYE", "face": "anime_girl", "hair_s": "long_straight", "hair_c": "#b86b3a", "eye": "#8b5a2b", "skin": "#fae0cf", "height": 168.0, "build": "Lean", "mark": "None", "tint": "#9e242a", "equip": {"UNDER_TUNIC": "tunic_crimson_duelist", "CLOAK": "cloak_traveler_wool", "CHEST_ARMOR": "chest_knight_steel", "PRIMARY_WEAPON": "rapier_lambent_light", "ARTIFACT": "artifact_moonpetal_brooch"}},
	{"id": "crimson_vanguard", "label": "3. Crimson Vanguard", "name": "Rengoku", "trait": "BROAD_SHOULDERS", "face": "anime_02", "hair_s": "spiky", "hair_c": "#942424", "eye": "#c87a1c", "skin": "#e4b99b", "height": 186.0, "build": "Broad", "mark": "Left Brow Scar", "tint": "#6e2220", "equip": {"CHEST_ARMOR": "chest_iron_brigandine", "PRIMARY_WEAPON": "cleaver_warchief_krag", "ARTIFACT": "artifact_tusk_pendant"}},
	{"id": "emerald_ranger", "label": "4. Emerald Ranger", "name": "Midori", "trait": "KEEN_EYE", "face": "anime_girl", "hair_s": "ponytail", "hair_c": "#2e7858", "eye": "#248f5a", "skin": "#f2d1be", "height": 170.0, "build": "Lean", "mark": "Cheek Freckles", "tint": "#285838", "equip": {"UNDER_TUNIC": "tunic_ranger_moss", "CLOAK": "cloak_wolf_hide", "PRIMARY_WEAPON": "bow_heartwood_master", "ARTIFACT": "artifact_lucky_horn"}},
	{"id": "silver_shadow", "label": "5. Silver Shadow Scout", "name": "Lumi", "trait": "NIGHT_SIGHT", "face": "anime_girl", "hair_s": "bob", "hair_c": "#d6dce8", "eye": "#7842b8", "skin": "#fae0cf", "height": 165.0, "build": "Lean", "mark": "None", "tint": "#2e3242", "equip": {"CHEST_ARMOR": "chest_chitin_cuirass", "PRIMARY_WEAPON": "dagger_shadow", "ARTIFACT": "artifact_dew_core"}},
	{"id": "sapphire_lancer", "label": "6. Sapphire Lancer", "name": "Aoi", "trait": "IRON_LUNGS", "face": "anime_03", "hair_s": "swept", "hair_c": "#305898", "eye": "#2b6cd4", "skin": "#f2d1be", "height": 181.0, "build": "Athletic", "mark": "None", "tint": "#26487a", "equip": {"CHEST_ARMOR": "chest_knight_steel", "PRIMARY_WEAPON": "spear_catacomb_steel", "SECONDARY_WEAPON": "shield_iron_kite", "ARTIFACT": "artifact_river_tear"}},
	{"id": "amber_herbalist", "label": "7. Amber Herbalist", "name": "Koharu", "trait": "STEADY_HANDS", "face": "anime_girl", "hair_s": "braided", "hair_c": "#d6ad4e", "eye": "#d49a2a", "skin": "#fae0cf", "height": 163.0, "build": "Lean", "mark": "None", "tint": "#5a3c22", "equip": {"UNDER_TUNIC": "tunic_linen_starter", "BACKPACK": "backpack_explorer_pack", "PRIMARY_WEAPON": "dagger_bone_hunting", "ARTIFACT": "artifact_amber_charm"}},
	{"id": "golden_quartermaster", "label": "8. Golden Quartermaster", "name": "Goro", "trait": "SILVER_TONGUE", "face": "anime_04", "hair_s": "swept", "hair_c": "#d6ad4e", "eye": "#8b5a2b", "skin": "#b6805a", "height": 177.0, "build": "Balanced", "mark": "Heterochromia", "tint": "#5a2b62", "equip": {"CLOAK": "cloak_traveler_wool", "BACKPACK": "backpack_pelt_sling", "PRIMARY_WEAPON": "sword_iron_long", "ARTIFACT": "artifact_silver_signet"}},
	{"id": "obsidian_ronin", "label": "9. Obsidian Ronin", "name": "Kuroha", "trait": "NIGHT_SIGHT", "face": "anime_05", "hair_s": "topknot", "hair_c": "#14161f", "eye": "#505a68", "skin": "#e4b99b", "height": 179.0, "build": "Athletic", "mark": "Silver Lock", "tint": "#1c202c", "equip": {"CLOAK": "cloak_shadow_panther", "PRIMARY_WEAPON": "blade_silver_fang", "ARTIFACT": "artifact_sword_god_crest"}},
	{"id": "forge_apprentice", "label": "10. Forge Apprentice", "name": "Tetsu", "trait": "STEADY_HANDS", "face": "anime_06", "hair_s": "short_crop", "hair_c": "#942424", "eye": "#8b5a2b", "skin": "#e4b99b", "height": 183.0, "build": "Broad", "mark": "None", "tint": "#5a3c22", "equip": {"CHEST_ARMOR": "chest_boar_leather", "GLOVES": "gloves_steel_gauntlets", "PRIMARY_WEAPON": "sword_iron_long", "ARTIFACT": "artifact_goblin_warhorn"}},
	{"id": "skyward_cartographer", "label": "11. Skyward Cartographer", "name": "Sora", "trait": "SILVER_TONGUE", "face": "anime_girl", "hair_s": "twin_tails", "hair_c": "#305898", "eye": "#2490a6", "skin": "#fae0cf", "height": 172.0, "build": "Balanced", "mark": "Cheek Freckles", "tint": "#26487a", "equip": {"BACKPACK": "backpack_explorer_pack", "CLOAK": "cloak_traveler_wool", "PRIMARY_WEAPON": "bow_ashwood_hunter", "ARTIFACT": "artifact_heart_root_core"}},
	{"id": "twilight_tracker", "label": "12. Twilight Beast-Tracker", "name": "Takeru", "trait": "BROAD_SHOULDERS", "face": "anime_03", "hair_s": "ponytail", "hair_c": "#4e3e32", "eye": "#c87a1c", "skin": "#cfa07e", "height": 180.0, "build": "Athletic", "mark": "Runic Birthmark", "tint": "#5a3c22", "equip": {"CLOAK": "cloak_wolf_hide", "CHEST_ARMOR": "chest_boar_leather", "PRIMARY_WEAPON": "spear_blood_tusk", "ARTIFACT": "artifact_bear_claw_crest"}},
]

func _ready() -> void:
	_build_ui()
	_apply_preset(0)

func _build_ui() -> void:
	_panel = PanelContainer.new()
	_panel.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	_panel.offset_left = -490.0
	_panel.offset_right = -24.0
	_panel.offset_top = -320.0
	_panel.offset_bottom = 320.0

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.06, 0.08, 0.14, 0.90)
	style.border_color = Color(0.84, 0.68, 0.34, 0.85)
	style.set_border_width_all(2)
	style.set_corner_radius_all(12)
	style.set_content_margin_all(16)
	_panel.add_theme_stylebox_override("panel", style)
	add_child(_panel)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_panel.add_child(scroll)

	var vbox := VBoxContainer.new()
	vbox.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vbox.add_theme_constant_override("separation", 8)
	scroll.add_child(vbox)

	var title := Label.new()
	title.text = "SWORD GOD ONLINE  |  AVATAR STUDIO"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.modulate = Color(0.98, 0.86, 0.56)
	vbox.add_child(title)

	var acct_row := HBoxContainer.new()
	vbox.add_child(acct_row)
	_username_input = LineEdit.new()
	_username_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_username_input.placeholder_text = "Account username..."
	acct_row.add_child(_username_input)
	_resume_btn = Button.new()
	_resume_btn.text = "Resume Soul"
	_resume_btn.pressed.connect(func() -> void:
		var u: String = _username_input.text.strip_edges().to_lower()
		if u.is_empty():
			u = _name_input.text.strip_edges().to_lower()
		if not u.is_empty():
			login_requested.emit(u)
	)
	acct_row.add_child(_resume_btn)

	_status_label = Label.new()
	_status_label.text = "12 Iconic Presets + Full Customization. Appearance locks at birth."
	_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD
	_status_label.modulate = Color(0.78, 0.84, 0.94)
	vbox.add_child(_status_label)

	_preset_opt = OptionButton.new()
	for p in TWELVE_PRESETS:
		_preset_opt.add_item(str(p["label"]))
	_preset_opt.item_selected.connect(_apply_preset)
	vbox.add_child(_preset_opt)

	_name_input = LineEdit.new()
	_name_input.placeholder_text = "Unique Citizen Name..."
	vbox.add_child(_name_input)

	_trait_opt = _make_option(vbox, "Trait: ", INNATE_TRAITS)
	_face_opt = _make_option(vbox, "Face Model: ", FACE_PRESETS)
	_hair_style_opt = _make_option(vbox, "Hair Style: ", HAIR_STYLES)
	_hair_opt = _make_option(vbox, "Hair Tone: ", HAIR_COLORS)
	_eye_opt = _make_option(vbox, "Eye Color: ", EYE_COLORS)
	_skin_opt = _make_option(vbox, "Skin Tone: ", SKIN_TONES)
	_build_opt = _make_option(vbox, "Body Build: ", BUILDS)
	_birthmark_opt = _make_option(vbox, "Birthmark: ", BIRTHMARKS)
	_outfit_opt = _make_option(vbox, "Starter Dye: ", OUTFIT_TINTS)
	_voice_opt = _make_option(vbox, "Voice Profile: ", VOICE_PROFILES)

	_height_label = Label.new()
	_height_label.text = "Height: 175 cm"
	vbox.add_child(_height_label)

	_height_slider = HSlider.new()
	_height_slider.min_value = 155.0
	_height_slider.max_value = 195.0
	_height_slider.value = 175.0
	_height_slider.value_changed.connect(func(v: float) -> void:
		_height_label.text = "Height: %d cm" % int(v)
		_emit_preview()
	)
	vbox.add_child(_height_slider)

	var act_row := HBoxContainer.new()
	act_row.add_theme_constant_override("separation", 8)
	vbox.add_child(act_row)

	var rand_btn := Button.new()
	rand_btn.text = "Randomize Look"
	rand_btn.custom_minimum_size = Vector2(130, 42)
	rand_btn.pressed.connect(_randomize_look)
	act_row.add_child(rand_btn)

	_submit_btn = Button.new()
	_submit_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_submit_btn.text = "Enter Desa Pemula (Lock Identity Forever)"
	_submit_btn.custom_minimum_size = Vector2(0, 42)
	_submit_btn.pressed.connect(_on_submit)
	act_row.add_child(_submit_btn)

func _randomize_look() -> void:
	_face_opt.selected = randi() % FACE_PRESETS.size()
	_hair_style_opt.selected = randi() % HAIR_STYLES.size()
	_hair_opt.selected = randi() % HAIR_COLORS.size()
	_eye_opt.selected = randi() % EYE_COLORS.size()
	_skin_opt.selected = randi() % SKIN_TONES.size()
	_build_opt.selected = randi() % BUILDS.size()
	_birthmark_opt.selected = randi() % BIRTHMARKS.size()
	_outfit_opt.selected = randi() % OUTFIT_TINTS.size()
	var rh: float = float(155 + (randi() % 41))
	_height_slider.value = rh
	_height_label.text = "Height: %d cm" % int(rh)
	_emit_preview()

func _make_option(parent: Control, prefix: String, items: Array[String]) -> OptionButton:
	var opt := OptionButton.new()
	for s in items:
		opt.add_item(prefix + s)
	opt.item_selected.connect(func(_idx: int) -> void: _emit_preview())
	parent.add_child(opt)
	return opt

func _select_value(opt: OptionButton, items: Array[String], val: String) -> void:
	var idx: int = items.find(val)
	if idx >= 0:
		opt.selected = idx

func _apply_preset(idx: int) -> void:
	if idx < 0 or idx >= TWELVE_PRESETS.size():
		return
	var p: Dictionary = TWELVE_PRESETS[idx]
	_name_input.text = str(p["name"])
	if _username_input.text.strip_edges().is_empty():
		_username_input.text = str(p["name"]).to_lower()
	_select_value(_trait_opt, INNATE_TRAITS, str(p["trait"]))
	_select_value(_face_opt, FACE_PRESETS, str(p["face"]))
	_select_value(_hair_style_opt, HAIR_STYLES, str(p["hair_s"]))
	_select_value(_hair_opt, HAIR_COLORS, str(p["hair_c"]))
	_select_value(_eye_opt, EYE_COLORS, str(p["eye"]))
	_select_value(_skin_opt, SKIN_TONES, str(p["skin"]))
	_select_value(_build_opt, BUILDS, str(p["build"]))
	_select_value(_birthmark_opt, BIRTHMARKS, str(p["mark"]))
	_select_value(_outfit_opt, OUTFIT_TINTS, str(p["tint"]))
	_height_slider.value = float(p["height"])
	_height_label.text = "Height: %d cm" % int(p["height"])
	_emit_preview()

func _current_appearance() -> Dictionary:
	var p: Dictionary = TWELVE_PRESETS[clampi(_preset_opt.selected, 0, TWELVE_PRESETS.size() - 1)]
	return {
		"preset_id": str(p["id"]),
		"face_preset": FACE_PRESETS[_face_opt.selected],
		"eye_color": EYE_COLORS[_eye_opt.selected],
		"hair_style": HAIR_STYLES[_hair_style_opt.selected],
		"hair_color": HAIR_COLORS[_hair_opt.selected],
		"skin_tone": SKIN_TONES[_skin_opt.selected],
		"height_cm": _height_slider.value,
		"build": BUILDS[_build_opt.selected],
		"birthmark": BIRTHMARKS[_birthmark_opt.selected],
		"outfit_tint": OUTFIT_TINTS[_outfit_opt.selected],
	}

func _emit_preview() -> void:
	var p: Dictionary = TWELVE_PRESETS[clampi(_preset_opt.selected, 0, TWELVE_PRESETS.size() - 1)]
	preview_changed.emit(_current_appearance(), p.get("equip", {}))

func set_auth_notice(msg: String) -> void:
	if _status_label != null:
		_status_label.text = msg

func _on_submit() -> void:
	var cname: String = _name_input.text.strip_edges()
	if cname.is_empty():
		cname = "Wanderer_%d" % (randi() % 9000 + 1000)
	var uname: String = _username_input.text.strip_edges().to_lower()
	if uname.is_empty():
		uname = cname.to_lower()
	var payload: Dictionary = {
		"username": uname,
		"name": cname,
		"innate_trait": INNATE_TRAITS[_trait_opt.selected],
		"voice_profile": VOICE_PROFILES[_voice_opt.selected],
		"appearance": _current_appearance(),
	}
	set_auth_notice("Summoning citizen into Desa Pemula...")
	character_submitted.emit(payload)
