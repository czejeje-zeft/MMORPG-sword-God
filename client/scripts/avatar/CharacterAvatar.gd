class_name CharacterAvatar
extends Node3D

## Articulated Realistic Anime-Fantasy PBR Humanoid & Monster Rig.
## Supports locked One-Time Character Creation identity, 9 visible outfit/armor/weapon layers,
## distinct 156-NPC role outfits (Knights, Schoolchildren, Merchants, Chefs), and quadrupedal monsters.

var char_id: String = ""
var char_name: String = ""
var criminal_flag: String = "LAWFUL"
var is_seated: bool = false
var is_monster: bool = false

var _root_rig: Node3D
var _head_mesh: MeshInstance3D
var _hair_mesh: MeshInstance3D
var _torso_mesh: MeshInstance3D
var _coat_skirt: MeshInstance3D
var _left_arm: Node3D
var _right_arm: Node3D
var _left_leg: Node3D
var _right_leg: Node3D
var _cloak_mesh: MeshInstance3D
var _weapon_pivot: Node3D
var _nameplate: Label3D
var _walk_phase: float = 0.0

func _ready() -> void:
	_build_articulated_humanoid()

func _mat(col: Color, rough: float = 0.78, metal: float = 0.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	m.metallic = metal
	return m

func _box(size: Vector3, pos: Vector3, mat: StandardMaterial3D, parent: Node3D, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = size
	mi.mesh = b
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _cyl(top_r: float, bot_r: float, h: float, pos: Vector3, mat: StandardMaterial3D, parent: Node3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var c := CylinderMesh.new()
	c.top_radius = top_r
	c.bottom_radius = bot_r
	c.height = h
	c.radial_segments = 12
	mi.mesh = c
	mi.position = pos
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _build_articulated_humanoid() -> void:
	_root_rig = Node3D.new()
	add_child(_root_rig)

	var skin_mat := _mat(Color(0.90, 0.76, 0.66), 0.72)
	var tunic_mat := _mat(Color(0.16, 0.22, 0.34), 0.78)
	var trim_mat := _mat(Color(0.76, 0.62, 0.28), 0.35, 0.65)
	var pants_mat := _mat(Color(0.14, 0.14, 0.18), 0.84)
	var boot_mat := _mat(Color(0.24, 0.16, 0.11), 0.74)
	var hair_mat := _mat(Color(0.11, 0.12, 0.17), 0.65)

	# 1. Sculpted Chest, Narrow Waist, Belt & Long Anime Coat Skirt
	_torso_mesh = _cyl(0.21, 0.15, 0.50, Vector3(0.0, 1.18, 0.0), tunic_mat, _root_rig)
	_cyl(0.17, 0.17, 0.08, Vector3(0.0, 0.92, 0.0), boot_mat, _root_rig) # Leather belt
	_box(Vector3(0.10, 0.09, 0.05), Vector3(0.0, 0.92, 0.17), trim_mat, _root_rig) # Gold belt buckle
	_coat_skirt = _cyl(0.17, 0.28, 0.38, Vector3(0.0, 0.73, -0.02), tunic_mat, _root_rig)

	# 2. Articulated Left & Right Legs with Knee-High Cuffed Leather Boots
	_left_leg = Node3D.new()
	_left_leg.position = Vector3(-0.11, 0.88, 0.0)
	_root_rig.add_child(_left_leg)
	_cyl(0.08, 0.065, 0.44, Vector3(0.0, -0.22, 0.0), pants_mat, _left_leg)
	_cyl(0.072, 0.062, 0.42, Vector3(0.0, -0.65, 0.0), boot_mat, _left_leg)
	_box(Vector3(0.12, 0.09, 0.22), Vector3(0.0, -0.84, 0.05), boot_mat, _left_leg)

	_right_leg = Node3D.new()
	_right_leg.position = Vector3(0.11, 0.88, 0.0)
	_root_rig.add_child(_right_leg)
	_cyl(0.08, 0.065, 0.44, Vector3(0.0, -0.22, 0.0), pants_mat, _right_leg)
	_cyl(0.072, 0.062, 0.42, Vector3(0.0, -0.65, 0.0), boot_mat, _right_leg)
	_box(Vector3(0.12, 0.09, 0.22), Vector3(0.0, -0.84, 0.05), boot_mat, _right_leg)

	# 3. Articulated Left & Right Arms (Shoulders + Sleeves + Gloved Hands)
	_left_arm = Node3D.new()
	_left_arm.position = Vector3(-0.26, 1.38, 0.0)
	_root_rig.add_child(_left_arm)
	_cyl(0.08, 0.065, 0.14, Vector3(0.0, 0.0, 0.0), trim_mat, _left_arm) # Pauldron trim
	_cyl(0.062, 0.052, 0.54, Vector3(0.0, -0.28, 0.0), tunic_mat, _left_arm)
	_box(Vector3(0.08, 0.10, 0.09), Vector3(0.0, -0.58, 0.0), boot_mat, _left_arm) # Glove

	_right_arm = Node3D.new()
	_right_arm.position = Vector3(0.26, 1.38, 0.0)
	_root_rig.add_child(_right_arm)
	_cyl(0.08, 0.065, 0.14, Vector3(0.0, 0.0, 0.0), trim_mat, _right_arm)
	_cyl(0.062, 0.052, 0.54, Vector3(0.0, -0.28, 0.0), tunic_mat, _right_arm)
	_box(Vector3(0.08, 0.10, 0.09), Vector3(0.0, -0.58, 0.0), boot_mat, _right_arm)

	# 4. Sculpted Neck, Anime Head, Expressive Eyes & Layered Hair
	_cyl(0.055, 0.065, 0.12, Vector3(0.0, 1.47, 0.0), skin_mat, _root_rig)
	_head_mesh = MeshInstance3D.new()
	var sph := SphereMesh.new()
	sph.radius = 0.155
	sph.height = 0.32
	_head_mesh.mesh = sph
	_head_mesh.position = Vector3(0.0, 1.66, 0.0)
	_head_mesh.material_override = skin_mat
	_root_rig.add_child(_head_mesh)

	# Expressive anime eyes on front face (+Z)
	var eye_mat := _mat(Color(0.14, 0.38, 0.78), 0.20)
	_box(Vector3(0.045, 0.032, 0.02), Vector3(-0.055, 1.67, 0.145), eye_mat, _root_rig)
	_box(Vector3(0.045, 0.032, 0.02), Vector3(0.055, 1.67, 0.145), eye_mat, _root_rig)

	# Layered anime hair crown + swept back spikes
	_hair_mesh = MeshInstance3D.new()
	var hsph := SphereMesh.new()
	hsph.radius = 0.172
	hsph.height = 0.31
	_hair_mesh.mesh = hsph
	_hair_mesh.position = Vector3(0.0, 1.72, -0.025)
	_hair_mesh.material_override = hair_mat
	_root_rig.add_child(_hair_mesh)
	_cyl(0.04, 0.14, 0.24, Vector3(0.0, 1.60, -0.15), hair_mat, _root_rig)

	# 5. Draped Tapered Anime Cloak (not a stiff rectangle!)
	_cloak_mesh = _cyl(0.22, 0.38, 0.96, Vector3(0.0, 0.96, -0.14), _mat(Color(0.14, 0.16, 0.22), 0.85), _root_rig)
	_cloak_mesh.scale = Vector3(1.1, 1.0, 0.32)
	_cloak_mesh.visible = false

	# 6. Detailed Sword (Pommel + Leather Grip + Gold Crossguard + Tapered Steel Blade)
	_weapon_pivot = Node3D.new()
	_weapon_pivot.position = Vector3(0.0, -0.56, 0.04)
	_weapon_pivot.rotation_degrees = Vector3(62.0, 0.0, 0.0)
	_right_arm.add_child(_weapon_pivot)
	_cyl(0.022, 0.022, 0.22, Vector3(0.0, -0.06, 0.0), boot_mat, _weapon_pivot) # Grip
	_box(Vector3(0.24, 0.035, 0.05), Vector3(0.0, 0.06, 0.0), trim_mat, _weapon_pivot) # Gold Crossguard
	_box(Vector3(0.055, 0.92, 0.022), Vector3(0.0, 0.54, 0.0), _mat(Color(0.84, 0.88, 0.94), 0.18, 0.90), _weapon_pivot)

	# Crisp Diegetic Nameplate
	_nameplate = Label3D.new()
	_nameplate.position = Vector3(0.0, 2.08, 0.0)
	_nameplate.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_nameplate.font_size = 34
	_nameplate.outline_size = 6
	add_child(_nameplate)

func apply_locked_appearance(app: Dictionary) -> void:
	var height_cm: float = float(app.get("height_cm", 174.0))
	var s: float = clampf(height_cm / 174.0, 0.88, 1.14)
	if _root_rig:
		_root_rig.scale = Vector3(s, s, s)
	if _hair_mesh and app.has("hair_color"):
		var mat: StandardMaterial3D = _hair_mesh.material_override
		mat.albedo_color = Color.html(str(app["hair_color"]))
	if _head_mesh and app.has("skin_tone"):
		var smat: StandardMaterial3D = _head_mesh.material_override
		smat.albedo_color = Color.html(str(app["skin_tone"]))

func apply_equipment_layers(equip: Dictionary) -> void:
	if _cloak_mesh:
		_cloak_mesh.visible = equip.has("CLOAK")
	if _torso_mesh and equip.has("CHEST_ARMOR"):
		_torso_mesh.material_override = _mat(Color(0.24, 0.30, 0.42), 0.42, 0.55)

func apply_npc_role_style(role: String, is_child: bool, is_knight: bool) -> void:
	if _root_rig == null:
		return
	if is_child:
		_root_rig.scale = Vector3(0.66, 0.66, 0.66)
		_torso_mesh.material_override = _mat(Color(0.28, 0.56, 0.42), 0.82)
		_weapon_pivot.visible = false
		return
	if is_knight:
		_torso_mesh.material_override = _mat(Color(0.68, 0.72, 0.78), 0.25, 0.85) # Burnished steel plate
		_cloak_mesh.visible = true
		_cloak_mesh.material_override = _mat(Color(0.62, 0.14, 0.16), 0.80) # Crimson Knight cape
		_weapon_pivot.visible = true
		return
	_weapon_pivot.visible = false
	match role:
		"RESTAURANT_STAFF", "BUTCHER", "MILLER_BAKER":
			_torso_mesh.material_override = _mat(Color(0.76, 0.70, 0.60), 0.85) # Artisan apron
		"MARKET_VENDOR", "VILLAGE_CHIEF":
			_torso_mesh.material_override = _mat(Color(0.46, 0.24, 0.52), 0.76) # Rich merchant tunic
		_:
			_torso_mesh.material_override = _mat(Color(0.42, 0.36, 0.24), 0.86) # Peasant/farmer earth tones

func convert_to_monster_silhouette(species_id: String) -> void:
	is_monster = true
	if _root_rig:
		_root_rig.queue_free()
	_root_rig = Node3D.new()
	add_child(_root_rig)
	var fur := Color(0.36, 0.26, 0.18)
	var scale_m := 1.0
	if species_id.contains("wolf"):
		fur = Color(0.38, 0.40, 0.44)
	elif species_id.contains("panther"):
		fur = Color(0.10, 0.10, 0.14)
		scale_m = 1.15
	elif species_id.contains("bear"):
		fur = Color(0.26, 0.18, 0.12)
		scale_m = 1.65
	elif species_id.contains("goblin"):
		fur = Color(0.28, 0.46, 0.22)
	var bmat := _mat(fur, 0.88)
	# Quadrupedal beast body + head + 4 legs
	_box(Vector3(0.65, 0.55, 1.25) * scale_m, Vector3(0.0, 0.62 * scale_m, 0.0), bmat, _root_rig)
	_box(Vector3(0.42, 0.38, 0.48) * scale_m, Vector3(0.0, 0.72 * scale_m, 0.75 * scale_m), bmat, _root_rig)
	for lx in [-0.24, 0.24]:
		for lz in [-0.42, 0.42]:
			_cyl(0.08 * scale_m, 0.06 * scale_m, 0.55 * scale_m, Vector3(lx * scale_m, 0.27 * scale_m, lz * scale_m), bmat, _root_rig)

func set_character_identity(id: String, display_name: String, flag: String) -> void:
	char_id = id
	char_name = display_name
	criminal_flag = flag
	if _nameplate == null:
		return
	_nameplate.text = display_name
	match flag:
		"RED_PLAYER":
			_nameplate.modulate = Color(0.95, 0.16, 0.18)
			_nameplate.text = "[PK] " + display_name
		"ORANGE_AGGRESSOR":
			_nameplate.modulate = Color(0.98, 0.64, 0.14)
		"NPC":
			_nameplate.modulate = Color(0.86, 0.94, 0.78)
		"MONSTER":
			_nameplate.modulate = Color(1.0, 0.54, 0.36)
		_:
			_nameplate.modulate = Color(0.96, 0.98, 1.0)

func set_seated(seated: bool) -> void:
	is_seated = seated
	if _root_rig:
		_root_rig.position.y = -0.30 if seated else 0.0
	if _left_leg and _right_leg:
		_left_leg.rotation_degrees.x = -82.0 if seated else 0.0
		_right_leg.rotation_degrees.x = -82.0 if seated else 0.0

func animate_motion(speed: float, dt: float) -> void:
	if _root_rig == null or is_seated or is_monster:
		return
	if speed > 0.2:
		_walk_phase += dt * speed * 2.2
		var swing: float = sin(_walk_phase) * 28.0
		if _left_leg and _right_leg:
			_left_leg.rotation_degrees.x = swing
			_right_leg.rotation_degrees.x = -swing
		if _left_arm and _right_arm:
			_left_arm.rotation_degrees.x = -swing * 0.7
			_right_arm.rotation_degrees.x = swing * 0.7
	else:
		if _left_leg and _right_leg:
			_left_leg.rotation_degrees.x = lerpf(_left_leg.rotation_degrees.x, 0.0, dt * 10.0)
			_right_leg.rotation_degrees.x = lerpf(_right_leg.rotation_degrees.x, 0.0, dt * 10.0)

func play_sword_slash() -> void:
	if _right_arm == null:
		return
	var tw := create_tween()
	tw.tween_property(_right_arm, "rotation_degrees", Vector3(-115.0, -35.0, 20.0), 0.09)
	tw.tween_property(_right_arm, "rotation_degrees", Vector3(0.0, 0.0, 0.0), 0.18)
