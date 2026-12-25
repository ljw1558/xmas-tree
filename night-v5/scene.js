'use strict';

function drawTopStar(ctx, x, y, r, brightness = 1, tint = Night.gold) {
  const { pearl, mote, glint, rgba } = Night;
  const gold = tint;
  ctx.save();
  ctx.globalAlpha = brightness;
  mote(ctx, x, y, r * 5.8, gold, brightness * 0.62);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  const stops = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      rr = i % 2 ? r * 0.38 : r;
    stops.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rgba(i % 2 ? gold : pearl, (i % 2 ? 0.62 : 0.96) * brightness);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(...stops[i]);
    ctx.lineTo(...stops[(i + 1) % 10]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  glint(ctx, x, y, r * 1.75, gold, 0.65 * brightness, 0.12);
  ctx.restore();
}

const keepsakeSprites = new Map();
function drawKeepsake(ctx, x, y, r, id, opacity = 1, tilt = 0) {
  let tile = keepsakeSprites.get(id);
  if (!tile) {
    tile = Night.layer();
    tile.width = tile.height = 112;
    const ink = tile.getContext('2d');
    ink.translate(56, 56);
    ink.scale(26, 26);
    paintLightKeepsake(ink, id);
    keepsakeSprites.set(id, tile);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = opacity;
  ctx.drawImage(tile, (-r * 56) / 26, (-r * 56) / 26, (r * 112) / 26, (r * 112) / 26);
  ctx.restore();
}
class SnowScene {
  constructor(background, tree, air) {
    this.background = background;
    this.landInk = background.getContext('2d');
    this.emptyForest = Night.layer();
    this.photon = new PhotonTree(tree);
    this.air = air;
    this.ctx = air.getContext('2d');
    this.veil = makeDustVeil();
    const rand = Night.random(31224);
    this.snow = Array.from({ length: 246 }, (_, i) => ({
      x: rand(),
      y: rand(),
      depth: rand() ** 1.55,
      phase: rand() * Night.tau,
      fog: i % 15 === 0,
    }));
    this.dust = Array.from({ length: 118 }, () => ({
      x: rand(),
      y: rand(),
      a: rand() * Night.tau,
      z: rand(),
      v: rand(),
    }));
    this.groundStars = makeGroundStars();
    this.streaks = Array.from({ length: 104 }, () => ({
      x: rand(),
      y: rand(),
      a: rand() * Night.tau,
      z: rand(),
      v: rand(),
    }));
  }
  resize(w, h, ratio = 1, center = 0.505) {
    this.box = Night.layout(w, h);
    this.box.cx = w * center;
    // Portrait screens need room for both forest paths beside the fully grown tree.
    this.box.xScale = Math.min(1, (w * 0.35) / (this.box.tall * this.photon.maxSkirt * 1.22 * 1.07));
    this.ratio = ratio;
    const pw = Math.max(1, Math.round(w * ratio)),
      ph = Math.max(1, Math.round(h * ratio));
    this.background.width = pw;
    this.background.height = ph;
    this.photon.resize(pw, ph);
    this.air.width = pw;
    this.air.height = ph;
    this.emptyForest.width = pw;
    this.emptyForest.height = ph;
    paintSnowfield(this.emptyForest, this.box);
    this.landInk.drawImage(this.emptyForest, 0, 0);
  }
  deer(t, view) {
    const { landInk: ctx, box, emptyForest } = this;
    // Leave the whole tree silhouette clear, including the width of a turning deer.
    const width = emptyForest.width, height = emptyForest.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const camera = view.camera;
    const zoom = 1 + 0.88 * (camera?.weight || 0);
    const horizon = snowHorizon(view);
    const dx = (box.w - box.w * zoom) * (0.5 + 0.13 * Math.sin(camera?.yaw || 0));
    const dy = Night.clamp(horizon - box.h * 0.73 * zoom, box.h * (1 - zoom), 0);
    // The earth and the entire sky now move even in the opening view.
    ctx.drawImage(emptyForest, dx*this.ratio, dy*this.ratio, width*zoom, height*zoom);
    ctx.setTransform(width / box.w, 0, 0, height / box.h, 0, 0);
    drawHerd(ctx, box, view, t, zoom, dy, this.photon.maxSkirt);
    ctx.restore();
  }
  snowfall(time, motion) {
    const {
      ctx,
      box: { w, h },
    } = this;
    const t = time * (0.3 + 0.7 * motion);
    for (const flake of this.snow) {
      const d = flake.depth;
      const y = (((flake.y + t * (0.007 + d * 0.025)) % 1.06) - 0.026) * h;
      const x =
        (((flake.x + t * (0.0018 + d * 0.0055) + Math.sin(t * 0.37 + flake.phase) * (0.002 + d * 0.005)) %
          1.05) -
          0.021) *
        w;
      const size = (0.25 + 1.12 * d * d) * Night.clamp(h / 820, 0.74, 1.3);
      if (flake.fog) {
        Night.mote(ctx, x, y, 5 + d * 11, [180, 201, 206], 0.19 + d * 0.11);
        continue;
      }
      ctx.fillStyle = Night.rgba(
        [201, 217, 220],
        (0.15 + 0.35 * d) * (0.86 + 0.14 * Math.sin(t + flake.phase))
      );
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.74, size, 0.37, 0, Night.tau);
      ctx.fill();
    }
  }
  reflection(s, view) {
    const { ctx } = this, { cx, base, tall, h } = view;
    const lit = (1 - (view.camera?.dive || 0)) * (0.66 + 0.34 * s.growth) * (1 - 0.72 * (s.scatter || 0));
    const clock = ceremonyClock(s.growth), camera = view.camera;
    if (lit < .001) return;
    const gather = Night.smooth(0, 0.155, clock) * (1 - Night.smooth(0.19, 0.46, clock));
    const rotation = camera?.yaw || 0, cs = Math.cos(rotation), sn = Math.sin(rotation);
    const lastColor = Night.palette[s.drops.at(-1)?.color]?.rgb || Night.gold;
    const burn = lit * (0.13 + gather * 0.33);
    Night.glow(ctx, cx, base + tall * 0.027, tall * (0.39 - gather * 0.12), h * 0.042, Night.gold, burn);
    Night.glow(ctx, cx + tall * 0.067, base + tall * 0.085, tall * 0.27, h * 0.029, lastColor, burn * 0.63);
    Night.glow(ctx, cx - tall * 0.109, base + tall * 0.146, tall * 0.37, h * 0.035, lastColor, burn * 0.31);
    const scale = Night.clamp(tall / 590, 0.72, 1.55);
    const time = s.time * s.motion;
    for (const d of this.groundStars) {
      const side = d.x * cs + d.z * sn;
      const forward = d.z * cs - d.x * sn;
      const depth = Night.clamp((forward + 1.1) / 2.2);
      const near = 1 + (camera?.weight || 0) * depth * depth * 1.05;
      const pull = 1 - gather * (0.4 + 0.40 * d.size);
      const x = cx + side * tall * (0.60 + 0.31 * depth) * pull * near;
      const y = base + tall * (0.035 + forward * (0.050 + 0.092 * depth) * pull) * near;
      if (x < -25 || x > view.w + 25 || y < -25 || y > h + 25) continue;
      const pulse = 0.7 + 0.3 * Math.sin(time * (0.51 + 0.44 * d.size) + d.phase);
      const size = (2.0 + 3.7 * depth * depth + 6.7 * d.size ** 5) * scale * near;
      const deposit = s.drops.length ? s.drops[d.group % s.drops.length] : null;
      const tint = d.ink < 0.35 && deposit ? Night.palette[deposit.color].rgb
        : d.ink > 0.68 ? Night.pearl : Night.gold;
      // A color lands locally first, before becoming part of the snow's reflection.
      const ink = deposit && s.time - deposit.time < 0.35 ? Night.gold : tint;
      Night.mote(ctx, x, y, size, ink, lit * pulse * (0.37 + 0.57 * d.size));
      // A few pinpricks reflect just beneath themselves in the compressed snow plane.
      if (depth > 0.53 && d.size > 0.83)
        Night.mote(ctx, x, y + size * 0.31, size * 0.53, ink, lit * pulse * 0.30);
      if (d.glint && pulse > 0.84)
        Night.glint(ctx, x, y, scale * (2.4 + depth * 4.3), ink, lit * (pulse - 0.76) * 2.8, d.phase * 0.12);
    }
  }
  lightItem(id, x, y, t, near, scale = 1, alpha = 1) {
    const { ctx } = this,
      spec = Night.byKind.get(id),
      rgb = spec.rgb;
    if (id === 'crown') {
      drawTopStar(ctx, x, y, (10 + near * 2) * scale, alpha);
      return;
    }
    if (Night.ornamentKinds.has(id)) {
      drawKeepsake(
        ctx,
        x,
        y,
        (11.2 + near * 2.0) * scale,
        id,
        alpha * 0.98,
        Math.sin(t * 0.77 + id.length) * 0.12
      );
      return;
    }
    Night.mote(ctx, x, y, (35 + near * 26) * scale, rgb, (0.51 + near * 0.3) * alpha);
    Night.mote(ctx, x, y, (10.5 + near * 6) * scale, rgb, alpha);
    Night.glint(
      ctx,
      x,
      y,
      (6.4 + near * 5 + 0.95 * Math.sin(t * 1.5 + id.length)) * scale,
      rgb,
      alpha * 0.9,
      0.27
    );
  }
  flurry(m, time, focus, carried = false) {
    if (!m.visible && !carried) return;
    const magnet = carried ? 1 : m.focus || 0;
    const follow = carried ? 1 : magnet * 0.77;
    const x = focus ? Night.mix(m.x, focus.x, follow) : m.x;
    const y = focus ? Night.mix(m.y, focus.y, follow) : m.y;
    const root = m.width * Math.min(1.25, Math.sqrt(m.depth));
    const length = root * (1 - magnet * 0.57);
    const width = Math.max(15, m.height * (0.39 - magnet * 0.12));
    const widthEase = 0.86 + Math.sin(time * 0.81 + m.wind) * 0.14;
    const strength = carried ? 1 : m.alpha * (0.94 + magnet * 0.24);
    const halo = Night.clamp(root * .23, 13, 32) * (1 + magnet * .22);
    Night.glow(this.ctx, x, y, halo * 1.23, halo, m.ink, strength * .39);
    Night.mote(this.ctx, x, y, halo * .92, m.ink, strength * .98);
    // Only the selectable stars have a vivid satellite cluster.
    for (let i=0; i<17; i++) {
      const grain=this.streaks[(i*7+m.grainSeed)%this.streaks.length];
      const a=grain.a + time*.28, r=halo*(.34+.92*grain.z);
      const px=x + r*Math.cos(a), py=y + r*Math.sin(a)*.87;
      Night.mote(this.ctx,px,py,2.5+grain.x*6.8,m.ink,strength*(.43+.49*grain.v));
    }
    cometGrains(this.ctx, x, y, m.rotation, length, width * widthEase, m.ink, strength, time * 0.44,
      this.streaks, m.grainSeed % this.streaks.length);
  }
  meteor(m, t, near, unit) {
    if (!m.visible) return;
    const { ctx } = this,
      rgb = m.spec.rgb,
      scale = unit * m.depth * (near ? 1.16 : 1);
    const alpha = m.alpha * (m.group === 'star' ? 1 : 0.64 + 0.3 * m.depth);
    if (m.anchor) {
      if (m.group === 'light') {
        const breathing = 0.84 + 0.16 * Math.sin(t * 0.9 + m.order);
        Night.glint(ctx, m.x, m.y, (near ? 16 : 11.5) * scale, rgb, 0.91, 0.21 + m.order * 0.13);
        Night.glow(
          ctx,
          m.x,
          m.y,
          (near ? 25 : 16) * scale,
          (near ? 22 : 13) * scale,
          rgb,
          (near ? 0.36 : 0.21) * breathing
        );
        for (let j = 0; j < 5; j++) {
          const v = this.dust[(m.order * 13 + j * 11) % this.dust.length];
          const a = v.a + t * 0.065,
            rad = (9 + v.z * 15) * scale;
          Night.mote(
            ctx,
            m.x + Math.cos(a) * rad,
            m.y + Math.sin(a) * rad * 0.69,
            2.8 * scale,
            rgb,
            0.64 * breathing
          );
        }
      }
    } else {
      const length = (m.group === 'ornament' ? 45 : 62) * scale;
      for (let j = 0; j < 22; j++) {
        const v = this.dust[(j * 17 + Math.floor(m.wind * 13)) % this.dust.length],
          u = (v.x + t * 0.19) % 1;
        const side = (v.y - 0.5) * (5 + u * 21) * scale;
        Night.mote(
          ctx,
          m.x + length * u * 0.18 + side,
          m.y - length * u,
          (2.1 + v.z * 4.3) * scale,
          rgb,
          alpha * (1 - u) * (0.42 + 0.55 * v.v)
        );
      }
    }
    this.lightItem(
      m.kind,
      m.x,
      m.y,
      t,
      near ? 1 : 0,
      scale * (m.anchor && m.group === 'light' ? 1.23 : 1),
      alpha
    );
    if (near) {
      Night.mote(ctx, m.x, m.y, 47 * scale, rgb, 0.35);
      for (let i = 0; i < 6; i++) {
        const a = t * 0.9 + (i * Night.tau) / 6,
          rad = (12 + 1.5 * Math.sin(t * 2.2)) * scale;
        Night.mote(ctx, m.x + Math.cos(a) * rad, m.y + Math.sin(a) * rad, 2.7 * scale, rgb, 0.79);
      }
    }
  }
  rain(s, d) {
    const age = s.time - d.time;
    if (age < 0 || age > 2.8) return;
    const { box: { w, h, cx, top, tall }, ctx } = this;
    const rgb = Night.palette[d.color].rgb;
    const x = cx + (d.side || 0) * tall * 0.135;
    const y = top + d.y * tall;
    const fromX = d.from.x * w, fromY = d.from.y * h;
    const distance = Math.hypot(fromX - x, fromY - y);
    const flight = Night.clamp(distance / tall, 0.07, 0.55);
    const bend = Math.min(distance * 0.19, tall * 0.096);
    if (age < flight + 0.06) {
      const u = Night.clamp(age / flight);
      const handoff = Night.smooth(0, 0.12, u) * (1 - Night.smooth(0.75, 1, u));
      const atX = Night.mix(fromX, x, u);
      const atY = Night.mix(fromY, y, u) - Math.sin(Math.PI * u) * bend;
      const tangent = -Math.atan2(x - fromX, y - fromY - Math.cos(u * Math.PI) * bend * Math.PI);
      cometGrains(ctx, atX, atY, tangent, 36 + Math.min(68, distance * 0.24), 19, rgb, handoff,
        s.time, this.streaks, d.seed);
    }
    const landed = age - flight;
    if (landed < 0) return;
    const flash = Night.smooth(0, 0.10, landed) * (1 - Night.smooth(0.15, 0.67, landed));
    Night.mote(ctx, x, y, tall * 0.107, rgb, flash * 0.85);
    Night.glint(ctx, x, y, tall * 0.034, Night.pearl, flash * 0.91, 0.19);
    for (let i = 0; i < 78; i++) {
      const grain = this.streaks[(i + d.seed) % this.streaks.length];
      const t = (landed - grain.x * 0.40) / (1.04 + grain.z * 1.09);
      if (t <= 0 || t >= 1) continue;
      const up = i % 3 === 0;
      const span = up ? 0.079 + 0.53 * d.y : 0.14 + (1 - d.y) * 0.49;
      const level = Night.clamp(d.y + (up ? -1 : 1) * span * t, 0.06, 0.98);
      const a = (i % 3) * 0.37 + (d.side || 0) * 0.83 + t * (5.8 + 2.0 * grain.v);
      const radius = tall * (0.052 + 0.29 * level) * (1 + (grain.y - 0.4) * 0.28);
      const settle = Night.smooth(0.02, 0.34, t);
      const gx = Night.mix(x, cx + Math.sin(a) * radius, settle);
      const gy = Night.mix(y, top + level * tall + Math.cos(a) * radius * 0.23, settle);
      const v = (0.52 + grain.v * 0.68) * Night.smooth(0, 0.14, t) * (1 - Night.smooth(0.58, 1, t));
      Night.mote(ctx, gx, gy, 2.9 + grain.z ** 2 * 8.1, i % 7 === 0 ? Night.pearl : rgb, v);
      if (i % 15 === 0) Night.glint(ctx, gx, gy, 5.4, rgb, v * 0.78, -0.3);
    }
  }
  burst(s, fire) {
    drawSkyFire(this.ctx, this.box, s, fire);
  }
  draw(state) {
    this.box.spread = 0.91 + 0.31 * Night.smooth(0.045, 0.97, state.growth);
    const { box: b, state: s } = formationView(this.box, state);
    const ctx = this.ctx, { w, h, cx, top, tall } = b;
    const dt = Math.min(0.12, Math.max(0, s.time - (this.lastTime ?? s.time)));
    this.lastTime = s.time;
    this.skyClock = s.scatter>0 ? (this.skyClock || 0) + dt*s.motion : 0;
    s.skyTime=this.skyClock;
    s.flow=this.flow=WinterSky.advance(this.flow,s,dt);
    this.keepsakeScatter ??= s.scatter || 0;
    const pace = s.motion < 0.5 ? 22 : s.expanded ? 4.5 : 3.8;
    this.keepsakeScatter = Night.mix(this.keepsakeScatter, s.scatter || 0, 1 - Math.exp(-dt * pace));
    const px = this.air.width / w;
    ctx.setTransform(px, 0, 0, this.air.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    this.photon.render(b, s);
    if (!this.photon.gl || !this.photon.fireField) {
      ctx.globalCompositeOperation = 'lighter';
      for (const fire of s.fires) this.burst(s, fire);
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = this.photon.dustStrength(s) * 0.92;
    ctx.drawImage(this.veil, 0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.deer(s.time * (0.3 + 0.7 * s.motion), b);
    const landscape=this.landInk;
    landscape.save();
    landscape.setTransform(this.background.width/w,0,0,this.background.height/h,0,0);
    drawHorizon(landscape,b,s.scatter>0 ? {...s,scatter:s.scatter*.65} : s);
    if (s.crown) drawFestival(landscape, b, s, s.time - s.crown.time);
    traceSolstice(landscape,b,s,false);
    landscape.restore();
    this.reflection(s, b);
    const inside=b.camera?.inside || 0;
    if(inside>0) {
      landscape.save();
      landscape.setTransform(this.background.width/w,0,0,this.background.height/h,0,0);
      landscape.fillStyle=Night.rgba([6,12,28],inside*.95);
      landscape.fillRect(0,0,w,h);
      landscape.globalCompositeOperation='lighter';
      Night.glow(landscape,w*.51,h*.48,h*.74,h*.69,[93,105,186],inside*.18);
      landscape.restore();
    }
    if (s.scatter > 0.012) {
      const hue = Night.palette[s.drops.at(-1)?.color]?.rgb || Night.gold;
      Night.glow(ctx, w * 0.48, h * 0.44, w * 0.21, h * 0.085, hue, 0.030 * s.scatter);
      Night.glow(ctx, w * 0.49, h * 0.495, w * 0.07, h * 0.038, Night.pearl, 0.015 * s.scatter);
    }
    if(inside>0) drawLuminousCore(ctx,b,s,inside,!this.photon.gl);
    this.snowfall(s.time, s.motion);
    drawNearStars(ctx,b,s,this.photon.skyOrbits);
    if(s.flow) drawGatheredStars(ctx,b,s,this.streaks);
    ctx.globalCompositeOperation = 'lighter';
    s.drops.forEach((d) => this.rain(s, d));
    const growth = s.growth;
    drawCoronation(ctx, b, s, this.dust, !this.photon.gl);
    traceSolstice(ctx,b,s,true);
    drawSettledGarland(ctx, b, s, this.dust);
    releaseStarlight(ctx,b,s,this.dust);
    const tone = crownTones.find((v) => v.id === s.tone)?.rgb || Night.gold;
    const waitingForCrown = !s.crown && s.items.some((m) => m.group === 'tone');
    const starAlpha = (1 - (b.camera?.dive || 0)) * (1 - (s.scatter || 0)) * Math.max(
      .26 + .74*Night.smooth(.646,.76,growth),
      s.crown?.from ? 1-Night.smooth(0,.76,s.time-s.crown.time) : 0);
    const unit = Night.clamp(tall / 600, 0.74, 1.52);
    const flight=s.crown?.arrival && s.time<s.crown.time;
    if (waitingForCrown || flight) {
      // The hollow destination stays different from all four solid draggable stars.
      const drawn=s.held?.atSocket;
      const r=unit*(drawn?24:18);
      Night.mote(ctx,cx,top,r*3,tone,drawn ? .81 : .38);
      ctx.save();
      ctx.strokeStyle=Night.rgba(tone,drawn?1:.80);
      ctx.lineWidth=1.45*unit;
      ctx.beginPath();
      for(let i=0;i<10;i++) {
        const a=i*Math.PI/5-Math.PI/2;
        const distance=i%2?r*.43:r;
        ctx.lineTo(cx+Math.cos(a)*distance,top+Math.sin(a)*distance);
      }
      ctx.closePath();ctx.stroke();ctx.restore();
      Night.glint(ctx,cx,top,8*unit,tone,.72);
      if (flight) {
        const u=Night.clamp(1-(s.crown.time-s.time)/s.crown.arrival);
        const a=s.crown.from;
        for (let i=23;i>=0;i--) {
          const v=Night.smooth(0,1,u-i*.014);
          const xx=Night.mix(w*a.x,cx,v);
          const yy=Night.mix(h*a.y,top,v)-Math.sin(v*Math.PI)*tall*.041;
          if(!i) drawTopStar(ctx,xx,yy,unit*(18+5*v),1,tone);
          else if(v>0) Night.mote(ctx,xx,yy,(2+(24-i)*.54)*unit,tone,(1-i/24)*.68);
        }
      }
    } else if (s.crown) {
      drawTopStar(ctx,cx,top,(11.5 + 12.5 * growth)*unit,starAlpha,tone);
    }
    if (s.crown && s.growth > 0.84 && starAlpha > 0.1) {
      Night.mote(ctx, cx, top, (39 + 10 * Math.sin(s.time * 0.9)) * unit, tone, 0.36 * starAlpha);
    }
    // Keep the folded ribbon and metal faces legible over the emissive tree.
    ctx.globalCompositeOperation = 'source-over';
    const waveHeight = 1 - ceremonyRise(ceremonyClock(growth));
    const hush = Night.smooth(0.001, 0.069, growth) * (1 - Night.smooth(0.72, 0.87, growth));
    for (const [index, o] of s.ornaments.entries()) {
      const pt = projectCeremony(b, o.x, o.y, o.z, s.angle);
      const drift = Night.smooth(0.015 + o.y * 0.06, 0.52, this.keepsakeScatter);
      if (drift > 0.0001) {
        const breeze = Math.sin(drift * Math.PI * 0.66);
        pt.x += (0.7 * Math.sin(o.y * 23 + o.z * 9) + 0.3) * breeze * tall * 0.026;
        pt.y -= breeze * tall * (0.012 + o.y * 0.013);
        if (drift > 0.98) {
          if (index % 4 === 0) {
            const relic = keepsakeOrbit(b, o, s.time, s.angle);
            Night.mote(ctx, relic.x, relic.y, 4, Night.byKind.get(o.id).rgb, 0.12 * (s.scatter || 0));
          }
          continue;
        }
      }
      const age = s.time - (o.time ?? -20);
      if (age < 0) continue;
      const u = Night.clamp(age / (o.duration || 1));
      const settle = Night.smooth(0, 1, u);
      const hue = Night.byKind.get(o.id).rgb;
      if (o.from && u < 1) {
        const bend = Math.sin(Math.PI * u) * tall * s.motion;
        const sourceX = o.from.x * w, sourceY = o.from.y * h;
        const tangent = -Math.atan2(pt.x - sourceX, pt.y - sourceY);
        pt.x = Night.mix(sourceX, pt.x, settle) + bend * (o.arc || 0) * 0.18;
        pt.y = Night.mix(sourceY, pt.y, settle) - bend * 0.12;
        const trace = Math.sin(Math.PI * u) * (o.id === 'gift' ? 0.88 : 0.63);
        cometGrains(ctx, pt.x, pt.y, tangent, (31 + 17 * u) * unit, 13 * unit,
          hue, trace, s.time * 0.5, this.streaks, (index * 9) % this.streaks.length);
      }
      if (o.from && age < (o.duration || 1) + 0.80) {
        const contact = age - (o.duration || 1) * 0.80;
        const arrival = Night.smooth(0, 0.16, contact) * (1 - Night.smooth(0.20, 0.72, contact));
        for (let j = 0; j < 6; j++) {
          const a = index * 1.7 + Night.tau * j / 6;
          const spread = Night.clamp(contact * 37, 0, 18) * unit;
          Night.mote(ctx, pt.x + Math.cos(a) * spread, pt.y + Math.sin(a) * spread * 0.55,
            (4.7 - j * 0.34) * unit, hue, arrival * 0.64);
        }
      }
      const depth = Night.smooth(-0.23, 0.30, pt.z);
      const pickup = 1 - Night.smooth(0.018, 0.12, Math.abs(o.y - waveHeight));
      const lit = 1 - 0.64 * hush * (1 - Night.smooth(waveHeight - 0.035, waveHeight + 0.055, o.y));
      const opacity = (0.24 + 0.71 * depth + pickup * hush * 0.13) * Night.smooth(0.15, 0.91, u)
        * lit * (1 - drift) * (1 - (b.camera?.dive || 0));
      const radius = Night.clamp(this.box.tall * (o.id === 'starlet' ? .017 : o.id === 'gift' ? 0.0133 : 0.0094), 4.6, o.id==='starlet'?16.4:11.9);
      const magnify = (b.camera?.zoom || 1) ** 0.46;
      const size = radius * (0.66 + 0.46 * depth) * magnify;
      if (opacity > 0.14) {
        Night.mote(ctx, pt.x, pt.y - size * 0.51, 4.5 * size, hue, opacity * 0.28);
        if (o.id==='starlet') {
          drawTopStar(ctx,pt.x,pt.y,size,opacity, hue);
          continue;
        }
        drawKeepsake(ctx, pt.x, pt.y, size, o.id, opacity,
          Math.sin(s.time * 0.57 + o.y * 30) * 0.06 + 0.44 * pt.z);
      }
    }
    ctx.globalCompositeOperation = 'lighter';
    const scale = Night.clamp(tall / 530, 0.85, 1.22);
    for (const m of s.items) {
      if (m.group==='star' || m.group==='tone') {
        if (s.held?.id===m.id) continue;
        const target=m.group==='tone';
        const hover=s.hover===m.id;
        const ink=target ? m.spec.rgb : tone;
        const pulse=.5+.5*Math.sin(s.time*2.2+m.order*.83);
        const radius=(target ? 17 : 19)*unit*(hover ? 1.30 : 1+.035*pulse);
        const faint=target && s.held?.kind==='crown' ? .33 : 1;
        Night.glow(ctx,m.x,m.y,3*radius,2.95*radius,ink,(.18+.07*pulse)*faint);
        // A tiny corona marks the action light, even against the brightest tree.
        for(let i=0;i<12;i++){
          const a=i*2.39996+s.time*.34*s.motion;
          const r=radius*(1.14+.47*(i%3)/2+.13*Math.sin(i*7+s.time));
          Night.mote(ctx,m.x+r*Math.cos(a),m.y+r*Math.sin(a),(i%4===0?5:2.6)*unit,ink,
            faint*(.52+.34*Math.sin(a*4+s.time*1.35)));
        }
        drawTopStar(ctx,m.x,m.y,radius,faint,ink);
        if (hover) {
          ctx.strokeStyle=Night.rgba(ink,.84);
          ctx.lineWidth=1;
          ctx.beginPath();ctx.arc(m.x,m.y,radius*1.28,0,Night.tau);ctx.stroke();
        }
        continue;
      }
      if (m.group === 'light') {
        if (m.id !== s.held?.id) this.flurry(m, s.time, m.id === s.hover ? s.hoverPoint : null);
        continue;
      }
      if (m.id !== s.held?.id) this.meteor(m, s.time, m.id === s.hover, scale);
    }
    const focusCloud = s.items.find((m) => m.id === s.hover && m.group === 'light' && m.visible);
    if (!s.held && s.hoverPoint && focusCloud) {
      const lane = focusCloud,
        at = s.hoverPoint;
      Night.mote(ctx, at.x, at.y, 45 * scale, lane.ink, 0.3);
      for (let i = 0; i < 26; i++) {
        const d = this.dust[i],
          u = (d.y + s.time * 0.43) % 1,
          rad = (3 + 17 * (1 - u)) * scale;
        Night.mote(
          ctx,
          at.x + Math.cos(d.a + u * 0.7) * rad,
          at.y + Math.sin(d.a + u * 0.7) * rad,
          2.4 + d.z * 3,
          lane.ink,
          0.22 + 0.65 * u
        );
      }
    }
    for (const dot of s.trail) {
      const age = s.time - dot.time;
      if (age < 0 || age > 0.48) continue;
      Night.mote(
        ctx,
        dot.x + Math.sin(dot.phase + age * 5) * age * 8,
        dot.y + age * age * 28,
        (2.4 + dot.size * 3) * (1 - age / 0.49),
        dot.rgb,
        (1 - age / 0.49) * 0.82
      );
    }
    if (s.held) {
      const hld = s.held;
      const cloud = s.items.find((m) => m.group === 'light' && m.id === hld.id);
      if (cloud) this.flurry(cloud, s.time, hld, true);
      if (hld.kind === 'crown') drawTopStar(ctx, hld.x, hld.y, unit * 22.5, 1, tone);
      else this.lightItem(hld.kind, hld.x, hld.y, s.time, 1, scale * 1.25);
      if (skyStreams.some((v) => v.id === hld.kind)) {
        const ink = skyStreams.find((v) => v.id === hld.kind).ink;
        for (let i = 0; i < 28; i++) {
          const d = this.dust[i],
            a = d.a + s.time * (0.7 + d.z);
          const r = (3 + d.v * 17) * scale;
          Night.mote(
            ctx,
            hld.x + Math.cos(a) * r,
            hld.y + Math.sin(a) * r * 0.73,
            2.2 + d.z * 4,
            ink,
            0.68 + d.v * 0.29
          );
        }
      }
    } else if (s.charge) {
      const { x, y } = s.charge,
        pulse = 0.5 + 0.5 * Math.sin(s.time * 7);
      Night.mote(ctx, x, y, 26 + pulse * 12, Night.gold, 0.86);
      ctx.strokeStyle=Night.rgba(Night.gold,.92);
      ctx.lineWidth=1.6;
      ctx.beginPath();ctx.arc(x,y,23,-Math.PI*.5,Night.tau*(s.charge.progress||0)-Math.PI*.5);ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Night.tau) / 12 + s.time * 1.4,
          r = 6 + pulse * 4;
        Night.mote(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 2.6, Night.gold, 0.82);
      }
    } else if (s.hand) {
      const { x, y } = s.hand;
      Night.mote(ctx, x, y, s.hover ? 24 : 15, Night.pearl, 0.8);
      Night.glint(ctx, x, y, s.hover ? 7 : 4.5, Night.pearl, 0.7, 0.24);
    }
    if (s.palmCue) {
      const { x, y, progress } = s.palmCue, u = Night.clamp(progress || 0);
      const r = (12 + 5 * u) * unit;
      ctx.beginPath();
      ctx.strokeStyle = Night.rgba(Night.gold, 0.50 + 0.40 * u);
      ctx.lineWidth = 1.3 * unit;
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Night.tau * (0.12 + 0.88 * u));
      ctx.stroke();
      Night.mote(ctx, x, y, r * 2.2, Night.gold, 0.31 + u * 0.24);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  composite(ctx, w, h) {
    ctx.drawImage(this.background, 0, 0, w, h);
    ctx.drawImage(this.photon.output, 0, 0, w, h);
    ctx.drawImage(this.air, 0, 0, w, h);
  }
}


// Accents follow the world-space centres of the three inner shells. The
// projecting point is allowed to leave the frame as the camera passes it.
function drawLuminousCore(ctx,b,s,inside,fallback) {
  const {smooth,glow,glint,mote,pearl,gold}=Night;
  const {seconds}=b.camera;
  const cs=Math.cos(s.angle),sn=Math.sin(s.angle);
  const pink=[255,140,173], ice=[190,218,255];
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  for(const [x,y,z,at,tone] of [[-.046,.612,-.073,2.42,gold],[.052,.365,.019,3.27,pink],[-.043,.166,-.039,4.09,ice]]) {
    const time=seconds-at;
    if(time<-.38||time>1.25)continue;
    const p=throughCanopy(b,{x:b.cx,y:b.top+y*b.tall},x*cs+z*sn,y,z*cs-x*sn);
    if(!p.visibility)continue;
    // Without a WebGL context use fewer samples of the same spherical
    // trajectories. Perspective and the burst times still follow the lens.
    if(fallback && time>0) {
      const exposure=inside*smooth(0,.105,time)*(1-smooth(.62,1.25,time));
      for(let j=0;j<64;j++) {
        const h=1-(j+.5)/32, a=j*2.399963+at, seed=Math.sin(17.77*j+at);
        const radial=Math.sqrt(1-h*h), vx=Math.cos(a)*radial, vz=Math.sin(a)*radial;
        for(let k=0;k<14;k++) {
          const lag=k/14, age=time-lag*Math.min(.39,.69*time)-.035*(seed+1);
          if(age<=0)continue;
          const r=(.125+.027*seed)*(1-Math.exp(-3.34*age));
          const xx=x+vx*r, zz=z+vz*r, yy=y+h*r+.052*age*age;
          const ember=throughCanopy(b,{x:b.cx,y:b.top+yy*b.tall},xx*cs+zz*sn,yy,zz*cs-xx*sn);
          if(!ember.visibility || ember.x<0||ember.y<0||ember.x>b.w||ember.y>b.h)continue;
          const scale=Night.clamp(.31/ember.distance,.82,4);
          mote(ctx,ember.x,ember.y,(k===0?11:4)*scale,k===0?pearl:tone,exposure*(1-lag)*ember.visibility);
        }
      }
    }
    const k=inside*p.visibility*smooth(-.38,.02,time)*(1-smooth(.0,.64,time));
    const size=b.h*Night.clamp(.038/p.distance,.08,.25);
    const pulse=smooth(-.08,.04,time)*(1-smooth(.04,.32,time));
    glow(ctx,p.x,p.y,size*1.5,size,tone,k*.45);
    glow(ctx,p.x,p.y,size*(.73+1.42*pulse),size*.014,pearl,k*.78);
    mote(ctx,p.x,p.y,size*(.34+.86*pulse),tone,k);
    glint(ctx,p.x,p.y,size*(.13+.38*pulse),pearl,k,.14);
  }
  ctx.restore();
}


// A short-lived, coloured foreground spray makes the release legible even
// over an empty patch of sky. Use the same pigments the player chose.
function drawGatheredStars(ctx,b,s,seeds) {
  const f=s.flow, {smooth,mix,glint,mote,pearl,gold,glow}=Night;
  const intensity=(f.power+f.wave*.68)*smooth(.28,.86,s.scatter);
  if(intensity<.006)return;
  const span=Math.min(b.w*1.12,b.h);
  const scale=Night.clamp(span/810,.54,1.68);
  const tint=s.drops.length ? s.drops.map(d=>Night.palette[d.color].rgb) : [gold];
  const flight=f.held?0:1-Math.exp(-f.age*4.8);
  const flash=f.held?0:f.wave*(1-smooth(.08,.51,f.age));
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  const hot=.44*f.power+.41*flash;
  glow(ctx,f.x,f.y,span*.153,span*.092,tint[0],hot*.72);
  glow(ctx,f.x,f.y,span*(.091+.19*flash),scale*2.6,pearl,hot);
  mote(ctx,f.x,f.y,scale*(44+flash*95),tint.at(-1),hot);
  glint(ctx,f.x,f.y,scale*(23+flash*48),pearl,hot,.14);
  for(let i=0;i<seeds.length;i++) {
    const v=seeds[i];
    const ink=i%5?tint[i%tint.length]:pearl;
    const a=v.a+1.38*s.skyTime*(1+v.z*.62);
    const direction=v.a+.56*flight;
    const speed=(.08+.36*v.z)*s.motion;
    for(let k=0;k<5;k++) {
      const delay=k*.025, q=flight>0?Math.max(0,flight-delay):0;
      const r=span*(.002+v.v*v.v*.080+delay*.069);
      const x=f.x+r*Math.cos(a+delay*4.8)+span*speed*q*Math.cos(direction);
      const y=f.y+r*(.67*Math.sin(a+delay*4.8)-.37*Math.cos(a+delay*4.8))+span*speed*q*(Math.sin(direction)+.135*q);
      const light=intensity*(.74-.135*k)*(.35+.74*v.x);
      mote(ctx,x,y,(2.2+v.y**3*8.8)*scale,ink,light);
      if(!k && v.y>.83)glint(ctx,x,y,(5+8*v.z)*scale,ink,light,.21);
    }
  }
  ctx.restore();
}
