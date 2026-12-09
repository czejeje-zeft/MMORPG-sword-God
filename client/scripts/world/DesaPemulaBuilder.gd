class_name DesaPemulaBuilder
extends Node3D

## Builds a truly realistic animated anime-fantasy 1km x 1km Starter Village (Desa Pemula)
## using real CC0 3D Medieval Houses, Blacksmith Forge, Tavern Tables & Chairs, Quest Board,
## Stone Water Well, Wrought-Iron Lanterns, Pine & Oak Trees, AND photo-scanned Poly Haven PBR
## stone, oak timber, clay roof tiles, slate roofs, plaster & arena sand materials!

var restaurant_tables: Dictionary = {} # table_id -> Array[Vector3]
var motel_room_doors: Dictionary = {}  # room_num (1..40) -> Vector3

func _ready() -> void:
	_build_palisade_walls_and_gates()
	_build_central_plaza_and_memorial()
	_build_civic_and_training_buildings()
	_build_golden_hearth_restaurant_and_motel()
	_build_grand_market_and_craftsmen()
	_build_48_family_houses()
	_build_lantern_avenues()
	_build_scenic_wilderness_trees_and_dungeons()
	_build_bridges_pier_farmland_and_sanctuaries()

func _add_box_collider(size: Vector3, pos: Vector3, rot_deg: Vector3 = Vector3.ZERO) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.position = pos
	body.rotation_degrees = rot_deg
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	body.add_child(shape)
	add_child(body)
	return body

func _make_box(size: Vector3, pos: Vector3, mat: Material, parent: Node3D = self, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mi.mesh = box
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _make_cyl(top_r: float, bot_r: float, h: float, pos: Vector3, mat: Material, parent: Node3D = self) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = top_r
	cyl.bottom_radius = bot_r
	cyl.height = h
	cyl.radial_segments = 16
	mi.mesh = cyl
	mi.position = pos
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _add_landmark_sign(text: String, pos: Vector3, col: Color = Color(1.0, 0.94, 0.78)) -> void:
	var lbl := Label3D.new()
	lbl.text = text
	lbl.position = pos
	lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	lbl.font_size = 54
	lbl.pixel_size = 0.022
	lbl.outline_size = 10
	lbl.modulate = col
	add_child(lbl)

func _build_palisade_walls_and_gates() -> void:
	var stone_mat := ModelLibrary.get_pbr_material("castle_stone", 0.22, Color(0.88, 0.86, 0.82), 0.90)
	var timber_mat := ModelLibrary.get_pbr_material("wood_oak", 0.28, Color(0.72, 0.60, 0.48), 0.85)
	var slate_mat := ModelLibrary.get_pbr_material("roof_slate", 0.25, Color(0.75, 0.82, 0.92), 0.76)
	var half: float = WorldHeight.VILLAGE_HALF_EXTENT
	var y: float = WorldHeight.height_at(0.0, half)
	var seg_len: float = half - 14.0

	for side in [-1.0, 1.0]:
		_make_box(Vector3(seg_len, 6.8, 3.6), Vector3(-half + seg_len * 0.5, y + 3.4, side * half), stone_mat)
		_add_box_collider(Vector3(seg_len, 7.2, 4.0), Vector3(-half + seg_len * 0.5, y + 3.4, side * half))
		_make_box(Vector3(seg_len, 6.8, 3.6), Vector3(half - seg_len * 0.5, y + 3.4, side * half), stone_mat)
		_add_box_collider(Vector3(seg_len, 7.2, 4.0), Vector3(half - seg_len * 0.5, y + 3.4, side * half))
		_make_box(Vector3(3.6, 6.8, seg_len), Vector3(side * half, y + 3.4, -half + seg_len * 0.5), stone_mat)
		_add_box_collider(Vector3(4.0, 7.2, seg_len), Vector3(side * half, y + 3.4, -half + seg_len * 0.5))
		_make_box(Vector3(3.6, 6.8, seg_len), Vector3(side * half, y + 3.4, half - seg_len * 0.5), stone_mat)
		_add_box_collider(Vector3(4.0, 7.2, seg_len), Vector3(side * half, y + 3.4, half - seg_len * 0.5))
		_make_box(Vector3(28.0, 4.4, 5.8), Vector3(0.0, y + 7.8, side * half), timber_mat)
		_make_box(Vector3(5.8, 4.4, 28.0), Vector3(side * half, y + 7.8, 0.0), timber_mat)
		for sx in [-1.0, 1.0]:
			var tx: float = sx * half
			var tz: float = side * half
			_make_box(Vector3(10.5, 14.5, 10.5), Vector3(tx, y + 7.25, tz), stone_mat)
			_add_box_collider(Vector3(10.5, 14.5, 10.5), Vector3(tx, y + 7.25, tz))
			_make_cyl(0.25, 8.2, 6.2, Vector3(tx, y + 17.5, tz), slate_mat)

func _spawn_lamppost(pos: Vector3, yaw_deg: float = 0.0) -> void:
	var iron := StandardMaterial3D.new()
	iron.albedo_color = Color(0.14, 0.14, 0.16)
	iron.metallic = 0.75
	iron.roughness = 0.42
	_make_cyl(0.06, 0.11, 2.75, Vector3(pos.x, pos.y + 1.38, pos.z), iron)
	_make_box(Vector3(0.42, 0.12, 0.42), Vector3(pos.x, pos.y + 2.75, pos.z), iron)
	ModelLibrary.spawn_normalized("iron_lantern", 0.68, self, Vector3(pos.x, pos.y + 2.80, pos.z), yaw_deg)

func _build_central_plaza_and_memorial() -> void:
	var y: float = WorldHeight.height_at(0.0, 0.0)
	var stone := ModelLibrary.get_pbr_material("castle_stone", 0.35, Color(0.92, 0.90, 0.86), 0.78)
	var water_mat := ShaderMaterial.new()
	water_mat.shader = load("res://assets/shaders/water_animated.gdshader")
	var gold := StandardMaterial3D.new()
	gold.albedo_color = Color(0.92, 0.74, 0.28)
	gold.metallic = 0.85
	gold.roughness = 0.25

	# Carved Stone Central Fountain with Animated Shimmering Water Basin
	_make_cyl(7.6, 8.2, 1.15, Vector3(0.0, y + 0.58, 0.0), stone)
	_make_cyl(6.6, 6.6, 1.05, Vector3(0.0, y + 0.65, 0.0), water_mat)
	_make_cyl(1.4, 1.9, 3.8, Vector3(0.0, y + 2.2, 0.0), stone)
	_make_cyl(3.2, 2.3, 0.6, Vector3(0.0, y + 4.1, 0.0), stone)
	_make_cyl(2.7, 2.7, 0.4, Vector3(0.0, y + 4.25, 0.0), water_mat)
	_make_cyl(0.25, 0.75, 1.9, Vector3(0.0, y + 5.2, 0.0), gold)

	# Scenic Village Stone Water Well & Lush Plaza Oak Trees framing the square
	ModelLibrary.spawn_normalized("stone_well", 3.6, self, Vector3(24.0, WorldHeight.height_at(24.0, -8.0), -8.0), -25.0)
	ModelLibrary.spawn_normalized("tree_oak", 11.5, self, Vector3(-42.0, WorldHeight.height_at(-42.0, 14.0), 14.0), 35.0)
	ModelLibrary.spawn_normalized("tree_oak", 10.5, self, Vector3(44.0, WorldHeight.height_at(44.0, 12.0), 12.0), -40.0)
	ModelLibrary.spawn_normalized("tree_pine", 13.0, self, Vector3(-52.0, WorldHeight.height_at(-52.0, -28.0), -28.0), 15.0)

	# Hall of the Fallen Permadeath Memorial Monument
	var obsidian := StandardMaterial3D.new()
	obsidian.albedo_color = Color(0.16, 0.19, 0.25)
	obsidian.roughness = 0.32
	obsidian.metallic = 0.28
	var my: float = WorldHeight.height_at(-24.0, 22.0)
	_make_box(Vector3(7.6, 1.1, 3.8), Vector3(-24.0, my + 0.55, 22.0), stone)
	_make_box(Vector3(4.2, 8.6, 1.4), Vector3(-24.0, my + 5.4, 22.0), obsidian)
	_make_box(Vector3(4.6, 0.45, 1.7), Vector3(-24.0, my + 9.9, 22.0), gold)
	_add_box_collider(Vector3(7.6, 9.5, 3.8), Vector3(-24.0, my + 4.7, 22.0))
	_add_box_collider(Vector3(14.5, 5.0, 14.5), Vector3(0.0, y + 2.5, 0.0))
	_add_landmark_sign("HALL OF THE FALLEN", Vector3(-24.0, my + 11.2, 22.0), Color(0.98, 0.86, 0.54))

	# Real 3D CC0 Wooden Quest & Red Player Bounty Board
	var by: float = WorldHeight.height_at(20.0, 18.0)
	ModelLibrary.spawn_normalized("quest_board", 3.8, self, Vector3(20.0, by, 18.0), -160.0)
	_add_box_collider(Vector3(3.4, 3.8, 1.4), Vector3(20.0, by + 1.9, 18.0), Vector3(0.0, -160.0, 0.0))
	_add_landmark_sign("BOUNTY & QUEST BOARD", Vector3(20.0, by + 4.8, 18.0), Color(1.0, 0.58, 0.44))

	# Authentic Medieval Wrought-Iron Lampposts around Fountain
	for ang_deg in [45.0, 135.0, 225.0, 315.0]:
		var a: float = deg_to_rad(ang_deg)
		var lx: float = cos(a) * 14.5
		var lz: float = sin(a) * 14.5
		_spawn_lamppost(Vector3(lx, WorldHeight.height_at(lx, lz), lz), ang_deg)

func _build_civic_and_training_buildings() -> void:
	# Village Chief's Manor & Mint — Grand Twin-Wing Half-Timbered Manor Compound (inside ChiefManorRect z=[110, 210])
	var cy: float = WorldHeight.height_at(0.0, 122.0)
	ModelLibrary.spawn_normalized("house_half_timber", 18.0, self, Vector3(0.0, cy, 122.0), 180.0)
	ModelLibrary.spawn_normalized("house_medieval", 14.5, self, Vector3(-24.0, cy, 126.0), 170.0)
	ModelLibrary.spawn_normalized("house_medieval", 14.5, self, Vector3(24.0, cy, 126.0), -170.0)
	_add_box_collider(Vector3(16.0, 12.0, 12.0), Vector3(0.0, cy + 6.0, 122.0))
	_add_box_collider(Vector3(12.0, 10.0, 11.0), Vector3(-24.0, cy + 5.0, 126.0))
	_add_box_collider(Vector3(12.0, 10.0, 11.0), Vector3(24.0, cy + 5.0, 126.0))
	_add_landmark_sign("CHIEF'S MANOR & VILLAGE MINT", Vector3(0.0, cy + 20.5, 122.0))

	# Knight Garrison & Open-Air Dojo Sparring Ring
	var dojo_y: float = WorldHeight.height_at(190.0, 175.0)
	var sand_mat := ModelLibrary.get_pbr_material("sand", 0.16, Color(0.92, 0.85, 0.72), 0.94)
	var oak_mat := ModelLibrary.get_pbr_material("wood_oak", 0.30, Color(0.75, 0.62, 0.48), 0.86)
	var straw_mat := ModelLibrary.get_pbr_material("sand", 0.55, Color(0.84, 0.72, 0.38), 0.94)

	_make_box(Vector3(46.0, 0.32, 46.0), Vector3(190.0, dojo_y + 0.16, 175.0), sand_mat)
	_make_box(Vector3(46.0, 1.15, 0.45), Vector3(190.0, dojo_y + 0.65, 198.0), oak_mat)
	_make_box(Vector3(46.0, 1.15, 0.45), Vector3(190.0, dojo_y + 0.65, 152.0), oak_mat)
	for i in range(6):
		var dx: float = 172.0 + float(i) * 7.2
		_make_cyl(0.28, 0.32, 1.75, Vector3(dx, dojo_y + 1.12, 192.0), straw_mat)
		_make_box(Vector3(1.2, 0.20, 0.20), Vector3(dx, dojo_y + 1.48, 192.0), oak_mat)
	ModelLibrary.spawn_normalized("house_half_timber", 16.5, self, Vector3(224.0, dojo_y, 206.0), -145.0)
	ModelLibrary.spawn_normalized("forge_blacksmith", 11.5, self, Vector3(158.0, dojo_y, 208.0), 145.0)
	_add_box_collider(Vector3(13.0, 11.0, 11.0), Vector3(224.0, dojo_y + 5.5, 206.0), Vector3(0.0, -145.0, 0.0))
	_add_box_collider(Vector3(10.0, 9.0, 9.0), Vector3(158.0, dojo_y + 4.5, 208.0), Vector3(0.0, 145.0, 0.0))
	ModelLibrary.spawn_normalized("tree_pine", 14.0, self, Vector3(156.0, dojo_y, 158.0), 20.0)
	_add_landmark_sign("KNIGHT TRAINING CENTER & DOJO", Vector3(190.0, dojo_y + 15.5, 205.0))

	# Village School & Academy (Children attend 08:00-14:00)
	var sy: float = WorldHeight.height_at(-220.0, 185.0)
	ModelLibrary.spawn_normalized("house_half_timber", 16.0, self, Vector3(-220.0, sy, 185.0), 150.0)
	ModelLibrary.spawn_normalized("house_medieval", 13.0, self, Vector3(-244.0, sy, 190.0), 160.0)
	_add_box_collider(Vector3(13.0, 11.0, 11.0), Vector3(-220.0, sy + 5.5, 185.0), Vector3(0.0, 150.0, 0.0))
	_add_box_collider(Vector3(11.0, 9.0, 10.0), Vector3(-244.0, sy + 4.5, 190.0), Vector3(0.0, 160.0, 0.0))
	ModelLibrary.spawn_normalized("tree_oak", 12.0, self, Vector3(-196.0, sy, 175.0), 10.0)
	_add_landmark_sign("VILLAGE SCHOOL & ACADEMY", Vector3(-220.0, sy + 18.0, 185.0))

func _build_golden_hearth_restaurant_and_motel() -> void:
	# THE GOLDEN HEARTH RESTAURANT — Real 3D Half-Timbered Tavern + Oak Terrace Deck + Real 3D Tavern Tables & Chairs!
	var rx: float = -175.0
	var rz: float = -96.0
	var ry: float = WorldHeight.height_at(rx, rz)
	var oak_mat := ModelLibrary.get_pbr_material("wood_oak", 0.25, Color(0.80, 0.68, 0.54), 0.84)

	ModelLibrary.spawn_normalized("house_half_timber", 15.5, self, Vector3(-175.0, ry, -104.0), 0.0)
	ModelLibrary.spawn_normalized("house_medieval", 12.5, self, Vector3(-198.0, ry, -102.0), 15.0)
	_add_box_collider(Vector3(13.0, 10.0, 10.0), Vector3(-175.0, ry + 5.0, -104.0))
	_add_box_collider(Vector3(10.5, 9.0, 9.5), Vector3(-198.0, ry + 4.5, -102.0), Vector3(0.0, 15.0, 0.0))
	ModelLibrary.spawn_normalized("tree_oak", 11.5, self, Vector3(-152.0, ry, -98.0), 45.0)
	ModelLibrary.spawn_normalized("stone_well", 3.4, self, Vector3(-156.0, ry, -78.0), 20.0)
	_add_box_collider(Vector3(2.8, 3.0, 2.8), Vector3(-156.0, ry + 1.5, -78.0))
	_add_landmark_sign("THE GOLDEN HEARTH RESTAURANT", Vector3(-175.0, ry + 17.5, -104.0), Color(1.0, 0.88, 0.56))

	# Warm Oak Timber Outdoor Dining Terrace with low railings & Medieval Lampposts
	_make_box(Vector3(44.0, 0.22, 26.0), Vector3(-175.0, ry + 0.11, -76.0), oak_mat)
	_make_box(Vector3(44.0, 0.95, 0.28), Vector3(-175.0, ry + 0.60, -63.0), oak_mat)
	for lx in [-195.0, -175.0, -155.0]:
		_spawn_lamppost(Vector3(lx, ry + 0.22, -64.0), 0.0)

	# 12 Detailed 3D Tavern Dining Tables + Facing Wooden Chairs + Tabletop Lanterns
	for idx in range(12):
		var col: int = idx % 4
		var row: int = idx / 4
		var tx: float = -190.0 + float(col) * 10.0
		var tz: float = -84.0 + float(row) * 8.0
		var tid := "REST_TABLE_%02d" % (idx + 1)
		ModelLibrary.spawn_normalized("tavern_table", 0.92, self, Vector3(tx, ry + 0.22, tz), 0.0)
		ModelLibrary.spawn_normalized("iron_lantern", 0.34, self, Vector3(tx, ry + 1.14, tz), 0.0)
		ModelLibrary.spawn_normalized("tavern_chair", 1.05, self, Vector3(tx - 1.42, ry + 0.22, tz), 90.0)
		ModelLibrary.spawn_normalized("tavern_chair", 1.05, self, Vector3(tx + 1.42, ry + 0.22, tz), -90.0)
		restaurant_tables[tid] = [
			Vector3(tx - 1.42, ry + 0.22, tz),
			Vector3(tx + 1.42, ry + 0.22, tz),
			Vector3(tx, ry + 0.22, tz - 1.25),
			Vector3(tx, ry + 0.22, tz + 1.25),
		]

	# Traveler's Rest Motel (40 Physical Rooms — Grand Multi-Wing Timber Inn)
	var my: float = WorldHeight.height_at(-260.0, -215.0)
	ModelLibrary.spawn_normalized("house_half_timber", 18.0, self, Vector3(-260.0, my, -215.0), 25.0)
	ModelLibrary.spawn_normalized("house_medieval", 15.0, self, Vector3(-284.0, my, -220.0), 15.0)
	_add_box_collider(Vector3(15.0, 12.0, 12.0), Vector3(-260.0, my + 6.0, -215.0), Vector3(0.0, 25.0, 0.0))
	_add_box_collider(Vector3(12.5, 10.0, 10.5), Vector3(-284.0, my + 5.0, -220.0), Vector3(0.0, 15.0, 0.0))
	_add_landmark_sign("TRAVELER'S REST MOTEL (40 ROOMS)", Vector3(-260.0, my + 20.0, -215.0))
	for room in range(1, 41):
		var floor_idx: int = (room - 1) / 14
		var col_idx: int = (room - 1) % 14
		motel_room_doors[room] = Vector3(-280.0 + float(col_idx) * 3.5, my + float(floor_idx) * 3.8, -215.0)

func _build_grand_market_and_craftsmen() -> void:
	# Grand Market (Pasar) — Colorful Striped Timber Stalls stocked with wooden crates
	var oak_mat := ModelLibrary.get_pbr_material("wood_oak", 0.35, Color(0.75, 0.60, 0.44), 0.85)
	var stall_cols: Array[Color] = [Color(0.72, 0.20, 0.18), Color(0.18, 0.44, 0.66), Color(0.78, 0.56, 0.16), Color(0.20, 0.50, 0.30)]
	for s in range(16):
		var sx: float = 115.0 + float(s % 4) * 24.0
		var sz: float = -180.0 + float(s / 4) * 26.0
		var sy: float = WorldHeight.height_at(sx, sz)
		_make_box(Vector3(5.6, 1.05, 2.6), Vector3(sx, sy + 0.52, sz), oak_mat)
		_add_box_collider(Vector3(5.8, 2.4, 2.8), Vector3(sx, sy + 1.2, sz))
		for px in [-2.5, 2.5]:
			for pz in [-1.1, 1.1]:
				_make_box(Vector3(0.20, 3.2, 0.20), Vector3(sx + px, sy + 1.6, sz + pz), oak_mat)
		var canopy := StandardMaterial3D.new()
		canopy.albedo_color = stall_cols[s % stall_cols.size()]
		canopy.roughness = 0.82
		_make_box(Vector3(6.2, 0.28, 3.6), Vector3(sx, sy + 3.25, sz), canopy, self, Vector3(12.0, 0.0, 0.0))

	# Craftsmen Quarter — Clear of E/W avenues (Z != 0) matching heightmap.go
	var y_forge: float = WorldHeight.height_at(345.0, 65.0)
	ModelLibrary.spawn_normalized("forge_blacksmith", 12.0, self, Vector3(345.0, y_forge, 65.0), -90.0)
	_add_box_collider(Vector3(10.5, 9.0, 10.5), Vector3(345.0, y_forge + 4.5, 65.0))
	_add_landmark_sign("BLACKSMITH FORGE", Vector3(345.0, y_forge + 13.5, 65.0), Color(1.0, 0.72, 0.42))

	var y_butcher: float = WorldHeight.height_at(345.0, -68.0)
	ModelLibrary.spawn_normalized("house_medieval", 11.5, self, Vector3(345.0, y_butcher, -68.0), -90.0)
	_add_box_collider(Vector3(10.0, 9.0, 9.5), Vector3(345.0, y_butcher + 4.5, -68.0))
	_add_landmark_sign("BUTCHER & SMOKEHOUSE", Vector3(345.0, y_butcher + 13.0, -68.0), Color(0.98, 0.62, 0.56))

	var y_alch: float = WorldHeight.height_at(-340.0, 68.0)
	ModelLibrary.spawn_normalized("house_half_timber", 12.5, self, Vector3(-340.0, y_alch, 68.0), 90.0)
	_add_box_collider(Vector3(10.5, 9.5, 10.0), Vector3(-340.0, y_alch + 4.7, 68.0))
	_add_landmark_sign("ALCHEMIST APOTHECARY", Vector3(-340.0, y_alch + 13.5, 68.0), Color(0.56, 0.96, 0.72))

	var y_mill: float = WorldHeight.height_at(380.0, -205.0)
	ModelLibrary.spawn_normalized("house_medieval", 13.0, self, Vector3(380.0, y_mill, -205.0), 0.0)
	_add_box_collider(Vector3(11.0, 10.0, 10.5), Vector3(380.0, y_mill + 5.0, -205.0))
	_add_landmark_sign("WINDMILL & BAKERY", Vector3(380.0, y_mill + 14.0, -205.0))

	var y_carp: float = WorldHeight.height_at(268.0, 70.0)
	ModelLibrary.spawn_normalized("house_half_timber", 11.2, self, Vector3(268.0, y_carp, 70.0), 180.0)
	_add_box_collider(Vector3(9.5, 8.5, 9.0), Vector3(268.0, y_carp + 4.2, 70.0))
	_add_landmark_sign("CARPENTER & FLETCHER", Vector3(268.0, y_carp + 12.5, 70.0), Color(0.92, 0.80, 0.56))

	var y_tanner: float = WorldHeight.height_at(425.0, -90.0)
	ModelLibrary.spawn_normalized("house_half_timber", 11.8, self, Vector3(425.0, y_tanner, -90.0), -90.0)
	_add_box_collider(Vector3(10.0, 9.0, 9.5), Vector3(425.0, y_tanner + 4.5, -90.0))
	_add_landmark_sign("TANNERY & TAILOR GUILD", Vector3(425.0, y_tanner + 13.0, -90.0), Color(0.84, 0.78, 0.98))

func _build_48_family_houses() -> void:
	# Authentic Half-Timbered & Medieval Cottages across South, West & North Residential Quarters
	for hh in range(1, 49):
		var idx: int = hh - 1
		var row: int = idx / 12
		var col: int = idx % 12
		var hx: float = -420.0 + float(col) * 76.0
		var hz: float = -435.0 + float(row) * 52.0
		if row >= 3:
			hz = 365.0 + float(col % 2) * 48.0
		var hy: float = WorldHeight.height_at(hx, hz)
		var key := "house_half_timber" if hh % 2 == 0 else "house_medieval"
		var yaw: float = 0.0 if hz < 0 else 180.0
		var house_h: float = 9.2 + float(hh % 3) * 1.4
		ModelLibrary.spawn_normalized(key, house_h, self, Vector3(hx, hy, hz), yaw)
		_add_box_collider(Vector3(7.6, house_h * 0.7, 7.0), Vector3(hx, hy + house_h * 0.35, hz))

func _build_lantern_avenues() -> void:
	for dist in range(-300, 301, 75):
		if abs(dist) < 40:
			continue
		for side in [-15.0, 15.0]:
			_spawn_lamppost(Vector3(side, WorldHeight.height_at(side, float(dist)), float(dist)), 0.0)
			_spawn_lamppost(Vector3(float(dist), WorldHeight.height_at(float(dist), side), side), 90.0)

func _build_scenic_wilderness_trees_and_dungeons() -> void:
	# Real 3D High-Detail CC0 Pine & Oak Trees framing the Emerald River, Misty Lake & Frontier Woods!
	for i in range(64):
		var ang: float = float(i) * 2.39996323
		var x: float = -830.0 + cos(ang) * (45.0 + float(i % 7) * 28.0)
		var z: float = -120.0 + sin(ang) * (85.0 + float(i % 9) * 32.0)
		if absf(z) < 16.0 or absf(z + 460.0) < 16.0 or Vector2(x, z).distance_to(Vector2(-820.0, -120.0)) < 32.0:
			continue
		var y: float = WorldHeight.height_at(x, z)
		if y < WorldHeight.WATER_LEVEL_METERS + 0.45:
			continue
		var key := "tree_pine" if i % 2 == 0 else "tree_oak"
		ModelLibrary.spawn_normalized(key, 12.0 + float(i % 5) * 2.2, self, Vector3(x, y, z), rad_to_deg(ang))

	# Outer Ring 2 & Ring 3 GPU-instanced Forest Canopy using Poly Haven Bark + deep pine foliage
	var trunk_mm := MultiMesh.new()
	trunk_mm.transform_format = MultiMesh.TRANSFORM_3D
	var trunk_cyl := CylinderMesh.new()
	trunk_cyl.top_radius = 0.35
	trunk_cyl.bottom_radius = 0.62
	trunk_cyl.height = 7.0
	trunk_mm.mesh = trunk_cyl

	var crown_mm := MultiMesh.new()
	crown_mm.transform_format = MultiMesh.TRANSFORM_3D
	crown_mm.use_colors = true
	var crown_cone := CylinderMesh.new()
	crown_cone.top_radius = 0.25
	crown_cone.bottom_radius = 4.8
	crown_cone.height = 14.5
	crown_mm.mesh = crown_cone

	var t_xforms: Array[Transform3D] = []
	var c_xforms: Array[Transform3D] = []
	var c_cols: Array[Color] = []

	var clear_spots: Array[Vector2] = [
		Vector2(-1340.0, 1290.0), Vector2(1380.0, -1220.0), Vector2(1260.0, 1410.0),
		Vector2(-1280.0, -1160.0), Vector2(-920.0, 1380.0), Vector2(980.0, 1290.0), Vector2(-1450.0, 420.0),
	]

	for i in range(700):
		var ang: float = float(i) * 2.39996323
		var rad: float = 780.0 + fmod(float(i) * 37.3, 920.0)
		var x: float = cos(ang) * rad
		var z: float = sin(ang) * rad
		if WorldHeight.is_in_water(x, z):
			continue
		if (absf(z) < 18.0 and x > -1150.0 and x < -500.0) or (absf(x) < 18.0 and z > -1100.0 and z < -500.0):
			continue
		if absf(z + 460.0) < 18.0 and x >= -1090.0 and x <= -890.0:
			continue
		var p2 := Vector2(x, z)
		if p2.distance_to(Vector2(-820.0, -120.0)) < 34.0:
			continue
		var too_close := false
		for cs in clear_spots:
			if p2.distance_to(cs) < 24.0:
				too_close = true
				break
		if too_close:
			continue
		var y: float = WorldHeight.height_at(x, z)
		var s: float = 1.55 if rad > 1120.0 else 1.0
		t_xforms.append(Transform3D(Basis().scaled(Vector3(s, s, s)), Vector3(x, y + 3.4 * s, z)))
		c_xforms.append(Transform3D(Basis().scaled(Vector3(s, s, s)), Vector3(x, y + 11.8 * s, z)))
		c_cols.append(Color(0.11, 0.25, 0.13) if rad > 1120.0 else Color(0.18, 0.38, 0.18))

	trunk_mm.instance_count = t_xforms.size()
	crown_mm.instance_count = c_xforms.size()
	for idx in range(t_xforms.size()):
		trunk_mm.set_instance_transform(idx, t_xforms[idx])
		crown_mm.set_instance_transform(idx, c_xforms[idx])
		crown_mm.set_instance_color(idx, c_cols[idx])

	var tmmi := MultiMeshInstance3D.new()
	tmmi.multimesh = trunk_mm
	tmmi.material_override = ModelLibrary.get_pbr_material("bark", 0.50, Color(0.85, 0.78, 0.72), 0.92)
	add_child(tmmi)

	var cmmi := MultiMeshInstance3D.new()
	cmmi.multimesh = crown_mm
	var cmat := StandardMaterial3D.new()
	cmat.vertex_color_use_as_albedo = true
	cmat.roughness = 0.88
	cmmi.material_override = cmat
	add_child(cmmi)

	# 3 Open-World Hidden Dungeon Portals (Carved Castle Stone Archways + Runes)
	var stone_dark := ModelLibrary.get_pbr_material("castle_stone", 0.25, Color(0.55, 0.56, 0.58), 0.92)
	var void_mat := StandardMaterial3D.new()
	void_mat.albedo_color = Color(0.02, 0.02, 0.05)
	void_mat.emission_enabled = true
	void_mat.emission = Color(0.16, 0.08, 0.28)
	var dungeons := [
		{"pos": Vector2(-1340.0, 1290.0), "name": "DUNGEON: MOSSY ROOT-CATACOMB"},
		{"pos": Vector2(1380.0, -1220.0), "name": "DUNGEON: GOBLIN WAR-WARREN"},
		{"pos": Vector2(1260.0, 1410.0), "name": "DUNGEON: SUNKEN SILVER VAULT"},
	]
	for d in dungeons:
		var pos2: Vector2 = d["pos"]
		var y: float = WorldHeight.height_at(pos2.x, pos2.y)
		_make_box(Vector3(3.2, 9.0, 8.0), Vector3(pos2.x - 4.4, y + 4.5, pos2.y), stone_dark)
		_make_box(Vector3(3.2, 9.0, 8.0), Vector3(pos2.x + 4.4, y + 4.5, pos2.y), stone_dark)
		_make_box(Vector3(12.0, 2.4, 8.0), Vector3(pos2.x, y + 8.2, pos2.y), stone_dark)
		_add_box_collider(Vector3(3.2, 9.0, 8.0), Vector3(pos2.x - 4.4, y + 4.5, pos2.y))
		_add_box_collider(Vector3(3.2, 9.0, 8.0), Vector3(pos2.x + 4.4, y + 4.5, pos2.y))
		_make_box(Vector3(5.4, 6.4, 0.8), Vector3(pos2.x, y + 3.2, pos2.y), void_mat)
		_add_landmark_sign(str(d["name"]), Vector3(pos2.x, y + 11.2, pos2.y), Color(0.76, 0.64, 1.0))

func _build_bridges_pier_farmland_and_sanctuaries() -> void:
	var stone := ModelLibrary.get_pbr_material("castle_stone", 0.30, Color(0.84, 0.82, 0.78), 0.84)
	var oak := ModelLibrary.get_pbr_material("wood_oak", 0.30, Color(0.70, 0.56, 0.42), 0.86)
	var hay_mat := StandardMaterial3D.new()
	hay_mat.albedo_color = Color(0.84, 0.72, 0.34)
	hay_mat.roughness = 0.94

	# Two Arched Emerald River Stone-Timber Bridges (exact parity with heightmap.go!)
	_build_river_bridge(WorldHeight.BRIDGE_WEST_MIN_X, WorldHeight.BRIDGE_WEST_MAX_X, 0.0, stone, oak, "EMERALD WEST BRIDGE")
	_build_river_bridge(WorldHeight.BRIDGE_SOUTH_MIN_X, WorldHeight.BRIDGE_SOUTH_MAX_X, -460.0, stone, oak, "CARAVAN RIVER BRIDGE")

	# Misty Lake Fishing Pier jutting smoothly from east shore (-796) out into deep water (-844)
	var pier_y: float = WorldHeight.pier_deck_height()
	_make_box(Vector3(48.0, 0.42, 8.0), Vector3(-820.0, pier_y - 0.21, -120.0), oak)
	for px in [-840.0, -830.0, -820.0, -810.0, -800.0]:
		for pz in [-123.2, -116.8]:
			_make_cyl(0.26, 0.30, 5.4, Vector3(px, pier_y - 2.6, pz), oak)
	_spawn_lamppost(Vector3(-798.0, pier_y, -116.8), 0.0)
	_spawn_lamppost(Vector3(-842.0, pier_y, -123.2), 180.0)
	_add_landmark_sign("MISTY LAKE FISHING PIER", Vector3(-820.0, pier_y + 3.8, -120.0), Color(0.58, 0.88, 1.0))

	# Outer Farmlands (Ring 1, radius ~555-700m): Barns, Hay Bales, Fences (clear of gates & bridges)
	var farm_plots := [
		Vector2(575.0, -240.0), Vector2(615.0, 260.0),
		Vector2(-565.0, 290.0), Vector2(220.0, -610.0),
		Vector2(-240.0, 610.0), Vector2(440.0, -560.0),
	]
	for idx in range(farm_plots.size()):
		var fp: Vector2 = farm_plots[idx]
		var fy: float = WorldHeight.height_at(fp.x, fp.y)
		if idx % 2 == 0:
			ModelLibrary.spawn_normalized("house_medieval", 10.5, self, Vector3(fp.x, fy, fp.y), float(idx * 45))
			_add_box_collider(Vector3(8.5, 8.0, 8.0), Vector3(fp.x, fy + 4.0, fp.y))
		_make_box(Vector3(2.8, 1.5, 1.8), Vector3(fp.x + 8.0, fy + 0.75, fp.y + 4.0), hay_mat)
		_make_box(Vector3(2.8, 1.5, 1.8), Vector3(fp.x + 11.2, fy + 0.75, fp.y + 5.0), hay_mat)
		_make_box(Vector3(16.0, 1.0, 0.22), Vector3(fp.x, fy + 0.5, fp.y + 12.0), oak)
		_make_box(Vector3(0.22, 1.0, 16.0), Vector3(fp.x - 10.0, fy + 0.5, fp.y + 4.0), oak)

	# 4 Hidden Herbal Sanctuaries inside Ring 3 Deep Forest
	var orb_mat := StandardMaterial3D.new()
	orb_mat.albedo_color = Color(0.28, 0.96, 0.54)
	orb_mat.emission_enabled = true
	orb_mat.emission = Color(0.20, 0.88, 0.45)
	orb_mat.emission_energy_multiplier = 2.2
	var sanctuaries := [
		Vector2(-1280.0, -1160.0), Vector2(-920.0, 1380.0),
		Vector2(980.0, 1290.0), Vector2(-1450.0, 420.0),
	]
	for sc in sanctuaries:
		var sy: float = WorldHeight.height_at(sc.x, sc.y)
		_make_cyl(6.2, 6.8, 0.45, Vector3(sc.x, sy + 0.22, sc.y), stone)
		_make_cyl(0.45, 0.85, 3.2, Vector3(sc.x, sy + 1.8, sc.y), orb_mat)
		_add_landmark_sign("HERBAL SANCTUARY", Vector3(sc.x, sy + 5.0, sc.y), Color(0.48, 0.98, 0.62))

func _build_river_bridge(min_x: float, max_x: float, center_z: float, stone: Material, oak: Material, label: String) -> void:
	var segs: int = 16
	var dx: float = (max_x - min_x) / float(segs)
	for i in range(segs):
		var x0: float = min_x + float(i) * dx
		var x1: float = x0 + dx
		var xm: float = (x0 + x1) * 0.5
		var y0: float = WorldHeight.bridge_deck_height_at(x0, center_z)
		var y1: float = WorldHeight.bridge_deck_height_at(x1, center_z)
		var ym: float = (y0 + y1) * 0.5
		var slope_deg: float = rad_to_deg(atan2(y1 - y0, dx))
		_make_box(Vector3(dx + 0.35, 0.55, 11.4), Vector3(xm, ym - 0.25, center_z), oak, self, Vector3(0.0, 0.0, slope_deg))
		_make_box(Vector3(dx + 0.3, 1.05, 0.45), Vector3(xm, ym + 0.52, center_z - 5.5), stone, self, Vector3(0.0, 0.0, slope_deg))
		_make_box(Vector3(dx + 0.3, 1.05, 0.45), Vector3(xm, ym + 0.52, center_z + 5.5), stone, self, Vector3(0.0, 0.0, slope_deg))
		_add_box_collider(Vector3(dx + 0.3, 1.05, 0.45), Vector3(xm, ym + 0.52, center_z - 5.5), Vector3(0.0, 0.0, slope_deg))
		_add_box_collider(Vector3(dx + 0.3, 1.05, 0.45), Vector3(xm, ym + 0.52, center_z + 5.5), Vector3(0.0, 0.0, slope_deg))
		if i % 4 == 2:
			_make_cyl(0.95, 1.15, 6.4, Vector3(xm, ym - 3.3, center_z - 3.6), stone)
			_make_cyl(0.95, 1.15, 6.4, Vector3(xm, ym - 3.3, center_z + 3.6), stone)
	var mid_x: float = (min_x + max_x) * 0.5
	var mid_y: float = WorldHeight.bridge_deck_height_at(mid_x, center_z)
	_spawn_lamppost(Vector3(min_x + 4.0, WorldHeight.bridge_deck_height_at(min_x + 4.0, center_z), center_z - 5.2), 0.0)
	_spawn_lamppost(Vector3(max_x - 4.0, WorldHeight.bridge_deck_height_at(max_x - 4.0, center_z), center_z + 5.2), 180.0)
	_add_landmark_sign(label, Vector3(mid_x, mid_y + 4.2, center_z), Color(0.94, 0.90, 0.72))
