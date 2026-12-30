// Runs on the audio thread. Each firing impulse excites a short exhaust pipe
// and two damped metal resonances. No engine recordings are required.
class Motor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.phase = this.rotor = this.gearPhase = 0;
    this.rpm = 1050;
    this.speed =
      this.load =
      this.throttle =
      this.model =
      this.rain =
      this.road =
      this.air =
        0;
    this.gear = 0;
    this.drop = 0;
    this.power = 1;
    this.seed = 77;
    this.timer = 0;
    this.pipe = new Float32Array(Math.round(sampleRate * 0.0071));
    this.idx = 0;
    this.lo = 0;
    this.a = this.b = this.c = this.d = 0;
    this.port.onmessage = ({ data }) => {
      this.speed = data.speed;
      this.throttle = data.throttle;
      this.model = data.model;
      this.rain = data.rain;
    };
  }
  process(_, outputs) {
    const out = outputs[0][0],
      tau = Math.PI * 2,
      dt = 1 / sampleRate;
    const k = this.speed * 3.6,
      ev = this.model === 2,
      cng = this.model === 1;
    const r1 = Math.exp(-dt * 78),
      r2 = Math.exp(-dt * 149);
    const f1 = 2 * r1 * Math.cos(tau * (cng ? 93 : 128) * dt),
      f2 = 2 * r2 * Math.cos(tau * (cng ? 315 : 464) * dt);
    const up = [13, 25, 40, 200],
      down = [0, 10, 20, 34];
    if (k > up[this.gear]) {
      this.gear++;
      this.drop = 0.17;
    }
    if (k < down[this.gear]) {
      this.gear--;
      this.drop = 0.08;
    }
    for (let j = 0; j < out.length; j++) {
      this.timer += dt;
      this.drop = Math.max(0, this.drop - dt);
      const demand = this.drop > 0 ? 0.04 : this.throttle;
      this.load += (demand - this.load) * dt * 14;
      const noise =
        (this.seed = (this.seed * 16807) % 2147483647) / 1073741824 - 1;
      const target = ev
        ? k * 125
        : Math.min(
            6500,
            Math.max(
              1010 + this.load * 980,
              k * [365, 210, 138, 98][this.gear],
            ) +
              Math.sin(this.timer * 16) * 26 +
              Math.sin(this.timer * 39) * 14,
          );
      this.rpm += (target - this.rpm) * dt * (this.drop ? 19 : 9);
      const hz = this.rpm / 60;
      this.phase += hz * dt * (cng ? 0.5 : 1);
      if (this.phase >= 1) {
        this.phase -= 1;
        this.power = 1 + noise * (0.17 - 0.09 * this.load);
      }
      this.rotor = (this.rotor + hz * dt) % 1;
      this.gearPhase = (this.gearPhase + dt * (ev ? hz * 7 : hz * 8.7)) % 1;
      const pulse =
        Math.exp(-this.phase * (cng ? 22 : 16)) *
        (1 - this.phase * (cng ? 22 : 16)) *
        this.power;
      const impulse = pulse * (0.34 + this.load * 0.66) * (1 + noise * 0.23);
      const reflected = this.pipe[this.idx];
      this.pipe[this.idx] = impulse + 0.55 * reflected;
      this.idx = (this.idx + 1) % this.pipe.length;
      const a = impulse + reflected * 0.5 + f1 * this.a - r1 * r1 * this.b;
      this.b = this.a;
      this.a = a;
      const c = impulse + f2 * this.c - r2 * r2 * this.d;
      this.d = this.c;
      this.c = c;
      this.road += 0.046 * (noise - this.road);
      this.air += 0.32 * (noise - this.air);
      const whine = Math.sin(tau * this.gearPhase);
      const motor = ev
        ? (whine * 0.052 + Math.sin(this.rotor * tau * 3) * 0.041) *
          Math.min(1, k * 0.14)
        : Math.tanh(
            0.00077 * a +
              0.003 * c +
              impulse * 0.68 +
              0.26 * reflected +
              Math.sin(this.rotor * tau * 2) * 0.09 +
              whine * 0.022 +
              this.air * 0.055 * this.load,
          );
      this.lo += 0.19 * (motor - this.lo);
      out[j] =
        this.lo *
          (ev ? 0.68 : (cng ? 0.136 : 0.165) * (0.7 + 0.55 * this.load)) +
        this.road * (0.018 + 0.0015 * k) +
        this.air * this.rain * 0.027;
    }
    return true;
  }
}
registerProcessor("rickshaw-engine", Motor);
