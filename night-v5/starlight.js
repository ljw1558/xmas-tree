'use strict';

function makeStarRain() {
  const r = Night.random(84229);
  const points = new Float32Array(13200 * 8);
  for (let i = 0; i < points.length; i += 8) {
    points[i] = r();
    points[i + 1] = (r() - 0.5) * 0.095;
    points[i + 2] = r();
    points[i + 3] = 0.017 + 0.048 * r() ** 1.8;
    for (let j = 4; j < 8; j++) points[i + j] = r();
  }
  return points;
}
const fallingDustVertex = `
  float grain=aFlair.x, depth=aFlair.y, spark=aFlair.z;
  float wind=uTime*(.09+.91*uMotion);
  float f=fract(aPose.z+wind*aPose.w), yy=-.055+.985*f;
  float xx=fract(1.+aPose.x+f*aPose.y*2.+(.009+.021*depth)*sin(f*6.1+grain*8.)+.004*cos(f*15.+depth*9.));
  float section=clamp((yy*uView.y-uBox.y)/uBox.z,0.,1.);
  float gap=(.019+.323*section)*uBox.z;
  float clear=mix(1.,smoothstep(gap,gap+.103*uBox.z,abs(xx*uView.x-uBox.x)),smoothstep(-.04,.04,(yy*uView.y-uBox.y)/uBox.z));
  float pockets=.5+.25*sin(xx*17.1+yy*5.8+wind*.074)+.25*cos(yy*18.4-xx*6.3-wind*.091);
  float density=mix(.17,1.,smoothstep(.30,.76,pockets+.13*sin(xx*31.+yy*35.)));
  float gate=smoothstep(0.,.10,f)*(1.-smoothstep(.77,.99,f))*clear;
  float flick=.65+.35*pow(.5+.5*sin(wind*(.75+depth)+grain*32.),4.);
  vec3 ice=mix(vec3(.63,.75,.88),vec3(.85,.90,.94),aFlair.w);
  vec3 hue=mix(ice,vec3(.91,.78,.59),smoothstep(.68,.95,grain));
  float size=1.3+depth*depth*3.+pow(spark,30.)*6.8+pow(spark,175.)*9.;
  float light=gate*density*flick*(.26+.52*depth*depth+.65*pow(spark,16.))*uDust;
  gl_Position=vec4(xx*2.-1.,1.-2.*yy,0.,1.);
  gl_PointSize=clamp(size*clamp(uBox.z/615.,.7,1.6)*uPixel,1.,37.);
  vHue=hue;vLight=light;vFlare=step(.994,spark);return;
`;
const spiralVertex = `
  float rise=aPose.z, y=1.-rise, tick=uRise;
  float delta=tick-rise, written=smoothstep(-.006,.026,delta), crest=smoothstep(-.008,.008,delta)*exp(-pow(abs(delta)/.061,2.))*(1.-smoothstep(.75,.90,uGrowth));
  float ribbon=written*exp(-max(0.,delta)*2.85)*(1.-smoothstep(.79,.98,uGrowth));
  float life=smoothstep(.018,.12,uClock)*(1.-uScatter);
  float tube=(aFlair.x+aFlair.z-1.)*(.035+.064*crest);
  float a=rise*19.2+.92+.19*sin(rise*7.1)+aPose.y*1.6+tube;
  float ribbonAge=smoothstep(.0,.32,delta);
  float plait=sin(rise*50.+aFlair.x*3.2+uTime*.91*uMotion);
  float wind=(aFlair.y-.5)*.021*sqrt(y)*sin(rise*21.+uTime*.31);
  tube+=wind+.011*plait*sqrt(y)*(.4+.6*ribbonAge);
  float rad=(.369*pow(y,.958)+.006*smoothstep(0.,.13,y))*(1.+tube*1.4);
  float dx=cos(a)*uTurn.x+sin(a)*uTurn.y, dz=sin(a)*uTurn.x-cos(a)*uTurn.y;
  float back=step(dz,0.);
  if(abs(back-(uField>3.5?0.:1.))>.5 || life<.001 || delta<-.11){
    gl_Position=vec4(3.,3.,0.,1.);gl_PointSize=1.;vLight=0.;vHue=vec3(0.);vFlare=0.;return;
  }
  vec2 px=vec2(uBox.x+dx*rad*uBox.z*uWidthScale,
    uBox.y+(y+dz*rad*(uPitch+.11)+tube*.36*sqrt(y)+.006*sqrt(y)*sin(a*3.+aFlair.y*1.2))*uBox.z);
  vec2 eye=vec2(uBox.x,uBox.y+uBox.z*uLens.y);
  px=eye+(px-eye)/(1.-dz*rad*uLens.x);
  vec2 focus=canopyView(px,vec3(dx*rad,y+tube*.36*sqrt(y)+.006*sqrt(y)*sin(a*3.+aFlair.y*1.2),dz*rad));
  gl_Position=vec4(px.x/uView.x*2.-1.,1.-px.y/uView.y*2.,0.,1.);
  vec3 champagne=mix(vec3(1.,.62,.27),vec3(1.,.95,.79),aFlair.y);
  vec4 soft=texture2D(uPigments,vec2(y,1./6.)), jewel=texture2D(uPigments,vec2(y,.5));
  float berry=texture2D(uPigments,vec2(y,5./6.)).r;
  float total=dot(soft+jewel,vec4(1.))+berry;
  vec3 ink=pigmentAt(soft,jewel,berry,fract(aFlair.w+rise*.39)*total);
  vHue=mix(champagne,ink,(.04+.27*step(.73,aFlair.x))*smoothstep(.0,.14,total));
  vHue=mix(vHue,vec3(1.,.98,.89),.47*crest);
  float flick=.70+.30*pow(.5+.5*sin(uTime*2.1+rise*95.+aFlair.y*9.),2.);
  float gaps=.52+.48*pow(.5+.5*sin(rise*69.+aFlair.x*1.7),2.);
  vLight=life*(1.-.72*back)*flick*(written*(.39+.64*aFlair.x)*gaps+ribbon*(.21+.47*aFlair.y)+crest*(.31+.66*aFlair.y));
  float size=1.2+2.3*aFlair.y+pow(aFlair.z,17.)*8.+ribbon*(.6+1.28*aFlair.y)+crest*(.95+4.1*pow(aFlair.y,7.));
  vLight*=focus.y*(1.-.28*uDive.w);
  gl_PointSize=clamp(size*focus.x*uPixel*clamp(uBox.z/600.,.76,1.65),1.,55.);
  vFlare=step(.972,aFlair.z);return;
`;
// A volume of stars, seen from within. Every destination belongs to a
// specific tree particle and stays stable as the user opens and closes the sky.
function galaxyPoint(box,a,b,c,d,time,angle) {
  const depth=b*b, t=time*.13, yaw=Math.sin(angle);
  let x=((a+d*.823)%1)*1.12-.06, y=(c*1.02-.06);
  x+=.025*Math.sin(y*10+1.7*Math.cos(x*8)+.16*t)+.024*depth*Math.sin(t+6*c+yaw);
  y+=.033*Math.cos(12*x+y*8+.095*t)+.024*depth*Math.cos(.75*t+a*8);
  return { x:box.w*x, y:box.h*y };
}
function keepsakeOrbit(box, ornament, time, angle) {
  const o = ornament;
  const orbit = galaxyPoint(box, Math.abs(o.x * 3) % 1, o.y, Math.abs(o.z * 4) % 1, o.y, time, angle);
  // The larger keepsakes orbit inside the edges of the visible field, in front of the dust.
  const x = box.w * 0.5 + (orbit.x - box.w * 0.5) * 0.76;
  const y = box.h * 0.51 + (orbit.y - box.h * 0.49) * 0.72;
  return { x, y };
}

function cometGrains(ctx, x, y, angle, length, width, rgb, alpha, t, grains, key) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // A narrow luminous head peels into widely spaced grains. The second branch
  // bends away so a cluster has its own silhouette when several pass nearby.
  Night.glow(ctx, -width * 0.08, -length * 0.27, width * 0.52, length * 0.63, rgb, alpha * 0.15);
  for (let i = 0; i < 48; i++) {
    const grain = grains[(i * 13 + key) % grains.length];
    const p = (grain.x + t * (0.31 + 0.15 * grain.v)) % 1;
    const envelope = (1 - p) ** 1.2;
    const braid = Math.sin(p * 4.1 + key * 0.19) * width * p * 0.46;
    const side = (i % 3 - 1) * braid + (grain.y - 0.50) * width * (0.14 + p * 0.92);
    const yy = -length * (0.024 + p);
    const radius = (2.0 + 5.5 * grain.z ** 2.7) * (0.7 + envelope * 0.41);
    const light = alpha * (0.25 + 0.75 * grain.v) * (0.18 + 0.76 * envelope);
    const ink = i % 7 === 0 ? Night.pearl : rgb;
    Night.mote(ctx, side, yy, radius, ink, light);
    if (i % 16 === 0 && p < 0.58)
      Night.glint(ctx, side, yy, 3.2 + grain.z * 3.1, ink, light * 0.83, 0.22);
  }
  Night.mote(ctx, 0, 0, width * 1.26, rgb, alpha * 0.40);
  Night.mote(ctx, 0, 0, 7 + width * 0.28, rgb, alpha);
  Night.glint(ctx, 0, 0, Math.max(5, width * 0.27), rgb, alpha * 0.84, 0.15);
  ctx.restore();
}

function drawSettledGarland(ctx, box, s, dust) {
  const opacity = Night.smooth(0.70, 0.96, s.growth) * (1 - Night.smooth(0.03, 0.34, s.scatter));
  if (opacity < 0.014) return;
  const warm = Night.gold;
  const tint = Night.palette[s.drops.at(-1)?.color]?.rgb || warm;
  const radiusAt = (y) => 0.023 + 0.315 * Math.pow(y, 1.02);
  const unit = Night.clamp(box.tall / 650, 0.74, 1.45);
  for (let i = 0; i < 321; i++) {
    const grain = dust[(i * 23) % dust.length];
    const y = 0.049 + (i / 321) * 0.9 + (grain.v - 0.47) * 0.008;
    const a = y * 25.3 + 0.34 * Math.sin(y * 8.9);
    const r = radiusAt(y) * (0.94 + 0.16 * grain.x);
    const p = projectCeremony(box, Math.sin(a) * r, y, Math.cos(a) * r, s.angle);
    const front = Night.smooth(-0.20, 0.22, p.z);
    const spacing = 0.46 + 0.54 * Math.sin(i * 0.235) ** 4;
    const twinkle = 0.72 + 0.28 * Math.sin(grain.a + s.time * s.motion * 1.7);
    const strength = opacity * (0.19 + front * 0.57) * spacing * twinkle;
    const hue = grain.x > 0.77 ? tint : warm;
    Night.mote(ctx, p.x, p.y, (2.15 + grain.z ** 2 * 4.5) * unit, hue, strength);
    if (i % 43 === 0 && front > 0.48)
      Night.glint(ctx, p.x, p.y, 4.9 * unit, Night.pearl, strength * 0.95, -0.16);
  }
}

// Both players persist eased growth. Recover elapsed ceremony time so every camera
// cue happens at the same point during creation, replay and a recipient's opening.
function ceremonyClock(growth) {
  if (growth <= 0 || growth >= 1) return Night.clamp(growth);
  return 0.5 - Math.sin(Math.asin(1 - 2 * growth) / 3);
}
function ceremonyRise(time) {
  // A short gathering breath, an almost constant climb, a slow arrival at the star.
  const x = Night.clamp((time - 0.122) / 0.554);
  return x * x * (3 - 2 * x) * 0.54 + x * 0.46;
}
function formationView(box, state) {
  const t = ceremonyClock(state.growth) * 9;
  const { smooth, mix, clamp } = Night;
  if (state.motion < 0.5 || t <= 0 || t >= 9 || state.scatter > 0.01) return { box, state };
  const rise = ceremonyRise(t / 9);
  const approach = smooth(0, 1.24, t);
  const release = smooth(6.10, 7.61, t);
  const weight = approach * (1 - release);
  const breathe = smooth(6.70, 7.68, t) * (1 - smooth(7.68, 9, t));
  const close = 1.29 - 0.97 * smooth(1.45, 4.20, t) + 0.69 * smooth(4.12, 5.78, t);
  const zoom = 1 + weight * close - 0.072 * breathe;
  const tall = box.tall * zoom;
  // Rotate continuously in a single direction and return to the exact chosen face.
  const orbit = 0.18 * approach + 0.59 * smooth(0.6, 6.2, t) + 0.23 * smooth(4.3, 8.88, t);
  const yaw = -Night.tau * orbit, angle = state.angle + yaw;
  const headY = 1 - rise;
  const lens = weight * mix(0.80, 0.40, rise);
  const pitch = 0.105 + weight * mix(-0.265, 0.20, smooth(1.62, 5.34, t));
  const camera = { weight, yaw, rise, zoom, lens, pivot: headY };
  const sample = spiralAt({ ...box, tall, pitch, camera }, rise, angle);
  const closeBias = 1 - smooth(1.45, 3.32, t);
  const panLimit = Math.max(0, (Math.abs(sample.x - box.cx) - box.w * 0.31));
  const pan = Math.sign(sample.x - box.cx) * Math.max(panLimit,
    Math.min(0.44 * box.w, Math.abs(sample.x - box.cx) * (0.13 + 0.40 * closeBias)));
  const cx = box.cx + weight * (-pan + box.w * 0.045 * Math.cos(rise * 6.4));
  const liftSky = smooth(4.33,5.63,t);
  const lead = mix(0.729, 0.415, smooth(1.03, 4.1, t)) + .064 * liftSky;
  const top = mix(box.top + box.tall * breathe * 0.032,
    box.h * lead - headY * tall - (sample.y - box.top - headY * tall) * 0.45, weight);
  // Move the eye through the near wall of the skirt. Coordinates are in
  // tree heights, +Y downward, +Z towards the viewer. Only blend lenses
  // when the complete silhouette is still in front of the near plane.
  const enter = smooth(1.03, 2.92, t), leave = smooth(4.12, 5.84, t);
  const dive = smooth(.88, 1.94, t) * (1 - smooth(4.99, 5.84, t));
  const inside = smooth(1.60, 2.69, t) * (1 - smooth(4.08, 5.29, t));
  const tilt = 1.40 * smooth(1.77, 3.16, t) * (1 - smooth(4.06, 5.33, t));
  const cy = mix(headY, .934 - .62 * smooth(2.08, 4.96, t), dive);
  const cz = .875 - .837 * enter + .87 * leave;
  const focal = box.h * mix(1.13, .73, inside);
  const aim = .49 + .222 * (1 - smooth(1.76,2.53,t));
  Object.assign(camera, {dive, inside, aim, cy, cz, focal, cs:Math.cos(tilt), sn:Math.sin(tilt), seconds:t});
  return { box: { ...box, cx, top, tall, base: top + tall, pitch, camera }, state: { ...state, angle } };
}

// Perspective is centered at the band the camera is tracking. Resting views use
// the established projection so saved trees, hit targets and export framing agree.
// Same near clipping and pinhole projection as canopyView in the vertex shader.
function throughCanopy(b, p, x, y, z) {
  const c = b.camera;
  if (!c?.dive) return p;
  const dy = y - c.cy, dz = c.cz - z;
  const distance = dz * c.cs - dy * c.sn;
  const scale = c.focal / Math.max(.014, distance);
  p.visibility = Night.smooth(.014, .063, distance);
  p.distance = distance;
  p.x = Night.mix(p.x, b.w * .5 + x * scale, c.dive);
  p.y = Night.mix(p.y, b.h * c.aim + (dy * c.cs + dz * c.sn) * scale, c.dive);
  return p;
}
function projectCeremony(box, x, y, z, angle) {
  const cs = Math.cos(angle), sn = Math.sin(angle), spread = box.spread || 1;
  const depth = (z * cs - x * sn) * spread;
  const p = {
    x: box.cx + (x * cs + z * sn) * spread * (box.xScale || 1) * box.tall * (1 + depth * 0.12),
    y: box.top + (y + depth * (box.pitch ?? 0.105)) * box.tall,
    z: depth,
  };
  if (box.camera) {
    const factor = 1 / (1 - p.z * box.camera.lens);
    const eyeY = box.top + box.tall * box.camera.pivot;
    p.x = box.cx + (p.x - box.cx) * factor;
    p.y = eyeY + (p.y - eyeY) * factor;
  }
  return throughCanopy(box, p, (x * cs + z * sn) * spread, y, depth);
}

function makeGroundStars() {
  const r = Night.random(126171);
  const dust = [];
  // Elliptical islands in a shallow plane, separated by patches of unlit snow.
  for (let i = 0; i < 31; i++) {
    const a = r() * Night.tau, radius = 0.19 + 0.89 * Math.sqrt(r());
    const cx = Math.cos(a) * radius, cz = Math.sin(a) * radius;
    const sx = 0.04 + 0.27 * r(), sz = 0.035 + r() * 0.19;
    const count = 6 + Math.floor(r() * 15);
    for (let j = 0; j < count; j++) {
      const x = cx + (r() + r() - 1) * sx;
      const z = cz + (r() + r() - 1) * sz;
      dust.push({ x, z, size: r(), phase: r() * Night.tau, glint: r() > 0.967, ink: r(), group: i });
    }
  }
  return dust.sort((a,b) => a.z - b.z);
}
const galaxyVertex = `
  float driftOut=0.;
  float layer=aFlair.y*aFlair.y;
  vec2 farSky=vec2(0.);
  float galacticDepth=0.;
  float tide=0.;
  if(uScatter>.0001){
    vec3 orbit=starPosition(aSky);
    farSky=orbit.xy;
    tide=bendSky(farSky,aFlair.x,aFlair.z);
    galacticDepth=orbit.z;
    float launch=.03+.17*aPose.w+.095*(1.-aPose.y);
    driftOut=smoothstep(launch,.76+.23*layer,uScatter);
    float lift=sin(driftOut*3.14159)*uMotion;
    vec2 radial=farSky-uCentre.xy;
    float sweepAngle=(1.-driftOut)*(.64+.95*aPose.w)*uMotion;
    vec2 wave=mat2(cos(sweepAngle),sin(sweepAngle),-sin(sweepAngle),cos(sweepAngle))*radial;
    vec2 flight=uCentre.xy+wave*(1.+.26*lift);
    vec2 start=mix(px/uView,uCentre.xy,lift*.43);
    px=uView*(mix(start,flight,driftOut)+lift*vec2((aFlair.w-.5)*.046,-.053*layer));
  }
`;
function drawDustFallback(ctx, b, s, points, amount) {
  if (amount < 0.012) return;
  const wind = s.time * (0.09 + 0.91 * s.motion),
    silver = [207, 224, 233],
    honey = [228, 199, 163];
  for (let i = 0; i < points.length; i += 48) {
    const grain = points[i + 4],
      depth = points[i + 5],
      spark = points[i + 6];
    const f = (points[i + 2] + wind * points[i + 3]) % 1,
      ny = -0.055 + 0.985 * f;
    const nx =
      (1 +
        points[i] +
        f * points[i + 1] * 2 +
        (0.009 + 0.021 * depth) * Math.sin(f * 6.1 + grain * 8) +
        0.004 * Math.cos(f * 15 + depth * 9)) %
      1;
    const x = nx * b.w,
      y = ny * b.h,
      gap = (0.019 + 0.323 * Night.clamp((y - b.top) / b.tall)) * b.tall;
    const clear = Night.mix(
      1,
      Night.smooth(gap, gap + 0.103 * b.tall, Math.abs(x - b.cx)),
      Night.smooth(-0.04, 0.04, (y - b.top) / b.tall)
    );
    const pockets =
      0.5 +
      0.25 * Math.sin(nx * 17.1 + ny * 5.8 + wind * 0.074) +
      0.25 * Math.cos(ny * 18.4 - nx * 6.3 - wind * 0.091);
    const a =
      Night.smooth(0, 0.1, f) *
      (1 - Night.smooth(0.77, 0.99, f)) *
      clear *
      amount *
      (0.17 + 0.83 * Night.smooth(0.3, 0.76, pockets));
    Night.mote(
      ctx,
      x,
      y,
      2 + depth * depth * 4 + spark ** 27 * 11,
      grain > 0.76 ? honey : silver,
      a * (0.29 + 0.47 * depth + 0.59 * spark ** 16)
    );
  }
}
function makeDustVeil() {
  const tile = Night.layer();
  tile.width = 920;
  tile.height = 490;
  const ctx = tile.getContext('2d'),
    r = Night.random(34581);
  const mist = [
    [153, 177, 196],
    [179, 153, 180],
    [187, 169, 137],
  ];
  for (let j = 0; j < 11; j++) {
    const x = r() * tile.width,
      y = r() * tile.height * 0.67;
    const rx = 68 + r() * 127,
      ry = 18 + r() * 45;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((r() - 0.5) * 0.86);
    Night.glow(ctx, 0, 0, rx, ry, mist[j % mist.length], 0.014 + r() * 0.025);
    ctx.restore();
  }
  return tile;
}
function spiralAt(b, rise, angle) {
  const y = 1 - rise,
    a = rise * 19.2 + 0.92 + 0.19 * Math.sin(rise * 7.1) - angle,
    rad = (0.369 * y ** 0.958 + 0.006 * Night.smooth(0, 0.13, y)) * b.tall;
  const depth = Math.sin(a);
  const distance = rad / b.tall * depth;
  const focus = b.camera?.pivot || 0;
  const k = 1 / (1 - distance * (b.camera?.lens || 0));
  const point = {
    x: b.cx + Math.cos(a) * rad * (b.xScale || 1) * k,
    y: b.top + (focus + (y - focus + distance * ((b.pitch ?? 0.105) + 0.11)) * k) * b.tall,
    depth,
  };
  return throughCanopy(b, point, Math.cos(a) * rad / b.tall, y, distance);
}
function drawCoronation(ctx, b, s, dust, fallback) {
  const g = s.growth,
    scatter = s.scatter || 0;
  if (g <= 0 || scatter > 0.995) return;
  const clock = ceremonyClock(g);
  const lift = ceremonyRise(clock),
    alive = 1 - scatter;
  const hue = crownTones.find((v) => v.id === s.tone)?.rgb || Night.gold;
  if (fallback) {
    const scale = Night.clamp(b.tall / 600, 0.76, 1.65);
    for (let j = 0; j < 2600; j++) {
      const rise = (j + 0.5) / 2600,
        delta = lift - rise;
      if (delta < -0.042) continue;
      const dot = dust[j % dust.length],
        pt = spiralAt(b, rise, s.angle + (dot.z - 0.5) * 0.095),
        crest = Math.exp(-((delta / 0.056) ** 2)) * (1 - Night.smooth(0.75, 0.90, g));
      if (pt.visibility === 0 || pt.x < -25 || pt.x > b.w + 25 || pt.y < -25 || pt.y > b.h + 25) continue;
      const tail = Math.exp(-Math.max(0, delta) * 2.85) * (1 - Night.smooth(0.79, 0.98, g));
      Night.mote(
        ctx,
        pt.x + (dot.x - 0.5) * b.tall * 0.010,
        pt.y + (dot.y - 0.5) * b.tall * 0.012,
        (2.2 + dot.z * 4.7 + tail * 2.7 + crest * (4 + 9 * dot.v ** 4)) * scale,
        j % 4 ? Night.gold : hue,
        (pt.depth < 0 ? 0.55 : 1.15) *
          alive *
          (0.48 + crest + tail * 0.75)
      );
    }
  }
  if (g >= 1) return;
  const baseGlow = (1 - (b.camera?.dive || 0)) * Night.smooth(0.001, 0.095, g) * (1 - Night.smooth(0.33, 0.66, g));
  if (baseGlow > 0.003) {
    Night.glow(ctx, b.cx, b.base, b.tall * (0.15 + 0.36 * lift), b.tall * 0.036, Night.gold, baseGlow * 0.67);
    for (let i = 0; i < 205; i++) {
      const d = dust[i % dust.length],
        a = i * 2.39996,
        rr = b.tall * (0.28 + 0.16 * Night.smooth(0.02, 0.18, g)) * (0.91 + d.z * 0.1);
      Night.mote(
        ctx,
        b.cx + Math.cos(a) * rr * (b.xScale || 1),
        b.base + Math.sin(a) * rr * 0.12 + (d.x - 0.5) * 5,
        2.8 + d.y * 5,
        Night.gold,
        baseGlow * (0.39 + 0.52 * d.v)
      );
    }
  }
  if (clock > 0.04 && clock < 0.725) {
    const p = spiralAt(b, lift, s.angle),
      a = (p.visibility ?? 1) * Night.smooth(0.04, 0.15, clock) * (1 - Night.smooth(0.665, 0.725, clock));
    Night.mote(ctx, p.x, p.y, b.tall * 0.12, hue, a * 0.75);
    Night.glint(ctx, p.x, p.y, b.tall * 0.027, Night.pearl, a * 0.88, 0.27);
    // A short spray sheds from the moving crest and settles into the newly lit band.
    for (let i = 0; i < 54; i++) {
      const d = dust[i], trail = Math.max(0, lift - d.y * 0.072);
      const tip = spiralAt(b, trail, s.angle);
      const arc = d.y * b.tall;
      const ink = s.drops.length ? Night.palette[s.drops[i % s.drops.length].color].rgb : hue;
      Night.mote(ctx, tip.x + Math.cos(d.a) * arc * 0.046, tip.y + d.v * arc * 0.036,
        (2.4 + d.z * 5.4) * Night.clamp(b.tall / 600, 0.76, 1.6), ink, a * (tip.visibility ?? 1) * (1 - 0.6 * d.y));
    }
  }
  const flash = Night.smooth(0.642, 0.681, clock) * (1 - Night.smooth(0.69, 0.81, clock));
  if (flash > 0.002) {
    Night.mote(ctx, b.cx, b.top, b.tall * 0.3, hue, flash * 0.85);
    Night.glint(ctx, b.cx, b.top, b.tall * 0.086, Night.pearl, flash * 0.94, 0.12);
  }
}

// Pearl-sized embers condense along the same space curve as the writing light.
// Draw the back of the strand on the landscape, the nearer half over the tree.
function traceSolstice(ctx, b, s, front) {
  if (!s.crown || s.growth <= 0 || s.scatter > .98) return;
  const { smooth, clamp, mix, gold, pearl, glow, mote, glint } = Night;
  const clock = ceremonyClock(s.growth), rise = ceremonyRise(clock);
  const live = smooth(.03,.12,clock) * (1 - smooth(.02,.60,s.scatter || 0));
  if (live < .002) return;
  const unit = clamp(b.tall / 650, .7, 1.9);
  const spark = [255,186,86], tip = [255,240,195];
  const hot = 1 - smooth(.65,.77,clock), count = b.w < 620 ? 365 : 580;
  const now = s.time * s.motion;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let j=0; j<count && j/count < rise; j++) {
    const u = j/count, y = 1-u;
    const focus = spiralAt(b,u,s.angle);
    if ((focus.depth > 0) !== front || focus.x < -30 || focus.x > b.w+30 || focus.y < -30 || focus.y > b.h+30) continue;
    const passing = hot * Math.exp(-(rise-u)*8.5);
    const arc = .5 + .5*Math.sin(j*329.71);
    const bead = j%9===0 ? 1 : 0;
    const bright = .48 + .52*Math.pow(.5+.5*Math.sin(now*2.1+30*u),2);
    const a = live * (focus.visibility ?? 1) * (front ? 1 : .41) * (.30+bright*.52+passing*.43);
    const curve = Math.sin(u*47+now*.72)*Math.sqrt(y);
    const x = focus.x + b.tall * curve * .004;
    const dy = b.tall*(.003*curve+(arc-.5)*.0015);
    const sz = 2.7 + 2*arc + passing*6;
    mote(ctx,x,focus.y+dy,unit*(sz+bead*5.4),j%3 ? spark : tip,a);
    if (j%2===0) mote(ctx,focus.x,focus.y-dy*2.4,unit*sz*1.17,tip,a*.76);
    if (bead && front) {
      const star = .5+.5*Math.sin(now*1.9+157*u);
      mote(ctx,x,focus.y+dy,unit*23,gold,a*(.32+.45*star));
      if (star>.75) glint(ctx,x,focus.y+dy,unit*(5+6*star),pearl,(star-.75)*a*3.4,.14);
    }
    if (passing>.01 && j%4===0)
      mote(ctx,focus.x,focus.y,unit*(24+42*passing),spark,passing*.34);
  }
  if (front && hot>.01) {
    for(let i=0;i<184;i++){
      const p=i/184;
      if(rise < p*.076)break;
      const d=spiralAt(b,rise-p*.076,s.angle);
      const weight=(d.visibility ?? 1)*hot*live*(1-p)*(.65+.35*smooth(-.5,.45,d.depth));
      const spin=p*16-now*1.65;
      mote(ctx,d.x,d.y,unit*(2.7+4.7*(1-p)),tip,weight*.67);
      if(i%2===0) {
        const offset=b.tall*.011*p;
        mote(ctx,d.x+offset*Math.cos(spin),d.y+offset*Math.sin(spin),unit*4.5,pearl,weight*.70);
        mote(ctx,d.x-offset*Math.cos(spin),d.y-offset*Math.sin(spin),unit*3.5,tip,weight*.80);
      }
    }
    const pt=spiralAt(b,rise,s.angle);
    const power=(pt.visibility ?? 1)*hot*live*(.62+.38*smooth(-.34,.12,pt.depth));
    const radius=b.tall*.079;
    const glitter=clamp(b.tall*.019,10,26);
    drawTopStar(ctx,pt.x,pt.y,glitter,power,tip);
    for(let i=0;i<3;i++){
      const delay=(i+1)*.008;
      const prev=spiralAt(b,Math.max(0,rise-delay),s.angle);
      const fade=(prev.visibility ?? 1)*power*(1-i*.26)*smooth(.01,.05,rise);
      mote(ctx,prev.x,prev.y,glitter*1.3,tip,fade);
      glint(ctx,prev.x,prev.y,glitter*.59,pearl,fade,.18);
    }
    glow(ctx,pt.x,pt.y,radius*2.2,radius*1.48,spark,power*.36);
    glow(ctx,pt.x,pt.y,radius*1.55,radius*.038,tip,power*.82);
    glint(ctx,pt.x,pt.y,radius*.52,tip,power*.90,-.39);
  }
  ctx.restore();
}

// Expanding wave of angular glints and suspended fragments when the star catches.
function releaseStarlight(ctx,b,s,dust) {
  if (!s.crown || s.scatter > .9) return;
  const {smooth,clamp,glint,glow,mote,pearl,gold}=Night;
  const tone=crownTones.find(x=>x.id===s.tone)?.rgb || gold;
  const t = s.time - s.crown.time, x=b.cx, y=b.top;
  const unit=clamp(b.tall/700,.62,1.72), alive = 1 - smooth(.014,.5,s.scatter||0);
  const burst=s.motion>.5 ? smooth(5.74,6.09,t)*(1-smooth(6.15,7.52,t)) : 0;
  const power=(smooth(.625,.68,ceremonyClock(s.growth))*.40+burst*.60)*alive;
  if(power<.002) return;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  const l = Math.min(b.h*.29,b.tall*(.102+burst*.13));
  glow(ctx,x,y,l*1.24,l,tone,power*.47);
  glow(ctx,x,y,Math.min(b.w*.48,l*2.4),l*.023,tone,power*.83);
  glint(ctx,x,y,l*.72,pearl,power*.98,0);
  glint(ctx,x,y,l*.46,tone,power*.69,Math.PI*.26);
  if(t>5.97 && t<10.4 && s.motion>.5){
    const n=b.w<650?240:515;
    for (let k=0;k<n;k++){
      const p=dust[k%dust.length],f=dust[(k*29+5)%dust.length];
      const age=t-5.97-.35*p.v, life=1.6+f.z*2.14;
      if(age<=0||age>=life)continue;
      const a=k*2.39996+.3*p.z, r=(.052+.39*f.y)*(1-Math.exp(-2.24*age));
      const xx=x + Math.cos(a)*r*b.tall*(b.xScale || 1);
      const yy=y + (Math.sin(a)*r*.74+.063*age**1.83)*b.tall;
      if(yy<0||yy>b.h||xx<0||xx>b.w)continue;
      const light = alive * smooth(0,.13,age)*(1-smooth(.42,1,age/life))*(.62+.38*Math.sin(age*7+p.a));
      const ink=k%5===0 ? pearl : k%3===0 ? tone : gold;
      mote(ctx, xx,yy,unit*(3+9*p.x**3),ink,light);
      if(k%29===0) glint(ctx,xx,yy,unit*8,ink,light,.25);
    }
  }
  ctx.restore();
}

// The luminous centre and bright foreground stars use the same projection as
// the photons. The halo compresses as the disc turns towards its edge.
function drawNearStars(ctx,b,s,cloud) {
  if(s.scatter<.09)return;
  const {w,h}=b;
  const {smooth,clamp,mix,pearl,gold,mote,glint,glow}=Night;
  const cam=WinterSky.view(b,s), pt={}, t=cam.t;
  const lift=smooth(.16,.92,s.scatter);
  const scale=clamp(Math.sqrt(w*h)/1140,.6,1.56);
  const x=mix(b.cx,w*cam.x,lift), y=mix(b.top+.37*b.tall,h*cam.y,lift);
  const hit=Math.sin(Math.PI*smooth(.08,.84,s.scatter))**4*s.motion;
  const blush=[255,170,155],pink=[247,197,225], milk=[255,240,222],ice=[177,209,255];
  const tint=s.drops.length?Night.palette[s.drops[0].color].rgb:pink;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(cam.roll*h,w*(1+cam.phone*.56)));
  const band=clamp(.56+1.74*cam.tilt,.8,1.45);
  const flare=lift*(.90+.10*Math.sin(t*1.61))+hit*.66;
  glow(ctx,0,0,348*scale,125*scale*band,tint,flare*.165);
  glow(ctx,0,0,195*scale,65*scale*band,blush,flare*.27);
  glow(ctx,0,0,78*scale,34*scale*band,gold,flare*.40);
  glow(ctx,0,0,34*scale,13*scale*band,milk,flare*.63);
  ctx.restore();
  glow(ctx,x,y,(97+hit*244)*scale,(1.2+hit*3)*scale,milk,flare*.69);
  mote(ctx,x,y,(47+hit*114)*scale,blush,flare);
  glint(ctx,x,y,(15+hit*54)*scale,milk,flare,.145);
  for(let i=0;i<224;i++){
    const j=4*(i*137+8);
    WinterSky.project(b,cam,cloud,j,pt);
    WinterSky.bend(b,s.flow,pt,i*.711%1,i*.634%1);
    const u=mix(b.cx,pt.x,lift),v=mix(b.top+b.tall*(i*.618%1),pt.y,lift);
    if(v<0||v>h*.78||u<0||u>w)continue;
    const ink=i%6===0?pearl:i%7===1?gold:i%4===1?ice:i%5===2?pink:tint;
    const gleam=(.5+.5*Math.cos(t*(.96+1.21*(i*.737%1))+i*32.3))**6;
    const fade=lift*(1-smooth(.61,.78,v/h))*(.27+.73*gleam);
    const radius=(4.7+11*(i*.374%1)**4)*scale*(1+.4*pt.depth);
    mote(ctx,u,v,radius*4.5,ink,fade*.59);
    mote(ctx,u,v,radius*1.15,pearl,fade);
    if(gleam>.22||i%8===0)glint(ctx,u,v,radius*(.69+gleam*.79),ink,fade,.14+.12*(i*.55%1));
  }
  ctx.restore();
}
