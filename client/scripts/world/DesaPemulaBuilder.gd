class_name DesaPemulaBuilder
extends Node3D

## Constructs a rich medieval anime-fantasy 1km x 1km Starter Village (Desa Pemula):
## stone-and-timber palisades, watchtowers, Central Fountain, Hall of the Fallen Memorial,
## half-timbered buildings with pitched roofs & warm glowing windows, 24 Market Stalls,
## Golden Hearth Restaurant (18 dining tables), 40-Room Motel, Knight Dojo, School/Academy,
## 48 Family Homes, Outer Farmlands windmills, multi-tiered Forest trees & 3 Hidden Dungeons.

var restaurant_tables: Dictionary = {} # table_id -> Array[Vector3]
var motel_room_doors: Dictionary = {}  # room_num (1..40) -> Vector3

var _mat_cache: Dictionary = {}

func _ready() -> void:
	_build_palisade_walls_and_gates()
	_build_central_plaza_and_memorial()
	_build_civic_and_training_buildings()
	_build_hospitality_and_market()
	_build_craftsmen_quarter()
	_build_48_family_houses()
	_build_lantern_avenues()
	_build_outer_farmlands_and_forest_multimesh()
	_build_hidden_dungeon_entrances()

func _mat(col: Color, roughness: float = 0.82, metallic: float = 0.0, emission: Color = Color.BLACK, emission_energy: float = 0.0) -> StandardMaterial3D:
	var key := "%s_%.2f_%.2f_%s_%.1f" % [col.to_html(), roughness, metallic, emission.to_html(), emission_energy]
	if _mat_cache.has(key):
		return _mat_cache[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = roughness
	m.metallic = metallic
	if emission_energy > 0.0:
		m.emission_enabled = true
		m.emission = emission
		m.emission_energy_multiplier = emission_energy
	_mat_cache[key] = m
	return m

func _make_box(size: Vector3, pos: Vector3, mat: StandardMaterial3D, parent: Node3D = self, rot_deg: Vector3 = Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mi.mesh = box
	mi.position = pos
	mi.rotation_degrees = rot_deg
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _make_cyl(top_r: float, bot_r: float, h: float, pos: Vector3, mat: StandardMaterial3D, parent: Node3D = self) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = top_r
	cyl.bottom_radius = bot_r
	cyl.height = h
	cyl.radial_segments = 12
	mi.mesh = cyl
	mi.position = pos
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _build_anime_house(label: String, min_x: float, max_x: float, min_z: float, max_z: float, wall_h: float, plaster_col: Color, roof_col: Color, add_sign_text: String = "") -> Node3D:
	var root := Node3D.new()
	root.name = label
	var cx: float = (min_x + max_x) * 0.5
	var cz: float = (min_z + max_z) * 0.5
	var w: float = max_x - min_x
	var d: float = max_z - min_z
	var y: float = WorldHeight.height_at(cx, cz)

	var stone_mat := _mat(Color(0.42, 0.41, 0.39), 0.90)
	var wall_mat := _mat(plaster_col, 0.85)
	var timber_mat := _mat(Color(0.28, 0.18, 0.11), 0.88)
	var roof_mat := _mat(roof_col, 0.72)
	var win_mat := _mat(Color(0.98, 0.84, 0.52), 0.25, 0.0, Color(0.98, 0.76, 0.36), 0.85)
	var door_mat := _mat(Color(0.24, 0.14, 0.08), 0.82)

	# 1. Cut-stone foundation plinth
	_make_box(Vector3(w + 0.8, 1.2, d + 0.8), Vector3(cx, y + 0.6, cz), stone_mat, root)
	# 2. Main plaster body
	_make_box(Vector3(w, wall_h, d), Vector3(cx, y + 1.2 + wall_h * 0.5, cz), wall_mat, root)

	# 3. Half-timber corner posts & horizontal timber belt beam
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_make_box(Vector3(0.55, wall_h + 0.2, 0.55), Vector3(cx + sx * (w * 0.5), y + 1.2 + wall_h * 0.5, cz + sz * (d * 0.5)), timber_mat, root)
	_make_box(Vector3(w + 0.4, 0.45, d + 0.4), Vector3(cx, y + 1.2 + wall_h * 0.55, cz), timber_mat, root)
	_make_box(Vector3(w + 0.5, 0.5, d + 0.5), Vector3(cx, y + 1.2 + wall_h, cz), timber_mat, root)

	# 4. Real Pitched Gabled Roof (PrismMesh oriented along longest axis)
	var roof_mi := MeshInstance3D.new()
	var prism := PrismMesh.new()
	var roof_h: float = clampf(minf(w, d) * 0.34, 2.8, 7.5)
	if w >= d:
		prism.size = Vector3(d + 2.6, roof_h, w + 2.6)
		roof_mi.rotation_degrees = Vector3(0.0, 90.0, 0.0)
	else:
		prism.size = Vector3(w + 2.6, roof_h, d + 2.6)
	roof_mi.mesh = prism
	roof_mi.position = Vector3(cx, y + 1.2 + wall_h + roof_h * 0.5, cz)
	roof_mi.material_override = roof_mat
	root.add_child(roof_mi)

	# 5. Stone chimney
	_make_box(Vector3(1.6, roof_h + 2.0, 1.6), Vector3(cx + w * 0.28, y + 1.2 + wall_h + roof_h * 0.5 + 0.8, cz - d * 0.22), stone_mat, root)

	# 6. Warm glowing medieval windows & front oak entrance doorway (south/north faces)
	var win_count: int = clampi(int(w / 11.0), 2, 6)
	for i in range(win_count):
		var frac: float = (float(i) + 0.5) / float(win_count) - 0.5
		var wx: float = cx + frac * (w - 4.0)
		for fz in [-1.0, 1.0]:
			_make_box(Vector3(2.2, 2.4, 0.25), Vector3(wx, y + 1.2 + wall_h * 0.68, cz + fz * (d * 0.5 + 0.06)), win_mat, root)
			_make_box(Vector3(2.5, 0.25, 0.35), Vector3(wx, y + 1.2 + wall_h * 0.68 - 1.25, cz + fz * (d * 0.5 + 0.08)), timber_mat, root)
	_make_box(Vector3(3.4, 4.0, 0.4), Vector3(cx, y + 3.0, cz - d * 0.5 - 0.05), door_mat, root)
	_make_box(Vector3(3.4, 4.0, 0.4), Vector3(cx, y + 3.0, cz + d * 0.5 + 0.05), door_mat, root)

	# 7. Crisp Landmark Banner Sign
	if not add_sign_text.is_empty():
		var lbl := Label3D.new()
		lbl.text = add_sign_text
		lbl.position = Vector3(cx, y + 1.2 + wall_h + roof_h + 1.8, cz)
		lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		lbl.font_size = 64
		lbl.pixel_size = 0.025
		lbl.outline_size = 10
		lbl.modulate = Color(1.0, 0.94, 0.78)
		root.add_child(lbl)

	add_child(root)
	return root

func _build_palisade_walls_and_gates() -> void:
	var wall_mat := _mat(Color(0.48, 0.45, 0.40), 0.90)
	var gate_mat := _mat(Color(0.30, 0.20, 0.12), 0.85)
	var roof_mat := _mat(Color(0.24, 0.34, 0.50), 0.72)
	var half: float = WorldHeight.VILLAGE_HALF_EXTENT
	var y: float = WorldHeight.height_at(0.0, half)
	var seg_len: float = half - 14.0

	for side in [-1.0, 1.0]:
		_make_box(Vector3(seg_len, 6.4, 3.4), Vector3(-half + seg_len * 0.5, y + 3.2, side * half), wall_mat)
		_make_box(Vector3(seg_len, 6.4, 3.4), Vector3(half - seg_len * 0.5, y + 3.2, side * half), wall_mat)
		_make_box(Vector3(3.4, 6.4, seg_len), Vector3(side * half, y + 3.2, -half + seg_len * 0.5), wall_mat)
		_make_box(Vector3(3.4, 6.4, seg_len), Vector3(side * half, y + 3.2, half - seg_len * 0.5), wall_mat)
		_make_box(Vector3(28.0, 4.0, 5.6), Vector3(0.0, y + 7.6, side * half), gate_mat)
		_make_box(Vector3(5.6, 4.0, 28.0), Vector3(side * half, y + 7.6, 0.0), gate_mat)
		# Corner Watchtowers with pointed spires
		for sx in [-1.0, 1.0]:
			var tx: float = sx * half
			var tz: float = side * half
			_make_box(Vector3(10.0, 14.0, 10.0), Vector3(tx, y + 7.0, tz), wall_mat)
			_make_cyl(0.2, 7.6, 5.5, Vector3(tx, y + 16.7, tz), roof_mat)

func _build_central_plaza_and_memorial() -> void:
	var y: float = WorldHeight.height_at(0.0, 0.0)
	var stone := _mat(Color(0.68, 0.66, 0.62), 0.75)
	var water := _mat(Color(0.18, 0.66, 0.88), 0.10, 0.20, Color(0.12, 0.45, 0.68), 0.35)
	var obsidian := _mat(Color(0.18, 0.21, 0.27), 0.38, 0.25)
	var gold := _mat(Color(0.92, 0.74, 0.26), 0.28, 0.82)

	# Octagonal-style Central Stone Fountain with crystal blue water basin
	_make_cyl(7.2, 7.8, 1.2, Vector3(0.0, y + 0.6, 0.0), stone)
	_make_cyl(6.2, 6.2, 1.05, Vector3(0.0, y + 0.65, 0.0), water)
	_make_cyl(1.4, 1.9, 4.2, Vector3(0.0, y + 2.4, 0.0), stone)
	_make_cyl(3.0, 2.2, 0.65, Vector3(0.0, y + 4.3, 0.0), stone)
	_make_cyl(0.3, 0.8, 2.2, Vector3(0.0, y + 5.6, 0.0), gold)

	# Hall of the Fallen Permadeath Memorial Obelisk
	_make_box(Vector3(7.6, 1.0, 3.6), Vector3(-26.0, y + 0.5, 22.0), stone)
	_make_box(Vector3(4.8, 9.2, 1.6), Vector3(-26.0, y + 5.6, 22.0), obsidian)
	_make_box(Vector3(5.1, 0.4, 1.8), Vector3(-26.0, y + 10.3, 22.0), gold)
	var mem_lbl := Label3D.new()
	mem_lbl.text = "HALL OF THE FALLEN"
	mem_lbl.position = Vector3(-26.0, y + 11.8, 22.0)
	mem_lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	mem_lbl.font_size = 48
	mem_lbl.outline_size = 8
	mem_lbl.modulate = Color(0.96, 0.84, 0.52)
	add_child(mem_lbl)

	# Official Red Player Bounty & Tax Notice Board
	var wood := _mat(Color(0.34, 0.22, 0.12), 0.85)
	_make_box(Vector3(5.0, 3.4, 0.45), Vector3(24.0, y + 2.4, 18.0), wood)
	_make_box(Vector3(5.8, 0.6, 1.4), Vector3(24.0, y + 4.3, 18.0), _mat(Color(0.48, 0.18, 0.16), 0.78))
	var b_lbl := Label3D.new()
	b_lbl.text = "BOUNTY BOARD"
	b_lbl.position = Vector3(24.0, y + 5.5, 18.0)
	b_lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	b_lbl.font_size = 42
	b_lbl.outline_size = 8
	b_lbl.modulate = Color(1.0, 0.55, 0.42)
	add_child(b_lbl)

func _build_civic_and_training_buildings() -> void:
	_build_anime_house("ChiefManorAndMint", -55, 55, 115, 185, 10.0, Color(0.92, 0.88, 0.80), Color(0.18, 0.34, 0.56), "CHIEF'S MANOR & MINT")
	_build_anime_house("KnightGarrison", 240, 345, 215, 315, 9.0, Color(0.68, 0.66, 0.62), Color(0.52, 0.16, 0.16), "KNIGHT GARRISON & DOJO")

	# Open-Air Knight Training Dojo Sparring Ring + Wooden Dummies
	var dojo_y: float = WorldHeight.height_at(190.0, 175.0)
	_make_box(Vector3(48.0, 0.35, 48.0), Vector3(190.0, dojo_y + 0.18, 175.0), _mat(Color(0.54, 0.45, 0.30), 0.94))
	var rail_mat := _mat(Color(0.34, 0.22, 0.13), 0.86)
	_make_box(Vector3(48.0, 1.2, 0.5), Vector3(190.0, dojo_y + 0.6, 199.0), rail_mat)
	_make_box(Vector3(48.0, 1.2, 0.5), Vector3(190.0, dojo_y + 0.6, 151.0), rail_mat)
	var straw := _mat(Color(0.64, 0.54, 0.28), 0.92)
	for i in range(6):
		var dx: float = 172.0 + float(i) * 7.2
		_make_cyl(0.28, 0.32, 1.7, Vector3(dx, dojo_y + 1.1, 192.0), straw)
		_make_box(Vector3(1.1, 0.22, 0.22), Vector3(dx, dojo_y + 1.45, 192.0), rail_mat)

	_build_anime_house("VillageSchoolAndAcademy", -340, -165, 135, 275, 8.5, Color(0.76, 0.72, 0.62), Color(0.20, 0.44, 0.30), "VILLAGE SCHOOL & ACADEMY")

func _build_hospitality_and_market() -> void:
	# Golden Hearth Restaurant & Tavern + Sunlit Timber-Deck Dining Terrace with 4-Legged Tables, Stew & Mugs
	_build_anime_house("GoldenHearthRestaurant", -235, -135, -155, -85, 7.6, Color(0.72, 0.62, 0.48), Color(0.56, 0.22, 0.14), "THE GOLDEN HEARTH RESTAURANT")
	var ry: float = WorldHeight.height_at(-180.0, -68.0)
	_make_box(Vector3(104.0, 0.22, 34.0), Vector3(-184.0, ry + 0.11, -64.0), _mat(Color(0.36, 0.26, 0.18), 0.88)) # Wooden terrace deck
	var table_mat := _mat(Color(0.36, 0.22, 0.12), 0.80)
	var chair_mat := _mat(Color(0.28, 0.17, 0.09), 0.84)
	var cloth_mat := _mat(Color(0.76, 0.70, 0.58), 0.85)
	var stew_mat := _mat(Color(0.68, 0.28, 0.12), 0.45)
	var mug_mat := _mat(Color(0.52, 0.36, 0.18), 0.65)
	for idx in range(18):
		var col: int = idx % 6
		var row: int = idx / 6
		var tx: float = -222.0 + float(col) * 15.0
		var tz: float = -74.0 + float(row) * 9.0
		var tid := "REST_TABLE_%02d" % (idx + 1)
		# Tabletop + 4 wooden legs + runner cloth + stew bowl + ale mug
		_make_box(Vector3(2.2, 0.12, 1.4), Vector3(tx, ry + 0.96, tz), table_mat)
		_make_box(Vector3(1.6, 0.04, 0.9), Vector3(tx, ry + 1.04, tz), cloth_mat)
		_make_cyl(0.20, 0.14, 0.12, Vector3(tx - 0.35, ry + 1.11, tz), stew_mat)
		_make_cyl(0.08, 0.09, 0.18, Vector3(tx + 0.42, ry + 1.14, tz + 0.18), mug_mat)
		for lx in [-0.92, 0.92]:
			for lz in [-0.54, 0.54]:
				_make_box(Vector3(0.11, 0.92, 0.11), Vector3(tx + lx, ry + 0.46, tz + lz), table_mat)
		# Two 4-legged wooden chairs with backrests facing the table
		for side in [-1.0, 1.0]:
			var cx: float = tx + side * 1.45
			_make_box(Vector3(0.56, 0.08, 0.56), Vector3(cx, ry + 0.52, tz), chair_mat)
			_make_box(Vector3(0.08, 0.58, 0.56), Vector3(cx + side * 0.24, ry + 0.82, tz), chair_mat)
			for clx in [-0.22, 0.22]:
				for clz in [-0.22, 0.22]:
					_make_box(Vector3(0.07, 0.50, 0.07), Vector3(cx + clx, ry + 0.25, tz + clz), chair_mat)
		restaurant_tables[tid] = [
			Vector3(tx - 1.45, ry + 0.22, tz),
			Vector3(tx + 1.45, ry + 0.22, tz),
			Vector3(tx, ry + 0.22, tz - 1.2),
			Vector3(tx, ry + 0.22, tz + 1.2),
		]

	# Traveler's Rest Motel (3-story 40 numbered physical rooms)
	_build_anime_house("TravelersRestMotel", -335, -195, -275, -195, 12.0, Color(0.88, 0.82, 0.72), Color(0.34, 0.26, 0.48), "TRAVELER'S REST MOTEL (40 ROOMS)")
	var my: float = WorldHeight.height_at(-265.0, -235.0)
	for room in range(1, 41):
		var floor_idx: int = (room - 1) / 14
		var col_idx: int = (room - 1) % 14
		motel_room_doors[room] = Vector3(-330.0 + float(col_idx) * 9.5, my + float(floor_idx) * 4.0, -235.0)

	# Grand Market (Pasar) — 24 colorful striped anime-fantasy market stalls
	var m_root := Node3D.new()
	m_root.name = "GrandMarketPasar"
	var stall_cols: Array[Color] = [Color(0.80, 0.24, 0.20), Color(0.18, 0.50, 0.74), Color(0.86, 0.62, 0.16), Color(0.22, 0.58, 0.34)]
	var wood := _mat(Color(0.42, 0.28, 0.16), 0.86)
	for s in range(24):
		var sx: float = 120.0 + float(s % 6) * 28.0
		var sz: float = -210.0 + float(s / 6) * 32.0
		var sy: float = WorldHeight.height_at(sx, sz)
		_make_box(Vector3(6.2, 1.15, 3.0), Vector3(sx, sy + 0.58, sz), wood, m_root)
		for px in [-2.8, 2.8]:
			for pz in [-1.3, 1.3]:
				_make_box(Vector3(0.22, 3.4, 0.22), Vector3(sx + px, sy + 1.7, sz + pz), wood, m_root)
		_make_box(Vector3(6.8, 0.35, 4.0), Vector3(sx, sy + 3.45, sz), _mat(stall_cols[s % stall_cols.size()], 0.78), m_root, Vector3(12.0, 0.0, 0.0))
	add_child(m_root)

func _build_craftsmen_quarter() -> void:
	_build_anime_house("ButcherAbattoir", 315, 385, -55, 15, 6.2, Color(0.84, 0.78, 0.74), Color(0.56, 0.20, 0.18), "VILLAGE BUTCHER")
	_build_anime_house("BlacksmithForge", 315, 395, 40, 110, 7.0, Color(0.52, 0.50, 0.49), Color(0.24, 0.22, 0.24), "BLACKSMITH FORGE")
	_build_anime_house("AlchemistClinic", -385, -300, -55, 30, 6.6, Color(0.86, 0.90, 0.84), Color(0.20, 0.52, 0.48), "ALCHEMIST & CLINIC")
	_build_anime_house("WindmillAndBakery", 225, 295, -335, -265, 10.5, Color(0.90, 0.84, 0.72), Color(0.62, 0.38, 0.20), "MILL & BAKERY")
	_build_anime_house("TanneryAndTailor", 395, 460, -125, -55, 6.2, Color(0.78, 0.68, 0.54), Color(0.46, 0.32, 0.18), "TANNERY & TAILOR")

func _build_48_family_houses() -> void:
	var palettes: Array[Color] = [Color(0.58, 0.26, 0.18), Color(0.24, 0.36, 0.48), Color(0.32, 0.46, 0.28), Color(0.50, 0.36, 0.22)]
	for hh in range(1, 49):
		var idx: int = hh - 1
		var row: int = idx / 12
		var col: int = idx % 12
		var hx: float = -430.0 + float(col) * 78.0
		var hz: float = -445.0 + float(row) * 48.0
		if row >= 3:
			hz = 365.0 + float(col % 2) * 45.0
		_build_anime_house("FamilyHome_%02d" % hh, hx - 7.5, hx + 7.5, hz - 5.5, hz + 5.5, 4.8, Color(0.88, 0.84, 0.76), palettes[hh % palettes.size()])

func _build_lantern_avenues() -> void:
	var post_mat := _mat(Color(0.24, 0.22, 0.22), 0.70, 0.45)
	var glow_mat := _mat(Color(1.0, 0.86, 0.48), 0.15, 0.0, Color(1.0, 0.78, 0.35), 2.4)
	for dist in range(-360, 361, 60):
		if abs(dist) < 30:
			continue
		for side in [-16.0, 16.0]:
			var y1: float = WorldHeight.height_at(side, float(dist))
			_make_cyl(0.14, 0.18, 4.4, Vector3(side, y1 + 2.2, float(dist)), post_mat)
			_make_box(Vector3(0.55, 0.7, 0.55), Vector3(side, y1 + 4.5, float(dist)), glow_mat)
			var y2: float = WorldHeight.height_at(float(dist), side)
			_make_cyl(0.14, 0.18, 4.4, Vector3(float(dist), y2 + 2.2, side), post_mat)
			_make_box(Vector3(0.55, 0.7, 0.55), Vector3(float(dist), y2 + 4.5, side), glow_mat)

func _build_outer_farmlands_and_forest_multimesh() -> void:
	# Multi-tiered realistic forest: brown tree trunks + lush layered foliage canopies
	var trunk_mm := MultiMesh.new()
	trunk_mm.transform_format = MultiMesh.TRANSFORM_3D
	var trunk_cyl := CylinderMesh.new()
	trunk_cyl.top_radius = 0.35
	trunk_cyl.bottom_radius = 0.58
	trunk_cyl.height = 6.5
	trunk_mm.mesh = trunk_cyl

	var crown_mm := MultiMesh.new()
	crown_mm.transform_format = MultiMesh.TRANSFORM_3D
	crown_mm.use_colors = true
	var crown_cone := CylinderMesh.new()
	crown_cone.top_radius = 0.25
	crown_cone.bottom_radius = 4.6
	crown_cone.height = 13.5
	crown_mm.mesh = crown_cone

	var t_xforms: Array[Transform3D] = []
	var c_xforms: Array[Transform3D] = []
	var c_cols: Array[Color] = []

	for i in range(850):
		var ang: float = float(i) * 2.39996323
		var rad: float = 760.0 + fmod(float(i) * 37.3, 940.0)
		var x: float = cos(ang) * rad
		var z: float = sin(ang) * rad
		if WorldHeight.is_in_water(x, z):
			continue
		var y: float = WorldHeight.height_at(x, z)
		var s: float = 1.55 if rad > 1120.0 else 1.0
		t_xforms.append(Transform3D(Basis().scaled(Vector3(s, s, s)), Vector3(x, y + 3.2 * s, z)))
		c_xforms.append(Transform3D(Basis().scaled(Vector3(s, s, s)), Vector3(x, y + 11.2 * s, z)))
		c_cols.append(Color(0.11, 0.26, 0.14) if rad > 1120.0 else Color(0.18, 0.42, 0.20))

	trunk_mm.instance_count = t_xforms.size()
	crown_mm.instance_count = c_xforms.size()
	for idx in range(t_xforms.size()):
		trunk_mm.set_instance_transform(idx, t_xforms[idx])
		crown_mm.set_instance_transform(idx, c_xforms[idx])
		crown_mm.set_instance_color(idx, c_cols[idx])

	var tmmi := MultiMeshInstance3D.new()
	tmmi.multimesh = trunk_mm
	tmmi.material_override = _mat(Color(0.32, 0.21, 0.13), 0.92)
	add_child(tmmi)

	var cmmi := MultiMeshInstance3D.new()
	cmmi.multimesh = crown_mm
	var cmat := StandardMaterial3D.new()
	cmat.vertex_color_use_as_albedo = true
	cmat.roughness = 0.88
	cmmi.material_override = cmat
	add_child(cmmi)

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
		_make_box(Vector3(12.0, 9.0, 8.0), Vector3(p.x, y + 4.5, p.y), _mat(d["color"], 0.90), root)
		_make_box(Vector3(5.0, 6.2, 9.0), Vector3(p.x, y + 3.1, p.y), _mat(Color(0.02, 0.02, 0.04), 0.95), root)
		add_child(root)
