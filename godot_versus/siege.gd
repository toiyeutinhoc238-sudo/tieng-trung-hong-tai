extends "res://vs_base.gd"
# Phá Thành: each player types the pinyin of their own word to fire at the other castle.
# The typing itself happens in the web page under the game (a real text box, so any keyboard works).

const MAX_HP := 100.0
const LOCK_EVERY := 10
const WORD_SECONDS := 15.0
const FLIGHT := 0.75
const CASTLE_HEIGHT := 1000.0 # of the pictures, which are 360 wide

var hp := [100.0, 100.0]
var streak := [0, 0]
var match_end := 0.0
var locked_until := [0.0, 0.0]
var word: Dictionary = {}
var word_deadline := 0.0
var word_span := WORD_SECONDS
var missed_at := -10.0
var shown_answer: Dictionary = {}
var balls: Array = []
var effects: Array = []
var hit_at := [-10.0, -10.0]
var fired_at := [-10.0, -10.0]
var fell_at := [-1.0, -1.0]


func on_clear() -> void:
	hp = [MAX_HP, MAX_HP]
	streak = [0, 0]
	match_end = 0.0
	locked_until = [0.0, 0.0]
	word = {}
	shown_answer = {}
	missed_at = -10.0
	balls.clear()
	effects.clear()
	hit_at = [-10.0, -10.0]
	fell_at = [-1.0, -1.0]


func hint_line() -> String:
	return "Gõ đúng pinyin để bắn · đúng 10 từ liền thì khóa đối thủ 5 giây"


func result_delay() -> float:
	return 1.8


func on_message(message: Dictionary) -> void:
	match str(message.get("t", "")):
		"state":
			for seat in 2:
				hp[seat] = float(message["hp"][seat])
				streak[seat] = int(message["streak"][seat])
				locked_until[seat] = clock() + float(message["locked"][seat]) / 1000.0
			match_end = clock() + float(message.get("ms", 0)) / 1000.0
		"q":
			word = message
			shown_answer = {}
			word_span = maxf(WORD_SECONDS, float(message.get("ms", 15000)) / 1000.0)
			word_deadline = clock() + float(message.get("ms", 15000)) / 1000.0
		"miss":
			missed_at = clock()
			beep(170.0, 0.2, "square", 0.05)
		"reveal":
			shown_answer = message
			speak(str(message.get("word", "")))
		"shot":
			_fire(message)
		"lock":
			var seat := int(message.get("seat", 0))
			var seconds := float(message.get("ms", 5000)) / 1000.0
			locked_until[seat] = clock() + seconds
			# a locked player keeps the word: the server gives the lost time back
			if seat == me:
				word_deadline += seconds
				word_span += seconds
			beep(120.0, 0.4, "sawtooth", 0.06)


func _fire(message: Dictionary) -> void:
	var from := int(message.get("from", 0))
	for seat in 2:
		hp[seat] = float(message["hp"][seat])
		streak[seat] = int(message["streak"][seat])
	var target := 1 - from
	var area := castle_rect(target)
	var aim := area.position + Vector2(randf_range(110.0, 250.0), randf_range(280.0, 380.0)) * (area.size.x / 360.0)
	var muzzle := muzzle_point(from)
	balls.append({"target": target, "from": muzzle, "to": aim, "start": clock(), "damage": float(message.get("damage", 5))})
	fired_at[from] = clock()
	effects.append({"file": "puff.png", "at": muzzle, "start": clock(), "life": 0.45, "size": area.size.x * 0.34})
	beep(110.0, 0.25, "triangle", 0.12)
	if from == me:
		speak(str(message.get("word", "")))
		post({"type": "game-word", "word": message.get("word", ""), "ok": true})


## What the bar shows: a ball still in the air has not done its damage yet.
func shown_hp(seat: int) -> float:
	var flying := 0.0
	for ball in balls:
		if int(ball["target"]) == seat:
			flying += float(ball["damage"])
	return minf(MAX_HP, hp[seat] + flying)


func update_game(_delta: float) -> void:
	var now := clock()
	for i in range(balls.size() - 1, -1, -1):
		var ball: Dictionary = balls[i]
		if now - float(ball["start"]) < FLIGHT:
			continue
		var target := int(ball["target"])
		var size := castle_rect(target).size.x
		hit_at[target] = now
		effects.append({"file": "burst.png", "at": ball["to"], "start": now, "life": 0.35, "size": size * 0.6})
		effects.append({"file": "puff.png", "at": ball["to"], "start": now + 0.08, "life": 0.7, "size": size * 0.5})
		beep(70.0, 0.3, "sawtooth", 0.09)
		balls.remove_at(i)
	for seat in 2:
		if fell_at[seat] < 0.0 and shown_hp(seat) <= 0.0:
			fell_at[seat] = now
			var area := castle_rect(seat)
			for i in 9:
				var at := area.position + Vector2(randf_range(40.0, 320.0), randf_range(180.0, 380.0)) * (area.size.x / 360.0)
				effects.append({"file": "puff.png" if i % 3 else "burst.png", "at": at, "start": now + i * 0.11, "life": 0.8, "size": area.size.x * 0.55})
	effects = effects.filter(func(e: Dictionary) -> bool: return now - float(e["start"]) < float(e["life"]))


# ---------------------------------------------------------------- where everything is
func card_rect() -> Rect2:
	if portrait:
		var h := clampf(view.y * 0.25, 290.0, 370.0)
		return Rect2(10.0, view.y - h - 10.0, view.x - 20.0, h)
	var w := clampf(view.x * 0.46, 430.0, 640.0)
	return Rect2((view.x - w) / 2.0, view.y - 262.0, w, 252.0)


func castle_rect(seat: int) -> Rect2:
	var card := card_rect()
	var width: float
	var floor_y: float # where the cannon stands
	if portrait:
		floor_y = minf(card.position.y - 84.0, view.y * 0.65)
		width = minf(view.x * 0.43, 320.0)
	else:
		floor_y = view.y * 0.6
		width = minf(clampf(view.x * 0.24, 210.0, 330.0), card.position.x - 14.0)
	width = minf(width, maxf(150.0, (floor_y - 128.0) / 0.74))
	var x := 8.0 if seat == 0 else view.x - 8.0 - width
	return Rect2(x, floor_y - width * 210.0 / 360.0, width, width * CASTLE_HEIGHT / 360.0)


func gunner_rect(seat: int, castle: Rect2) -> Rect2:
	var u := castle.size.x / 360.0
	var area := Rect2(castle.position + Vector2(15.0, -69.0) * u, Vector2(330.0, 330.0 * 352.0 / 380.0) * u)
	var recoil := clock() - float(fired_at[seat])
	if recoil < 0.25:
		area.position.x += (-1.0 if seat == 0 else 1.0) * (1.0 - recoil * 4.0) * 20.0 * u
	return area


func muzzle_point(seat: int) -> Vector2:
	var area := gunner_rect(seat, castle_rect(seat))
	var in_sprite := Vector2(349.0, 221.0) if seat == 0 else Vector2(31.0, 221.0)
	return area.position + in_sprite * (area.size.x / 380.0)


# ---------------------------------------------------------------- drawing
func draw_scene() -> void:
	var scenery := "siege_tall.webp" if portrait else "siege_wide.webp"
	var size := texture(scenery).get_size()
	var k := maxf(view.x / size.x, view.y / size.y)
	var castle := castle_rect(0)
	var floor_y := castle.position.y + castle.size.x * 210.0 / 360.0
	var top := clampf(floor_y - size.y * (0.6 if portrait else 0.68) * k, view.y - size.y * k, 0.0)
	picture(scenery, Rect2((view.x - size.x * k) / 2.0, top, size.x * k, size.y * k))
	for seat in 2:
		_draw_castle(seat)
	_draw_balls()
	_draw_effects()
	draw_panels()
	_draw_match_clock()
	if not word.is_empty() and phase != "over":
		_draw_streak()
		_draw_card()


func _draw_castle(seat: int) -> void:
	var area := castle_rect(seat)
	var now := clock()
	var shaking := now - float(hit_at[seat])
	if shaking < 0.5:
		area.position.x += sin(shaking * 55.0) * 12.0 * (1.0 - shaking * 2.0)
	if fell_at[seat] >= 0.0:
		area.position.y += minf(area.size.x * 0.34, (now - float(fell_at[seat])) * area.size.x * 0.4)
	var health := shown_hp(seat)
	var damage := 0 if health > 66.0 else (1 if health > 33.0 else 2)
	var side := "blue" if seat == 0 else "red"
	picture("castle_%s_%d.png" % [side, damage], area)
	picture(KIDS[seat] + "_gunner.png", gunner_rect(seat, area))
	picture("battlement_%s_%d.png" % [side, damage], area)
	if locked_until[seat] > now and phase != "over":
		var lock := area.size.x * 0.66 * (1.0 + sin(now * 8.0) * 0.04)
		var at := Vector2(area.get_center().x, area.position.y + area.size.x * 0.52)
		if portrait: # chữ "KHÓA" phải nằm trên thanh đếm chuỗi đúng
			at.y = minf(at.y, card_rect().position.y - 112.0 - lock * 0.4)
		picture("padlock.png", Rect2(at - Vector2(lock, lock) / 2.0, Vector2(lock, lock)))
		write(bold, "KHÓA %d" % int(ceil(locked_until[seat] - now)), Rect2(at.x - 100.0, at.y + lock * 0.4, 200.0, 44.0), 30, Color.WHITE, CENTER, 12, INK)


func _draw_balls() -> void:
	for ball in balls:
		var k := clampf((clock() - float(ball["start"])) / FLIGHT, 0.0, 1.0)
		var a: Vector2 = ball["from"]
		var b: Vector2 = ball["to"]
		var arc := maxf(130.0, a.distance_to(b) * 0.26)
		var size := 58.0
		for i in range(4, 0, -1):
			var past := maxf(0.0, k - i * 0.035)
			draw_circle(a.lerp(b, past) - Vector2(0, sin(PI * past) * arc), 13.0 - i * 2.2, Color(1.0, 0.82, 0.35, 0.55 - i * 0.1))
		var at := a.lerp(b, k) - Vector2(0, sin(PI * k) * arc)
		picture("ball.png", Rect2(at - Vector2(size, size) / 2.0, Vector2(size, size)))


func _draw_effects() -> void:
	for effect in effects:
		var k := (clock() - float(effect["start"])) / float(effect["life"])
		if k < 0.0:
			continue
		var size := float(effect["size"]) * (0.55 + 0.65 * k)
		var at: Vector2 = effect["at"]
		picture(str(effect["file"]), Rect2(at - Vector2(size, size) / 2.0, Vector2(size, size)), Color(1, 1, 1, clampf(1.6 * (1.0 - k), 0.0, 1.0)))


func draw_score(seat: int, area: Rect2) -> void:
	var health := shown_hp(seat)
	heart(Vector2(area.position.x + 17.0 if seat == 0 else area.end.x - 17.0, area.position.y + 19.0), 30.0, Color("ef4d62"))
	var bar := Rect2(area.position.x + 40.0 if seat == 0 else area.position.x, area.position.y + 4.0, area.size.x - 40.0, 30.0)
	panel(bar, Color("e9dcc0"), 15.0)
	var fill := bar
	fill.size.x = bar.size.x * health / MAX_HP
	if seat == 1:
		fill.position.x = bar.end.x - fill.size.x
	if fill.size.x > 8.0:
		panel(fill, SIDE[seat] if health > 33.0 else BAD, 15.0)
	write(bold, "%d/%d" % [int(health), int(MAX_HP)], bar, 22, Color.WHITE, CENTER, 9, INK)


func _draw_match_clock() -> void:
	if match_end <= 0.0 or phase == "over":
		return
	var left := int(ceil(maxf(0.0, match_end - clock())))
	var area := Rect2(view.x / 2.0 - 60.0, 34.0, 120.0, 56.0)
	panel(area, Color(INK, 0.88), 28.0, Color.WHITE, 3, 6.0)
	write(bold, "%d:%02d" % [left / 60, left % 60], area, 32, GOLD if left > 30 else Color("ffa0a0"))


func _draw_streak() -> void:
	var card := card_rect()
	var width := minf(430.0, card.size.x - 10.0)
	var area := Rect2(card.position.x + (card.size.x - width) / 2.0, card.position.y - 64.0, width, 50.0)
	panel(area, Color(INK, 0.88), 25.0, Color.WHITE, 3, 6.0)
	_lock_icon(area.position + Vector2(32.0, 23.0))
	write(bold, "Đúng liền %d/%d → khóa đối thủ" % [int(streak[me]) % LOCK_EVERY, LOCK_EVERY], Rect2(area.position.x + 56.0, area.position.y, area.size.x - 72.0, area.size.y), 23, Color.WHITE)


## The padlock picture has chains that turn to noise when tiny, so the small one is drawn here.
func _lock_icon(c: Vector2) -> void:
	var steel := Color("d5dbe8")
	draw_arc(c + Vector2(0, -6), 8.0, PI, TAU, 16, steel, 4.0, true)
	draw_line(c + Vector2(-8, -6), c + Vector2(-8, 1), steel, 4.0)
	draw_line(c + Vector2(8, -6), c + Vector2(8, 1), steel, 4.0)
	panel(Rect2(c + Vector2(-13, -1), Vector2(26, 20)), GOLD, 5.0)
	draw_circle(c + Vector2(0, 7), 3.4, INK)
	draw_rect(Rect2(c + Vector2(-1.6, 8), Vector2(3.2, 6.5)), INK)


func _draw_card() -> void:
	var card := card_rect()
	var now := clock()
	var shaking := now - missed_at
	if shaking < 0.4:
		card.position.x += sin(shaking * 60.0) * 12.0 * (1.0 - shaking * 2.5)
	panel(card, Color(PAPER, 0.97), 30.0, BAD if shaking < 0.7 else EDGE, 6, 16.0)
	# time left for this word
	var left := maxf(0.0, word_deadline - now)
	var bar := Rect2(card.position.x + 24.0, card.position.y + 16.0, card.size.x - 48.0, 12.0)
	panel(bar, Color("efe3c6"), 6.0)
	var filled := bar
	filled.size.x = bar.size.x * clampf(left / word_span, 0.0, 1.0)
	if filled.size.x > 12.0:
		panel(filled, GOOD if left > 4.0 else BAD, 6.0)
	var chip := Rect2(card.position.x + 20.0, card.position.y + 40.0, 110.0, 38.0)
	panel(chip, SIDE_DARK[me], 19.0)
	write(bold, "Từ %d" % (int(word.get("n", 0)) + 1), chip, 23, Color.WHITE)
	var middle := Rect2(card.position.x + 136.0, card.position.y + 34.0, card.size.x - 272.0, card.size.y - 130.0)
	write(han, str(word.get("word", "")), middle, int(minf(130.0, middle.size.y * 0.94)), INK)

	var under := card.end.y - 94.0
	var x := card.position.x + 20.0
	var w := card.size.x - 40.0
	var revealed: bool = not shown_answer.is_empty() and int(shown_answer.get("n", -1)) == int(word.get("n", -2))
	if revealed:
		write(bold, str(shown_answer.get("pinyin", "")), Rect2(x, under, w, 48.0), 40, BAD)
		write(font, str(word.get("meaning", "")), Rect2(x, under + 48.0, w, 34.0), 24, MUTED)
	else:
		var wrong := now - missed_at < 1.5
		write(font, str(word.get("meaning", "")), Rect2(x, under, w, 46.0), 32, INK)
		write(font, "Chưa đúng, thử lại!" if wrong else "Gõ pinyin ở ô bên dưới, không cần dấu", Rect2(x, under + 48.0, w, 34.0), 23, BAD if wrong else MUTED)
	if locked_until[me] > now:
		panel(card, Color("1a2036"), 30.0, Color.WHITE, 4)
		var lock := minf(140.0, card.size.y - 110.0)
		var top := card.position.y + (card.size.y - lock - 60.0) / 2.0
		picture("padlock.png", Rect2(card.get_center().x - lock / 2.0, top, lock, lock))
		write(bold, "Bạn bị khóa %d giây" % int(ceil(locked_until[me] - now)), Rect2(card.position.x + 16.0, top + lock + 4.0, card.size.x - 32.0, 56.0), 36, Color.WHITE)


# ---------------------------------------------------------------- result
func result_reason() -> String:
	var health: Array = result.get("hp", [0, 0])
	var winner = result.get("winner")
	var won: bool = winner != null and int(winner) == me
	match str(result.get("reason", "")):
		"left":
			return "Đối thủ đã rời trận." if won else "Bạn đã rời trận."
		"castle":
			return "Thành của đối thủ đã sập!" if won else "Thành của bạn đã sập!"
		"time":
			if int(health[0]) == int(health[1]):
				return "Hết giờ, hai thành ngang máu: ai gõ đúng nhiều hơn thì thắng."
			return "Hết giờ: thành bạn còn %d máu, đối thủ còn %d." % [int(health[me]), int(health[1 - me])]
	return "Ngang tài ngang sức!"


func result_stats() -> String:
	var right: Array = result.get("correct", [0, 0])
	return "Gõ đúng: bạn %d từ · đối thủ %d từ" % [int(right[me]), int(right[1 - me])]
