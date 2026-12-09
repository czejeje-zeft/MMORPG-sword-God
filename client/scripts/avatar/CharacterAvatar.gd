class_name CharacterAvatar
extends Node3D

## Modular Realistic Anime-Fantasy PBR Avatar Rig.
## Appearance (face, eyes, hair, height, build, birthmark) is locked at One-Time Character Creation.
## Visual individuality evolves through 9 visible physical Outfit/Armor/Weapon layers.

var char_id: String = ""
var char_name: String = ""
var criminal_flag: String = "LAWFUL"
var is_seated: bool = false

var _root_rig: Node3D
var _head_mesh: MeshInstance3D
var _hair_mesh: MeshInstance3D
var _torso_mesh: MeshInstance3D
var _cloak_mesh: MeshInstance3D
var _weapon_mesh: MeshInstance3D
var _nameplate: Label3D
var _walk_phase: float = 0.0

func _ready() -> void:
	_build_modular_rig()

func _build_modular_rig() -> void:
	_root_rig = Node3D.new()
	add_child(_root_rig)

	# 1. Under-tunic / Chest Armor Torso
	_torso_mesh = _part_capsule(0.24, 0.72, Vector3(0.0, 1.12, 0.0), Color(0.26, 0.34, 0.46))
	# 2. Trousers & Boots legs
	_part_capsule(0.11, 0.78, Vector3(-0.13, 0.42, 0.0), Color(0.20, 0.20, 0.24))
	_part_capsule(0.11, 0.78, Vector3(0.13, 0.42, 0.0), Color(0.20, 0.20, 0.24))
	# 3. Head & Anime-Stylized Hair
	_head_mesh = _part_sphere(0.17, Vector3(0.0, 1.66, 0.0), Color(0.95, 0.82, 0.74))
	_hair_mesh = _part_sphere(0.185, Vector3(0.0, 1.71, -0.02), Color(0.12, 0.13, 0.18))
	# 4. Cloak / Mantle Layer (toggled when equipped)
	_cloak_mesh = MeshInstance3D.new()
	var cbox := BoxMesh.new()
	cbox.size = Vector3(0.56, 0.92, 0.08)
	_cloak_mesh.mesh = cbox
	_cloak_mesh.position = Vector3(0.0, 1.05, -0.22)
	_cloak_mesh.visible = false
	_root_rig.add_child(_cloak_mesh)
	# 5. Primary Weapon (Hip/Right Hand Sword)
	_weapon_mesh = MeshInstance3D.new()
	var blade := BoxMesh.new()
	blade.size = Vector3(0.05, 1.05, 0.09)
	_weapon_mesh.mesh = blade
	_weapon_mesh.position = Vector3(0.32, 1.05, 0.36)
	_weapon_mesh.rotation_degrees = Vector3(58.0, 0.0, 0.0)
	var bmat := StandardMaterial3D.new()
	bmat.albedo_color = Color(0.84, 0.88, 0.94)
	bmat.metallic = 0.88
	bmat.roughness = 0.20
	_weapon_mesh.material_override = bmat
	_root_rig.add_child(_weapon_mesh)

	# Diegetic Nameplate (Clean white for Lawful, Amber for Orange Aggressor, Crimson for Red Player PK!)
	_nameplate = Label3D.new()
	_nameplate.position = Vector3(0.0, 2.08, 0.0)
	_nameplate.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_nameplate.font_size = 36
	_nameplate.outline_size = 6
	add_child(_nameplate)

func _part_capsule(r: float, h: float, pos: Vector3, col: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cap := CapsuleMesh.new()
	cap.radius = r
	cap.height = h
	mi.mesh = cap
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mi.material_override = mat
	_root_rig.add_child(mi)
	return mi

func _part_sphere(r: float, pos: Vector3, col: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var sph := SphereMesh.new()
	sph.radius = r
	sph.height = r * 2.0
	mi.mesh = sph
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mi.material_override = mat
	_root_rig.add_child(mi)
	return mi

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
		if equip.has("CLOAK"):
			var cmat := StandardMaterial3D.new()
			cmat.albedo_color = Color(0.28, 0.25, 0.22) # Wolf-hide cloak default
			_cloak_mesh.material_override = cmat
	if _torso_mesh and equip.has("CHEST_ARMOR"):
		var tmat: StandardMaterial3D = _torso_mesh.material_override
		tmat.albedo_color = Color(0.42, 0.45, 0.50)
		tmat.metallic = 0.55

func set_identity(id: String, display_name: String, flag: String) -> void:
	char_id = id
	char_name = display_name
	criminal_flag = flag
	if _nameplate == null:
		return
	_nameplate.text = display_name
	match flag:
		"RED_PLAYER":
			_nameplate.modulate = Color(0.95, 0.14, 0.16) # Crimson PK nameplate
			_nameplate.text = "[PK] " + display_name
		"ORANGE_AGGRESSOR":
			_nameplate.modulate = Color(0.98, 0.62, 0.14)
		_:
			_nameplate.modulate = Color(0.94, 0.96, 1.0)

func set_seated(seated: bool) -> void:
	is_seated = seated
	if _root_rig:
		_root_rig.position.y = -0.35 if seated else 0.0

func animate_motion(speed: float, dt: float) -> void:
	if _root_rig == null or is_seated:
		return
	if speed > 0.2:
		_walk_phase += dt * speed * 1.8
		_root_rig.position.y = absf(sin(_walk_phase)) * 0.08
	else:
		_root_rig.position.y = lerpf(_root_rig.position.y, 0.0, dt * 8.0)

func play_sword_slash() -> void:
	if _weapon_mesh == null:
		return
	var tw := create_tween()
	tw.tween_property(_weapon_mesh, "rotation_degrees", Vector3(115.0, -55.0, 20.0), 0.10)
	tw.tween_property(_weapon_mesh, "rotation_degrees", Vector3(58.0, 0.0, 0.0), 0.18)
