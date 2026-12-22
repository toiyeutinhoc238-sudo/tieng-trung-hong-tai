extends SceneTree
func _initialize() -> void:
	var g = load("res://main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	var MG = load("res://maze_gen.gd")
	# 1) mọi màn: số quái vật <= 6, cổng tới được, lối vào duy nhất
	var worst := 0
	for lv in range(1, 40):
		g.level = lv - 1
		g.hearts = 3
		g._next_level()
		worst = maxi(worst, g.monsters.size())
		var tw: int = g.mz["tw"]
		var th: int = g.mz["th"]
		var openb := 0
		for x in tw:
			if MG.is_open(g.mz, x, 0) or MG.is_open(g.mz, x, th - 1): openb += 1
		for y in th:
			if MG.is_open(g.mz, 0, y) or MG.is_open(g.mz, tw - 1, y): openb += 1
		if openb != 1: print("BORDER OPEN COUNT ", openb, " lv ", lv)
		for gt in g.gates:
			if g.dist_start[gt["cell"].y * tw + gt["cell"].x] < 0: print("UNREACHABLE gate lv ", lv)
		for m in g.monsters:
			var c: Vector2i = g._cell_of(m["pos"])
			if g.dist_start[c.y * tw + c.x] < 4: print("monster near start lv ", lv, " ", m["type"])
		if lv in [1, 3, 5, 7, 10, 20]: print("lv ", lv, " maze ", tw, "x", th, " monsters ", g.monsters.map(func(m): return m["type"]), " item ", g.item.get("kind", "-"))
	print("max monsters ", worst)
	# 2) nhện: phun tơ trong 2 ô thẳng hàng
	g.level = 11
	g._next_level()
	var sp = null
	for m in g.monsters:
		if m["type"] == "spider": sp = m
	if sp == null:
		print("no spider at lv 12")
	else:
		var sc: Vector2i = g._cell_of(sp["pos"])
		var placed := false
		for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
			var c2: Vector2i = sc + d * 2
			if MG.is_open(g.mz, sc.x + d.x, sc.y + d.y) and MG.is_open(g.mz, c2.x, c2.y):
				g.player["pos"] = Vector2(c2.x + 0.5, c2.y + 0.5)
				placed = true
				break
		print("spider placed player: ", placed, " state ", sp["state"])
		g.state = g.S.PLAY
		g.monsters = [sp]
		g.gates = []
		sp["state"] = "chase"
		sp["speed"] = 0.0001
		var slowed := false
		var webs_seen := 0
		for i in 240:
			g.player["lock"] = 0.0
			g.hearts = 3
			if i == 0: print("player cell ", g._cell_of(g.player["pos"]), " spider ", g._cell_of(sp["pos"]), " clear ", g._web_clear(g._cell_of(sp["pos"]), g._cell_of(g.player["pos"])))
			g._process(1.0 / 60.0)
			webs_seen = maxi(webs_seen, g.webs.size())
			if g.player["slow_t"] > 0: slowed = true
			g.player["pos"] = Vector2(sc.x + 0.5, sc.y + 0.5) + (g.player["pos"] - Vector2(sc.x + 0.5, sc.y + 0.5)) if false else g.player["pos"]
		print("webs_seen ", webs_seen, " slowed ", slowed, " spider state ", sp["state"])
	# 3) lưu / tải
	g.mode = "review"
	g.save_on = true
	g.state = g.S.PLAY
	var before_q: Dictionary = g.q.duplicate(true)
	var before_pos: Vector2 = g.player["pos"]
	var before_sig: String = MG.signature(g.mz)
	var before_mon: int = g.monsters.size()
	var lv_before: int = g.level
	g._save_progress()
	print("has_save ", g.has_save)
	g.mz = {}
	g.q = {}
	g.monsters = []
	g.level = 0
	g._load_progress()
	print("restored level ", g.level == lv_before, " q ", g.q == before_q, " pos ", g.player["pos"] == before_pos, " maze ", MG.signature(g.mz) == before_sig, " monsters ", g.monsters.size() == before_mon, " state ", g.state)
	g._clear_save()
	quit()
