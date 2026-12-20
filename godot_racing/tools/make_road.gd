extends SceneTree
# Công cụ một lần: tạo assets/sprites/road_tile.png (480 px rộng, lặp dọc mượt) từ assets/src/road_raw.png
# Vạch làn được căn vào x = 140, 240, 340 để khớp 4 làn của game.

func _initialize() -> void:
	var raw := Image.load_from_file("res://assets/src/road_raw.png")
	raw.convert(Image.FORMAT_RGBA8)
	var w := raw.get_width()
	var h := raw.get_height()
	# 1) tìm 3 vạch làn: cột sáng nhất trong vùng nhựa đường
	var colv := []
	for x in range(56, 286):
		var s := 0.0
		for y in range(0, h, 2):
			var c := raw.get_pixel(x, y)
			s += minf(c.r, minf(c.g, c.b))
		colv.append(s / (h / 2.0))
	var mean := 0.0
	for v in colv: mean += v
	mean /= colv.size()
	var centers := []
	var run_start := -1
	for i in colv.size():
		var hi: bool = colv[i] > mean + 0.08
		if hi and run_start < 0:
			run_start = i
		if (not hi or i == colv.size() - 1) and run_start >= 0:
			centers.append(56.0 + (run_start + i - 1) / 2.0)
			run_start = -1
	print("lane line centers (raw x): ", centers)
	if centers.size() != 3:
		push_error("không tìm đủ 3 vạch làn")
		quit(1)
		return
	var d1: float = centers[0]
	var d3: float = centers[2]
	var a := 200.0 / (d3 - d1)
	var x0 := d1 - 140.0 / a
	var wr := 480.0 / a
	print("scale ", a, " crop x0=", x0, " w=", wr)
	# 2) chu kỳ chung của vạch kẻ + vỉa: sai khác nhỏ nhất giữa hàng y và y+L
	var best_l := 0
	var best_e := 1e9
	for L in range(300, 420):
		var e := 0.0
		var n := 0
		for y in range(8, h - L - 8, 3):
			for x in range(40, 300, 3):
				var c1 := raw.get_pixel(x, y)
				var c2 := raw.get_pixel(x, y + L)
				e += absf(c1.r - c2.r) + absf(c1.g - c2.g) + absf(c1.b - c2.b)
				n += 1
		e /= n
		if e < best_e:
			best_e = e
			best_l = L
	print("period L=", best_l, " err=", best_e)
	# 3) cắt, đổi tỉ lệ
	var xi := int(round(x0))
	var wi := int(round(wr))
	var y0 := 8
	var tile := Image.create(wi, best_l, false, Image.FORMAT_RGBA8)
	tile.blit_rect(raw, Rect2i(xi, y0, wi, best_l), Vector2i.ZERO)
	# làm mềm đường nối: hoà trộn F hàng đầu với F hàng ngay sau chu kỳ (cùng vị trí vạch kẻ)
	var F := 80
	for y in F:
		var wgt := float(y) / float(F)
		for x in wi:
			var c_a := raw.get_pixel(xi + x, y0 + y)
			var c_b := raw.get_pixel(xi + x, y0 + best_l + y)
			tile.set_pixel(x, y, c_b.lerp(c_a, wgt))
	tile.resize(480, int(round(best_l * a)), Image.INTERPOLATE_LANCZOS)
	tile.save_png("res://assets/sprites/road_tile.png")
	print("road_tile ", tile.get_size())
	quit()
