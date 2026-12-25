'use strict';

// Silver, ice and soft gold tie the drifting snow to the winter sky.
const skyStreams = [
  { id: 'silver', ink: [213, 228, 237] },
  { id: 'jade', ink: [126, 208, 171] },
  { id: 'apricot', ink: [236, 175, 145] },
  { id: 'lilac', ink: [208, 172, 211] },
  { id: 'blue', ink: [152, 199, 226] },
  { id: 'dragon', ink: [237, 70, 131] },
  { id: 'iris', ink: [164, 174, 227] },
  { id: 'rose', ink: [236, 164, 184] },
  { id: 'amber', ink: [239, 200, 145] },
];
const crownTones = [
  { id: 'gold', name: '香槟金', rgb: [255, 212, 132] },
  { id: 'silver', name: '月光银', rgb: [216, 236, 255] },
  { id: 'rose', name: '玫瑰粉', rgb: [255, 155, 189] },
  { id: 'aqua', name: '冰川青', rgb: [133, 236, 218] },
];
function flurryVisibility(m, box) {
  const height = Night.clamp((m.y - box.top) / box.tall);
  const edge = (0.018 + 0.335 * height) * box.tall;
  const clear = Night.smooth(edge, edge + m.width * 0.53, Math.abs(m.x - box.cx));
  const crown = Night.smooth(box.top - m.height * 0.4, box.top + m.height * 0.65, m.y);
  return (
    Night.mix(1, clear, crown) *
    Night.smooth(-m.height * 0.32, m.height * 0.26, m.y) *
    (1 - Night.smooth(0.78, 0.91, m.y / box.h))
  );
}
class MeteorField {
  constructor() {
    this.all = [];
    this.byId = new Map();
    this.active = [];
    this.phase = '';
    const make = (id, kind, group, spec, order, copy = 0) => {
      const entry = {
        id,
        kind,
        group,
        spec,
        order,
        copy,
        x: 0,
        y: 0,
        alpha: 1,
        depth: 1,
        visible: false,
        stream: Night.random(97371 + order * 7237 + copy * 3219),
        progress: 0,
        pace: 1,
        cycle: 0,
      };
      this.all.push(entry);
      this.byId.set(id, entry);
      return entry;
    };
    skyStreams.forEach((color, i) => {
      for (let copy = 0; copy < 2; copy++) {
        const id = copy ? color.id + '-' + (copy + 1) : color.id;
        const m = make(id, color.id, 'light', Night.byKind.get(color.id), i, copy);
        m.ink = color.ink;
        m.grainSeed = 1927 + i * 871 + copy * 9307;
        this.next(m);
        m.progress = 0.08 + 0.8 * ((m.stream() + copy * 0.345) % 1);
      }
    });
    this.star = make('crown', 'crown', 'star', Night.crown, 0);
    crownTones.forEach((tone, i) => make('tone-' + tone.id, 'tone-' + tone.id, 'tone', tone, i));
  }
  next(m) {
    m.cycle++;
    m.progress = 0;
    m.wind = m.stream() * 6.28;
    m.pace = 1;
    if (m.group === 'light') {
      const right = (m.copy + m.order + m.cycle) % 2 === 0;
      m.center = right ? 0.55 + 0.42 * m.stream() : 0.045 + 0.40 * m.stream();
      m.startY = -0.20 + 0.36 * m.stream();
      m.travel = (0.065 + m.stream() * 0.16) * (right ? -1 : 1) * (m.stream() < 0.24 ? -1 : 1);
      m.fall = 0.58 + 0.29 * m.stream();
      m.duration = 9 + 10 * m.stream();
      m.depth = 0.65 + 0.92 * m.stream();
      m.aspect = 0.46 + 0.26 * m.stream();
      return;
    }
  }
  setStage(phase) {
    if (phase === this.phase) return;
    this.phase = phase;
    for (const m of this.all) m.visible = false;
    this.active = this.all.filter(m =>
      m.group === 'tone' ? phase === 'crown' : phase === 'gather'
    );
  }
  update(box, dt, motion, lockId, heldId) {
    this.box = box;
    for (const m of this.active) {
      if (m.group === 'light') {
        const focused = m.id === lockId;
        m.focus = Night.mix(m.focus || 0, focused ? 1 : 0, 1 - Math.exp(-dt * (focused ? 10 : 5)));
        m.pace = Night.mix(m.pace, focused ? 0.12 : 1, 1 - Math.exp(-dt * (focused ? 18 : 4)));
        if (m.id !== heldId) m.progress += (dt * m.pace * (motion < 0.5 ? 0.32 : 1)) / m.duration;
        if (m.progress >= 1) this.next(m);
        const f = m.progress;
        m.width = Night.clamp(box.tall * 0.139, 60, 134) * m.depth;
        m.height = m.width * m.aspect;
        const driftX = (m.travel + 0.042 * Math.cos(f * 6 + m.wind)) * box.w;
        m.rotation = -Math.atan2(driftX, m.fall * box.h);
        m.x =
          box.w *
          (m.center +
            (f - 0.42) * m.travel +
            0.015 * Math.sin(f * 6 + m.wind) +
            0.004 * Math.sin(f * 13 + m.wind * 2));
        m.y = box.h * (m.startY + m.fall * f + 0.014 * Math.sin(f * 7.2 + m.wind));
        m.alpha = Night.smooth(0, 0.1, f) * (1 - Night.smooth(0.85, 1, f)) * flurryVisibility(m, box);
        m.visible = m.alpha > 0.105;
        continue;
      }
      if (m.group === 'star' || m.group === 'tone') {
        // The four lights themselves are the crowns. The centre is just a socket.
        const offset=m.group==='tone' ? [-1.85,-.85,.85,1.85][m.order] : 0;
        const gap=Math.min(box.tall*.168,box.w*.191);
        m.x=box.cx+offset*gap;
        m.y=box.top+(offset ? (Math.abs(offset)>1 ? .113 : .052)*box.tall : 0);
        m.visible = true;
        m.alpha = 1;
        continue;
      }
    }
  }
  nearest(x, y, radius, preferred) {
    const b = this.box;
    if (!b) return null;
    let best = null,
      bestScore = Infinity;
    for (const m of this.active) {
      if (!m.visible) continue;
      let score;
      if (m.group === 'light') {
        const dx = x - m.x,
          dy = y - m.y,
          co = Math.cos(m.rotation),
          si = Math.sin(m.rotation);
        const rx = m.width * 0.4 + radius * 0.55,
          ry = m.height * 0.41 + radius * 0.59;
        const dist = Math.hypot((dx * co + dy * si) / rx, (dy * co - dx * si) / ry);
        if (dist > 1 || m.alpha < 0.22) continue;
        score = dist + 0.12 * (1 - m.alpha) + 0.055;
      } else {
        const reach =
          m.group === 'star'
            ? Math.min(radius * 1.18, Math.min(b.w, b.h) * 0.112)
            : m.group === 'tone'
              ? Math.min(radius * 1.15, Math.max(36,b.tall * 0.142))
              : radius;
        const dist = Math.hypot(m.x - x, m.y - y);
        if (dist > reach) continue;
        score = dist / reach;
      }
      if (m.id === preferred) score *= 0.83;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }
}
