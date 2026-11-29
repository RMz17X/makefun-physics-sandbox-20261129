// ToppleLab — levels, the truck, and preset scenes.
// One clear job: build the world for a level and for screenshots.
import { WORLD, LEVELS } from "./config.js";
import { Engine } from "./physics.js";

// A truck: chassis bar on two wheels, driven by nudging the wheels.
// Light enough that a decent player-built bridge holds it.
export function spawnTruck(engine, x, y) {
  const wheelR = 15;
  const wl = engine.addWheel(x - 26, y, wheelR, 1.2);
  const wr = engine.addWheel(x + 26, y, wheelR, 1.2);
  const fl = engine.addPoint(x - 26, y - 22, { r: 4, invMass: 1.6 });
  const fr = engine.addPoint(x + 26, y - 22, { r: 4, invMass: 1.6 });
  engine.addStick(fl, fr, "steel");
  engine.addStick(fl, wl, "steel");
  engine.addStick(fr, wr, "steel");
  engine.addStick(fl, wr, "steel");
  engine.addStick(fr, wl, "steel");
  return { wheels: [wl, wr], body: [fl, fr], x, get cx() { return (wl.x + wr.x) / 2; } };
}

export function driveTruck(truck, speed) {
  // Driving sets the wheels' velocity (verlet: velocity is x minus
  // previous x), so the sticks tow the body along instead of tearing
  // the truck apart.
  for (const w of truck.wheels) {
    w.ox = w.x - speed;
  }
  truck.x = truck.cx;
}

// A ready-made bridge across the level's gap: a deep steel truss — a deck
// chord and a lower chord 60px below it, verticals and diagonals in every
// bay — pinned at both banks. A single flat deck sags and snaps under the
// truck; a truss spreads the load across the whole span.
export function buildPresetBridge(engine, level) {
  const { x0, x1 } = level.gap;
  const deckY = WORLD.groundY - 40;
  const lowY = deckY + 36;
  const step = 40;
  const deck = [];
  const lower = [];
  for (let x = x0 - 20; x <= x1 + 20; x += step) {
    const pinned = x <= x0 || x >= x1;
    deck.push(engine.addPoint(x, deckY, { pinned, r: 4 }));
    lower.push(engine.addPoint(x, lowY, { r: 4 }));
  }
  for (let i = 0; i < deck.length - 1; i++) {
    engine.addStick(deck[i], deck[i + 1], "steel");
    engine.addStick(lower[i], lower[i + 1], "steel");
    engine.addStick(deck[i], lower[i], "steel");
    engine.addStick(deck[i], lower[i + 1], "steel");
  }
  engine.addStick(deck[deck.length - 1], lower[lower.length - 1], "steel");
  // Approach ramps: long and gentle, so the wheels roll up onto the deck
  // instead of wedging against a steep step at the bank.
  const rampL = engine.addPoint(x0 - 160, WORLD.groundY, { pinned: true, r: 4 });
  engine.addStick(rampL, deck[0], "steel");
  const rampR = engine.addPoint(x1 + 160, WORLD.groundY, { pinned: true, r: 4 });
  engine.addStick(deck[deck.length - 1], rampR, "steel");
  return deck;
}

// A tall tower of crates and beams, built to fall apart on camera.
export function buildPresetTower(engine, cx) {
  const base = WORLD.groundY;
  let prev = null;
  for (let level = 0; level < 6; level++) {
    const y = base - level * 46;
    const left = engine.addPoint(cx - 34, y, { r: 4 });
    const right = engine.addPoint(cx + 34, y, { r: 4 });
    engine.addStick(left, right, "wood");
    if (prev) {
      engine.addStick(prev.left, left, "wood");
      engine.addStick(prev.right, right, "wood");
      // The bottom two levels have no diagonal: a weak base, so the
      // quake folds the tower instead of swaying it.
      if (level >= 2) engine.addStick(prev.left, right, "wood");
    }
    prev = { left, right };
  }
  engine.addCrate(cx, base - 6 * 46 - 20, 44);
  return prev;
}

// A car on a ramp, staged mid-flight for the cover-style shot.
export function buildPresetFlight(engine) {
  // Ramp: a steep steel beam pinned at both ends.
  const a = engine.addPoint(180, WORLD.groundY, { pinned: true, r: 4 });
  const b = engine.addPoint(420, WORLD.groundY - 170, { pinned: true, r: 4 });
  const mid = engine.addPoint(300, WORLD.groundY - 85, { r: 4 });
  engine.addStick(a, mid, "steel");
  engine.addStick(mid, b, "steel");
  // The car, already airborne past the ramp lip, wheels spinning.
  // Verlet launch is upward: previous position BELOW current (oy above y).
  const car = spawnTruck(engine, 520, WORLD.groundY - 260);
  car.wheels[0].oy += 6; car.wheels[1].oy += 6;
  car.body[0].oy += 6; car.body[1].oy += 6;
  return car;
}

// A lattice wall with a wrecking ball swinging through it. The wall is
// ONE connected structure (posts, horizontals, diagonals) so it stands
// on its own and breaks progressively under impact — twenty loose crates
// rack and explode under their own weight instead of stacking.
// The ball starts displaced up-left, so gravity drives it through the
// wall's lower rows at the bottom of its swing.
export function buildPresetWreck(engine, pivotX = 560) {
  const base = WORLD.groundY;
  const xs = [560, 602, 644, 686, 728];
  const rows = 5;
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const y = base - 21 - r * 42;
    grid.push(xs.map((x) => engine.addPoint(x, y, { r: 4 })));
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < xs.length - 1; c++) {
      engine.addStick(grid[r][c], grid[r][c + 1], "wood");
    }
    if (r < rows - 1) {
      for (let c = 0; c < xs.length; c++) {
        engine.addStick(grid[r][c], grid[r + 1][c], "wood");
      }
      for (let c = 0; c < xs.length - 1; c++) {
        engine.addStick(grid[r][c], grid[r + 1][c + 1], "wood");
      }
    }
  }
  const pivot = engine.addPoint(pivotX, 60, { pinned: true, r: 4 });
  // Start high and far left on a long rope: a ~245px drop gives the ball
  // ~16px/step at the bottom of its swing — enough for the impact to
  // stretch the wall's wood past its breaking strain instead of wedging.
  const ball = engine.addBall(pivotX - 424, 305, 34);
  engine.addStick(pivot, ball, "rope");
  return ball;
}

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}

export function newEngineForLevel(level) {
  const engine = new Engine();
  return engine;
}
