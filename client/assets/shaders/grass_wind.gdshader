shader_type spatial;
render_mode cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform vec3 base_color : source_color = vec3(0.14, 0.30, 0.10);
uniform vec3 tip_color : source_color = vec3(0.36, 0.58, 0.18);
uniform float wind_strength = 0.28;

varying float blade_h;

void vertex() {
	blade_h = clamp(VERTEX.y, 0.0, 1.0);
	vec3 wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float gust = sin(TIME * 2.1 + wp.x * 0.22 + wp.z * 0.18) * cos(TIME * 1.3 + wp.z * 0.12);
	VERTEX.x += gust * wind_strength * blade_h * blade_h;
	VERTEX.z += gust * wind_strength * 0.55 * blade_h * blade_h;
}

void fragment() {
	ALBEDO = mix(base_color, tip_color, blade_h);
	ROUGHNESS = 0.75;
	METALLIC = 0.0;
}
