extends SceneTree
func _init() -> void:
	var b = JSON.parse_string(FileAccess.get_file_as_string("res://data/boards.json"))
	var kinds := ["run_w", "run_b", "run_y", "scared_w", "faint_w", "faint_y"]
	var sheet := Image.create(8 * 230, kinds.size() * 185, false, Image.FORMAT_RGBA8)
	sheet.fill(Color(0.5, 0.75, 0.5))
	for r in kinds.size():
		for f in 8:
			var k: String = "%s_%d" % [kinds[r], f]
			if not b.has(k): continue
			var fn := "res://assets/sprites/ck_%s.png" % k
			var im := Image.load_from_file(ProjectSettings.globalize_path(fn))
			sheet.blend_rect(im, Rect2i(0, 0, im.get_width(), im.get_height()), Vector2i(f * 230, r * 185))
			var v: Array = b[k]
			var cx: int = f * 230 + int(v[0])
			var cy: int = r * 185 + int(v[1])
			for d in range(-20, 21):
				if cx + d >= 0 and cx + d < sheet.get_width(): sheet.set_pixel(cx + d, cy, Color(1, 0, 1))
				if cy + d >= 0: sheet.set_pixel(cx, cy + d, Color(1, 0, 1))
			print(k, " ", v)
	sheet.save_png("C:/Users/BRAVO 15/AppData/Local/Temp/claude/s/161617076493/scratchpad/bg/contact.png")
	quit()
