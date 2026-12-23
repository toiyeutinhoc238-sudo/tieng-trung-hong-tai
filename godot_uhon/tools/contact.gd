extends SceneTree
func _init() -> void:
	var names: Array = []
	for c in ["blue", "red"]:
		for i in 11: names.append("g_%s_%d" % [c, i])
	for i in 6: names.append("p_idle_%d" % i)
	for i in 8: names.append("p_atk_%d" % i)
	for i in 5: names.append("p_hurt_%d" % i)
	for i in 6: names.append("p_die_%d" % i)
	for i in 4: names.append("d_%d" % i)
	for i in 7: names.append("b_%d" % i)
	names.append_array(["coin", "shovel", "g_green_5", "g_yellow_5", "g_green_10", "g_yellow_10"])
	var cols := 11
	var cw := 150
	var ch := 150
	var rows := (names.size() + cols - 1) / cols
	var sheet := Image.create(cols * cw, rows * ch, false, Image.FORMAT_RGBA8)
	sheet.fill(Color(0.45, 0.55, 0.4))
	for i in names.size():
		var im := Image.load_from_file(ProjectSettings.globalize_path("res://assets/sprites/%s.png" % names[i]))
		var sc := minf(1.0, minf((cw - 6.0) / im.get_width(), (ch - 6.0) / im.get_height()))
		im.resize(int(im.get_width() * sc), int(im.get_height() * sc))
		sheet.blend_rect(im, Rect2i(0, 0, im.get_width(), im.get_height()), Vector2i((i % cols) * cw + 3, (i / cols) * ch + 3))
	sheet.save_png("C:/Users/BRAVO 15/AppData/Local/Temp/claude/s/161617076493/scratchpad/uh_contact.png")
	print(names.size(), " ", sheet.get_size())
	quit()
