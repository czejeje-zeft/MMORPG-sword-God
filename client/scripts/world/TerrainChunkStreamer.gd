class_name TerrainChunkStreamer
extends Node3D

## Streams 14 x 14 (250m x 250m) seamless multi-texture PBR terrain chunks across 3.5km x 3.5km
## using real Poly Haven CC0 Cobblestone, Grass & Sand Diffuse+Normal maps,
## animated Fresnel shimmering water (water_animated.gdshader), and wind-swaying grass blades!

@export var active_radius_chunks: int = 1
@export var chunk_subdivisions: int = 24
@export var hlod_subdivisions: int = 6

var _loaded_chunks: Dictionary = {} # Vector2i -> MeshInstance3D
var _hlod_chunks: Dictionary = {}   # Vector2i -> MeshInstance3D
var _water_plane: MeshInstance3D
var _grass_multimesh: MultiMeshInstance3D
var _sun_light: DirectionalLight3D
var _world_env: WorldEnvironment
var _sky_mat: ProceduralSkyMaterial
var _terrain_mat: ShaderMaterial
var _last_center_chunk: Vector2i = Vector2i(9999, 9999)

func _ready() -> void:
	_setup_sky_and_lighting()
	_setup_pbr_splat_material()
	_setup_outer_hlod_ring()
	_setup_animated_river_water()
	_setup_animated_grass_meadows()
	update_around(Vector3.ZERO)

func _setup_sky_and_lighting() -> void:
	_world_env = WorldEnvironment.new()
	var env := Environment.new()
	var sky := Sky.new()
	_sky_mat = ProceduralSkyMaterial.new()
	_sky_mat.sky_top_color = Color(0.16, 0.40, 0.78)
	_sky_mat.sky_horizon_color = Color(0.68, 0.82, 0.94)
	_sky_mat.ground_bottom_color = Color(0.14, 0.22, 0.12)
	_sky_mat.ground_horizon_color = Color(0.42, 0.54, 0.42)
	sky.sky_material = _sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.58, 0.66, 0.78)
	env.ambient_light_energy = 0.42
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 0.92
	env.fog_enabled = true
	env.fog_light_color = Color(0.72, 0.82, 0.92)
	env.fog_density = 0.00048
	_world_env.environment = env
	add_child(_world_env)

	_sun_light = DirectionalLight3D.new()
	_sun_light.shadow_enabled = true
	_sun_light.light_energy = 1.05
	_sun_light.light_color = Color(1.0, 0.95, 0.84)
	_sun_light.rotation_degrees = Vector3(-44.0, 36.0, 0.0)
	add_child(_sun_light)

func _setup_pbr_splat_material() -> void:
	_terrain_mat = ShaderMaterial.new()
	_terrain_mat.shader = load("res://assets/shaders/terrain_pbr_splat.gdshader")
	_terrain_mat.set_shader_parameter("tex_cobble", load("res://assets/textures/cobblestone_diff.jpg"))
	_terrain_mat.set_shader_parameter("nor_cobble", load("res://assets/textures/cobblestone_nor.jpg"))
	_terrain_mat.set_shader_parameter("tex_grass", load("res://assets/textures/grass_diff.jpg"))
	_terrain_mat.set_shader_parameter("nor_grass", load("res://assets/textures/grass_nor.jpg"))
	_terrain_mat.set_shader_parameter("tex_sand", load("res://assets/textures/sand_diff.jpg"))
	_terrain_mat.set_shader_parameter("nor_sand", load("res://assets/textures/sand_nor.jpg"))
	_terrain_mat.set_shader_parameter("uv_scale", 0.18)

func _setup_animated_river_water() -> void:
	_water_plane = MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(WorldHeight.WORLD_SIZE_METERS, WorldHeight.WORLD_SIZE_METERS)
	plane.subdivide_width = 72
	plane.subdivide_depth = 72
	_water_plane.mesh = plane
	_water_plane.position = Vector3(0.0, WorldHeight.WATER_LEVEL_METERS, 0.0)
	var wmat := ShaderMaterial.new()
	wmat.shader = load("res://assets/shaders/water_animated.gdshader")
	_water_plane.material_override = wmat
	add_child(_water_plane)

func _setup_animated_grass_meadows() -> void:
	# Tapered crossed grass tuft mesh animated by wind_sway shader across village greens & riverbanks
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for ang_deg in [0.0, 60.0, 120.0]:
		var a: float = deg_to_rad(ang_deg)
		var dx: float = cos(a) * 0.22
		var dz: float = sin(a) * 0.22
		st.add_vertex(Vector3(-dx, 0.0, -dz))
		st.add_vertex(Vector3(dx, 0.0, dz))
		st.add_vertex(Vector3(0.0, 0.72, 0.0))
	st.generate_normals()
	var tuft_mesh := st.commit()

	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = tuft_mesh

	var xforms: Array[Transform3D] = []
	# Scenic meadow tufts around Desa Pemula outer lawns & Emerald River shoreline
	for i in range(1800):
		var t: float = float(i) * 2.39996323
		var x: float
		var z: float
		if i < 700:
			var r: float = 88.0 + fmod(float(i) * 19.7, 360.0)
			x = cos(t) * r
			z = sin(t) * r
			if absf(x) < 20.0 or absf(z) < 20.0:
				continue
		else:
			# Lush Emerald River & Misty Lake grassy shoreline
			x = -890.0 + fmod(float(i) * 31.3, 340.0) - 160.0
			z = -380.0 + fmod(float(i) * 47.1, 680.0)
		var y: float = WorldHeight.height_at(x, z)
		if y < WorldHeight.WATER_LEVEL_METERS + 0.35:
			continue
		var s: float = 0.75 + fmod(float(i) * 0.37, 0.75)
		xforms.append(Transform3D(Basis().rotated(Vector3.UP, t).scaled(Vector3(s, s, s)), Vector3(x, y, z)))

	mm.instance_count = xforms.size()
	for idx in range(xforms.size()):
		mm.set_instance_transform(idx, xforms[idx])

	_grass_multimesh = MultiMeshInstance3D.new()
	_grass_multimesh.multimesh = mm
	var gmat := ShaderMaterial.new()
	gmat.shader = load("res://assets/shaders/grass_wind.gdshader")
	_grass_multimesh.material_override = gmat
	add_child(_grass_multimesh)

func update_world_clock(hour_of_day: float, weather: String) -> void:
	if _sun_light == null or _world_env == null:
		return
	var sun_t: float = clampf((hour_of_day - 5.5) / 14.0, 0.0, 1.0)
	var pitch: float = lerpf(-24.0, -156.0, sun_t)
	_sun_light.rotation_degrees = Vector3(pitch, 36.0, 0.0)
	var is_night: bool = hour_of_day < 5.5 or hour_of_day >= 19.5
	_sun_light.light_energy = 0.26 if is_night else 1.05
	_sun_light.light_color = Color(0.58, 0.72, 0.96) if is_night else Color(1.0, 0.95, 0.84)

	var env: Environment = _world_env.environment
	match weather:
		"HEAVY_STORM":
			env.fog_density = 0.0022
			_sun_light.light_energy *= 0.58
		"LIGHT_RAIN":
			env.fog_density = 0.0012
			_sun_light.light_energy *= 0.80
		"MORNING_MIST":
			env.fog_density = 0.0024
		_:
			env.fog_density = 0.00048

func _setup_outer_hlod_ring() -> void:
	for cz in range(14):
		for cx in range(14):
			var key := Vector2i(cx, cz)
			var hlod_node := _build_chunk_mesh(key, hlod_subdivisions)
			_hlod_chunks[key] = hlod_node
			add_child(hlod_node)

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
				var chunk_node := _build_chunk_mesh(key, chunk_subdivisions)
				_loaded_chunks[key] = chunk_node
				add_child(chunk_node)

	for existing_key in _loaded_chunks.keys():
		if not wanted.has(existing_key):
			var node: Node = _loaded_chunks[existing_key]
			node.queue_free()
			_loaded_chunks.erase(existing_key)

	for hkey in _hlod_chunks.keys():
		var hnode: MeshInstance3D = _hlod_chunks[hkey]
		hnode.visible = not wanted.has(hkey)

func _build_chunk_mesh(key: Vector2i, subdiv: int = chunk_subdivisions) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	var start_x: float = -WorldHeight.WORLD_HALF_SIZE + float(key.x) * WorldHeight.CHUNK_SIZE_METERS
	var start_z: float = -WorldHeight.WORLD_HALF_SIZE + float(key.y) * WorldHeight.CHUNK_SIZE_METERS
	var step: float = WorldHeight.CHUNK_SIZE_METERS / float(subdiv)

	for gz in range(subdiv):
		for gx in range(subdiv):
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
		st.set_color(_biome_splat_weights(p.x, p.y, p.z))
		st.add_vertex(p)

func _biome_splat_weights(x: float, y: float, z: float) -> Color:
	# Encodes PBR texture splat weights: R=Cobblestone, G=Meadow Grass, B=Sand/Earth, A=Brightness
	if y < WorldHeight.WATER_LEVEL_METERS + 0.85:
		return Color(0.0, 0.15, 0.85, 0.90) # Sandy riverbank & lakebed
	# Outer main approach roads (West Gate -> Emerald West Bridge & South Caravan Road)
	if absf(z) < 11.0 and x <= -460.0 and x >= -1150.0:
		return Color(0.75, 0.05, 0.20, 0.95)
	if absf(x) < 11.0 and z <= -460.0 and z >= -1000.0:
		return Color(0.35, 0.15, 0.50, 0.95)
	var b: String = WorldHeight.biome_at(x, z)
	match b:
		"DESA_PEMULA":
			# Paved medieval cobblestone plaza, cardinal roads, & paths to Market/Restaurant/Dojo
			var on_main_road := absf(x) < 16.0 or absf(z) < 16.0 or Vector2(x, z).length() < 76.0
			var on_district_path := (x >= 80.0 and x <= 320.0 and absf(z + 150.0) < 12.0) or (x >= -240.0 and x <= -70.0 and absf(z + 120.0) < 12.0) or (x >= 110.0 and x <= 230.0 and absf(z - 175.0) < 12.0)
			if on_main_road or on_district_path:
				return Color(0.95, 0.05, 0.0, 0.96)
			return Color(0.08, 0.92, 0.0, 0.94)
		"OUTER_FARMLANDS":
			return Color(0.0, 0.42, 0.58, 0.96) # Golden farm earth + meadow blend
		"DEEP_ANCIENT_FOREST":
			return Color(0.0, 0.92, 0.08, 0.55) # Deep mossy twilight shade
		"FOOTHILL_RUINS_QUARRY":
			return Color(0.55, 0.15, 0.30, 0.82) # Rocky quarry stone
		_:
			return Color(0.0, 0.94, 0.06, 0.92) # Lush sunlit emerald meadow
