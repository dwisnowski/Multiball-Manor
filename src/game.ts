import {
  Engine,
  Render,
  Runner,
  Bodies,
  Body,
  Composite,
  Constraint,
  Events,
  Vector,
  type Body as MatterBody,
  type Render as MatterRender,
  type Runner as MatterRunner,
} from "matter-js";
import type { GameEvent } from "./serial";

export const TABLE_W = 480;
export const TABLE_H = 720;

export type GameCallbacks = {
  onScore: (score: number) => void;
  onBalls: (balls: number) => void;
  onEvent: (ev: GameEvent) => void;
};

type BumperDef = { id: string; x: number; y: number; r: number; points: number };

const BUMPERS: BumperDef[] = [
  { id: "b1", x: TABLE_W * 0.5, y: TABLE_H * 0.28, r: 26, points: 100 },
  { id: "b2", x: TABLE_W * 0.32, y: TABLE_H * 0.38, r: 22, points: 50 },
  { id: "b3", x: TABLE_W * 0.68, y: TABLE_H * 0.38, r: 22, points: 50 },
  { id: "b4", x: TABLE_W * 0.5, y: TABLE_H * 0.48, r: 20, points: 30 },
];

export class PinballGame {
  private engine = Engine.create({ gravity: { x: 0, y: 1.05 } });
  private render: MatterRender;
  private runner: MatterRunner;
  private ball: MatterBody | null = null;
  private flippers: { left: MatterBody; right: MatterBody } | null = null;
  private bumperBodies = new Map<string, MatterBody>();
  private score = 0;
  private ballsLeft = 3;
  private launchPower = 0;
  private launching = false;
  private flipperDown = { L: false, R: false };
  private playfieldImg: HTMLImageElement | null = null;
  private bumperImg: HTMLImageElement | null = null;
  private callbacks: GameCallbacks;
  private lastBumperHit = new Map<string, number>();

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks) {
    this.callbacks = callbacks;
    this.render = Render.create({
      canvas,
      engine: this.engine,
      options: {
        width: TABLE_W,
        height: TABLE_H,
        wireframes: false,
        background: "#1a2030",
        pixelRatio: Math.min(window.devicePixelRatio, 2),
      },
    });
    this.runner = Runner.create();
  }

  async loadAssets() {
    const load = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Failed to load ${src}`));
        img.src = src;
      });
    const [playfield, bumpers] = await Promise.all([
      load("/assets/playfield-lower.png"),
      load("/assets/sprites-bumpers.png"),
    ]);
    this.playfieldImg = playfield;
    this.bumperImg = bumpers;
  }

  buildTable() {
    const world = this.engine.world;
    Composite.clear(world, false);
    this.bumperBodies.clear();

    const wallOpts = { isStatic: true, render: { visible: false } };
    const t = 28;
    const laneW = 52;
    const playW = TABLE_W - laneW;

    Composite.add(world, [
      Bodies.rectangle(TABLE_W / 2, -t, TABLE_W + 60, t * 2, wallOpts),
      Bodies.rectangle(-t, TABLE_H / 2, t * 2, TABLE_H, wallOpts),
      Bodies.rectangle(playW + laneW / 2, TABLE_H / 2, laneW, TABLE_H, wallOpts),
      Bodies.rectangle(playW / 2, TABLE_H + t, playW + 40, t * 2, wallOpts),
    ]);

    // angled outlanes
    const drainY = TABLE_H - 18;
    Composite.add(world, [
      Bodies.rectangle(playW * 0.22, drainY, 120, 14, {
        ...wallOpts,
        angle: 0.35,
      }),
      Bodies.rectangle(playW * 0.78, drainY, 120, 14, {
        ...wallOpts,
        angle: -0.35,
      }),
    ]);

    for (const b of BUMPERS) {
      const body = Bodies.circle(b.x, b.y, b.r, {
        isStatic: true,
        restitution: 1.35,
        label: `bumper:${b.id}`,
        render: {
          fillStyle: "#8b1a2b",
          strokeStyle: "#ffd700",
          lineWidth: 2,
        },
      });
      this.bumperBodies.set(b.id, body);
      Composite.add(world, body);
    }

    this.flippers = {
      left: this.makeFlipper("L", TABLE_W * 0.36, TABLE_H - 72, -0.52),
      right: this.makeFlipper("R", TABLE_W * 0.64, TABLE_H - 72, 0.52),
    };

    Events.on(this.engine, "collisionStart", (ev: { pairs: { bodyA: MatterBody; bodyB: MatterBody }[] }) => {
      for (const pair of ev.pairs) {
        this.handleCollision(pair.bodyA, pair.bodyB);
      }
    });

    Events.on(this.engine, "beforeUpdate", () => {
      this.updateFlippers();
      this.updateLaunch();
      if (this.ball) {
        if (this.ball.position.y > TABLE_H + 50) this.onBallDrained();
        if (this.ball.position.x < -40 || this.ball.position.x > TABLE_W + 40) this.onBallDrained();
      }
    });
  }

  start() {
    Render.run(this.render);
    Runner.run(this.runner, this.engine);
    this.drawPlayfieldBg();
  }

  private drawPlayfieldBg() {
    const ctx = this.render.context;
    Events.on(this.render, "afterRender", () => {
      if (!this.playfieldImg) return;
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(this.playfieldImg, 0, 0, TABLE_W, TABLE_H);
      ctx.restore();
      if (this.bumperImg) {
        for (const b of BUMPERS) {
          const slice = 120;
          ctx.save();
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(
            this.bumperImg,
            (BUMPERS.indexOf(b) % 2) * slice,
            0,
            slice,
            slice,
            b.x - b.r,
            b.y - b.r,
            b.r * 2,
            b.r * 2,
          );
          ctx.restore();
        }
      }
    });
  }

  private makeFlipper(side: "L" | "R", pivotX: number, pivotY: number, restAngle: number) {
    const len = 74;
    const thick = 16;
    const offset = side === "L" ? len * 0.45 : -len * 0.45;
    const flipper = Bodies.rectangle(pivotX + offset, pivotY, len, thick, {
      chamfer: { radius: 6 },
      density: 0.002,
      friction: 0.02,
      restitution: 0.2,
      label: `flipper:${side}`,
      render: {
        fillStyle: side === "L" ? "#c41e3a" : "#146b3a",
        strokeStyle: "#f5f5f5",
        lineWidth: 2,
      },
    });
    Body.setAngle(flipper, restAngle);
    const pivot = { x: pivotX, y: pivotY };
    const c = Constraint.create({
      bodyA: flipper,
      pointB: pivot,
      stiffness: 1,
      length: 0,
      render: { visible: false },
    });
    (flipper as MatterBody & { restAngle: number; activeAngle: number }).restAngle = restAngle;
    (flipper as MatterBody & { restAngle: number; activeAngle: number }).activeAngle =
      side === "L" ? -0.08 : 0.08;

    Composite.add(this.engine.world, [flipper, c]);
    return flipper;
  }

  setFlipper(side: "L" | "R", down: boolean) {
    const was = this.flipperDown[side];
    this.flipperDown[side] = down;
    if (down && !was) {
      void this.callbacks.onEvent({ t: "ev", e: "flipper", side });
    }
  }

  private updateFlippers() {
    if (!this.flippers) return;
    const apply = (body: MatterBody, side: "L" | "R") => {
      const meta = body as MatterBody & { restAngle: number; activeAngle: number };
      const target = this.flipperDown[side] ? meta.activeAngle : meta.restAngle;
      Body.setAngle(body, target);
      Body.setAngularVelocity(body, 0);
      Body.setVelocity(body, { x: 0, y: 0 });
    };
    apply(this.flippers.left, "L");
    apply(this.flippers.right, "R");
  }

  chargeLaunch() {
    this.launching = true;
    this.launchPower = Math.min(100, this.launchPower + 2.2);
  }

  releaseLaunch() {
    if (!this.launching) return;
    this.launching = false;
    if (!this.ball) this.spawnBall(this.launchPower);
    else {
      Body.applyForce(this.ball, this.ball.position, { x: 0, y: -0.018 * this.launchPower });
    }
    void this.callbacks.onEvent({ t: "ev", e: "ball_launch", p: Math.round(this.launchPower) });
    void this.callbacks.onEvent({
      t: "ev",
      e: "solenoid",
      ch: 2,
      ms: 30 + Math.round(this.launchPower * 0.4),
      i: 220,
    });
    this.launchPower = 0;
  }

  private updateLaunch() {
    if (this.launching) this.launchPower = Math.min(100, this.launchPower + 1.5);
  }

  spawnBall(power = 55) {
    if (this.ballsLeft <= 0) return;
    const laneX = TABLE_W - 28;
    if (this.ball) Composite.remove(this.engine.world, this.ball);
    this.ball = Bodies.circle(laneX, TABLE_H - 120, 9, {
      restitution: 0.45,
      friction: 0.01,
      frictionAir: 0.001,
      density: 0.004,
      label: "ball",
      render: { fillStyle: "#e8e8ff", strokeStyle: "#aab", lineWidth: 1 },
    });
    Composite.add(this.engine.world, this.ball);
    Body.setVelocity(this.ball, { x: 0, y: -0.5 - power * 0.025 });
  }

  newBallManual() {
    if (this.ballsLeft > 0) this.spawnBall(40);
  }

  private handleCollision(a: MatterBody, b: MatterBody) {
    const ball = a.label === "ball" ? a : b.label === "ball" ? b : null;
    const other = ball === a ? b : a;
    if (!ball || !other.label.startsWith("bumper:")) return;
    const id = other.label.split(":")[1]!;
    const now = performance.now();
    if (now - (this.lastBumperHit.get(id) ?? 0) < 120) return;
    this.lastBumperHit.set(id, now);
    const def = BUMPERS.find((x) => x.id === id);
    const pts = def?.points ?? 25;
    this.score += pts;
    this.callbacks.onScore(this.score);
    const speed = Vector.magnitude(ball.velocity);
    void this.callbacks.onEvent({ t: "ev", e: "bumper", id, s: Math.round(speed * 100) });
    void this.callbacks.onEvent({ t: "ev", e: "solenoid", ch: 0, ms: 35, i: 200 });
    void this.callbacks.onEvent({ t: "ev", e: "vibrate", ms: 45, i: Math.min(255, Math.round(speed * 40)) });
  }

  private onBallDrained() {
    if (!this.ball) return;
    Composite.remove(this.engine.world, this.ball);
    this.ball = null;
    this.ballsLeft -= 1;
    this.callbacks.onBalls(this.ballsLeft);
    void this.callbacks.onEvent({ t: "ev", e: "drain" });
    void this.callbacks.onEvent({ t: "ev", e: "vibrate", ms: 120, i: 180 });
    if (this.ballsLeft <= 0) {
      void this.callbacks.onEvent({ t: "ev", e: "game_over" });
    } else {
      setTimeout(() => this.spawnBall(35), 800);
    }
  }

  resetGame() {
    this.score = 0;
    this.ballsLeft = 3;
    this.callbacks.onScore(0);
    this.callbacks.onBalls(3);
    if (this.ball) Composite.remove(this.engine.world, this.ball);
    this.ball = null;
    this.spawnBall(40);
  }
}