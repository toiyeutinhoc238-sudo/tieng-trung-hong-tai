extends "res://base.gd"
# NUÔI RẮN TỪ VỰNG: lái rắn ăn quả có đáp án đúng. Luật giống bản web cũ:
# 5 cấp, mỗi cấp cần chuỗi 10 quả đúng; lên cấp rắn dài thêm + nhanh hơn + thêm chướng ngại;
# rắn đi xuyên tường; chế độ Luyện tập (không mất tim) hoặc Thử thách (3 tim).

enum S { MENU, PLAY, PAUSE, OVER }

const COLS := 12
const ROWS := 17
const CELL := 40.0
const BY := 112.0
const MAX_LEVEL := 5
const STREAK_NEED := 10
const MODES := [["zh-vi", "Hán → Việt"], ["vi-zh", "Việt → Hán"], ["pinyin-zh", "Pinyin → Hán"], ["pinyin-vi", "Pinyin → Việt"], ["mix", "Hỗn hợp"]]
const FRUITS := ["fruit_apple", "fruit_orange", "fruit_grape", "fruit_pear", "fruit_strawberry", "fruit_melon"]
const GREEN_A := Color("a8e063")
const GREEN_B := Color("9bd458")

var state: int = S.MENU
var mode: String = "zh-vi"
var active_mode: String = "zh-vi"
var practice: bool = true
var auto_speech: bool = true

var level: int = 1
var streak: int = 0
var score: int = 0
var lives: int = 3
var eaten: int = 0
var total_words: int = 0
var queue: Array = []
var snake: Array = []
var prev: Array = []
var dir: Vector2i = Vector2i(1, 0)
var next_dir: Vector2i = Vector2i(1, 0)
var tick_t: float = 0.0
var tick_len: float = 0.22
var question = null
var apples: Array = []
var powerups: Array = []
var obstacles: Array = []
var invincible: float = 0.0
var correct_set: Dictionary = {}
var wrong_words: Array = []
var popups: Array = []
var particles: Array = []
var banner_t: float = 0.0
var banner_text: String = ""
var shake: float = 0.0
var decos: Array = []
var victory: bool = false
var over_reason: String = ""
var touch_ui: bool = false


func game_name() -> String:
	return "snake"


func on_ready_game() -> void:
	touch_ui = DisplayServer.is_touchscreen_available()
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var kinds := ["deco_tuft", "deco_flower_pink", "deco_flower_white", "deco_tuft"]
	for i in 16:
		decos.append({"k": kinds[rng.randi() % kinds.size()], "x": rng.randf() * W, "y": BY + rng.randf() * (ROWS * CELL), "s": 16.0 + rng.randf() * 10.0})
	var cf := ConfigFile.new()
	if cf.load("user://snake.cfg") == OK:
		practice = bool(cf.get_value("g", "practice", true))
		auto_speech = bool(cf.get_value("g", "speech", true))
		mode = str(cf.get_value("g", "mode", "zh-vi"))


func _save_prefs() -> void:
	var cf := ConfigFile.new()
	cf.load("user://snake.cfg")
	cf.set_value("g", "practice", practice)
	cf.set_value("g", "speech", auto_speech)
	cf.set_value("g", "mode", mode)
	cf.save("user://snake.cfg")


func on_words_changed() -> void:
	if competitive:
		practice = false


# ---------------------------------------------------------------- ván chơi
func start_game() -> void:
	if words.size() < 4:
		return
	run_id += 1
	score_reported = false
	level = 1
	streak = 0
	score = 0
	lives = 3
	eaten = 0
	invincible = 0.0
	victory = false
	correct_set.clear()
	wrong_words.clear()
	popups.clear()
	particles.clear()
	powerups.clear()
	obstacles.clear()
	apples.clear()
	queue = words.duplicate()
	queue.shuffle()
	total_words = words.size()
	_reset_snake()
	_spawn_obstacles()
	_next_question()
	state = S.PLAY


func _reset_snake() -> void:
	snake.clear()
	var base_len := 3 + maxi(0, level - 1)
	for i in base_len:
		snake.append(Vector2i(7 - i, 8))
	prev = snake.duplicate()
	dir = Vector2i(1, 0)
	next_dir = Vector2i(1, 0)
	tick_t = 0.0
	tick_len = maxf(0.11, 0.22 - (level - 1) * 0.025)


func _spawn_obstacles() -> void:
	obstacles.clear()
	for i in (level - 1) * 2:
		var p = _rand_cell(2.0)
		if p != null:
			obstacles.append({"kind": "deco_rock" if i % 2 == 0 else "deco_bush", "pos": p})


func _rand_cell(min_dist: float):
	for _t in 200:
		var c := Vector2i(1 + randi() % (COLS - 2), 1 + randi() % (ROWS - 2))
		var ok := true
		for s in snake:
			if absi(s.x - c.x) <= 1 and absi(s.y - c.y) <= 1:
				ok = false
		for a in apples:
			if Vector2(a["pos"]).distance_to(Vector2(c)) < min_dist:
				ok = false
		for o in obstacles:
			if absi(o["pos"].x - c.x) <= 1 and absi(o["pos"].y - c.y) <= 1:
				ok = false
		for p in powerups:
			if absi(p["pos"].x - c.x) <= 1 and absi(p["pos"].y - c.y) <= 1:
				ok = false
		if ok:
			return c
	return null


func _next_question() -> void:
	if queue.is_empty():
		victory = true
		_game_over("Bạn đã ăn hết toàn bộ từ vựng!")
		return
	var target: Dictionary = queue.pop_back()
	var m := mode
	if m == "mix":
		m = ["zh-vi", "vi-zh", "pinyin-zh", "pinyin-vi"][randi() % 4]
	active_mode = m
	question = target
	apples.clear()
	var hanzi_target := m == "vi-zh" or m == "pinyin-zh"
	var pool := words.duplicate()
	pool.shuffle()
	var seen_w: Array = [target["word"]]
	var seen_m: Array = [target["meaning"]]
	var distract: Array = []
	for d in pool:
		if not seen_w.has(d["word"]) and not seen_m.has(d["meaning"]):
			seen_w.append(d["word"])
			seen_m.append(d["meaning"])
			distract.append(d)
			if distract.size() == 3:
				break
	var fruits := FRUITS.duplicate()
	fruits.shuffle()
	var all: Array = [target] + distract
	for i in all.size():
		var p = _rand_cell(2.5)
		if p == null:
			continue
		var w: Dictionary = all[i]
		apples.append({"pos": p, "ok": i == 0, "word": w, "fruit": fruits[i % fruits.size()],
			"text": w["word"] if hanzi_target else short_meaning(String(w["meaning"]), 24)})
	if powerups.is_empty() and randf() < 0.28:
		var pp = _rand_cell(2.0)
		if pp != null:
			powerups.append({"kind": ["item_heart", "item_coin", "item_shield"][randi() % 3], "pos": pp})
	if auto_speech and (m == "zh-vi" or m == "pinyin-zh" or m == "pinyin-vi"):
		speak(String(target["word"]))


# ---------------------------------------------------------------- cập nhật
func update_game(delta: float) -> void:
	_fx(delta)
	if state != S.PLAY:
		return
	tick_t += delta
	invincible = maxf(0.0, invincible - delta)
	if tick_t >= tick_len:
		tick_t -= tick_len
		_step()


func _fx(delta: float) -> void:
	shake = maxf(0.0, shake - delta * 3.0)
	banner_t = maxf(0.0, banner_t - delta)
	for p in popups:
		p["t"] = float(p["t"]) - delta
	popups = popups.filter(func(p): return float(p["t"]) > 0.0)
	for p in particles:
		p["t"] = float(p["t"]) - delta
		p["pos"] = Vector2(p["pos"]) + Vector2(p["vel"]) * delta
		p["vel"] = Vector2(p["vel"]) + Vector2(0, 260) * delta
	particles = particles.filter(func(p): return float(p["t"]) > 0.0)


func _step() -> void:
	dir = next_dir
	var head: Vector2i = snake[0] + dir
	head.x = posmod(head.x, COLS)
	head.y = posmod(head.y, ROWS)
	prev = snake.duplicate()
	for i in range(1, snake.size()):
		if snake[i] == head:
			_mistake("Đâm trúng thân rắn!")
			return
	for o in obstacles:
		if o["pos"] == head:
			_mistake("Đâm trúng chướng ngại vật!")
			return
	snake.push_front(head)
	var hit := -1
	for i in apples.size():
		if apples[i]["pos"] == head:
			hit = i
	if hit != -1:
		var a: Dictionary = apples[hit]
		if a["ok"]:
			var will_level := streak + 1 >= STREAK_NEED
			if not will_level:
				snake.pop_back()
			_eat_correct(a)
		else:
			snake.pop_back()
			_eat_wrong(a)
	else:
		for i in powerups.size():
			if powerups[i]["pos"] == head:
				_eat_power(powerups[i])
				powerups.remove_at(i)
				break
		snake.pop_back()
	if snake.size() > prev.size():
		prev.append(snake.back())


func _cell_center(c: Vector2i) -> Vector2:
	return Vector2(c.x * CELL + CELL / 2.0, BY + c.y * CELL + CELL / 2.0)


func _popup(text: String, col: Color) -> void:
	var c := _cell_center(snake[0])
	popups.append({"text": text, "t": 1.4, "col": col, "x": clampf(c.x, 110.0, W - 110.0), "y": c.y - 30.0})


func _burst(c: Vector2, col: Color, n: int = 14) -> void:
	for i in n:
		var ang := randf() * TAU
		particles.append({"pos": c, "vel": Vector2(cos(ang), sin(ang)) * (80.0 + randf() * 140.0) + Vector2(0, -80), "t": 0.6 + randf() * 0.3, "col": col})


func _eat_correct(a: Dictionary) -> void:
	beep(660.0, 0.1)
	beep(880.0, 0.14, "triangle")
	score += 20 * level
	streak += 1
	eaten += 1
	correct_set[question["word"]] = true
	_burst(_cell_center(a["pos"]), Color("fde047"))
	post({"type": "game-word", "word": question["word"], "ok": true})
	if eaten % 10 == 0:
		if not practice and lives < 3:
			lives += 1
			_popup("Hồi 1 tim!", Color("fda4af"))
		else:
			_popup("Xuất sắc %d từ!" % eaten, Color("fde047"))
	else:
		_popup("Đúng! +%d" % (20 * level), Color("bbf7d0"))
	post({"type": "game-progress", "run": run_id, "score": score})
	if streak >= STREAK_NEED:
		_level_up()
	else:
		_next_question()


func _eat_wrong(a: Dictionary) -> void:
	beep(180.0, 0.25, "sawtooth", 0.06)
	_burst(_cell_center(a["pos"]), Color("fca5a5"), 8)
	if not wrong_words.has(question):
		wrong_words.append(question)
	post({"type": "game-word", "word": question["word"], "ok": false})
	if practice:
		_popup("Chưa đúng quả!", Color("fca5a5"))
		_next_question()
		return
	if invincible <= 0.0:
		lives -= 1
		shake = 1.0
		_popup("Sai! -1 tim", Color("fca5a5"))
	else:
		_popup("Khiên bảo vệ!", Color("93c5fd"))
	if lives <= 0:
		_game_over("Hết tim!")
	else:
		_next_question()


func _eat_power(p: Dictionary) -> void:
	beep(520.0, 0.08, "square", 0.05)
	beep(780.0, 0.12, "square", 0.05)
	match String(p["kind"]):
		"item_heart":
			if not practice and lives < 3:
				lives += 1
				_popup("Hồi 1 tim!", Color("fda4af"))
			else:
				_popup("Hồi máu!", Color("fda4af"))
		"item_coin":
			score += 50
			_popup("Xu thưởng +50", Color("fde047"))
		"item_shield":
			invincible = 5.0
			_popup("Bất tử 5 giây!", Color("93c5fd"))
	_burst(_cell_center(p["pos"]), Color("a5f3fc"), 10)


func _mistake(reason: String) -> void:
	beep(160.0, 0.3, "sawtooth", 0.06)
	shake = 1.0
	if practice:
		_popup(reason, Color("fca5a5"))
		_reset_snake()
		return
	if invincible <= 0.0:
		lives -= 1
		_popup(reason + " -1 tim", Color("fca5a5"))
	else:
		_popup("Khiên bảo vệ!", Color("93c5fd"))
	if lives <= 0:
		_game_over("Hết tim!")
	else:
		_reset_snake()


func _level_up() -> void:
	beep(523.0, 0.12)
	beep(659.0, 0.12)
	beep(784.0, 0.2)
	if level < MAX_LEVEL:
		level += 1
		streak = 0
		banner_text = "CẤP %d" % level
		banner_t = 1.6
		tick_len = maxf(0.11, 0.22 - (level - 1) * 0.025)
		_spawn_obstacles()
		_next_question()
	else:
		victory = true
		_game_over("Bạn đã chinh phục cả 5 cấp!")


func _game_over(reason: String) -> void:
	over_reason = reason
	state = S.OVER
	if score > best_score:
		best_score = score
		save_best()
	report_score(score, {"correct": eaten, "level": level})


# ---------------------------------------------------------------- nhập liệu
func _set_dir(d: Vector2i) -> void:
	if state != S.PLAY:
		return
	if d + dir == Vector2i.ZERO:
		return
	next_dir = d


func on_key(k: int) -> void:
	match state:
		S.PLAY:
			if k == KEY_LEFT or k == KEY_A:
				_set_dir(Vector2i(-1, 0))
			elif k == KEY_RIGHT or k == KEY_D:
				_set_dir(Vector2i(1, 0))
			elif k == KEY_UP or k == KEY_W:
				_set_dir(Vector2i(0, -1))
			elif k == KEY_DOWN or k == KEY_S:
				_set_dir(Vector2i(0, 1))
			elif k == KEY_SPACE or k == KEY_P or k == KEY_ESCAPE:
				state = S.PAUSE
		S.PAUSE:
			if k == KEY_SPACE or k == KEY_P or k == KEY_ESCAPE or k == KEY_ENTER:
				state = S.PLAY
		S.MENU:
			if k == KEY_ENTER or k == KEY_SPACE:
				start_game()
		S.OVER:
			if k == KEY_ENTER or k == KEY_SPACE:
				start_game()
			elif k == KEY_ESCAPE:
				state = S.MENU


func on_drag(pos: Vector2) -> void:
	if state != S.PLAY:
		return
	var d := pos - press_pos
	if d.length() < 26.0:
		return
	if absf(d.x) > absf(d.y):
		_set_dir(Vector2i(1 if d.x > 0.0 else -1, 0))
	else:
		_set_dir(Vector2i(0, 1 if d.y > 0.0 else -1))
	press_pos = pos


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
		report_score(score, {"correct": eaten, "level": level})
		state = S.MENU
	elif id == "exit":
		report_score(score, {"correct": eaten, "level": level})
		post({"type": "game-exit"})
	elif id == "pause":
		if state == S.PLAY:
			state = S.PAUSE
	elif id == "resume":
		state = S.PLAY
	elif id == "speak":
		if question != null:
			speak(String(question["word"]))
	elif id == "up":
		_set_dir(Vector2i(0, -1))
	elif id == "down":
		_set_dir(Vector2i(0, 1))
	elif id == "left":
		_set_dir(Vector2i(-1, 0))
	elif id == "right":
		_set_dir(Vector2i(1, 0))


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	if state == S.MENU:
		_draw_menu()
		return
	_draw_board()
	_draw_hud()
	if touch_ui and state == S.PLAY:
		var c := Vector2(W - 72, H - 78)
		round_button("up", c + Vector2(0, -42), 22.0, "", 14, 0, 0.3)
		round_button("down", c + Vector2(0, 42), 22.0, "", 14, 0, 0.3)
		round_button("left", c + Vector2(-42, 0), 22.0, "", 14, 0, 0.3)
		round_button("right", c + Vector2(42, 0), 22.0, "", 14, 0, 0.3)
		_dpad_arrows(c)
	if state == S.PAUSE:
		draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.07, 0.12, 0.8))
		ctxt("TẠM DỪNG", W / 2.0, 330, 40, Color.WHITE)
		button("resume", Rect2(120, 370, 240, 56), "Chơi tiếp", Color("16a34a"), 24)
		button("menu", Rect2(120, 440, 240, 56), "Về màn hình chính", Color("475569"), 20)
	elif state == S.OVER:
		_draw_over()


func _dpad_arrows(c: Vector2) -> void:
	for pair in [[Vector2(0, -42), Vector2(0, -1)], [Vector2(0, 42), Vector2(0, 1)], [Vector2(-42, 0), Vector2(-1, 0)], [Vector2(42, 0), Vector2(1, 0)]]:
		var p: Vector2 = c + pair[0]
		var d: Vector2 = pair[1]
		var n := Vector2(-d.y, d.x)
		draw_colored_polygon(PackedVector2Array([p + d * 9.0, p - d * 6.0 + n * 8.0, p - d * 6.0 - n * 8.0]), Color(1, 1, 1, 0.9))


func _draw_menu() -> void:
	draw_cover("res://assets/covers/cover_snake.jpg", Color("0f2a1d"))
	if embedded:
		button("exit", Rect2(10, 10, 104, 34), "← Quay lại", Color(0.06, 0.09, 0.16, 0.75), 15)
	ctxt("NUÔI RẮN", W / 2.0, 318, 38, Color("86efac"))
	ctxt("Lái rắn ăn quả có đáp án đúng", W / 2.0, 342, 14, Color("cbd5e1"))
	for i in MODES.size():
		var r: Rect2
		if i < 3:
			r = Rect2(10 + i * 156, 358, 148, 40)
		else:
			r = Rect2(88 + (i - 3) * 156, 406, 148, 40)
		button("mode%d" % i, r, MODES[i][1], Color("16a34a") if mode == MODES[i][0] else Color("334155"), 16)
	if competitive:
		ctxt("Chế độ thi đấu: 3 tim, tính điểm xếp hạng", W / 2.0, 482, 15, Color("fde047"))
	else:
		button("practice", Rect2(10, 462, 228, 44), "Luyện tập (không mất tim)", Color("2563eb") if practice else Color("334155"), 15)
		button("challenge", Rect2(242, 462, 228, 44), "Thử thách (3 tim)", Color("2563eb") if not practice else Color("334155"), 15)
	button("speech", Rect2(110, 516, 260, 38), "Đọc từ tự động: %s" % ("Bật" if auto_speech else "Tắt"), Color("334155"), 14)
	if words.size() < 4:
		ctxt("Cần ít nhất 4 từ vựng để chơi", W / 2.0, 620, 16, Color("fca5a5"))
	else:
		button("start", Rect2(110, 584, 260, 64), "BẮT ĐẦU", Color("16a34a"), 28)
	ctxt("Kỷ lục: %d điểm  •  %d từ" % [best_score, words.size()], W / 2.0, 694, 14, Color("fde047"))
	ctxt("← ↑ ↓ → hoặc W A S D để lái  •  Điện thoại: vuốt", W / 2.0, 730, 12, Color("94a3b8"))
	ctxt("Ăn đúng quả liên tiếp 10 lần để lên cấp", W / 2.0, 752, 12, Color("94a3b8"))


func _seg_pos(i: int, t: float) -> Vector2:
	var b: Vector2i = snake[i]
	var a: Vector2i = prev[i] if i < prev.size() else b
	var d := Vector2(b - a)
	if absf(d.x) > 1.5 or absf(d.y) > 1.5:
		return _cell_center(b)
	return _cell_center(a).lerp(_cell_center(b), t)


func _draw_board() -> void:
	var sh := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * shake * 5.0
	draw_set_transform(sh, 0.0, Vector2.ONE)
	for r in ROWS:
		for c in COLS:
			draw_rect(Rect2(c * CELL, BY + r * CELL, CELL, CELL), GREEN_A if (r + c) % 2 == 0 else GREEN_B)
	for d in decos:
		blit(String(d["k"]), Vector2(d["x"], d["y"]), fit(String(d["k"]), float(d["s"])), 0.0, Color(1, 1, 1, 0.8))
	for o in obstacles:
		blit(String(o["kind"]), _cell_center(o["pos"]), fit(String(o["kind"]), 46.0))
	var bob := sin(Time.get_ticks_msec() / 220.0) * 2.0
	for p in powerups:
		blit(String(p["kind"]), _cell_center(p["pos"]) + Vector2(0, bob), fit(String(p["kind"]), 40.0))
	for a in apples:
		var cc := _cell_center(a["pos"])
		draw_circle(cc + Vector2(0, 16), 14.0, Color(0, 0, 0, 0.14))
		blit(String(a["fruit"]), cc + Vector2(0, bob * 0.6), fit(String(a["fruit"]), 44.0))
	if snake.size() > 0:
		var t := clampf(tick_t / tick_len, 0.0, 1.0) if state == S.PLAY else 1.0
		var n := snake.size()
		for i in range(n - 1, -1, -1):
			var p := _seg_pos(i, t)
			if i == 0:
				continue
			if i == n - 1 and n > 1:
				var v := p - _seg_pos(i - 1, t)
				if v.length() < 0.01:
					v = Vector2(dir)
				blit("snake_tail", p, fit("snake_tail", 40.0), v.angle() - PI / 2.0)
			else:
				blit("snake_body", p, fit("snake_body", 40.0), 0.0, Color(1, 1, 1) if i % 2 == 0 else Color(0.92, 1.0, 0.92))
		var hp := _seg_pos(0, t)
		if invincible > 0.0:
			draw_circle(hp, 34.0, Color(0.4, 0.7, 1.0, 0.25))
			draw_arc(hp, 34.0, 0.0, TAU, 32, Color(0.6, 0.85, 1.0, 0.9), 3.0)
		blit("snake_head", hp, fit("snake_head", 46.0), Vector2(dir).angle() + PI / 2.0)
	# nhãn đáp án nằm trên cùng để dễ đọc
	for a in apples:
		_draw_label(a)
	for p in particles:
		draw_circle(Vector2(p["pos"]), 4.0, Color(p["col"]))
	for p in popups:
		var al := clampf(float(p["t"]) / 0.5, 0.0, 1.0)
		var col: Color = p["col"]
		col.a = al
		var py := float(p["y"]) - (1.4 - float(p["t"])) * 36.0
		draw_string_outline(font, Vector2(float(p["x"]) - 100.0, py), String(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 200.0, 20, 5, Color(0, 0, 0, al * 0.7))
		ctxt(String(p["text"]), float(p["x"]), py, 20, col)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if banner_t > 0.0:
		var a2 := clampf(banner_t / 0.5, 0.0, 1.0)
		draw_string_outline(font, Vector2(W / 2.0 - 200.0, 420), banner_text, HORIZONTAL_ALIGNMENT_CENTER, 400.0, 64, 10, Color(0, 0, 0, a2 * 0.6))
		ctxt(banner_text, W / 2.0, 420, 64, Color(1.0, 0.9, 0.3, a2))
		ctxt("Rắn dài thêm 1 khúc, nhanh hơn!", W / 2.0, 456, 18, Color(1, 1, 1, a2))


func _draw_label(a: Dictionary) -> void:
	var txt_s: String = a["text"]
	var hanzi := String(active_mode) == "vi-zh" or String(active_mode) == "pinyin-zh"
	var size := 22 if hanzi else 12
	var sz: Vector2 = font.get_multiline_string_size(txt_s, HORIZONTAL_ALIGNMENT_CENTER, 104.0 if not hanzi else -1.0, size, 2)
	var w := minf(sz.x + 16.0, 124.0)
	var h := sz.y + 8.0
	var c := _cell_center(a["pos"])
	var y := c.y + 26.0
	if y + h > H - 4.0:
		y = c.y - 26.0 - h
	var x := clampf(c.x - w / 2.0, 3.0, W - w - 3.0)
	var r := Rect2(x, y, w, h)
	var al := 1.0
	if snake.size() > 0 and r.grow(16.0).has_point(_cell_center(snake[0])):
		al = 0.3 # mờ đi khi đầu rắn đi qua để không che rắn
	box(r, Color(1, 1, 1, 0.94 * al), 10, Color(0.23, 0.18, 0.23, al), 2)
	wrap_center(txt_s, Rect2(r.position + Vector2(4, 2), r.size - Vector2(8, 4)), size, Color(0.12, 0.16, 0.22, al), 2)


func _draw_hud() -> void:
	# nền khu vực trên (cỏ tối) + thanh trạng thái
	draw_rect(Rect2(0, 0, W, BY), Color("2d6a3a"))
	draw_rect(Rect2(0, BY - 4, W, 4), Color("1f4d2b"))
	box(Rect2(6, 4, W - 12, 40), COL_PANEL, 12)
	txt("Điểm", Vector2(16, 18), 10, Color("94a3b8"))
	txt(str(score), Vector2(16, 38), 20, Color("fde047"))
	txt("CẤP %d/%d" % [level, MAX_LEVEL], Vector2(96, 18), 11, Color("86efac"))
	for i in STREAK_NEED:
		draw_circle(Vector2(100 + i * 13, 33), 4.5, Color("22c55e") if i < streak else Color(1, 1, 1, 0.2))
	if practice:
		txt("Luyện tập", Vector2(262, 30), 12, Color("cbd5e1"))
	else:
		for i in 3:
			heart(Vector2(272 + i * 25, 25), 18, Color("ef4444") if i < lives else Color("475569"))
	if invincible > 0.0:
		blit("item_shield", Vector2(352, 24), fit("item_shield", 24.0))
		txt("%.0fs" % invincible, Vector2(366, 30), 11, Color("93c5fd"))
	round_button("pause", Vector2(W - 28, 24), 15.0, "II", 13)
	# bảng đề bài
	box(Rect2(10, 50, W - 20, 56), COL_PANEL, 14, Color(0.98, 0.8, 0.08, 0.9), 2)
	if question == null:
		return
	var q: Dictionary = question
	var cap := ""
	match active_mode:
		"zh-vi": cap = "Chọn NGHĨA đúng"
		"vi-zh": cap = "Chọn CHỮ HÁN đúng"
		"pinyin-zh": cap = "Chọn CHỮ HÁN đúng"
		"pinyin-vi": cap = "Chọn NGHĨA đúng"
	txt(cap, Vector2(22, 66), 11, Color("fde047"))
	round_button("speak", Vector2(W - 34, 78), 16.0, "", 16)
	speaker_icon(Vector2(W - 34, 78))
	if active_mode == "zh-vi":
		var hz := String(q["word"])
		var hs := 30 if hz.length() <= 3 else 22
		var wh := font.get_string_size(hz, HORIZONTAL_ALIGNMENT_LEFT, -1, hs).x
		var wp := font.get_string_size(String(q["pinyin"]), HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
		var x0 := (W - 40.0 - (wh + 14.0 + wp)) / 2.0 + 10.0
		txt(hz, Vector2(x0, 98), hs, Color.WHITE)
		txt(String(q["pinyin"]), Vector2(x0 + wh + 14.0, 96), 16, Color("fde047"))
	elif active_mode == "vi-zh":
		wrap_center(short_meaning(String(q["meaning"]), 40), Rect2(24, 68, W - 100, 36), 20, Color.WHITE, 2)
	else:
		ctxt(String(q["pinyin"]), W / 2.0 - 16.0, 98, 28, Color.WHITE)


func _draw_over() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.07, 0.12, 0.97))
	blit("item_coin" if victory else "snake_head", Vector2(W / 2.0, 120), fit("item_coin" if victory else "snake_head", 90.0))
	ctxt("Vua Nuôi Rắn Từ Vựng!" if victory else "Kết thúc lượt chơi", W / 2.0, 214, 28, Color("fde047"))
	ctxt(over_reason, W / 2.0, 242, 15, Color("94a3b8"))
	var rows := [["Cấp đạt được", "%d / %d" % [level, MAX_LEVEL]], ["Điểm", str(score)], ["Từ ăn đúng", "%d / %d" % [eaten, total_words]], ["Kỷ lục", str(best_score)]]
	var y := 284.0
	for r in rows:
		txt(String(r[0]), Vector2(70, y), 18, Color("cbd5e1"))
		txt(String(r[1]), Vector2(250, y), 18, Color.WHITE, HORIZONTAL_ALIGNMENT_RIGHT, 160.0)
		y += 34.0
	if wrong_words.size() > 0:
		ctxt("Từ cần ôn lại", W / 2.0, 446, 15, Color("fca5a5"))
		var n := mini(wrong_words.size(), 5)
		for i in n:
			var w: Dictionary = wrong_words[i]
			ctxt("%s (%s) - %s" % [w["word"], w["pinyin"], short_meaning(String(w["meaning"]), 18)], W / 2.0, 474.0 + i * 24.0, 15, Color("e2e8f0"))
	button("again", Rect2(90, 632, 300, 58), "CHƠI LẠI", Color("16a34a"), 26)
	button("menu", Rect2(90, 704, 300, 50), "Về màn hình chính", Color("475569"), 18)
