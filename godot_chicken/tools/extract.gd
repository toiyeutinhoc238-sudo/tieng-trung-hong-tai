extends SceneTree
# Cắt các bảng sprite trong assets/src thành từng khung riêng (assets/sprites), tính vị trí/độ nghiêng bảng đáp án
# trên từng khung (data/boards.json) và đổi 3 ảnh nền về 960x540 (assets/bg).
# Chạy: Godot --headless --path godot_chicken --script res://tools/extract.gd

const SRC := "res://assets/src/"
const OUT := "res://assets/sprites/"
const CHICK_SCALE := 0.75
const COLORS := ["w", "b", "y"]
const RUNS := {
	"run": [[61, 267], [356, 567], [639, 877], [918, 1166], [1213, 1463], [1519, 1779], [1824, 2099]],
	"scared": [[38, 256], [310, 524], [564, 774], [843, 1059], [1113, 1372], [1414, 1657], [1699, 1924], [1977, 2164]],
	"faint": [[23, 287], [322, 533], [569, 788], [828, 1060], [1099, 1300], [1337, 1563], [1596, 1835], [1877, 2144]],
}
const SHEETS := {"run": "chick_run", "scared": "chick_scared", "faint": "chick_faint"}
const CELL_W := 300
const BAND_H := 241
var boards := {}


func _init() -> void:
	for kind in RUNS:
		var img := Image.load_from_file(ProjectSettings.globalize_path(SRC + SHEETS[kind] + ".png"))
		img.convert(Image.FORMAT_RGBA8)
		for c in 3:
			var runs: Array = RUNS[kind]
			for f in runs.size():
				var cx: int = (runs[f][0] + runs[f][1]) / 2
				var cell := Image.create(CELL_W, BAND_H, false, Image.FORMAT_RGBA8)
				cell.blit_rect(img, Rect2i(cx - CELL_W / 2, c * BAND_H, CELL_W, BAND_H), Vector2i(maxi(0, CELL_W / 2 - cx), 0))
				_clean(cell)
				var key := "%s_%s_%d" % [kind, COLORS[c], f]
				boards[key] = _board(cell)
				var sc := CHICK_SCALE
				cell.resize(int(CELL_W * sc), int(BAND_H * sc), Image.INTERPOLATE_LANCZOS)
				cell.save_png(ProjectSettings.globalize_path(OUT + "ck_" + key + ".png"))
		print("ok ", kind)
	# viên đá
	var st := Image.load_from_file(ProjectSettings.globalize_path(SRC + "stones.png"))
	st.convert(Image.FORMAT_RGBA8)
	var srows := [[0, 362, [[202, 529], [689, 1015], [1160, 1498], [1643, 1952]]], [362, 724, [[255, 669], [921, 1266], [1412, 1883]]]]
	var names := ["stone_0", "stone_1", "stone_2", "stone_3", "stone_fly", "stone_spark", "stone_dust"]
	var ni := 0
	for r in srows:
		for ru in r[2]:
			var part := Image.create(ru[1] - ru[0] + 40, r[1] - r[0], false, Image.FORMAT_RGBA8)
			part.blit_rect(st, Rect2i(maxi(0, ru[0] - 20), r[0], ru[1] - ru[0] + 40, r[1] - r[0]), Vector2i(maxi(0, 20 - ru[0]), 0))
			_clean(part)
			var used := part.get_used_rect()
			var t := part.get_region(used)
			t.resize(int(used.size.x * 0.2), int(used.size.y * 0.2), Image.INTERPOLATE_LANCZOS)
			t.save_png(ProjectSettings.globalize_path(OUT + names[ni] + ".png"))
			ni += 1
	# ná cao su: 4 khung cùng kích thước
	var sl := Image.load_from_file(ProjectSettings.globalize_path(SRC + "sling.png"))
	sl.convert(Image.FORMAT_RGBA8)
	var sruns := [[61, 505], [596, 1039], [1134, 1577], [1665, 2121]]
	for i in 4:
		var cx2: int = (sruns[i][0] + sruns[i][1]) / 2
		var cell2 := Image.create(480, 470, false, Image.FORMAT_RGBA8)
		cell2.blit_rect(sl, Rect2i(cx2 - 240, 105, 480, 470), Vector2i.ZERO)
		_clean(cell2)
		cell2.resize(int(480 * 0.3), int(470 * 0.3), Image.INTERPOLATE_LANCZOS)
		cell2.save_png(ProjectSettings.globalize_path(OUT + "sling_%d.png" % i))
	# nền
	for n in ["snow", "village", "dojo"]:
		var bg := Image.load_from_file(ProjectSettings.globalize_path(SRC + "bg_%s.png" % n))
		bg.convert(Image.FORMAT_RGB8)
		var s := 540.0 / bg.get_height()
		var w := int(round(bg.get_width() * s))
		bg.resize(w, 540, Image.INTERPOLATE_LANCZOS)
		var o := Image.create(960, 540, false, Image.FORMAT_RGB8)
		o.blit_rect(bg, Rect2i((w - 960) / 2, 0, 960, 540), Vector2i.ZERO)
		o.save_jpg(ProjectSettings.globalize_path("res://assets/bg/bg_%s.jpg" % n), 0.9)
	var f := FileAccess.open("res://data/boards.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(boards))
	f.close()
	print("done")
	quit()


# bỏ viền mờ và các đốm lẻ
func _clean(img: Image) -> void:
	var w := img.get_width()
	var h := img.get_height()
	for y in h:
		for x in w:
			var p := img.get_pixel(x, y)
			if p.a < 0.14:
				img.set_pixel(x, y, Color(0, 0, 0, 0))
	var seen := PackedByteArray()
	seen.resize(w * h)
	for y in h:
		for x in w:
			var i := y * w + x
			if seen[i] == 1 or img.get_pixel(x, y).a < 0.14:
				continue
			var comp: Array = []
			var stack: Array = [i]
			seen[i] = 1
			while stack.size() > 0:
				var k: int = stack.pop_back()
				comp.append(k)
				var kx := k % w
				var ky := k / w
				for d in [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]:
					var nx: int = kx + d[0]
					var ny: int = ky + d[1]
					if nx < 0 or ny < 0 or nx >= w or ny >= h:
						continue
					var ni2 := ny * w + nx
					if seen[ni2] == 0 and img.get_pixel(nx, ny).a >= 0.14:
						seen[ni2] = 1
						stack.append(ni2)
			# bỏ đốm nhỏ và mảnh của khung bên cạnh lọt vào mép ảnh
			var minx := w
			var maxx := 0
			for k in comp:
				minx = mini(minx, k % w)
				maxx = maxi(maxx, k % w)
			var touches_edge: bool = minx <= 1 or maxx >= w - 2
			var has_center: bool = minx < w / 2 + 20 and maxx > w / 2 - 20
			if comp.size() < 260 or (touches_edge and not has_center and comp.size() < 6000):
				for k in comp:
					img.set_pixel(k % w, k / w, Color(0, 0, 0, 0))


# tìm tấm bảng gỗ (màu be) trên khung gà: [tâm x, tâm y, góc, rộng, cao, số điểm ảnh] (toạ độ sau khi thu nhỏ)
func _board(img: Image) -> Array:
	var n := 0.0
	var sx := 0.0
	var sy := 0.0
	var pts: Array = []
	for y in img.get_height():
		for x in img.get_width():
			var p := img.get_pixel(x, y)
			if p.a > 0.9 and p.r > 0.85 and p.g > 0.68 and p.g < 0.88 and p.b > 0.42 and p.b < 0.7 and p.g - p.b > 0.12 and p.r - p.g < 0.2:
				n += 1.0
				sx += x
				sy += y
				pts.append(Vector2i(x, y))
	if n < 600:
		return [0, 0, 0, 0, 0, int(n)]
	var mx := sx / n
	var my := sy / n
	var m20 := 0.0
	var m02 := 0.0
	var m11 := 0.0
	for p in pts:
		var dx: float = p.x - mx
		var dy: float = p.y - my
		m20 += dx * dx
		m02 += dy * dy
		m11 += dx * dy
	m20 /= n
	m02 /= n
	m11 /= n
	var ang := 0.5 * atan2(2.0 * m11, m20 - m02)
	var common := sqrt(((m20 - m02) * 0.5) * ((m20 - m02) * 0.5) + m11 * m11)
	var l1 := (m20 + m02) * 0.5 + common
	var l2 := maxf(1.0, (m20 + m02) * 0.5 - common)
	var sc := CHICK_SCALE
	return [snappedf(mx * sc, 0.1), snappedf(my * sc, 0.1), snappedf(ang, 0.001), snappedf(sqrt(12.0 * l1) * sc, 0.1), snappedf(sqrt(12.0 * l2) * sc, 0.1), int(n)]
