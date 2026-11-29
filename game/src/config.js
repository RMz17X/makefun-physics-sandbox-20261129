// ToppleLab — tuning, materials, tools and level definitions.
// One clear job: every number the game balances on lives here, so the
// physics, the levels and the UI all read the same truth.
export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 640,
  gravity: 0.55,
  damping: 0.995,
  substeps: 2,
  iterations: 6,
};

export const MATERIALS = {
  wood:  { cost: 10, breakStrain: 0.14, color: "#b07a3f", dark: "#8a5a28", width: 7 },
  steel: { cost: 25, breakStrain: 0.24, color: "#7f8c9b", dark: "#5b6774", width: 6 },
  rope:  { cost: 5,  breakStrain: 0.45, color: "#a8873a", dark: "#7d6527", width: 3, rope: true },
};

export const TOOLS = [
  { id: "beam",  label: "Beam",   key: "1", material: "wood",  hint: "Drag between two joints to place a wooden beam" },
  { id: "steel", label: "Steel",  key: "2", material: "steel", hint: "Drag to place a strong steel beam" },
  { id: "rope",  label: "Rope",   key: "3", material: "rope",  hint: "Drag to hang a rope (pulls only, never pushes)" },
  { id: "wheel", label: "Wheel",  key: "4", hint: "Click to drop a wheel" },
  { id: "ball",  label: "Ball",   key: "5", hint: "Click to drop a heavy ball" },
  { id: "crate", label: "Crate",  key: "6", hint: "Click to drop a wooden crate" },
  { id: "wrecker", label: "Wrecker", key: "7", hint: "Click to drop a wrecking ball on a chain" },
  { id: "grab",  label: "Grab",   key: "8", hint: "Drag parts around, fling them" },
  { id: "erase", label: "Erase",  key: "9", hint: "Click a part to remove it (refunds half)" },
];

export const LEVELS = [
  {
    id: "bridge",
    name: "Bridge the Gap",
    goal: "Build a bridge across the gap. Get the truck to the far side.",
    budget: 300,
    gap: { x0: 520, x1: 760 },
    truck: { x: 300, y: 625 },
    win: (s) => s.truck && s.truck.x > 800,
  },
  {
    id: "tower",
    name: "Quake Tower",
    goal: "Build a tower at least 300px tall, then survive a 10s earthquake.",
    budget: 260,
    gap: null,
    towerBase: { x: 640, y: 640 },
    win: (s) => s.quakeDone && s.maxHeight >= 300 && s.integrity > 0.5,
  },
  {
    id: "free",
    name: "Free Build",
    goal: "Free play. Build anything, then smash it with the wrecker.",
    budget: 500,
    gap: null,
    win: null,
  },
];
