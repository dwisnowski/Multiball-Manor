import { loadCollection, loadMachine } from "./collection/loader";
import { PinballSim } from "./game/pinball-sim";
import { FeedbackBus } from "./io/feedback";
import { HidInput } from "./io/hid-input";

const feedback = new FeedbackBus();
const input = new HidInput();

let sim: PinballSim | null = null;

const views = {
  collection: document.getElementById("view-collection")!,
  play: document.getElementById("view-play")!,
};

const els = {
  machineGrid: document.getElementById("machine-grid")!,
  playTitle: document.getElementById("play-title")!,
  playTheme: document.getElementById("play-theme")!,
  playLayer: document.getElementById("play-layer")!,
  score: document.getElementById("score")!,
  balls: document.getElementById("balls")!,
  backglass: document.getElementById("backglass-img") as HTMLImageElement,
  cabinet: document.getElementById("cabinet")!,
  canvas: document.getElementById("playfield") as HTMLCanvasElement,
  btnBack: document.getElementById("btn-back")!,
  btnReset: document.getElementById("btn-reset")!,
};

function show(id: "collection" | "play") {
  views.collection.hidden = id !== "collection";
  views.play.hidden = id !== "play";
}

async function renderCollection() {
  const manifest = await loadCollection();
  els.machineGrid.innerHTML = "";
  for (const m of manifest.machines) {
    const card = document.createElement("article");
    card.className = "machine-card";
    card.innerHTML = `
      <div class="machine-thumb">${m.thumb ? `<img src="${m.thumb}" alt="" />` : '<div class="placeholder">Prototype</div>'}</div>
      <h2>${m.title}</h2>
      <p>${m.description}</p>
      <button type="button" class="primary">Play</button>
    `;
    card.querySelector("button")!.addEventListener("click", () => void openMachine(m.id));
    els.machineGrid.appendChild(card);
  }
}

async function openMachine(id: string) {
  if (location.hash !== `#play/${id}`) location.hash = `play/${id}`;
  sim?.destroy();
  const machine = await loadMachine(id);
  els.playTitle.textContent = machine.title;
  els.playTheme.textContent = machine.theme;
  if (machine.art?.backglass) {
    els.backglass.src = machine.art.backglass;
    els.backglass.hidden = false;
  } else {
    els.backglass.hidden = true;
  }
  sim = new PinballSim(
    els.canvas,
    machine,
    {
      onScore: (s) => {
        els.score.textContent = String(s);
      },
      onBalls: (b) => {
        els.balls.textContent = String(b);
      },
      onLayerChange: (layerId) => {
        els.playLayer.textContent = layerId;
      },
    },
    feedback,
  );
  await sim.loadArt();
  sim.mount();
  sim.resizeDisplay(els.cabinet);
  show("play");
}

function loop() {
  if (sim && !views.play.hidden) {
    const state = input.poll();
    sim.pollInput(state, state.flipperL, state.flipperR);
    sim.resizeDisplay(els.cabinet);
  }
  requestAnimationFrame(loop);
}

function route() {
  const hash = location.hash.replace("#", "");
  if (hash.startsWith("play/")) {
    void openMachine(hash.slice(5));
  } else {
    sim?.destroy();
    sim = null;
    show("collection");
    void renderCollection();
  }
}

els.btnBack.addEventListener("click", () => {
  location.hash = "";
});
els.btnReset.addEventListener("click", () => sim?.resetGame());
window.addEventListener("hashchange", route);
window.addEventListener("resize", () => sim?.resizeDisplay(els.cabinet));

void renderCollection();
requestAnimationFrame(loop);
if (location.hash) route();
else show("collection");