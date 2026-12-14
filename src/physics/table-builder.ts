import {
  Bodies,
  Body,
  Composite,
  Constraint,
  type Body as MatterBody,
  type Engine,
} from "matter-js";
import type { MachineDef, MachineElement, PlayfieldLayer } from "../types/machine";
import { createFlipper, type FlipperRuntime } from "./flippers";

export const BALL_CATEGORY = 0x1000;

export type LayerRuntime = {
  id: string;
  z: number;
  mask: number;
  composite: ReturnType<typeof Composite.create>;
  flippers: FlipperRuntime[];
  sensors: Map<string, MatterBody>;
  bumpers: Map<string, MatterBody>;
  metadata: Map<string, { score?: number; kind: string }>;
};

export type BuiltTable = {
  layers: Map<string, LayerRuntime>;
  transfers: MachineDef["transfers"];
  logicalW: number;
  logicalH: number;
};

function n2w(nx: number, ny: number, w: number, h: number) {
  return { x: nx * w, y: ny * h };
}

function wallFromPolyline(points: [number, number][], w: number, h: number, mask: number) {
  const parts: MatterBody[] = [];
  for (let i = 0; i < points.length; i++) {
    const a = n2w(points[i][0], points[i][1], w, h);
    const b = n2w(points[(i + 1) % points.length][0], points[(i + 1) % points.length][1], w, h);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    parts.push(
      Bodies.rectangle(mx, my, len + 2, 14, {
        isStatic: true,
        angle,
        render: { visible: false },
        collisionFilter: { category: mask, mask: mask | BALL_CATEGORY },
      }),
    );
  }
  return parts;
}

function addElement(
  el: MachineElement,
  layer: LayerRuntime,
  w: number,
  h: number,
) {
  const mask = layer.mask;
  const meta = layer.metadata;
  const staticFilter = { category: mask, mask: mask | BALL_CATEGORY };

  switch (el.type) {
    case "wall":
      Composite.add(layer.composite, wallFromPolyline(el.polyline, w, h, mask));
      break;
    case "bumper": {
      const p = n2w(el.pos[0], el.pos[1], w, h);
      const body = Bodies.circle(p.x, p.y, el.radius * w, {
        isStatic: true,
        restitution: 1.4,
        label: `bumper:${el.id}`,
        collisionFilter: staticFilter,
        render: { fillStyle: "#9b1c31", strokeStyle: "#ffd700", lineWidth: 2 },
      });
      layer.bumpers.set(el.id, body);
      meta.set(el.id, { score: el.score, kind: "bumper" });
      Composite.add(layer.composite, body);
      break;
    }
    case "slingshot": {
      const p = n2w(el.pos[0], el.pos[1], w, h);
      const body = Bodies.rectangle(p.x, p.y, el.size[0] * w, el.size[1] * h, {
        isStatic: true,
        angle: el.angle,
        restitution: 1.2,
        label: `slingshot:${el.id}`,
        collisionFilter: staticFilter,
        render: { fillStyle: "#2e6b3a", strokeStyle: "#fff", lineWidth: 1 },
      });
      meta.set(el.id, { score: el.score, kind: "slingshot" });
      Composite.add(layer.composite, body);
      break;
    }
    case "ramp": {
      const a = n2w(el.from[0], el.from[1], w, h);
      const b = n2w(el.to[0], el.to[1], w, h);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const ramp = Bodies.rectangle(mx, my, len, el.width * w, {
        isStatic: true,
        angle,
        friction: 0.01,
        restitution: 0.1,
        label: `ramp:${el.id}`,
        collisionFilter: staticFilter,
        render: { fillStyle: "rgba(200,220,255,0.35)", strokeStyle: "#8cf", lineWidth: 2 },
      });
      meta.set(el.id, { score: el.score, kind: "ramp" });
      Composite.add(layer.composite, ramp);
      const endSensor = Bodies.circle(b.x, b.y, el.width * w * 0.5, {
        isStatic: true,
        isSensor: true,
        label: `ramp-end:${el.id}`,
        collisionFilter: { category: mask, mask: BALL_CATEGORY },
      });
      layer.sensors.set(el.id, endSensor);
      Composite.add(layer.composite, endSensor);
      break;
    }
    case "wireform": {
      const bodies: MatterBody[] = [];
      for (const pt of el.points) {
        const p = n2w(pt[0], pt[1], w, h);
        bodies.push(
          Bodies.circle(p.x, p.y, el.radius * w, {
            isStatic: true,
            friction: 0.002,
            restitution: 0.4,
            collisionFilter: staticFilter,
            render: { fillStyle: "#aaa", strokeStyle: "#fff", lineWidth: 1 },
          }),
        );
      }
      Composite.add(layer.composite, bodies);
      break;
    }
    case "rollover": {
      const [p1, p2] = el.segment;
      const a = n2w(p1[0], p1[1], w, h);
      const b = n2w(p2[0], p2[1], w, h);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const sensor = Bodies.rectangle(mx, my, len, 10, {
        isStatic: true,
        isSensor: true,
        angle,
        label: `rollover:${el.id}`,
        collisionFilter: { category: mask, mask: BALL_CATEGORY },
      });
      meta.set(el.id, { score: el.score, kind: "rollover" });
      layer.sensors.set(el.id, sensor);
      Composite.add(layer.composite, sensor);
      break;
    }
    case "spinner": {
      const p = n2w(el.pos[0], el.pos[1], w, h);
      const spinner = Bodies.rectangle(p.x, p.y, el.length * w, 8, {
        friction: 0.001,
        frictionAir: 0.02,
        restitution: 0.2,
        label: `spinner:${el.id}`,
        collisionFilter: { category: mask, mask: mask | BALL_CATEGORY },
        render: { fillStyle: "#dde", strokeStyle: "#fff", lineWidth: 1 },
      });
      const anchor = Bodies.circle(p.x, p.y, 4, {
        isStatic: true,
        collisionFilter: staticFilter,
        render: { visible: false },
      });
      const pin = Constraint.create({
        bodyA: anchor,
        bodyB: spinner,
        length: 0,
        stiffness: 1,
        render: { visible: false },
      });
      meta.set(el.id, { score: el.scorePerSpin ?? 50, kind: "spinner" });
      Composite.add(layer.composite, [anchor, spinner, pin]);
      break;
    }
    case "kicker": {
      const p = n2w(el.pos[0], el.pos[1], w, h);
      const sensor = Bodies.circle(p.x, p.y, 18, {
        isStatic: true,
        isSensor: true,
        label: `kicker:${el.id}:${el.impulse}`,
        collisionFilter: { category: mask, mask: BALL_CATEGORY },
      });
      layer.sensors.set(el.id, sensor);
      Composite.add(layer.composite, sensor);
      break;
    }
    case "orbit": {
      const c = n2w(el.center[0], el.center[1], w, h);
      const segs = 12;
      const bodies: MatterBody[] = [];
      for (let i = 0; i < segs; i++) {
        const t1 = el.startAngle + ((el.endAngle - el.startAngle) * i) / segs;
        const t2 = el.startAngle + ((el.endAngle - el.startAngle) * (i + 1)) / segs;
        const x1 = c.x + Math.cos(t1) * el.radius * w;
        const y1 = c.y + Math.sin(t1) * el.radius * w;
        const x2 = c.x + Math.cos(t2) * el.radius * w;
        const y2 = c.y + Math.sin(t2) * el.radius * w;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const len = Math.hypot(x2 - x1, y2 - y1);
        const angle = Math.atan2(y2 - y1, x2 - x1);
        bodies.push(
          Bodies.rectangle(mx, my, len + 1, 10, {
            isStatic: true,
            angle,
            collisionFilter: staticFilter,
            render: { visible: false },
          }),
        );
      }
      meta.set(el.id, { score: el.score, kind: "orbit" });
      Composite.add(layer.composite, bodies);
      break;
    }
    case "magnet": {
      const p = n2w(el.pos[0], el.pos[1], w, h);
      const sensor = Bodies.circle(p.x, p.y, el.radius * w, {
        isStatic: true,
        isSensor: true,
        label: `magnet:${el.id}:${el.holdMs}`,
        collisionFilter: { category: mask, mask: BALL_CATEGORY },
      });
      layer.sensors.set(el.id, sensor);
      Composite.add(layer.composite, sensor);
      break;
    }
  }
}

export function buildTable(engine: Engine, machine: MachineDef, logicalW: number): BuiltTable {
  const logicalH = logicalW / machine.layout.aspect;
  const layers = new Map<string, LayerRuntime>();

  machine.layers.forEach((layerDef, idx) => {
    const mask = 1 << idx;
    const composite = Composite.create();
    const runtime: LayerRuntime = {
      id: layerDef.id,
      z: layerDef.z,
      mask,
      composite,
      flippers: [],
      sensors: new Map(),
      bumpers: new Map(),
      metadata: new Map(),
    };
    for (const el of layerDef.elements) addElement(el, runtime, logicalW, logicalH);
    for (const f of layerDef.flippers) {
      const p = n2w(f.pivot[0], f.pivot[1], logicalW, logicalH);
      runtime.flippers.push(
        createFlipper(
          composite,
          p.x,
          p.y,
          f.length * logicalW,
          f.side,
          f.angleRest,
          mask,
        ),
      );
    }
    layers.set(layerDef.id, runtime);
    Composite.add(engine.world, composite);
  });

  return { layers, transfers: machine.transfers, logicalW, logicalH };
}

export function setBallLayer(ball: MatterBody, layer: LayerRuntime) {
  ball.collisionFilter = { category: BALL_CATEGORY, mask: layer.mask };
  (ball as MatterBody & { layerId?: string }).layerId = layer.id;
}