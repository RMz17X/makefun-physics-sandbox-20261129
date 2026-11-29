// ToppleLab — canvas rendering: sky, ground, beams, wheels, particles.
// One clear job: draw the world. No simulation, no input here.
import { WORLD, MATERIALS } from "./config.js";

function stressColor(strain, base) {
  const t = Math.min(1, Math.abs(strain) / 0.08);
  if (t < 0.5) return base;
  const mix = (t - 0.5) * 2;
  const r = Math.round(176 + (208 - 176) * mix);
  const g = Math.round(122 - (122 - 32) * mix);
  return `rgb(${r},${g},32)`;
}

export function drawWorld(ctx, engine, level, ui) {
  const { width, height, groundY } = WORLD;
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#8ecae6");
  sky.addColorStop(0.7, "#d8f0fa");
  sky.addColorStop(1, "#f6f1e7");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Distant hills
  ctx.fillStyle = "#a8d5a2";
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(300, groundY - 130, 640, groundY - 40);
  ctx.quadraticCurveTo(980, groundY - 120, width, groundY - 30);
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();
  // Sun
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,210,63,0.25)";
  ctx.beginPath();
  ctx.arc(1120, 90, 62, 0, Math.PI * 2);
  ctx.fill();

  // Ground: two banks with a gap where the level says so.
  ctx.fillStyle = "#6b4a2b";
  const gap = level?.gap;
  if (gap) {
    ctx.fillRect(0, groundY, gap.x0, height - groundY);
    ctx.fillRect(gap.x1, groundY, width - gap.x1, height - groundY);
    ctx.fillStyle = "#4a90d9";
    ctx.fillRect(gap.x0, groundY + 26, gap.x1 - gap.x0, height - groundY - 26);
  } else {
    ctx.fillRect(0, groundY, width, height - groundY);
  }
  ctx.fillStyle = "#7fae5a";
  if (gap) {
    ctx.fillRect(0, groundY, gap.x0, 10);
    ctx.fillRect(gap.x1, groundY, width - gap.x1, 10);
  } else {
    ctx.fillRect(0, groundY, width, 10);
  }
  // Gap warning stripes
  if (gap) {
    ctx.fillStyle = "#e63946";
    for (let x = gap.x0 - 14; x < gap.x0; x += 8) ctx.fillRect(x, groundY, 4, 10);
    for (let x = gap.x1; x < gap.x1 + 14; x += 8) ctx.fillRect(x, groundY, 4, 10);
  }

  // Sticks: beams coloured by stress, ropes as thin lines.
  for (const s of engine.sticks) {
    if (s.broken) continue;
    const mat = MATERIALS[s.type];
    const strain = engine.strainOf(s);
    ctx.strokeStyle = mat.rope ? mat.color : stressColor(strain, mat.color);
    ctx.lineWidth = mat.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    ctx.stroke();
    // Joints
    ctx.fillStyle = mat.dark;
    ctx.beginPath(); ctx.arc(s.a.x, s.a.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s.b.x, s.b.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Points that are circles (balls, wheels, crates' corners are joints).
  for (const p of engine.points) {
    if (p.dead || p.r <= 4) continue;
    const isWheel = p.r >= 13 && p.r <= 16;
    ctx.fillStyle = isWheel ? "#22252a" : "#c0392b";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (isWheel) {
      ctx.strokeStyle = "#ffd23f";
      ctx.beginPath();
      ctx.moveTo(p.x - p.r + 3, p.y);
      ctx.lineTo(p.x + p.r - 3, p.y);
      ctx.stroke();
    }
  }

  // Particles (break debris)
  for (const pt of engine.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / 50);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  // Drag preview: the beam the player is aiming.
  if (ui?.dragStart && ui?.dragNow && ui.toolMaterial) {
    const mat = MATERIALS[ui.toolMaterial];
    ctx.strokeStyle = mat.color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = mat.width;
    ctx.beginPath();
    ctx.moveTo(ui.dragStart.x, ui.dragStart.y);
    ctx.lineTo(ui.dragNow.x, ui.dragNow.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
