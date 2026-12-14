/** Newline-delimited JSON between browser (Web Serial) and Pico. */

export type GameEvent =
  | { t: "ev"; e: "ready"; v: number }
  | { t: "ev"; e: "ball_launch"; p: number }
  | { t: "ev"; e: "bumper"; id: string; s: number }
  | { t: "ev"; e: "flipper"; side: "L" | "R" }
  | { t: "ev"; e: "drain" }
  | { t: "ev"; e: "game_over" }
  | { t: "ev"; e: "solenoid"; ch: number; ms: number; i?: number }
  | { t: "ev"; e: "vibrate"; ms: number; i?: number };

export type PicoInput =
  | { t: "in"; flipper: "L" | "R"; d: 0 | 1 }
  | { t: "in"; launch: 1; p?: number }
  | { t: "in"; ping: 1 };

export class SerialBridge {
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<string> | null = null;
  private writer: WritableStreamDefaultWriter<string> | null = null;
  private buffer = "";
  private onInput: ((msg: PicoInput) => void) | null = null;
  private onLog: ((line: string) => void) | null = null;

  setHandlers(handlers: {
    onInput?: (msg: PicoInput) => void;
    onLog?: (line: string) => void;
  }) {
    this.onInput = handlers.onInput ?? null;
    this.onLog = handlers.onLog ?? null;
  }

  get connected() {
    return this.port !== null;
  }

  async connect(baudRate = 115200) {
    if (!navigator.serial) {
      throw new Error("Web Serial is not available. Use Chrome or Edge over localhost.");
    }
    this.port = await navigator.serial.requestPort();
    await this.port.open({ baudRate });
    const decoder = new TextDecoderStream();
    const encoder = new TextEncoderStream();
    void this.port.readable!.pipeTo(decoder.writable as WritableStream<Uint8Array>);
    void encoder.readable.pipeTo(this.port.writable!);
    this.reader = decoder.readable.getReader();
    this.writer = encoder.writable.getWriter();
    void this.readLoop();
  }

  async disconnect() {
    try {
      await this.reader?.cancel();
    } catch {
      /* ignore */
    }
    try {
      await this.writer?.close();
    } catch {
      /* ignore */
    }
    await this.port?.close();
    this.reader = null;
    this.writer = null;
    this.port = null;
    this.buffer = "";
  }

  async send(event: GameEvent) {
    if (!this.writer) return;
    const line = JSON.stringify(event) + "\n";
    this.onLog?.(`→ ${line.trim()}`);
    await this.writer.write(line);
  }

  private async readLoop() {
    if (!this.reader) return;
    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (!value) continue;
        this.buffer += value;
        let idx: number;
        while ((idx = this.buffer.indexOf("\n")) >= 0) {
          const line = this.buffer.slice(0, idx).trim();
          this.buffer = this.buffer.slice(idx + 1);
          if (!line) continue;
          this.onLog?.(`← ${line}`);
          try {
            const msg = JSON.parse(line) as PicoInput;
            if (msg?.t === "in") this.onInput?.(msg);
          } catch {
            /* non-JSON noise */
          }
        }
      }
    } catch {
      /* port closed */
    }
  }
}