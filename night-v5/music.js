'use strict';

class WinterMusic {
  constructor() {
    this.ctx = null;
    this.speaker = null;
    this.on = false;
    this.timer = 0;
    this.index = 0;
  }
  async context() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw Error('audio-unavailable');
    this.ctx ??= new Audio();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }
  note(bus, key, when, duration, level = 0.12, bell = false) {
    const c = this.ctx,
      hz = 440 * 2 ** ((key - 69) / 12);
    const partials = bell
      ? [
          [1, 1],
          [2.01, 0.21],
          [3.94, 0.095],
        ]
      : [
          [1, 1],
          [2, 0.24],
          [3, 0.1],
        ];
    for (const [ratio, amp] of partials) {
      const osc = c.createOscillator(),
        env = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz * ratio;
      const length = duration / (ratio === 1 ? 1 : 1.42);
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.001, level * amp), when + (bell ? 0.008 : 0.026));
      env.gain.exponentialRampToValueAtTime(0.0001, when + length);
      osc.connect(env);
      env.connect(bus);
      osc.start(when);
      osc.stop(when + length + 0.03);
      osc.onended = () => {
        osc.disconnect();
        env.disconnect();
      };
    }
  }
  beat(bus, index, when) {
    const basses = [50, 47, 43, 45],
      melody = [74, null, 69, 73, 71, null, 66, 69, 67, 71, null, 74, 73, null, 69, null];
    const note = melody[index % 16];
    if (index % 4 === 0) {
      const b = basses[Math.floor(index / 4) % 4];
      this.note(bus, b, when, 2.7, 0.073);
      this.note(bus, b + 7, when + 0.065, 2.35, 0.045);
    }
    if (note) this.note(bus, note, when + 0.06, 1.65, 0.077);
    if (index % 8 === 6) this.note(bus, 81, when + 0.32, 2, 0.022, true);
  }
  async enable(on) {
    if (!on) {
      this.on = false;
      clearInterval(this.timer);
      if (this.speaker) {
        const bus = this.speaker;
        bus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.075);
        setTimeout(() => bus.disconnect(), 450);
        this.speaker = null;
      }
      return;
    }
    const c = await this.context();
    if (this.on) return;
    this.on = true;
    this.speaker = c.createGain();
    this.speaker.gain.value = 0.5;
    this.speaker.connect(c.destination);
    this.index = 0;
    this.next = c.currentTime + 0.05;
    const schedule = () => {
      if (!this.on) return;
      if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.025;
      while (this.next < c.currentTime + 0.6) {
        this.beat(this.speaker, this.index++, this.next);
        this.next += 0.77;
      }
    };
    schedule();
    this.timer = setInterval(schedule, 210);
  }
  chime(type, step = 0) {
    if (!this.on || !this.speaker) return;
    if (type === 'crown') {
      const start = this.ctx.currentTime;
      for (const [midi, delay, gain] of [
        [62, 0, 0.048],
        [69, 0.32, 0.05],
        [74, 0.79, 0.052],
        [78, 2.0, 0.046],
        [81, 3.35, 0.048],
        [86, 4.58, 0.041],
        [81, 5.22, 0.032],
        [86, 5.54, 0.035],
        [90, 5.81, 0.042],
        [62, 6.07, 0.058],
        [74, 6.09, 0.043],
        [81, 6.12, 0.040],
        [86, 6.18, 0.044],
        [90, 6.25, 0.036],
        [93, 6.34, 0.026],
        [86, 7.20, 0.024],
        [81, 7.86, 0.021],
      ])
        this.note(this.speaker, midi, start + delay, 2.0, gain, true);
      return;
    }
    const notes = type === 'fire' ? [78, 86] : [[74], [78], [81], [83]][step % 4];
    notes.forEach((n, i) =>
      this.note(this.speaker, n, this.ctx.currentTime + i * 0.16 + 0.01, 1.4, 0.072, true)
    );
  }
  async filmAudio() {
    const c = await this.context(),
      dest = c.createMediaStreamDestination(),
      bus = c.createGain();
    bus.gain.value = 0.58;
    bus.connect(dest);
    return {
      stream: dest.stream,
      start: () => {
        const now = c.currentTime;
        for (let i = 0; i < 13; i++) this.beat(bus, i, now + 0.05 + i * 0.77);
        [74, 78, 81].forEach((n, i) => this.note(bus, n, now + 4.25 + i * 0.18, 2.1, 0.056, true));
        bus.gain.setValueAtTime(0.58, now + 8.8);
        bus.gain.exponentialRampToValueAtTime(0.0001, now + 10.1);
      },
      close: () => {
        bus.disconnect();
        dest.stream.getTracks().forEach((t) => t.stop());
      },
    };
  }
}
