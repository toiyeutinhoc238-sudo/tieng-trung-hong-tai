extends SceneTree
func _initialize() -> void:
	var g = load("res://main.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.mode = "compete"
	g.start_game()
	var MG = load("res://maze_gen.gd")
	var last := Vector2.ZERO
	for f in 400:
		var cell: Vector2i = g._cell_of(g.player["pos"])
		var goal: Vector2i = g.gates[int(g.q["ans"])]["cell"]
		var path: Array = MG.path(g.mz, cell, goal)
		var d := Vector2.ZERO
		var tc := Vector2(goal.x + 0.5, goal.y + 0.5)
		if path.size() > 0:
			tc = Vector2(path[0].x + 0.5, path[0].y + 0.5)
		if true:
			var dv: Vector2 = tc - g.player["pos"]
			if absf(dv.x) > absf(dv.y) and absf(dv.x) > 0.05: d = Vector2(signf(dv.x), 0)
			elif absf(dv.y) > 0.05: d = Vector2(0, signf(dv.y))
			elif absf(dv.x) > 0.05: d = Vector2(signf(dv.x), 0)
		g.pad_dir = d
		g._process(1.0 / 60.0)
		if f % 60 == 0:
			print(f, " pos ", g.player["pos"], " cell ", cell, " goal ", goal, " path ", path.size(), " d ", d, " state ", g.state, " hearts ", g.hearts, " lvl ", g.level, " fade ", g.fade)
	quit()
