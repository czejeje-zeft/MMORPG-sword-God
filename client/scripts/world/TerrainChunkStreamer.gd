class_name TerrainChunkStreamer
extends Node3D

## Streams 14 x 14 (250m x 250m) seamless PBR terrain chunks across the 3.5km x 3.5km world.
## Maintains a 3x3 active detail grid (750m x 750m) around the player camera with
## procedural organic terrain grain and calibrated sunlit anime-fantasy lighting.

@export var active_radius_chunks: int = 1
@export var chunk_subdivisions: int = 20

var _loaded_chunks: Dictionary = {} # Vector2i -> MeshInstance3D
var _water_plane: MeshInstance3D
var _sun_light: DirectionalLight3D
var _world_env: WorldEnvironment
var _sky_mat: ProceduralSkyMaterial
var _terrain_mat: StandardMaterial3D
var _last_center_chunk: Vector2i = Vector2i(9999, 9999)

func _ready() -> void:
	_setup_sky_and_lighting()
	_setup_terrain_material()
	_setup_emerald_river_water()
	update_around(Vector3.ZERO)

func _setup_sky_and_lighting() -> void:
	_world_env = WorldEnvironment.new()
	var env := Environment.new()
	var sky := Sky.new()
	_sky_mat = ProceduralSkyMaterial.new()
	_sky_mat.sky_top_color = Color(0.18, 0.42, 0.78)
	_sky_mat.sky_horizon_color = Color(0.62, 0.78, 0.92)
	_sky_mat.ground_bottom_color = Color(0.14, 0.22, 0.12)
	_sky_mat.ground_horizon_color = Color(0.38, 0.48, 0.36)
	sky.sky_material = _sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	# Balanced ambient color prevents Compatibility/Forward+ blown-out white ground!
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.52, 0.60, 0.72)
	env.ambient_light_energy = 0.32
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.80
	env.fog_enabled = true
	env.fog_light_color = Color(0.68, 0.78, 0.88)
	env.fog_density = 0.00055
	_world_env.environment = env
	add_child(_world_env)

	_sun_light = DirectionalLight3D.new()
	_sun_light.shadow_enabled = true
	_sun_light.light_energy = 0.90
	_sun_light.light_color = Color(1.0, 0.94, 0.84)
	_sun_light.rotation_degrees = Vector3(-48.0, 34.0, 0.0)
	add_child(_sun_light)

func _setup_terrain_material() -> void:
	# Procedural organic tileable surface grain so cobblestone, grass & soil have real PBR texture!
	var noise := FastNoiseLite.new()
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	noise.frequency = 0.045
	noise.fractal_octaves = 4
	var tex := NoiseTexture2D.new()
	tex.width = 256
	tex.height = 256
	tex.seamless = true
	tex.noise = noise
	var grad := Gradient.new()
	grad.set_color(0, Color(0.76, 0.76, 0.76))
	grad.set_color(1, Color(1.0, 1.0, 1.0))
	tex.color_ramp = grad

	_terrain_mat = StandardMaterial3D.new()
	_terrain_mat.vertex_color_use_as_albedo = true
	_terrain_mat.albedo_texture = tex
	_terrain_mat.uv1_triplanar = true
	_terrain_mat.uv1_scale = Vector3(0.14, 0.14, 0.14)
	_terrain_mat.roughness = 0.94
	_terrain_mat.specular_mode = BaseMaterial3D.SPECULAR_DISABLED

func _setup_emerald_river_water() -> void:
	_water_plane = MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(WorldHeight.WORLD_SIZE_METERS, WorldHeight.WORLD_SIZE_METERS)
	_water_plane.mesh = plane
	_water_plane.position = Vector3(0.0, WorldHeight.WATER_LEVEL_METERS, 0.0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.07, 0.34, 0.44, 0.88)
	mat.roughness = 0.12
	mat.metallic = 0.20
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_water_plane.material_override = mat
	add_child(_water_plane)

func update_world_clock(hour_of_day: float, weather: String) -> void:
	if _sun_light == null or _world_env == null:
		return
	var sun_t: float = clampf((hour_of_day - 5.5) / 14.0, 0.0, 1.0)
	var pitch: float = lerpf(-22.0, -158.0, sun_t)
	_sun_light.rotation_degrees = Vector3(pitch, 34.0, 0.0)
	var is_night: bool = hour_of_day < 5.5 or hour_of_day >= 19.5
	_sun_light.light_energy = 0.22 if is_night else 0.92
	_sun_light.light_color = Color(0.58, 0.70, 0.95) if is_night else Color(1.0, 0.94, 0.84)

	var env: Environment = _world_env.environment
	match weather:
		"HEAVY_STORM":
			env.fog_density = 0.0024
			_sun_light.light_energy *= 0.55
		"LIGHT_RAIN":
			env.fog_density = 0.0014
			_sun_light.light_energy *= 0.78
		"MORNING_MIST":
			env.fog_density = 0.0028
		_:
			env.fog_density = 0.00055

func update_around(world_pos: Vector3) -> void:
	var cx: int = int(floor((world_pos.x + WorldHeight.WORLD_HALF_SIZE) / WorldHeight.CHUNK_SIZE_METERS))
	var cz: int = int(floor((world_pos.z + WorldHeight.WORLD_HALF_SIZE) / WorldHeight.CHUNK_SIZE_METERS))
	var center := Vector2i(cx, cz)
	if center == _last_center_chunk:
		return
	_last_center_chunk = center

	var wanted: Dictionary = {}
	for dz in range(-active_radius_chunks, active_radius_chunks + 1):
		for dx in range(-active_radius_chunks, active_radius_chunks + 1):
			var key := Vector2i(cx + dx, cz + dz)
			if key.x < 0 or key.x >= 14 or key.y < 0 or key.y >= 14:
				continue
			wanted[key] = true
			if not _loaded_chunks.has(key):
				var chunk_node := _build_chunk_mesh(key)
				_loaded_chunks[key] = chunk_node
				add_child(chunk_node)

	for existing_key in _loaded_chunks.keys():
		if not wanted.has(existing_key):
			var node: Node = _loaded_chunks[existing_key]
			node.queue_free()
			_loaded_chunks.erase(existing_key)

func _build_chunk_mesh(key: Vector2i) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	var start_x: float = -WorldHeight.WORLD_HALF_SIZE + float(key.x) * WorldHeight.CHUNK_SIZE_METERS
	var start_z: float = -WorldHeight.WORLD_HALF_SIZE + float(key.y) * WorldHeight.CHUNK_SIZE_METERS
	var step: float = WorldHeight.CHUNK_SIZE_METERS / float(chunk_subdivisions)

	for gz in range(chunk_subdivisions):
		for gx in range(chunk_subdivisions):
			var x0: float = start_x + float(gx) * step
			var z0: float = start_z + float(gz) * step
			var x1: float = x0 + step
			var z1: float = z0 + step

			var p00 := Vector3(x0, WorldHeight.height_at(x0, z0), z0)
			var p10 := Vector3(x1, WorldHeight.height_at(x1, z0), z0)
			var p01 := Vector3(x0, WorldHeight.height_at(x0, z1), z1)
			var p11 := Vector3(x1, WorldHeight.height_at(x1, z1), z1)

			_emit_tri(st, p00, p10, p11)
			_emit_tri(st, p00, p11, p01)

	st.generate_normals()
	var mesh := st.commit()
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _terrain_mat
	return mi

func _emit_tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3) -> void:
	for p in [a, b, c]:
		st.set_color(_biome_vertex_color(p.x, p.y, p.z))
		st.add_vertex(p)

func _biome_vertex_color(x: float, y: float, z: float) -> Color:
	if y < WorldHeight.WATER_LEVEL_METERS + 0.55:
		return Color(0.48, 0.42, 0.30) # Rich wet riverbank earth/pebble
	var b: String = WorldHeight.biome_at(x, z)
	match b:
		"DESA_PEMULA":
			# Warm medieval cobblestone plaza & cardinal avenues
			if absf(x) < 16.0 or absf(z) < 16.0 or Vector2(x, z).length() < 82.0:
				return Color(0.38, 0.36, 0.32)
			return Color(0.20, 0.34, 0.15)
		"OUTER_FARMLANDS":
			return Color(0.46, 0.42, 0.18) # Golden wheat fields & soil
		"DEEP_ANCIENT_FOREST":
			return Color(0.11, 0.21, 0.11) # Mossy twilight forest floor
		"FOOTHILL_RUINS_QUARRY":
			return Color(0.34, 0.33, 0.31) # Weathered quarry granite
		_:
			return Color(0.18, 0.35, 0.15) # Grounded anime-fantasy meadow grass
