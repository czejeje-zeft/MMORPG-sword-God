class_name DiegeticHUD
extends CanvasLayer

## Minimalist Diegetic HUD — zero permanent shortcut clutter!
## Displays clean biological meters, top-right Request-to-Talk toast ([Y]/[N]),
## pulsing red-amber COMBAT MIC LIVE badge, and Permadeath Epitaph Screen.

signal talk_response_chosen(session_id: String, accept: bool)
signal rebirth_requested()

var _biome_label: Label
var _hp_bar: ProgressBar
var _stamina_bar: ProgressBar
var _energy_bar: ProgressBar
var _hunger_bar: ProgressBar
var _talk_toast: PanelContainer
var _talk_label: Label
var _pending_talk_session: String = ""
var _voice_badge: Label
var _permadeath_overlay: ColorRect
var _epitaph_label: Label

func _ready() -> void:
	_build_minimalist_hud()

func _build_minimalist_hud() -> void:
	# Top-center compact location & world clock strip
	_biome_label = Label.new()
	_biome_label.text = "Desa Pemula  |  Day 1  10:30  |  CLEAR"
	_biome_label.set_anchors_preset(Control.PRESET_TOP_WIDE)
	_biome_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_biome_label.offset_top = 14.0
	_biome_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	_biome_label.add_theme_constant_override("shadow_outline_size", 4)
	add_child(_biome_label)

	# Bottom-left sleek biological vitals (no permanent keybind walls)
	var vitals := VBoxContainer.new()
	vitals.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	vitals.offset_left = 22.0
	vitals.offset_top = -126.0
	vitals.offset_right = 262.0
	vitals.offset_bottom = -20.0
	vitals.add_theme_constant_override("separation", 6)
	add_child(vitals)

	_hp_bar = _make_bar(vitals, Color(0.90, 0.24, 0.26), 100.0)
	_stamina_bar = _make_bar(vitals, Color(0.24, 0.82, 0.44), 100.0)
	_energy_bar = _make_bar(vitals, Color(0.28, 0.70, 0.98), 100.0)
	_hunger_bar = _make_bar(vitals, Color(0.94, 0.68, 0.22), 100.0)

	# Bottom-right subtle Live Voice status indicator (cyan social / pulsing red COMBAT HOT-MIC)
	_voice_badge = Label.new()
	_voice_badge.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	_voice_badge.offset_left = -320.0
	_voice_badge.offset_top = -54.0
	_voice_badge.offset_right = -24.0
	_voice_badge.offset_bottom = -20.0
	_voice_badge.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_voice_badge.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.90))
	_voice_badge.add_theme_constant_override("shadow_outline_size", 5)
	_voice_badge.visible = false
	add_child(_voice_badge)

	# Top-right Universal Open-World "Request to Talk / Join Table" Toast Popup
	_talk_toast = PanelContainer.new()
	_talk_toast.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_talk_toast.offset_left = -380.0
	_talk_toast.offset_top = 52.0
	_talk_toast.offset_right = -22.0
	_talk_toast.offset_bottom = 148.0
	var toast_style := StyleBoxFlat.new()
	toast_style.bg_color = Color(0.06, 0.09, 0.16, 0.92)
	toast_style.border_color = Color(0.32, 0.78, 0.96, 0.90)
	toast_style.set_border_width_all(2)
	toast_style.set_corner_radius_all(10)
	toast_style.set_content_margin_all(14)
	_talk_toast.add_theme_stylebox_override("panel", toast_style)
	_talk_toast.visible = false
	add_child(_talk_toast)

	var tvbox := VBoxContainer.new()
	_talk_toast.add_child(tvbox)
	_talk_label = Label.new()
	_talk_label.autowrap_mode = TextServer.AUTOWRAP_WORD
	tvbox.add_child(_talk_label)

	var thbox := HBoxContainer.new()
	tvbox.add_child(thbox)
	var acc_btn := Button.new()
	acc_btn.text = "[Y] Accept"
	acc_btn.pressed.connect(func() -> void: _respond_talk(true))
	thbox.add_child(acc_btn)
	var dec_btn := Button.new()
	dec_btn.text = "[N] Decline"
	dec_btn.pressed.connect(func() -> void: _respond_talk(false))
	thbox.add_child(dec_btn)

	# Solemn Permadeath Epitaph Screen (hidden until HP == 0)
	_permadeath_overlay = ColorRect.new()
	_permadeath_overlay.color = Color(0.03, 0.02, 0.04, 0.94)
	_permadeath_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_permadeath_overlay.visible = false
	add_child(_permadeath_overlay)

	var pvbox := VBoxContainer.new()
	pvbox.set_anchors_preset(Control.PRESET_CENTER)
	pvbox.offset_left = -260.0
	pvbox.offset_top = -120.0
	pvbox.offset_right = 260.0
	pvbox.offset_bottom = 120.0
	pvbox.add_theme_constant_override("separation", 16)
	_permadeath_overlay.add_child(pvbox)

	var ptitle := Label.new()
	ptitle.text = "YOU HAVE FALLEN — TRUE PERMADEATH"
	ptitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ptitle.modulate = Color(0.95, 0.22, 0.24)
	pvbox.add_child(ptitle)

	_epitaph_label = Label.new()
	_epitaph_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_epitaph_label.autowrap_mode = TextServer.AUTOWRAP_WORD
	pvbox.add_child(_epitaph_label)

	var reborn_btn := Button.new()
	reborn_btn.text = "Begin New Life (One-Time Character Creation)"
	reborn_btn.pressed.connect(func() -> void:
		_permadeath_overlay.visible = false
		rebirth_requested.emit()
	)
	pvbox.add_child(reborn_btn)

func _make_bar(parent: Control, col: Color, max_v: float) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.max_value = max_v
	bar.value = max_v
	bar.show_percentage = false
	bar.custom_minimum_size = Vector2(220, 14)
	bar.modulate = col
	parent.add_child(bar)
	return bar

func _unhandled_input(event: InputEvent) -> void:
	if _talk_toast.visible and not _pending_talk_session.is_empty():
		if event.is_action_pressed("talk_accept"):
			_respond_talk(true)
		elif event.is_action_pressed("talk_decline"):
			_respond_talk(false)

func _respond_talk(accept: bool) -> void:
	if _pending_talk_session.is_empty():
		return
	var sid := _pending_talk_session
	_pending_talk_session = ""
	_talk_toast.visible = false
	talk_response_chosen.emit(sid, accept)

func update_vitals(self_state: Dictionary, biome_name: String, clock_info: Dictionary) -> void:
	_hp_bar.value = float(self_state.get("hp", 100.0))
	_stamina_bar.value = float(self_state.get("stamina", 100.0))
	_energy_bar.value = float(self_state.get("energy", 100.0))
	_hunger_bar.value = float(self_state.get("hunger", 100.0))
	var day: int = int(clock_info.get("day", 1))
	var hour: float = float(clock_info.get("hour", 6.5))
	var hh: int = int(floor(hour))
	var mm: int = int((hour - float(hh)) * 60.0)
	var weather: String = str(clock_info.get("weather", "CLEAR"))
	_biome_label.text = "%s  |  Day %d  %02d:%02d  |  %s" % [biome_name, day, hh, mm, weather]

func show_talk_request(req: Dictionary) -> void:
	_pending_talk_session = str(req.get("session_id", ""))
	var from_name: String = str(req.get("from_name", "Traveler"))
	var ctx_kind: String = str(req.get("context", "OPEN_WORLD"))
	if ctx_kind == "RESTAURANT_TABLE":
		_talk_label.text = "%s approaches your table and wants to sit & talk." % from_name
	else:
		_talk_label.text = "%s wants to talk with you live." % from_name
	_talk_toast.visible = true

func update_voice_badge(channel: Dictionary) -> void:
	var mode: String = str(channel.get("mode", ""))
	if mode.is_empty():
		_voice_badge.visible = false
		return
	_voice_badge.visible = true
	match mode:
		"COMBAT_HOT_MIC":
			_voice_badge.text = "[MIC LIVE] PvP / 1v1 COMBAT VOICE"
			_voice_badge.modulate = Color(1.0, 0.28, 0.20)
		"PARTY":
			_voice_badge.text = "[MIC] Party Voice Active"
			_voice_badge.modulate = Color(0.32, 0.84, 1.0)
		_:
			_voice_badge.text = "[MIC] Live Conversation Active"
			_voice_badge.modulate = Color(0.36, 0.92, 0.62)

func show_permadeath(epitaph: Dictionary) -> void:
	var cause: String = str(epitaph.get("cause_of_death", "Fell in the frontier"))
	var days: float = float(epitaph.get("days_survived", 0.0))
	var mon_id: int = int(epitaph.get("monument_id", 0))
	_epitaph_label.text = "Cause: %s\nSurvived: %.1f In-Game Days\nInscribed at Hall of the Fallen (#%d)" % [cause, days, mon_id]
	_permadeath_overlay.visible = true
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
