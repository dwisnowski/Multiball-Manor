export type Vec2 = [number, number];

export type FlipperDef = {
  id: string;
  side: "left" | "right";
  pivot: Vec2;
  length: number;
  angleRest: number;
};

export type MachineElement =
  | { type: "wall"; id: string; polyline: Vec2[] }
  | { type: "bumper"; id: string; pos: Vec2; radius: number; score: number }
  | { type: "slingshot"; id: string; pos: Vec2; angle: number; size: Vec2; score: number }
  | { type: "ramp"; id: string; from: Vec2; to: Vec2; width: number; score?: number }
  | { type: "wireform"; id: string; points: Vec2[]; radius: number }
  | { type: "rollover"; id: string; segment: [Vec2, Vec2]; score: number }
  | { type: "spinner"; id: string; pos: Vec2; length: number; scorePerSpin?: number }
  | { type: "kicker"; id: string; pos: Vec2; impulse: number }
  | { type: "orbit"; id: string; center: Vec2; radius: number; startAngle: number; endAngle: number; score: number }
  | { type: "magnet"; id: string; pos: Vec2; radius: number; holdMs: number };

export type PlayfieldLayer = {
  id: string;
  z: number;
  flippers: FlipperDef[];
  elements: MachineElement[];
};

export type LayerTransfer = {
  fromLayer: string;
  toLayer: string;
  trigger: { type: "rampEnd"; elementId: string };
  spawn: Vec2;
};

export type MachineDef = {
  id: string;
  title: string;
  theme: string;
  version: number;
  layout: { aspect: number };
  art?: {
    backglass?: string;
    layers?: Record<string, string>;
    sprites?: Record<string, string>;
  } | null;
  magnific?: string;
  layers: PlayfieldLayer[];
  transfers: LayerTransfer[];
};

export type CollectionManifest = {
  machines: { id: string; title: string; description: string; thumb: string | null }[];
};