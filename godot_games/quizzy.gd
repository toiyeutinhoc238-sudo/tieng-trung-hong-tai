extends "res://base.gd"
# QUIZZY (giao diện anime dưới nước): trắc nghiệm 4 đáp án, 15 giây mỗi câu, 9 chế độ (Hán/Pinyin/Việt/Nghe/Hỗn hợp).
# Tự co theo màn hình: ngang (máy tính, điện thoại xoay ngang) hoặc dọc (điện thoại), không có viền đen.
# Luật giống bản web cũ: điểm = max(10, 50 x thời gian còn lại / 15), 3 tim ở chế độ Thử thách,
# chuỗi 10 câu đúng hồi 1 tim, Luyện tập không mất tim và chơi hết toàn bộ từ.

enum S { MENU, PLAY, PAUSE, OVER }

const TIME_MAX := 15.0
const MODES := [["zh-vi", "Hán → Việt"], ["vi-zh", "Việt → Hán"], ["zh-pinyin", "Hán → Pinyin"], ["pinyin-zh", "Pinyin → Hán"], ["pinyin-vi", "Pinyin → Việt"], ["audio-zh", "Nghe → Hán"], ["audio-vi", "Nghe → Việt"], ["audio-pinyin", "Nghe → Pinyin"], ["mix", "Hỗn hợp"]]
const ANS_COL := [Color("ef5b6b"), Color("2f7de1"), Color("e9a82a"), Color("1fa890")]
const MIX_MODES := ["zh-vi", "vi-zh", "zh-pinyin", "pinyin-zh", "pinyin-vi", "audio-zh", "audio-vi", "audio-pinyin"]
const INK := Color("14284f")
const NAVY := Color("1e4fa3")
const SKY := Color("8fd3ff")

var state: int = S.MENU
var mode: String = "zh-vi"
var practice: bool = true
var auto_speech: bool = true

var queue: Array = []
var total_q: int = 0
var asked: int = 0
var q: Dictionary = {}
var qmode: String = "zh-vi"
var options: Array = [] # {text, ok}
var answered: bool = false
var chosen: int = -1
var timer: float = TIME_MAX
var next_t: float = 0.0
var score: int = 0
var hearts: int = 3
var streak: int = 0
var correct_n: int = 0
var max_streak: int = 0
var wrong_words: Array = []
var mood: String = "idle"
var mood_t: float = 0.0
var say: String = "Cố lên nào!"
var victory: bool = false
var over_title: String = ""
var over_reason: String = ""
var petals: Array = [] # bong bóng, toạ độ theo tỉ lệ 0..1 của màn hình
var fish: Array = []
var popups: Array = []
var t_anim: float = 0.0
var shake: float = 0.0

var view := Vector2(480, 800) # kích thước khung vẽ hiện tại
var wide := false
var touch := false
var mouse := Vector2(-1000, -1000)
var hovering := false
var answer_rects: Array = []
var default_pool: Array = [] # từ có sẵn trong game: làm đáp án nhiễu khi sổ tay quá ít từ
var cover: Texture2D


func game_name() -> String:
	return "quizzy"


# đọc bằng giọng của web (/api/tts) như các trang khác; lỗi thì dùng giọng có sẵn của trình duyệt
func speak(text: String) -> void:
	if not embedded:
		return
	JavaScriptBridge.eval("(function(t){var done=false;function fb(){if(done)return;done=true;try{var u=new SpeechSynthesisUtterance(t);u.lang='zh-CN';u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}}try{var a=window.__tts||(window.__tts=new Audio());a.pause();a.onerror=fb;a.src='/api/tts?text='+encodeURIComponent(t)+'&voice=baidu-female&speed=3';var p=a.play();if(p)p.catch(function(e){if(e.name!=='AbortError')fb();});}catch(e){fb();}})(%s)" % JSON.stringify(text))


func on_ready_game() -> void:
	default_pool = words.duplicate()
	touch = DisplayServer.is_touchscreen_available()
	cover = load("res://assets/covers/cover_quizzy.jpg")
	get_window().size_changed.connect(_fit_screen)
	_fit_screen()
	var rng := RandomNumberGenerator.new()
	rng.seed = 5
	for i in 14:
		petals.append({"x": rng.randf(), "y": rng.randf(), "s": 8.0 + rng.randf() * 18.0, "v": 22.0 + rng.randf() * 30.0, "ph": rng.randf() * 6.0})
	for i in 5:
		fish.append({"x": rng.randf(), "y": 0.12 + rng.randf() * 0.8, "s": 14.0 + rng.randf() * 12.0, "v": (14.0 + rng.randf() * 18.0) * (1.0 if i % 2 == 0 else -1.0)})
	var cf := ConfigFile.new()
	if cf.load("user://quizzy.cfg") == OK:
		practice = bool(cf.get_value("g", "practice", true))
		auto_speech = bool(cf.get_value("g", "speech", true))
		mode = str(cf.get_value("g", "mode", "zh-vi"))
	on_words_changed()


# khung thiết kế theo hướng màn hình; phần dư được mở rộng thêm thay vì chừa viền đen
func _fit_screen() -> void:
	var win := get_window()
	var base := Vector2i(960, 540) if win.size.x > win.size.y * 1.05 else Vector2i(480, 800)
	if win.content_scale_aspect != Window.CONTENT_SCALE_ASPECT_EXPAND:
		win.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_EXPAND
	if win.content_scale_size != base:
		win.content_scale_size = base
	_sync_view()


func _sync_view() -> void:
	view = get_viewport_rect().size
	wide = view.x > view.y


func _save_prefs() -> void:
	var cf := ConfigFile.new()
	cf.load("user://quizzy.cfg")
	cf.set_value("g", "practice", practice)
	cf.set_value("g", "speech", auto_speech)
	cf.set_value("g", "mode", mode)
	cf.save("user://quizzy.cfg")


func on_words_changed() -> void:
	if competitive:
		practice = false


# ---------------------------------------------------------------- dữ liệu câu hỏi
func _clean(s: String) -> String:
	var out := s
	for pair in [["(", ")"], ["（", "）"]]:
		while true:
			var i := out.find(pair[0])
			var j := out.find(pair[1], i + 1)
			if i < 0 or j < 0:
				break
			out = out.substr(0, i) + out.substr(j + 1)
	out = out.strip_edges()
	return out if out != "" else s


func _field(w: Dictionary, kind: String) -> String:
	match kind:
		"word":
			var s := _clean(String(w["word"])).get_slice("|", 0).strip_edges() # "后 | 后边" -> "后"
			var k := s.find("/")
			return s.substr(0, k) if k > 0 else s
		"pinyin":
			var p := _clean(String(w["pinyin"])).replace("[", "").replace("]", "").get_slice("|", 0)
			var k2 := p.find("/")
			return (p.substr(0, k2) if k2 > 0 else p).strip_edges()
		_:
			return short_meaning(_clean(String(w["meaning"])), 44)


func _answer_kind(m: String) -> String:
	if m == "zh-vi" or m == "pinyin-vi" or m == "audio-vi":
		return "meaning"
	if m == "vi-zh" or m == "pinyin-zh" or m == "audio-zh":
		return "word"
	return "pinyin"


# đáp án nhiễu không được "cũng đúng": trùng chữ, trùng nghĩa hoặc đồng âm với phần đang hỏi
func _also_right(w: Dictionary, m: String) -> bool:
	var keys: Array = ["word"]
	if m.begins_with("audio"):
		keys = ["word", "pinyin"] # nghe giống hệt nhau
	elif m.begins_with("pinyin"):
		keys = ["pinyin"]
	elif m == "vi-zh":
		keys = ["meaning"]
	for k in keys:
		if _field(w, k).to_lower().replace(" ", "") == _field(q, k).to_lower().replace(" ", ""):
			return true
	return false


func start_game() -> void:
	if words.size() < 2:
		return
	run_id += 1
	score_reported = false
	score = 0
	hearts = 3
	streak = 0
	max_streak = 0
	correct_n = 0
	asked = 0
	victory = false
	wrong_words.clear()
	popups.clear()
	queue = words.duplicate()
	queue.shuffle()
	total_q = queue.size()
	state = S.PLAY
	_next_question()


func _next_question() -> void:
	if queue.size() == 0:
		victory = true
		_game_over("Hoàn thành!" if practice else "Chiến thắng!", "Bạn đã trả lời hết %d câu!" % total_q)
		return
	q = queue.pop_back()
	asked += 1
	answered = false
	chosen = -1
	timer = TIME_MAX
	qmode = mode
	if mode == "mix":
		qmode = MIX_MODES[randi() % MIX_MODES.size()]
	var kind := _answer_kind(qmode)
	var right := _field(q, kind)
	var opts: Array = [{"text": right, "ok": true}]
	var seen := {right: true}
	for source in [words, default_pool]:
		var tries := 0
		while opts.size() < 4 and tries < 400 and source.size() > 0:
			tries += 1
			var w: Dictionary = source[randi() % source.size()]
			var v := _field(w, kind)
			if v != "" and not seen.has(v) and not _also_right(w, qmode):
				seen[v] = true
				opts.append({"text": v, "ok": false})
	opts.shuffle()
	options = opts
	mood = "idle"
	say = ["Chọn đáp án đúng nhé!", "Cố lên nào!", "Nhanh tay lên!", "Bạn làm được mà!"][randi() % 4]
	if qmode.begins_with("audio") or auto_speech:
		_say_word()


func _say_word() -> void:
	speak(_field(q, "word"))


func _answer(i: int) -> void:
	if answered or state != S.PLAY or i >= options.size():
		return
	answered = true
	chosen = i
	var ok: bool = i >= 0 and options[i]["ok"]
	if ok:
		var pts := maxi(10, int(floor(timer / TIME_MAX * 50.0)))
		score += pts
		streak += 1
		correct_n += 1
		max_streak = maxi(max_streak, streak)
		mood = "happy"
		say = ["Chính xác!", "Giỏi quá!", "Tuyệt vời!", "Xuất sắc!"][randi() % 4]
		if i < answer_rects.size():
			var at: Vector2 = answer_rects[i].get_center()
			popups.append({"text": "+%d" % pts, "x": at.x, "y": at.y, "t": 1.2})
		beep(660.0, 0.1)
		beep(990.0, 0.14, "triangle")
		if streak % 10 == 0:
			if not practice and hearts < 3:
				hearts += 1
				say = "Chuỗi %d! Hồi 1 tim!" % streak
			else:
				say = "Chuỗi %d câu đúng!" % streak
		next_t = 1.5
	else:
		streak = 0
		mood = "sad"
		shake = 0.35
		say = "Hết giờ rồi!" if i < 0 else "Tiếc quá, sai rồi!"
		beep(200.0, 0.25, "sawtooth", 0.05)
		var key := String(q["word"])
		var dup := false
		for w in wrong_words:
			if w["word"] == key:
				dup = true
		if not dup:
			wrong_words.append(q)
		if not practice:
			hearts -= 1
		next_t = 2.2
	post({"type": "game-word", "word": q["word"], "ok": ok})
	post({"type": "game-progress", "run": run_id, "score": score})
	mood_t = 0.0


func _game_over(title: String, reason: String) -> void:
	over_title = title
	over_reason = reason
	state = S.OVER
	if score > best_score:
		best_score = score
		save_best()
	_report()


func _report() -> void:
	report_score(score, {"correct": correct_n, "streak": max_streak})


# ---------------------------------------------------------------- vòng lặp / nhập liệu
func update_game(delta: float) -> void:
	_sync_view()
	mouse = get_local_mouse_position()
	t_anim += delta
	mood_t += delta
	for p in petals:
		p["y"] -= p["v"] * delta / view.y
		if p["y"] < -0.05:
			p["y"] = 1.05
	for f in fish:
		f["x"] = wrapf(f["x"] + f["v"] * delta / view.x, -0.1, 1.1)
	shake = maxf(0.0, shake - delta)
	if state != S.PLAY:
		return
	for p in popups:
		p["t"] -= delta
		p["y"] -= 40.0 * delta
	popups = popups.filter(func(p): return p["t"] > 0.0)
	if not answered:
		timer -= delta
		if timer <= 0.0:
			timer = 0.0
			_answer(-1)
	else:
		next_t -= delta
		if next_t <= 0.0:
			if not practice and hearts <= 0:
				_game_over("Hết tim!", "Bạn đã dùng hết số mạng sống!")
			else:
				_next_question()


func on_key(k: int) -> void:
	var enter := k == KEY_ENTER or k == KEY_KP_ENTER
	match state:
		S.MENU:
			if enter:
				start_game()
		S.PLAY:
			if k >= KEY_1 and k <= KEY_4:
				_answer(k - KEY_1)
			elif k >= KEY_KP_1 and k <= KEY_KP_4:
				_answer(k - KEY_KP_1)
			elif k >= KEY_A and k <= KEY_D:
				_answer(k - KEY_A)
			elif k == KEY_SPACE:
				_say_word()
			elif k == KEY_ESCAPE or k == KEY_P:
				state = S.PAUSE
		S.PAUSE:
			if k == KEY_ESCAPE or k == KEY_P:
				state = S.PLAY
		S.OVER:
			if enter:
				start_game()


func on_button(id: String) -> void:
	if id.begins_with("mode"):
		mode = MODES[int(id.substr(4))][0]
		_save_prefs()
	elif id == "practice":
		practice = true
		_save_prefs()
	elif id == "challenge":
		practice = false
		_save_prefs()
	elif id == "speech":
		auto_speech = not auto_speech
		_save_prefs()
	elif id == "start" or id == "again":
		start_game()
	elif id == "restart":
		_report()
		start_game()
	elif id == "menu":
		_report()
		state = S.MENU
	elif id == "exit":
		_report()
		post({"type": "game-exit"})
	elif id == "pause":
		if state == S.PLAY:
			state = S.PAUSE
	elif id == "resume":
		state = S.PLAY
	elif id == "speak":
		_say_word()
	elif id.begins_with("say"):
		speak(_field(wrong_words[int(id.substr(3))], "word"))
	elif id.begins_with("ans"):
		_answer(int(id.substr(3)))


# ---------------------------------------------------------------- thành phần vẽ chung
func _hot(r: Rect2) -> bool:
	if touch or not r.has_point(mouse):
		return false
	hovering = true
	return true


func _has_cjk(s: String) -> bool:
	for i in s.length():
		if s.unicode_at(i) >= 0x2e80:
			return true
	return false


# cỡ chữ lớn nhất (từ max_size giảm dần) để đoạn chữ lọt khung trong max_lines dòng
func _fit_font(s: String, area: Vector2, max_size: int, min_size: int, max_lines: int) -> int:
	var cjk := _has_cjk(s)
	var sz := max_size
	while sz > min_size:
		var fits := true
		if max_lines == 1:
			fits = font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x <= area.x
		else:
			var m := font.get_multiline_string_size(s, HORIZONTAL_ALIGNMENT_CENTER, area.x, sz, -1)
			var lines := int(round(m.y / font.get_height(sz)))
			fits = lines <= max_lines and lines * sz * 1.25 <= area.y
			if fits and not cjk: # không để một từ tiếng Việt bị cắt đôi
				for part in s.split(" ", false):
					if font.get_string_size(part, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x > area.x:
						fits = false
		if fits:
			break
		sz -= 2
	return maxi(sz, min_size)


# chữ canh giữa khung: một dòng thì tự đặt đường chân chữ, vì số đo của font Khải làm wrap_center lệch xuống
func _center_text(s: String, area: Rect2, size: int, col: Color, lines: int) -> void:
	if font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x <= area.size.x:
		draw_string(font, Vector2(area.position.x, area.get_center().y + size * 0.37), s, HORIZONTAL_ALIGNMENT_CENTER, area.size.x, size, col)
	else:
		wrap_center(s, area, size, col, lines)


# một dòng chữ canh giữa trong khung, tự thu nhỏ cho vừa
func _line(s: String, r: Rect2, size: int, col: Color) -> void:
	var sz := _fit_font(s, r.size, size, 11, 1)
	draw_string(font, Vector2(r.position.x, r.get_center().y + sz * 0.36), s, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, sz, col)


# chữ có viền, đọc rõ trên nền nước
func _otxt(s: String, c: Vector2, size: int, col: Color) -> void:
	var at := Vector2(c.x - 300.0, c.y)
	draw_string_outline(font, at, s, HORIZONTAL_ALIGNMENT_CENTER, 600.0, size, 8, Color(0.04, 0.11, 0.33, 0.85 * col.a))
	draw_string(font, at, s, HORIZONTAL_ALIGNMENT_CENTER, 600.0, size, col)


func _panel(r: Rect2, col: Color = Color(1, 1, 1, 0.95), border: Color = SKY, radius: float = 22.0) -> void:
	box(Rect2(r.position + Vector2(0, 6), r.size), Color(0.02, 0.08, 0.26, 0.3), radius)
	box(r, col, radius, border, 2)


# nút có mép dưới đậm, sáng lên khi rê chuột
func _btn(id: String, r: Rect2, label: String, col: Color, size: int = 20, txt_col: Color = Color.WHITE) -> void:
	buttons.append({"id": id, "rect": r})
	var hot := _hot(r)
	box(Rect2(r.position + Vector2(0, 4), r.size), col.darkened(0.4), 14)
	box(r, col.lightened(0.12) if hot else col, 14, Color(1, 1, 1, 0.35), 2)
	_line(label, r.grow_individual(-6, 0, -6, 0), size, txt_col)


func _icon_btn(id: String, c: Vector2, r: float, icon: String, active: bool) -> void:
	var rect := Rect2(c - Vector2(r, r) * 1.25, Vector2(r, r) * 2.5)
	var hot := false
	if active:
		buttons.append({"id": id, "rect": rect})
		hot = _hot(rect)
	draw_circle(c, r + 3.0, Color(SKY, 0.8))
	draw_circle(c, r, Color("3b93ea") if hot else Color("2567b8"))
	if icon == "pause":
		draw_rect(Rect2(c + Vector2(-7, -8), Vector2(5, 16)), Color.WHITE)
		draw_rect(Rect2(c + Vector2(2, -8), Vector2(5, 16)), Color.WHITE)
	else:
		speaker_icon(c, r / 17.0)


func _tex_round(t: Texture2D, r: Rect2, rad: float) -> void:
	var pts := PackedVector2Array()
	var corners := [[r.position + Vector2(rad, rad), PI], [Vector2(r.end.x - rad, r.position.y + rad), PI * 1.5], [r.end - Vector2(rad, rad), 0.0], [Vector2(r.position.x + rad, r.end.y - rad), PI * 0.5]]
	for c in corners:
		for i in 7:
			var a: float = c[1] + PI * 0.5 * i / 6.0
			pts.append(c[0] + Vector2(cos(a), sin(a)) * rad)
	var uvs := PackedVector2Array()
	for p in pts:
		uvs.append((p - r.position) / r.size)
	draw_colored_polygon(pts, Color.WHITE, uvs, t)


func _mascot(center: Vector2, width: float) -> void:
	var mname := "mascot_" + mood
	var bob := sin(t_anim * 2.2) * 3.0
	if mood == "happy" and mood_t < 0.5:
		bob -= sin(mood_t / 0.5 * PI) * 10.0
	blit(mname, center + Vector2(0, bob), fit(mname, width))


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	_sync_view()
	hovering = false
	_draw_bg()
	if state == S.MENU:
		_draw_menu()
	elif state == S.OVER:
		_draw_over()
	else:
		_draw_play(state == S.PLAY)
		if state == S.PAUSE:
			_draw_pause()
	Input.set_default_cursor_shape(Input.CURSOR_POINTING_HAND if hovering else Input.CURSOR_ARROW)


func _draw_bg() -> void:
	var w := view.x
	var h := view.y
	var top := Color("8fd6ff")
	var mid := Color("2e78d0")
	var bot := Color("0a2466")
	var half := h * 0.45
	draw_polygon(PackedVector2Array([Vector2(0, 0), Vector2(w, 0), Vector2(w, half), Vector2(0, half)]), PackedColorArray([top, top, mid, mid]))
	draw_polygon(PackedVector2Array([Vector2(0, half), Vector2(w, half), Vector2(w, h), Vector2(0, h)]), PackedColorArray([mid, mid, bot, bot]))
	# tia sáng xuyên mặt nước
	var rays := int(w / 160.0) + 2
	for i in rays:
		var x := (i + 0.3) * w / rays + sin(t_anim * 0.4 + i) * 24.0
		blit("deco_ray", Vector2(x, h * 0.32), Vector2(110, h * 0.75), 0.12, Color(1, 1, 1, 0.18 + 0.08 * sin(t_anim * 0.7 + i * 1.7)))
	for f in fish:
		var dirx: float = -1.0 if f["v"] > 0.0 else 1.0
		draw_set_transform(Vector2(f["x"] * w, f["y"] * h + sin(t_anim + f["s"]) * 6.0), 0.0, Vector2(dirx, 1.0))
		draw_texture_rect(art("deco_fish"), Rect2(Vector2(-f["s"], -f["s"] * 0.5), Vector2(f["s"] * 2.0, f["s"])), false, Color(1, 1, 1, 0.45))
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	for p in petals:
		blit("deco_bubble", Vector2(p["x"] * w + sin(t_anim * 0.8 + p["ph"]) * 10.0, p["y"] * h), Vector2(p["s"], p["s"]), 0.0, Color(1, 1, 1, 0.4))


func _draw_play(active: bool) -> void:
	var pad := 22.0 if wide else 14.0
	var hud := Rect2(pad, 12, view.x - pad * 2, 56)
	_draw_hud(hud, active)
	_draw_timer(Rect2(pad + 2, hud.end.y + 12, view.x - pad * 2 - 48, 12))
	var card: Rect2
	var ans: Rect2
	if wide:
		var ans_h := clampf(view.y * 0.4, 190.0, 300.0)
		ans = Rect2(pad, view.y - ans_h - 18, view.x - pad * 2, ans_h)
		var side := clampf(view.x * 0.2, 170.0, 240.0)
		card = Rect2(pad + side + 14, 118, view.x - pad * 2 - side - 14, ans.position.y - 118 - 18)
		var bubble := Rect2(pad, 102, side, 48)
		_draw_bubble(bubble, true)
		var mw := minf(side * 0.8, (ans.position.y - bubble.end.y - 16.0) / 1.222)
		_mascot(Vector2(bubble.get_center().x, ans.position.y - 6.0 - mw * 0.611), mw)
	else:
		card = Rect2(pad, 222, view.x - pad * 2, clampf(view.y * 0.2, 150.0, 230.0))
		ans = Rect2(pad, card.end.y + 22, view.x - pad * 2, view.y - card.end.y - 38)
		_draw_bubble(Rect2(pad, 112, view.x - pad * 2 - 134, 56), false)
		_mascot(Vector2(view.x - pad - 56, 158), 104)
	answer_rects = _answer_layout(ans)
	_draw_card(card, active)
	_draw_answers(active)
	for p in popups:
		_otxt(String(p["text"]), Vector2(p["x"], p["y"]), 42, Color(1, 0.87, 0.22, clampf(p["t"] * 2.0, 0.0, 1.0)))


func _draw_hud(r: Rect2, active: bool) -> void:
	_panel(r, Color(1, 1, 1, 0.92), SKY, 18)
	var cy := r.get_center().y
	txt("ĐIỂM", Vector2(r.position.x + 16, cy - 7), 11, Color("5b7fb5"))
	txt(str(score), Vector2(r.position.x + 16, cy + 18), 24, NAVY)
	txt("Câu %d/%d" % [asked, total_q], Vector2(r.position.x + (150 if wide else 96), cy + 6), 17, Color("2d4a7a"))
	var mid := r.position.x + r.size.x * (0.5 if wide else 0.57)
	if practice:
		ctxt("Luyện tập", mid, cy + 6, 15, Color("5b7fb5"))
	else:
		for i in 3:
			heart(Vector2(mid + (i - 1) * 28, cy), 24, Color("ef4444") if i < hearts else Color("c3d1e8"))
	if streak >= 2:
		var chip := Rect2(r.end.x - (138 if wide else 112), cy - 14, 58 if wide else 52, 28)
		box(chip, Color("fff0d8"), 14, Color("f59e0b"), 2)
		_line("x%d" % streak, chip, 17, Color("b4470a"))
	_icon_btn("pause", Vector2(r.end.x - 30, cy), 19.0, "pause", active)


func _draw_timer(bar: Rect2) -> void:
	var frac := clampf(timer / TIME_MAX, 0.0, 1.0)
	var col := Color("22c55e") if frac > 0.6 else (Color("f59e0b") if frac > 0.3 else Color("ef4444"))
	box(bar, Color(1, 1, 1, 0.55), 6)
	if frac > 0.02:
		box(Rect2(bar.position, Vector2(bar.size.x * frac, bar.size.y)), col, 6)
	_otxt(str(int(ceil(timer))), Vector2(bar.end.x + 24, bar.end.y + 2), 20, Color.WHITE)


func _draw_bubble(r: Rect2, tail_down: bool) -> void:
	_panel(r, Color(1, 1, 1, 0.96), SKY, 18)
	var pts: PackedVector2Array
	if tail_down:
		var x := r.get_center().x
		pts = PackedVector2Array([Vector2(x - 12, r.end.y - 2), Vector2(x, r.end.y + 12), Vector2(x + 12, r.end.y - 2)])
	else:
		var y := r.get_center().y
		pts = PackedVector2Array([Vector2(r.end.x - 2, y - 12), Vector2(r.end.x + 16, y), Vector2(r.end.x - 2, y + 12)])
	draw_colored_polygon(pts, Color(1, 1, 1, 0.96))
	var inner := r.grow_individual(-10, -2, -10, -2)
	wrap_center(say, inner, _fit_font(say, inner.size, 18, 12, 2), Color("1e3a6e"), 2)


func _draw_card(card: Rect2, active: bool) -> void:
	card.position.x += sin(t_anim * 60.0) * 6.0 * (shake / 0.35)
	_panel(card, Color(1, 1, 1, 0.97), SKY, 24)
	var prompt := _prompt_text()
	var ribbon := Rect2(card.position.x + 18, card.position.y - 15, font.get_string_size(prompt, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x + 34, 30)
	box(ribbon, Color("2a8fe0"), 15, NAVY, 2)
	_line(prompt, ribbon, 15, Color.WHITE)
	var strip := Rect2(card.position.x + 12, card.end.y - 46, card.size.x - 24, 36)
	var area := Rect2(card.position.x + 16, card.position.y + 18, card.size.x - 32, strip.position.y - card.position.y - 22)
	if qmode.begins_with("audio"):
		var rr := minf(42.0, (area.size.y - 24.0) / 2.0)
		var c := Vector2(area.get_center().x, area.position.y + rr + 2.0)
		_icon_btn("speak", c, rr, "speaker", active)
		ctxt("Bấm loa để nghe lại", c.x, c.y + rr + 20, 13, Color("5b7fb5"))
	else:
		_icon_btn("speak", Vector2(card.end.x - 32, card.position.y + 32), 17.0, "speaker", active)
		var inner := area.grow_individual(-40, 0, -40, 0)
		var text := ""
		var col := INK
		var sz := 0
		var lines := 2
		match qmode:
			"zh-vi", "zh-pinyin":
				text = _field(q, "word")
				sz = _fit_font(text, inner.size, int(minf(108.0, inner.size.y * 0.82)), 28, lines)
			"vi-zh":
				text = _field(q, "meaning")
				lines = 3
				sz = _fit_font(text, inner.size, 44 if wide else 34, 16, lines)
			_:
				text = _field(q, "pinyin")
				col = Color("0e7490")
				sz = _fit_font(text, inner.size, 62 if wide else 46, 20, lines)
		_center_text(text, inner, sz, col, lines)
	# trả lời xong: hiện đủ chữ Hán, pinyin, nghĩa để nhớ luôn
	if answered:
		box(strip, Color("e8f5ff"), 14, Color("bfe3ff"), 2)
		_line("%s   %s   •   %s" % [_field(q, "word"), _field(q, "pinyin"), _field(q, "meaning")], strip.grow_individual(-10, 0, -10, 0), 20, NAVY)


func _prompt_text() -> String:
	match qmode:
		"zh-vi":
			return "Tìm nghĩa tiếng Việt"
		"vi-zh", "pinyin-zh":
			return "Tìm chữ Hán"
		"zh-pinyin":
			return "Tìm Pinyin"
		"pinyin-vi":
			return "Tìm nghĩa tiếng Việt"
		"audio-zh":
			return "Nghe và chọn chữ Hán"
		"audio-vi":
			return "Nghe và chọn nghĩa"
		_:
			return "Nghe và chọn Pinyin"


func _shape(c: Vector2, i: int, a: float) -> void:
	var s := 12.0
	var w := Color(1, 1, 1, a)
	match i:
		0:
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s, s * 0.8), c + Vector2(-s, s * 0.8)]), w)
		1:
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s, 0), c + Vector2(0, s), c + Vector2(-s, 0)]), w)
		2:
			draw_circle(c, s * 0.95, w)
		_:
			draw_rect(Rect2(c - Vector2(s, s) * 0.85, Vector2(s, s) * 1.7), w)


# màn ngang: lưới 2x2; màn dọc: 4 hàng
func _answer_layout(area: Rect2) -> Array:
	var rects := []
	if wide:
		var tile := (area.size - Vector2(16, 16)) / 2.0
		for i in 4:
			rects.append(Rect2(area.position + Vector2((i % 2) * (tile.x + 16), (i / 2) * (tile.y + 16)), tile))
	else:
		var h := minf((area.size.y - 36.0) / 4.0, 118.0)
		var y := area.position.y + maxf(0.0, area.size.y - h * 4.0 - 36.0) / 2.0
		for i in 4:
			rects.append(Rect2(area.position.x, y + i * (h + 12.0), area.size.x, h))
	return rects


func _draw_answers(active: bool) -> void:
	for i in options.size():
		var r: Rect2 = answer_rects[i]
		var col: Color = ANS_COL[i]
		var o: Dictionary = options[i]
		var alpha := 1.0
		var ring := Color(1, 1, 1, 0.55)
		var bw := 2
		if answered:
			if o["ok"]:
				ring = Color("fde047")
				bw = 6
			elif i == chosen:
				col = col.darkened(0.35)
				r.position.x += sin(t_anim * 70.0) * 5.0 * (shake / 0.35)
			else:
				alpha = 0.4
		elif active:
			buttons.append({"id": "ans%d" % i, "rect": r})
			if _hot(r):
				col = col.lightened(0.12)
				r.position.y -= 2.0
		box(Rect2(r.position + Vector2(0, 6), r.size), Color(col.darkened(0.45), alpha), 22)
		box(r, Color(col, alpha), 22, Color(ring, ring.a * alpha if bw == 2 else 1.0), bw)
		var icon := Vector2(r.position.x + 40, r.get_center().y)
		draw_circle(icon, 23.0, Color(0, 0, 0, 0.14 * alpha))
		_shape(icon, i, alpha)
		if not touch and not answered:
			txt(str(i + 1), Vector2(r.position.x + 10, r.position.y + 20), 13, Color(1, 1, 1, 0.7))
		var text: String = o["text"]
		var area := Rect2(r.position.x + 74, r.position.y + 4, r.size.x - 134, r.size.y - 8)
		var zh := _has_cjk(text)
		var lines := 2 if zh else 3
		var sz := _fit_font(text, area.size, int(minf(48.0, r.size.y * 0.55) if zh else minf(32.0, r.size.y * 0.4)), 13, lines)
		_center_text(text, area, sz, Color(1, 1, 1, alpha), lines)
		var mark := Vector2(r.end.x - 32, r.get_center().y)
		if answered and o["ok"]:
			draw_circle(mark, 19, Color("22c55e"))
			draw_polyline(PackedVector2Array([mark + Vector2(-9, 0), mark + Vector2(-2, 7), mark + Vector2(10, -7)]), Color.WHITE, 4.0)
		elif answered and i == chosen:
			draw_circle(mark, 19, Color("7f1d1d"))
			draw_line(mark + Vector2(-7, -7), mark + Vector2(7, 7), Color.WHITE, 4.0)
			draw_line(mark + Vector2(7, -7), mark + Vector2(-7, 7), Color.WHITE, 4.0)


func _draw_pause() -> void:
	draw_rect(Rect2(Vector2.ZERO, view), Color(0.02, 0.07, 0.2, 0.78))
	var items := [["resume", "Chơi tiếp", Color("1fa870")], ["restart", "Chơi lại từ đầu", Color("2a8fe0")], ["menu", "Màn hình chính", Color("3b5bdb")]]
	if embedded:
		items.append(["exit", "Thoát game", Color("64748b")])
	var w := minf(390.0, view.x - 36.0)
	var h := 92.0 + items.size() * 64.0
	var card := Rect2((view.x - w) / 2.0, (view.y - h) / 2.0, w, h)
	_panel(card, Color("12336f"), Color("5fb4ff"), 24)
	_otxt("TẠM DỪNG", Vector2(view.x / 2.0, card.position.y + 54), 34, Color.WHITE)
	for i in items.size():
		_btn(items[i][0], Rect2(card.position.x + 30, card.position.y + 80 + i * 64, w - 60, 50), items[i][1], items[i][2], 20)


func _draw_menu() -> void:
	var pad := 22.0 if wide else 14.0
	mood = "idle"
	if wide:
		var lw := clampf(view.x * 0.4, 300.0, 460.0)
		var ch := lw * 451.0 / 800.0
		var top := maxf(62.0, (view.y - ch - 150.0) / 2.0)
		var card := Rect2(pad, top, lw, ch)
		_draw_cover_card(card)
		_mascot(Vector2(card.position.x + 58, card.end.y + 82), 100)
		var tx := card.position.x + 124 + (lw - 124) / 2.0
		_otxt("Chọn 1 trong 4 đáp án", Vector2(tx, card.end.y + 46), 21, Color.WHITE)
		_otxt("%d từ  •  15 giây mỗi câu" % words.size(), Vector2(tx, card.end.y + 76), 17, Color("cfe4ff"))
		_otxt("Kỷ lục: %d điểm" % best_score, Vector2(tx, card.end.y + 110), 22, Color("fde047"))
		if not touch:
			_otxt("Phím 1–4 chọn, Space nghe lại", Vector2(tx, card.end.y + 138), 14, Color("cfe4ff"))
		_draw_setup(Rect2(pad * 2 + lw, 18, view.x - lw - pad * 3, view.y - 36))
	else:
		var cw := minf(view.x - pad * 2, view.y * 0.25 * 800.0 / 451.0)
		var card2 := Rect2((view.x - cw) / 2.0, 62, cw, cw * 451.0 / 800.0)
		_draw_cover_card(card2)
		var panel := _draw_setup(Rect2(pad, card2.end.y + 18, view.x - pad * 2, view.y - card2.end.y - 62))
		_otxt("Kỷ lục: %d điểm  •  %d từ" % [best_score, words.size()], Vector2(view.x / 2.0, minf(panel.end.y + 40, view.y - 16)), 18, Color("fde047"))
	if embedded:
		_btn("exit", Rect2(pad, 12, 104, 36), "← Thoát", Color("1d4a8a"), 15)


func _draw_cover_card(r: Rect2) -> void:
	_panel(r.grow(5), Color.WHITE, SKY, 26)
	_tex_round(cover, r, 22)


func _draw_setup(p: Rect2) -> Rect2:
	var bh := clampf((p.size.y - 264.0) / 3.0, 34.0, 58.0 if wide else 70.0)
	var used := 224.0 + bh * 3.0
	if not wide: # khung vừa khít nội dung, phần dư để lộ nền nước
		var h := minf(p.size.y, used + 56.0)
		p = Rect2(p.position.x, p.position.y + (p.size.y - h) * 0.35, p.size.x, h)
	_panel(p, Color(0.05, 0.15, 0.4, 0.82), Color("5fb4ff"), 24)
	var inner := p.grow(-16)
	var x := inner.position.x
	var y := inner.position.y + maxf(0.0, inner.size.y - used) / 2.0
	ctxt("Chọn kiểu câu hỏi", inner.get_center().x, y + 19, 20, Color("dbeafe"))
	y += 30.0
	var bw := (inner.size.x - 16.0) / 3.0
	var label_size := 19 # mọi nút cùng một cỡ chữ: lấy cỡ vừa với nhãn dài nhất
	for m in MODES:
		label_size = mini(label_size, _fit_font(m[1], Vector2(bw - 12.0, bh), 19, 11, 1))
	for i in MODES.size():
		var on: bool = mode == MODES[i][0]
		_btn("mode%d" % i, Rect2(x + (i % 3) * (bw + 8), y + (i / 3) * (bh + 8), bw, bh), MODES[i][1], Color("f08c14") if on else Color("245397"), label_size)
	y += bh * 3.0 + 16.0 + 12.0
	if competitive:
		_line("Thi đấu: 3 tim, tính điểm xếp hạng", Rect2(x, y, inner.size.x, 44), 19, Color("fde047"))
	else:
		var half := (inner.size.x - 10.0) / 2.0
		_btn("practice", Rect2(x, y, half, 42), "Luyện tập", Color("1f9d74") if practice else Color("245397"), 18)
		_btn("challenge", Rect2(x + half + 10, y, half, 42), "Thử thách (3 tim)", Color("1f9d74") if not practice else Color("245397"), 18)
	y += 44.0 + 12.0
	_btn("speech", Rect2(x + inner.size.x * 0.18, y, inner.size.x * 0.64, 36), "Đọc từ tự động: %s" % ("Bật" if auto_speech else "Tắt"), Color("245397"), 17)
	y += 38.0 + 14.0
	if words.size() < 2:
		_line("Cần ít nhất 2 từ vựng để chơi", Rect2(x, y, inner.size.x, 58), 17, Color("fca5a5"))
	else:
		_btn("start", Rect2(x + inner.size.x * 0.12, y, inner.size.x * 0.76, 58), "BẮT ĐẦU", Color("ef5b6b"), 28)
	return p


func _draw_over() -> void:
	var good := victory or correct_n * 2 >= asked
	var mn := "mascot_happy" if good else "mascot_sad"
	if wide:
		var cw := minf(view.x - 44.0, 1060.0)
		var x := (view.x - cw) / 2.0
		var h := view.y - 134.0
		blit(mn, Vector2(x + cw * 0.12, 134), fit(mn, 150.0))
		_otxt(over_title, Vector2(x + cw * 0.12, 270), 30, Color.WHITE)
		wrap_center(over_reason, Rect2(x, 280, cw * 0.24, 60), 16, Color("e0efff"), 3)
		_draw_stats(Rect2(x + cw * 0.26, 30, cw * 0.32, h))
		_draw_review(Rect2(x + cw * 0.6, 30, cw * 0.4, h))
		var by := view.y - 82.0
		var total := 250.0 + 210.0 + 28.0 + (170.0 + 14.0 if embedded else 0.0) - 14.0
		var bx := (view.x - total) / 2.0
		_btn("again", Rect2(bx, by, 250, 56), "CHƠI LẠI", Color("ef5b6b"), 24)
		_btn("menu", Rect2(bx + 264, by, 210, 56), "Màn hình chính", Color("3b5bdb"), 18)
		if embedded:
			_btn("exit", Rect2(bx + 488, by, 170, 56), "Thoát", Color("64748b"), 18)
	else:
		blit(mn, Vector2(view.x / 2.0, 92), fit(mn, 116.0))
		_otxt(over_title, Vector2(view.x / 2.0, 196), 28, Color.WHITE)
		_line(over_reason, Rect2(14, 204, view.x - 28, 28), 15, Color("e0efff"))
		_draw_stats(Rect2(24, 240, view.x - 48, 172))
		_draw_review(Rect2(24, 426, view.x - 48, view.y - 426 - 150))
		var by2 := view.y - 134.0
		_btn("again", Rect2(40, by2, view.x - 80, 56), "CHƠI LẠI", Color("ef5b6b"), 24)
		if embedded:
			var half := (view.x - 92.0) / 2.0
			_btn("menu", Rect2(40, by2 + 70, half, 46), "Màn hình chính", Color("3b5bdb"), 16)
			_btn("exit", Rect2(52 + half, by2 + 70, half, 46), "Thoát", Color("64748b"), 16)
		else:
			_btn("menu", Rect2(40, by2 + 70, view.x - 80, 46), "Màn hình chính", Color("3b5bdb"), 16)


func _draw_stats(r: Rect2) -> void:
	_panel(r)
	var tall := r.size.y > 240.0
	var y := r.position.y + (r.size.y / 2.0 - 110.0 if tall else 4.0)
	_line("%d điểm" % score, Rect2(r.position.x, y, r.size.x, 56 if tall else 44), 44 if tall else 32, Color("ef5b6b"))
	y += 82.0 if tall else 60.0
	for row in [["Câu đúng", "%d / %d" % [correct_n, asked]], ["Chuỗi đúng dài nhất", str(max_streak)], ["Kỷ lục", str(best_score)]]:
		txt(String(row[0]), Vector2(r.position.x + 22, y + 6), 17, Color("2d4a7a"))
		txt(String(row[1]), Vector2(r.position.x, y + 6), 18, NAVY, HORIZONTAL_ALIGNMENT_RIGHT, r.size.x - 22)
		y += 44.0 if tall else 36.0


func _draw_review(r: Rect2) -> void:
	_panel(r)
	ctxt("Từ cần ôn lại", r.get_center().x, r.position.y + 30, 17, NAVY)
	if wrong_words.is_empty():
		wrap_center("Không sai câu nào. Tuyệt vời!", r.grow(-20), 20, Color("1fa870"), 3)
		return
	var room := maxi(1, int((r.size.y - 50.0) / 38.0))
	var n := mini(wrong_words.size(), room)
	if wrong_words.size() > room:
		n = maxi(1, room - 1)
	var y := r.position.y + 44.0
	for i in n:
		var w: Dictionary = wrong_words[i]
		var row := Rect2(r.position.x + 12, y, r.size.x - 24, 34)
		buttons.append({"id": "say%d" % i, "rect": row})
		box(row, Color("dbeeff") if _hot(row) else Color("eef7ff"), 10)
		draw_circle(Vector2(row.position.x + 18, row.get_center().y), 11.0, Color("2567b8"))
		speaker_icon(Vector2(row.position.x + 18, row.get_center().y), 0.6)
		_line("%s   %s   •   %s" % [_field(w, "word"), _field(w, "pinyin"), _field(w, "meaning")], row.grow_individual(-36, 0, -8, 0), 17, Color("1e3a6e"))
		y += 38.0
	if wrong_words.size() > n:
		ctxt("và %d từ nữa" % (wrong_words.size() - n), r.get_center().x, y + 20, 14, Color("5b7fb5"))
