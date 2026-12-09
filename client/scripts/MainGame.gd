class_name MainGame
extends Node3D

## Root scene controller orchestrating seamless 3.5km2 streaming, Desa Pemula,
## One-Time Character Creation, live 20 Hz Go server sync, and 3-channel voice UX.

var _streamer: TerrainChunkStreamer
var _village: DesaPemulaBuilder
var _player: PlayerCameraController
var _creator_ui: CharacterCreatorUI
var _hud: DiegeticHUD
var _net: NetworkClient
var _remote_entities: Dictionary = {} # entity_id -> CharacterAvatar
var _net_send_accum: float = 0.0

func _ready() -> void:
	_streamer = TerrainChunkStreamer.new()
	add_child(_streamer)

	_village = DesaPemulaBuilder.new()
	add_child(_village)

	_player = PlayerCameraController.new()
	add_child(_player)

	_hud = DiegeticHUD.new()
	add_child(_hud)

	_creator_ui = CharacterCreatorUI.new()
	add_child(_creator_ui)

	_net = NetworkClient.new()
	add_child(_net)

	# Wire all live gameplay & voice signals cleanly
	_creator_ui.character_submitted.connect(_on_character_created)
	_player.move_input_ready.connect(_on_player_move_input)
	_player.combat_action_triggered.connect(_on_player_combat)
	_hud.talk_response_chosen.connect(_on_talk_response)
	_hud.rebirth_requested.connect(func() -> void: _creator_ui.visible = true)

	_net.welcome_received.connect(_on_server_welcome)
	_net.snapshot_received.connect(_on_world_snapshot)
	_net.talk_incoming.connect(_hud.show_talk_request)
	_net.voice_state_changed.connect(_on_voice_state_changed)
	_net.permadeath_triggered.connect(_hud.show_permadeath)

	_net.connect_to_server()

	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--verify-tour="):
			var tour_script: Script = load("res://scripts/VerifyTour.gd")
			var tour: Node = tour_script.new()
			add_child(tour)
			tour.call("start", self, arg.substr(14))
			break

func _on_character_created(payload: Dictionary) -> void:
	_player.avatar().apply_locked_appearance(payload.get("appearance", {}))
	_player.avatar().set_character_identity("local", str(payload.get("name", "Wanderer")), "LAWFUL")
	_net.send_op("C_CREATE_CHARACTER", payload)
	Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)

func _on_server_welcome(data: Dictionary) -> void:
	var ch: Dictionary = data.get("character", {})
	_player.avatar().set_character_identity(str(ch.get("id", "")), str(ch.get("name", "")), str(ch.get("criminal_flag", "LAWFUL")))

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
	_net.send_op("C_COMBAT_ACTION", {
		"action": action,
		"skill_id": skill_id,
		"dir_yaw": yaw,
	})

func _on_talk_response(session_id: String, accept: bool) -> void:
	_net.send_op("C_TALK_RESPONSE", {"session_id": session_id, "accept": accept})

func _on_voice_state_changed(channel: Dictionary) -> void:
	_hud.update_voice_badge(channel)
	# Contextual Restaurant table seating animation when Request-to-Talk is accepted!
	var seat_id: String = str(channel.get("seat_id", ""))
	if not seat_id.is_empty():
		var table_id := seat_id.substr(0, 13) # "REST_TABLE_XX"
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

	# Sync nearby players, 156 living NPCs, and 24-species monsters within 120m radius!
	var seen: Dictionary = {}
	var nearby: Array = snap.get("nearby", [])
	for item in nearby:
		if not (item is Dictionary):
			continue
		var eid: String = str(item.get("ID", ""))
		if eid.is_empty() or eid == _net.local_char_id:
			continue
		seen[eid] = true
		var avatar: CharacterAvatar
		if _remote_entities.has(eid):
			avatar = _remote_entities[eid]
		else:
			avatar = CharacterAvatar.new()
			add_child(avatar)
			var kind: int = int(item.get("Kind", 1))
			var dname: String = str(item.get("Name", eid))
			if kind == 2:
				avatar.apply_npc_role_style(str(item.get("Role", "")), bool(item.get("IsChild", false)), bool(item.get("IsKnight", false)))
				avatar.set_character_identity(eid, dname, "NPC")
			elif kind == 3:
				avatar.convert_to_monster_silhouette(str(item.get("Species", "boar")))
				avatar.set_character_identity(eid, dname, "MONSTER")
			else:
				avatar.set_character_identity(eid, dname, str(item.get("Flag", "LAWFUL")))
			_remote_entities[eid] = avatar
		var ex: float = float(item.get("X", 0.0))
		var ez: float = float(item.get("Z", 0.0))
		avatar.global_position = avatar.global_position.lerp(Vector3(ex, WorldHeight.height_at(ex, ez), ez), 0.55)
		if item.has("Yaw"):
			avatar.rotation.y = float(item["Yaw"])

	for old_id in _remote_entities.keys():
		if not seen.has(old_id):
			var node: Node = _remote_entities[old_id]
			node.queue_free()
			_remote_entities.erase(old_id)
