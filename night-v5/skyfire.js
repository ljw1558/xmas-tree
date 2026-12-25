'use strict';

// Every flower has one body colour and one answering colour. All sockets ignite in champagne.
const emberInks = [
  [251, 174, 103],
  [255, 219, 162],
  [255, 246, 221],
  [225, 133, 99],
  [246, 108, 145],
  [255, 178, 199],
  [255, 218, 227],
  [194, 124, 174],
  [109, 161, 229],
  [169, 216, 250],
  [226, 242, 255],
  [157, 166, 226],
  [139, 218, 198],
  [217, 181, 157],
  [249, 220, 145],
  [255, 127, 100],
];
const emberKind = { grain: 0, glint: 1, bokeh: 2, heart: 3, star: 4, haze: 5, head: 6, silk: 7 };
const fireStyles = [
  {
    shape: 'willow',
    body: [1, 1, 0],
    accent: 2,
    arms: 34,
    radius: 0.29,
    curl: 0.38,
    gravity: 0.103,
    burn: 2.14,
    life: 7.8,
    motif: 'star',
    count: 3,
  },
  {
    shape: 'blush',
    body: [5, 4, 5],
    accent: 1,
    arms: 37,
    radius: 0.248,
    curl: 0.23,
    gravity: 0.055,
    burn: 1.48,
    life: 6.9,
    motif: 'heart',
    count: 7,
  },
  {
    shape: 'sapphire',
    body: [9, 8, 9],
    accent: 10,
    arms: 32,
    radius: 0.286,
    curl: 0.31,
    gravity: 0.067,
    burn: 1.76,
    life: 7.1,
    motif: null,
    count: 0,
  },
  {
    shape: 'stardust',
    body: [1, 14, 1],
    accent: 12,
    arms: 30,
    radius: 0.258,
    curl: 0.42,
    gravity: 0.079,
    burn: 1.64,
    life: 7.2,
    motif: 'star',
    count: 8,
  },
  {
    shape: 'camellia',
    body: [3, 15, 3],
    accent: 2,
    arms: 36,
    radius: 0.274,
    curl: 0.32,
    gravity: 0.056,
    burn: 1.56,
    life: 6.7,
    motif: null,
    count: 0,
  },
];

function makeSkyFire(x, y, time, sequence, variation) {
  const style = sequence % fireStyles.length,
    recipe = fireStyles[style];
  const seed = (Math.floor(variation * 0xffffff) + sequence * 571) >>> 0;
  const depth = [0.98, 0.72, 0.88, 0.66, 0.92][style];
  const fire = {
    x,
    y,
    time,
    style,
    shape: recipe.shape,
    seed,
    depth,
    life: recipe.life,
    radius: recipe.radius * (0.91 + 0.16 * variation) * (0.86 + depth * 0.16),
  };
  if (sequence % 3 === 0 && (x < 0.37 || x > 0.63)) {
    const farStyle = style === 0 ? 2 : 0;
    fire.echo = {
      x: x < 0.5 ? 0.79 + 0.075 * variation : 0.21 - 0.075 * variation,
      y: Night.clamp(y - 0.11 + (variation - 0.5) * 0.17, 0.15, 0.59),
      time: time + 0.62 + 0.38 * variation,
      style: farStyle,
      shape: fireStyles[farStyle].shape,
      seed: seed ^ 0x67412,
      depth: 0.22,
      life: 4.8,
      radius: fire.radius * (0.38 + 0.1 * variation),
      distant: true,
    };
  }
  return fire;
}

const emberStride = 16;
// One closed-form trajectory drives the burning head, the orientation of its tip and each deposited grain.
function firePath(h, t) {
  const damp = Math.exp(-h.drag * t),
    f = (1 - damp) / h.drag;
  const bend = h.curl * f * f,
    turn = 2 * h.curl * f * damp;
  return {
    x: h.x + h.vx * f - h.vy * bend + h.wind * t * t,
    y: h.y + h.vy * f + h.vx * bend + h.gravity * t * t,
    vx: h.vx * damp - h.vy * turn + 2 * h.wind * t,
    vy: h.vy * damp + h.vx * turn + 2 * h.gravity * t,
  };
}

function emberCloud(fire) {
  if (fire.particles) return fire.particles;
  const r = Night.random(fire.seed + 4117),
    spec = fire.recipe || fireStyles[fire.style],
    data = [];
  const far = !!fire.distant,
    k = emberKind;
  const range = (lo, hi) => lo + (hi - lo) * r(),
    pick = (a) => a[Math.floor(r() * a.length)];
  const jitter = () => r() + r() - 1;
  const wind = range(-0.012, 0.012),
    twist = (r() < 0.5 ? -1 : 1) * spec.curl;
  const skew = range(-0.3, 0.3),
    tilt = range(-0.4, -0.18),
    rotation = r() * Night.tau;
  function emit(
    x,
    y,
    vx,
    vy,
    birth,
    life,
    drag,
    gravity,
    size,
    kind,
    ink,
    power,
    breeze = wind,
    wobble = 0.002,
    curl = 0
  ) {
    life = Math.min(life, fire.life - birth);
    if (life <= 0) return;
    data.push(x, y, vx, vy, birth, life, drag, gravity, size, kind, ink, r(), power, breeze, wobble, curl);
  }
  function spray(h) {
    const intensity = far ? 0.62 : 0.85 + 0.22 * h.fore;
    const headSize = (far ? 9 : 18) * (h.inner ? 0.76 : 1) * (0.84 + 0.28 * h.fore);
    emit(
      h.x,
      h.y,
      h.vx,
      h.vy,
      h.at,
      h.burn,
      h.drag,
      h.gravity,
      headSize,
      k.head,
      h.ink,
      1.35 * intensity,
      h.wind,
      0,
      h.curl
    );

    // The hot length at the front lasts a fraction of a second. A cooler, intermittent afterimage
    // lasts under the pearls on selected nearer arms; it breaks up completely as the flower ages.
    const steps = far ? 16 : Math.ceil(h.burn * (h.inner ? 18 : 26));
    const emberPhase = r() * Night.tau;
    for (let i = 0; i < steps; i++) {
      const t = (h.burn * (i + 0.5)) / steps,
        p = firePath(h, t);
      const pulse = 0.5 + 0.5 * Math.sin(i * 0.57 + emberPhase);
      if (pulse < (h.feather ? 0.1 : 0.31) && i % 5 !== 1) continue;
      const speed = Math.hypot(p.vx, p.vy);
      const thermal = far ? 0.3 : h.feather ? 0.46 : 0.27;
      const stroke = range(9, 14) * (1 + 0.27 * speed) * (h.inner ? 0.79 : 1);
      emit(
        p.x,
        p.y,
        p.vx * 0.028,
        p.vy * 0.028,
        h.at + t,
        thermal + range(0, 0.17),
        1.2,
        0.012,
        stroke,
        k.silk,
        h.ink,
        (0.3 + 0.49 * pulse) * intensity,
        0,
        0,
        Math.atan2(p.vy, p.vx)
      );
      if (!far && !h.inner && h.feather && i % 3 === 0) {
        emit(
          p.x,
          p.y,
          p.vx * 0.036,
          p.vy * 0.036,
          h.at + t,
          range(0.48, 0.9),
          1.2,
          0.014,
          stroke * 1.55,
          k.grain,
          h.ink,
          0.17 + 0.09 * pulse,
          0,
          0
        );
      }
    }

    // Fusing grains arrive in irregular packets separated by pockets of dark sky. Near the tip,
    // short hot deposits read as a moving flame; older deposits split apart and fall like ash.
    const knots = Math.floor(range(far ? 9 : 15, far ? 13 : 25)) * (h.inner ? 0.75 : 1);
    let phase = r();
    for (let j = 0; j < knots; j++) {
      const at = h.burn * Math.pow((j + 0.12 + r() * 0.67) / knots, 1.24);
      const bead = firePath(h, at);
      const speed = Math.hypot(bead.vx, bead.vy) || 1,
        nx = -bead.vy / speed,
        ny = bead.vx / speed;
      phase += range(0.9, 2.1);
      const fringe = (h.feather ? 0.02 : 0.007) * (0.4 + at) * Math.sin(phase);
      const spread = range(0.006, 0.018) * (1 + at);
      const count = h.feather && !far ? Math.floor(range(6, 12)) : Math.floor(range(2, 6));
      for (let j2 = 0; j2 < count; j2++) {
        const dt = j2 === 0 ? 0 : range(-0.058, 0.084),
          along = firePath(h, Math.max(0, at + dt));
        const lateral = (fringe + jitter() * spread) * (j2 === 0 ? 0.1 : 1);
        const hot = j2 === 0 && r() > 0.18,
          carry = range(0.015, 0.11);
        // As the trailing clusters cool they reveal the body colour behind a silvery rim.
        const color = hot && r() < 0.29 ? spec.accent :
          (fire.recipe && at > 0.68 * h.burn && j2 === 1 ? spec.rim : h.ink);
        const size = hot ? range(5, 8.8) : range(2.7, 6.8);
        emit(
          along.x + nx * lateral,
          along.y + ny * lateral,
          along.vx * carry + nx * jitter() * 0.023,
          along.vy * carry + ny * jitter() * 0.023,
          h.at + at + dt,
          hot ? range(0.8, 1.72) : range(1.15, 4.6),
          range(0.95, 1.8),
          range(0.013, 0.041),
          size,
          k.grain,
          color,
          range(0.88, 1.5) * intensity
        );
      }
      if (!far && (j === 2 || j % 7 === 4) && h.feather) {
        emit(
          bead.x,
          bead.y,
          bead.vx * 0.07,
          bead.vy * 0.07,
          h.at + at + 0.05,
          range(0.45, 1.2),
          1.35,
          0.018,
          range(8, 14),
          k.glint,
          spec.accent,
          0.94
        );
      }
    }
    // The slower front-facing stars linger individually after an arm dissolves.
    if (!far && !h.inner && h.fore > 0.5) {
      const at = h.burn * range(0.68, 0.97),
        bead = firePath(h, at);
      for (let j = 0; j < 6; j++) {
        const scatter = 0.008 + j * 0.003;
        emit(
          bead.x + jitter() * scatter,
          bead.y + jitter() * scatter,
          bead.vx * 0.16 + jitter() * 0.06,
          bead.vy * 0.13 + range(0.002, 0.038),
          h.at + at + range(0, 0.19),
          range(2.7, 4.9),
          1.3,
          range(0.015, 0.03),
          range(3.8, 7.3),
          j === 0 && r() < 0.4 ? k.bokeh : k.grain,
          h.ink,
          range(0.71, 1.07)
        );
      }
    }
  }

  emit(0, 0, 0, 0, 0, 0.42, 1, 0, far ? 26 : 57, k.grain, 2, 1.2, 0, 0);
  emit(0, 0, 0, 0, 0, far ? 0.65 : 0.78, 1, 0, far ? 72 : 119, k.haze, 1, far ? 0.26 : 0.5, 0, 0);
  emit(0, 0, 0, 0, 0.015, 0.5, 1, 0, far ? 24 : 46, k.glint, 2, 1.3, 0, 0);
  emit(
    0,
    0,
    0,
    -0.014,
    0.18,
    far ? 0.95 : 1.74,
    1,
    0.007,
    far ? 17 : 38,
    k.glint,
    1,
    far ? 0.68 : 1.25,
    0,
    0
  );
  if (!far) {
    emit(0, 0, 0, -0.014, 0.2, 1.86, 1, 0.007, 78, k.haze, 0, 0.7, 0, 0);
    for (let i = 0; i < 52; i++) {
      const a = r() * Night.tau,
        v = range(0.08, 0.46);
      emit(
        jitter() * 0.014,
        jitter() * 0.013,
        Math.cos(a) * v,
        (Math.sin(a) - 0.14) * v,
        range(0.16, 0.75),
        range(0.55, 1.8),
        1.9,
        0.022,
        range(3, 7.4),
        k.grain,
        i % 4 ? 1 : spec.accent,
        range(0.66, 1.18)
      );
    }
  }
  for (let i = 0; i < (far ? 2 : 6); i++) {
    const a = r() * Night.tau,
      v = range(0.06, 0.26);
    emit(
      Math.cos(a) * 0.018,
      Math.sin(a) * 0.018,
      Math.cos(a) * v,
      Math.sin(a) * v - 0.04,
      range(0.1, 0.4),
      range(1.3, 2.9),
      1.6,
      -0.003,
      range(42, 87),
      k.haze,
      pick(spec.body),
      range(0.055, 0.12)
    );
  }
  const outer = [];
  const arms = far ? 19 + Math.floor(r() * 4) : spec.arms;
  const waterfall = spec.shape === 'willow' && fire.recipe;
  const globe = spec.shape === 'sapphire' && fire.recipe;
  // The long outer branchlets form a tilted shell. Alternating orbital depths foreshorten
  // their projection and separate the rear silhouettes from the bright, nearer petals.
  for (let i = 0; i < arms; i++) {
    const a = rotation + (Night.tau * (i + range(-0.27, 0.27))) / arms;
    const z = globe && i % 3 ? range(-0.46, 0.46) : range(-0.86, 0.92),
      projection = Math.sqrt(1 - z * z);
    const speed = range(1.65, 2.07) * (far ? 0.94 : 1);
    const lateral = Math.cos(a) * projection,
      up = Math.sin(a) * projection;
    const dx = lateral * speed,
      dy = (up * Math.cos(tilt) + z * Math.sin(tilt) - 0.2) * speed;
    const fore = (z + 1) * 0.5;
    const ink = i % 7 === 2 ? spec.accent : pick(spec.body);
    const h = {
      x: 0,
      y: 0,
      vx: dx * Math.cos(skew) - dy * Math.sin(skew),
      vy: (dy * Math.cos(skew) + dx * Math.sin(skew)) * 0.9,
      at: range(0.045, 0.18),
      drag: range(1.34, 1.67),
      gravity: spec.gravity * range(0.75, 1.18),
      burn: spec.burn * range(0.77, 1.22) * (far ? 0.79 : 1),
      curl: twist * range(0.5, 1.35),
      wind,
      ink,
      fore,
      feather: !far && (i % 3 === 0 || i % 7 === 4),
    };
    outer.push(h);
    spray(h);
  }
  if (!far) {
    // A small number of near-facing arms unravel into fans of gold dust. Their diverging
    // strands inherit the head's velocity, then separate and drop at different rates.
    for (let i = 0; i < outer.length; i++) {
      const h = outer[i];
      if (!h.feather || i % 2) continue;
      const start = h.burn * range(0.25, 0.48),
        p = firePath(h, start);
      const dir = Math.atan2(p.vy, p.vx),
        speed = Math.hypot(p.vx, p.vy);
      for (let j = 0; j < 4; j++) {
        const a = dir + range(-0.36, 0.36),
          v = speed * range(0.65, 1.14);
        const strand = {
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          drag: range(0.95, 1.48),
          curl: h.curl * range(0.56, 1.28),
          wind,
          gravity: h.gravity * range(0.68, 1.12),
        };
        for (let g = 0; g < 23; g++) {
          const t = ((g + r()) / 23) * range(0.72, 1.15),
            dust = firePath(strand, t);
          const glimmer = g % 10 === 2;
          emit(
            dust.x + jitter() * 0.008,
            dust.y + jitter() * 0.006,
            dust.vx * 0.1 + jitter() * 0.027,
            dust.vy * 0.1,
            h.at + start + t,
            range(1, 3.6),
            1.2,
            0.031,
            glimmer ? range(8, 13) : range(2.5, 6),
            glimmer ? k.glint : k.grain,
            g % 6 === 0 ? spec.accent : h.ink,
            range(0.78, 1.42)
          );
        }
      }
    }
    // A second, much shorter set of branches lights inside the shell after the first opens.
    const count = spec.shape === 'sapphire' ? 16 : 13;
    for (let i = 0; i < count; i++) {
      const a = rotation + (Night.tau * (i + r() * 0.65)) / count,
        speed = range(0.64, 1.08);
      spray({
        x: 0,
        y: 0,
        vx: Math.cos(a) * speed,
        vy: (Math.sin(a) - 0.08) * speed * 0.88,
        at: range(0.31, 0.55),
        drag: 1.55,
        gravity: 0.044,
        burn: range(0.88, 1.44),
        wind,
        curl: -twist * range(0.8, 1.24),
        ink: i % 3 ? spec.accent : pick(spec.body),
        fore: 0.6,
        inner: true,
      });
    }
    // A few petals fork away from a dying tip, each in its own direction and at its own time.
    for (let i = 0; i < 3; i++) {
      const h = outer[Math.floor(((i + 0.15 + r() * 0.66) / 3) * arms)];
      const dt = h.burn * range(0.48, 0.78),
        p = firePath(h, dt),
        birth = h.at + dt;
      for (let j = 0; j < 7; j++) {
        const a = rotation + (Night.tau * (j + r() * 0.45)) / 7,
          v = range(0.17, 0.37);
        const child = {
          x: p.x,
          y: p.y,
          vx: p.vx * 0.14 + Math.cos(a) * v,
          vy: p.vy * 0.13 + Math.sin(a) * v,
          drag: 1.38,
          gravity: 0.039,
          burn: range(0.36, 0.63),
          at: birth + r() * 0.14,
          curl: twist * 0.7,
          wind,
          ink: j % 4 ? h.ink : spec.accent,
        };
        emit(
          child.x,
          child.y,
          child.vx,
          child.vy,
          child.at,
          child.burn,
          child.drag,
          child.gravity,
          7.2,
          k.head,
          child.ink,
          0.9,
          wind,
          0,
          child.curl
        );
        for (let g = 0; g < 9; g++) {
          const t = range(0.04, child.burn),
            q = firePath(child, t);
          emit(
            q.x + jitter() * 0.003,
            q.y + jitter() * 0.003,
            q.vx * 0.07,
            q.vy * 0.07,
            child.at + t,
            range(0.7, 2.2),
            1.15,
            0.022,
            range(2.1, 4.7),
            k.grain,
            child.ink,
            range(0.52, 0.95)
          );
        }
      }
    }
    for (let i = 0; i < spec.count; i++) {
      const h = outer[Math.floor(((i + 0.15 + 0.69 * r()) / spec.count) * arms)];
      const at = h.burn * range(0.58, 0.87),
        p = firePath(h, at);
      emit(
        p.x,
        p.y,
        p.vx * 0.35,
        p.vy * 0.23,
        h.at + at,
        range(2.7, 4.2),
        1.25,
        range(0.011, 0.025),
        range(12, 19),
        k[spec.motif],
        spec.motif === 'heart' ? 5 : spec.accent,
        range(0.7, 0.99)
      );
    }
    for (let i = 0; i < 26; i++) {
      const h = pick(outer),
        at = range(0.28, h.burn * 0.96),
        p = firePath(h, at);
      emit(
        p.x + jitter() * 0.026,
        p.y + jitter() * 0.026,
        p.vx * 0.1,
        p.vy * 0.1,
        h.at + at,
        range(0.95, 2.6),
        1.1,
        0.02,
        range(4.5, 13),
        k.bokeh,
        h.ink,
        range(0.21, 0.45)
      );
    }
  }
  fire.particles = new Float32Array(data);
  return fire.particles;
}

// Keep the sender's release point while the two wings have room. On a narrow display the shell
// can open partly offscreen; the tree's silhouette still stays readable over its far edge.
function fireProjection(box, state, fire) {
  if (fire.recipe) return festivalProjection(box, state, fire);
  const depth = fire.depth ?? 1,
    motion = state.motion;
  const crowd = Math.sqrt(1 + 0.18 * Math.max(0, state.fires.length - 1));
  const scale = Night.clamp(box.tall / 570, 0.72, 1.66);
  const fieldLight = 1 - 0.96 * Night.smooth(0.03, 0.7, state.scatter || 0);
  const treeWidth = box.tall * (box.xScale || 1) * 0.4;
  const section = Night.clamp((fire.y * box.h - box.top) / box.tall);
  const guarded = treeWidth * (0.1 + 0.88 * section);
  const side = fire.x * box.w < box.cx ? -1 : 1;
  let x = fire.x * box.w;
  if (Math.abs(x - box.cx) < guarded && fire.y * box.h > box.top - box.tall * 0.03)
    x = box.cx + side * (guarded + box.tall * 0.025);
  const pitch = box.pitch ?? 0.105;
  return {
    x,
    y: box.h * fire.y + (pitch - 0.105) * (1 - depth) * box.tall * 0.16,
    radius: Math.min(box.tall * fire.radius, box.w * (fire.distant ? 0.23 : 0.36)) * (0.56 + 0.44 * motion),
    scale: scale * (0.67 + 0.33 * depth),
    power: ((fire.distant ? 0.49 : 0.9) * fieldLight) / crowd,
    treeWidth,
  };
}
function fireTreeLight(box, x, y, width) {
  const section = (y - box.top) / box.tall,
    d = Math.abs(x - box.cx) / width;
  const inside = Night.smooth(-0.045, 0.025, section) * (1 - Night.smooth(0.98, 1.08, section));
  return (
    1 -
    0.88 *
      inside *
      (1 - Night.smooth(0.035 + 0.95 * Night.clamp(section), 0.22 + 0.95 * Night.clamp(section), d))
  );
}

// A small emission atlas is also used by the 2D renderer. Red stores tinted light, green the white-hot centre.
const emberCell = 96;
let emberAtlas;
const fallbackEmbers = new Map();
function sparkAtlas() {
  if (emberAtlas) return emberAtlas;
  const n = emberCell,
    atlas = new Uint8Array(8 * n * n * 4);
  const mask = Night.layer();
  mask.width = mask.height = n;
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  function silhouette(kind) {
    ctx.setTransform(n / 2, 0, 0, n / 2, n / 2, n / 2);
    ctx.clearRect(-1, -1, 2, 2);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    if (kind === emberKind.heart) {
      ctx.moveTo(0, 0.67);
      ctx.bezierCurveTo(-0.13, 0.52, -0.67, 0.19, -0.67, -0.16);
      ctx.bezierCurveTo(-0.67, -0.56, -0.23, -0.69, 0, -0.31);
      ctx.bezierCurveTo(0.25, -0.71, 0.68, -0.55, 0.68, -0.17);
      ctx.bezierCurveTo(0.68, 0.17, 0.27, 0.42, 0, 0.67);
    } else {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2,
          radius = i % 2 ? 0.335 : 0.74;
        const x = Math.cos(a) * radius,
          y = Math.sin(a) * radius;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
    }
    ctx.closePath();
    ctx.fill();
    return ctx.getImageData(0, 0, n, n).data;
  }
  const heart = silhouette(emberKind.heart),
    star = silhouette(emberKind.star);
  for (let k = 0; k < 8; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) * 2) / n - 1,
          y = ((j + 0.5) * 2) / n - 1;
        const sq = x * x + y * y,
          rad = Math.sqrt(sq),
          edge = 1 - Night.smooth(0.81, 0.985, rad);
        let light, white;
        if (k === emberKind.grain) {
          light = 0.97 * Math.exp(-7.8 * sq) + 0.14 * Math.exp(-2.5 * sq);
          white = 0.16 * Math.exp(-29 * sq);
        } else if (k === emberKind.glint) {
          const rays =
            (Math.exp(-44 * Math.abs(y)) + 0.78 * Math.exp(-40 * Math.abs(x))) * Math.exp(-2.9 * rad);
          const diagonal =
            0.17 * Math.exp(-33 * Math.min(Math.abs(x - y), Math.abs(x + y))) * Math.exp(-4 * rad);
          light = Math.exp(-31 * sq) + 0.15 * Math.exp(-3.8 * sq) + rays + diagonal;
          white = 0.73 * Math.exp(-86 * sq) + rays * 0.23;
        } else if (k === emberKind.bokeh) {
          light = (1 - Night.smooth(0.32, 0.86, rad)) * (0.66 + 0.16 * Math.exp(-85 * (rad - 0.39) ** 2));
          white = 0.06 * Math.exp(-6 * sq);
        } else if (k === emberKind.heart || k === emberKind.star) {
          const cover = (k === emberKind.heart ? heart : star)[(j * n + i) * 4 + 3] / 255;
          light = 0.84 * cover + 0.34 * Math.exp(-3.4 * sq);
          white = cover * (0.08 + 0.38 * Math.exp(-6 * ((x + 0.18) ** 2 + (y + 0.24) ** 2)));
        } else if (k === emberKind.haze) {
          const ripple =
            Math.sin(x * 9.4 + 2.2 * Math.sin(6 * y)) * Math.sin(y * 8.7 + 1.4 * Math.cos(8 * x));
          const folds = 0.5 + 0.5 * Math.sin(13 * x + 4 * Math.sin(y * 5) - 3 * y);
          light = Math.exp(-3.35 * sq) * (0.47 + 0.22 * ripple + 0.15 * folds);
          white = 0;
        } else if (k === emberKind.silk) {
          const taper = Math.exp(-3.1 * x * x);
          light = taper * (0.94 * Math.exp(-65 * y * y) + 0.16 * Math.exp(-9 * y * y));
          white = taper * 0.14 * Math.exp(-135 * y * y);
        } else {
          // A bright, round tip leaves a short tapered flame in the direction of motion.
          const tip = (x - 0.22) ** 2 + (y * 1.05) ** 2;
          const tail = Math.exp(-3.4 * (x + 0.12) ** 2 - 32 * y * y) * (1 - Night.smooth(0.18, 0.58, x));
          light = 0.9 * Math.exp(-16 * tip) + 0.75 * tail + 0.09 * Math.exp(-4 * sq);
          white = 0.73 * Math.exp(-44 * tip) + 0.16 * tail;
        }
        const at = (j * 8 * n + k * n + i) * 4;
        atlas[at] = Math.round(255 * Night.clamp(light * edge));
        atlas[at + 1] = Math.round(255 * Night.clamp(white * edge));
        atlas[at + 3] = 255;
      }
  emberAtlas = atlas;
  return atlas;
}
function canvasEmber(kind, ink) {
  const key = ink * 8 + kind;
  if (fallbackEmbers.has(key)) return fallbackEmbers.get(key);
  const c = Night.layer(),
    n = emberCell,
    raw = sparkAtlas(),
    hue = emberInks[ink];
  c.width = c.height = n;
  const ctx = c.getContext('2d'),
    image = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = (y * n + x) * 4,
        src = (y * 8 * n + kind * n + x) * 4;
      const tinted = raw[src] / 255,
        white = raw[src + 1],
        alpha = Math.min(255, Math.max(...hue) * tinted + white);
      if (!alpha) continue;
      for (let k = 0; k < 3; k++)
        image.data[at + k] = Math.min(255, ((hue[k] * tinted + white) * 255) / alpha);
      image.data[at + 3] = alpha;
    }
  ctx.putImageData(image, 0, 0);
  fallbackEmbers.set(key, c);
  return c;
}

const sparkVertex = `
precision highp float;
attribute vec4 aPath, aClock, aLook, aGlow;
uniform vec2 uView, uOrigin;
uniform float uAge, uRadius, uScale, uMotion, uLight;
uniform vec3 uInks[16];
uniform vec4 uTree;
varying vec3 vHue;
varying float vPower, vKind, vTilt;
void main() {
  float t = uAge-aClock.x, span = aClock.y;
  vKind = aLook.y; vPower = 0.; vTilt = 0.; vHue = uInks[int(aLook.z+.5)];
  if(t < 0. || t >= span) {
    gl_Position=vec4(3.,3.,0.,1.); gl_PointSize=1.; return;
  }
  float u=t/span, seed=aLook.w, life=clamp(t,0.,1.);
  float damp=exp(-aClock.z*t), fly=(1.-damp)/aClock.z;
  vec2 turn=vec2(-aPath.w,aPath.z)*aGlow.w*(1.-step(6.5,vKind));
  vec2 wobble=vec2(sin(seed*18.+t*2.1)-sin(seed*18.), cos(seed*14.+t*1.63)-cos(seed*14.));
  vec2 pos=uOrigin + uRadius*(aPath.xy+aPath.zw*fly+turn*fly*fly+vec2(aGlow.y,aClock.w)*t*t+wobble*aGlow.z*life);
  gl_Position=vec4(2.*pos.x/uView.x-1.,1.-2.*pos.y/uView.y,0.,1.);
  float motif=step(2.5,vKind)*(1.-step(4.5,vKind));
  float haze=step(4.5,vKind)*(1.-step(5.5,vKind));
  float slow=max(motif,haze);
  float fadeIn=mix(.045,.34,slow);
  float fade=smoothstep(0.,fadeIn,t)*(1.-smoothstep(mix(.47,.64,motif),1.,u));
  float shimmer=sin(seed*149.+t*(4.5+seed*4.8));
  float flick=mix(.77+.23*shimmer, .38+.62*(.5+.5*shimmer)*(.5+.5*shimmer),smoothstep(.39,.91,u));
  flick=mix(flick,1.,max(slow,step(5.5,vKind))*.82);
  float section=(pos.y-uTree.y)/uTree.z, width=.95*clamp(section,0.,1.);
  float inside=smoothstep(-.045,.025,section)*(1.-smoothstep(.98,1.08,section));
  float edge=smoothstep(.035+width,.22+width,abs(pos.x-uTree.x)/uTree.w);
  vPower=uLight*aGlow.x*fade*mix(1.,flick,uMotion)*(1.-.88*inside*(1.-edge));
  vec2 velocity=aPath.zw*damp+2.*turn*fly*damp+2.*vec2(aGlow.y,aClock.w)*t;
  vTilt=(seed-.5)*(.65+uMotion*t*(.35+.36*motif));
  if(vKind>5.5 && dot(velocity,velocity)>.000001) vTilt=atan(velocity.y,velocity.x);
  if(vKind>6.5) vTilt=aGlow.w;
  float size=aLook.x*uScale*(1.-.24*smoothstep(.58,1.,u))*(1.+haze*t*.13);
  gl_PointSize=max(1.,size);
}`;
const sparkFragment = `
precision mediump float;
uniform sampler2D uEmbers;
varying vec3 vHue;
varying float vPower, vKind, vTilt;
void main() {
  vec2 p=gl_PointCoord*2.-1.;
  float co=cos(vTilt), si=sin(vTilt);
  vec2 uv=vec2(co*p.x+si*p.y,-si*p.x+co*p.y)*.5+.5;
  if(uv.x<=0. || uv.x>=1. || uv.y<=0. || uv.y>=1.) discard;
  vec2 light=texture2D(uEmbers,vec2((uv.x+vKind)/8.,uv.y)).rg;
  vec3 rgb=(vHue*light.r+vec3(1.,.985,.966)*light.g)*vPower;
  gl_FragColor=vec4(rgb,max(max(rgb.r,rgb.g),rgb.b));
}`;

class SkyFireField {
  constructor(gl) {
    this.gl = gl;
    this.buffers = new Map();
    const program = gl.createProgram(),
      shaders = [];
    for (const [type, source] of [
      [gl.VERTEX_SHADER, sparkVertex],
      [gl.FRAGMENT_SHADER, sparkFragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    ['aPath', 'aClock', 'aLook', 'aGlow'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    for (const shader of shaders) gl.deleteShader(shader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    this.program = program;
    this.u = {};
    for (const name of [
      'View',
      'Origin',
      'Age',
      'Radius',
      'Scale',
      'Motion',
      'Embers',
      'Light',
      'Tree',
      'Inks[0]',
    ])
      this.u[name] = gl.getUniformLocation(program, 'u' + name);
    gl.useProgram(program);
    gl.uniform3fv(this.u['Inks[0]'], new Float32Array(emberInks.flat().map((c) => c / 255)));
    gl.uniform1i(this.u.Embers, 1);
    gl.activeTexture(gl.TEXTURE1);
    this.atlas = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      emberCell * 8,
      emberCell,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      sparkAtlas()
    );
    gl.activeTexture(gl.TEXTURE0);
  }
  draw(box, state, pixelRatio) {
    const gl = this.gl,
      u = this.u,
      fires = state.fires.flatMap((f) => (f.echo ? [f, f.echo] : [f]));
    // Keep automatic shells separate from the interactive history and its crowd limiter.
    const cueTime = state.time - state.crown?.time;
    if (festivalActive(state, cueTime)) {
      festivalGPU.set(state, state.time);
      for (const cue of festivalScore) {
        const age = cueTime - cue.at;
        if (age >= 0 && age < cue.life) fires.push(cue);
      }
    }
    for (const [f, entry] of this.buffers)
      if (!fires.includes(f)) {
        gl.deleteBuffer(entry.buffer);
        this.buffers.delete(f);
      }
    if (!fires.length) return false;
    gl.useProgram(this.program);
    gl.uniform2f(u.View, box.w, box.h);
    gl.uniform1f(u.Motion, state.motion);
    for (let at = 0; at < 4; at++) gl.enableVertexAttribArray(at);
    for (const f of fires) {
      const age = f.recipe ? cueTime - f.at : state.time - f.time;
      if (age < 0 || age >= f.life) continue;
      const projection = fireProjection(box, state, f);
      gl.uniform1f(u.Light, projection.power);
      gl.uniform1f(u.Scale, projection.scale * pixelRatio);
      gl.uniform4f(u.Tree, box.cx, box.top, box.tall, projection.treeWidth);
      let entry = this.buffers.get(f);
      if (!entry) {
        const points = emberCloud(f);
        entry = { buffer: gl.createBuffer(), count: points.length / emberStride };
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
        this.buffers.set(f, entry);
      } else gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
      for (let at = 0; at < 4; at++)
        gl.vertexAttribPointer(at, 4, gl.FLOAT, false, emberStride * 4, at * 16);
      gl.uniform2f(u.Origin, projection.x, projection.y);
      gl.uniform1f(u.Radius, projection.radius);
      gl.uniform1f(u.Age, age);
      gl.drawArrays(gl.POINTS, 0, entry.count);
    }
    for (let at = 0; at < 4; at++) gl.disableVertexAttribArray(at);
    return true;
  }
}

function drawSkyFire(ctx, box, state, fire, age = state.time - fire.time) {
  if (fire.echo) drawSkyFire(ctx, box, state, fire.echo);
  if (age < 0 || age >= fire.life) return;
  const p = emberCloud(fire);
  const { x: ox, y: oy, radius, scale, power, treeWidth } = fireProjection(box, state, fire);
  const stride = fire.recipe ? (fire.distant ? 3 : 5) : state.fires.length > 7 ? 3 : state.fires.length > 3 ? 2 : 1;
  const transform = ctx.getTransform();
  ctx.save();
  for (let i = 0; i < p.length; i += emberStride) {
    const t = age - p[i + 4],
      span = p[i + 5],
      kind = p[i + 9],
      seed = p[i + 11];
    if (t < 0 || t >= span || (kind === emberKind.grain && (i / emberStride) % stride)) continue;
    const u = t / span,
      fly = -Math.expm1(-p[i + 6] * t) / p[i + 6],
      drift = p[i + 14] * Math.min(t, 1),
      curl = kind === emberKind.silk ? 0 : p[i + 15];
    const x =
      ox +
      radius *
        (p[i] +
          p[i + 2] * fly -
          p[i + 3] * curl * fly * fly +
          p[i + 13] * t * t +
          (Math.sin(seed * 18 + t * 2.1) - Math.sin(seed * 18)) * drift);
    const y =
      oy +
      radius *
        (p[i + 1] +
          p[i + 3] * fly +
          p[i + 2] * curl * fly * fly +
          p[i + 7] * t * t +
          (Math.cos(seed * 14 + t * 1.63) - Math.cos(seed * 14)) * drift);
    const motif = kind === emberKind.heart || kind === emberKind.star,
      slow = motif || kind === emberKind.haze;
    const fade = Night.smooth(0, slow ? 0.34 : 0.045, t) * (1 - Night.smooth(motif ? 0.64 : 0.47, 1, u));
    const tw = Math.sin(seed * 149 + t * (4.5 + seed * 4.8));
    let flick = Night.mix(
      0.77 + 0.23 * tw,
      0.38 + 0.62 * (0.5 + 0.5 * tw) ** 2,
      Night.smooth(0.39, 0.91, u)
    );
    if (slow || kind >= emberKind.head) flick = Night.mix(flick, 1, 0.82);
    const alpha =
      power * fireTreeLight(box, x, y, treeWidth) * p[i + 12] * fade * Night.mix(1, flick, state.motion) *
      (fire.recipe && kind === emberKind.grain ? 1.48 : 1);
    if (alpha < 0.018) continue;
    const size =
      p[i + 8] *
      scale *
      (1 - 0.24 * Night.smooth(0.58, 1, u)) *
      (kind === emberKind.haze ? 1 + t * 0.13 : 1);
    const sprite = canvasEmber(kind, p[i + 10]);
    ctx.globalAlpha = Math.min(1, alpha);
    if (motif || kind === emberKind.glint || kind === emberKind.haze || kind >= emberKind.head) {
      ctx.translate(x, y);
      let angle = (seed - 0.5) * (0.65 + state.motion * t * (motif ? 0.71 : 0.35));
      if (kind === emberKind.head) {
        const damp = Math.exp(-p[i + 6] * t),
          turn = 2 * p[i + 15] * fly * damp;
        angle = Math.atan2(
          p[i + 3] * damp + p[i + 2] * turn + 2 * p[i + 7] * t,
          p[i + 2] * damp - p[i + 3] * turn + 2 * p[i + 13] * t
        );
      }
      if (kind === emberKind.silk) angle = p[i + 15];
      ctx.rotate(angle);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.setTransform(transform);
    } else ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }
  ctx.restore();
}

// Score time is relative to the placing of the crown. Position, velocity and sparkle
// are analytic, so replay, skipped frames and the recipient follow the same flight.
const festivalGPU = new WeakMap();
const festivalScore = (() => {
  const recipes = [
    // Long champagne willow, rose-gold peony and cold silver chrysanthemum.
    { ...fireStyles[0], arms: 46, body: [1, 1, 0, 2], accent: 2, rim: 14, gravity: 0.146, curl: 0.16, count: 4 },
    { ...fireStyles[1], arms: 43, body: [5, 4, 5, 1, 6], accent: 1, rim: 6, curl: 0.21, count: 5 },
    { ...fireStyles[2], arms: 51, body: [9, 8, 9, 10], accent: 2, rim: 10, curl: 0.11, gravity: 0.09 },
    { ...fireStyles[3], arms: 35, body: [1, 2, 14], accent: 10, rim: 12, count: 5 },
    { ...fireStyles[4], arms: 32, body: [0, 3, 5], accent: 2, rim: 1 },
    { ...fireStyles[2], arms: 39, body: [10, 9, 10, 2], accent: 2, rim: 10, curl: .14, gravity: .064 },
  ];
  // Second, contact point (view fractions), radius in screen heights, colour, light.
  // Echoes are offset vertically from their primaries, away from the leading star.
  return [
    [1.45, .765, .358, .084, 2, .68],
    [1.93, .142, .268, .116, 0, .75],
    [2.44, .855, .228, .095, 1, .70],
    [3.03, .233, .390, .171, 2, .68],
    [3.49, .789, .303, .195, 0, .74],
    [3.98, .103, .185, .087, 3, .72],
    [4.35, .888, .471, .096, 4, .73],
    [4.84, .197, .226, .151, 1, .76],
    [5.32, .706, .177, .095, 3, .75],
    [5.81, .098, .426, .103, 4, .84],
    [6.01, .844, .337, .241, 1, .84],
    [6.39, .214, .266, .268, 2, .94],
    [6.73, .699, .438, .117, 3, .78],
    [7.06, .773, .214, .251, 0, .95],
    [7.44, .311, .451, .081, 1, .82],
    [7.71, .092, .389, .163, 3, .72],
    [8.12, .928, .464, .095, 2, .71],
    [5.38, .430, .140, .146, 5, .68, true],
  ].map(([at, x, y, radius, style, light, overhead = false], i) => {
    const distant = radius < .135;
    return {
      at, x, y, radius, style, light, distant, overhead,
      recipe: recipes[style], seed: (71931 + i * 19237) >>> 0,
      depth: Night.clamp(radius / .26), life: overhead ? 1.89 : distant ? 3.50 : at < 5 ? 4.36 : 5.80,
      ascent: .57 + radius * 1.30 + (i % 3) * .084,
      lean: overhead ? -.122 : (x < .5 ? 1 : -1) * (.045 + .025 * Math.sin(i * 71.5)),
      hue: emberInks[recipes[style].body[0]],
      tint: emberInks[[0, 4, 8, 14, 3, 9][style]],
    };
  });
})();

function festivalActive(state, seconds) {
  return state.motion >= .5 && seconds > .34 && seconds < 13.6 && !(state.scatter > .72);
}
function festivalProjection(box, state, f) {
  const { w, h, camera } = box;
  const { clamp, smooth, mix } = Night;
  const age = state.time - state.crown.time - f.at;
  const weight = camera?.weight || 0;
  const span = Math.min(h, w * 1.12);
  const mobile = 1 - smooth(.60, 1.48, w / h);
  const parallax = f.overhead ? 0 : weight * (.5 + .5 * f.depth);
  const along = Math.sin((camera?.yaw || 0) * .73);
  const x = w * (.5 + (f.x - .5) * (1 + .18 * mobile) + parallax * .067 * along);
  // The silver echo exits above the frame as the lens returns to the full tree.
  const tilt = f.overhead ? -.442 * smooth(1.02, 1.82, age) : 0;
  const y = h * (f.y + parallax * ((camera?.rise || 0) - .41) * .18 + tilt);
  const radius = f.radius * span * (1 + parallax * .25);
  const scale = clamp(span / 775, .71, 1.8) * mix(.51, .98, f.depth) * (1 + .14 * parallax);
  // Clear enough space for the orbiting foreground trunk even when the shot is tight.
  const treeWidth = Math.min(box.tall * (box.xScale || 1) * .43, w * .35);
  const power = f.light * (1 - .89 * (camera?.inside || 0)) * (1 - smooth(.015, .72, state.scatter || 0)) *
    (1 - smooth(f.life * .63, f.life, age)) / (1 + .26 * state.fires.length);
  return { x, y, radius, scale, treeWidth, power };
}

// A single point rises out of the valley. Only short-lived grains remain on its
// curved path. The path reaches exactly the same position as the shell's origin.
function festivalTrail(ctx, b, f, p, age) {
  const { smooth } = Night;
  const { x, y, scale, power } = p;
  const u = 1 + age / f.ascent;
  const lift = (b.h * .699 - y);
  const lean = f.lean * b.w;
  const n = f.distant ? 35 : 58;
  const phase = f.seed * .21;
  for (let i = 0; i < n; i++) {
    const q = i / n, dt = q * q * .45;
    const v = u - dt;
    if (v < 0 || v > 1) continue;
    const t = 1 - v;
    const heat = (1 - q) * smooth(0, .14, v) * (1 - smooth(-.02, .32, age)) * power;
    const dx = x + lean * t * (1.48 - .48 * t) + q * q * scale * 4 * Math.sin(phase + i * 2.4);
    const dy = y + lift * t * (.57 + .43 * t) + q * q * scale * 6 * Math.sin(phase + i * 46.8);
    Night.mote(ctx, dx, dy, (i === 0 ? 17 : 2 + 4 * (1 - q)) * scale,
      i % 5 ? f.hue : Night.gold, heat * (i < 3 ? .84 : .53 + .24 * Math.sin(i * 49)));
    if (i === 0) {
      Night.mote(ctx, dx, dy, scale * 48, f.hue, .32 * heat);
      Night.glint(ctx, dx, dy, scale * 9, Night.pearl, heat, .05);
    }
  }
}

// Broken highlights sit on several ridges, not a constant elliptical pool.
const festivalIce = (() => {
  const r = Night.random(917006);
  return Array.from({ length: 87 }, () => ({
    dx: (r() + r() - 1), depth: r(), phase: Night.tau * r(), size: r() ** 3,
  }));
})();
function catchSnowLight(ctx, b, cue, p, age, brightness) {
  const weight = b.camera?.weight || 0;
  const light = brightness * (1 - Night.smooth(.06, .60, weight));
  if (light < .006) return;
  const start = b.h * (.745 + .035 * cue.depth + .18 * weight);
  const width = p.radius * (.72 + .47 * Night.smooth(0, 1.6, age));
  const length = b.h * (.083 + .14 * cue.depth);
  Night.glow(ctx, p.x, start + .17 * length, width * 1.08, length * .39, cue.tint, light * .69);
  Night.glow(ctx, p.x, start + .32 * length, width * .41, length * .63, cue.hue, light * .43);
  const sprite = canvasEmber(emberKind.grain, cue.recipe.body[0]);
  for (const g of festivalIce) {
    const pulse = Math.sin(g.phase + age * 3.5 + cue.at * 6);
    const x = p.x + width * g.dx * (.39 + g.depth * .58);
    const y = start + length * (g.depth + .02 * pulse + .039 * Math.sin(x / b.h * 34));
    const strength = light * (1.14 - g.depth) * (.62 + .35 * pulse) * (1 + g.size * 2);
    const r = (.71 + g.depth * .69) * p.scale * (1.31 + g.size * 1.95);
    const reach = r * (2.6 + 4.9 * g.size);
    ctx.globalAlpha = Math.min(.64, strength);
    ctx.drawImage(sprite, x - reach, y - r, 2 * reach, 2 * r);
    if (g.size > .65) Night.mote(ctx, x, y, r * 3, cue.hue, strength);
  }
  ctx.globalAlpha = 1;
}

// The distant cloud deck and the snow catch light from the same shell. Drawing
// these broad glows on the landscape leaves the foreground tree's lights intact.
function drawFestival(ctx, b, s, seconds) {
  if (!festivalActive(s, seconds) || !s.crown) return;
  const gpu = festivalGPU.get(s) === s.time;
  const { smooth } = Night;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  for (const cue of festivalScore) {
    const age = seconds - cue.at;
    if (age < -cue.ascent || age >= cue.life) continue;
    const p = festivalProjection(b, s, cue);
    if (p.power < .01) continue;
    if (age < .34) festivalTrail(ctx, b, cue, p, age);
    // Generate once on the ascent instead of during the opening flash.
    if (!cue.particles) emberCloud(cue);
    if (age < 0) continue;
    const { x, y, radius, power } = p;
    const pulse = smooth(0, .09, age) * Math.exp(-age * 3.6);
    const plume = smooth(0, .28, age) * (1 - smooth(.62, 2.94, age));
    const brightness = power * (.37 * pulse + .13 * plume);
    if (brightness > .003) {
      const span = radius * (.64 + .75 * smooth(0, 1.18, age));
      Night.glow(ctx, x, y, span * 1.28, span, cue.hue, brightness);
      Night.glow(ctx, x, y, span * .66, span * .46, Night.gold, pulse * power * .21);
      if (!cue.distant) {
        Night.glow(ctx, x, y + .2 * span, span * 1.47, span * 1.18, cue.tint, brightness * .47);
        if (!cue.overhead) catchSnowLight(ctx, b, cue, p, age, brightness);
        Night.glint(ctx, x, y, radius * .25, Night.pearl, .94 * pulse, .07);
      }
    }
    if (!gpu) drawSkyFire(ctx, b, s, cue, age);
  }
  ctx.restore();
}
