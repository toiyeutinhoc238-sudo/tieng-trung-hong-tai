extends SceneTree
func _init() -> void:
	for n in ["stones", "chick_scared", "chick_faint", "chick_run", "sling"]:
		var img := Image.load_from_file(ProjectSettings.globalize_path("res://assets/src/%s.png" % n))
		print(n, " ", img.get_size(), " corner a=", img.get_pixel(2, 2).a, " px(2000,10)=", img.get_pixel(2000, 10))
		var rows := 2 if n == "stones" else (1 if n == "sling" else 3)
		var bh := img.get_height() / rows
		for r in rows:
			var runs := []
			var start := -1
			for x in img.get_width():
				var occ := false
				for y in range(r * bh, (r + 1) * bh, 2):
					if img.get_pixel(x, y).a > 0.2:
						occ = true
						break
				if occ and start < 0: start = x
				if not occ and start >= 0:
					runs.append([start, x]); start = -1
			if start >= 0: runs.append([start, img.get_width()])
			# merge runs with gaps < 8
			var m := []
			for ru in runs:
				if m.size() > 0 and ru[0] - m[-1][1] < 10: m[-1][1] = ru[1]
				else: m.append(ru)
			print("  row ", r, " ", m)
	quit()
