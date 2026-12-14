import {
  Engine,
  Render,
  Runner,
  Bodies,
  Body,
  Composite,
  Events,
  Vector,
  type Body as MatterBody,
} from "matter-js";
import type { MachineDef } from "../types/machine";
import {
  buildTable,
  setBallLayer,
  BALL_CATEGORY,
  type BuiltTable,
  type LayerRuntime,
} from "../physics/table-builder";
import { driveFlipper } from "../physics/flippers";
import type { FeedbackBus } from "../io/feedback";
import type { InputState } from "../io/hid-input";

export type SimCallbacks = {
  onScore: (score: number) => void;
  onBalls: (balls: number) => void;
  onLayerChange: (layerId: string) => void;
};

export const LOGICAL_W = 600;

export class PinballSim {
  private engine = Engine.create({ gravity: { x: 0, y: 1.12 } });
  private render: Matter.Render;
  private runner: Matter.Runner;
  private machine: MachineDef;
  private table: BuiltTable | null = null;
  private ball: MatterBody | null = null;
  private currentLayer: LayerRuntime | null = null;
  private score = 0;
  private ballsLeft = 3;
  private launchPower = 0;
  private launching = false;
  private images = new Map<string, HTMLImageElement>();
  private callbacks: SimCallbacks;
  private feedback: FeedbackBus;
  private lastBumper = new Map<string, number>();
  private magnetHoldUntil = 0;
  private rolloverHit = new Set<string>();

  constructor(
    canvas: HTMLCanvasElement,
    machine: MachineDef,
    callbacks: SimCallbacks,
    feedback: FeedbackBus,
  ) {
    this.machine = machine;
    this.callbacks = callbacks;
    this.feedback = feedback;
    const h = LOGICAL_W / machine.layout.aspect;
    this.render = Render.create({
      canvas,
      engine: this.engine,
      options: {
        width: LOGICAL_W,
        height: h,
        wireframes: false,
        background: "#121820",
        pixelRatio: Math.min(window.devicePixelRatio, 2),
      },
    });
    this.runner = Runner.create();
  }

  async loadArt() {
    const art = this.machine.art;
    if (!art) return;
    const load = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(src));
        img.src = src;
      });
    if (art.backglass) this.images.set("backglass", await load(art.backglass));
    if (art.layers) {
      for (const [id, src] of Object.entries(art.layers)) {
        this.images.set(`layer:${id}`, await load(src));
      }
    }
  }

  mount() {
    Composite.clear(this.engine.world, false);
    this.table = buildTable(this.engine, this.machine, LOGICAL_W);
    const main = this.table.layers.get("main") ?? [...this.table.layers.values()][0];
    this.currentLayer = main;
    this.setupRenderBackground();
    this.setupCollisions();
    Render.run(this.render);
    Runner.run(this.runner, this.engine);
    this.resetGame();
  }

  private setupRenderBackground() {
    Events.on(this.render, "afterRender", () => {
      if (!this.table || !this.currentLayer) return;
      const ctx = this.render.context;
      const key = `layer:${this.currentLayer.id}`;
      const img = this.images.get(key);
      if (img) {
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.drawImage(img, 0, 0, this.table.logicalW, this.table.logicalH);
        ctx.restore();
      }
    });
  }

  private setupCollisions() {
    Events.on(this.engine, "collisionStart", (ev: { pairs: { bodyA: MatterBody; bodyB: MatterBody }[] }) => {
      for (const pair of ev.pairs) {
        this.onPair(pair.bodyA, pair.bodyB);
      }
    });
    Events.on(this.engine, "beforeUpdate", () => {
      if (!this.table) return;
      for (const layer of this.table.layers.values()) {
        for (const f of layer.flippers) {
          /* driven from pollInput */
        }
      }
      if (this.launching) this.launchPower = Math.min(100, this.launchPower + 1.4);
      if (this.ball && this.magnetHoldUntil > performance.now()) {
        Body.setVelocity(this.ball, { x: 0, y: 0 });
      }
      if (this.ball) {
        const h = this.table.logicalH;
        if (this.ball.position.y > h + 40) this.drain();
      }
    });
  }

  pollInput(
    input: InputState & { launchReleased?: boolean },
    flipperL: boolean,
    flipperR: boolean,
  ) {
    if (!this.table || !this.currentLayer) return;
    for (const layer of this.table.layers.values()) {
      for (const f of layer.flippers) {
        const active =
          f.side === "left" ? flipperL && layer.id === this.currentLayer.id : flipperR && layer.id === this.currentLayer.id;
        driveFlipper(f, active);
      }
    }
    if (input.launchHeld) this.launching = true;
    if (input.launchReleased) this.releaseLaunch();
    if (input.nudge && this.ball) {
      Body.applyForce(this.ball, this.ball.position, {
        x: (Math.random() - 0.5) * 0.002,
        y: 0,
      });
    }
  }

  private releaseLaunch() {
    if (!this.launching) return;
    this.launching = false;
    const p = this.launchPower;
    this.launchPower = 0;
    if (!this.ball) this.spawnBall(p);
    else Body.applyForce(this.ball, this.ball.position, { x: 0, y: -0.02 * p });
    this.feedback.pulse({ kind: "launch", intensity: p / 100, durationMs: 80 });
  }

  spawnBall(power = 50) {
    if (!this.table || !this.currentLayer || this.ballsLeft <= 0) return;
    const laneX = this.table.logicalW * 0.92;
    if (this.ball) Composite.remove(this.engine.world, this.ball);
    this.ball = Bodies.circle(laneX, this.table.logicalH * 0.82, 11, {
      restitution: 0.42,
      friction: 0.01,
      frictionAir: 0.0015,
      density: 0.004,
      label: "ball",
      render: { fillStyle: "#eef", strokeStyle: "#99a", lineWidth: 1 },
    });
    setBallLayer(this.ball, this.currentLayer);
    Composite.add(this.engine.world, this.ball);
    Body.setVelocity(this.ball, { x: 0, y: -0.4 - power * 0.028 });
  }

  resetGame() {
    this.score = 0;
    this.ballsLeft = 3;
    this.callbacks.onScore(0);
    this.callbacks.onBalls(3);
    if (this.ball) Composite.remove(this.engine.world, this.ball);
    this.ball = null;
    if (this.table) {
      this.currentLayer = this.table.layers.get("main") ?? this.currentLayer;
      this.spawnBall(45);
    }
  }

  private addScore(n: number) {
    this.score += n;
    this.callbacks.onScore(this.score);
  }

  private drain() {
    if (!this.ball) return;
    Composite.remove(this.engine.world, this.ball);
    this.ball = null;
    this.ballsLeft -= 1;
    this.callbacks.onBalls(this.ballsLeft);
    this.feedback.pulse({ kind: "drain", intensity: 0.7, durationMs: 180 });
    if (this.ballsLeft > 0) setTimeout(() => this.spawnBall(40), 900);
  }

  private onPair(a: MatterBody, b: MatterBody) {
    const ball = a.label === "ball" ? a : b.label === "ball" ? b : null;
    const other = ball === a ? b : a;
    if (!ball || !other) return;

    if (other.label.startsWith("bumper:")) {
      const id = other.label.split(":")[1]!;
      const now = performance.now();
      if (now - (this.lastBumper.get(id) ?? 0) < 100) return;
      this.lastBumper.set(id, now);
      const score = this.table?.layers.get(this.currentLayer!.id)?.metadata.get(id)?.score ?? 25;
      this.addScore(score);
      this.feedback.pulse({ kind: "bumper", intensity: 0.8, durationMs: 45 });
    }
    if (other.label.startsWith("slingshot:")) {
      const id = other.label.split(":")[1]!;
      const score = this.table?.layers.get(this.currentLayer!.id)?.metadata.get(id)?.score ?? 10;
      this.addScore(score);
      this.feedback.pulse({ kind: "slingshot", intensity: 0.65, durationMs: 40 });
    }
    if (other.label.startsWith("ramp-end:")) {
      const rampId = other.label.split(":")[1]!;
      this.tryTransfer(rampId);
    }
    if (other.label.startsWith("rollover:")) {
      const id = other.label.split(":")[1]!;
      if (this.rolloverHit.has(id)) return;
      this.rolloverHit.add(id);
      setTimeout(() => this.rolloverHit.delete(id), 400);
      const score = this.table?.layers.get(this.currentLayer!.id)?.metadata.get(id)?.score ?? 100;
      this.addScore(score);
      this.feedback.pulse({ kind: "rollover", intensity: 0.5, durationMs: 35 });
    }
    if (other.label.startsWith("kicker:")) {
      const impulse = Number(other.label.split(":")[2] ?? 0.03);
      Body.applyForce(ball, ball.position, { x: 0, y: -impulse });
      this.feedback.pulse({ kind: "bumper", intensity: 0.9, durationMs: 50 });
    }
    if (other.label.startsWith("magnet:")) {
      const holdMs = Number(other.label.split(":")[2] ?? 800);
      this.magnetHoldUntil = performance.now() + holdMs;
      this.feedback.pulse({ kind: "lock", intensity: 0.55, durationMs: holdMs });
    }
    if (other.label.startsWith("spinner:")) {
      const id = other.label.split(":")[1]!;
      if (Math.abs(other.angularVelocity) > 0.2) {
        const score = this.table?.layers.get(this.currentLayer!.id)?.metadata.get(id)?.score ?? 50;
        this.addScore(score);
        this.feedback.pulse({ kind: "spinner", intensity: 0.4, durationMs: 30 });
      }
    }
  }

  private tryTransfer(rampElementId: string) {
    if (!this.table || !this.ball || !this.currentLayer) return;
    const t = this.table.transfers.find(
      (x) =>
        x.trigger.elementId === rampElementId && x.fromLayer === this.currentLayer!.id,
    );
    if (!t) return;
    const dest = this.table.layers.get(t.toLayer);
    if (!dest) return;
    this.currentLayer = dest;
    setBallLayer(this.ball, dest);
    const sp = {
      x: t.spawn[0] * this.table.logicalW,
      y: t.spawn[1] * this.table.logicalH,
    };
    Body.setPosition(this.ball, sp);
    Body.setVelocity(this.ball, { x: 0, y: -2 });
    this.callbacks.onLayerChange(dest.id);
    this.feedback.pulse({ kind: "transfer", intensity: 0.7, durationMs: 60 });
  }

  resizeDisplay(container: HTMLElement) {
    const canvas = this.render.canvas;
    const aspect = this.machine.layout.aspect;
    const maxW = container.clientWidth;
    const maxH = container.clientHeight;
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }

  destroy() {
    Render.stop(this.render);
    Runner.stop(this.runner);
  }
}