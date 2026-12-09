shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back, diffuse_burley, specular_schlick_ggx;

uniform sampler2D tex_cobble : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D nor_cobble : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_grass : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D nor_grass : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_sand : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D nor_sand : hint_normal, filter_linear_mipmap, repeat_enable;
uniform float uv_scale = 0.22;

varying vec3 world_pos;

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	// COLOR encodes clean biome blend weights: R = cobblestone, G = meadow/forest grass, B = sand/farm earth
	vec3 w = COLOR.rgb;
	float w_sum = max(w.r + w.g + w.b, 0.001);
	w /= w_sum;

	vec2 uv = world_pos.xz * uv_scale;
	vec3 c_cob = texture(tex_cobble, uv * 1.15).rgb;
	vec3 c_grs = texture(tex_grass, uv * 0.85).rgb * vec3(0.82, 0.96, 0.78);
	vec3 c_snd = texture(tex_sand, uv * 0.90).rgb * vec3(0.95, 0.88, 0.72);

	vec3 n_cob = texture(nor_cobble, uv * 1.15).rgb;
	vec3 n_grs = texture(nor_grass, uv * 0.85).rgb;
	vec3 n_snd = texture(nor_sand, uv * 0.90).rgb;

	// Subtle macro tint modulation for deep forest vs sunlit meadow
	float shade_var = mix(0.84, 1.04, COLOR.a);
	ALBEDO = (c_cob * w.r + c_grs * w.g + c_snd * w.b) * shade_var;
	NORMAL_MAP = normalize(n_cob * w.r + n_grs * w.g + n_snd * w.b);
	NORMAL_MAP_DEPTH = 1.15;
	ROUGHNESS = mix(0.92, 0.78, w.r);
	METALLIC = 0.0;
}
