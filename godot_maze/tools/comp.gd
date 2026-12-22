extends SceneTree
func _init() -> void:
	for spec in [["s1", 0.55, 900], ["s0", 0.6, 6000], ["s7", 0.6, 3000]]:
		var img := Image.load_from_file(ProjectSettings.globalize_path("res://assets/src/%s.png" % spec[0]))
		var w := img.get_width()
		var h := img.get_height()
		var seen := PackedByteArray()
		seen.resize(w * h)
		var out := []
		for y in range(0, h, 1):
			for x in range(0, w, 1):
				var i := y * w + x
				if seen[i] == 1 or img.get_pixel(x, y).a < spec[1]: continue
				var stack := [i]
				seen[i] = 1
				var minx := x; var maxx := x; var miny := y; var maxy := y; var n := 0
				while stack.size() > 0:
					var k: int = stack.pop_back()
					n += 1
					var kx := k % w; var ky := k / w
					minx = mini(minx, kx); maxx = maxi(maxx, kx); miny = mini(miny, ky); maxy = maxi(maxy, ky)
					for d in [[1,0],[-1,0],[0,1],[0,-1]]:
						var nx: int = kx + d[0]; var ny: int = ky + d[1]
						if nx < 0 or ny < 0 or nx >= w or ny >= h: continue
						var j := ny * w + nx
						if seen[j] == 0 and img.get_pixel(nx, ny).a >= spec[1]:
							seen[j] = 1
							stack.append(j)
				if n >= spec[2]:
					out.append([minx, miny, maxx - minx + 1, maxy - miny + 1, n])
		out.sort_custom(func(a, b): return (a[1] / 120) * 100000 + a[0] < (b[1] / 120) * 100000 + b[0])
		print(spec[0], " ", out.size())
		for o in out: print("  ", o)
	quit()
