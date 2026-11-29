// ToppleLab — game loop, build actions, goals and win/lose.
// One clear job: own the state machine and wire engine + render + UI.
import { WORLD, MATERIALS, TOOLS, LEVELS } from "./config.js";
import { Engine } from "./physics.js";
import { drawWorld } from "./render.js";
import { buildToolbar, markTool, buildHud, setHud } from "./ui.js";
import { nearestPoint, nearestStick, snapPos, toolMaterial } from "./input.js";
import {
  spawnTruck, driveTruck, buildPresetBridge,
  buildPresetTower, buildPresetFlight, buildPresetWreck, levelById,
} from "./world.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const state = {
  levelIndex: 0,
  engine: new Engine(),
  truck: null,
  tool: "beam",
  budget: 0,
  spent: 0,
  paused: false,
  running: false,
  quakeT: 0,
  quakeDone: false,
  maxHeight: 0,
  elapsed: 0,
  won: false,
  dragStart: null,
  dragNow: null,
  grabbed: null,
};

const toolbar = buildToolbar(document.getElementById("side"), (id) => selectTool(id));
const hud = buildHud(document.getElementById("side"));
hud.querySelector("#btn-play").addEventListener("click", togglePause);
hud.querySelector("#btn-quake").addEventListener("click", startQuake);
hud.querySelector("#btn-wind").addEventListener("click", toggleWind);
hud.querySelector("#btn-reset").addEventListener("click", () => loadLevel(state.levelIndex));

function level() { return LEVELS[state.levelIndex]; }

function selectTool(id) {
  state.tool = id;
  markTool(toolbar, id);
  const t = TOOLS.find((x) => x.id === id);
  setHud(hud, { toast: t ? t.hint : "" });
  setTimeout(() => setHud(hud, { toast: "" }), 2600);
}

function loadLevel(i) {
  state.levelIndex = i;
  const lv = level();
  state.engine = new Engine();
  state.spent = 0;
  state.budget = lv.budget;
  state.quakeT = 0;
  state.quakeDone = false;
  state.maxHeight = 0;
  state.elapsed = 0;
  state.won = false;
  state.truck = null;
  state.paused = false;
  state.running = true;
  hud.querySelector("#btn-play").textContent = "Pause";
  if (lv.id === "bridge") {
    buildPresetBridge(state.engine, lv);
    state.truck = spawnTruck(state.engine, lv.truck.x, lv.truck.y);
  }
  setHud(hud, {
    name: `ToppleLab — ${lv.name}`,
    goal: lv.goal,
    budget: state.budget - state.spent,
    integrity: 1,
    timer: "0.0s",
    toast: "",
  });
}

function startQuake() {
  if (state.quakeT > 0) return;
  state.engine.shake = 9;
  state.quakeT = 10;
  setHud(hud, { toast: "Earthquake! Hold together for 10 seconds." });
}

function toggleWind() {
  state.engine.wind = state.engine.wind === 0 ? 0.25 : 0;
  setHud(hud, { toast: state.engine.wind ? "Wind on — watch light builds." : "Wind off." });
}

function togglePause() {
  state.paused = !state.paused;
  hud.querySelector("#btn-play").textContent = state.paused ? "Play" : "Pause";
}

function charge(cost) {
  if (state.spent + cost > state.budget) {
    setHud(hud, { toast: "Over budget — erase something first." });
    return false;
  }
  state.spent += cost;
  return true;
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (WORLD.width / r.width),
    y: (e.clientY - r.top) * (WORLD.height / r.height),
  };
}

canvas.addEventListener("mousedown", (e) => {
  const p = canvasPos(e);
  const eng = state.engine;
  if (state.tool === "grab") {
    state.grabbed = nearestPoint(eng, p.x, p.y, 40);
    return;
  }
  if (state.tool === "erase") {
    const pt = nearestPoint(eng, p.x, p.y, 20);
    if (pt) {
      eng.removePoint(pt);
      state.spent = Math.max(0, state.spent - 5);
      return;
    }
    const st = nearestStick(eng, p.x, p.y, 16);
    if (st && !st.broken) {
      st.broken = true;
      eng.brokenCount++;
      state.spent = Math.max(0, state.spent - 5);
    }
    return;
  }
  const mat = toolMaterial(state.tool);
  if (mat) {
    const s = snapPos(eng, p.x, p.y);
    state.dragStart = s.joint ?? eng.addPoint(s.x, s.y, { r: 4 });
    state.dragNow = { x: p.x, y: p.y };
    return;
  }
  if (state.tool === "wheel") {
    if (charge(15)) eng.addWheel(p.x, p.y);
  } else if (state.tool === "ball") {
    if (charge(12)) eng.addBall(p.x, p.y, 18);
  } else if (state.tool === "crate") {
    if (charge(20)) eng.addCrate(p.x, p.y, 44);
  } else if (state.tool === "wrecker") {
    if (charge(30)) {
      const pivot = eng.addPoint(p.x, p.y - 180, { pinned: true, r: 4 });
      const ball = eng.addBall(p.x, p.y, 34);
      eng.addStick(pivot, ball, "rope");
      ball.ox -= 4;
    }
  }
});

canvas.addEventListener("mousemove", (e) => {
  const p = canvasPos(e);
  if (state.grabbed) {
    state.grabbed.x = p.x;
    state.grabbed.y = p.y;
    state.grabbed.ox = p.x;
    state.grabbed.oy = p.y;
    return;
  }
  if (state.dragStart) state.dragNow = p;
});

canvas.addEventListener("mouseup", (e) => {
  if (state.grabbed) { state.grabbed = null; return; }
  if (!state.dragStart) return;
  const p = canvasPos(e);
  const eng = state.engine;
  const mat = toolMaterial(state.tool);
  const s = snapPos(eng, p.x, p.y);
  const end = s.joint ?? eng.addPoint(s.x, s.y, { r: 4 });
  const len = Math.hypot(end.x - state.dragStart.x, end.y - state.dragStart.y);
  if (mat && end !== state.dragStart && len > 24) {
    const cost = Math.ceil(len / 40) * MATERIALS[mat].cost / 2;
    if (charge(cost)) {
      eng.addStick(state.dragStart, end, mat);
    } else if (!s.joint) {
      eng.removePoint(end);
    }
  } else if (!s.joint && end !== state.dragStart) {
    eng.removePoint(end);
  }
  state.dragStart = null;
  state.dragNow = null;
});

document.addEventListener("keydown", (e) => {
  if (e.key === " ") { e.preventDefault(); togglePause(); }
  if (e.key === "r" || e.key === "R") loadLevel(state.levelIndex);
  if (e.key === "q" || e.key === "Q") startQuake();
  const t = TOOLS.find((x) => x.key === e.key);
  if (t) selectTool(t.id);
  if (e.key === "Tab") {
    e.preventDefault();
    loadLevel((state.levelIndex + 1) % LEVELS.length);
  }
});

function checkWin() {
  const lv = level();
  if (!lv.win || state.won) return;
  const s = {
    truck: state.truck,
    quakeDone: state.quakeDone,
    maxHeight: state.maxHeight,
    integrity: state.engine.integrity(),
  };
  if (lv.win(s)) {
    state.won = true;
    setHud(hud, { toast: `Cleared! ${lv.name} — integrity ${Math.round(s.integrity * 100)}%. Tab for the next level.` });
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const eng = state.engine;
  if (state.running && !state.paused) {
    for (let s = 0; s < WORLD.substeps; s++) {
      eng.step(1, WORLD.groundY, level().gap);
    }
    state.elapsed += 1 / 60;
    if (state.truck && level().id === "bridge") {
      driveTruck(state.truck, 0.9);
    }
    if (state.quakeT > 0) {
      state.quakeT -= 1 / 60;
      if (state.quakeT <= 0) state.quakeDone = true;
    }
    // Track the tallest intact point for the tower goal.
    let top = WORLD.groundY;
    for (const p of eng.points) {
      if (!p.dead && !p.pinned) top = Math.min(top, p.y);
    }
    state.maxHeight = Math.max(state.maxHeight, WORLD.groundY - top);
    checkWin();
  }
  drawWorld(ctx, eng, level(), {
    dragStart: state.dragStart,
    dragNow: state.dragNow,
    toolMaterial: toolMaterial(state.tool),
  });
  setHud(hud, {
    budget: state.budget - state.spent,
    integrity: eng.integrity(),
    timer: `${state.elapsed.toFixed(1)}s${state.quakeT > 0 ? ` — quake ${Math.ceil(state.quakeT)}s` : ""}`,
  });
}

// Level picker + shot staging (used by screenshots and by the player).
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
if (shot) {
  // Staged scenes are built by shots.js before the loop starts.
  import("./shots.js").then((m) => {
    m.stageShot(shot, state, loadLevel);
    // ?freeze=1 holds the staged moment for the screenshot: the scene was
    // produced by running the sim, the frame just stops advancing.
    if (params.get("freeze")) state.paused = true;
  });
} else {
  loadLevel(0);
}
selectTool("beam");
requestAnimationFrame(frame);

// Expose a tiny handle for shots.js to take over the level loading.
window.__topple = { state, loadLevel };
