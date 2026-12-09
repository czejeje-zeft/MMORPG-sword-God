class_name DesaPemulaBuilder
extends Node3D

## Procedurally constructs the 1km x 1km Starter Village (Desa Pemula),
## Outer Farmlands windmills, Ring 2/3 GPU-instanced Forest canopy, and 3 Hidden Dungeon entrances.
## Exact coordinate parity with server/internal/world/heightmap.go.

var restaurant_tables: Dictionary = {} # table_id -> Array[Vector3] (4 chair positions)
var motel_room_doors: Dictionary = {}  # room_num (1..40) -> Vector3

func _ready() -> void:
	_build_palisade_walls_and_gates()
	_build_central_plaza_and_memorial()
	_build_civic_and_training_buildings()
	_build_hospitality_and_market()
	_build_craftsmen_quarter()
	_build_48_family_houses()
	_build_outer_farmlands_and_forest_multimesh()
	_build_hidden_dungeon_entrances()

func _make_box(size: Vector3, pos: Vector3, color: Color, parent: Node3D = self, roughness: float = 0.85) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mi.mesh = box
	mi.position = pos
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _build_building(label: String, min_x: float, max_x: float, min_z: float, max_z: float, height: float, wall_color: Color, roof_color: Color) -> Node3D:
	var root := Node3D.new()
	root.name = label
	var cx: float = (min_x + max_x) * 0.5
	var cz: float = (min_z + max_z) * 0.5
	var w: float = max_x - min_x
	var d: float = max_z - min_z
	var y: float = WorldHeight.height_at(cx, cz)

	_make_box(Vector3(w, height, d), Vector3(cx, y + height * 0.5, cz), wall_color, root)
	# Gabled/stepped anime-fantasy timber roof overhang
	_make_box(Vector3(w + 2.4, 1.4, d + 2.4), Vector3(cx, y + height + 0.7, cz), roof_color, root, 0.78)
	_make_box(Vector3(w * 0.72, 1.8, d * 0.72), Vector3(cx, y + height + 2.2, cz), roof_color.darkened(0.08), root, 0.78)
	add_child(root)
	return root

func _build_palisade_walls_and_gates() -> void:
	var wall_col := Color(0.45, 0.42, 0.38)
	var gate_col := Color(0.32, 0.22, 0.14)
	var half: float = WorldHeight.VILLAGE_HALF_EXTENT
	var y: float = WorldHeight.height_at(0.0, half)

	# 4 walls split by 28m fortified gate openings at N/S/E/W
	var seg_len: float = half - 14.0
	for side in [-1.0, 1.0]:
		_make_box(Vector3(seg_len, 6.0, 3.0), Vector3(-half + seg_len * 0.5, y + 3.0, side * half), wall_col)
		_make_box(Vector3(seg_len, 6.0, 3.0), Vector3(half - seg_len * 0.5, y + 3.0, side * half), wall_col)
		_make_box(Vector3(3.0, 6.0, seg_len), Vector3(side * half, y + 3.0, -half + seg_len * 0.5), wall_col)
		_make_box(Vector3(3.0, 6.0, seg_len), Vector3(side * half, y + 3.0, half - seg_len * 0.5), wall_col)
		# Gate archways & flanking watchtowers
		_make_box(Vector3(28.0, 3.5, 5.0), Vector3(0.0, y + 7.2, side * half), gate_col)
		_make_box(Vector3(5.0, 3.5, 28.0), Vector3(side * half, y + 7.2, 0.0), gate_col)
		_make_box(Vector3(9.0, 13.0, 9.0), Vector3(side * half, y + 6.5, side * half), wall_col.darkened(0.1))
		_make_box(Vector3(9.0, 13.0, 9.0), Vector3(-side * half, y + 6.5, side * half), wall_col.darkened(0.1))

func _build_central_plaza_and_memorial() -> void:
	var y: float = WorldHeight.height_at(0.0, 0.0)
	# Stone Fountain centerpiece
	_make_box(Vector3(10.0, 1.2, 10.0), Vector3(0.0, y + 0.6, 0.0), Color(0.62, 0.61, 0.58))
	_make_box(Vector3(2.4, 4.2, 2.4), Vector3(0.0, y + 2.6, 0.0), Color(0.70, 0.72, 0.75))
	# Hall of the Fallen Permadeath Memorial Monument
	_make_box(Vector3(6.5, 9.0, 2.0), Vector3(-28.0, y + 4.5, 24.0), Color(0.24, 0.26, 0.30), self, 0.45)
	# Official Red Player Bounty & Tax Notice Board
	_make_box(Vector3(4.2, 3.2, 0.6), Vector3(26.0, y + 1.8, 22.0), Color(0.36, 0.24, 0.14))

func _build_civic_and_training_buildings() -> void:
	# Village Chief's Manor & Mint
	_build_building("ChiefManorAndMint", -70, 70, 110, 210, 11.0, Color(0.84, 0.80, 0.72), Color(0.20, 0.32, 0.48))
	# Knight Garrison Barracks & Open-Air Dojo Sparring Ring
	_build_building("KnightGarrison", 240, 360, 210, 340, 9.5, Color(0.58, 0.57, 0.55), Color(0.38, 0.16, 0.16))
	var dojo_y: float = WorldHeight.height_at(190.0, 180.0)
	_make_box(Vector3(56.0, 0.4, 56.0), Vector3(190.0, dojo_y + 0.2, 180.0), Color(0.76, 0.67, 0.48)) # Sand sparring pit
	# Village Schoolhouse & Academy (Children attend 08:00-14:00)
	_build_building("VillageSchoolAndAcademy", -360, -140, 130, 310, 9.0, Color(0.88, 0.84, 0.74), Color(0.24, 0.44, 0.32))

func _build_hospitality_and_market() -> void:
	# The Golden Hearth Restaurant & Tavern + 18 physical social dining tables
	var rest := _build_building("GoldenHearthRestaurant", -240, -110, -170, -75, 8.0, Color(0.76, 0.62, 0.44), Color(0.54, 0.22, 0.14))
	var ry: float = WorldHeight.height_at(-175.0, -122.0)
	for idx in range(18):
		var col: int = idx % 6
		var row: int = idx / 6
		var tx: float = -222.0 + float(col) * 18.0
		var tz: float = -152.0 + float(row) * 22.0
		var tid := "REST_TABLE_%02d" % (idx + 1)
		_make_box(Vector3(2.4, 0.9, 1.6), Vector3(tx, ry + 0.45, tz), Color(0.38, 0.24, 0.14), rest)
		restaurant_tables[tid] = [
			Vector3(tx - 1.5, ry, tz),
			Vector3(tx + 1.5, ry, tz),
			Vector3(tx, ry, tz - 1.2),
			Vector3(tx, ry, tz + 1.2),
		]

	# Traveler's Rest Motel (3-story 40 numbered physical rooms)
	_build_building("TravelersRestMotel", -340, -190, -280, -185, 13.5, Color(0.80, 0.74, 0.64), Color(0.32, 0.24, 0.42))
	var my: float = WorldHeight.height_at(-265.0, -232.0)
	for room in range(1, 41):
		var floor_idx: int = (room - 1) / 14
		var col_idx: int = (room - 1) % 14
		motel_room_doors[room] = Vector3(-330.0 + float(col_idx) * 9.5, my + float(floor_idx) * 4.0, -232.0)

	# Grand Market (Pasar) — 24 colorful cloth-canopy stalls
	var m_root := Node3D.new()
	m_root.name = "GrandMarketPasar"
	var stall_colors: Array[Color] = [Color(0.76, 0.24, 0.20), Color(0.20, 0.48, 0.68), Color(0.78, 0.56, 0.18), Color(0.24, 0.56, 0.34)]
	for s in range(24):
		var sx: float = 128.0 + float(s % 6) * 32.0
		var sz: float = -225.0 + float(s / 6) * 38.0
		var sy: float = WorldHeight.height_at(sx, sz)
		_make_box(Vector3(6.0, 1.1, 3.2), Vector3(sx, sy + 0.55, sz), Color(0.42, 0.28, 0.16), m_root)
		_make_box(Vector3(6.6, 0.35, 3.8), Vector3(sx, sy + 3.2, sz), stall_colors[s % stall_colors.size()], m_root)
	add_child(m_root)

func _build_craftsmen_quarter() -> void:
	_build_building("ButcherAbattoir", 310, 390, -60, 20, 6.5, Color(0.72, 0.66, 0.62), Color(0.46, 0.18, 0.16))
	_build_building("BlacksmithForge", 310, 400, 35, 115, 7.5, Color(0.44, 0.42, 0.42), Color(0.22, 0.20, 0.22))
	_build_building("AlchemistClinic", -390, -290, -60, 40, 7.0, Color(0.80, 0.84, 0.78), Color(0.22, 0.46, 0.44))
	_build_building("WindmillAndBakery", 220, 300, -340, -260, 12.0, Color(0.84, 0.78, 0.66), Color(0.56, 0.36, 0.20))
	_build_building("TanneryAndTailor", 390, 465, -130, -50, 6.5, Color(0.68, 0.58, 0.44), Color(0.42, 0.30, 0.18))

func _build_48_family_houses() -> void:
	var res_root := Node3D.new()
	res_root.name = "Residential48FamilyHomes"
	for hh in range(1, 49):
		var idx: int = hh - 1
		var row: int = idx / 12
		var col: int = idx % 12
		var hx: float = -430.0 + float(col) * 78.0
		var hz: float = -445.0 + float(row) * 48.0
		if row >= 3:
			hz = 365.0 + float(col % 2) * 45.0
		var hy: float = WorldHeight.height_at(hx, hz)
		_make_box(Vector3(14.0, 5.2, 11.0), Vector3(hx, hy + 2.6, hz), Color(0.82, 0.78, 0.70), res_root)
		_make_box(Vector3(15.6, 1.8, 12.6), Vector3(hx, hy + 6.1, hz), Color(0.52, 0.26, 0.18) if hh % 2 == 0 else Color(0.32, 0.36, 0.42), res_root)
	add_child(res_root)

func _build_outer_farmlands_and_forest_multimesh() -> void:
	# GPU-instanced trees for Ring 2 Frontier Woods & Ring 3 Deep Ancient Forest (zero draw-call lag!).
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	var cyl := CylinderMesh.new()
	cyl.top_radius = 0.6
	cyl.bottom_radius = 4.2
	cyl.height = 18.0
	mm.mesh = cyl

	var positions: Array[Transform3D] = []
	var colors: Array[Color] = []
	for i in range(900):
		var ang: float = float(i) * 2.39996323
		var rad: float = 780.0 + fmod(float(i) * 37.3, 920.0)
		var x: float = cos(ang) * rad
		var z: float = sin(ang) * rad
		if WorldHeight.is_in_water(x, z):
			continue
		var y: float = WorldHeight.height_at(x, z)
		var scale_h: float = 1.6 if rad > 1120.0 else 1.0 # Colossal ancient trees in Ring 3 Deep Forest
		var xf := Transform3D(Basis().scaled(Vector3(scale_h, scale_h, scale_h)), Vector3(x, y + 8.5 * scale_h, z))
		positions.append(xf)
		colors.append(Color(0.10, 0.24, 0.12) if rad > 1120.0 else Color(0.18, 0.38, 0.18))

	mm.instance_count = positions.size()
	for idx in range(positions.size()):
		mm.set_instance_transform(idx, positions[idx])
		mm.set_instance_color(idx, colors[idx])

	var mmi := MultiMeshInstance3D.new()
	mmi.multimesh = mm
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.92
	mmi.material_override = mat
	add_child(mmi)

func _build_hidden_dungeon_entrances() -> void:
	var dungeons: Array[Dictionary] = [
		{"name": "MossyRootCatacomb", "pos": Vector2(-1340.0, 1290.0), "color": Color(0.18, 0.28, 0.18)},
		{"name": "GoblinWarWarren", "pos": Vector2(1380.0, -1220.0), "color": Color(0.36, 0.30, 0.24)},
		{"name": "SunkenSilverVault", "pos": Vector2(1260.0, 1410.0), "color": Color(0.32, 0.36, 0.44)},
	]
	for d in dungeons:
		var p: Vector2 = d["pos"]
		var y: float = WorldHeight.height_at(p.x, p.y)
		var root := Node3D.new()
		root.name = d["name"]
		_make_box(Vector3(12.0, 9.0, 8.0), Vector3(p.x, y + 4.5, p.y), d["color"], root)
		_make_box(Vector3(5.0, 6.2, 9.0), Vector3(p.x, y + 3.1, p.y), Color(0.03, 0.03, 0.05), root) # Dark cavern portal
		add_child(root)
