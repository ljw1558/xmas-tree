'use strict';

// The author and the recipient share the same local coordinates, trail and
// hold gesture. The renderer receives only the live gesture, never gift data.
class GalaxyExperience {
  constructor(stage) {
    this.stage = stage;
    this.motes = [];
    const random = Night.random(121060);
    this.cometDust = Array.from({ length: 76 }, (_, i) => ({
      lag: i / 76 + random() * 0.012,
      drift: random() - 0.5,
      light: random(),
      size: 1.1 + random() ** 3 * 4.8,
    }));
    this.tide = { x: 0, y: 0, held: false, active: false };
    this.reset();
  }

  reset() {
    this.cancelWait();
    this.tide.active = this.tide.held = false;
    this.lastInput = -Infinity;
    this.source = null;
    this.motes.length = 0;
    this.lastPoint = null;
  }

  cancelWait() {
    clearTimeout(this.wait);
    this.wait = null;
  }

  // A moving finger turns the sky immediately. Rest it first to draw in
  // stardust. Lock that choice until release so the two gestures cannot mix.
  press(x, y) {
    this.cancelWait();
    this.point(x, y);
    this.wait = setTimeout(() => this.grab(this.tide.x, this.tide.y, 'pointer'), 220);
  }

  grab(x, y, source) {
    if (this.tide.held) return false;
    this.cancelWait();
    this.source = source;
    this.point(x, y);
    this.tide.held = true;
    return true;
  }

  release(source) {
    if (source === 'pointer') this.cancelWait();
    if (source !== this.source) return false;
    this.source = null;
    this.tide.held = false;
    this.lastInput = performance.now();
    return true;
  }

  point(x, y) {
    if (!Number.isFinite(x + y)) return;
    this.tide.x = Night.clamp(x, 0, this.stage.clientWidth);
    this.tide.y = Night.clamp(y, 0, this.stage.clientHeight);
    this.tide.active = true;
    this.lastInput = performance.now();
    const now = performance.now() / 1000;
    const prev = this.lastPoint;
    if (prev && now - prev.t < 0.018) return;
    this.lastPoint = { x, y, t: now };
    if (!prev || now - prev.t > 0.3) return;
    const dx = x - prev.x,
      dy = y - prev.y,
      distance = Math.hypot(dx, dy);
    if (distance < 2 || distance > Math.min(this.stage.clientWidth * 0.45, 400)) return;
    const count = Math.min(22, Math.ceil(distance / 3.5));
    for (let i = 0; i < count; i++) {
      const u = (i + Math.random()) / count,
        k = Math.random();
      const drift = (Math.random() - 0.5) * (4 + 10 * k);
      this.motes.push({
        x: prev.x + dx * u - (dy / distance) * drift,
        y: prev.y + dy * u + (dx / distance) * drift,
        vx: (dx / distance) * (5 + 16 * k) + drift,
        vy: (dy / distance) * (4 + 11 * k),
        t: now,
        life: 0.55 + Math.random() * 1.05,
        size: 1.8 + Math.pow(k, 3) * 9,
        color: Math.random() < 0.27 ? Night.pearl : this.tint(Math.random()),
        glints: k > 0.96,
      });
    }
    if (this.motes.length > 360) this.motes.splice(0, this.motes.length - 360);
  }

  tint(fraction) {
    const drops = this.drops || [];
    if (!drops.length) return Night.gold;
    return (
      Night.palette[drops[Math.min(drops.length - 1, Math.floor(fraction * drops.length))].color]?.rgb ||
      Night.gold
    );
  }

  draw(scene, state) {
    if (!state.expanded) return;
    if (!this.tide.held && performance.now() - this.lastInput > 350) this.tide.active = false;
    this.drops = state.drops;
    const glow = Night.smooth(.47, .95, state.scatter);
    if (glow <= 0) return;
    scene.ctx.save();
    this.meteorTrail(scene.ctx, scene.box, state, glow);
    scene.ctx.restore();
  }

  meteorTrail(ctx, box, state, glow) {
    const now = performance.now() / 1000;
    this.motes = this.motes.filter((mote) => now - mote.t < mote.life);
    ctx.globalCompositeOperation = 'lighter';
    if (state.motion > 0.5) {
      // Small, occasional visitors in the far sky keep the foreground free for the hand.
      const tick = state.time / 3.7;
      const passage = Math.floor(tick);
      const phase = (tick - passage) * 2.9;
      if (phase <= 1.25) {
        const seed = Night.random(889 + passage * 317);
        const direction = seed() < 0.5 ? -1 : 1;
        const startX = box.w * (0.3 + seed() * 0.42);
        const startY = box.h * (0.17 + seed() * 0.17);
        const reach = Math.min(box.w, box.h) * (0.24 + seed() * 0.13);
        const rgb = this.tint(seed());
        for (const grain of this.cometDust) {
          const u = phase - grain.lag * 0.38;
          if (u <= 0 || u >= 1) continue;
          const shimmer = 0.68 + 0.32 * Math.sin(state.time * 6 + grain.light * 21);
          const alpha =
            glow * shimmer * (1 - grain.lag) * Night.smooth(0, 0.12, u) * (1 - Night.smooth(0.72, 1, u));
          const x = startX + direction * reach * u;
          const y = startY + reach * (0.24 * u + 0.13 * u * u) + grain.drift * grain.lag * 11;
          Night.mote(
            ctx,
            x,
            y,
            grain.size * (1 - 0.35 * grain.lag),
            grain.light > 0.48 ? rgb : Night.pearl,
            alpha
          );
        }
      }
    }
    for (const p of this.motes) {
      const age = now - p.t,
        u = age / p.life;
      const x = p.x + p.vx * age * state.motion,
        y = p.y + (p.vy * age + 15 * age * age) * state.motion;
      const opacity = (1 - u) * (1 - 0.25 * Math.sin(u * 11 + p.size)) * glow;
      Night.mote(ctx, x, y, p.size * (1 - 0.5 * u), p.color, opacity);
      if (p.glints) Night.glint(ctx, x, y, p.size * 0.7 * (1 - u), p.color, 0.55 * opacity);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  static async readPhoto(file) {
    if (!file || !file.size || file.size > 32 * 1024 * 1024) throw Error('请选择一张 32 MB 以内的照片。');
    const url = URL.createObjectURL(file);
    try {
      const photo = new Image();
      photo.src = url;
      try {
        await photo.decode();
      } catch {
        throw Error('浏览器无法读取这张照片，请选择 JPG、PNG 或 WebP 图片。');
      }
      let scale = Math.min(1, 960 / Math.max(photo.naturalWidth, photo.naturalHeight));
      const canvas = document.createElement('canvas');
      for (let pass = 0; pass < 4; pass++) {
        canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#eee9dc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
        const jpeg = canvas.toDataURL('image/jpeg', pass === 0 ? 0.83 : 0.76);
        if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= 320000) return jpeg;
        scale *= 0.77;
      }
      throw Error('这张照片太大，请选一张较小的照片。');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
window.GalaxyExperience = GalaxyExperience;
