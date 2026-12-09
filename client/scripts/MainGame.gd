class_name MainGame
extends Node3D

## Root scene controller orchestrating seamless 3.5km2 streaming, Desa Pemula,
## One-Time Character Creation, live 20 Hz Go server sync, full loot/equip/NPC UX, and 3-channel voice.

var _streamer: TerrainChunkStreamer
var _village: DesaPemulaBuilder
var _player: PlayerCameraController
var _creator_ui: CharacterCreatorUI
var _hud: DiegeticHUD
var _net: NetworkClient
var _remote_entities: Dictionary = {} # entity_id -> CharacterAvatar
var _nearby_cache: Dictionary = {}    # entity_id -> Dictionary snapshot row
var _net_send_accum: float = 0.0
var _active_voice_session: String = ""

func _ready() -> void:
	_streamer = TerrainChunkStreamer.new()
	add_child(_streamer)

	_village = DesaPemulaBuilder.new()
	add_child(_village)

	_player = PlayerCameraController.new()
	_player.controls_locked = true
	add_child(_player)

	_hud = DiegeticHUD.new()
	add_child(_hud)

	_creator_ui = CharacterCreatorUI.new()
	add_child(_creator_ui)

	_net = NetworkClient.new()
	add_child(_net)

	# Wire Character Creator Studio (Live 3D Preview + Account Resume + One-Time Birth)
	_creator_ui.preview_changed.connect(func(app: Dictionary, eq: Dictionary) -> void:
		_player.avatar().apply_locked_appearance(app)
		_player.avatar().apply_equipment_layers(eq)
		_player.update_fpp_weapon(str(eq.get("PRIMARY_WEAPON", "")))
	)
	_creator_ui.login_requested.connect(func(uname: String) -> void:
		_net.send_hello(uname)
	)
	_creator_ui.character_submitted.connect(_on_character_created)

	# Wire Player Controls & Keybinds
	_player.move_input_ready.connect(_on_player_move_input)
	_player.combat_action_triggered.connect(_on_player_combat)
	_player.interact_requested.connect(_on_interact_pressed)
	_player.talk_requested.connect(_on_talk_pressed)
	_player.duel_requested.connect(func() -> void: _on_duel_pressed())
	_player.inventory_toggled.connect(func() -> void:
		if not _creator_ui.visible:
			_hud.toggle_inventory()
	)
	_player.skills_toggled.connect(func() -> void:
		if not _creator_ui.visible:
			_hud.toggle_skills()
	)
	_player.skill_bar_peek_changed.connect(_hud.set_skill_peek)

	# Wire HUD Drawer Actions
	_hud.modal_state_changed.connect(func(open: bool) -> void:
		_player.controls_locked = open or _creator_ui.visible
		Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE if _player.controls_locked else Input.MOUSE_MODE_CAPTURED)
	)
	_hud.equip_item_requested.connect(_net.equip_item)
	_hud.use_item_requested.connect(_net.use_item)
	_hud.drop_carcass_requested.connect(func() -> void: _net.harvest_corpse("", "DROP_CARCASS"))
	_hud.corpse_action_requested.connect(_net.harvest_corpse)
	_hud.npc_action_requested.connect(_net.interact_npc)
	_hud.safe_rest_requested.connect(_net.safe_rest)
	_hud.focus_skills_requested.connect(func(ids: Array) -> void:
		_net.set_focus_skills(ids)
		_hud.show_banner("Focus skills saved (%d selected)!" % ids.size(), Color(0.45, 0.92, 0.72))
	)
	_hud.talk_response_chosen.connect(_on_talk_response)
	_hud.rebirth_requested.connect(func() -> void:
		_creator_ui.visible = true
		_player.controls_locked = true
	)

	# Wire All 16 Live WebSocket Server Push Handlers
	_net.auth_status_received.connect(_on_auth_status)
	_net.welcome_received.connect(_on_server_welcome)
	_net.snapshot_received.connect(_on_world_snapshot)
	_net.inventory_synced.connect(func(d: Dictionary) -> void:
		var eq: Dictionary = d.get("equipment", {})
		_player.avatar().apply_equipment_layers(eq)
		_player.update_fpp_weapon(str(eq.get("PRIMARY_WEAPON", "")))
		_hud.update_inventory(d)
	)
	_net.skills_synced.connect(_hud.update_skills)
	_net.combat_event_received.connect(_on_combat_event)
	_net.corpse_menu_received.connect(_hud.open_corpse_menu)
	_net.loot_notified.connect(func(d: Dictionary) -> void:
		_hud.show_banner(str(d.get("message", "Loot received!")), Color(0.98, 0.88, 0.42))
	)
	_net.econ_menu_received.connect(_hud.open_econ_menu)
	_net.skill_updated.connect(func(d: Dictionary) -> void:
		if bool(d.get("leveled_up", false)):
			_hud.show_banner("SKILL UP! %s Lv %d (%s)" % [str(d.get("skill_id", "")), int(d.get("new_level", 1)), str(d.get("mastery_tier", ""))], Color(0.42, 0.96, 0.76))
	)
	_net.duel_invite_received.connect(func(d: Dictionary) -> void:
		_hud.show_banner("1v1 Duel Active vs %s (%s)!" % [str(d.get("from_name", "")), str(d.get("mode", "WOODEN_YIELD"))], Color(1.0, 0.72, 0.36))
	)
	_net.talk_incoming.connect(_hud.show_talk_request)
	_net.voice_state_changed.connect(_on_voice_state_changed)
	_net.law_alert_received.connect(func(a: Dictionary) -> void:
		_hud.show_banner("WITNESS LAW ALERT: %s (%d witnesses | Bounty %d C)" % [str(a.get("flag", "")), int(a.get("witness_count", 0)), int(a.get("bounty_copper", 0))], Color(1.0, 0.34, 0.24))
	)
	_net.permadeath_triggered.connect(_hud.show_permadeath)
	_net.server_error.connect(func(e: Dictionary) -> void:
		var msg := str(e.get("message", "Action failed"))
		if _creator_ui.visible:
			_creator_ui.set_auth_notice(msg)
		_hud.show_banner(msg, Color(1.0, 0.42, 0.36))
	)

	_net.connect_to_server()

	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--verify-tour="):
			var tour_script: Script = load("res://scripts/VerifyTour.gd")
			var tour: Node = tour_script.new()
			add_child(tour)
			tour.call("start", self, arg.substr(14))
			break

func _on_auth_status(data: Dictionary) -> void:
	var msg: String = str(data.get("message", ""))
	if str(data.get("status", "")) == "OK":
		_creator_ui.visible = false
		_player.controls_locked = false
		Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
	else:
		_creator_ui.set_auth_notice(msg)

func _on_character_created(payload: Dictionary) -> void:
	_player.avatar().apply_locked_appearance(payload.get("appearance", {}))
	_player.avatar().set_character_identity("local", str(payload.get("name", "Wanderer")), "LAWFUL")
	_net.send_op("C_CREATE_CHARACTER", payload)

func _on_server_welcome(data: Dictionary) -> void:
	var ch: Dictionary = data.get("character", {})
	_creator_ui.visible = false
	_player.controls_locked = false
	Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
	if ch.has("appearance") and ch["appearance"] is Dictionary:
		_player.avatar().apply_locked_appearance(ch["appearance"])
	_player.avatar().set_character_identity(str(ch.get("id", "")), str(ch.get("name", "")), str(ch.get("criminal_flag", "LAWFUL")))
	if ch.has("pos_x") and ch.has("pos_z"):
		var px: float = float(ch["pos_x"])
		var pz: float = float(ch["pos_z"])
		_player.global_position = Vector3(px, WorldHeight.surface_height_at(px, pz), pz)
		_streamer.update_around(_player.global_position)

func _on_combat_event(ev: Dictionary) -> void:
	_hud.flash_skill_bar()
	var att_id: String = str(ev.get("attacker_id", ""))
	if _remote_entities.has(att_id):
		var att_av: CharacterAvatar = _remote_entities[att_id]
		att_av.play_sword_slash()

	var kind: String = str(ev.get("type", ""))
	var is_parry: bool = kind in ["MONSTER_PARRIED", "BOSS_PARRIED"] or bool(ev.get("parried", false)) or bool(ev.get("poise_broken", false))
	if is_parry:
		_hud.show_banner("ACTIVE PARRY! Poise Broken (0 Damage)", Color(1.0, 0.90, 0.32))
	elif kind == "PVE_STRIKE":
		_hud.show_banner("Hit %s for %.0f DMG" % [str(ev.get("target_name", "Target")), float(ev.get("damage", 0.0))], Color(0.98, 0.80, 0.42))
	elif kind == "PVP_STRIKE":
		_hud.show_banner("Strike for %.0f DMG" % float(ev.get("damage", 0.0)), Color(0.98, 0.68, 0.34))
	elif kind == "MONSTER_HIT":
		_hud.show_banner("Took %.0f DMG!" % float(ev.get("damage", 0.0)), Color(1.0, 0.36, 0.30))

	if ev.has("x") and ev.has("z"):
		var vx: float = float(ev["x"])
		var vz: float = float(ev["z"])
		var vy: float = WorldHeight.surface_height_at(vx, vz) + 1.15
		var col := Color(1.0, 0.92, 0.34) if is_parry else (Color(0.38, 0.86, 1.0) if str(ev.get("skill_id", "")) != "BASIC_SLASH" else Color(1.0, 0.42, 0.28))
		_spawn_combat_vfx(Vector3(vx, vy, vz), col)

func _spawn_combat_vfx(pos: Vector3, col: Color) -> void:
	var burst := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = 0.28
	sphere.height = 0.56
	burst.mesh = sphere
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(col.r, col.g, col.b, 0.82)
	mat.emission_enabled = true
	mat.emission = col
	mat.emission_energy_multiplier = 2.6
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	burst.material_override = mat
	burst.position = pos
	add_child(burst)
	var tw := create_tween()
	tw.set_parallel(true)
	tw.tween_property(burst, "scale", Vector3(2.8, 2.8, 2.8), 0.22)
	tw.tween_property(mat, "albedo_color:a", 0.0, 0.22)
	tw.set_parallel(false)
	tw.tween_callback(burst.queue_free)

func _on_player_move_input(dir_x: float, dir_z: float, yaw: float, sprint: bool) -> void:
	_streamer.update_around(_player.global_position)
	_net_send_accum += get_physics_process_delta_time()
	if _net_send_accum >= 0.05: # 20 Hz server input rate
		_net_send_accum = 0.0
		_net.send_op("C_MOVE_INPUT", {
			"dir_x": dir_x,
			"dir_z": dir_z,
			"yaw": yaw,
			"sprint": sprint,
		})

func _on_player_combat(action: String, skill_id: String, yaw: float) -> void:
	_hud.flash_skill_bar()
	_net.send_op("C_COMBAT_ACTION", {
		"action": action,
		"skill_id": skill_id,
		"dir_yaw": yaw,
	})

func _closest_nearby(want_kind: int, max_dist: float) -> Dictionary:
	var px: float = _player.global_position.x
	var pz: float = _player.global_position.z
	var best: Dictionary = {}
	var best_d: float = max_dist
	for eid in _nearby_cache.keys():
		var item: Dictionary = _nearby_cache[eid]
		if int(item.get("Kind", 0)) != want_kind:
			continue
		var d: float = Vector2(float(item.get("X", 0.0)) - px, float(item.get("Z", 0.0)) - pz).length()
		if d < best_d:
			best_d = d
			best = item
	return best

func _nearest_gathering_node(pos: Vector2) -> Dictionary:
	var sanctuaries: Array[Vector2] = [
		Vector2(-1280.0, -1160.0), Vector2(-920.0, 1380.0),
		Vector2(980.0, 1290.0), Vector2(-1450.0, 420.0),
	]
	for sc in sanctuaries:
		if pos.distance_to(sc) <= 24.0:
			return {"hint": "HERB", "prompt": "[G] Harvest Crimson Bloodroot Herb"}
	var biome: String = WorldHeight.biome_at(pos.x, pos.y)
	if WorldHeight.is_on_pier(pos.x, pos.y) or pos.distance_to(Vector2(-820.0, -120.0)) <= 28.0 or WorldHeight.is_in_water(pos.x, pos.y) or biome == "EMERALD_RIVER_LAKE":
		return {"hint": "FISH", "prompt": "[G] Cast Fishing Line (Emerald River / Misty Lake)"}
	if biome == "FOOTHILL_RUINS_QUARRY" or pos.distance_to(Vector2(1380.0, -1220.0)) <= 45.0 or pos.distance_to(Vector2(1260.0, 1410.0)) <= 45.0:
		return {"hint": "MINE", "prompt": "[G] Mine Iron & Silver Ore Seam"}
	return {}

func _on_interact_pressed() -> void:
	var corpse := _closest_nearby(4, 6.5)
	if not corpse.is_empty():
		_net.harvest_corpse(str(corpse["ID"]), "INSPECT")
		return
	var npc_ent := _closest_nearby(2, 6.5)
	if not npc_ent.is_empty():
		_net.interact_npc(str(npc_ent["ID"]), "INSPECT")
		return
	var pos := Vector2(_player.global_position.x, _player.global_position.z)
	if pos.distance_to(Vector2(-24.0, 22.0)) <= 9.0:
		_net.interact_npc("HALL_OF_FALLEN", "INSPECT")
	elif pos.distance_to(Vector2(20.0, 18.0)) <= 7.0:
		_net.interact_npc("BOUNTY_BOARD", "INSPECT")
	elif pos.distance_to(Vector2(-260.0, -215.0)) <= 16.0:
		_net.interact_npc("MOTEL_DESK", "INSPECT")
	elif pos.distance_to(Vector2(-175.0, -90.0)) <= 24.0:
		_net.interact_npc("RESTAURANT_TERRACE", "INSPECT")
	elif pos.distance_to(Vector2(190.0, 175.0)) <= 26.0:
		_net.interact_npc("DOJO_YARD", "INSPECT")
	else:
		var gnode := _nearest_gathering_node(pos)
		if not gnode.is_empty():
			_net.gather_resource(str(gnode["hint"]))

func _on_talk_pressed() -> void:
	if not _active_voice_session.is_empty():
		_net.talk_end(_active_voice_session)
		return
	var p := _closest_nearby(1, 8.0)
	if not p.is_empty():
		_net.send_op("C_TALK_REQUEST", {"target_char_id": str(p["ID"]), "context": "OPEN_WORLD"})
		_hud.show_banner("Sent Live Voice Request to %s" % str(p.get("Name", "Player")), Color(0.45, 0.90, 1.0))

func _on_duel_pressed() -> void:
	var p := _closest_nearby(1, 8.0)
	if not p.is_empty():
		_net.duel_challenge(str(p["ID"]), "WOODEN_YIELD")

func _on_talk_response(session_id: String, accept: bool) -> void:
	_net.send_op("C_TALK_RESPONSE", {"session_id": session_id, "accept": accept})

func _on_voice_state_changed(channel: Dictionary) -> void:
	_active_voice_session = str(channel.get("channel_id", ""))
	_hud.update_voice_badge(channel)
	var seat_id: String = str(channel.get("seat_id", ""))
	if not seat_id.is_empty():
		var table_id := seat_id.substr(0, 13)
		if _village.restaurant_tables.has(table_id):
			var chairs: Array = _village.restaurant_tables[table_id]
			if chairs.size() >= 2:
				_player.sit_at_world_seat(chairs[1], chairs[0])

func _on_world_snapshot(snap: Dictionary) -> void:
	var clk: Dictionary = snap.get("world_time", {})
	var self_state: Dictionary = snap.get("self", {})
	_streamer.update_world_clock(float(clk.get("hour", 6.5)), str(clk.get("weather", "CLEAR")))
	var biome := WorldHeight.biome_at(_player.global_position.x, _player.global_position.z)
	_hud.update_vitals(self_state, biome, clk)

	# Sync nearby players, 156 living NPCs, 24-species monsters, and 3D loot corpses within 120m radius!
	_nearby_cache.clear()
	var seen: Dictionary = {}
	var nearby: Array = snap.get("nearby", [])
	for item in nearby:
		if not (item is Dictionary):
			continue
		var eid: String = str(item.get("ID", ""))
		if eid.is_empty() or eid == _net.local_char_id:
			continue
		_nearby_cache[eid] = item
		seen[eid] = true
		var kind: int = int(item.get("Kind", 1))
		var dname: String = str(item.get("Name", eid))
		var avatar: CharacterAvatar
		var is_new := not _remote_entities.has(eid)
		if not is_new:
			avatar = _remote_entities[eid]
		else:
			avatar = CharacterAvatar.new()
			add_child(avatar)
			if kind == 2:
				avatar.apply_npc_role_style(str(item.get("Role", "")), bool(item.get("IsChild", false)), bool(item.get("IsKnight", false)))
				avatar.set_character_identity(eid, dname, "NPC")
			elif kind == 3:
				avatar.convert_to_monster_silhouette(str(item.get("Species", "gray_wolf")))
				avatar.set_character_identity(eid, dname, "MONSTER")
			elif kind == 4:
				avatar.char_id = eid
				avatar.convert_to_corpse_drop(str(item.get("Species", "boar")), str(item.get("SourceType", "MONSTER")), bool(item.get("Butchered", false)), int(item.get("DropsCount", 0)))
			else:
				if item.has("Appearance") and item["Appearance"] is Dictionary:
					avatar.apply_locked_appearance(item["Appearance"])
				if item.has("Equipment") and item["Equipment"] is Dictionary:
					avatar.apply_equipment_layers(item["Equipment"])
				avatar.set_character_identity(eid, dname, str(item.get("Flag", "LAWFUL")))
			_remote_entities[eid] = avatar

		if kind == 1:
			avatar.set_character_identity(eid, dname, str(item.get("Flag", "LAWFUL")))
			if item.has("Equipment") and item["Equipment"] is Dictionary:
				avatar.apply_equipment_layers(item["Equipment"])
		elif kind == 3:
			avatar.update_monster_hp(float(item.get("HP", 100.0)), float(item.get("MaxHP", 100.0)), bool(item.get("ParryActive", false)))
		elif kind == 4:
			avatar.set_character_identity(eid, "[G] %s (%d drops)" % [dname, int(item.get("DropsCount", 0))], "CORPSE")

		var ex: float = float(item.get("X", 0.0))
		var ez: float = float(item.get("Z", 0.0))
		var target_pos := Vector3(ex, WorldHeight.surface_height_at(ex, ez), ez)
		if is_new:
			avatar.global_position = target_pos
		else:
			var move_speed: float = avatar.global_position.distance_to(target_pos) * 20.0
			avatar.global_position = avatar.global_position.lerp(target_pos, 0.55)
			avatar.animate_motion(move_speed, 0.05)
		if item.has("Yaw"):
			avatar.rotation.y = float(item["Yaw"])

	for old_id in _remote_entities.keys():
		if not seen.has(old_id):
			var node: Node = _remote_entities[old_id]
			node.queue_free()
			_remote_entities.erase(old_id)

	# Update sleek contextual proximity prompt
	var near_corpse := _closest_nearby(4, 6.5)
	var near_npc := _closest_nearby(2, 6.5)
	var near_player := _closest_nearby(1, 8.0)
	var pos := Vector2(_player.global_position.x, _player.global_position.z)
	if not near_corpse.is_empty():
		_hud.set_prompt("[G] Loot / Butcher %s" % str(near_corpse.get("Name", "Corpse")))
	elif not near_npc.is_empty():
		_hud.set_prompt("[G] Talk / Trade with %s" % str(near_npc.get("Name", "Resident")))
	elif not near_player.is_empty():
		_hud.set_prompt("[T] Live Talk  |  [U] Wooden Duel  — %s" % str(near_player.get("Name", "Player")))
	elif pos.distance_to(Vector2(-24.0, 22.0)) <= 9.0:
		_hud.set_prompt("[G] Read Hall of the Fallen Memorial")
	elif pos.distance_to(Vector2(20.0, 18.0)) <= 7.0:
		_hud.set_prompt("[G] Check Red Player Bounty Board")
	elif pos.distance_to(Vector2(-260.0, -215.0)) <= 16.0:
		_hud.set_prompt("[G] Rent Motel Room / Safe Sleep")
	elif pos.distance_to(Vector2(-175.0, -90.0)) <= 24.0:
		_hud.set_prompt("[G] Enter Golden Hearth Restaurant / Short Rest")
	elif pos.distance_to(Vector2(190.0, 175.0)) <= 26.0:
		_hud.set_prompt("[G] Knight Dojo Drills & Wooden Sparring")
	else:
		var gnode := _nearest_gathering_node(pos)
		_hud.set_prompt(str(gnode.get("prompt", "")) if not gnode.is_empty() else "")
