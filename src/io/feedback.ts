export type FeedbackKind =
  | "bumper"
  | "slingshot"
  | "launch"
  | "drain"
  | "rollover"
  | "spinner"
  | "transfer"
  | "lock";

export type FeedbackEvent = {
  kind: FeedbackKind;
  intensity?: number;
  durationMs?: number;
};

/** Routes game events to HID rumble (and later WebHID vendor reports). */
export class FeedbackBus {
  private gamepadIndex: number | null = null;

  setGamepadIndex(index: number | null) {
    this.gamepadIndex = index;
  }

  pulse(ev: FeedbackEvent) {
    const pads = navigator.getGamepads?.() ?? [];
    const idx = this.gamepadIndex;
    const gp = idx !== null ? pads[idx] : pads.find((p) => p?.connected) ?? null;
    const actuator = gp?.vibrationActuator;
    if (!actuator?.playEffect) return;

    const i = ev.intensity ?? 0.6;
    const d = ev.durationMs ?? 60;
    const preset =
      ev.kind === "launch"
        ? { duration: d, strongMagnitude: Math.min(1, i), weakMagnitude: 0.2 }
        : ev.kind === "drain"
          ? { duration: d, strongMagnitude: 0.3, weakMagnitude: Math.min(1, i) }
          : { duration: d, strongMagnitude: Math.min(1, i * 0.7), weakMagnitude: Math.min(1, i) };

    void actuator.playEffect("dual-rumble", preset).catch(() => undefined);
  }
}