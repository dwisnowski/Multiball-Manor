import {
  Bodies,
  Body,
  Composite,
  Constraint,
  type Body as MatterBody,
  type Constraint as MatterConstraint,
} from "matter-js";

export type FlipperRuntime = {
  body: MatterBody;
  side: "left" | "right";
  restAngle: number;
  joint: MatterConstraint;
};

export function createFlipper(
  world: Matter.Composite,
  pivotX: number,
  pivotY: number,
  length: number,
  side: "left" | "right",
  restAngle: number,
  layerMask: number,
): FlipperRuntime {
  const sign = side === "left" ? 1 : -1;
  const offset = sign * length * 0.45;
  const body = Bodies.rectangle(pivotX + offset, pivotY, length, length * 0.2, {
    chamfer: { radius: 4 },
    density: 0.004,
    friction: 0.01,
    restitution: 0.05,
    label: `flipper:${side}`,
    collisionFilter: { category: layerMask, mask: layerMask | 0x1000 },
    render: {
      fillStyle: side === "left" ? "#c41e3a" : "#146b3a",
      strokeStyle: "#fff",
      lineWidth: 2,
    },
  });
  Body.setAngle(body, restAngle);
  const joint = Constraint.create({
    pointA: { x: pivotX, y: pivotY },
    bodyB: body,
    pointB: { x: -offset, y: 0 },
    stiffness: 1,
    length: 0,
    render: { visible: false },
  });
  Composite.add(world, [body, joint]);
  return { body, side, restAngle, joint };
}

export function driveFlipper(f: FlipperRuntime, active: boolean) {
  const targetSpeed = f.side === "left" ? -0.55 : 0.55;
  if (active) {
    Body.setAngularVelocity(f.body, targetSpeed);
  } else {
    const delta = f.body.angle - f.restAngle;
    Body.setAngularVelocity(f.body, -delta * 0.35 - f.body.angularVelocity * 0.1);
  }
}