class_name NetworkClient
extends Node

## Live Godot 4.3+ WebSocket Client for Sword God Online (v2) Go Authoritative Server.
## Manages both gameplay control (/ws) and IP-safe Opus audio relay (/voice).

signal welcome_received(data: Dictionary)
signal snapshot_received(data: Dictionary)
signal talk_incoming(req: Dictionary)
signal voice_state_changed(channel: Dictionary)
signal law_alert_received(alert: Dictionary)
signal permadeath_triggered(epitaph: Dictionary)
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
		"S_WELCOME":
			var ch: Dictionary = data.get("character", {})
			if ch.has("id"):
				connect_voice_relay(str(ch["id"]))
			welcome_received.emit(data)
		"S_WORLD_SNAPSHOT":
			snapshot_received.emit(data)
		"S_TALK_INCOMING":
			talk_incoming.emit(data)
		"S_VOICE_STATE":
			voice_state_changed.emit(data)
		"S_LAW_ALERT":
			law_alert_received.emit(data)
		"S_PERMADEATH":
			permadeath_triggered.emit(data)
