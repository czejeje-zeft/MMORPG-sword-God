class_name PlayerCameraController
extends CharacterBody3D

## 360-Degree Eye-Aligned Third-Person (TPP) + True First-Person (FPP) Controller.
## Press V to toggle TPP <-> FPP seamlessly. Avatar gaze & WASD always align cleanly to mouse look.

signal move_input_ready(dir_x: float, dir_z: float, yaw: float, sprint: bool)
signal combat_action_triggered(action: String, skill_id: String, yaw: float)

@export var mouse_sensitivity: float = 0.0024
@export var walk_speed: float = 4.8
@export var sprint_speed: float = 7.6

var is_fpp: bool = false
var is_seated: bool = false
var _yaw: float = 0.0
var _pitch: float = -0.18
var _avatar: CharacterAvatar
var _cam_pivot: Node3D
var _spring_arm: SpringArm3D
var _camera: Camera3D
var _fpp_viewmodel: Node3D
var _fpp_sword: MeshInstance3D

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
	_camera.far = 1600.0
	_camera.current = true
	_spring_arm.add_child(_camera)

	# Detailed 3D FPP Gloved Hand + Gold Crossguard Sword Viewmodel (visible only in True FPP mode)
	_fpp_viewmodel = Node3D.new()
	_fpp_viewmodel.visible = false
	_camera.add_child(_fpp_viewmodel)

	var sword_root := Node3D.new()
	sword_root.position = Vector3(0.42, -0.34, -0.62)
	sword_root.rotation_degrees = Vector3(-24.0, 14.0, -10.0)
	_fpp_viewmodel.add_child(sword_root)

	var grip_m := StandardMaterial3D.new()
	grip_m.albedo_color = Color(0.22, 0.14, 0.09)
	grip_m.roughness = 0.75
	var guard_m := StandardMaterial3D.new()
	guard_m.albedo_color = Color(0.86, 0.68, 0.24)
	guard_m.metallic = 0.85
	guard_m.roughness = 0.25
	var blade_m := StandardMaterial3D.new()
	blade_m.albedo_color = Color(0.86, 0.90, 0.96)
	blade_m.metallic = 0.92
	blade_m.roughness = 0.14

	var hand_mi := MeshInstance3D.new()
	var hbox := BoxMesh.new()
	hbox.size = Vector3(0.11, 0.14, 0.26)
	hand_mi.mesh = hbox
	hand_mi.position = Vector3(0.0, -0.10, 0.08)
	hand_mi.material_override = grip_m
	sword_root.add_child(hand_mi)

	var guard_mi := MeshInstance3D.new()
	var gbox := BoxMesh.new()
	gbox.size = Vector3(0.24, 0.032, 0.05)
	guard_mi.mesh = gbox
	guard_mi.position = Vector3(0.0, 0.03, 0.0)
	guard_mi.material_override = guard_m
	sword_root.add_child(guard_mi)

	var blade_mi := MeshInstance3D.new()
	var bmesh := BoxMesh.new()
	bmesh.size = Vector3(0.048, 0.86, 0.018)
	blade_mi.mesh = bmesh
	blade_mi.position = Vector3(0.0, 0.47, 0.0)
	blade_mi.material_override = blade_m
	sword_root.add_child(blade_mi)
	_fpp_sword = blade_mi

	position = Vector3(0.0, WorldHeight.height_at(0.0, -26.0), -26.0)
	_yaw = PI
	_pitch = -0.14
	_cam_pivot.rotation = Vector3(_pitch, _yaw, 0.0)
	_avatar.rotation.y = _yaw

func avatar() -> CharacterAvatar:
	return _avatar

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED:
		_yaw -= event.relative.x * mouse_sensitivity
		_pitch = clampf(_pitch - event.relative.y * mouse_sensitivity, -1.25, 1.10)
		_cam_pivot.rotation = Vector3(_pitch, _yaw, 0.0)
		_avatar.rotation.y = _yaw
	elif event.is_action_pressed("toggle_pov"):
		set_fpp(not is_fpp)
	elif event is InputEventMouseButton and event.pressed:
		if Input.get_mouse_mode() != Input.MOUSE_MODE_CAPTURED:
			Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
			return
		if event.button_index == MOUSE_BUTTON_LEFT:
			_trigger_slash("SLASH", "BASIC_SLASH")
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			combat_action_triggered.emit("PARRY", "", _yaw)
	elif event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_ESCAPE:
				Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
			KEY_Q:
				_trigger_slash("SKILL", "SLANT")
			KEY_E:
				_trigger_slash("SKILL", "HORIZONTAL_ARC")
			KEY_R:
				_trigger_slash("SKILL", "SONIC_LEAP")
			KEY_F:
				_trigger_slash("SKILL", "VORPAL_STRIKE")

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
	_yaw = atan2(dir.x, dir.z)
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
		tw.tween_property(_fpp_sword, "rotation_degrees", Vector3(-88.0, -42.0, 28.0), 0.09)
		tw.tween_property(_fpp_sword, "rotation_degrees", Vector3(-28.0, 14.0, -12.0), 0.16)
	combat_action_triggered.emit(action, skill_id, _yaw)

func _physics_process(delta: float) -> void:
	if is_seated:
		move_input_ready.emit(0.0, 0.0, _yaw, false)
		return

	var fwd: float = Input.get_axis("move_back", "move_forward")
	var strafe: float = Input.get_axis("move_left", "move_right")
	var basis_yaw := Basis(Vector3.UP, _yaw)
	var wish_dir: Vector3 = (basis_yaw * Vector3(strafe, 0.0, -fwd)).normalized()
	var sprinting: bool = Input.is_key_pressed(KEY_SHIFT) and wish_dir.length() > 0.1

	var spd: float = sprint_speed if sprinting else walk_speed
	velocity.x = wish_dir.x * spd
	velocity.z = wish_dir.z * spd
	global_position.x = clampf(global_position.x + velocity.x * delta, -WorldHeight.WORLD_HALF_SIZE + 5.0, WorldHeight.WORLD_HALF_SIZE - 5.0)
	global_position.z = clampf(global_position.z + velocity.z * delta, -WorldHeight.WORLD_HALF_SIZE + 5.0, WorldHeight.WORLD_HALF_SIZE - 5.0)
	global_position.y = WorldHeight.height_at(global_position.x, global_position.z)

	_avatar.animate_motion(Vector2(velocity.x, velocity.z).length(), delta)
	move_input_ready.emit(wish_dir.x, wish_dir.z, _yaw, sprinting)
