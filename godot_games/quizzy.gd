extends "res://base.gd"
# QUIZZY (giao diện anime): trắc nghiệm 4 đáp án, 15 giây mỗi câu, 9 chế độ (Hán/Pinyin/Việt/Nghe/Hỗn hợp).
# Luật giống bản web cũ: điểm = max(10, 50 x thời gian còn lại / 15), 3 tim ở chế độ Thử thách,
# chuỗi 10 câu đúng hồi 1 tim, Luyện tập không mất tim và chơi hết toàn bộ từ.

enum S { MENU, PLAY, PAUSE, OVER }

const TIME_MAX := 15.0
const MODES := [["zh-vi", "Hán → Việt"], ["vi-zh", "Việt → Hán"], ["zh-pinyin", "Hán → Pinyin"], ["pinyin-zh", "Pinyin → Hán"], ["pinyin-vi", "Pinyin → Việt"], ["audio-zh", "Nghe → Hán"], ["audio-vi", "Nghe → Việt"], ["audio-pinyin", "Nghe → Pinyin"], ["mix", "Hỗn hợp"]]
const ANS_COL := [Color("ef5b6b"), Color("2f7de1"), Color("e9a82a"), Color("1fa890")]
const MIX_MODES := ["zh-vi", "vi-zh", "zh-pinyin", "pinyin-zh", "pinyin-vi", "audio-zh", "audio-vi", "audio-pinyin"]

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
var petals: Array = []
var fish: Array = []
var popups: Array = []
var t_anim: float = 0.0
var shake: float = 0.0


func game_name() -> String:
	return "quizzy"


func on_ready_game() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 5
	for i in 16:
		petals.append({"x": rng.randf() * W, "y": rng.randf() * H, "s": 10.0 + rng.randf() * 22.0, "v": 22.0 + rng.randf() * 30.0, "ph": rng.randf() * 6.0, "r": rng.randf() * TAU})
	for i in 4:
		fish.append({"x": rng.randf() * W, "y": 110.0 + rng.randf() * 600.0, "s": 14.0 + rng.randf() * 12.0, "v": (12.0 + rng.randf() * 16.0) * (1.0 if i % 2 == 0 else -1.0)})
	var cf := ConfigFile.new()
	if cf.load("user://quizzy.cfg") == OK:
		practice = bool(cf.get_value("g", "practice", true))
		auto_speech = bool(cf.get_value("g", "speech", true))
		mode = str(cf.get_value("g", "mode", "zh-vi"))
	on_words_changed()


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
			var s := _clean(String(w["word"]))
			var k := s.find("/")
			return s.substr(0, k) if k > 0 else s
		"pinyin":
			var p := _clean(String(w["pinyin"])).replace("[", "").replace("]", "")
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


func start_game() -> void:
	if words.size() < 4:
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
	var tries := 0
	while opts.size() < 4 and tries < 400:
		tries += 1
		var w: Dictionary = words[randi() % words.size()]
		var v := _field(w, kind)
		if v != "" and not seen.has(v):
			seen[v] = true
			opts.append({"text": v, "ok": false})
	opts.shuffle()
	options = opts
	mood = "idle"
	say = ["Chọn đáp án đúng nhé!", "Cố lên nào!", "Nhanh tay lên!", "Bạn làm được mà!"][randi() % 4]
	if qmode.begins_with("audio") or auto_speech:
		speak(_field(q, "word"))


func _answer(i: int) -> void:
	if answered or state != S.PLAY:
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
		popups.append({"text": "+%d" % pts, "x": 240.0, "y": 360.0, "t": 1.2})
		beep(660.0, 0.1)
		beep(990.0, 0.14, "triangle")
		if streak % 10 == 0:
			if not practice and hearts < 3:
				hearts += 1
				say = "Chuỗi %d! Hồi 1 tim!" % streak
			else:
				say = "Chuỗi %d câu đúng!" % streak
		next_t = 1.4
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
		next_t = 1.8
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
	report_score(score, {"correct": correct_n, "streak": max_streak})


# ---------------------------------------------------------------- vòng lặp / nhập liệu
func update_game(delta: float) -> void:
	t_anim += delta
	for p in petals:
		p["y"] -= p["v"] * delta
		p["x"] += sin(t_anim * 0.8 + p["ph"]) * 18.0 * delta
		p["r"] += delta * 0.6
		if p["y"] < -30.0:
			p["y"] = H + 30.0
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
	if state == S.PLAY:
		if k >= KEY_1 and k <= KEY_4:
			_answer(k - KEY_1)
		elif k >= KEY_A and k <= KEY_D:
			_answer(k - KEY_A)
		elif k == KEY_ESCAPE or k == KEY_P:
			state = S.PAUSE
	elif state == S.PAUSE and (k == KEY_ESCAPE or k == KEY_P):
		state = S.PLAY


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
	elif id == "menu":
		report_score(score, {"correct": correct_n, "streak": max_streak})
		state = S.MENU
	elif id == "exit":
		report_score(score, {"correct": correct_n, "streak": max_streak})
		post({"type": "game-exit"})
	elif id == "pause":
		if state == S.PLAY:
			state = S.PAUSE
	elif id == "resume":
		state = S.PLAY
	elif id == "speak":
		speak(_field(q, "word"))
	elif id.begins_with("ans"):
		_answer(int(id.substr(3)))


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	if state == S.MENU:
		_draw_menu()
		return
	_draw_bg()
	_draw_hud()
	_draw_question()
	_draw_answers()
	for p in popups:
		ctxt(String(p["text"]), p["x"], p["y"], 34, Color(1, 0.85, 0.2, clampf(p["t"] * 2.0, 0.0, 1.0)))
	if state == S.PAUSE:
		draw_rect(Rect2(0, 0, W, H), Color(0.03, 0.1, 0.25, 0.8))
		ctxt("TẠM DỪNG", W / 2.0, 330, 40, Color.WHITE)
		button("resume", Rect2(120, 370, 240, 56), "Chơi tiếp", Color("2a8fe0"), 24)
		button("menu", Rect2(120, 440, 240, 56), "Về màn hình chính", Color("3b5bdb"), 20)
	elif state == S.OVER:
		_draw_over()


func _draw_bg() -> void:
	var a := Color("9bdcff")
	var b := Color("0a2a6e")
	for i in 40:
		draw_rect(Rect2(0, i * 20.0, W, 21), a.lerp(b, pow(float(i) / 39.0, 0.8)))
	# tia sáng xuyên mặt nước
	for i in 5:
		var x := 40.0 + i * 100.0 + sin(t_anim * 0.4 + i) * 24.0
		blit("deco_ray", Vector2(x, 260), Vector2(110, 560), 0.12, Color(1, 1, 1, 0.22 + 0.1 * sin(t_anim * 0.7 + i * 1.7)))
	for f in fish:
		f["x"] += f["v"] * 0.016
		if f["x"] > W + 60.0:
			f["x"] = -60.0
		if f["x"] < -60.0 - 1.0 and f["v"] < 0.0:
			f["x"] = W + 60.0
		var dirx: float = 1.0 if f["v"] > 0.0 else -1.0
		draw_set_transform(Vector2(f["x"], f["y"] + sin(t_anim + f["x"] * 0.02) * 6.0), 0.0, Vector2(dirx * -1.0, 1.0))
		draw_texture_rect(art("deco_fish"), Rect2(Vector2(-f["s"], -f["s"] * 0.5), Vector2(f["s"] * 2.0, f["s"])), false, Color(1, 1, 1, 0.55))
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	for p in petals:
		blit("deco_bubble", Vector2(p["x"], p["y"]), Vector2(p["s"], p["s"]), 0.0, Color(1, 1, 1, 0.75))


func _draw_hud() -> void:
	box(Rect2(8, 8, W - 16, 44), Color(1, 1, 1, 0.78), 14, Color("8fd3ff"), 2)
	txt("ĐIỂM", Vector2(22, 24), 10, Color("5b7fb5"))
	txt(str(score), Vector2(22, 44), 20, Color("1e4fa3"))
	txt("Câu %d/%d" % [asked, total_q], Vector2(120, 38), 15, Color("2d4a7a"))
	if practice:
		txt("Luyện tập", Vector2(262, 38), 13, Color("5b7fb5"))
	else:
		for i in 3:
			heart(Vector2(268 + i * 26, 31), 20, Color("ef4444") if i < hearts else Color("b8c8e0"))
	if streak >= 2:
		txt("x%d" % streak, Vector2(350, 38), 16, Color("f97316"))
	round_button("pause", Vector2(W - 34, 30), 15.0, "II", 13, 0, 0.55)
	# thanh thời gian
	var frac := clampf(timer / TIME_MAX, 0.0, 1.0)
	box(Rect2(20, 60, W - 40, 12), Color(1, 1, 1, 0.6), 6)
	var tc := Color("22c55e") if frac > 0.6 else (Color("f59e0b") if frac > 0.3 else Color("ef4444"))
	if frac > 0.0:
		box(Rect2(20, 60, (W - 40) * frac, 12), tc, 6)


func _draw_question() -> void:
	# nhân vật + lời thoại
	var bob := sin(t_anim * 2.2) * 2.0
	var mname := "mascot_" + mood
	blit(mname, Vector2(395, 150 + bob), fit(mname, 120.0))
	var bubble := Rect2(16, 86, 262, 56)
	box(bubble, Color(1, 1, 1, 0.95), 18, Color("8fd3ff"), 2)
	draw_colored_polygon(PackedVector2Array([Vector2(278, 100), Vector2(300, 112), Vector2(278, 126)]), Color(1, 1, 1, 0.95))
	wrap_center(say, Rect2(bubble.position.x + 10, bubble.position.y, bubble.size.x - 20, bubble.size.y), 17, Color("1e3a6e"), 2)
	# thẻ câu hỏi
	var ox := sin(t_anim * 60.0) * 5.0 * (shake / 0.35)
	var card := Rect2(20 + ox, 214, W - 40, 122)
	box(Rect2(card.position + Vector2(0, 5), card.size), Color(0.02, 0.1, 0.3, 0.25), 22)
	box(card, Color(1, 1, 1, 0.97), 22, Color("8fd3ff"), 4)
	# nhãn kiểu ruy-băng
	var prompt := _prompt_text()
	box(Rect2(34 + ox, 196, 220, 28), Color("2a8fe0"), 14, Color("1e4fa3"), 2)
	ctxt(prompt, 144.0 + ox, 216, 14, Color.WHITE)
	if qmode.begins_with("audio"):
		round_button("speak", Vector2(W / 2.0, 285), 30.0, "", 16, 0, 0.9)
		speaker_icon(Vector2(W / 2.0, 285), 1.9)
		ctxt("Bấm loa để nghe lại", W / 2.0, 330, 12, Color("5b7fb5"))
		return
	var qs := ""
	var size := 40
	var col := Color("14284f")
	match qmode:
		"zh-vi", "zh-pinyin":
			qs = _field(q, "word")
			size = 62 if qs.length() <= 2 else (48 if qs.length() <= 4 else 34)
		"vi-zh":
			qs = _field(q, "meaning")
			size = 28
		_:
			qs = _field(q, "pinyin")
			size = 44 if qs.length() <= 8 else 32
			col = Color("0e7490")
	round_button("speak", Vector2(W - 54 + ox, 252), 18.0, "", 16, 0, 0.85)
	speaker_icon(Vector2(W - 54 + ox, 252), 1.1)
	wrap_center(qs, Rect2(40 + ox, 226, W - 130, 106), size, col, 3)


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


func _shape(c: Vector2, i: int) -> void:
	var s := 12.0
	var w := Color.WHITE
	match i:
		0:
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s, s * 0.8), c + Vector2(-s, s * 0.8)]), w)
		1:
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s, 0), c + Vector2(0, s), c + Vector2(-s, 0)]), w)
		2:
			draw_circle(c, s * 0.95, w)
		_:
			draw_rect(Rect2(c - Vector2(s, s) * 0.85, Vector2(s, s) * 1.7), w)


func _draw_answers() -> void:
	for i in options.size():
		var r := Rect2(20, 352 + i * 98, W - 40, 88)
		var col: Color = ANS_COL[i]
		var o: Dictionary = options[i]
		var alpha := 1.0
		var ring := Color(1, 1, 1, 0.6)
		var bw := 2
		if answered:
			if o["ok"]:
				ring = Color("fde047")
				bw = 5
			elif i == chosen:
				col = col.darkened(0.35)
				r.position.x += sin(t_anim * 70.0) * 4.0 * (shake / 0.35)
			else:
				alpha = 0.4
		else:
			buttons.append({"id": "ans%d" % i, "rect": r})
		box(Rect2(r.position + Vector2(0, 5), r.size), Color(0.02, 0.08, 0.25, 0.3 * alpha), 20)
		box(r, Color(col.r, col.g, col.b, alpha), 20, Color(ring.r, ring.g, ring.b, ring.a * alpha if bw == 2 else 1.0), bw)
		_shape(r.position + Vector2(38, 44), i)
		var text: String = o["text"]
		var is_zh := text.length() > 0 and text.unicode_at(0) >= 0x4e00
		var sz := 34 if is_zh and text.length() <= 4 else (26 if is_zh else 21)
		wrap_center(text, Rect2(r.position.x + 70, r.position.y + 4, r.size.x - 120, r.size.y - 8), sz, Color(1, 1, 1, alpha), 2)
		if answered and o["ok"]:
			var c := r.position + Vector2(r.size.x - 32, 44)
			draw_circle(c, 18, Color("22c55e"))
			draw_polyline(PackedVector2Array([c + Vector2(-8, 0), c + Vector2(-2, 7), c + Vector2(9, -7)]), Color.WHITE, 4.0)
		elif answered and i == chosen:
			var c2 := r.position + Vector2(r.size.x - 32, 44)
			draw_circle(c2, 18, Color("7f1d1d"))
			draw_line(c2 + Vector2(-7, -7), c2 + Vector2(7, 7), Color.WHITE, 4.0)
			draw_line(c2 + Vector2(7, -7), c2 + Vector2(-7, 7), Color.WHITE, 4.0)


func _draw_menu() -> void:
	draw_cover("res://assets/covers/cover_quizzy.jpg", Color("0b2a5e"))
	for p in petals:
		blit("deco_bubble", Vector2(p["x"], p["y"]), Vector2(p["s"], p["s"]), 0.0, Color(1, 1, 1, 0.7))
	if embedded:
		button("exit", Rect2(10, 10, 104, 34), "← Quay lại", Color(0.06, 0.09, 0.16, 0.75), 15)
	ctxt("Trắc nghiệm từ vựng: chọn 1 trong 4 đáp án", W / 2.0, 322, 15, Color("bfe3ff"))
	for i in MODES.size():
		var r := Rect2(10 + (i % 3) * 157, 356 + (i / 3) * 46, 150, 40)
		button("mode%d" % i, r, MODES[i][1], Color("2a8fe0") if mode == MODES[i][0] else Color("274a86"), 15)
	if competitive:
		ctxt("Chế độ thi đấu: 3 tim, tính điểm xếp hạng", W / 2.0, 530, 15, Color("fde047"))
	else:
		button("practice", Rect2(10, 510, 228, 42), "Luyện tập (không mất tim)", Color("2563eb") if practice else Color("274a86"), 14)
		button("challenge", Rect2(242, 510, 228, 42), "Thử thách (3 tim)", Color("2563eb") if not practice else Color("274a86"), 15)
	button("speech", Rect2(110, 562, 260, 36), "Đọc từ tự động: %s" % ("Bật" if auto_speech else "Tắt"), Color("274a86"), 14)
	if words.size() < 4:
		ctxt("Cần ít nhất 4 từ vựng để chơi", W / 2.0, 650, 16, Color("fca5a5"))
	else:
		button("start", Rect2(110, 616, 260, 62), "BẮT ĐẦU", Color("2a8fe0"), 28)
	ctxt("Kỷ lục: %d điểm" % best_score, W / 2.0, 714, 14, Color("fde047"))
	ctxt("%d từ vựng  •  15 giây mỗi câu" % words.size(), W / 2.0, 740, 12, Color("9cc4f0"))
	ctxt("Phím 1-4 hoặc A-D để chọn nhanh", W / 2.0, 762, 12, Color("9cc4f0"))


func _draw_over() -> void:
	_draw_bg()
	var mn := "mascot_happy" if (victory or correct_n * 2 >= asked) else "mascot_sad"
	blit(mn, Vector2(W / 2.0, 120), fit(mn, 140.0))
	ctxt(over_title, W / 2.0, 244, 30, Color("1e4fa3"))
	ctxt(over_reason, W / 2.0, 270, 14, Color("3b5f9a"))
	box(Rect2(30, 288, W - 60, 150), Color(1, 1, 1, 0.85), 20, Color("8fd3ff"), 2)
	var rows := [["Điểm", str(score)], ["Câu đúng", "%d / %d" % [correct_n, asked]], ["Chuỗi đúng dài nhất", str(max_streak)], ["Kỷ lục", str(best_score)]]
	var y := 322.0
	for r in rows:
		txt(String(r[0]), Vector2(54, y), 17, Color("2d4a7a"))
		txt(String(r[1]), Vector2(230, y), 17, Color("1e4fa3"), HORIZONTAL_ALIGNMENT_RIGHT, 190.0)
		y += 34.0
	if wrong_words.size() > 0:
		box(Rect2(30, 450, W - 60, 176), Color(1, 1, 1, 0.88), 20, Color("8fd3ff"), 2)
		ctxt("Từ cần ôn lại", W / 2.0, 470, 15, Color("1e4fa3"))
		var n := mini(wrong_words.size(), 5)
		for i in n:
			var w: Dictionary = wrong_words[i]
			ctxt("%s (%s) - %s" % [_field(w, "word"), _field(w, "pinyin"), short_meaning(_field(w, "meaning"), 16)], W / 2.0, 496.0 + i * 24.0, 15, Color("1e3a6e"))
	button("again", Rect2(90, 640, 300, 58), "CHƠI LẠI", Color("2a8fe0"), 26)
	button("menu", Rect2(90, 712, 300, 50), "Về màn hình chính", Color("3b5bdb"), 18)
