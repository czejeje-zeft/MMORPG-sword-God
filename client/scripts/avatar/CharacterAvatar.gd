class_name CharacterAvatar
extends Node3D

## Realistic Anime-Fantasy 3D Character & Monster Avatar powered by CC0 3D GLB models
## with live breathing animation, smooth walk stride sway, clean Restaurant seated posture,
## distinct role skins (Anime Hero, Knight Girl, Innkeeper, Blacksmith, Schoolchild, Wolf, Goblin),
## and diegetic Lawful/Orange/Crimson PK nameplates.

var char_id: String = ""
var char_name: String = ""
var criminal_flag: String = "LAWFUL"
var is_seated: bool = false
var is_monster: bool = false

var _model_root: Node3D
var _visual_node: Node3D
var _nameplate: Label3D
var _anim_time: float = 0.0
var _walk_phase: float = 0.0
var _base_height_m: float = 1.76
var _current_model_key: String = ""

func _ready() -> void:
	_model_root = Node3D.new()
	add_child(_model_root)

	_nameplate = Label3D.new()
	_nameplate.position = Vector3(0.0, 2.08, 0.0)
	_nameplate.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_nameplate.font_size = 34
	_nameplate.outline_size = 6
	add_child(_nameplate)

	set_model("hero_knight", 1.76)

func _process(delta: float) -> void:
	_anim_time += delta
	if _visual_node == null:
		return
	# Natural living breathing animation + subtle idle posture sway (even while seated!)
	var breath: float = sin(_anim_time * 2.4) * 0.012
	_visual_node.scale.y = 1.0 + breath
	if is_seated:
		_visual_node.rotation_degrees.z = sin(_anim_time * 1.3) * 1.4

func set_model(model_key: String, target_height_m: float) -> void:
	if _current_model_key == model_key and _visual_node != null:
		return
	_current_model_key = model_key
	_base_height_m = target_height_m
	if _visual_node != null:
		_visual_node.queue_free()
		_visual_node = null

	_visual_node = ModelLibrary.spawn_normalized(model_key, target_height_m, _model_root, Vector3.ZERO, 180.0)
	if _nameplate != null:
		_nameplate.position = Vector3(0.0, target_height_m + 0.30, 0.0)

func apply_locked_appearance(app: Dictionary) -> void:
	var height_cm: float = float(app.get("height_cm", 176.0))
	var target_h: float = clampf(height_cm / 100.0, 1.55, 1.95)
	var preset: String = str(app.get("face_preset", "anime_01"))
	var key := "hero_girl" if preset == "anime_girl" else "hero_knight"
	set_model(key, target_h)

func apply_equipment_layers(_equip: Dictionary) -> void:
	pass

func apply_npc_role_style(role: String, is_child: bool, is_knight: bool) -> void:
	if is_child:
		set_model("npc_child", 1.22)
		return
	if is_knight:
		set_model("hero_knight", 1.84)
		return
	match role:
		"RESTAURANT_STAFF", "MOTEL_STAFF", "MARKET_VENDOR", "VILLAGE_CHIEF", "TREASURY_CLERK":
			set_model("npc_innkeeper", 1.74)
		"BLACKSMITH", "BUTCHER", "MINER", "WOODCUTTER", "CARPENTER":
			set_model("npc_blacksmith", 1.78)
		"ACADEMY_SCHOLAR", "ALCHEMIST_HEALER", "ELDER_HOMEMAKER":
			set_model("hero_girl", 1.68)
		_:
			set_model("npc_innkeeper", 1.72)

func convert_to_monster_silhouette(species_id: String) -> void:
	is_monster = true
	if species_id.contains("goblin") or species_id.contains("skeleton"):
		set_model("mob_goblin", 1.38)
	elif species_id.contains("bear") or species_id.contains("boss"):
		set_model("mob_wolf", 1.85)
	else:
		set_model("mob_wolf", 1.05)

func set_character_identity(id: String, display_name: String, flag: String) -> void:
	char_id = id
	char_name = display_name
	criminal_flag = flag
	if _nameplate == null:
		return
	_nameplate.text = display_name
	match flag:
		"RED_PLAYER":
			_nameplate.modulate = Color(0.96, 0.16, 0.18)
			_nameplate.text = "[PK] " + display_name
		"ORANGE_AGGRESSOR":
			_nameplate.modulate = Color(0.98, 0.64, 0.14)
		"NPC":
			_nameplate.modulate = Color(0.86, 0.96, 0.78)
		"MONSTER":
			_nameplate.modulate = Color(1.0, 0.52, 0.34)
		_:
			_nameplate.modulate = Color(0.96, 0.98, 1.0)

func set_seated(seated: bool) -> void:
	is_seated = seated
	if _model_root:
		# Lower smoothly onto medieval tavern chair seat cushion without clipping the tabletop!
		_model_root.position.y = -0.24 if seated else 0.0

func animate_motion(speed: float, dt: float) -> void:
	if _visual_node == null or is_seated:
		return
	if speed > 0.2:
		_walk_phase += dt * speed * 2.4
		_visual_node.position.y = absf(sin(_walk_phase)) * 0.09
		_visual_node.rotation_degrees.z = sin(_walk_phase) * 3.8
	else:
		_visual_node.position.y = lerpf(_visual_node.position.y, 0.0, dt * 8.0)
		_visual_node.rotation_degrees.z = lerpf(_visual_node.rotation_degrees.z, 0.0, dt * 8.0)

func play_sword_slash() -> void:
	if _visual_node == null:
		return
	var tw := create_tween()
	tw.tween_property(_visual_node, "rotation_degrees:y", 225.0, 0.09)
	tw.tween_property(_visual_node, "rotation_degrees:y", 180.0, 0.18)
