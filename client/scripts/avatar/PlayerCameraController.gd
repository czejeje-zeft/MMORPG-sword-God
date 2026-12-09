class_name PlayerCameraController
extends CharacterBody3D

## 360-Degree Eye-Aligned Third-Person (TPP) + True First-Person (FPP) Controller.
## Press V to toggle TPP <-> FPP seamlessly. Avatar gaze & WASD always align cleanly to mouse look.

signal move_input_ready(dir_x: float, dir_z: float, yaw: float, sprint: bool)
signal combat_action_triggered(action: String, skill_id: String, yaw: float)
signal interact_requested()
signal talk_requested()
signal duel_requested()
signal inventory_toggled()
signal skills_toggled()
signal skill_bar_peek_changed(active: bool)

@export var mouse_sensitivity: float = 0.0024
@export var walk_speed: float = 4.8
@export var sprint_speed: float = 7.6

var is_fpp: bool = false
var is_seated: bool = false
var controls_locked: bool = false
var _yaw: float = 0.0
var _pitch: float = -0.18
var _avatar: CharacterAvatar
var _cam_pivot: Node3D
var _spring_arm: SpringArm3D
var _camera: Camera3D
var _fpp_viewmodel: Node3D
var _fpp_sword: Node3D
var _last_fpp_weapon_id: String = "__init__"

func _ready() -> void:
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.36
	cap.height = 1.75
	col.shape = cap
	col.position = Vector3(0.0, 0.9, 0.0)
	add_child(col)

	_avatar = CharacterAvatar.new()
	add_child(_avatar)

	_cam_pivot = Node3D.new()
	_cam_pivot.position = Vector3(0.0, 1.62, 0.0) # Exact avatar eye level
	add_child(_cam_pivot)

	_spring_arm = SpringArm3D.new()
	_spring_arm.spring_length = 4.2
	_spring_arm.margin = 0.25
	_cam_pivot.add_child(_spring_arm)

	_camera = Camera3D.new()
	_camera.fov = 72.0
	_camera.far = 3600.0
	_camera.current = true
	_spring_arm.add_child(_camera)

	# Detailed 3D FPP Forged Medieval Weapon Viewmodel (visible only in True FPP mode)
	_fpp_viewmodel = Node3D.new()
	_fpp_viewmodel.visible = false
	_camera.add_child(_fpp_viewmodel)

	_fpp_sword = Node3D.new()
	_fpp_sword.position = Vector3(0.40, -0.58, -0.64)
	_fpp_sword.rotation_degrees = Vector3(-18.0, -24.0, -14.0)
	_fpp_viewmodel.add_child(_fpp_sword)
	update_fpp_weapon("")

	position = Vector3(0.0, WorldHeight.surface_height_at(0.0, -26.0), -26.0)
	_yaw = PI
	_pitch = -0.14
	_cam_pivot.rotation = Vector3(_pitch, _yaw, 0.0)
	_avatar.rotation.y = _yaw

func avatar() -> CharacterAvatar:
	return _avatar

func update_fpp_weapon(weapon_id: String) -> void:
	if _fpp_sword == null or weapon_id == _last_fpp_weapon_id:
		return
	_last_fpp_weapon_id = weapon_id
	for ch in _fpp_sword.get_children():
		ch.queue_free()
	if weapon_id.contains("bow"):
		var bow_mi := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = 0.02
		cm.bottom_radius = 0.02
		cm.height = 0.95
		bow_mi.mesh = cm
		var bm := StandardMaterial3D.new()
		bm.albedo_color = Color(0.48, 0.28, 0.14)
		bow_mi.material_override = bm
		_fpp_sword.add_child(bow_mi)
	elif weapon_id.contains("spear"):
		var shaft := MeshInstance3D.new()
		var scm := CylinderMesh.new()
		scm.top_radius = 0.018
		scm.bottom_radius = 0.018
		scm.height = 1.45
		shaft.mesh = scm
		var sm := StandardMaterial3D.new()
		sm.albedo_color = Color(0.44, 0.28, 0.18)
		shaft.material_override = sm
		_fpp_sword.add_child(shaft)
		var tip := MeshInstance3D.new()
		var tcm := CylinderMesh.new()
		tcm.top_radius = 0.004
		tcm.bottom_radius = 0.042
		tcm.height = 0.26
		tip.mesh = tcm
		tip.position = Vector3(0.0, 0.82, 0.0)
		var tm := StandardMaterial3D.new()
		tm.albedo_color = Color(0.84, 0.88, 0.96)
		tm.metallic = 0.85
		tm.roughness = 0.22
		tip.material_override = tm
		_fpp_sword.add_child(tip)
	elif weapon_id.contains("wooden"):
		var wmi := MeshInstance3D.new()
		var wbox := BoxMesh.new()
		wbox.size = Vector3(0.055, 0.92, 0.032)
		wmi.mesh = wbox
		var wmat := StandardMaterial3D.new()
		wmat.albedo_color = Color(0.68, 0.48, 0.28)
		wmat.roughness = 0.85
		wmi.material_override = wmat
		_fpp_sword.add_child(wmi)
	else:
		var scale_h := 1.32 if (weapon_id.contains("greatsword") or weapon_id.contains("cleaver")) else (0.58 if weapon_id.contains("dagger") else 1.15)
		ModelLibrary.spawn_normalized("sword_longsword", scale_h, _fpp_sword, Vector3.ZERO, 0.0)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED and not controls_locked:
		_yaw -= event.relative.x * mouse_sensitivity
		_pitch = clampf(_pitch - event.relative.y * mouse_sensitivity, -1.25, 1.10)
		_cam_pivot.rotation = Vector3(_pitch, _yaw, 0.0)
		_avatar.rotation.y = _yaw
	elif event is InputEventKey and event.keycode == KEY_ALT:
		skill_bar_peek_changed.emit(event.pressed)
	elif event.is_action_pressed("toggle_pov") and not controls_locked:
		set_fpp(not is_fpp)
	elif event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_ESCAPE:
				Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
			KEY_I, KEY_TAB:
				inventory_toggled.emit()
				return
			KEY_K:
				skills_toggled.emit()
				return
		if controls_locked:
			return
		match event.keycode:
			KEY_G:
				interact_requested.emit()
			KEY_T:
				talk_requested.emit()
			KEY_U:
				duel_requested.emit()
			KEY_Q:
				_trigger_slash("SKILL", "SLANT")
			KEY_E:
				_trigger_slash("SKILL", "HORIZONTAL_ARC")
			KEY_R:
				_trigger_slash("SKILL", "SONIC_LEAP")
			KEY_F:
				_trigger_slash("SKILL", "VORPAL_STRIKE")
			KEY_SPACE:
				combat_action_triggered.emit("DODGE", "", _yaw)
			KEY_B:
				combat_action_triggered.emit("BLOCK", "", _yaw)
	elif event is InputEventKey and not event.pressed and event.keycode == KEY_B and not controls_locked:
		combat_action_triggered.emit("BLOCK_END", "", _yaw)
	elif event is InputEventMouseButton and event.pressed and not controls_locked:
		if Input.get_mouse_mode() != Input.MOUSE_MODE_CAPTURED:
			Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
			return
		if event.button_index == MOUSE_BUTTON_LEFT:
			_trigger_slash("SLASH", "BASIC_SLASH")
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			combat_action_triggered.emit("PARRY", "", _yaw)

func set_fpp(enabled: bool) -> void:
	is_fpp = enabled
	_spring_arm.spring_length = 0.0 if enabled else 4.2
	_avatar.visible = not enabled
	_fpp_viewmodel.visible = enabled

func sit_at_world_seat(seat_pos: Vector3, look_at_pos: Vector3) -> void:
	is_seated = true
	global_position = seat_pos
	_avatar.set_seated(true)
	var dir := look_at_pos - seat_pos
	_yaw = atan2(-dir.x, -dir.z)
	_cam_pivot.rotation = Vector3(_pitch, _yaw, 0.0)
	_avatar.rotation.y = _yaw

func stand_up() -> void:
	is_seated = false
	_avatar.set_seated(false)

func _trigger_slash(action: String, skill_id: String) -> void:
	if is_seated:
		stand_up()
	_avatar.play_sword_slash()
	if is_fpp and _fpp_sword:
		var tw := create_tween()
		tw.tween_property(_fpp_sword, "rotation_degrees", Vector3(-84.0, 26.0, 32.0), 0.09)
		tw.tween_property(_fpp_sword, "rotation_degrees", Vector3(-18.0, -24.0, -14.0), 0.16)
	combat_action_triggered.emit(action, skill_id, _yaw)

func _physics_process(delta: float) -> void:
	if is_seated or controls_locked:
		move_input_ready.emit(0.0, 0.0, _yaw, false)
		return

	var fwd: float = Input.get_axis("move_back", "move_forward")
	var strafe: float = Input.get_axis("move_left", "move_right")
	var basis_yaw := Basis(Vector3.UP, _yaw)
	var wish_dir: Vector3 = (basis_yaw * Vector3(strafe, 0.0, -fwd)).normalized()
	var sprinting: bool = Input.is_key_pressed(KEY_SHIFT) and wish_dir.length() > 0.1

	var spd: float = sprint_speed if sprinting else walk_speed
	var prev_x: float = global_position.x
	var prev_z: float = global_position.z

	velocity.x = wish_dir.x * spd
	velocity.y = 0.0
	velocity.z = wish_dir.z * spd
	move_and_slide()

	if not WorldHeight.can_cross_village_wall(prev_x, prev_z, global_position.x, global_position.z):
		global_position.x = prev_x
		global_position.z = prev_z

	global_position.x = clampf(global_position.x, -WorldHeight.WORLD_HALF_SIZE + 5.0, WorldHeight.WORLD_HALF_SIZE - 5.0)
	global_position.z = clampf(global_position.z, -WorldHeight.WORLD_HALF_SIZE + 5.0, WorldHeight.WORLD_HALF_SIZE - 5.0)
	global_position.y = WorldHeight.surface_height_at(global_position.x, global_position.z)

	_avatar.animate_motion(Vector2(velocity.x, velocity.z).length(), delta)
	move_input_ready.emit(wish_dir.x, wish_dir.z, _yaw, sprinting)
