class_name DiegeticHUD
extends CanvasLayer

## Minimalist Diegetic HUD — zero permanent shortcut clutter!
## Displays biological vitals, auto-fading Alt skill peek strip, contextual [G] prompt,
## floating combat/parry/loot/error banners, Request-to-Talk popup, Live Voice badge,
## 4 sleek interactive drawers (Bag/9-Layers/Artifacts, Corpse/Butcher, NPC/Landmarks, Skill Journal),
## and the Permadeath Epitaph Screen.

signal talk_response_chosen(session_id: String, accept: bool)
signal rebirth_requested()
signal modal_state_changed(open: bool)
signal equip_item_requested(item_uuid: String, equip: bool)
signal use_item_requested(item_uuid: String)
signal drop_carcass_requested()
signal corpse_action_requested(corpse_id: String, mode: String)
signal npc_action_requested(npc_id: String, action: String, payload: Dictionary)
signal safe_rest_requested(mode: String, room_or_table_id: String)
signal focus_skills_requested(skill_ids: Array)

var _biome_label: Label
var _economy_pill: Label
var _hp_bar: ProgressBar
var _stamina_bar: ProgressBar
var _energy_bar: ProgressBar
var _hunger_bar: ProgressBar
var _status_line: Label
var _skill_strip: PanelContainer
var _prompt_pill: Label
var _banner_label: Label
var _banner_timer: float = 0.0
var _skill_peek_timer: float = 0.0
var _skill_peek_held: bool = false

var _talk_toast: PanelContainer
var _talk_label: Label
var _pending_talk_session: String = ""
var _voice_badge: Label
var _permadeath_overlay: ColorRect
var _epitaph_label: Label

# Modal Drawers
var _inv_drawer: PanelContainer
var _inv_summary: Label
var _inv_list: VBoxContainer
var _corpse_drawer: PanelContainer
var _corpse_title: Label
var _corpse_list: VBoxContainer
var _active_corpse_id: String = ""
var _econ_drawer: PanelContainer
var _econ_title: Label
var _econ_sub: Label
var _econ_list: VBoxContainer
var _active_npc_id: String = ""
var _skills_drawer: PanelContainer
var _skills_header: Label
var _skills_list: VBoxContainer

var _cached_inventory: Dictionary = {}
var _cached_skills: Dictionary = {}
var _selected_focus: Array[String] = []

func _ready() -> void:
	_build_minimalist_hud()
	_build_modals()

func _process(delta: float) -> void:
	if _banner_timer > 0.0:
		_banner_timer -= delta
		if _banner_timer <= 0.0:
			_banner_label.visible = false
	if not _skill_peek_held and _skill_peek_timer > 0.0:
		_skill_peek_timer -= delta
		if _skill_peek_timer <= 0.0:
			_skill_strip.modulate.a = 0.25

func _panel_style(border_col: Color) -> StyleBoxFlat:
	var st := StyleBoxFlat.new()
	st.bg_color = Color(0.05, 0.07, 0.13, 0.93)
	st.border_color = border_col
	st.set_border_width_all(2)
	st.set_corner_radius_all(10)
	st.set_content_margin_all(14)
	return st

func _build_minimalist_hud() -> void:
	# Top-center compact location & world clock strip
	_biome_label = Label.new()
	_biome_label.text = "Desa Pemula  |  Day 1  10:30  |  CLEAR"
	_biome_label.set_anchors_preset(Control.PRESET_TOP_WIDE)
	_biome_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_biome_label.offset_top = 12.0
	_biome_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	_biome_label.add_theme_constant_override("shadow_outline_size", 4)
	add_child(_biome_label)

	# Top-left Purse/Vault copper telemetry
	_economy_pill = Label.new()
	_economy_pill.text = "Purse: 50 C  |  Bag [I]  |  Skills [K]"
	_economy_pill.set_anchors_preset(Control.PRESET_TOP_LEFT)
	_economy_pill.offset_left = 20.0
	_economy_pill.offset_top = 14.0
	_economy_pill.modulate = Color(0.96, 0.88, 0.56)
	_economy_pill.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	_economy_pill.add_theme_constant_override("shadow_outline_size", 4)
	add_child(_economy_pill)

	# Center-top transient combat/parry/loot notification banner
	_banner_label = Label.new()
	_banner_label.set_anchors_preset(Control.PRESET_TOP_WIDE)
	_banner_label.offset_top = 46.0
	_banner_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.92))
	_banner_label.add_theme_constant_override("shadow_outline_size", 5)
	_banner_label.visible = false
	add_child(_banner_label)

	# Bottom-left sleek biological vitals
	var vitals := VBoxContainer.new()
	vitals.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	vitals.offset_left = 22.0
	vitals.offset_top = -142.0
	vitals.offset_right = 270.0
	vitals.offset_bottom = -18.0
	vitals.add_theme_constant_override("separation", 5)
	add_child(vitals)

	_hp_bar = _make_bar(vitals, Color(0.90, 0.24, 0.26), 100.0)
	_stamina_bar = _make_bar(vitals, Color(0.24, 0.82, 0.44), 100.0)
	_energy_bar = _make_bar(vitals, Color(0.28, 0.70, 0.98), 100.0)
	_hunger_bar = _make_bar(vitals, Color(0.94, 0.68, 0.22), 100.0)

	_status_line = Label.new()
	_status_line.text = "Warmth 100% | Load 0/45 kg"
	_status_line.modulate = Color(0.84, 0.90, 0.96)
	_status_line.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.88))
	vitals.add_child(_status_line)

	# Contextual proximity prompt
	_prompt_pill = Label.new()
	_prompt_pill.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_prompt_pill.offset_left = -260.0
	_prompt_pill.offset_right = 260.0
	_prompt_pill.offset_top = -112.0
	_prompt_pill.offset_bottom = -82.0
	_prompt_pill.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_prompt_pill.modulate = Color(0.98, 0.92, 0.56)
	_prompt_pill.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.92))
	_prompt_pill.add_theme_constant_override("shadow_outline_size", 5)
	_prompt_pill.visible = false
	add_child(_prompt_pill)

	# Auto-fading / [Alt] peek sword-skill bar
	_skill_strip = PanelContainer.new()
	_skill_strip.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_skill_strip.offset_left = -310.0
	_skill_strip.offset_right = 310.0
	_skill_strip.offset_top = -62.0
	_skill_strip.offset_bottom = -18.0
	_skill_strip.add_theme_stylebox_override("panel", _panel_style(Color(0.55, 0.64, 0.82, 0.60)))
	_skill_strip.modulate.a = 0.25
	add_child(_skill_strip)

	var sk_lbl := Label.new()
	sk_lbl.text = "LMB Slash | RMB Parry | Q Slant | E Arc | R Leap | F Vorpal | Space Dodge"
	sk_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sk_lbl.modulate = Color(0.92, 0.95, 1.0)
	_skill_strip.add_child(sk_lbl)

	# Bottom-right subtle Live Voice status indicator
	_voice_badge = Label.new()
	_voice_badge.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	_voice_badge.offset_left = -340.0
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
	_talk_toast.add_theme_stylebox_override("panel", _panel_style(Color(0.32, 0.78, 0.96, 0.90)))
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

	# Solemn Permadeath Epitaph Screen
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

func _build_modals() -> void:
	# 1. Inventory, 9-Layer Outfits, Weapons & Artifacts Drawer [I]
	_inv_drawer = _create_drawer(Vector2(620, 480), Color(0.84, 0.68, 0.34, 0.90), "INVENTORY, 9-LAYER OUTFITS & ARTIFACTS [I]")
	var inv_v := _inv_drawer.get_child(0) as VBoxContainer
	_inv_summary = Label.new()
	_inv_summary.text = "Purse: 0 C | Vault: 0 C | Load: 0 / 45 kg"
	_inv_summary.modulate = Color(0.98, 0.88, 0.56)
	inv_v.add_child(_inv_summary)
	var drop_btn := Button.new()
	drop_btn.text = "Drop Hauled Monster Carcass (If Carrying)"
	drop_btn.pressed.connect(func() -> void: drop_carcass_requested.emit())
	inv_v.add_child(drop_btn)
	_inv_list = _make_scroll_list(inv_v)

	# 2. Corpse Loot / Field Butcher / Carry Whole Drawer [G near drop]
	_corpse_drawer = _create_drawer(Vector2(540, 400), Color(0.95, 0.58, 0.28, 0.90), "CORPSE & DROPS [G]")
	var cp_v := _corpse_drawer.get_child(0) as VBoxContainer
	_corpse_title = Label.new()
	_corpse_title.autowrap_mode = TextServer.AUTOWRAP_WORD
	cp_v.add_child(_corpse_title)
	var cp_btns := HBoxContainer.new()
	cp_v.add_child(cp_btns)
	for act in [["Loot All", "LOOT_ALL"], ["Field Butcher", "FIELD_BUTCHER"], ["Carry Whole", "CARRY_WHOLE"]]:
		var label_txt: String = act[0]
		var mode_txt: String = act[1]
		var b := Button.new()
		b.text = label_txt
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(func() -> void:
			if not _active_corpse_id.is_empty():
				corpse_action_requested.emit(_active_corpse_id, mode_txt)
				close_all_modals()
		)
		cp_btns.add_child(b)
	_corpse_list = _make_scroll_list(cp_v)

	# 3. NPC Merchant / Restaurant / 40-Room Motel / Dojo / Academy / Bounty / Monument Drawer
	_econ_drawer = _create_drawer(Vector2(660, 500), Color(0.38, 0.82, 0.62, 0.90), "VILLAGE INTERACTION [G]")
	var ec_v := _econ_drawer.get_child(0) as VBoxContainer
	_econ_title = Label.new()
	_econ_title.modulate = Color(0.98, 0.90, 0.58)
	ec_v.add_child(_econ_title)
	_econ_sub = Label.new()
	_econ_sub.autowrap_mode = TextServer.AUTOWRAP_WORD
	ec_v.add_child(_econ_sub)
	_econ_list = _make_scroll_list(ec_v)

	# 4. 27-Skill Focus Journal [K]
	_skills_drawer = _create_drawer(Vector2(640, 500), Color(0.42, 0.72, 0.98, 0.90), "27-SKILL CLASSLESS MASTERY JOURNAL [K]")
	var sk_v := _skills_drawer.get_child(0) as VBoxContainer
	_skills_header = Label.new()
	_skills_header.text = "Select up to 3 Focused Skills for 100% XP speed (Unfocused earn 35%)."
	_skills_header.autowrap_mode = TextServer.AUTOWRAP_WORD
	sk_v.add_child(_skills_header)
	var save_foc := Button.new()
	save_foc.text = "Apply Selected 3 Focus Skills"
	save_foc.pressed.connect(func() -> void: focus_skills_requested.emit(_selected_focus.duplicate()))
	sk_v.add_child(save_foc)
	_skills_list = _make_scroll_list(sk_v)

func _create_drawer(sz: Vector2, border_col: Color, header_title: String) -> PanelContainer:
	var p := PanelContainer.new()
	p.set_anchors_preset(Control.PRESET_CENTER)
	p.offset_left = -sz.x * 0.5
	p.offset_right = sz.x * 0.5
	p.offset_top = -sz.y * 0.5
	p.offset_bottom = sz.y * 0.5
	p.add_theme_stylebox_override("panel", _panel_style(border_col))
	p.visible = false
	add_child(p)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 8)
	p.add_child(vbox)

	var top := HBoxContainer.new()
	vbox.add_child(top)
	var lbl := Label.new()
	lbl.text = header_title
	lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lbl.modulate = Color(0.98, 0.88, 0.56)
	top.add_child(lbl)
	var close_btn := Button.new()
	close_btn.text = "Close [X]"
	close_btn.pressed.connect(close_all_modals)
	top.add_child(close_btn)
	return p

func _make_scroll_list(parent: VBoxContainer) -> VBoxContainer:
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	parent.add_child(sc)
	var inner := VBoxContainer.new()
	inner.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	inner.add_theme_constant_override("separation", 6)
	sc.add_child(inner)
	return inner

func _clear_vbox(v: VBoxContainer) -> void:
	for c in v.get_children():
		c.queue_free()

func _make_bar(parent: Control, col: Color, max_v: float) -> ProgressBar:
	var bar := ProgressBar.new()
	bar.max_value = max_v
	bar.value = max_v
	bar.show_percentage = false
	bar.custom_minimum_size = Vector2(226, 13)
	bar.modulate = col
	parent.add_child(bar)
	return bar

func _unhandled_input(event: InputEvent) -> void:
	if _talk_toast.visible and not _pending_talk_session.is_empty():
		if event.is_action_pressed("talk_accept"):
			_respond_talk(true)
		elif event.is_action_pressed("talk_decline"):
			_respond_talk(false)
	if is_modal_open() and event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		close_all_modals()

func _respond_talk(accept: bool) -> void:
	if _pending_talk_session.is_empty():
		return
	var sid := _pending_talk_session
	_pending_talk_session = ""
	_talk_toast.visible = false
	talk_response_chosen.emit(sid, accept)

func is_modal_open() -> bool:
	return _inv_drawer.visible or _corpse_drawer.visible or _econ_drawer.visible or _skills_drawer.visible

func close_all_modals() -> void:
	_inv_drawer.visible = false
	_corpse_drawer.visible = false
	_econ_drawer.visible = false
	_skills_drawer.visible = false
	modal_state_changed.emit(false)

func toggle_inventory() -> void:
	var want := not _inv_drawer.visible
	close_all_modals()
	_inv_drawer.visible = want
	if want and not _cached_inventory.is_empty():
		update_inventory(_cached_inventory)
	modal_state_changed.emit(is_modal_open())

func toggle_skills() -> void:
	var want := not _skills_drawer.visible
	close_all_modals()
	_skills_drawer.visible = want
	if want and not _cached_skills.is_empty():
		update_skills(_cached_skills)
	modal_state_changed.emit(is_modal_open())

func set_skill_peek(active: bool) -> void:
	_skill_peek_held = active
	if active:
		_skill_strip.modulate.a = 0.96
	else:
		_skill_peek_timer = 1.6

func flash_skill_bar() -> void:
	_skill_strip.modulate.a = 0.96
	_skill_peek_timer = 2.4

func set_prompt(text: String) -> void:
	_prompt_pill.visible = not text.is_empty()
	_prompt_pill.text = text

func show_banner(text: String, col: Color = Color(0.98, 0.90, 0.56)) -> void:
	_banner_label.text = text
	_banner_label.modulate = col
	_banner_label.visible = true
	_banner_timer = 3.8

func update_vitals(self_state: Dictionary, biome_name: String, clock_info: Dictionary) -> void:
	_hp_bar.max_value = float(self_state.get("max_hp", 100.0))
	_hp_bar.value = float(self_state.get("hp", 100.0))
	_stamina_bar.max_value = float(self_state.get("max_stamina", 100.0))
	_stamina_bar.value = float(self_state.get("stamina", 100.0))
	_energy_bar.value = float(self_state.get("energy", 100.0))
	_hunger_bar.value = float(self_state.get("hunger", 100.0))
	var warmth: float = float(self_state.get("warmth", 100.0))
	var bleed: float = float(self_state.get("bleed", 0.0))
	var carry: float = float(self_state.get("carry_kg", 0.0))
	var bleed_tag := (" | BLEEDING %.1f/s" % bleed) if bleed > 0.05 else ""
	_status_line.text = "Warmth %.0f%% | Load %.1f kg%s" % [warmth, carry, bleed_tag]

	var day: int = int(clock_info.get("day", 1))
	var hour: float = float(clock_info.get("hour", 6.5))
	var hh: int = int(floor(hour))
	var mm: int = int((hour - float(hh)) * 60.0)
	var weather: String = str(clock_info.get("weather", "CLEAR"))
	_biome_label.text = "%s  |  Day %d  %02d:%02d  |  %s" % [biome_name, day, hh, mm, weather]

func update_inventory(data: Dictionary) -> void:
	_cached_inventory = data
	var purse: int = int(data.get("purse_copper", 0))
	var vault: int = int(data.get("vault_copper", 0))
	var carry: float = float(data.get("carry_kg", 0.0))
	var max_c: float = float(data.get("max_carry_kg", 45.0))
	_economy_pill.text = "Purse: %d C  |  Bag [I]  |  Skills [K]" % purse
	_inv_summary.text = "Purse: %d C  |  Motel Vault: %d C  |  Weight: %.1f / %.1f kg" % [purse, vault, carry, max_c]

	if not _inv_drawer.visible:
		return
	_clear_vbox(_inv_list)
	var equip: Dictionary = data.get("equipment", {})
	var eq_lbl := Label.new()
	var parts: Array[String] = []
	for slot in ["PRIMARY_WEAPON", "SECONDARY_WEAPON", "ARTIFACT", "UNDER_TUNIC", "TROUSERS", "BOOTS", "CHEST_ARMOR", "CLOAK", "GLOVES", "BELT_SCABBARD", "BACKPACK"]:
		if equip.has(slot) and not str(equip[slot]).is_empty():
			parts.append("%s: %s" % [slot, str(equip[slot])])
	eq_lbl.text = "Equipped: " + (", ".join(parts) if parts.size() > 0 else "Unarmed Citizen")
	eq_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD
	eq_lbl.modulate = Color(0.68, 0.94, 0.78)
	_inv_list.add_child(eq_lbl)

	var items: Array = data.get("items", [])
	for it in items:
		if not (it is Dictionary):
			continue
		var uid: String = str(it.get("item_uuid", ""))
		var nm: String = str(it.get("name", it.get("template_id", "Item")))
		var cat: String = str(it.get("category", ""))
		var container: String = str(it.get("container_type", "PLAYER_BAG"))
		var qty: int = int(it.get("quantity", 1))
		var row := HBoxContainer.new()
		var lbl := Label.new()
		lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var equipped := container == "PLAYER_EQUIP"
		lbl.text = "%s%s (x%d, %.1f kg)" % [("[EQ] " if equipped else ""), nm, qty, float(it.get("weight_kg", 0.5))]
		row.add_child(lbl)
		if cat in ["WEAPON", "ARMOR", "ARTIFACT", "BACKPACK", "OUTFIT"]:
			var b := Button.new()
			b.text = "Unequip" if equipped else "Equip"
			b.pressed.connect(func() -> void: equip_item_requested.emit(uid, not equipped))
			row.add_child(b)
		elif cat in ["FOOD", "CONSUMABLE", "MEDICINE", "POTION"]:
			var ub := Button.new()
			ub.text = "Consume/Use"
			ub.pressed.connect(func() -> void: use_item_requested.emit(uid))
			row.add_child(ub)
		_inv_list.add_child(row)

func open_corpse_menu(data: Dictionary) -> void:
	close_all_modals()
	_active_corpse_id = str(data.get("corpse_id", ""))
	_corpse_title.text = "%s (%s) | %.1f kg | Freshness %.0f%% | Coins: %d C" % [
		str(data.get("species_name", "Corpse")),
		str(data.get("source_type", "MONSTER")),
		float(data.get("weight_kg", 0.0)),
		float(data.get("freshness", 100.0)),
		int(data.get("coins_copper", 0)),
	]
	_clear_vbox(_corpse_list)
	var drops: Array = data.get("drops", [])
	if drops.is_empty():
		var empty_lbl := Label.new()
		empty_lbl.text = "No loose items left. You may Field Butcher or Haul Whole Carcass to Butcher."
		empty_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD
		_corpse_list.add_child(empty_lbl)
	else:
		for d in drops:
			if d is Dictionary and not bool(d.get("claimed", false)):
				var l := Label.new()
				l.text = "• %s x%d (%s)" % [str(d.get("name", d.get("template_id", ""))), int(d.get("qty", 1)), str(d.get("category", ""))]
				_corpse_list.add_child(l)
	_corpse_drawer.visible = true
	modal_state_changed.emit(true)

func open_econ_menu(data: Dictionary) -> void:
	close_all_modals()
	_active_npc_id = str(data.get("npc_id", ""))
	var shop_type: String = str(data.get("shop_type", ""))
	_econ_title.text = "%s  (%s)" % [str(data.get("npc_name", "Merchant")), shop_type]
	_econ_sub.text = "Resident Wallet: %d Copper" % int(data.get("npc_wallet_copper", 0))
	_clear_vbox(_econ_list)

	if shop_type == "MONUMENT":
		_econ_sub.text = "Honoring Fallen Heroes — True Permadeath Memorial"
		for f in data.get("fallen", []):
			if f is Dictionary:
				var l := Label.new()
				l.text = "#%d %s (%s) — %s (%.1fd)" % [int(f.get("monument_id", 0)), str(f.get("char_name", "")), str(f.get("highest_title", "")), str(f.get("cause_of_death", "")), float(f.get("days_survived", 0.0))]
				l.autowrap_mode = TextServer.AUTOWRAP_WORD
				_econ_list.add_child(l)
	elif shop_type == "BOUNTIES":
		_econ_sub.text = "Witnessed Orange Aggressors & Exiled Red PK Bounties"
		var b_arr: Array = data.get("bounties", [])
		if b_arr.is_empty():
			var l := Label.new()
			l.text = "Desa Pemula is peaceful today — zero active criminal bounties."
			_econ_list.add_child(l)
		for b in b_arr:
			if b is Dictionary:
				var l := Label.new()
				l.text = "[%s] %s — Bounty: %d C" % [str(b.get("flag", "")), str(b.get("name", b.get("char_id", ""))), int(b.get("bounty_copper", 0))]
				_econ_list.add_child(l)
	elif shop_type == "MOTEL":
		_econ_sub.text = "Rent a private locked room before Safe Sleep (Logout) — Standard 100C/d, Deluxe 250C/d"
		for rm in data.get("rooms", []):
			if rm is Dictionary:
				var rnum: int = int(rm.get("room_number", 1))
				var occ := bool(rm.get("occupied", false))
				var mine := bool(rm.get("is_mine", false))
				var rate: int = int(rm.get("daily_rate_copper", 100))
				var tier: String = str(rm.get("tier", "STANDARD"))
				var row := HBoxContainer.new()
				var rl := Label.new()
				rl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
				rl.text = "Room #%d [%s] — %s" % [rnum, tier, ("YOUR LEASE" if mine else ("Occupied" if occ else "Available (%d C/day)" % rate))]
				row.add_child(rl)
				if mine:
					var sb := Button.new()
					sb.text = "Safe Sleep Here"
					sb.pressed.connect(func() -> void: safe_rest_requested.emit("MOTEL_SLEEP", str(rnum)))
					row.add_child(sb)
				elif not occ:
					var rb := Button.new()
					rb.text = "Rent 1d (%d C)" % rate
					rb.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "RENT_MOTEL", {"room_number": rnum, "days": 1}))
					row.add_child(rb)
				_econ_list.add_child(row)
	else:
		# Action shortcuts for Restaurant, Academy, Dojo, Butcher & Mint!
		if shop_type == "RESTAURANT":
			var sr := Button.new()
			sr.text = "Sit & Take Safe Short Rest (Recovers Energy + Protected)"
			sr.pressed.connect(func() -> void: safe_rest_requested.emit("RESTAURANT_BREAK", "REST_TABLE_01"))
			_econ_list.add_child(sr)
		elif shop_type == "ACADEMY":
			for sk in ["appraisal", "herbalism", "alchemy", "first_aid"]:
				var sid: String = sk
				var sb := Button.new()
				sb.text = "Attend Safe Academy Seminar: %s (15 Copper)" % sid.capitalize()
				sb.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "SEMINAR", {"skill_id": sid}))
				_econ_list.add_child(sb)
		elif shop_type == "DOJO":
			for sk in ["one_handed_sword", "parry_poise", "two_handed_sword", "spear", "dagger", "bow_archery", "shield_guard"]:
				var sid: String = sk
				var sb := Button.new()
				sb.text = "Wooden Dojo Drill: %s (12 Copper, Safe up to Lv 25)" % sid.capitalize()
				sb.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "DOJO_DRILL", {"skill_id": sid}))
				_econ_list.add_child(sb)
		elif shop_type == "BUTCHER" and not str(data.get("carried_corpse", "")).is_empty():
			var sc := Button.new()
			sc.text = "Sell Hauled Whole Carcass to Butcher"
			sc.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "SELL_CARCASS", {}))
			_econ_list.add_child(sc)

		var rec_arr: Array = data.get("recipes", [])
		if not rec_arr.is_empty():
			var rhdr := Label.new()
			rhdr.text = "--- Artisan Crafting Blueprints ---"
			rhdr.modulate = Color(0.98, 0.86, 0.46)
			_econ_list.add_child(rhdr)
			for rec in rec_arr:
				if not (rec is Dictionary):
					continue
				var rid: String = str(rec.get("recipe_id", ""))
				var oname: String = str(rec.get("output_name", rid))
				var fee: int = int(rec.get("fee_copper", 0))
				var ing_parts: Array[String] = []
				for ing in rec.get("inputs", []):
					if ing is Dictionary:
						ing_parts.append("%dx %s" % [int(ing.get("qty", 1)), str(ing.get("name", ing.get("template_id", "")))])
				var rrow := HBoxContainer.new()
				var rlbl := Label.new()
				rlbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
				rlbl.text = "%s [%s]" % [oname, ", ".join(ing_parts)]
				rrow.add_child(rlbl)
				var cb := Button.new()
				cb.text = "Craft (%d C)" % fee
				cb.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "CRAFT", {"recipe_id": rid}))
				rrow.add_child(cb)
				_econ_list.add_child(rrow)

		for it in data.get("items", []):
			if not (it is Dictionary):
				continue
			var tid: String = str(it.get("template_id", ""))
			var row := HBoxContainer.new()
			var rl := Label.new()
			rl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			rl.text = "%s [%d left] — %d Copper" % [str(it.get("name", tid)), int(it.get("stock", 0)), int(it.get("price_copper", 0))]
			row.add_child(rl)
			var bb := Button.new()
			bb.text = "Buy"
			bb.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "BUY", {"template_id": tid}))
			row.add_child(bb)
			_econ_list.add_child(row)

		# Let player also sell/mint their own bag items cleanly
		if shop_type in ["BLACKSMITH", "MARKET_VENDOR", "TANNER_TAILOR", "ALCHEMIST_HEALER", "VILLAGE_CHIEF", "BUTCHER", "CARPENTER", "MILLER_BAKER"]:
			var sl_hdr := Label.new()
			sl_hdr.text = "--- Your Bag Items to Sell / Mint ---"
			sl_hdr.modulate = Color(0.75, 0.88, 0.98)
			_econ_list.add_child(sl_hdr)
			for my_it in _cached_inventory.get("items", []):
				if not (my_it is Dictionary) or str(my_it.get("container_type", "")) == "PLAYER_EQUIP":
					continue
				var my_uid: String = str(my_it.get("item_uuid", ""))
				var my_cat: String = str(my_it.get("category", ""))
				var srow := HBoxContainer.new()
				var slbl := Label.new()
				slbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
				slbl.text = "%s x%d" % [str(my_it.get("name", "")), int(my_it.get("quantity", 1))]
				srow.add_child(slbl)
				if my_cat == "ORE" and shop_type in ["VILLAGE_CHIEF", "BLACKSMITH"]:
					var mb := Button.new()
					mb.text = "Mint Ore"
					mb.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "MINT_ORE", {"item_uuid": my_uid}))
					srow.add_child(mb)
				var sbtn := Button.new()
				sbtn.text = "Sell"
				sbtn.pressed.connect(func() -> void: npc_action_requested.emit(_active_npc_id, "SELL_ITEM", {"item_uuid": my_uid}))
				srow.add_child(sbtn)
				_econ_list.add_child(srow)

	_econ_drawer.visible = true
	modal_state_changed.emit(true)

func update_skills(data: Dictionary) -> void:
	_cached_skills = data
	_selected_focus.clear()
	for f in data.get("focus_ids", []):
		_selected_focus.append(str(f))
	var uniq: Array = data.get("unique_skills", [])
	var uniq_txt := (" | Unique Meta: " + ", ".join(uniq)) if not uniq.is_empty() else ""
	_skills_header.text = "Focus (max 3 = 100% XP): %s%s" % [", ".join(_selected_focus), uniq_txt]
	if not _skills_drawer.visible:
		return
	_clear_vbox(_skills_list)
	var rows: Array = data.get("skills", [])
	rows.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return str(a.get("discipline", "")) + str(a.get("name", "")) < str(b.get("discipline", "")) + str(b.get("name", ""))
	)
	for sk in rows:
		if not (sk is Dictionary):
			continue
		var sid: String = str(sk.get("skill_id", ""))
		var is_f: bool = _selected_focus.has(sid)
		var row := HBoxContainer.new()
		var lbl := Label.new()
		lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lbl.text = "[%s] %s — Lv %d (%s | %.0f/%.0f XP)" % [str(sk.get("discipline", "")), str(sk.get("name", sid)), int(sk.get("level", 0)), str(sk.get("mastery_tier", "Novice")), float(sk.get("xp", 0.0)), float(sk.get("xp_next", 100.0))]
		row.add_child(lbl)
		var fbtn := Button.new()
		fbtn.text = "★ Focused" if is_f else "Set Focus"
		fbtn.pressed.connect(func() -> void:
			if _selected_focus.has(sid):
				_selected_focus.erase(sid)
			else:
				if _selected_focus.size() >= 3:
					_selected_focus.pop_front()
				_selected_focus.append(sid)
			update_skills(_cached_skills)
		)
		row.add_child(fbtn)
		_skills_list.add_child(row)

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
	close_all_modals()
	var cause: String = str(epitaph.get("cause_of_death", "Fell in the frontier"))
	var days: float = float(epitaph.get("days_survived", 0.0))
	var mon_id: int = int(epitaph.get("monument_id", 0))
	_epitaph_label.text = "Cause: %s\nSurvived: %.1f In-Game Days\nInscribed at Hall of the Fallen (#%d)" % [cause, days, mon_id]
	_permadeath_overlay.visible = true
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
