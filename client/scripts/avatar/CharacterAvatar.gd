class_name CharacterAvatar
extends Node3D

## Realistic Anime-Fantasy 3D Character & Monster Avatar powered by CC0 3D GLB models
## with full biological customization (8 hair styles, iris/skin/build/birthmarks),
## 9 visible outfit/weapon/artifact layers, all 24 distinct 3D monster silhouettes,
## boss parry aura & HP bars, and glowing 3D lootable corpse beacons.

var char_id: String = ""
var char_name: String = ""
var criminal_flag: String = "LAWFUL"
var is_seated: bool = false
var is_monster: bool = false
var is_corpse: bool = false
var species_id: String = ""

var _model_root: Node3D
var _anim_pivot: Node3D
var _visual_node: Node3D
var _hair_anchor: Node3D
var _equip_anchor: Node3D
var _weapon_anchor: Node3D
var _artifact_anchor: Node3D
var _monster_extras: Node3D
var _nameplate: Label3D
var _hp_bar_bg: MeshInstance3D
var _hp_bar_fill: MeshInstance3D
var _parry_halo: MeshInstance3D

var _anim_time: float = 0.0
var _walk_phase: float = 0.0
var _base_height_m: float = 1.76
var _current_model_key: String = ""
var _outfit_tint: Color = Color(0.18, 0.28, 0.48)
var _last_equip: Dictionary = {}
var _last_appearance_sig: String = ""
var _last_equip_sig: String = ""
var _last_npc_sig: String = ""
var _mat_cache: Dictionary = {}

func _ready() -> void:
	_model_root = Node3D.new()
	add_child(_model_root)

	_anim_pivot = Node3D.new()
	_model_root.add_child(_anim_pivot)

	_hair_anchor = Node3D.new()
	_equip_anchor = Node3D.new()
	_weapon_anchor = Node3D.new()
	_artifact_anchor = Node3D.new()
	_monster_extras = Node3D.new()
	_anim_pivot.add_child(_hair_anchor)
	_anim_pivot.add_child(_equip_anchor)
	_anim_pivot.add_child(_weapon_anchor)
	_anim_pivot.add_child(_artifact_anchor)
	_anim_pivot.add_child(_monster_extras)

	_nameplate = Label3D.new()
	_nameplate.position = Vector3(0.0, 2.08, 0.0)
	_nameplate.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_nameplate.font_size = 34
	_nameplate.outline_size = 6
	add_child(_nameplate)

	var bg_mat := StandardMaterial3D.new()
	bg_mat.albedo_color = Color(0.08, 0.08, 0.12, 0.85)
	bg_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bg_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	_hp_bar_bg = MeshInstance3D.new()
	var bg_quad := QuadMesh.new()
	bg_quad.size = Vector2(1.15, 0.12)
	_hp_bar_bg.mesh = bg_quad
	_hp_bar_bg.material_override = bg_mat
	_hp_bar_bg.position = Vector3(0.0, 1.95, 0.0)
	_hp_bar_bg.visible = false
	add_child(_hp_bar_bg)

	var fill_mat := StandardMaterial3D.new()
	fill_mat.albedo_color = Color(0.22, 0.88, 0.36)
	fill_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fill_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	_hp_bar_fill = MeshInstance3D.new()
	var fill_quad := QuadMesh.new()
	fill_quad.size = Vector2(1.09, 0.08)
	_hp_bar_fill.mesh = fill_quad
	_hp_bar_fill.material_override = fill_mat
	_hp_bar_fill.position = Vector3(0.0, 1.95, 0.01)
	_hp_bar_fill.visible = false
	add_child(_hp_bar_fill)

	var pmat := StandardMaterial3D.new()
	pmat.albedo_color = Color(1.0, 0.90, 0.35, 0.85)
	pmat.emission_enabled = true
	pmat.emission = Color(1.0, 0.85, 0.25)
	pmat.emission_energy_multiplier = 2.6
	pmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_parry_halo = MeshInstance3D.new()
	var ring := CylinderMesh.new()
	ring.top_radius = 0.95
	ring.bottom_radius = 1.05
	ring.height = 0.08
	_parry_halo.mesh = ring
	_parry_halo.material_override = pmat
	_parry_halo.position = Vector3(0.0, 1.35, 0.0)
	_parry_halo.visible = false
	add_child(_parry_halo)

	set_model("hero_knight", 1.76)

func _process(delta: float) -> void:
	_anim_time += delta
	if is_corpse:
		if _monster_extras:
			_monster_extras.rotation.y += delta * 0.9
		return
	if _anim_pivot == null:
		return
	# Natural living breathing animation + subtle idle posture sway across GLB + attachments!
	var breath: float = sin(_anim_time * 2.4) * 0.012
	_anim_pivot.scale.y = 1.0 + breath
	if is_seated:
		_anim_pivot.rotation_degrees.z = sin(_anim_time * 1.3) * 1.4

func _clear_children(node: Node) -> void:
	if node == null:
		return
	for c in node.get_children():
		c.queue_free()

func _make_mat(col: Color, rough: float = 0.65, metal: float = 0.05, emit: float = 0.0, alpha: float = 1.0) -> StandardMaterial3D:
	var key := "%.2f_%.2f_%.2f_%.2f_%.2f_%.2f_%.2f" % [col.r, col.g, col.b, rough, metal, emit, alpha]
	if _mat_cache.has(key):
		return _mat_cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(col.r, col.g, col.b, alpha)
	m.roughness = rough
	m.metallic = metal
	if alpha < 0.99:
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if emit > 0.01:
		m.emission_enabled = true
		m.emission = col
		m.emission_energy_multiplier = emit
	_mat_cache[key] = m
	return m

func _add_part_box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mi.mesh = mesh
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _add_part_cyl(parent: Node3D, top_r: float, bot_r: float, height: float, pos: Vector3, mat: Material, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = top_r
	mesh.bottom_radius = bot_r
	mesh.height = height
	mesh.radial_segments = 12
	mi.mesh = mesh
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _add_part_sphere(parent: Node3D, radii: Vector3, pos: Vector3, mat: Material) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.5
	mesh.height = 1.0
	mi.mesh = mesh
	mi.scale = radii * 2.0
	mi.position = pos
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _safe_color(hex_str: String, fallback: Color) -> Color:
	if hex_str.begins_with("#") and (hex_str.length() == 7 or hex_str.length() == 4):
		return Color.html(hex_str)
	return fallback

func set_model(model_key: String, target_height_m: float) -> void:
	if _model_root == null or _anim_pivot == null:
		return
	if _current_model_key == model_key and absf(_base_height_m - target_height_m) < 0.02 and _visual_node != null:
		return
	_current_model_key = model_key
	_base_height_m = target_height_m
	if _visual_node != null:
		_visual_node.queue_free()
		_visual_node = null
	if not model_key.is_empty():
		_visual_node = ModelLibrary.spawn_normalized(model_key, target_height_m, _anim_pivot, Vector3.ZERO, 180.0)
	if _nameplate != null:
		_nameplate.position = Vector3(0.0, target_height_m + 0.34, 0.0)
	if _hp_bar_bg != null and _hp_bar_fill != null:
		_hp_bar_bg.position = Vector3(0.0, target_height_m + 0.14, 0.0)
		_hp_bar_fill.position = Vector3(0.0, target_height_m + 0.14, 0.01)

func apply_locked_appearance(app: Dictionary) -> void:
	if _model_root == null:
		return
	var height_cm: float = float(app.get("height_cm", 176.0))
	var target_h: float = clampf(height_cm / 100.0, 1.55, 1.95)
	var preset: String = str(app.get("face_preset", "anime_01"))
	var build: String = str(app.get("build", "Balanced"))
	var hair_col_hex: String = str(app.get("hair_color", "#181a24"))
	var eye_col_hex: String = str(app.get("eye_color", "#2b6cd4"))
	var skin_col_hex: String = str(app.get("skin_tone", "#f2d1be"))
	var birthmark: String = str(app.get("birthmark", "None"))
	var hair_style: String = str(app.get("hair_style", "spiky"))
	var outfit_hex: String = str(app.get("outfit_tint", "#243b68"))
	var app_sig := "%s|%.1f|%s|%s|%s|%s|%s|%s|%s" % [preset, height_cm, build, hair_col_hex, eye_col_hex, skin_col_hex, birthmark, hair_style, outfit_hex]
	if app_sig == _last_appearance_sig and not is_monster and not is_corpse:
		return
	_last_appearance_sig = app_sig
	_last_npc_sig = ""

	var key := "hero_girl" if preset == "anime_girl" else "hero_knight"
	set_model(key, target_h)

	var width_scale: float = 1.0
	match build:
		"Lean": width_scale = 0.90
		"Athletic": width_scale = 1.06
		"Broad": width_scale = 1.15
		_: width_scale = 1.0
	_model_root.scale = Vector3(width_scale, 1.0, width_scale)

	_outfit_tint = _safe_color(outfit_hex, Color(0.18, 0.28, 0.48))
	_clear_children(_hair_anchor)

	var h: float = target_h
	var hair_col := _safe_color(hair_col_hex, Color(0.10, 0.11, 0.16))
	var eye_col := _safe_color(eye_col_hex, Color(0.17, 0.42, 0.83))
	var skin_col := _safe_color(skin_col_hex, Color(0.95, 0.82, 0.75))

	var hair_mat := _make_mat(hair_col, 0.55, 0.08)
	var eye_mat := _make_mat(eye_col, 0.15, 0.10, 0.65)
	var alt_eye_mat := _make_mat(Color(0.86, 0.24, 0.44), 0.15, 0.10, 0.75)
	var skin_mat := _make_mat(skin_col, 0.72, 0.02)

	# Stylized sculpted anime eyes, chin undertone & birthmark crest
	_add_part_box(_hair_anchor, Vector3(0.036, 0.024, 0.02), Vector3(-0.045, h * 0.895, 0.118), eye_mat)
	_add_part_box(_hair_anchor, Vector3(0.036, 0.024, 0.02), Vector3(0.045, h * 0.895, 0.118), alt_eye_mat if birthmark == "Heterochromia" else eye_mat)
	_add_part_sphere(_hair_anchor, Vector3(0.115, 0.115, 0.105), Vector3(0.0, h * 0.895, 0.006), skin_mat)

	if birthmark == "Left Brow Scar":
		_add_part_box(_hair_anchor, Vector3(0.015, 0.065, 0.015), Vector3(-0.052, h * 0.905, 0.122), _make_mat(Color(0.68, 0.24, 0.26), 0.6), Vector3(0.0, 0.0, 22.0))
	elif birthmark == "Cheek Freckles":
		for fx in [-0.055, -0.042, 0.042, 0.055]:
			_add_part_box(_hair_anchor, Vector3(0.008, 0.008, 0.01), Vector3(fx, h * 0.875, 0.118), _make_mat(Color(0.62, 0.40, 0.28), 0.8))
	elif birthmark == "Runic Birthmark":
		_add_part_box(_hair_anchor, Vector3(0.024, 0.024, 0.01), Vector3(0.0, h * 0.928, 0.118), _make_mat(Color(0.42, 0.92, 1.0), 0.2, 0.2, 1.6), Vector3(0.0, 0.0, 45.0))

	# Crown hair cap + 9 distinct sculpted 3D anime hair silhouettes
	_add_part_sphere(_hair_anchor, Vector3(0.135, 0.125, 0.132), Vector3(0.0, h * 0.935, -0.012), hair_mat)
	match hair_style:
		"spiky":
			for deg in [-45.0, -20.0, 0.0, 22.0, 48.0]:
				_add_part_cyl(_hair_anchor, 0.006, 0.045, 0.16, Vector3(sin(deg_to_rad(deg)) * 0.09, h * 0.985, -0.02 + absf(deg) * 0.001), hair_mat, Vector3(-28.0, 0.0, -deg * 0.85))
			_add_part_box(_hair_anchor, Vector3(0.18, 0.11, 0.06), Vector3(0.0, h * 0.915, 0.095), hair_mat, Vector3(-18.0, 0.0, 0.0))
		"long_straight":
			_add_part_box(_hair_anchor, Vector3(0.25, h * 0.34, 0.09), Vector3(0.0, h * 0.74, -0.10), hair_mat, Vector3(8.0, 0.0, 0.0))
			_add_part_cyl(_hair_anchor, 0.032, 0.015, 0.24, Vector3(-0.105, h * 0.82, 0.06), hair_mat)
			_add_part_cyl(_hair_anchor, 0.032, 0.015, 0.24, Vector3(0.105, h * 0.82, 0.06), hair_mat)
		"ponytail":
			_add_part_cyl(_hair_anchor, 0.025, 0.072, 0.34, Vector3(0.0, h * 0.82, -0.17), hair_mat, Vector3(32.0, 0.0, 0.0))
			_add_part_box(_hair_anchor, Vector3(0.06, 0.035, 0.06), Vector3(0.0, h * 0.94, -0.12), _make_mat(Color(0.88, 0.32, 0.28), 0.4))
		"twin_tails":
			_add_part_cyl(_hair_anchor, 0.028, 0.056, 0.36, Vector3(-0.14, h * 0.78, -0.05), hair_mat, Vector3(12.0, 0.0, 22.0))
			_add_part_cyl(_hair_anchor, 0.028, 0.056, 0.36, Vector3(0.14, h * 0.78, -0.05), hair_mat, Vector3(12.0, 0.0, -22.0))
		"bob":
			_add_part_cyl(_hair_anchor, 0.135, 0.145, 0.20, Vector3(0.0, h * 0.87, -0.015), hair_mat)
		"topknot":
			_add_part_cyl(_hair_anchor, 0.042, 0.052, 0.11, Vector3(0.0, h * 1.03, -0.03), hair_mat)
			_add_part_cyl(_hair_anchor, 0.018, 0.035, 0.20, Vector3(0.0, h * 0.94, -0.13), hair_mat, Vector3(45.0, 0.0, 0.0))
		"braided":
			_add_part_cyl(_hair_anchor, 0.028, 0.016, 0.32, Vector3(-0.09, h * 0.78, 0.075), hair_mat, Vector3(6.0, 0.0, 8.0))
			_add_part_cyl(_hair_anchor, 0.028, 0.016, 0.32, Vector3(0.09, h * 0.78, 0.075), hair_mat, Vector3(6.0, 0.0, -8.0))
		"short_crop":
			_add_part_box(_hair_anchor, Vector3(0.19, 0.075, 0.17), Vector3(0.0, h * 0.945, 0.005), hair_mat, Vector3(-8.0, 0.0, 0.0))
		_:
			_add_part_box(_hair_anchor, Vector3(0.22, 0.12, 0.18), Vector3(0.0, h * 0.945, -0.03), hair_mat, Vector3(-16.0, 0.0, 0.0))

	if birthmark == "Silver Lock":
		_add_part_cyl(_hair_anchor, 0.018, 0.008, 0.15, Vector3(0.055, h * 0.91, 0.105), _make_mat(Color(0.92, 0.95, 1.0), 0.3, 0.2, 0.25), Vector3(18.0, 0.0, -14.0))

	_last_equip_sig = ""
	if not _last_equip.is_empty():
		apply_equipment_layers(_last_equip)

func _make_equip_sig(equip: Dictionary) -> String:
	var keys := equip.keys()
	keys.sort()
	var parts: PackedStringArray = [str(_base_height_m), _outfit_tint.to_html(false)]
	for k in keys:
		parts.append("%s=%s" % [str(k), str(equip[k])])
	return "|".join(parts)

func apply_equipment_layers(equip: Dictionary) -> void:
	if _equip_anchor == null:
		return
	if is_monster or is_corpse:
		return
	var sig := _make_equip_sig(equip)
	if sig == _last_equip_sig:
		return
	_last_equip_sig = sig
	_last_equip = equip.duplicate()
	_clear_children(_equip_anchor)
	_clear_children(_weapon_anchor)
	_clear_children(_artifact_anchor)

	var h: float = _base_height_m
	# 1. UNDER_TUNIC
	var tunic_id: String = str(equip.get("UNDER_TUNIC", "tunic_linen_starter"))
	var tunic_col := _outfit_tint
	if tunic_id == "tunic_crimson_duelist":
		tunic_col = Color(0.76, 0.16, 0.20)
	elif tunic_id == "tunic_ranger_moss":
		tunic_col = Color(0.18, 0.44, 0.26)
	_add_part_cyl(_equip_anchor, 0.19, 0.26, h * 0.36, Vector3(0.0, h * 0.48, 0.0), _make_mat(tunic_col, 0.78))

	# 2. TROUSERS & 3. BOOTS
	var leg_col := Color(0.14, 0.14, 0.18) if not str(equip.get("TROUSERS", "")).is_empty() else _outfit_tint.darkened(0.45)
	_add_part_cyl(_equip_anchor, 0.072, 0.062, h * 0.24, Vector3(-0.085, h * 0.19, 0.0), _make_mat(leg_col, 0.72))
	_add_part_cyl(_equip_anchor, 0.072, 0.062, h * 0.24, Vector3(0.085, h * 0.19, 0.0), _make_mat(leg_col, 0.72))
	var boot_id: String = str(equip.get("BOOTS", ""))
	var boot_col := Color(0.68, 0.72, 0.78) if boot_id.contains("steel") else Color(0.28, 0.18, 0.12)
	_add_part_box(_equip_anchor, Vector3(0.11, h * 0.12, 0.18), Vector3(-0.085, h * 0.06, 0.025), _make_mat(boot_col, 0.45, 0.35 if boot_id.contains("steel") else 0.05))
	_add_part_box(_equip_anchor, Vector3(0.11, h * 0.12, 0.18), Vector3(0.085, h * 0.06, 0.025), _make_mat(boot_col, 0.45, 0.35 if boot_id.contains("steel") else 0.05))

	# 4. CHEST_ARMOR
	var chest_id: String = str(equip.get("CHEST_ARMOR", ""))
	if not chest_id.is_empty():
		var acol := Color(0.42, 0.26, 0.15)
		var amet: float = 0.15
		if chest_id.contains("knight_steel"):
			acol = Color(0.76, 0.80, 0.88)
			amet = 0.82
		elif chest_id.contains("brigandine"):
			acol = Color(0.36, 0.32, 0.38)
			amet = 0.58
		elif chest_id.contains("chitin"):
			acol = Color(0.14, 0.44, 0.34)
			amet = 0.45
		var amat := _make_mat(acol, 0.32, amet)
		_add_part_box(_equip_anchor, Vector3(0.34, h * 0.21, 0.23), Vector3(0.0, h * 0.69, 0.0), amat)
		_add_part_sphere(_equip_anchor, Vector3(0.10, 0.08, 0.10), Vector3(-0.21, h * 0.76, 0.0), amat)
		_add_part_sphere(_equip_anchor, Vector3(0.10, 0.08, 0.10), Vector3(0.21, h * 0.76, 0.0), amat)

	# 5. CLOAK
	var cloak_id: String = str(equip.get("CLOAK", ""))
	if not cloak_id.is_empty():
		var ccol := Color(0.32, 0.30, 0.26)
		if cloak_id.contains("shadow_panther"):
			ccol = Color(0.10, 0.09, 0.16)
		elif cloak_id.contains("wolf_hide"):
			ccol = Color(0.46, 0.45, 0.48)
		_add_part_box(_equip_anchor, Vector3(0.42, h * 0.48, 0.04), Vector3(0.0, h * 0.53, -0.15), _make_mat(ccol, 0.85), Vector3(-11.0, 0.0, 0.0))

	# 6. GLOVES
	var glove_id: String = str(equip.get("GLOVES", ""))
	if not glove_id.is_empty():
		var gcol := Color(0.70, 0.74, 0.80) if glove_id.contains("steel") else Color(0.34, 0.22, 0.14)
		var gmat := _make_mat(gcol, 0.38, 0.7 if glove_id.contains("steel") else 0.1)
		_add_part_cyl(_equip_anchor, 0.055, 0.048, 0.14, Vector3(-0.24, h * 0.52, 0.02), gmat)
		_add_part_cyl(_equip_anchor, 0.055, 0.048, 0.14, Vector3(0.24, h * 0.52, 0.02), gmat)

	# 7. BELT_SCABBARD
	_add_part_box(_equip_anchor, Vector3(0.36, 0.055, 0.24), Vector3(0.0, h * 0.55, 0.0), _make_mat(Color(0.28, 0.18, 0.10), 0.65))
	_add_part_cyl(_equip_anchor, 0.024, 0.020, 0.68, Vector3(-0.20, h * 0.44, -0.08), _make_mat(Color(0.18, 0.14, 0.12), 0.5, 0.3), Vector3(26.0, 0.0, 14.0))

	# 8. BACKPACK
	var pack_id: String = str(equip.get("BACKPACK", ""))
	if not pack_id.is_empty():
		var pcol := Color(0.42, 0.34, 0.22) if pack_id.contains("explorer") else Color(0.32, 0.26, 0.22)
		_add_part_box(_equip_anchor, Vector3(0.26, 0.32, 0.16), Vector3(0.0, h * 0.66, -0.18), _make_mat(pcol, 0.86))

	# 9. PRIMARY_WEAPON & SECONDARY_WEAPON
	var weapon_id: String = str(equip.get("PRIMARY_WEAPON", ""))
	if not weapon_id.is_empty():
		if weapon_id.contains("greatsword") or weapon_id.contains("cleaver"):
			var bcol := Color(0.24, 0.22, 0.26) if weapon_id.contains("ashen") else Color(0.56, 0.22, 0.18)
			_add_part_box(_weapon_anchor, Vector3(0.09, 1.38, 0.03), Vector3(0.28, h * 0.72, 0.36), _make_mat(bcol, 0.24, 0.85, 0.25), Vector3(58.0, 0.0, 0.0))
			_add_part_box(_weapon_anchor, Vector3(0.24, 0.04, 0.06), Vector3(0.28, h * 0.54, 0.08), _make_mat(Color(0.76, 0.64, 0.26), 0.3, 0.8))
		elif weapon_id.contains("rapier"):
			_add_part_cyl(_weapon_anchor, 0.008, 0.018, 1.08, Vector3(0.26, h * 0.56, 0.42), _make_mat(Color(0.84, 0.94, 1.0), 0.16, 0.90, 0.45), Vector3(72.0, 0.0, 0.0))
		elif weapon_id.contains("spear"):
			_add_part_cyl(_weapon_anchor, 0.022, 0.022, 1.82, Vector3(0.27, h * 0.62, 0.14), _make_mat(Color(0.42, 0.28, 0.18), 0.7), Vector3(24.0, 0.0, 0.0))
			_add_part_cyl(_weapon_anchor, 0.004, 0.048, 0.28, Vector3(0.27, h * 0.96, 0.50), _make_mat(Color(0.82, 0.86, 0.94), 0.22, 0.85), Vector3(24.0, 0.0, 0.0))
		elif weapon_id.contains("dagger"):
			_add_part_cyl(_weapon_anchor, 0.004, 0.024, 0.42, Vector3(0.25, h * 0.50, 0.22), _make_mat(Color(0.76, 0.82, 0.90), 0.25, 0.85), Vector3(82.0, 0.0, 0.0))
			_add_part_cyl(_weapon_anchor, 0.004, 0.024, 0.42, Vector3(-0.25, h * 0.50, 0.22), _make_mat(Color(0.76, 0.82, 0.90), 0.25, 0.85), Vector3(82.0, 0.0, 0.0))
		elif weapon_id.contains("bow"):
			_add_part_cyl(_weapon_anchor, 0.018, 0.018, 1.05, Vector3(-0.28, h * 0.62, 0.20), _make_mat(Color(0.48, 0.28, 0.14), 0.6), Vector3(12.0, 0.0, 12.0))
		elif weapon_id.contains("wooden"):
			_add_part_box(_weapon_anchor, Vector3(0.045, 0.92, 0.03), Vector3(0.26, h * 0.56, 0.34), _make_mat(Color(0.68, 0.48, 0.28), 0.85), Vector3(68.0, 0.0, 0.0))
		else:
			var sw := ModelLibrary.spawn_normalized("sword_longsword", 1.05, _weapon_anchor, Vector3(0.26, h * 0.52, 0.24), 0.0)
			if sw != null:
				sw.rotation_degrees = Vector3(68.0, 0.0, 0.0)
			if weapon_id.contains("elucidator") or weapon_id.contains("silver"):
				_add_part_box(_weapon_anchor, Vector3(0.035, 0.82, 0.02), Vector3(0.26, h * 0.56, 0.48), _make_mat(Color(0.24, 0.66, 1.0) if weapon_id.contains("elucidator") else Color(0.88, 0.94, 1.0), 0.18, 0.9, 0.65), Vector3(68.0, 0.0, 0.0))

	var offhand_id: String = str(equip.get("SECONDARY_WEAPON", ""))
	if not offhand_id.is_empty():
		var sh_col := Color(0.68, 0.74, 0.82) if offhand_id.contains("iron") else Color(0.48, 0.32, 0.18)
		_add_part_box(_weapon_anchor, Vector3(0.06, 0.58, 0.42), Vector3(-0.29, h * 0.58, 0.14), _make_mat(sh_col, 0.35, 0.72 if offhand_id.contains("iron") else 0.1))

	# Plus Illuminated ARTIFACT Crest Talisman
	var art_id: String = str(equip.get("ARTIFACT", ""))
	if not art_id.is_empty():
		var acol := Color(0.98, 0.82, 0.26)
		if art_id.contains("heart_root") or art_id.contains("moonpetal"):
			acol = Color(0.28, 0.96, 0.52)
		elif art_id.contains("night_eye"):
			acol = Color(0.66, 0.28, 0.98)
		elif art_id.contains("river_tear") or art_id.contains("dew"):
			acol = Color(0.28, 0.88, 1.0)
		elif art_id.contains("warhorn") or art_id.contains("bear"):
			acol = Color(0.98, 0.42, 0.24)
		_add_part_sphere(_artifact_anchor, Vector3(0.065, 0.09, 0.065), Vector3(-0.18, h * 0.74, 0.15), _make_mat(acol, 0.12, 0.35, 2.2))

func apply_npc_role_style(role: String, is_child: bool, is_knight: bool) -> void:
	var npc_sig := "%s|%s|%s" % [role, str(is_child), str(is_knight)]
	if npc_sig == _last_npc_sig and not is_monster and not is_corpse:
		return
	_last_npc_sig = npc_sig
	_last_appearance_sig = ""
	_last_equip_sig = ""
	is_monster = false
	is_corpse = false
	_clear_children(_hair_anchor)
	_clear_children(_equip_anchor)
	_clear_children(_weapon_anchor)
	_clear_children(_artifact_anchor)
	_clear_children(_monster_extras)
	if is_child:
		set_model("npc_child", 1.22)
		return
	if is_knight:
		set_model("hero_knight", 1.84)
		apply_equipment_layers({"CHEST_ARMOR": "chest_knight_steel", "PRIMARY_WEAPON": "sword_iron_long", "SECONDARY_WEAPON": "shield_iron_kite"})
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

func convert_to_monster_silhouette(sp_id: String) -> void:
	if is_monster and not is_corpse and species_id == sp_id and _monster_extras != null and (_monster_extras.get_child_count() > 0 or _visual_node != null):
		return
	_last_appearance_sig = ""
	_last_equip_sig = ""
	_last_npc_sig = ""
	is_monster = true
	is_corpse = false
	species_id = sp_id
	_clear_children(_hair_anchor)
	_clear_children(_equip_anchor)
	_clear_children(_weapon_anchor)
	_clear_children(_artifact_anchor)
	_clear_children(_monster_extras)

	match sp_id:
		"horned_rabbit":
			set_model("", 0.65)
			var fur := _make_mat(Color(0.88, 0.84, 0.78), 0.82)
			_add_part_sphere(_monster_extras, Vector3(0.24, 0.20, 0.32), Vector3(0.0, 0.22, 0.0), fur)
			_add_part_sphere(_monster_extras, Vector3(0.14, 0.13, 0.16), Vector3(0.0, 0.38, 0.24), fur)
			_add_part_cyl(_monster_extras, 0.02, 0.04, 0.24, Vector3(-0.07, 0.56, 0.20), fur, Vector3(-12, 0, 12))
			_add_part_cyl(_monster_extras, 0.02, 0.04, 0.24, Vector3(0.07, 0.56, 0.20), fur, Vector3(-12, 0, -12))
			_add_part_cyl(_monster_extras, 0.005, 0.032, 0.18, Vector3(0.0, 0.52, 0.34), _make_mat(Color(0.95, 0.78, 0.28), 0.3, 0.4), Vector3(28, 0, 0))
		"crop_fox":
			set_model("mob_wolf", 0.72)
			_add_part_cyl(_monster_extras, 0.09, 0.04, 0.55, Vector3(0.0, 0.32, -0.45), _make_mat(Color(0.86, 0.40, 0.14), 0.82), Vector3(68, 0, 0))
		"meadow_slime", "river_slime":
			set_model("", 0.85)
			var aqua := sp_id == "river_slime"
			var scol := Color(0.18, 0.84, 0.92) if aqua else Color(0.32, 0.88, 0.28)
			_add_part_sphere(_monster_extras, Vector3(0.45, 0.36, 0.45), Vector3(0.0, 0.32, 0.0), _make_mat(scol, 0.12, 0.05, 0.35, 0.68))
			_add_part_sphere(_monster_extras, Vector3(0.14, 0.14, 0.14), Vector3(0.0, 0.34, 0.02), _make_mat(scol.lightened(0.45), 0.1, 0.2, 1.8))
		"young_boar", "adult_boar", "blood_tusk_boar":
			var scale_b: float = 0.72 if sp_id == "young_boar" else (1.35 if sp_id == "blood_tusk_boar" else 1.02)
			set_model("", scale_b)
			var bcol := Color(0.28, 0.18, 0.16) if sp_id == "blood_tusk_boar" else Color(0.42, 0.28, 0.20)
			var bmat := _make_mat(bcol, 0.86)
			_add_part_sphere(_monster_extras, Vector3(0.36 * scale_b, 0.32 * scale_b, 0.54 * scale_b), Vector3(0.0, 0.38 * scale_b, 0.0), bmat)
			var tcol := Color(0.88, 0.18, 0.22) if sp_id == "blood_tusk_boar" else Color(0.95, 0.92, 0.82)
			_add_part_cyl(_monster_extras, 0.006, 0.045 * scale_b, 0.26 * scale_b, Vector3(-0.18 * scale_b, 0.34 * scale_b, 0.58 * scale_b), _make_mat(tcol, 0.35), Vector3(58, 0, 14))
			_add_part_cyl(_monster_extras, 0.006, 0.045 * scale_b, 0.26 * scale_b, Vector3(0.18 * scale_b, 0.34 * scale_b, 0.58 * scale_b), _make_mat(tcol, 0.35), Vector3(58, 0, -14))
		"dire_frog":
			set_model("", 0.85)
			var fmat := _make_mat(Color(0.20, 0.48, 0.24), 0.45)
			_add_part_sphere(_monster_extras, Vector3(0.42, 0.28, 0.46), Vector3(0.0, 0.26, 0.0), fmat)
			_add_part_sphere(_monster_extras, Vector3(0.10, 0.10, 0.10), Vector3(-0.18, 0.52, 0.22), _make_mat(Color(0.94, 0.78, 0.18), 0.2, 0.1, 0.5))
			_add_part_sphere(_monster_extras, Vector3(0.10, 0.10, 0.10), Vector3(0.18, 0.52, 0.22), _make_mat(Color(0.94, 0.78, 0.18), 0.2, 0.1, 0.5))
		"forest_stag":
			set_model("mob_wolf", 1.55)
			var horn_m := _make_mat(Color(0.42, 0.26, 0.14), 0.75)
			for side in [-1.0, 1.0]:
				_add_part_cyl(_monster_extras, 0.015, 0.032, 0.65, Vector3(side * 0.22, 1.62, 0.45), horn_m, Vector3(-18, 0, -side * 28))
				_add_part_cyl(_monster_extras, 0.01, 0.02, 0.34, Vector3(side * 0.34, 1.76, 0.48), horn_m, Vector3(12, 0, -side * 45))
		"giant_pike":
			set_model("", 0.90)
			var pmat := _make_mat(Color(0.16, 0.54, 0.58), 0.24, 0.35)
			_add_part_sphere(_monster_extras, Vector3(0.22, 0.26, 0.78), Vector3(0.0, 0.48, 0.0), pmat)
			_add_part_box(_monster_extras, Vector3(0.03, 0.38, 0.34), Vector3(0.0, 0.48, -0.82), pmat)
		"gray_wolf":
			set_model("mob_wolf", 1.05)
		"alpha_dire_wolf":
			set_model("mob_wolf", 1.62)
			_add_part_sphere(_monster_extras, Vector3(0.04, 0.04, 0.04), Vector3(-0.10, 1.18, 0.62), _make_mat(Color(0.45, 0.88, 1.0), 0.2, 0.2, 2.2))
			_add_part_sphere(_monster_extras, Vector3(0.04, 0.04, 0.04), Vector3(0.10, 1.18, 0.62), _make_mat(Color(0.45, 0.88, 1.0), 0.2, 0.2, 2.2))
		"goblin_scavenger", "goblin_slinger", "hobgoblin_raider":
			var is_hob := sp_id == "hobgoblin_raider"
			set_model("mob_goblin", 1.72 if is_hob else 1.24)
			var steel := _make_mat(Color(0.68, 0.72, 0.78), 0.3, 0.8)
			_add_part_box(_monster_extras, Vector3(0.06, 0.72 if is_hob else 0.48, 0.04), Vector3(0.38, 0.88, 0.24), steel, Vector3(65, 0, 0))
			if is_hob:
				_add_part_sphere(_monster_extras, Vector3(0.16, 0.14, 0.16), Vector3(-0.34, 1.24, 0.0), steel)
				_add_part_sphere(_monster_extras, Vector3(0.16, 0.14, 0.16), Vector3(0.34, 1.24, 0.0), steel)
		"hornet_swarm":
			set_model("", 1.20)
			var hmat := _make_mat(Color(0.88, 0.68, 0.12), 0.4)
			var wing := _make_mat(Color(0.88, 0.94, 1.0), 0.2, 0.0, 0.0, 0.45)
			for k in range(4):
				var off := Vector3(cos(k * 1.6) * 0.38, 0.95 + sin(k * 2.1) * 0.25, sin(k * 1.6) * 0.38)
				_add_part_sphere(_monster_extras, Vector3(0.12, 0.10, 0.22), off, hmat)
				_add_part_box(_monster_extras, Vector3(0.42, 0.02, 0.14), off + Vector3(0.0, 0.09, 0.0), wing)
		"timber_bear":
			set_model("", 1.95)
			var bear_m := _make_mat(Color(0.34, 0.22, 0.14), 0.92)
			_add_part_sphere(_monster_extras, Vector3(0.62, 0.66, 0.85), Vector3(0.0, 0.88, 0.0), bear_m)
			_add_part_sphere(_monster_extras, Vector3(0.32, 0.30, 0.38), Vector3(0.0, 1.38, 0.72), bear_m)
			_add_part_sphere(_monster_extras, Vector3(0.10, 0.10, 0.08), Vector3(-0.24, 1.64, 0.62), bear_m)
			_add_part_sphere(_monster_extras, Vector3(0.10, 0.10, 0.08), Vector3(0.24, 1.64, 0.62), bear_m)
		"shadow_panther":
			set_model("mob_wolf", 1.25)
			_add_part_box(_monster_extras, Vector3(0.28, 0.34, 0.85), Vector3(0.0, 0.62, 0.0), _make_mat(Color(0.06, 0.05, 0.10), 0.35, 0.25))
			_add_part_sphere(_monster_extras, Vector3(0.04, 0.03, 0.04), Vector3(-0.08, 0.95, 0.56), _make_mat(Color(0.76, 0.28, 1.0), 0.2, 0.2, 2.4))
			_add_part_sphere(_monster_extras, Vector3(0.04, 0.03, 0.04), Vector3(0.08, 0.95, 0.56), _make_mat(Color(0.76, 0.28, 1.0), 0.2, 0.2, 2.4))
		"ancient_treant":
			set_model("", 3.10)
			var bark := _make_mat(Color(0.28, 0.20, 0.14), 0.95)
			var leaf := _make_mat(Color(0.14, 0.42, 0.18), 0.88)
			_add_part_cyl(_monster_extras, 0.45, 0.72, 2.2, Vector3(0.0, 1.1, 0.0), bark)
			_add_part_sphere(_monster_extras, Vector3(1.15, 0.85, 1.15), Vector3(0.0, 2.45, 0.0), leaf)
			_add_part_sphere(_monster_extras, Vector3(0.16, 0.20, 0.12), Vector3(0.0, 1.45, 0.46), _make_mat(Color(0.26, 0.96, 0.50), 0.2, 0.2, 2.2))
		"skeleton_sentinel":
			set_model("mob_goblin", 1.72)
			var bone := _make_mat(Color(0.90, 0.88, 0.80), 0.6)
			_add_part_sphere(_monster_extras, Vector3(0.16, 0.18, 0.16), Vector3(0.0, 1.56, 0.06), bone)
			_add_part_cyl(_monster_extras, 0.02, 0.02, 1.75, Vector3(0.36, 0.92, 0.22), _make_mat(Color(0.75, 0.82, 0.88), 0.3, 0.85), Vector3(24, 0, 0))
			_add_part_box(_monster_extras, Vector3(0.06, 0.65, 0.44), Vector3(-0.36, 1.02, 0.14), _make_mat(Color(0.44, 0.48, 0.56), 0.35, 0.8))
		"tunnel_centipede":
			set_model("", 0.95)
			var chit := _make_mat(Color(0.14, 0.42, 0.30), 0.30, 0.42)
			for seg in range(5):
				_add_part_sphere(_monster_extras, Vector3(0.32, 0.26, 0.30), Vector3(sin(seg * 0.7) * 0.12, 0.30, 0.65 - seg * 0.42), chit)
		"boss_root_guardian":
			set_model("", 3.80)
			var st := _make_mat(Color(0.36, 0.40, 0.34), 0.92)
			_add_part_box(_monster_extras, Vector3(1.65, 2.4, 1.2), Vector3(0.0, 1.8, 0.0), st)
			_add_part_box(_monster_extras, Vector3(0.45, 1.9, 0.45), Vector3(-1.15, 1.55, 0.25), st)
			_add_part_box(_monster_extras, Vector3(0.45, 1.9, 0.45), Vector3(1.15, 1.55, 0.25), st)
			_add_part_sphere(_monster_extras, Vector3(0.32, 0.38, 0.25), Vector3(0.0, 2.05, 0.55), _make_mat(Color(0.28, 0.98, 0.54), 0.15, 0.2, 2.8))
		"boss_warchief_krag":
			set_model("mob_goblin", 2.85)
			var bronze := _make_mat(Color(0.54, 0.34, 0.22), 0.35, 0.75)
			_add_part_box(_monster_extras, Vector3(0.22, 1.45, 0.48), Vector3(0.68, 1.65, 0.42), bronze, Vector3(48, 0, 0))
			_add_part_cyl(_monster_extras, 0.01, 0.08, 0.55, Vector3(-0.32, 2.75, 0.10), _make_mat(Color(0.95, 0.90, 0.80), 0.5), Vector3(0, 0, 35))
			_add_part_cyl(_monster_extras, 0.01, 0.08, 0.55, Vector3(0.32, 2.75, 0.10), _make_mat(Color(0.95, 0.90, 0.80), 0.5), Vector3(0, 0, -35))
		"boss_ashen_knight":
			set_model("hero_knight", 2.48)
			var ash_plate := _make_mat(Color(0.18, 0.18, 0.22), 0.26, 0.88)
			_add_part_box(_monster_extras, Vector3(0.68, 0.76, 0.44), Vector3(0.0, 1.65, 0.0), ash_plate)
			_add_part_box(_monster_extras, Vector3(0.86, 1.35, 0.06), Vector3(0.0, 1.25, -0.32), _make_mat(Color(0.56, 0.12, 0.14), 0.85), Vector3(-12, 0, 0))
			_add_part_box(_monster_extras, Vector3(0.10, 1.95, 0.04), Vector3(0.45, 1.52, 0.52), _make_mat(Color(0.88, 0.42, 0.20), 0.2, 0.9, 1.1), Vector3(58, 0, 0))
			_add_part_box(_monster_extras, Vector3(0.22, 0.04, 0.04), Vector3(0.0, 2.24, 0.20), _make_mat(Color(1.0, 0.32, 0.14), 0.2, 0.2, 2.8))
		_:
			set_model("mob_wolf", 1.10)

func update_monster_hp(hp: float, max_hp: float, parry_active: bool = false) -> void:
	if _hp_bar_bg == null or _hp_bar_fill == null:
		return
	var ratio: float = clampf(hp / maxf(max_hp, 1.0), 0.0, 1.0)
	var show_bar: bool = is_monster and max_hp > 0.0
	_hp_bar_bg.visible = show_bar
	_hp_bar_fill.visible = show_bar and ratio > 0.001
	_hp_bar_fill.scale.x = maxf(ratio, 0.01)
	if _parry_halo != null:
		_parry_halo.visible = is_monster and parry_active

func convert_to_corpse_drop(sp_id: String, source_type: String, butchered: bool, drops_count: int) -> void:
	_last_appearance_sig = ""
	_last_equip_sig = ""
	_last_npc_sig = ""
	is_monster = false
	is_corpse = true
	species_id = sp_id
	set_model("", 0.65)
	_clear_children(_hair_anchor)
	_clear_children(_equip_anchor)
	_clear_children(_weapon_anchor)
	_clear_children(_artifact_anchor)
	_clear_children(_monster_extras)
	if _hp_bar_bg:
		_hp_bar_bg.visible = false
	if _hp_bar_fill:
		_hp_bar_fill.visible = false
	if _parry_halo:
		_parry_halo.visible = false

	var base_col := Color(0.46, 0.28, 0.20) if not butchered else Color(0.32, 0.24, 0.22)
	if source_type == "PLAYER":
		base_col = Color(0.32, 0.34, 0.42)
	_add_part_box(_monster_extras, Vector3(0.95, 0.38, 0.56), Vector3(0.0, 0.19, 0.0), _make_mat(base_col, 0.85))
	if drops_count > 0:
		var beacon_col := Color(1.0, 0.84, 0.28) if source_type == "MONSTER" else Color(0.38, 0.90, 1.0)
		_add_part_cyl(_monster_extras, 0.04, 0.16, 1.45, Vector3(0.0, 0.90, 0.0), _make_mat(beacon_col, 0.15, 0.2, 2.2, 0.65))
	set_character_identity(char_id, "[G] %s (%d drops)" % [sp_id.replace("_", " ").capitalize(), drops_count], "CORPSE")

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
		"CORPSE":
			_nameplate.modulate = Color(0.98, 0.88, 0.42)
		_:
			_nameplate.modulate = Color(0.96, 0.98, 1.0)

func set_seated(seated: bool) -> void:
	is_seated = seated
	if _model_root:
		# Lower smoothly onto medieval tavern chair seat cushion without clipping the tabletop!
		_model_root.position.y = -0.24 if seated else 0.0

func animate_motion(speed: float, dt: float) -> void:
	if _anim_pivot == null or is_seated or is_corpse:
		return
	if speed > 0.2:
		_walk_phase += dt * speed * 2.4
		_anim_pivot.position.y = absf(sin(_walk_phase)) * 0.09
		_anim_pivot.rotation_degrees.z = sin(_walk_phase) * 3.8
	else:
		_anim_pivot.position.y = lerpf(_anim_pivot.position.y, 0.0, dt * 8.0)
		_anim_pivot.rotation_degrees.z = lerpf(_anim_pivot.rotation_degrees.z, 0.0, dt * 8.0)

func play_sword_slash() -> void:
	if _anim_pivot == null or is_corpse:
		return
	var tw := create_tween()
	tw.tween_property(_anim_pivot, "rotation_degrees:y", 45.0, 0.09)
	tw.tween_property(_anim_pivot, "rotation_degrees:y", 0.0, 0.18)
