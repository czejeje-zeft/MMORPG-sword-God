class_name CharacterCreatorUI
extends CanvasLayer

## Sleek One-Time Character Creation Studio docked cleanly on the right side
## so you see your live 3D anime-fantasy avatar standing in sunlit Desa Pemula!

signal character_submitted(payload: Dictionary)

var _panel: PanelContainer
var _name_input: LineEdit
var _trait_opt: OptionButton
var _hair_opt: OptionButton
var _height_slider: HSlider
var _height_label: Label
var _birthmark_opt: OptionButton
var _submit_btn: Button

const INNATE_TRAITS: Array[String] = [
	"KEEN_EYE",
	"IRON_LUNGS",
	"STEADY_HANDS",
	"NIGHT_SIGHT",
	"SILVER_TONGUE",
	"BROAD_SHOULDERS",
]

const HAIR_COLORS: Array[String] = [
	"#181a24",
	"#3b2416",
	"#c8a258",
	"#8f2626",
	"#d6dce8",
]

const BIRTHMARKS: Array[String] = [
	"None",
	"Left Brow Scar",
	"Cheek Freckles",
	"Heterochromia",
	"Silver Lock",
]

func _ready() -> void:
	_build_ui()

func _build_ui() -> void:
	# Right-docked glass panel leaving the sunlit 3D village & avatar unobstructed on the left!
	_panel = PanelContainer.new()
	_panel.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	_panel.offset_left = -450.0
	_panel.offset_right = -36.0
	_panel.offset_top = -245.0
	_panel.offset_bottom = 245.0

	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.06, 0.08, 0.14, 0.88)
	style.border_color = Color(0.84, 0.68, 0.34, 0.85)
	style.set_border_width_all(2)
	style.set_corner_radius_all(12)
	style.set_content_margin_all(22)
	_panel.add_theme_stylebox_override("panel", style)
	add_child(_panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 12)
	_panel.add_child(vbox)

	var title := Label.new()
	title.text = "SWORD GOD ONLINE  |  CHARACTER BIRTH"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.modulate = Color(0.98, 0.86, 0.56)
	vbox.add_child(title)

	var warn := Label.new()
	warn.text = "One-time permanent identity. Only outfits & weapons change in-world. Death is permanent."
	warn.autowrap_mode = TextServer.AUTOWRAP_WORD
	warn.modulate = Color(0.82, 0.86, 0.94)
	vbox.add_child(warn)

	_name_input = LineEdit.new()
	_name_input.placeholder_text = "Enter Unique Citizen Name..."
	vbox.add_child(_name_input)

	_trait_opt = OptionButton.new()
	for tr in INNATE_TRAITS:
		_trait_opt.add_item("Innate Trait: " + tr)
	vbox.add_child(_trait_opt)

	_hair_opt = OptionButton.new()
	for idx in range(HAIR_COLORS.size()):
		_hair_opt.add_item("Hair Tone #%d (%s)" % [idx + 1, HAIR_COLORS[idx]])
	vbox.add_child(_hair_opt)

	_birthmark_opt = OptionButton.new()
	for bm in BIRTHMARKS:
		_birthmark_opt.add_item("Distinctive Mark: " + bm)
	vbox.add_child(_birthmark_opt)

	_height_label = Label.new()
	_height_label.text = "Height: 174 cm"
	vbox.add_child(_height_label)

	_height_slider = HSlider.new()
	_height_slider.min_value = 155.0
	_height_slider.max_value = 195.0
	_height_slider.value = 174.0
	_height_slider.value_changed.connect(func(v: float) -> void: _height_label.text = "Height: %d cm" % int(v))
	vbox.add_child(_height_slider)

	_submit_btn = Button.new()
	_submit_btn.text = "Enter Desa Pemula (Lock Identity Forever)"
	_submit_btn.custom_minimum_size = Vector2(0, 42)
	_submit_btn.pressed.connect(_on_submit)
	vbox.add_child(_submit_btn)

func _on_submit() -> void:
	var cname: String = _name_input.text.strip_edges()
	if cname.is_empty():
		cname = "Wanderer_%d" % (randi() % 9000 + 1000)
	var payload: Dictionary = {
		"username": cname.to_lower(),
		"name": cname,
		"innate_trait": INNATE_TRAITS[_trait_opt.selected],
		"voice_profile": "voice_a",
		"appearance": {
			"face_preset": "anime_01",
			"eye_color": "#2b6cd4",
			"hair_style": "layered_01",
			"hair_color": HAIR_COLORS[_hair_opt.selected],
			"skin_tone": "#f2d1be",
			"height_cm": _height_slider.value,
			"build": "Balanced",
			"birthmark": BIRTHMARKS[_birthmark_opt.selected],
		},
	}
	character_submitted.emit(payload)
	visible = false
