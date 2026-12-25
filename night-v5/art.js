'use strict';

const Night = (() => {
  const tau = Math.PI * 2;
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const mix = (a, b, fraction) => a + (b - a) * fraction;
  function smooth(a, b, value) {
    const t = clamp((value - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }
  // Keep the first four indices stable for trees saved by the previous edition.
  const palette = [
    { id: 'amber', name: '浅琥珀', rgb: [245, 186, 119], pigment: [255, 172, 84] },
    { id: 'blue', name: '雾蓝', rgb: [151, 201, 225], pigment: [112, 194, 253] },
    { id: 'rose', name: '烟粉', rgb: [230, 172, 178], pigment: [249, 142, 165] },
    { id: 'lilac', name: '灰紫', rgb: [193, 174, 222], pigment: [196, 156, 241] },
    { id: 'jade', name: '翡翠绿', rgb: [107, 226, 161], pigment: [25, 222, 107] },
    { id: 'iris', name: '鸢尾紫', rgb: [174, 158, 229], pigment: [161, 125, 248] },
    { id: 'apricot', name: '杏桃', rgb: [242, 177, 152], pigment: [255, 151, 115] },
    { id: 'silver', name: '月银', rgb: [211, 225, 236], pigment: [201, 225, 249] },
    { id: 'dragon', name: '火龙果红', rgb: [255, 59, 132], pigment: [233, 12, 101] },
  ];
  const keepsakes = [
    { id: 'bell', name: '金铃', rgb: [234, 206, 155] },
    { id: 'crystal', name: '六角雪花', rgb: [190, 222, 238] },
    { id: 'bow', name: '丝绒蝴蝶结', rgb: [225, 162, 170] },
    { id: 'cane', name: '拐杖糖', rgb: [234, 179, 161] },
    { id: 'gift', name: '小礼物', rgb: [168, 206, 190] },
    { id: 'prism', name: '冰棱水晶', rgb: [175, 202, 243] },
    { id: 'starlet', name: '五角小星', rgb: [252, 216, 146] },
  ];
  const crown = { id: 'crown', name: '树顶星', rgb: [247, 218, 159] };
  const byKind = new Map([...palette, ...keepsakes, crown].map((spec) => [spec.id, spec]));
  const ornamentKinds = new Set(keepsakes.map((spec) => spec.id));
  const gold = [245, 212, 156];
  const pearl = [232, 235, 226];
  const rgba = (rgb, opacity) => 'rgba(' + rgb.join(',') + ',' + clamp(opacity) + ')';
  function layer() {
    return document.createElement('canvas');
  }
  function glow(ctx, x, y, rx, ry, rgb, alpha) {
    if (alpha <= 0 || rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, rgba(rgb, alpha));
    g.addColorStop(0.24, rgba(rgb, alpha * 0.65));
    g.addColorStop(0.62, rgba(rgb, alpha * 0.17));
    g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const sprites = new Map();
  function sprite(rgb) {
    const key = rgb.join();
    if (sprites.has(key)) return sprites.get(key);
    const c = layer();
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgb(255,251,237)');
    g.addColorStop(0.1, rgba(rgb, 0.98));
    g.addColorStop(0.22, rgba(rgb, 0.54));
    g.addColorStop(0.43, rgba(rgb, 0.15));
    g.addColorStop(0.75, rgba(rgb, 0.035));
    g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    sprites.set(key, c);
    return c;
  }
  function mote(ctx, x, y, size, rgb, opacity = 1) {
    if (size < 0.12 || opacity < 0.012) return;
    ctx.globalAlpha = clamp(opacity);
    ctx.drawImage(sprite(rgb), x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
  }
  function glint(ctx, x, y, radius, rgb, alpha = 1, angle = 0.12) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (let k = 0; k < 4; k++) {
      const length = radius * (k % 2 ? 0.62 : 1);
      const g = ctx.createLinearGradient(0, 0, 0, -length);
      g.addColorStop(0, rgba(pearl, 0.96 * alpha));
      g.addColorStop(0.32, rgba(rgb, 0.56 * alpha));
      g.addColorStop(1, rgba(rgb, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-Math.max(0.45, radius * 0.061), 0);
      ctx.quadraticCurveTo(-0.35, -length * 0.2, 0, -length);
      ctx.quadraticCurveTo(0.35, -length * 0.2, Math.max(0.45, radius * 0.061), 0);
      ctx.fill();
      ctx.rotate(Math.PI * 0.5);
    }
    ctx.restore();
  }
  function layout(w, h) {
    const tall = Math.min(h * 0.724, w * 1.19);
    const base = h * 0.821;
    const halfSpan = Math.min(w * 0.34, tall * 0.81);
    return { w, h, cx: w * 0.505, top: base - tall, base, tall, halfSpan };
  }
  function project(box, x, y, z, angle) {
    const cs = Math.cos(angle),
      sn = Math.sin(angle);
    const depth = z * cs - x * sn;
    return {
      x: box.cx + (x * cs + z * sn) * (box.xScale || 1) * (box.spread || 1) * box.tall * (1 + depth * 0.12),
      y: box.top + (y + depth * (box.pitch ?? 0.105)) * box.tall,
      z: depth,
    };
  }
  return {
    tau,
    clamp,
    mix,
    smooth,
    random,
    palette,
    keepsakes,
    crown,
    byKind,
    ornamentKinds,
    gold,
    pearl,
    rgba,
    layer,
    glow,
    mote,
    glint,
    layout,
    project,
  };
})();

// Fine glass and filigree at a normalized radius. The bright points are kept
// small so the silhouette reads as part of the same light as the tree.
function paintLightKeepsake(ctx, id) {
  const spec = Night.byKind.get(id);
  const color = spec?.rgb || Night.gold;
  const tint = (alpha) => Night.rgba(color, alpha);
  const silk = ctx.createLinearGradient(-0.72, -0.82, 0.78, 0.92);
  silk.addColorStop(0, tint(0.45));
  silk.addColorStop(0.39, tint(0.11));
  silk.addColorStop(0.73, tint(0.025));
  silk.addColorStop(1, tint(0.35));
  const edge = ctx.createLinearGradient(-0.65, -0.9, 0.63, 0.96);
  edge.addColorStop(0, 'rgba(255,246,226,.96)');
  edge.addColorStop(0.38, tint(0.83));
  edge.addColorStop(0.72, tint(0.44));
  edge.addColorStop(1, tint(0.78));
  function trace(commands, width = 0.043, fill = null, stroke = edge) {
    const path = new Path2D(commands);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let light;
  switch (id) {
    case 'bell':
      trace('M0 -.71 C-.34 -.7 -.46 -.44 -.49 -.21 Q-.55 .12 -.74 .29 Q0 .57 .74 .29 Q.52 .09 .48 -.23 C.44 -.48 .29 -.72 0 -.71 Z', 0.05, silk);
      trace('M-.13 -.70 Q-.23 -.94 0 -.94 Q.21 -.93 .11 -.71 M-.72 .29 Q.01 .11 .71 .29 M-.12 .47 Q0 .73 .15 .46 M-.12 -.57 Q-.38 -.42 -.34 -.16', 0.033);
      light = [-0.31, -0.51];
      break;
    case 'crystal':
      ctx.save();
      for (let arm = 0; arm < 6; arm++) {
        trace('M0 -.02 L0 -.98 M-.17 -.70 L0 -.58 .16 -.70 M-.22 -.44 L0 -.29 .22 -.44', arm % 2 ? 0.043 : 0.035);
        ctx.rotate(Math.PI / 3);
      }
      ctx.restore();
      light = [0, -0.07];
      break;
    case 'bow':
      trace('M-.08 -.02 C-.40 -.56 -.79 -.79 -.99 -.48 Q-1.22 .04 -.76 .17 Q-.57 .23 -.10 .08 M.08 -.02 C.37 -.62 .84 -.75 .98 -.43 Q1.17 .09 .75 .17 Q.56 .22 .10 .08', 0.047, silk);
      trace('M-.15 .08 Q-.29 .43 -.76 .83 L-.44 .75 -.40 .98 Q-.09 .60 -.01 .13 M.07 .11 Q.28 .62 .63 .87 L.60 .62 .86 .65 Q.51 .28 .15 .04', 0.035, silk);
      trace('M-.81 -.43 Q-.57 -.32 -.22 -.01 M.19 -.01 Q.51 -.32 .82 -.39 M-.11 -.10 Q.02 -.16 .12 -.09 L.12 .11 Q0 .18 -.12 .12 Z', 0.039);
      light = [-0.16, -0.08];
      break;
    case 'cane':
      ctx.save();
      ctx.rotate(0.28);
      trace('M-.49 -.45 C-.50 -.94 .19 -1 .27 -.51 L.27 .88 Q.40 .98 .53 .86 L.53 -.51 C.49 -1.29 -.65 -1.28 -.74 -.49 Q-.65 -.33 -.49 -.45 Z', 0.041, silk);
      trace('M.28 .66 L.51 .56 M.29 .35 L.51 .24 M.28 .04 L.51 -.07 M.29 -.27 L.50 -.40 M-.06 -.88 L.04 -1.04 M-.37 -.77 L-.52 -.94', 0.063, null, tint(0.65));
      ctx.restore();
      light = [-0.49, -0.72];
      break;
    case 'prism':
      trace('M0 -.82 L.48 -.42 .36 .32 0 .99 -.41 .32 -.51 -.42 Z', 0.052, silk);
      trace('M0 -.82 L-.19 -.36 0 .99 .19 -.35 Z', 0.026, tint(0.08));
      trace('M-.51 -.42 L-.19 -.36 .19 -.35 .48 -.42 M-.41 .32 L0 .52 .36 .32 M-.06 -.84 Q-.16 -1.08 .02 -1.10 Q.19 -1.08 .09 -.85', 0.031);
      light = [-0.19, -0.36];
      break;
    case 'starlet': {
      const vertices = Array.from({ length: 10 }, (_, i) => {
        const angle = i * Math.PI / 5 - Math.PI / 2;
        const radius = i % 2 ? 0.42 : 0.96;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      });
      trace('M' + vertices.map(([x, y]) => x.toFixed(3) + ' ' + y.toFixed(3)).join('L') + 'Z', 0.046, silk);
      for (let i = 0; i < vertices.length; i += 2) {
        const [x, y] = vertices[i];
        trace('M0 0 L' + x.toFixed(3) + ' ' + y.toFixed(3), 0.024, null, tint(0.45));
      }
      light = [0, 0];
      break;
    }
    default:
      trace('M-.76 -.28 L-.08 -.65 .79 -.36 .79 .4 .10 .82 -.76 .51 Z M-.76 -.28 L.10 .04 .79 -.36 M.10 .04 L.10 .82', 0.051, silk);
      trace('M-.76 -.04 L.10 .27 .79 -.14 M-.36 -.12 L-.36 .65 M.46 -.15 L.46 .60 M-.36 -.12 L.30 -.54 M.46 -.15 L-.39 -.49', 0.039);
      trace('M.03 -.28 C-.61 -.42 -.56 -.87 -.29 -.72 Q-.10 -.57 .03 -.28 C.31 -.93 .72 -.83 .56 -.56 Q.39 -.40 .03 -.28', 0.047, null, Night.rgba(Night.gold, 0.92));
      light = [0.1, 0.04];
  }
  ctx.fillStyle = '#fff1d7';
  ctx.beginPath();
  ctx.arc(light[0], light[1], id === 'starlet' ? 0.061 : 0.043, 0, Night.tau);
  ctx.fill();
}

function paintSnowfield(canvas, box) {
  const { w, h, cx, base, tall } = box;
  const { rgba, glow, clamp, mix, smooth } = Night;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  const random = Night.random(930156);
  const noise = new Float32Array(128 * 128);
  for (let i = 0; i < noise.length; i++) noise[i] = random();
  function noiseAt(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
    const left = ix & 127, right = (ix + 1) & 127;
    const top = (iy & 127) * 128, bottom = ((iy + 1) & 127) * 128;
    return mix(mix(noise[top + left], noise[top + right], a),
      mix(noise[bottom + left], noise[bottom + right], a), b);
  }
  function ridge(x, knots, roughness, seed) {
    let i = 1;
    while (knots[i][0] < x && i < knots.length - 1) i++;
    const [ax, ay] = knots[i - 1], [bx, by] = knots[i];
    const u = clamp((x - ax) / (bx - ax));
    const rock = (noiseAt(x * 47, seed) - 0.5) + 0.37 * (noiseAt(x * 163, seed + 9) - 0.5);
    return mix(ay, by, u) + rock * roughness;
  }
  // The two banks leave a distant saddle behind the tree. The alpine peaks
  // and overlapping spruce woods have independent silhouettes.
  const far = [[0,.58],[.075,.535],[.12,.56],[.192,.50],[.244,.567],[.29,.535],[.355,.606],
    [.40,.581],[.48,.65],[.62,.615],[.69,.56],[.735,.588],[.804,.493],[.839,.535],[.91,.459],[1,.525]];
  const near = [[0,.635],[.055,.609],[.10,.647],[.17,.623],[.23,.665],[.27,.654],[.36,.69],[.50,.704],
    [.57,.686],[.65,.704],[.73,.64],[.79,.655],[.88,.585],[.929,.62],[1,.575]];
  const cache = Night.layer();
  const resolution = Math.min(1.05, 1260 / w, 880 / h);
  cache.width = Math.max(1, Math.round(w * resolution));
  cache.height = Math.max(1, Math.round(h * resolution));
  const ink = cache.getContext('2d'), image = ink.createImageData(cache.width, cache.height);
  const pixels = image.data;
  const gaussian = (n) => Math.exp(-n * n);
  const treeX = cx / w;
  for (let col = 0; col < cache.width; col++) {
    const x = col / cache.width;
    const upper = ridge(x, far, 0.010, 2), lower = ridge(x, near, 0.008, 29);
    const shore = 0.719 + 0.021 * Math.sin(x * 3.4 - 0.6) - 0.028 * gaussian((x - .89) / .18);
    const face = clamp(.52 - (ridge(x + .024, far, .005, 2) - ridge(x - .024, far, .005, 2)) * 11);
    const side = clamp(Math.abs(x - treeX) / .31);
    const arc = 0.43 - 0.23 * Math.sin(1.2 + 4.2*x) - 0.34*x + 0.037 * Math.sin(12*x + 0.3);
    const fold = noiseAt(x * 28, 7) * .65 + .35 * noiseAt(x * 76, 92);
    const veil = .48 + .52 * gaussian((x - .83) / .23);
    for (let row = 0, offset = col * 4; row < cache.height; row++, offset += cache.width * 4) {
      const y = row / cache.height;
      let r, g, b;
      if (y < shore) {
        const low = Math.min(1, y / .74), depth = low * low;
        r = 2 + depth * 14; g = 10 + depth * 51; b = 23 + depth * 52;
        const bank = gaussian((x - .18) / .34) * gaussian((y - .42) / .29);
        r += bank * 2; b += bank * 5;
        // The Milky Way contains a dark lane as well as luminous gas. Correlate
        // the texture at several scales, with no hard border to the arm.
        const latitude = y - (.475 - x * .55 + .047 * Math.sin(x * 5.3));
        if (Math.abs(latitude) < .33) {
          const f = noiseAt(x*6+9, latitude*9);
          const wobble = latitude + (f-.5)*.13 + .033*(noiseAt(x*24, y*17)-.5);
          const threads = noiseAt(x*26 + latitude*17, wobble*38)*.48
            + noiseAt(x*42, y*73)*.26 + .16*noiseAt(x*143,y*126) + .1*noiseAt(x*407,y*389);
          const lane = 1 - .93*gaussian((wobble + .042*(threads-.5))/.019);
          const plume = gaussian(wobble/.105)*(.34+.66*lane) * (1-.58*gaussian((x-treeX)/.142));
          const glow = plume * (.6+f)*(.15+2.8*threads*threads);
          const coral = gaussian((x-.24)/.095);
          r += glow*(17 + 16*coral);
          g += glow*(28+3*coral);
          b += glow*(32+10*coral);
        }
        // Curtains have a sharp lower fringe with long translucent rays above.
        // Their folds are broad enough to read underneath the much finer stars.
        const d = y - arc;
        const curtain = gaussian(d / (d < 0 ? .112 + .055 * fold : .019 + .018 * fold));
        const second = gaussian((d + .059 + .015 * Math.sin(x * 15)) / .071);
        const air = veil * (0.35 + .63 * side) * (curtain * (0.44 + .72 * fold) + .32 * second);
        const cool = smooth(.14, .82, x);
        r += air * (5 + 5 * (1 - cool)); g += air * (23 + 17 * cool); b += air * (24 - 3 * cool);
        const atmosphere = (noiseAt(x * 4 + y * .7, y * 7) - .5) * 5;
        r += atmosphere; g += atmosphere; b += atmosphere;
        if (y >= upper - 0.004) {
          const recess = clamp((y - upper) / .12);
          const flow = x * .85 + y * .18 + .015*(noiseAt(x*25,y*23)-.5);
          const f = noiseAt(x * 20 + y * 13, y * 14);
          const gulley = noiseAt(flow*68 - y*32, y*19);
          const striation = noiseAt(flow*171 - y*80, y*51);
          const fissure = smooth(.37, .71, gulley * .78 + striation * .22);
          const ice = (1 - recess) * (.21 + .79 * f) * (.32 + .68 * fissure) * (.32 + .68 * face);
          const ridgeLip = Math.exp(-Math.max(0, y - upper) * 290) * (.2 + .8 * face) * striation;
          const contour = smooth(upper - 0.004, upper + 0.006, y);
          const distanceFog = gaussian((x - treeX) / 0.32) * 0.23;
          const exposure = .83 - distanceFog - 0.10 * smooth(.12,.78,recess);
          r = mix(r, 10 + exposure * (ice * 44 + ridgeLip * 8) + recess * 14, contour);
          g = mix(g, 33 + exposure * (ice * 49 + ridgeLip * 8) + recess * 19, contour);
          b = mix(b, 51 + exposure * (ice * 52 + ridgeLip * 12) + recess * 21, contour);
        }
        if (y >= lower - 0.003) {
          const haze = clamp((y - lower) / .09), fold = noiseAt(x * 31 - y * 23, y * 19);
          const contour = smooth(lower - 0.003, lower + 0.008, y);
          r = mix(r, 8 + haze*9 + fold*5, contour);
          g = mix(g, 28 + haze*11 + fold*6, contour);
          b = mix(b, 39 + haze*14 + fold*8, contour);
        }
      } else {
        const dist = clamp((y - shore) / (1 - shore)), persp = .14 + dist * .86;
        const flow = .24 * Math.sin(x * 5.7 + dist * 1.7) + .12 * Math.sin(x * 14 + dist * 1.2);
        const drift = noiseAt(x * (6.5 - 1.8*dist), dist * 15 + flow * 2.9);
        const ripple = noiseAt(x * 31, dist * (78 - 10 * dist) + flow * 14);
        const grain = noiseAt(x * 188, dist * 287 + flow * 37);
        const light = (drift - .45) * 19 + (ripple - .5) * (4 + 8 * persp) + (grain - .5) * 6 * persp;
        r = 20 - 16 * dist + light*.50; g = 50 - 34 * dist + light*.65; b = 64 - 40 * dist + light*.73;
        const glacial = gaussian((x - .78) / .49) * (1 - .59 * dist);
        g += glacial * 4; b += glacial * 5;
        // A broken, gently widening reflection of the tree in fine snow crystals.
        const glowX = treeX - .045 * dist + .016 * Math.sin(dist * 13);
        const footprint = gaussian((x - glowX) / (.032 + .13 * dist));
        const lightPath = footprint * gaussian((y - base/h - .018) / .132) * (.25 + .75 * ripple * drift);
        r += lightPath * 38; g += lightPath * 23; b += lightPath * 8;
      }
      const edge = clamp(Math.abs(x - treeX) * 1.47) * .14;
      pixels[offset] = r * (1-edge); pixels[offset+1] = g * (1-edge); pixels[offset+2] = b * (1-edge); pixels[offset+3] = 255;
    }
  }
  ink.putImageData(image, 0, 0);
  ctx.drawImage(cache, 0, 0, w, h);

  // A distant field of sharp stars under the independently twinkling foreground.
  const dots = Night.random(119327);
  const stars = clamp(Math.floor(w*h*.012), 4400, 22000);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < stars; i++) {
    const x = dots();
    const y = i%3 ? .475-.55*x+.047*Math.sin(x*5.3) + (dots()+dots()+dots()-1.5)*(.033+dots()*.18) : dots()*.63;
    if (y < 0 || y > ridge(x, far, .017, 2)) continue;
    const lum = .04 + .6 * dots()**4;
    const fall = (.51+.49*smooth(.035,.22,Math.abs(x-treeX))) * (1-.68*y);
    const size = (.36 + dots()**5 * 1.13) * clamp(h / 800, .78, 1.26);
    ctx.fillStyle = i%6 ? '#b3defa' : '#ffe5c4';
    ctx.globalAlpha = lum * fall;
    ctx.fillRect(x*w, y*h, size, size);
    if (i % 71 === 0) Night.mote(ctx, x*w, y*h, 6+dots()*11, i%3 ? [138,201,255] : Night.gold, fall*(lum+.13));
  }
  ctx.restore();

  // Small serrated silhouettes dissolve into haze at the far bank. Keep the
  // foreground below this line clear, so the walking deer stay on open snow.
  for (let layer = 0; layer < 2; layer++) {
    const count = Math.ceil(w / (layer ? 3.8 : 2.8));
    for (let i = 0; i < count; i++) {
      const u = random(), x = u * w;
      const bank = .714 + .021 * Math.sin(u * 3.4 - .6) - .028 * gaussian((u-.89)/.18);
      const grouping = (.3 + .7 * noiseAt(u*13, 68 + layer)) * (.42 + .58 * smooth(.09,.43,Math.abs(u-treeX)));
      const ht = (.007 + random() ** .65 * (layer ? .109 : .069) * grouping) * h;
      const y = (bank + layer * .013 + .007 * noiseAt(u * 17, 32 + layer)) * h;
      const half = ht * (.12 + random() * .088), lean = (random()-.5) * half * .51;
      const a = layer ? [5,19,27] : [16,37,47];
      ctx.fillStyle = rgba(a, (layer ? .72 : .58) + .18 * random());
      ctx.beginPath(); ctx.moveTo(x+lean, y-ht);
      for (let n=1; n<=6; n++) {
        const at=n/6;
        ctx.lineTo(x+lean*(1-at)+half*at*(.75+.35*random()),y-ht*(1-at));
        ctx.lineTo(x+lean*(1-at)+half*at*.48,y-ht*(1-at)-ht*.014);
      }
      for (let n=6; n>=1; n--) {
        const at=n/6;
        ctx.lineTo(x+lean*(1-at)-half*at*(.74+.40*random()),y-ht*(1-at));
        ctx.lineTo(x+lean*(1-at)-half*at*.46,y-ht*(1-at)-ht*.045);
      }
      ctx.closePath();ctx.fill();
    }
  }
  // A shallow veil drifts between the forest and the clearing, softening the
  // trunks at ground level while leaving the near snow sharply textured.
  for (const [x,y,wx,hy] of [[.12,.72,.25,.021],[.38,.738,.25,.017],[.64,.736,.21,.014],[.88,.706,.28,.022]]) {
    glow(ctx,w*x,h*y,w*wx,h*hy,[110,154,166],.18);
  }
  // Foreground wind lips: irregular snow ridges catch the grazing blue light.
  // The dark lee and broken bright windward edge suggest relief without outlines.
  const banks = [[-.09,.82,.27,.022],[.59,.783,.43,-.026],[.02,.939,.32,-.036],
    [.69,.873,.47,-.018],[.22,.995,.50,-.039],[.72,1.003,.39,-.054]];
  for (const [start, level, length, slope] of banks) {
    const phase = random()*30, bump=(level-.67)*.037;
    const ry = u => h*(level+u*slope + bump*(Math.sin(u*5+phase)*.58 + (noiseAt(u*4.8,phase)-.5)*.94));
    const grad = ctx.createLinearGradient(0,ry(.5)-h*.029,0,ry(.5)+h*.032);
    grad.addColorStop(0,'rgba(129,168,190,0)');grad.addColorStop(.53,'rgba(149,189,205,.09)');
    grad.addColorStop(.74,'rgba(13,34,52,.21)');grad.addColorStop(1,'rgba(23,51,66,0)');
    ctx.fillStyle=grad;ctx.beginPath();
    for(let i=0;i<=48;i++){const u=i/48;const x=w*(start+length*u),y=ry(u);
      if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    for(let i=48;i>=0;i--){const u=i/48;ctx.lineTo(w*(start+length*u),ry(u)+h*.024*Math.sin(Math.PI*u)**.77);}
    ctx.closePath();ctx.fill();
    for(let i=0;i<156;i++){
      const u=random(),x=w*(start+length*u),y=ry(u) + (random()-.4)*h*.0025;
      ctx.fillStyle=rgba([159,196,210],Math.sin(Math.PI*u)*(.045+.23*random()));
      ctx.fillRect(x,y,.65+random()**2*3.4,.38+random()*.44);
    }
  }
  // Crystalline islands recede in size; the ground-star particles move above them.
  for (let k=0; k<29; k++) {
    const x=random()*w, y=h*(.755+.25*random()), depth=clamp((y/h-.73)/.27);
    const extent=w*(.008+.033*random())*(.5+depth);
    const gold = Math.abs(x-cx) < tall*(.08+depth*.10);
    for (let j=0;j<26;j++){
      const px=x+(random()+random()-1)*extent,py=y+(random()+random()-1)*extent*.24;
      const size=(.25+depth*.32+1.05*random()**4)*clamp(h/720,.65,1.4);
      const pigment=gold?[233,212,176]:[176,207,226];
      ctx.fillStyle=rgba(pigment,.095+.60*random()**2);
      ctx.fillRect(px,py,size*1.65,size*.83);
      if(j===0&&k%4===0) Night.mote(ctx,px,py,3.5+depth*5,pigment,.42);
    }
  }
  glow(ctx, cx, base + h*.012, tall*.25, h*.022, Night.gold, .16);
}

