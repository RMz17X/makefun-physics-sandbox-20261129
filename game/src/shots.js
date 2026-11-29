// ToppleLab — screenshot staging: build a preset scene per ?shot= value.
// One clear job: deterministic scenes so screenshots are real renders of
// the game's own code, never edited or composited.
//   ?shot=bridge   — preset bridge, truck mid-crossing
//   ?shot=collapse — preset tower, quake running, mid-collapse
//   ?shot=flight   — ramp car already airborne
//   ?shot=wreck    — wall of crates, wrecking ball swinging in
import { WORLD } from "./config.js";
import {
  spawnTruck, driveTruck, buildPresetBridge,
  buildPresetTower, buildPresetFlight, buildPresetWreck,
} from "./world.js";

// Run the live sim this many frames so a staged scene settles into the
// moment the screenshot wants (wheels on the deck, tower leaning, ...).
function settle(engine, frames, gap, drive) {
  for (let i = 0; i < frames; i++) {
    for (let s = 0; s < WORLD.substeps; s++) engine.step(1, WORLD.groundY, gap);
    if (drive) driveTruck(drive.car, drive.speed);
  }
}

export function stageShot(shot, state, loadLevel) {
  const eng = () => state.engine;
  if (shot === "bridge") {
    loadLevel(0);
    // Roll the truck onto the middle of the gap, wheels settled on deck.
    for (const w of state.truck.wheels) { w.x += 320; w.ox += 320; }
    for (const b of state.truck.body) { b.x += 320; b.ox += 320; }
    state.truck.x += 320;
    settle(eng(), 15, state.engine && { x0: 520, x1: 760 }, null);
  } else if (shot === "collapse") {
    loadLevel(1);
    buildPresetTower(eng(), 640);
    state.engine.shake = 14;
    state.quakeT = 10;
    // Pre-run: catch the tower mid-fall — leaning and shedding sticks,
    // not yet a flat pile.
    settle(eng(), 32, null, null);
  } else if (shot === "flight") {
    loadLevel(2);
    const car = buildPresetFlight(eng());
    // Brief pre-run: the car is just past the apex, still airborne.
    settle(eng(), 12, null, { car, speed: 0.5 });
    state.truck = car;
  } else if (shot === "wreck") {
    loadLevel(2);
    buildPresetWreck(eng(), 560);
    // The ball drops through the wall at the bottom of its swing:
    // catch it inside the wall, not just touching the face.
    settle(eng(), 35, null, null);
  } else {
    loadLevel(0);
  }
  document.title = `ToppleLab — shot ${shot}`;
}
