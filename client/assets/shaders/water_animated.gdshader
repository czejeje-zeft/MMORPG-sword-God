shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_disabled, diffuse_burley, specular_schlick_ggx;

uniform vec3 shallow_color : source_color = vec3(0.08, 0.48, 0.56);
uniform vec3 deep_color : source_color = vec3(0.02, 0.20, 0.34);
uniform vec3 sky_reflect : source_color = vec3(0.56, 0.78, 0.94);
uniform float wave_speed = 0.65;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float w1 = sin(wpos.x * 0.18 + wpos.z * 0.11 + TIME * wave_speed * 1.4) * 0.08;
	float w2 = cos(wpos.z * 0.23 - wpos.x * 0.14 - TIME * wave_speed * 1.1) * 0.06;
	VERTEX.y += w1 + w2;
}

void fragment() {
	// Organic non-repeating multi-frequency river ripples (zero grid dots!)
	float r1 = sin(wpos.x * 0.41 + wpos.z * 0.27 + TIME * 1.5);
	float r2 = sin(wpos.x * 0.89 - wpos.z * 0.63 - TIME * 1.1);
	float r3 = cos(wpos.x * 1.73 + wpos.z * 1.31 + TIME * 2.1);
	float ripple = (r1 * 0.5 + r2 * 0.32 + r3 * 0.18);

	float fresnel = pow(1.0 - clamp(dot(normalize(NORMAL), normalize(VIEW)), 0.0, 1.0), 2.6);
	vec3 water_col = mix(deep_color, shallow_color, clamp(0.45 + ripple * 0.28, 0.0, 1.0));
	ALBEDO = mix(water_col, sky_reflect, clamp(fresnel * 0.72 + max(ripple - 0.55, 0.0) * 0.35, 0.0, 0.82));
	ROUGHNESS = 0.09;
	METALLIC = 0.22;
	ALPHA = clamp(0.84 + fresnel * 0.14, 0.80, 0.96);
}
