class_name ModelLibrary
extends RefCounted

## Caches all CC0 GLB 3D models & Poly Haven CC0 PBR texture materials,
## and normalizes every GLB automatically by its merged AABB so scale and ground-snap are exact.

static var _scenes: Dictionary = {}
static var _pbr_mats: Dictionary = {}
static var _aabb_cache: Dictionary = {}

const MODEL_PATHS: Dictionary = {
	"hero_knight": "res://assets/models/hero_anime_knight.glb",
	"hero_girl": "res://assets/models/hero_anime_girl.glb",
	"npc_innkeeper": "res://assets/models/npc_innkeeper.glb",
	"npc_blacksmith": "res://assets/models/npc_blacksmith.glb",
	"npc_child": "res://assets/models/npc_child_boy.glb",
	"house_half_timber": "res://assets/models/house_half_timber.glb",
	"house_medieval": "res://assets/models/house_medieval.glb",
	"forge_blacksmith": "res://assets/models/forge_blacksmith.glb",
	"tavern_table": "res://assets/models/tavern_table.glb",
	"tavern_chair": "res://assets/models/tavern_chair.glb",
	"quest_board": "res://assets/models/quest_board.glb",
	"stone_well": "res://assets/models/stone_well.glb",
	"iron_lantern": "res://assets/models/iron_lantern.glb",
	"sword_longsword": "res://assets/models/sword_longsword.glb",
	"tree_pine": "res://assets/models/tree_pine.glb",
	"tree_oak": "res://assets/models/tree_oak.glb",
	"mob_wolf": "res://assets/models/mob_wolf.glb",
	"mob_goblin": "res://assets/models/mob_goblin.glb",
}

static func get_pbr_material(alias: String, uv_scale: float = 0.25, tint: Color = Color.WHITE, roughness: float = 0.84) -> StandardMaterial3D:
	var key := "%s_%.2f_%s_%.2f" % [alias, uv_scale, tint.to_html(), roughness]
	if _pbr_mats.has(key):
		return _pbr_mats[key]
	var mat := StandardMaterial3D.new()
	mat.albedo_color = tint
	mat.roughness = roughness
	mat.uv1_triplanar = true
	mat.uv1_scale = Vector3(uv_scale, uv_scale, uv_scale)

	var diff_path := "res://assets/textures/%s_diff.jpg" % alias
	var nor_path := "res://assets/textures/%s_nor.jpg" % alias
	if ResourceLoader.exists(diff_path):
		mat.albedo_texture = load(diff_path)
	if ResourceLoader.exists(nor_path):
		mat.normal_enabled = true
		mat.normal_texture = load(nor_path)
		mat.normal_scale = 1.15
	_pbr_mats[key] = mat
	return mat

static func _compute_aabb(node: Node, parent_xf: Transform3D) -> AABB:
	var combined := AABB()
	var has_box := false
	var cur_xf := parent_xf
	if node is Node3D:
		cur_xf = parent_xf * (node as Node3D).transform
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		if mi.mesh != null:
			var local_aabb: AABB = mi.mesh.get_aabb()
			var world_aabb: AABB = cur_xf * local_aabb
			combined = world_aabb
			has_box = true
	for child in node.get_children():
		var child_box := _compute_aabb(child, cur_xf)
		if child_box.size.length_squared() > 0.00001:
			if has_box:
				combined = combined.merge(child_box)
			else:
				combined = child_box
				has_box = true
	return combined

static func spawn_normalized(model_key: String, target_height_m: float, parent: Node3D, pos: Vector3, yaw_deg: float = 0.0) -> Node3D:
	if not MODEL_PATHS.has(model_key):
		return null
	var path: String = MODEL_PATHS[model_key]
	if not ResourceLoader.exists(path):
		return null

	var packed: PackedScene
	if _scenes.has(model_key):
		packed = _scenes[model_key]
	else:
		packed = load(path)
		if packed == null:
			return null
		_scenes[model_key] = packed

	var inst := packed.instantiate() as Node3D
	if inst == null:
		return null

	var aabb: AABB
	if _aabb_cache.has(model_key):
		aabb = _aabb_cache[model_key]
	else:
		aabb = _compute_aabb(inst, Transform3D.IDENTITY)
		_aabb_cache[model_key] = aabb

	var wrapper := Node3D.new()
	wrapper.position = pos
	wrapper.rotation_degrees = Vector3(0.0, yaw_deg, 0.0)

	var h: float = maxf(aabb.size.y, 0.05)
	var s: float = target_height_m / h
	var center_xz := Vector2(aabb.position.x + aabb.size.x * 0.5, aabb.position.z + aabb.size.z * 0.5)
	inst.scale = Vector3(s, s, s)
	# Snap bottom flush to y = 0 and horizontally centered at (0, 0)
	inst.position = Vector3(-center_xz.x * s, -aabb.position.y * s, -center_xz.y * s)

	wrapper.add_child(inst)
	if parent != null:
		parent.add_child(wrapper)
	return wrapper
