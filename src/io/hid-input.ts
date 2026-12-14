export type PinballAction = "flipperL" | "flipperR" | "launch" | "nudge";

export type ControlMap = Record<PinballAction, string[]>;

const STORAGE_KEY = "pinball-hid-map-v1";

export const DEFAULT_MAP: ControlMap = {
  flipperL: ["KeyA", "ArrowLeft", "Gamepad:0"],
  flipperR: ["KeyD", "ArrowRight", "Gamepad:1"],
  launch: ["Space", "Gamepad:2"],
  nudge: ["ShiftLeft", "ShiftRight", "Gamepad:3"],
};

export function loadControlMap(): ControlMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MAP };
    return { ...DEFAULT_MAP, ...(JSON.parse(raw) as ControlMap) };
  } catch {
    return { ...DEFAULT_MAP };
  }
}

export function saveControlMap(map: ControlMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

export type InputState = {
  flipperL: boolean;
  flipperR: boolean;
  launch: boolean;
  launchHeld: boolean;
  nudge: boolean;
};

export class HidInput {
  private map: ControlMap;
  private keys = new Set<string>();
  private prevLaunch = false;

  constructor(map = loadControlMap()) {
    this.map = map;
    window.addEventListener("keydown", (e) => {
      if (!e.repeat) this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
  }

  setMap(map: ControlMap) {
    this.map = map;
    saveControlMap(map);
  }

  poll(): InputState & { launchPressed: boolean; launchReleased: boolean } {
    const pads = navigator.getGamepads?.() ?? [];
    const gp = pads.find((p) => p?.connected) ?? null;

    const match = (action: PinballAction) => {
      for (const binding of this.map[action]) {
        if (binding.startsWith("Gamepad:")) {
          const btn = Number(binding.split(":")[1]);
          if (gp?.buttons[btn]?.pressed) return true;
        } else if (this.keys.has(binding)) return true;
      }
      return false;
    };

    const launch = match("launch");
    const launchPressed = launch && !this.prevLaunch;
    const launchReleased = !launch && this.prevLaunch;
    this.prevLaunch = launch;

    return {
      flipperL: match("flipperL"),
      flipperR: match("flipperR"),
      launch,
      launchHeld: launch,
      nudge: match("nudge"),
      launchPressed,
      launchReleased,
    };
  }
}