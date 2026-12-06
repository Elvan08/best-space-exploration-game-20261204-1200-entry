// Sound, synthesised live with WebAudio — no audio files, no network. A soft
// engine hum while thrusting, a rising ping while scanning, a chime when a
// discovery lands, a low warning pulse inside a hazard's reach — and the
// Lastlight Flare's own voices: a two-tone klaxon that sounds for the whole
// warning while Emberlast screams, and a hard sting when the front lands.
export function createAudio() {
  const api = {
    context: null,
    master: null,
    hum: null,
    humGain: null,
    enabled: true,
    /** Create the context on the first user gesture (browsers require it). */
    ensure() {
      if (this.context) {
        if (this.context.state === 'suspended') void this.context.resume();
        return;
      }
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        if (!Ctor) return;
        this.context = new Ctor();
        this.master = this.context.createGain();
        this.master.gain.value = 0.22;
        this.master.connect(this.context.destination);
      } catch {
        this.context = null;
      }
    },
    /** A short tone: frequency, seconds, shape, volume, optional slide to. */
    tone(freq, seconds, type = 'sine', volume = 0.3, slideTo = null) {
      if (!this.context || !this.master) return;
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + seconds + 0.05);
    },
    playScanTick(progress) {
      this.tone(520 + progress * 620, 0.12, 'sine', 0.12);
    },
    playDiscovery() {
      this.tone(523, 0.5, 'sine', 0.25);
      setTimeout(() => this.tone(659, 0.5, 'sine', 0.25), 90);
      setTimeout(() => this.tone(784, 0.7, 'sine', 0.28), 180);
      setTimeout(() => this.tone(1047, 0.9, 'sine', 0.2), 280);
    },
    playHazard() {
      this.tone(110, 0.3, 'square', 0.12, 82);
    },
    /**
     * The flare warning's own voice: a two-tone klaxon for the whole 3.5 s
     * the star screams — six square pulses alternating high/low, each sagging
     * slightly as it ends, so the warning is heard as an alarm, not a blip.
     * Nothing else in the game sounds like it; when it starts, run for a lee.
     */
    playFlareWarning() {
      const HIGH = 622;
      const LOW = 466;
      for (let i = 0; i < 6; i += 1) {
        const freq = i % 2 === 0 ? HIGH : LOW;
        // The last pulse breaks pattern and climbs — the star letting go,
        // a half-second before the front itself lands.
        const slide = i === 5 ? freq * 1.6 : freq * 0.94;
        setTimeout(() => this.tone(freq, 0.34, 'square', 0.14, slide), i * 550);
      }
    },
    /**
     * The strike sting: the front arrives as one hard blow — a sawtooth slam
     * dropping through the floor, with a square sub-thump under it. Distinct
     * from the hazard pulse: this is the sound of 8 fuel leaving the hull.
     */
    playFlareStrike() {
      this.tone(300, 0.55, 'sawtooth', 0.3, 64);
      setTimeout(() => this.tone(118, 0.4, 'square', 0.2, 47), 40);
      // A short crackle as the hull cools: two falling ticks after the blow.
      setTimeout(() => this.tone(190, 0.16, 'square', 0.1, 120), 190);
      setTimeout(() => this.tone(150, 0.2, 'square', 0.08, 90), 330);
    },
    playWin() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => this.tone(freq, 0.8, 'triangle', 0.22), i * 140);
      });
    },
    playLose() {
      this.tone(220, 1.2, 'sine', 0.2, 110);
    },
    playClick() {
      this.tone(880, 0.06, 'sine', 0.12);
    },
    /** Hold a low filtered hum while the engines burn; silence when they stop. */
    setThrust(on) {
      if (!this.context || !this.master) return;
      if (on && !this.hum) {
        const osc = this.context.createOscillator();
        const filter = this.context.createBiquadFilter();
        const gain = this.context.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        gain.gain.value = 0.05;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        osc.start();
        this.hum = osc;
        this.humGain = gain;
      } else if (!on && this.hum) {
        try { this.hum.stop(); } catch { /* already stopped */ }
        this.hum = null;
        this.humGain = null;
      }
    },
  };
  return api;
}
