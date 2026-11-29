// ToppleLab — toolbar, HUD and messages.
// One clear job: the DOM around the canvas (tools, budget, goals).
import { TOOLS } from "./config.js";

export function buildToolbar(root, onTool) {
  const bar = document.createElement("div");
  bar.id = "toolbar";
  for (const t of TOOLS) {
    const b = document.createElement("button");
    b.textContent = `${t.label} (${t.key})`;
    b.dataset.tool = t.id;
    b.title = t.hint;
    b.addEventListener("click", () => onTool(t.id));
    bar.appendChild(b);
  }
  root.appendChild(bar);
  return bar;
}

export function markTool(bar, toolId) {
  for (const b of bar.querySelectorAll("button")) {
    b.classList.toggle("active", b.dataset.tool === toolId);
  }
}

export function buildHud(root) {
  const hud = document.createElement("div");
  hud.id = "hud";
  hud.innerHTML = `
    <div id="level-name"></div>
    <div id="goal"></div>
    <div id="stats">
      <span id="budget"></span>
      <span id="integrity"></span>
      <span id="timer"></span>
    </div>
    <div id="controls">
      <button id="btn-play">Pause</button>
      <button id="btn-quake">Quake</button>
      <button id="btn-wind">Wind</button>
      <button id="btn-reset">Reset</button>
    </div>
    <div id="toast"></div>`;
  root.appendChild(hud);
  return hud;
}

export function setHud(hud, { name, goal, budget, integrity, timer, toast }) {
  if (name !== undefined) hud.querySelector("#level-name").textContent = name;
  if (goal !== undefined) hud.querySelector("#goal").textContent = goal;
  if (budget !== undefined) hud.querySelector("#budget").textContent = `Budget: $${budget}`;
  if (integrity !== undefined) {
    hud.querySelector("#integrity").textContent =
      `Integrity: ${Math.round(integrity * 100)}%`;
  }
  if (timer !== undefined) hud.querySelector("#timer").textContent = timer;
  if (toast !== undefined) {
    const el = hud.querySelector("#toast");
    el.textContent = toast;
    el.classList.toggle("show", !!toast);
  }
}
