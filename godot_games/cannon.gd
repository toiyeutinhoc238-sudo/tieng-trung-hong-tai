extends "res://base.gd"
# BẮN TỪ VỰNG: từ vựng rơi từ trên xuống, gõ Pinyin (không dấu, ü = v) để phi dao bắn hạ trước khi chạm đất.
# Có bàn phím ảo trên màn hình (điện thoại không cần bàn phím hệ thống) và bàn phím thật.
# Luật giống bản web cũ: 3 tim, 5 chế độ hiển thị, 4 kỹ năng tiêu chuỗi combo (Mưa Băng 10, Hồi Máu 20, Nhân Điểm 30, Lá Chắn 20).

enum S { MENU, PLAY, PAUSE, OVER }

const GROUND := 500.0
const MODES := [["both", "Hán+Pinyin+Việt"], ["meaning", "Chỉ Tiếng Việt"], ["hanzi", "Chỉ Chữ Hán"], ["pinyin", "Chỉ Pinyin"], ["listen", "Luyện Nghe"]]
const KEY_ROWS := ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
const TONES := {"ā": "a", "á": "a", "ǎ": "a", "à": "a", "ē": "e", "é": "e", "ě": "e", "è": "e", "ī": "i", "í": "i", "ǐ": "i", "ì": "i", "ō": "o", "ó": "o", "ǒ": "o", "ò": "o", "ū": "u", "ú": "u", "ǔ": "u", "ù": "u", "ǖ": "v", "ǘ": "v", "ǚ": "v", "ǜ": "v", "ü": "v", "Ā": "a", "Á": "a", "Ǎ": "a", "À": "a", "Ē": "e", "É": "e", "Ě": "e", "È": "e", "Ī": "i", "Í": "i", "Ǐ": "i", "Ì": "i", "Ō": "o", "Ó": "o", "Ǒ": "o", "Ò": "o", "Ū": "u", "Ú": "u", "Ǔ": "u", "Ù": "u"}
const SKILLS := [["ice", "skill_ice", 10, "Băng"], ["heal", "", 20, "Hồi máu"], ["x2", "skill_star", 30, "x2 điểm"], ["shield", "item_shield", 20, "Khiên"]]

var state: int = S.MENU
var mode: String = "both"
var practice: bool = true
var auto_speech: bool = true

var queue: Array = []
var active: Array = [] # {w, norm, x, y, cw, ch, star, dying, id}
var daggers: Array = []
var particles: Array = []
var popups: Array = []
var stars_bg: Array = []
var buf: String = ""
var lock_id: int = -1
var score: int = 0
var lives: int = 3
var combo: int = 0
var max_combo: int = 0
var destroyed: int = 0
var spawn_t: float = 0.0
var next_id: int = 1
var slow_t: float = 0.0
var x2_t: float = 0.0
var shield_t: float = 0.0
var wrong_words: Array = []
var wrong_set: Dictionary = {}
var victory: bool = false
var over_reason: String = ""
var key_flash: Dictionary = {}
var buf_shake: float = 0.0
var miss_flash: float = 0.0
var throw_t: float = 0.0
var t_anim: float = 0.0
var toast_text: String = ""
var toast_t: float = 0.0
var total_words: int = 0


func game_name() -> String:
	return "cannon"


func on_ready_game() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 11
	for i in 46:
		stars_bg.append({"p": Vector2(rng.randf() * W, rng.randf() * 360.0), "r": 0.8 + rng.randf() * 1.6, "ph": rng.randf() * 6.0})
	var cf := ConfigFile.new()
	if cf.load("user://cannon.cfg") == OK:
		practice = bool(cf.get_value("g", "practice", true))
		auto_speech = bool(cf.get_value("g", "speech", true))
		mode = str(cf.get_value("g", "mode", "both"))
	on_words_changed()


func _save_prefs() -> void:
	var cf := ConfigFile.new()
	cf.load("user://cannon.cfg")
	cf.set_value("g", "practice", practice)
	cf.set_value("g", "speech", auto_speech)
	cf.set_value("g", "mode", mode)
	cf.save("user://cannon.cfg")


func on_words_changed() -> void:
	if competitive:
		practice = false


func norm_py(s: String) -> String:
	var out := ""
	for ch in s:
		var c: String = TONES.get(ch, ch)
		c = c.to_lower()
		if c.length() == 1 and c >= "a" and c <= "z":
			out += c
	return out


# ---------------------------------------------------------------- ván chơi
func start_game() -> void:
	run_id += 1
	score_reported = false
	score = 0
	lives = 3
	combo = 0
	max_combo = 0
	destroyed = 0
	slow_t = 0.0
	x2_t = 0.0
	shield_t = 0.0
	buf = ""
	lock_id = -1
	victory = false
	spawn_t = 1.2
	active.clear()
	daggers.clear()
	particles.clear()
	popups.clear()
	wrong_words.clear()
	wrong_set.clear()
	queue = []
	for w in words:
		var cw := {"word": _clean(String(w["word"])), "pinyin": _clean(String(w["pinyin"])), "meaning": String(w["meaning"])}
		if norm_py(String(cw["pinyin"])).length() >= 1:
			queue.append(cw)
	queue.shuffle()
	total_words = queue.size()
	state = S.PLAY


func _clean(s: String) -> String:
	var out := s
	for pair in [["(", ")"], ["（", "）"]]:
		while true:
			var i := out.find(pair[0])
			var j := out.find(pair[1], i + 1)
			if i < 0 or j < 0:
				break
			out = out.substr(0, i) + out.substr(j + 1)
	var k := out.find("/")
	if k > 0:
		out = out.substr(0, k)
	out = out.strip_edges()
	return out if out != "" else s


func _card_size(w: Dictionary) -> Vector2:
	var hz := String(w["word"])
	var py := String(w["pinyin"])
	var mn := short_meaning(String(w["meaning"]), 22)
	var wd := 90.0
	var h := 60.0
	match mode:
		"both":
			wd = maxf(font.get_string_size(hz, HORIZONTAL_ALIGNMENT_LEFT, -1, 28).x, maxf(font.get_string_size(py, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x, font.get_string_size(mn, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x)) + 26.0
			h = 80.0
		"meaning":
			wd = font.get_string_size(mn, HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x + 26.0
			h = 54.0
		"hanzi":
			wd = font.get_string_size(hz, HORIZONTAL_ALIGNMENT_LEFT, -1, 32).x + 30.0
			h = 56.0
		"pinyin":
			wd = font.get_string_size(py, HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x + 30.0
			h = 48.0
		"listen":
			wd = 96.0
			h = 56.0
	return Vector2(clampf(wd, 84.0, 250.0), h)


func _spawn() -> void:
	var max_active := 3 if destroyed >= 4 else 2
	if active.size() >= max_active:
		return
	if queue.size() == 0:
		return
	for a in active:
		if a["y"] < 120.0:
			return
	# chọn từ chưa trùng pinyin không dấu với từ đang rơi
	var pick := -1
	for i in range(queue.size() - 1, maxi(queue.size() - 12, -1), -1):
		var n := norm_py(String(queue[i]["pinyin"]))
		var clash := false
		for a in active:
			if String(a["norm"]).begins_with(n) or n.begins_with(String(a["norm"])):
				clash = true
		if not clash:
			pick = i
			break
	if pick < 0:
		return
	var w: Dictionary = queue[pick]
	queue.remove_at(pick)
	var sz := _card_size(w)
	var x := 8.0
	for tries in 8:
		x = 8.0 + randf() * (W - 16.0 - sz.x)
		var ok := true
		for a in active:
			if a["y"] < 230.0 and absf(a["x"] + a["cw"] / 2.0 - (x + sz.x / 2.0)) < (a["cw"] + sz.x) / 2.0 + 6.0:
				ok = false
		if ok:
			break
	var star := randf() < 0.12
	active.append({"w": w, "norm": norm_py(String(w["pinyin"])), "x": x, "y": 56.0, "cw": sz.x, "ch": sz.y, "star": star, "dying": false, "id": next_id})
	next_id += 1
	if mode == "listen" and auto_speech:
		speak(String(w["word"]))


func _fall_speed() -> float:
	return 24.0 + minf(16.0, float(destroyed) / 3.0)


func update_game(delta: float) -> void:
	t_anim += delta
	if state != S.PLAY:
		return
	toast_t = maxf(0.0, toast_t - delta)
	buf_shake = maxf(0.0, buf_shake - delta)
	miss_flash = maxf(0.0, miss_flash - delta)
	throw_t = maxf(0.0, throw_t - delta)
	slow_t = maxf(0.0, slow_t - delta)
	x2_t = maxf(0.0, x2_t - delta)
	shield_t = maxf(0.0, shield_t - delta)
	for k in key_flash.keys():
		key_flash[k] -= delta
		if key_flash[k] <= 0.0:
			key_flash.erase(k)
	spawn_t -= delta
	if spawn_t <= 0.0:
		spawn_t = (2.1 if destroyed >= 4 else 2.8) * (1.8 if slow_t > 0.0 else 1.0)
		_spawn()
	var spd := _fall_speed() * (0.35 if slow_t > 0.0 else 1.0)
	for a in active.duplicate():
		if a["dying"]:
			continue
		a["y"] += spd * delta
		if a["y"] + a["ch"] >= GROUND:
			_drop(a)
			if state != S.PLAY:
				return
	# dao bay
	for d in daggers.duplicate():
		d["t"] += delta / 0.18
		if d["t"] >= 1.0:
			daggers.erase(d)
			_hit(d["target"])
	for p in particles:
		p["t"] -= delta
		p["pos"] += p["vel"] * delta
		p["vel"] += Vector2(0, 320) * delta
	particles = particles.filter(func(p): return p["t"] > 0.0)
	for p in popups:
		p["t"] -= delta
		p["y"] -= 26.0 * delta
	popups = popups.filter(func(p): return p["t"] > 0.0)
	if queue.size() == 0 and active.size() == 0 and daggers.size() == 0 and state == S.PLAY:
		victory = true
		_game_over("Bạn đã bắn hết %d từ!" % total_words)


func _popup(text: String, pos: Vector2, col: Color, size: int = 16) -> void:
	popups.append({"text": text, "x": clampf(pos.x, 90.0, W - 90.0), "y": pos.y, "t": 1.5, "col": col, "size": size})


func _burst(c: Vector2, col: Color, n: int = 16) -> void:
	for i in n:
		var ang := randf() * TAU
		particles.append({"pos": c, "vel": Vector2(cos(ang), sin(ang)) * (80.0 + randf() * 150.0), "t": 0.5 + randf() * 0.3, "col": col})


func _find(id: int):
	for a in active:
		if a["id"] == id:
			return a
	return null


func _drop(a: Dictionary) -> void:
	active.erase(a)
	if lock_id == a["id"]:
		lock_id = -1
		buf = ""
	combo = 0
	miss_flash = 0.4
	beep(130.0, 0.25, "sawtooth", 0.05)
	var w: Dictionary = a["w"]
	if not wrong_set.has(w["word"]):
		wrong_set[w["word"]] = true
		wrong_words.append(w)
	post({"type": "game-word", "word": w["word"], "ok": false})
	var pos := Vector2(a["x"] + a["cw"] / 2.0, GROUND - 24.0)
	if not practice:
		if shield_t > 0.0:
			shield_t = 0.0
			_popup("Khiên chặn!", pos, Color("7dd3fc"))
		else:
			lives -= 1
			_popup("%s  %s" % [w["word"], short_meaning(String(w["meaning"]), 14)], pos, Color("fca5a5"))
			if lives <= 0:
				_game_over("Hết tim!")
				return
	else:
		_popup("Rớt: %s (%s)" % [w["word"], short_meaning(String(w["meaning"]), 14)], pos, Color("fca5a5"), 14)


func _fire(a: Dictionary) -> void:
	a["dying"] = true
	lock_id = -1
	buf = ""
	throw_t = 0.25
	beep(500.0, 0.06, "square", 0.04)
	daggers.append({"target": a, "t": 0.0, "from": Vector2(W / 2.0, 520.0)})


func _hit(a: Dictionary) -> void:
	if not active.has(a):
		return
	var w: Dictionary = a["w"]
	var mult := 2 if x2_t > 0.0 else 1
	var plen := String(a["norm"]).length()
	var pts := int((75 + plen * 30 if a["star"] else plen * 15) * mult)
	score += pts
	combo += 1
	max_combo = maxi(max_combo, combo)
	destroyed += 1
	active.erase(a)
	var c := Vector2(a["x"] + a["cw"] / 2.0, a["y"] + a["ch"] / 2.0)
	_burst(c, Color("fde047") if a["star"] else Color("fb923c"))
	beep(700.0, 0.1)
	beep(990.0, 0.12, "triangle")
	_popup("%s  +%d" % [short_meaning(String(w["meaning"]), 18), pts], c + Vector2(0, -20), Color("bbf7d0"))
	post({"type": "game-word", "word": w["word"], "ok": true})
	post({"type": "game-progress", "run": run_id, "score": score})
	speak(String(w["word"])) if auto_speech else null
	if combo > 0 and combo % 10 == 0:
		if lives < 3 and not practice:
			lives += 1
			_popup("Chuỗi %d! +1 tim" % combo, c + Vector2(0, -50), Color("fda4af"), 18)
		else:
			_popup("Chuỗi %d! Thần kỳ!" % combo, c + Vector2(0, -50), Color("fdba74"), 18)


func _game_over(reason: String) -> void:
	over_reason = reason
	state = S.OVER
	if score > best_score:
		best_score = score
		save_best()
	report_score(score, {"correct": destroyed, "combo": max_combo})


func _toast(s: String) -> void:
	toast_text = s
	toast_t = 1.6


# ---------------------------------------------------------------- gõ phím
func _candidates() -> Array:
	var out: Array = []
	for a in active:
		if not a["dying"] and String(a["norm"]).begins_with(buf):
			out.append(a)
	out.sort_custom(func(x, y): return x["y"] > y["y"])
	return out


func type_char(ch: String) -> void:
	if state != S.PLAY:
		return
	key_flash[ch] = 0.15
	var prev := buf
	buf += ch
	var cands := _candidates()
	if cands.size() == 0:
		# thử bắt đầu lại bằng chính ký tự vừa gõ
		buf = ch
		cands = _candidates()
		if cands.size() == 0:
			buf = ""
			buf_shake = 0.3
			beep(160.0, 0.1, "square", 0.04)
			lock_id = -1
			return
	lock_id = cands[0]["id"]
	for a in cands:
		if a["norm"] == buf:
			_fire(a)
			return
	if prev == "":
		beep(520.0, 0.04, "sine", 0.04)


func backspace() -> void:
	if buf.length() > 0:
		buf = buf.substr(0, buf.length() - 1)
		var c := _candidates()
		lock_id = c[0]["id"] if (buf != "" and c.size() > 0) else -1


func use_skill(id: String) -> void:
	if state != S.PLAY:
		return
	for s in SKILLS:
		if s[0] != id:
			continue
		var cost: int = s[2]
		if combo < cost:
			_toast("Cần chuỗi combo %d để dùng" % cost)
			return
		match id:
			"ice":
				slow_t = 6.0
				_toast("Mưa Băng: chậm 6 giây")
			"heal":
				if lives >= 3 or practice:
					_toast("Tim đã đầy!")
					return
				lives += 1
				_toast("+1 tim")
			"x2":
				x2_t = 8.0
				_toast("Nhân đôi điểm 8 giây")
			"shield":
				shield_t = 6.0
				_toast("Lá chắn 6 giây")
		combo -= cost
		beep(880.0, 0.15, "triangle")
		return


func on_key(k: int) -> void:
	if state == S.PLAY:
		if k >= KEY_A and k <= KEY_Z:
			type_char(char(k).to_lower())
		elif k == KEY_BACKSPACE:
			backspace()
		elif k == KEY_ESCAPE:
			state = S.PAUSE
		elif k >= KEY_1 and k <= KEY_4 and Input.is_key_pressed(KEY_ALT):
			use_skill(SKILLS[k - KEY_1][0])
	elif state == S.PAUSE and k == KEY_ESCAPE:
		state = S.PLAY


func on_press(pos: Vector2) -> void:
	if state != S.PLAY or mode != "listen":
		return
	for a in active:
		if Rect2(a["x"], a["y"], a["cw"], a["ch"]).has_point(pos):
			speak(String(a["w"]["word"]))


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
		report_score(score, {"correct": destroyed, "combo": max_combo})
		state = S.MENU
	elif id == "exit":
		report_score(score, {"correct": destroyed, "combo": max_combo})
		post({"type": "game-exit"})
	elif id == "pause":
		if state == S.PLAY:
			state = S.PAUSE
	elif id == "resume":
		state = S.PLAY
	elif id.begins_with("k_"):
		type_char(id.substr(2))
	elif id == "back":
		backspace()
	elif id.begins_with("sk_"):
		use_skill(id.substr(3))


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	if state == S.MENU:
		_draw_menu()
		return
	_draw_bg()
	_draw_cards()
	_draw_fx()
	_draw_player()
	_draw_input()
	_draw_hud()
	if state == S.PAUSE:
		draw_rect(Rect2(0, 0, W, H), Color(0.03, 0.04, 0.12, 0.85))
		ctxt("TẠM DỪNG", W / 2.0, 330, 40, Color.WHITE)
		button("resume", Rect2(120, 370, 240, 56), "Chơi tiếp", Color("16a34a"), 24)
		button("menu", Rect2(120, 440, 240, 56), "Về màn hình chính", Color("475569"), 20)
	elif state == S.OVER:
		_draw_over()


func _draw_bg() -> void:
	var top := Color("0b1030")
	var bot := Color("3b2a6e")
	for i in 25:
		draw_rect(Rect2(0, i * 20.0, W, 21), top.lerp(bot, float(i) / 24.0))
	for s in stars_bg:
		var a := 0.5 + 0.5 * sin(t_anim * 1.5 + s["ph"])
		draw_circle(s["p"], s["r"], Color(1, 1, 0.9, 0.35 + 0.5 * a))
	blit("deco_moon", Vector2(390, 120), Vector2(80, 80), 0.0, Color(1, 1, 1, 0.95))
	blit("deco_pagoda", Vector2(70, GROUND - 74), Vector2(150, 150), 0.0, Color(1, 1, 1, 0.9))
	blit("deco_pagoda", Vector2(400, GROUND - 56), Vector2(110, 110), 0.0, Color(0.9, 0.9, 1, 0.75))
	# mặt đất
	draw_rect(Rect2(0, GROUND, W, H - GROUND), Color("1c1b3d"))
	draw_rect(Rect2(0, GROUND, W, 10), Color("2d6a3a"))
	draw_rect(Rect2(0, GROUND + 10, W, 5), Color("1f4d2b"))
	# vạch nguy hiểm
	var danger := 0.25 + (0.4 if miss_flash > 0.0 else 0.0)
	for i in 24:
		draw_rect(Rect2(i * 20.0 + 2.0, GROUND - 2.0, 10, 3), Color(1, 0.35, 0.35, danger))
	if miss_flash > 0.0:
		draw_rect(Rect2(0, 0, W, GROUND), Color(1, 0.1, 0.1, miss_flash * 0.25))
	if slow_t > 0.0:
		draw_rect(Rect2(0, 0, W, GROUND), Color(0.5, 0.8, 1.0, 0.08))


func _draw_cards() -> void:
	for a in active:
		var r := Rect2(a["x"], a["y"], a["cw"], a["ch"])
		var locked: bool = a["id"] == lock_id
		var base := Color("fff7d6") if a["star"] else Color("f8fafc")
		var border := Color("f59e0b") if locked else (Color("eab308") if a["star"] else Color("94a3b8"))
		var alpha := 1.0
		if a["dying"]:
			alpha = 0.5
		if a["y"] < 70.0:
			alpha = minf(alpha, (a["y"] - 54.0) / 16.0 + 0.3)
		box(Rect2(r.position + Vector2(0, 3), r.size), Color(0, 0, 0, 0.3 * alpha), 14)
		box(r, Color(base.r, base.g, base.b, alpha), 14, Color(border.r, border.g, border.b, alpha), 4 if locked else 2)
		var w: Dictionary = a["w"]
		var cx: float = r.position.x
		var ink := Color(0.1, 0.12, 0.2, alpha)
		match mode:
			"both":
				ctxt_at(String(w["word"]), r, 30.0, 28, ink)
				ctxt_at(String(w["pinyin"]), r, 52.0, 16, Color(0.0, 0.45, 0.7, alpha))
				ctxt_at(short_meaning(String(w["meaning"]), 22), r, 70.0, 13, Color(0.35, 0.25, 0.12, alpha))
			"meaning":
				ctxt_at(short_meaning(String(w["meaning"]), 22), r, r.size.y / 2.0 + 6.0, 18, Color(0.35, 0.2, 0.05, alpha))
			"hanzi":
				ctxt_at(String(w["word"]), r, r.size.y / 2.0 + 11.0, 32, ink)
			"pinyin":
				ctxt_at(String(w["pinyin"]), r, r.size.y / 2.0 + 8.0, 24, Color(0.0, 0.45, 0.7, alpha))
			"listen":
				speaker_icon_dark(r.position + r.size / 2.0, 1.6, alpha)
		if locked and buf != "":
			# tiến độ gõ: chấm xanh dưới thẻ
			var frac: float = float(buf.length()) / float(String(a["norm"]).length())
			draw_rect(Rect2(r.position.x + 8, r.end.y - 6, (r.size.x - 16) * frac, 3), Color("22c55e"))


func ctxt_at(s: String, r: Rect2, base_y: float, size: int, col: Color) -> void:
	draw_string(font, Vector2(r.position.x, r.position.y + base_y), s, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, size, col)


func speaker_icon_dark(c: Vector2, s: float, alpha: float) -> void:
	var col := Color(0.1, 0.4, 0.7, alpha)
	draw_rect(Rect2(c + Vector2(-8, -4) * s, Vector2(5, 8) * s), col)
	draw_colored_polygon(PackedVector2Array([c + Vector2(-3, -4) * s, c + Vector2(4, -9) * s, c + Vector2(4, 9) * s, c + Vector2(-3, 4) * s]), col)
	draw_arc(c + Vector2(4, 0) * s, 5.0 * s, -0.9, 0.9, 8, col, 2.5)
	draw_arc(c + Vector2(4, 0) * s, 9.0 * s, -0.9, 0.9, 8, col, 2.5)


func _draw_fx() -> void:
	for d in daggers:
		var a: Dictionary = d["target"]
		var to := Vector2(a["x"] + a["cw"] / 2.0, a["y"] + a["ch"] / 2.0)
		var from: Vector2 = d["from"]
		var k: float = clampf(d["t"], 0.0, 1.0)
		var p := from.lerp(to, k)
		var ang := (to - from).angle() + PI / 2.0
		blit("dagger", p, Vector2(30, 30), ang + t_anim * 0.0)
	for p in particles:
		draw_circle(p["pos"], 3.0, Color(p["col"].r, p["col"].g, p["col"].b, clampf(p["t"] * 2.0, 0.0, 1.0)))
	for p in popups:
		var al := clampf(p["t"] * 1.5, 0.0, 1.0)
		ctxt(String(p["text"]), p["x"], p["y"], int(p["size"]), Color(p["col"].r, p["col"].g, p["col"].b, al))


func _draw_player() -> void:
	var c := Vector2(W / 2.0, 548)
	var bob := sin(t_anim * 3.0) * 2.0
	var s := 1.0 + (0.12 if throw_t > 0.0 else 0.0)
	blit("char_ninja", c + Vector2(0, bob), Vector2(84, 84) * s)
	if shield_t > 0.0:
		draw_arc(c, 54.0, 0.0, TAU, 40, Color(0.5, 0.8, 1.0, 0.5 + 0.3 * sin(t_anim * 8.0)), 4.0)
	# kỹ năng
	var xs := [44.0, 112.0, 368.0, 436.0]
	for i in 4:
		var sk: Array = SKILLS[i]
		var sc := Vector2(xs[i], 540)
		var can: bool = combo >= int(sk[2])
		buttons.append({"id": "sk_" + String(sk[0]), "rect": Rect2(sc - Vector2(32, 30), Vector2(64, 78))})
		draw_circle(sc, 27, Color(0.98, 0.75, 0.14, 0.35) if can else Color(0.06, 0.09, 0.16, 0.7))
		draw_arc(sc, 27, 0.0, TAU, 32, Color("fbbf24") if can else Color(1, 1, 1, 0.25), 3.0)
		var tint := Color.WHITE if can else Color(1, 1, 1, 0.45)
		if String(sk[1]) == "":
			heart(sc + Vector2(0, 1), 28.0, Color("ef4444") if can else Color(0.5, 0.2, 0.25))
		else:
			blit(sk[1], sc, Vector2(34, 34), 0.0, tint)
		ctxt("%d  %s" % [int(sk[2]), String(sk[3])], sc.x, sc.y + 46.0, 11, Color("fde047") if can else Color("94a3b8"))


func _draw_input() -> void:
	# ô hiển thị chữ đang gõ
	var bx := Rect2(W / 2.0 - 100.0, 588, 200, 32)
	if buf_shake > 0.0:
		bx.position.x += sin(t_anim * 80.0) * 4.0
	box(bx, Color(0.04, 0.06, 0.15, 0.9), 10, Color("fbbf24") if lock_id != -1 else Color(1, 1, 1, 0.25), 2)
	if buf == "":
		ctxt("gõ Pinyin không dấu (ü = v)", bx.position.x + 100.0, bx.position.y + 21.0, 12, Color("94a3b8"))
	else:
		ctxt(buf, bx.position.x + 100.0, bx.position.y + 24.0, 22, Color("fde047"))
	# bàn phím ảo
	var y := 630.0
	for ri in 3:
		var row: String = KEY_ROWS[ri]
		var n := row.length()
		var extra := 1 if ri == 2 else 0
		var kw := 44.0
		var total := (n + extra * 2) * kw + (n + extra * 2 - 1) * 4.0 - (0.0 if extra == 0 else 0.0)
		var x := (W - total) / 2.0
		if ri == 2:
			x = (W - (n * kw + (n - 1) * 4.0 + 2 * (kw * 1.5 + 4.0) - 4.0 + 4.0)) / 2.0
		for ch in row:
			var ks: String = ch
			var r := Rect2(x, y, kw, 46)
			buttons.append({"id": "k_" + ks, "rect": r})
			var flash: bool = key_flash.has(ks)
			box(r, Color("fbbf24") if flash else Color(0.16, 0.2, 0.34, 0.95), 8, Color(1, 1, 1, 0.2), 1)
			ctxt(ks.to_upper(), r.position.x + kw / 2.0, r.position.y + 31.0, 20, Color(0.1, 0.1, 0.2) if flash else Color.WHITE)
			x += kw + 4.0
		if ri == 2:
			var br := Rect2(x + 4.0, y, kw * 1.5, 46)
			buttons.append({"id": "back", "rect": br})
			box(br, Color(0.45, 0.15, 0.2, 0.95), 8, Color(1, 1, 1, 0.2), 1)
			# mũi tên xoá vẽ bằng hình
			var c := br.get_center()
			draw_colored_polygon(PackedVector2Array([c + Vector2(-16, 0), c + Vector2(-4, -10), c + Vector2(14, -10), c + Vector2(14, 10), c + Vector2(-4, 10)]), Color(1, 1, 1, 0.9))
			draw_line(c + Vector2(1, -4), c + Vector2(9, 4), Color(0.45, 0.15, 0.2), 2.5)
			draw_line(c + Vector2(9, -4), c + Vector2(1, 4), Color(0.45, 0.15, 0.2), 2.5)
		y += 50.0
	if toast_t > 0.0:
		var a := clampf(toast_t * 2.0, 0.0, 1.0)
		box(Rect2(60, 64, W - 120, 34), Color(0.02, 0.04, 0.12, 0.9 * a), 12, Color(0.98, 0.8, 0.08, a), 2)
		ctxt(toast_text, W / 2.0, 87, 15, Color(1, 1, 1, a))


func _draw_hud() -> void:
	box(Rect2(6, 6, W - 12, 44), COL_PANEL, 12)
	txt("Điểm", Vector2(18, 22), 10, Color("94a3b8"))
	txt(str(score), Vector2(18, 42), 20, Color("fde047"))
	if practice:
		txt("Luyện tập", Vector2(116, 34), 13, Color("cbd5e1"))
	else:
		for i in 3:
			heart(Vector2(128 + i * 24, 29), 18, Color("ef4444") if i < lives else Color("475569"))
	txt("Combo", Vector2(214, 22), 10, Color("94a3b8"))
	txt("x%d" % combo, Vector2(214, 42), 18, Color("fb923c"))
	var bx := 282.0
	if slow_t > 0.0:
		blit("skill_ice", Vector2(bx, 29), Vector2(22, 22))
		txt("%d" % int(ceil(slow_t)), Vector2(bx + 13, 34), 11, Color("bae6fd"))
		bx += 40.0
	if x2_t > 0.0:
		blit("skill_star", Vector2(bx, 29), Vector2(22, 22))
		txt("%d" % int(ceil(x2_t)), Vector2(bx + 13, 34), 11, Color("fde047"))
		bx += 40.0
	if shield_t > 0.0:
		blit("item_shield", Vector2(bx, 29), Vector2(22, 22))
		txt("%d" % int(ceil(shield_t)), Vector2(bx + 13, 34), 11, Color("93c5fd"))
	round_button("pause", Vector2(W - 30, 28), 15.0, "II", 13)


func _draw_menu() -> void:
	draw_cover("res://assets/covers/cover_cannon.jpg", Color("141033"))
	if embedded:
		button("exit", Rect2(10, 10, 104, 34), "← Quay lại", Color(0.06, 0.09, 0.16, 0.75), 15)
	ctxt("BẮN TỪ VỰNG", W / 2.0, 318, 36, Color("fbbf24"))
	ctxt("Gõ Pinyin để phi dao hạ từ trước khi chạm đất", W / 2.0, 342, 13, Color("cbd5e1"))
	for i in MODES.size():
		var r: Rect2
		if i < 3:
			r = Rect2(10 + i * 156, 360, 148, 40)
		else:
			r = Rect2(88 + (i - 3) * 156, 408, 148, 40)
		button("mode%d" % i, r, MODES[i][1], Color("7c3aed") if mode == MODES[i][0] else Color("334155"), 14)
	if competitive:
		ctxt("Chế độ thi đấu: 3 tim, tính điểm xếp hạng", W / 2.0, 484, 15, Color("fde047"))
	else:
		button("practice", Rect2(10, 464, 228, 44), "Luyện tập (không mất tim)", Color("2563eb") if practice else Color("334155"), 15)
		button("challenge", Rect2(242, 464, 228, 44), "Thử thách (3 tim)", Color("2563eb") if not practice else Color("334155"), 15)
	button("speech", Rect2(110, 518, 260, 38), "Đọc từ tự động: %s" % ("Bật" if auto_speech else "Tắt"), Color("334155"), 14)
	if words.size() < 2:
		ctxt("Cần ít nhất 2 từ vựng để chơi", W / 2.0, 620, 16, Color("fca5a5"))
	else:
		button("start", Rect2(110, 586, 260, 64), "BẮT ĐẦU", Color("7c3aed"), 28)
	ctxt("Kỷ lục: %d điểm  •  %d từ" % [best_score, words.size()], W / 2.0, 694, 14, Color("fde047"))
	ctxt("Có bàn phím ảo trên màn hình, dùng được cả bàn phím thật", W / 2.0, 728, 12, Color("94a3b8"))
	ctxt("Combo 10/20/30 mở kỹ năng: Băng, Hồi máu, x2 điểm, Khiên", W / 2.0, 750, 12, Color("94a3b8"))


func _draw_over() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.03, 0.04, 0.12, 0.97))
	blit("char_ninja", Vector2(W / 2.0, 120), Vector2(100, 100))
	ctxt("Chiến thắng!" if victory else "Kết thúc lượt chơi", W / 2.0, 214, 28, Color("fde047"))
	ctxt(over_reason, W / 2.0, 242, 15, Color("94a3b8"))
	var rows := [["Điểm", str(score)], ["Từ bắn hạ", "%d / %d" % [destroyed, total_words]], ["Combo cao nhất", "x%d" % max_combo], ["Kỷ lục", str(best_score)]]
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
	button("again", Rect2(90, 632, 300, 58), "CHƠI LẠI", Color("7c3aed"), 26)
	button("menu", Rect2(90, 704, 300, 50), "Về màn hình chính", Color("475569"), 18)
