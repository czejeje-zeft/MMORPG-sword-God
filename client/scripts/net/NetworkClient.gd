class_name NetworkClient
extends Node

## Live Godot 4.3+ WebSocket Client for Sword God Online (v2) Go Authoritative Server.
## Manages both gameplay control (/ws) and IP-safe Opus audio relay (/voice).

signal auth_status_received(data: Dictionary)
signal welcome_received(data: Dictionary)
signal snapshot_received(data: Dictionary)
signal inventory_synced(data: Dictionary)
signal skills_synced(data: Dictionary)
signal combat_event_received(data: Dictionary)
signal corpse_menu_received(data: Dictionary)
signal loot_notified(data: Dictionary)
signal econ_menu_received(data: Dictionary)
signal skill_updated(data: Dictionary)
signal duel_invite_received(data: Dictionary)
signal talk_incoming(req: Dictionary)
signal voice_state_changed(channel: Dictionary)
signal law_alert_received(alert: Dictionary)
signal permadeath_triggered(epitaph: Dictionary)
signal server_error(err: Dictionary)
signal voice_audio_frame(opus_bytes: PackedByteArray)

@export var server_ws_url: String = "ws://127.0.0.1:7777/ws"
@export var voice_ws_base: String = "ws://127.0.0.1:7777/voice"

var _ws := WebSocketPeer.new()
var _voice_ws := WebSocketPeer.new()
var _connected: bool = false
var _voice_connected: bool = false
var _seq: int = 0
var local_char_id: String = ""

func connect_to_server(url: String = "") -> void:
	if not url.is_empty():
		server_ws_url = url
	_ws.inbound_buffer_size = 1048576
	_ws.outbound_buffer_size = 262144
	var err := _ws.connect_to_url(server_ws_url)
	if err != OK:
		push_warning("Offline sandbox mode (server unreachable at %s)" % server_ws_url)

func connect_voice_relay(char_id: String) -> void:
	local_char_id = char_id
	_voice_ws.inbound_buffer_size = 262144
	_voice_ws.outbound_buffer_size = 262144
	var vurl := "%s?char_id=%s" % [voice_ws_base, char_id]
	var err := _voice_ws.connect_to_url(vurl)
	if err == OK:
		_voice_connected = true

func send_op(op: String, data: Dictionary) -> void:
	if _ws.get_ready_state() != WebSocketPeer.STATE_OPEN:
		return
	_seq += 1
	var env := {
		"op": op,
		"seq": _seq,
		"ts": Time.get_ticks_msec(),
		"data": data,
	}
	_ws.send_text(JSON.stringify(env))

func send_hello(username: String) -> void:
	send_op("C_AUTH_HELLO", {"username": username, "client_version": "v2.0"})

func interact_npc(npc_id: String, action: String = "INSPECT", payload: Dictionary = {}) -> void:
	send_op("C_INTERACT_NPC", {"npc_id": npc_id, "action": action, "payload": payload})

func harvest_corpse(corpse_id: String, mode: String) -> void:
	send_op("C_HARVEST_CORPSE", {"corpse_id": corpse_id, "mode": mode})

func equip_item(item_uuid: String, equip: bool) -> void:
	send_op("C_EQUIP_ITEM", {"item_uuid": item_uuid, "equip": equip})

func use_item(item_uuid: String) -> void:
	send_op("C_USE_ITEM", {"item_uuid": item_uuid})

func safe_rest(mode: String, room_or_table_id: String) -> void:
	send_op("C_SAFE_REST", {"mode": mode, "room_or_table_id": room_or_table_id})

func set_focus_skills(skill_ids: Array) -> void:
	send_op("C_SET_FOCUS_SKILLS", {"skill_ids": skill_ids})

func duel_challenge(target_char_id: String, mode: String = "WOODEN_YIELD") -> void:
	send_op("C_DUEL_CHALLENGE", {"target_char_id": target_char_id, "mode": mode})

func talk_end(session_id: String) -> void:
	send_op("C_TALK_END", {"session_id": session_id})

func gather_resource(node_hint: String = "") -> void:
	send_op("C_GATHER_RESOURCE", {"node_hint": node_hint})

func send_opus_frame(frame: PackedByteArray) -> void:
	if _voice_ws.get_ready_state() == WebSocketPeer.STATE_OPEN and frame.size() > 0:
		_voice_ws.send(frame)

func _process(_delta: float) -> void:
	_ws.poll()
	var st := _ws.get_ready_state()
	if st == WebSocketPeer.STATE_OPEN:
		_connected = true
		while _ws.get_available_packet_count() > 0:
			var raw := _ws.get_packet().get_string_from_utf8()
			var parsed: Variant = JSON.parse_string(raw)
			if parsed is Dictionary:
				_dispatch(parsed)
	elif st == WebSocketPeer.STATE_CLOSED:
		_connected = false

	if _voice_connected:
		_voice_ws.poll()
		if _voice_ws.get_ready_state() == WebSocketPeer.STATE_OPEN:
			while _voice_ws.get_available_packet_count() > 0:
				voice_audio_frame.emit(_voice_ws.get_packet())

func _dispatch(env: Dictionary) -> void:
	var op: String = str(env.get("op", ""))
	var data: Dictionary = env.get("data", {}) if env.get("data") is Dictionary else {}
	match op:
		"S_AUTH_STATUS":
			auth_status_received.emit(data)
		"S_WELCOME":
			var ch: Dictionary = data.get("character", {})
			if ch.has("id"):
				connect_voice_relay(str(ch["id"]))
			welcome_received.emit(data)
		"S_WORLD_SNAPSHOT":
			snapshot_received.emit(data)
		"S_INVENTORY_SYNC":
			inventory_synced.emit(data)
		"S_SKILLS_SYNC":
			skills_synced.emit(data)
		"S_COMBAT_EVENT":
			combat_event_received.emit(data)
		"S_CORPSE_MENU":
			corpse_menu_received.emit(data)
		"S_LOOT_NOTIFY":
			loot_notified.emit(data)
		"S_ECON_MENU":
			econ_menu_received.emit(data)
		"S_SKILL_UPDATE":
			skill_updated.emit(data)
		"S_DUEL_INVITE":
			duel_invite_received.emit(data)
		"S_TALK_INCOMING":
			talk_incoming.emit(data)
		"S_VOICE_STATE":
			voice_state_changed.emit(data)
		"S_LAW_ALERT":
			law_alert_received.emit(data)
		"S_PERMADEATH":
			permadeath_triggered.emit(data)
		"S_ERROR":
			server_error.emit(data)
