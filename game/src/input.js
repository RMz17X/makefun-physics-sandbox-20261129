// ToppleLab — mouse and keyboard input: tools, dragging, shortcuts.
// One clear job: turn pointer and key events into game actions.
import { MATERIALS } from "./config.js";

export function nearestPoint(engine, x, y, maxDist = 26) {
  let best = null;
  let bestD = maxDist;
  for (const p of engine.points) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function nearestStick(engine, x, y, maxDist = 14) {
  let best = null;
  let bestD = maxDist;
  for (const s of engine.sticks) {
    if (s.broken) continue;
    const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
    const d = Math.hypot(mx - x, my - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

// Snap a build position to a nearby joint, else to the 20px grid.
export function snapPos(engine, x, y) {
  const joint = nearestPoint(engine, x, y, 24);
  if (joint) return { x: joint.x, y: joint.y, joint };
  return { x: Math.round(x / 20) * 20, y: Math.round(y / 20) * 20, joint: null };
}

export function toolMaterial(toolId) {
  if (toolId === "beam") return "wood";
  if (toolId === "steel") return "steel";
  if (toolId === "rope") return "rope";
  return null;
}

export function materialCost(material) {
  return MATERIALS[material].cost;
}
