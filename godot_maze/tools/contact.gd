extends SceneTree
func _init() -> void:
	var names: Array = []
	for r in 3:
		for c in 8: names.append("girl_%d_%d" % [r, c])
	for r in 4:
		for c in 4: names.append("fire_%d_%d" % [r, c])
	for r in 4:
		for c in 4: names.append("water_%d_%d" % [r, c])
	for r in 4:
		for c in 4: names.append("earth_%d_%d" % [r, c])
	for r in 4:
		for c in 4: names.append("wind_%d_%d" % [r, c])
	for r in 4:
		for c in 4: names.append("spider_%d_%d" % [r, c])
	for c in 6: names.append("spider_spit_%d" % c)
	for c in 6: names.append("web_%d" % c)
	for r in 4: names.append("portal_%d_2" % r)
	for k in ["t_floor", "t_wall", "t_grass", "d_leaf", "d_rock", "d_bush_w", "d_tree_p", "d_tree_g", "d_tuft"]: names.append(k)
	var cols := 12
	var cw := 130
	var ch := 120
	var rows := (names.size() + cols - 1) / cols
	var sheet := Image.create(cols * cw, rows * ch, false, Image.FORMAT_RGBA8)
	sheet.fill(Color(0.55, 0.5, 0.45))
	for i in names.size():
		var im := Image.load_from_file(ProjectSettings.globalize_path("res://assets/sprites/%s.png" % names[i]))
		var sc := minf(1.0, minf((cw - 6.0) / im.get_width(), (ch - 6.0) / im.get_height()))
		im.resize(int(im.get_width() * sc), int(im.get_height() * sc))
		sheet.blend_rect(im, Rect2i(0, 0, im.get_width(), im.get_height()), Vector2i((i % cols) * cw + 3, (i / cols) * ch + 3))
	sheet.save_png("C:/Users/BRAVO 15/AppData/Local/Temp/claude/s/161617076493/scratchpad/mz/contact.png")
	print(names.size(), " ", sheet.get_size())
	quit()
