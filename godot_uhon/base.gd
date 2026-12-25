extends Node2D
# Lớp nền dùng chung cho các game từ vựng (Nuôi Rắn, Mạt Chược, Bắn Từ Vựng):
# font, từ vựng, cầu nối với trang web (iframe), các hàm vẽ, xử lý chuột/cảm ứng.
# Game con: `extends "res://base.gd"` rồi ghi đè on_ready_game(), update_game(), draw_game(), on_key(), on_button()...

const W := 960.0
const H := 540.0
const ART := "res://assets/art/"
const CJK_FONTS := ["Microsoft YaHei", "SimHei", "Noto Sans CJK SC", "Noto Sans SC", "PingFang SC", "WenQuanYi Micro Hei", "sans-serif"]
const COL_PANEL := Color(0.06, 0.09, 0.16, 0.74)

var game_id: String = "game"
var font: Font
var embedded: bool = false
var competitive: bool = false
var ext_words: bool = false
var auto_speech_default: bool = true
var words: Array = [] # mỗi phần tử: {word, pinyin, meaning}
var tex: Dictionary = {}
var buttons: Array = []
var pressing: bool = false
var press_pos: Vector2 = Vector2.ZERO
var run_id: int = 0
var score_reported: bool = false
var js_cb = null
var best_score: int = 0


func game_name() -> String:
	return "game"


func _ready() -> void:
	game_id = game_name()
	var ff: FontFile = load("res://assets/fonts/NotoSansSC-subset.otf")
	var sysf := SystemFont.new()
	sysf.font_names = PackedStringArray(CJK_FONTS)
	ff.fallbacks = [load("res://assets/fonts/HTKai-subset.ttf"), sysf] # chữ Hán dùng Khải thể
	font = ff
	_load_default_words()
	randomize()
	_load_best()
	_setup_web()
	on_ready_game()


# ---------------------------------------------------------------- dữ liệu
func _load_default_words() -> void:
	var data = JSON.parse_string(FileAccess.get_file_as_string("res://data/vocabulary.json"))
	if typeof(data) != TYPE_ARRAY:
		return
	for e in data:
		words.append({"word": str(e["word"]), "pinyin": str(e["pinyin"]), "meaning": str(e["meaning"])})


func _load_best() -> void:
	var cf := ConfigFile.new()
	if cf.load("user://%s.cfg" % game_id) == OK:
		best_score = int(cf.get_value("g", "best", 0))


func save_best() -> void:
	var cf := ConfigFile.new()
	cf.load("user://%s.cfg" % game_id)
	cf.set_value("g", "best", best_score)
	cf.save("user://%s.cfg" % game_id)


func short_meaning(m: String, max_len: int = 28) -> String:
	var s := m
	for d in [";", "；", ",", "，", "/", "、"]:
		var i := s.find(d)
		if i > 0:
			s = s.substr(0, i)
	s = s.strip_edges()
	if s.length() > max_len:
		s = s.substr(0, max_len - 1) + "…"
	return s


# ---------------------------------------------------------------- cầu nối web
func _setup_web() -> void:
	if not OS.has_feature("web"):
		return
	embedded = true
	js_cb = JavaScriptBridge.create_callback(_on_js_message)
	JavaScriptBridge.get_interface("window").addEventListener("message", js_cb)
	post({"type": "game-ready", "game": game_id})


func post(d: Dictionary) -> void:
	if not embedded:
		return
	var js := JSON.stringify(d).replace("\\", "\\\\").replace("'", "\\'")
	JavaScriptBridge.eval("window.parent.postMessage(JSON.parse('%s'), window.location.origin)" % js)


func _on_js_message(args: Array) -> void:
	var ev = args[0]
	if str(ev.origin) != str(JavaScriptBridge.eval("window.location.origin")):
		return
	var d = ev.data
	if typeof(d) != TYPE_OBJECT or str(d.type) != "game-init":
		return
	var arr = JSON.parse_string(str(d.json))
	if typeof(arr) == TYPE_ARRAY:
		var list: Array = []
		for e in arr:
			if typeof(e) == TYPE_DICTIONARY and e.get("word", "") != "" and e.get("pinyin", "") != "" and e.get("meaning", "") != "":
				list.append({"word": str(e["word"]), "pinyin": str(e["pinyin"]), "meaning": str(e["meaning"])})
		if list.size() > 0:
			words = list
			ext_words = true
	competitive = str(d.competitive) == "true"
	on_words_changed()


func report_score(score: int, extra: Dictionary = {}) -> void:
	if score_reported or score <= 0:
		return
	score_reported = true
	var m := {"type": "game-score", "run": run_id, "score": score}
	m.merge(extra)
	post(m)


func beep(freq: float, dur: float = 0.12, kind: String = "sine", vol: float = 0.07) -> void:
	if not embedded:
		return
	JavaScriptBridge.eval("(function(f,d,k,v){try{var c=window.__ac||(window.__ac=new (window.AudioContext||window.webkitAudioContext)());var o=c.createOscillator(),g=c.createGain();o.type=k;o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(c.destination);o.start();g.gain.exponentialRampToValueAtTime(0.0001,c.currentTime+d);o.stop(c.currentTime+d);}catch(e){}})(%f,%f,'%s',%f)" % [freq, dur, kind, vol])


func speak(text: String) -> void:
	if not embedded:
		return
	JavaScriptBridge.eval("(function(t){try{var u=new SpeechSynthesisUtterance(t);u.lang='zh-CN';u.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}})(%s)" % JSON.stringify(text))


# ---------------------------------------------------------------- hàm cho game con ghi đè
func on_ready_game() -> void:
	pass


func on_words_changed() -> void:
	pass


func update_game(_delta: float) -> void:
	pass


func draw_game() -> void:
	pass


func on_key(_keycode: int) -> void:
	pass


func on_button(_id: String) -> void:
	pass


func on_press(_pos: Vector2) -> void:
	pass


func on_release(_pos: Vector2) -> void:
	pass


func on_drag(_pos: Vector2) -> void:
	pass


# ---------------------------------------------------------------- vòng lặp / nhập liệu
func _process(delta: float) -> void:
	update_game(minf(delta, 0.05))
	queue_redraw()


func _draw() -> void:
	buttons.clear()
	draw_game()


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		on_key(event.keycode)
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			pressing = true
			press_pos = event.position
			for b in buttons:
				var r: Rect2 = b["rect"]
				if r.has_point(event.position):
					pressing = false
					on_button(String(b["id"]))
					return
			on_press(event.position)
		else:
			if pressing:
				on_release(event.position)
			pressing = false
	elif event is InputEventMouseMotion and pressing:
		on_drag(event.position)


# ---------------------------------------------------------------- hàm vẽ
func art(name: String) -> Texture2D:
	if not tex.has(name):
		tex[name] = load(ART + name + ".svg")
	return tex[name]


func fit(name: String, width: float) -> Vector2:
	var t: Texture2D = art(name)
	return Vector2(width, width * float(t.get_height()) / float(t.get_width()))


func blit(name: String, center: Vector2, size: Vector2, rot: float = 0.0, mod: Color = Color.WHITE) -> void:
	draw_set_transform(center, rot, Vector2.ONE)
	draw_texture_rect(art(name), Rect2(-size / 2.0, size), false, mod)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func box(rect: Rect2, col: Color, radius: float = 8.0, border: Color = Color(0, 0, 0, 0), bw: int = 0) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = col
	sb.set_corner_radius_all(int(radius))
	if bw > 0:
		sb.border_color = border
		sb.set_border_width_all(bw)
	draw_style_box(sb, rect)


func txt(s: String, pos: Vector2, size: int, col: Color, align: int = HORIZONTAL_ALIGNMENT_LEFT, width: float = -1.0) -> void:
	draw_string(font, pos, s, align, width, size, col)


func ctxt(s: String, cx: float, y: float, size: int, col: Color) -> void:
	draw_string(font, Vector2(cx - 300.0, y), s, HORIZONTAL_ALIGNMENT_CENTER, 600.0, size, col)


func wrap_center(s: String, rect: Rect2, size: int, col: Color, max_lines: int = 3) -> void:
	var sz: Vector2 = font.get_multiline_string_size(s, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, size, max_lines)
	var y := rect.position.y + (rect.size.y - sz.y) / 2.0 + font.get_ascent(size)
	draw_multiline_string(font, Vector2(rect.position.x, y), s, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, size, max_lines, col)


func button(id: String, rect: Rect2, label: String, col: Color, size: int = 22, txt_col: Color = Color.WHITE) -> void:
	buttons.append({"id": id, "rect": rect})
	box(rect, col, 12, Color(1, 1, 1, 0.25), 2)
	var y := rect.position.y + rect.size.y / 2.0 + size * 0.36
	draw_string(font, Vector2(rect.position.x, y), label, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, size, txt_col)


func round_button(id: String, c: Vector2, r: float, label: String, size: int = 16, dir: int = 0, alpha: float = 0.42) -> void:
	buttons.append({"id": id, "rect": Rect2(c - Vector2(r, r) * 1.15, Vector2(r, r) * 2.3)})
	draw_circle(c, r, Color(0.06, 0.09, 0.16, alpha))
	draw_arc(c, r, 0.0, TAU, 32, Color(1, 1, 1, 0.45), 2.0)
	if dir != 0:
		var k := r * 0.38
		var tri := PackedVector2Array([c + Vector2(dir * k, 0), c + Vector2(-dir * k * 0.7, -k), c + Vector2(-dir * k * 0.7, k)])
		draw_colored_polygon(tri, Color(1, 1, 1, 0.92))
	else:
		draw_string(font, Vector2(c.x - 30.0, c.y + size * 0.36), label, HORIZONTAL_ALIGNMENT_CENTER, 60.0, size, Color(1, 1, 1, 0.92))


# biểu tượng loa (vẽ bằng hình, không phụ thuộc font)
func speaker_icon(c: Vector2, s: float = 1.0) -> void:
	var col := Color(1, 1, 1, 0.95)
	draw_rect(Rect2(c + Vector2(-8, -4) * s, Vector2(5, 8) * s), col)
	draw_colored_polygon(PackedVector2Array([c + Vector2(-3, -4) * s, c + Vector2(4, -9) * s, c + Vector2(4, 9) * s, c + Vector2(-3, 4) * s]), col)
	draw_arc(c + Vector2(4, 0) * s, 5.0 * s, -0.9, 0.9, 8, col, 2.0)
	draw_arc(c + Vector2(4, 0) * s, 9.0 * s, -0.9, 0.9, 8, col, 2.0)


func heart(c: Vector2, s: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 28:
		var t := TAU * float(i) / 28.0
		var x := 16.0 * pow(sin(t), 3.0)
		var y := -(13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t))
		pts.append(c + Vector2(x, y) * (s / 34.0))
	draw_colored_polygon(pts, col)


# ảnh bìa ở đầu menu (800x451 -> 480x270), mờ dần xuống nền menu
func draw_cover(path: String, bg: Color) -> void:
	if not tex.has(path):
		tex[path] = load(path)
	draw_rect(Rect2(0, 0, W, H), bg)
	draw_texture_rect(tex[path], Rect2(0, 0, W, 270), false)
	for i in 10:
		draw_rect(Rect2(0, 230 + i * 4, W, 4), Color(bg.r, bg.g, bg.b, float(i + 1) / 10.0))
