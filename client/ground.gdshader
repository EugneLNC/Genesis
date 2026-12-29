shader_type canvas_item;
render_mode unshaded;

// The data texture is exactly one texel per world cell (kind, biome, variant).
// The extra atlases are the same pixel art used for individual ground tiles.
uniform sampler2D grid : filter_nearest, repeat_disable;
uniform sampler2D tiles : source_color, filter_nearest, repeat_disable;
uniform sampler2D motifs : source_color, filter_nearest, repeat_disable;
uniform sampler2D swatches : source_color, filter_nearest, repeat_disable;
uniform int quarter = 0;
uniform bool surveying = false;

bool shore_neighbor(ivec2 p) {
	if (p.x < 0 || p.x >= 256 || p.y < 0 || p.y >= 256) {
		return false;
	}
	return int(texelFetch(grid, p, 0).r * 255.0 + 0.5) >= 3;
}

void fragment() {
	ivec2 loc = clamp(ivec2(UV * 4096.0), ivec2(0), ivec2(4095));
	ivec2 p = loc >> ivec2(4);
	ivec2 sub = loc & ivec2(15);
	ivec3 cell = ivec3(texelFetch(grid, p, 0).rgb * 255.0 + 0.5);
	int variant = cell.b;
	int index = 64 + quarter * 48 + cell.r * 6 + variant % 6;
	vec3 albedo = texelFetch(tiles, ivec2(index & 15, index >> 4) * 32 + sub, 0).rgb;
	if (cell.g >= 8 && cell.g <= 16) {
		ivec2 offset = ivec2(variant % 8, quarter * 9 + cell.g - 8) * 16;
		vec4 mark = texelFetch(motifs, offset + sub, 0);
		albedo = mix(albedo, mark.rgb, mark.a);
	}
	if (surveying && cell.g <= 16) {
		albedo = mix(albedo, texelFetch(swatches, ivec2(cell.g, 0), 0).rgb, .46);
		if (sub.x == 0 || sub.y == 0) {
			albedo = mix(albedo, vec3(.08235, .18039, .25098), .22);
		}
	}
	if (cell.r < 3) {
		// Sample neighbouring land only near an edge. Keep the inlet corners
		// and fine foam in the same paint order as the original water tiles.
		for (int side=0; side<4; side++) {
			int d = side < 2 ? sub.x : sub.y;
			d = (side == 0 || side == 3) ? 15 - d : d;
			if (d >= 4) continue;
			int group = (side < 2 ? sub.y : sub.x) / 4;
			int depth = 2 + (variant + group * 5) % 3;
			if (d >= depth) continue;
			ivec2 dir = side < 2 ? ivec2(side==0 ? 1 : -1, 0) : ivec2(0, side==2 ? -1 : 1);
			if (shore_neighbor(p + dir)) {
				albedo = d == depth - 1 ? vec3(197.,246.,228.) / 255. : vec3(112.,218.,213.) / 255.;
			}
		}
	}
	COLOR = vec4(albedo, 1.0);
}
