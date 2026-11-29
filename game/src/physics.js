// ToppleLab — verlet physics engine: points, sticks, circles, breaking.
// One clear job: step the world forward. No rendering, no input here.
import { WORLD, MATERIALS } from "./config.js";

export class Engine {
  constructor() {
    this.points = [];   // {x,y,ox,oy,pinned,r,invMass,dead}
    this.sticks = [];   // {a,b,rest,type,broken}
    this.particles = []; // {x,y,vx,vy,life,color}
    this.brokenCount = 0;
    this.builtCount = 0;
    this.time = 0;
    this.wind = 0;
    this.shake = 0; // quake amplitude, decays
  }

  addPoint(x, y, opts = {}) {
    const p = {
      x, y, ox: x, oy: y,
      pinned: !!opts.pinned,
      r: opts.r ?? 4,
      invMass: opts.pinned ? 0 : (opts.invMass ?? 1),
      dead: false,
    };
    this.points.push(p);
    return p;
  }

  addStick(a, b, type) {
    const rest = Math.hypot(a.x - b.x, a.y - b.y);
    const s = { a, b, rest, type, broken: false };
    this.sticks.push(s);
    this.builtCount++;
    return s;
  }

  addBall(x, y, r) {
    // Heavy: a wrecking ball must shove structures, not bounce off them.
    return this.addPoint(x, y, { r, invMass: 0.15 });
  }

  // A crate is four corner points with a rigid frame plus one diagonal.
  // Corners are fat (r=6) so stacked crates rest on each other instead of
  // tunnelling through: point contact spans 12px, wider than one step's fall.
  addCrate(x, y, size) {
    const h = size / 2;
    const tl = this.addPoint(x - h, y - h, { r: 6 });
    const tr = this.addPoint(x + h, y - h, { r: 6 });
    const br = this.addPoint(x + h, y + h, { r: 6 });
    const bl = this.addPoint(x - h, y + h, { r: 6 });
    for (const [a, b] of [[tl, tr], [tr, br], [br, bl], [bl, tl], [tl, br]]) {
      this.addStick(a, b, "wood");
    }
    return [tl, tr, br, bl];
  }

  addWheel(x, y, r = 15, invMass = 0.7) {
    return this.addPoint(x, y, { r, invMass });
  }

  burst(x, y, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: 30 + Math.random() * 20, color,
      });
    }
  }

  strainOf(s) {
    const len = Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y);
    return (len - s.rest) / s.rest;
  }

  step(dt, groundY, gap) {
    this.time += dt;
    const g = WORLD.gravity * dt * dt;
    for (const p of this.points) {
      if (p.pinned || p.dead) continue;
      const nx = p.x + (p.x - p.ox) * WORLD.damping + this.wind * dt * dt;
      const ny = p.y + (p.y - p.oy) * WORLD.damping + g;
      p.ox = p.x; p.oy = p.y;
      p.x = nx; p.y = ny;
    }
    if (this.shake > 0.2) {
      const s = Math.sin(this.time * 0.9) * this.shake;
      for (const p of this.points) {
        if (!p.pinned && !p.dead) p.x += s * 0.12;
      }
      this.shake *= 0.985;
    }
    for (let it = 0; it < WORLD.iterations; it++) {
      this.satisfySticks();
      this.collide(groundY, gap);
    }
    this.updateParticles();
  }

  satisfySticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const mat = MATERIALS[s.type];
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const len = Math.hypot(dx, dy) || 0.0001;
      const strain = (len - s.rest) / s.rest;
      if (Math.abs(strain) > mat.breakStrain) {
        s.broken = true;
        this.brokenCount++;
        this.burst((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, mat.color, 8);
        continue;
      }
      if (mat.rope && strain < 0) continue; // rope goes slack, never pushes
      const diff = (len - s.rest) / len;
      const wa = s.a.invMass;
      const wb = s.b.invMass;
      const sum = wa + wb;
      if (sum === 0) continue;
      const fa = (wa / sum) * diff;
      const fb = (wb / sum) * diff;
      s.a.x += dx * fa; s.a.y += dy * fa;
      s.b.x -= dx * fb; s.b.y -= dy * fb;
    }
  }

  collide(groundY, gap) {
    for (const p of this.points) {
      if (p.pinned || p.dead) continue;
      const inGap = gap && p.x > gap.x0 && p.x < gap.x1;
      if (!inGap && p.y + p.r > groundY) {
        p.y = groundY - p.r;
        p.ox = p.x + (p.x - p.ox) * 0.7; // ground friction
      }
      if (p.x < p.r) { p.x = p.r; }
      if (p.x > WORLD.width - p.r) { p.x = WORLD.width - p.r; }
      if (p.y < p.r) { p.y = p.r; }
    }
    // Circles rest on sticks: push ball/wheel points out of beams — and
    // push the beam's joints the other way, weighted by inverse mass, so
    // a heavy ball shoves the structure instead of bouncing off it.
    for (const p of this.points) {
      if (p.pinned || p.dead || p.r <= 4) continue;
      for (const s of this.sticks) {
        if (s.broken) continue;
        const hit = pointSegDist(p, s.a, s.b);
        if (hit.d < p.r) {
          const nx = p.x - hit.x, ny = p.y - hit.y;
          const l = Math.hypot(nx, ny) || 0.0001;
          const ux = nx / l, uy = ny / l;
          // Cap the separation per iteration so a fast ball shoves the
          // beam instead of teleporting through it.
          const total = Math.min(p.r - hit.d, 6);
          const wP = p.invMass;
          const wA = s.a.invMass, wB = s.b.invMass;
          const sum = wP + wA + wB;
          if (sum === 0) continue;
          p.x += ux * total * (wP / sum);
          p.y += uy * total * (wP / sum);
          const stickShare = total * ((wA + wB) / sum);
          const abSum = wA + wB;
          if (abSum > 0) {
            s.a.x -= ux * stickShare * (wA / abSum);
            s.a.y -= uy * stickShare * (wA / abSum);
            s.b.x -= ux * stickShare * (wB / abSum);
            s.b.y -= uy * stickShare * (wB / abSum);
          }
        }
      }
    }
    // Points push each other apart: crates stack, balls shove joints.
    // Sticks hold connected joints at rest length, far beyond contact
    // distance, so this never fights a stick.
    const pts = this.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (a.pinned || a.dead) continue;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        if (b.pinned || b.dead) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        // Cap the correction per iteration: a deep overlap separates
        // gradually instead of ejecting the pair across the scene.
        const push = Math.min((min - d) / d, 2 / Math.max(d, 1));
        const wa = a.invMass, wb = b.invMass, sum = wa + wb;
        if (sum === 0) continue;
        a.x -= dx * push * (wa / sum);
        a.y -= dy * push * (wa / sum);
        b.x += dx * push * (wb / sum);
        b.y += dy * push * (wb / sum);
      }
    }
  }

  updateParticles() {
    for (const pt of this.particles) {
      pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.15; pt.life--;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  integrity() {
    if (this.builtCount === 0) return 1;
    return 1 - this.brokenCount / this.builtCount;
  }

  removePoint(p) {
    p.dead = true;
    for (const s of this.sticks) {
      if ((s.a === p || s.b === p) && !s.broken) {
        s.broken = true;
        this.brokenCount++;
      }
    }
  }
}

// Distance from point p to segment a-b; returns the distance and the
// closest point on the segment as .x/.y (used for circle-vs-beam push-out).
export function pointSegDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t, cy = a.y + dy * t;
  const d = Math.hypot(p.x - cx, p.y - cy);
  return { d, x: cx, y: cy };
}
