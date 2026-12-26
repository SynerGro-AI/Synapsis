// Sound effects made on the spot with the browser's own synthesizer.
import type { SoundName } from "./stage";

export class Sounds {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private hum: OscillatorNode[] = [];
  private on = true;

  /** Browsers only allow sound after a click or tap, so call this from one. */
  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    try {
      const context = new AudioContext();
      const master = context.createGain();
      master.gain.value = this.on ? 0.32 : 0;
      master.connect(context.destination);
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      [this.context, this.master, this.noise] = [context, master, noise];
      // The quiet engine note under everything
      const soft = context.createBiquadFilter();
      soft.type = "lowpass";
      soft.frequency.value = 150;
      const level = context.createGain();
      level.gain.value = 0.13;
      soft.connect(level).connect(master);
      for (const pitch of [41, 41.6, 82.5]) {
        const tone = context.createOscillator();
        tone.type = "sawtooth";
        tone.frequency.value = pitch;
        tone.connect(soft);
        tone.start();
        this.hum.push(tone);
      }
    } catch {
      this.context = null; // No sound on this device; the game plays on without it.
    }
  }

  set enabled(on: boolean) {
    this.on = on;
    if (this.context && this.master) this.master.gain.setTargetAtTime(on ? 0.32 : 0, this.context.currentTime, 0.05);
  }

  private tone(type: OscillatorType, from: number, to: number, long: number, loud: number, wait = 0) {
    const { context, master } = this;
    if (!context || !master) return;
    const at = context.currentTime + wait;
    const [tone, level] = [context.createOscillator(), context.createGain()];
    tone.type = type;
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(loud, at + 0.015);
    level.gain.exponentialRampToValueAtTime(0.0001, at + long);
    tone.connect(level).connect(master);
    tone.start(at);
    tone.stop(at + long + 0.05);
  }

  private rush(from: number, to: number, long: number, loud: number, rise = 0.02) {
    const { context, master, noise } = this;
    if (!context || !master || !noise) return;
    const at = context.currentTime;
    const [source, filter, level] = [context.createBufferSource(), context.createBiquadFilter(), context.createGain()];
    source.buffer = noise;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + long);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(loud, at + rise);
    level.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(filter).connect(level).connect(master);
    source.start(at);
    source.stop(at + long + 0.05);
  }

  play(name: SoundName): void {
    switch (name) {
      case "fire":
        this.tone("sawtooth", 1500, 170, 0.5, 0.3);
        this.tone("sine", 700, 60, 0.6, 0.5);
        break;
      case "boom":
        this.rush(2600, 60, 2, 1.3);
        this.tone("sine", 110, 26, 1.4, 1.2);
        break;
      case "miss":
        this.rush(900, 120, 0.7, 0.4);
        this.tone("triangle", 300, 130, 0.5, 0.25);
        break;
      case "jump":
        this.rush(180, 5200, 1.9, 0.65, 1.3);
        this.tone("sawtooth", 55, 620, 1.7, 0.2);
        break;
      case "arrive":
        this.rush(4200, 90, 1.5, 0.7);
        for (const [i, pitch] of [392, 494, 587].entries()) this.tone("sine", pitch, pitch, 1.3, 0.2, 0.35 + i * 0.12);
        break;
      case "shield":
        this.tone("sine", 180, 720, 0.9, 0.35);
        this.tone("triangle", 90, 360, 0.9, 0.3);
        break;
      case "crackle":
        this.rush(5200, 700, 0.55, 0.55);
        break;
      case "dock":
        for (let i = 0; i < 5; i++) this.tone("sine", 520 + i * 60, 520 + i * 60, 0.22, 0.18, 0.5 + i * 0.26);
        break;
      case "alarm":
        this.tone("square", 620, 480, 0.24, 0.12);
        this.tone("square", 620, 480, 0.24, 0.12, 0.3);
        break;
    }
  }

  close(): void {
    for (const tone of this.hum) tone.stop();
    this.hum = [];
    void this.context?.close();
    this.context = null;
  }
}
