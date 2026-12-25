'use strict';

function createPhotonCloud() {
  const rand = Night.random(771209);
  // Scalloped layers of point light. Each tier overlaps its neighbours, with a
  // dense edge and a translucent core. No mesh, trunk or painted tree underneath.
  const points = new Float32Array(42400 * 8);
  const tiers = 12;
  const fuzz = () => rand() + rand() + rand() - 1.5;
  for (let i = 0; i < points.length; i += 8) {
    const tier = Math.min(tiers - 1, Math.floor(tiers * Math.pow(rand(), .63)));
    const height = (tier + .68) / tiers;
    const arms = 7 + Math.floor(tier * .64);
    const a = (Math.floor(rand() * arms) + fuzz() * .49) * Night.tau / arms + tier * 2.39996;
    const tip = Math.cos((a - tier * 2.39996) * arms);
    const u = 0.10 + .92 * Math.pow(rand(), .485);
    const crest = Math.sin(a * 3.0 + tier * 4.2);
    let y = height + (u - .70) * (.064 + .057 * height)
        - .028 * Math.sin(Math.PI * u) + .009 * crest + .009 * tip * u
        + fuzz() * (.017 + height * .011);
    let r = (.006 + .316 * Math.pow(height, .944)) * u * (1 + .058 * crest + .067 * tip);
    if (rand() < .24) {
      y = .008 + .97 * Math.pow(rand(), .575);
      r = (.006 + .29 * Math.pow(y, .96)) * Math.sqrt(rand());
    }
    if (y < .058) r *= .32 + .68 * Night.smooth(0,.058,y);
    points[i] = r * Math.cos(a);
    points[i + 1] = Night.clamp(y, 0.005, 1.008);
    points[i + 2] = r * Math.sin(a);
    points[i + 3] = rand();
    points[i + 4] = rand();
    points[i + 5] = rand();
    points[i + 6] = rand();
    points[i + 7] = rand();
  }
  return points;
}

const photonVertex = `
precision highp float;
attribute vec4 aPose;
attribute vec4 aFlair;
uniform vec2 uView;
uniform vec3 uBox;
uniform vec2 uTurn;
uniform float uTime, uGrowth, uPixel, uMotion, uHalo, uField, uDust, uPitch, uWidthScale;
uniform vec3 uRitualHue;
uniform vec4 uDive; // camera y, z, focal length in CSS pixels, lens blend
uniform vec3 uLook;
vec2 canopyView(inout vec2 px, vec3 p) {
  if(uDive.w<=0.) return vec2(1.);
  vec2 v=vec2(p.y-uDive.x,uDive.y-p.z);
  float d=dot(v,vec2(-uLook.y,uLook.x));
  vec2 pinhole=uView*vec2(.5,uLook.z)+vec2(p.x,dot(v,uLook.xy))*uDive.z/max(.014,d);
  px=mix(px,pinhole,uDive.w);
  float size=mix(1.,clamp(.31/max(.04,d),.82,5.2),uDive.w);
  return vec2(size,smoothstep(.014,.063,d));
}
uniform vec2 uLens;
uniform float uClock, uRise;
uniform sampler2D uPigments;
uniform vec3 uPalette[9];

uniform float uScatter;
varying vec3 vHue;
varying float vLight, vFlare;
${WinterSky.vertex}
vec3 pigmentAt(vec4 soft, vec4 jewel, float berry, float sampleAt) {
  float edge = 0.;
  for (int i=0; i<4; i++) {
    edge += soft[i]; if (sampleAt < edge) return uPalette[i];
  }
  for (int i=0; i<4; i++) {
    edge += jewel[i]; if (sampleAt < edge) return uPalette[i+4];
  }
  return berry > 0. ? uPalette[8] : uRitualHue;
}
// The same world space as the live tree. Fine grains form tapered helices
// at its inner edge. Three blooms have fixed origins at different heights;
// each ray is sampled at successively earlier ages to leave an ember trail.
void drawInterior() {
  float sec=uClock*9.;
  float id=aPose.x, seed=aFlair.x;
  vec3 p;
  float light, size;
  vec3 silver=vec3(.68,.82,1.), peach=vec3(1.,.51,.37), gold=vec3(1.,.76,.40);
  if(aPose.z<.44) {
    float strand=floor(seed*9.);
    float u=fract(id+sec*(.12+.012*strand));
    float y=1.-u;
    float a=2.12*strand+u*10.8+.55*sin(u*4.+strand*1.07)+.83*sec;
    a+=(aFlair.z-.5)*(.054+.38*aFlair.w*aFlair.w);
    float radius=(.009+.257*y)*(.87+.21*sin(strand*1.9+u*7.)+.085*(aFlair.y-.5));
    p=vec3(cos(a)*radius,y,sin(a)*radius);
    float leading=exp(-pow(abs(u-uRise)*5.,2.));
    light=(.72+1.24*leading)*(.68+.32*sin(21.*u+strand+sec*1.92))*(.36+.73*aFlair.w);
    size=1.65+2.68*pow(aFlair.w,3.)+4.8*pow(aFlair.y,45.);
    if(aFlair.y<.09){size=29.+aFlair.z*39.;light*=.050;}
    vHue=mix(mix(silver,vec3(1.,.57,.77),.5+.5*cos(strand)),gold,.54*leading);
  } else {
    float shell=floor(3.*seed);
    vec3 center=shell<.5?vec3(-.046,.612,-.073):(shell<1.5?vec3(.052,.365,.019):vec3(-.043,.166,-.039));
    float age=sec-(shell<.5?2.42:(shell<1.5?3.27:4.09));
    float branch=floor(id*94.);
    float h=1.-(branch+.5)/47.;
    float a=branch*2.399963+shell*4.55+.2*sin(branch*14.);
    float k=sin(branch*17.77+shell);
    float lag=pow(aFlair.y,1.27);
    float t=age-lag*min(.39,.69*max(0.,age))-.035*(k+1.);
    float r=(.125+.027*k)*(1.-exp(-3.34*max(0.,t)));
    vec2 ring=vec2(cos(a),sin(a))*sqrt(max(.0,1.-h*h));
    vec3 velocity=vec3(ring.x,h,ring.y);
    p=center+velocity*r+r*(.010+.073*lag)*vec3(aPose.w-.5,aFlair.z-.5,aFlair.w-.5);
    p.y+=.052*t*t;
    light=smoothstep(.0,.105,t)*(1.-smoothstep(.62,1.25,age))*(1.-.89*lag);
    light*=(1.18+.89*pow(aFlair.z,3.))*(.84+.16*cos(age*16.+branch));
    vHue=mix(shell<.5?gold:(shell<1.5?vec3(1.,.48,.67):silver),vec3(1.,.96,.88),.37+.39*k);
    size=1.69+2.04*aFlair.w+4.2*pow(1.-lag,11.);
    if(aPose.w>.90){size*=5.3; light*=.14;}
    if(age<0.)light=0.;
  }
  vec3 rotated=vec3(dot(p.xz,uTurn),p.y,p.z*uTurn.x-p.x*uTurn.y);
  vec2 px=uView*.5;
  vec2 focus=canopyView(px,rotated);
  float weight=smoothstep(1.85,2.38,sec)*(1.-smoothstep(4.51,5.15,sec));
  float blur=smoothstep(2.7,5.2,focus.x);
  vLight=light*weight*focus.y*(1.-.84*blur);
  vFlare=step(.987,aFlair.w);
  gl_PointSize=clamp(size*focus.x*uPixel*clamp(uView.y/880.,.62,1.45),1.,48.);
  gl_Position=vec4(px.x/uView.x*2.-1.,1.-px.y/uView.y*2.,0.,1.);
}
void main(){
  if(uField>5.5){drawInterior();return;}
  if(uField>4.5){
${WinterSky.dust}
  }
  if(uField>2.5){
${spiralVertex}
  }
  if(uField>.5 && uField<1.5){
${fallingDustVertex}
  }
  float y = aPose.y;
  float band=clamp(y+(aFlair.z-.5)*.12,0.,1.);
  vec4 soft=texture2D(uPigments,vec2(band,1./6.)), jewel=texture2D(uPigments,vec2(band,.5));
  float berry=texture2D(uPigments,vec2(band,5./6.)).r;
  float total=dot(soft+jewel,vec4(1.))+berry;
  float density = .135 + min(total,1.)*.385;
  float base = step(aFlair.x,density);
  float sweep = uRise;
  float order = 1.-y+(aPose.w-.5)*.061;
  float q = smoothstep(.035,.135,uClock)*smoothstep(order-.095,order+.067,sweep+.14*smoothstep(.64,.7,uClock));
  float arrival = base + (1.-base)*q;
  if(arrival<.001 || (uHalo>.5 && aFlair.y<.83)){gl_Position=vec4(3.,3.,0.,1.);gl_PointSize=1.;vLight=0.;vHue=vec3(0.);vFlare=0.;return;}
  vec3 p=aPose.xyz;
  float phase=aFlair.w*6.283185;
  float bloom=smoothstep(.045,.97,uGrowth);
  // Grains birth on the orbiting edge and peel inward in a curved stream.
  // Their saved positions are the end of this motion, not the launch points.
  if(base<.5 && q<.999) {
    float launch=max(0.,1.-y);
    float bearing=launch*19.2+.92+.19*sin(launch*7.1);
    float curl=(1.-q)*(.90+aFlair.x*.64);
    float a=bearing+curl+(aFlair.z-.5)*.25;
    float r=(.017+.375*pow(y,.93))*(.91+.16*aFlair.y);
    vec3 stream=vec3(cos(a)*r,y+(1.-q)*(.009+.12*aPose.w),sin(a)*r);
    p=mix(stream,p,q);
  }
  p.xz*=.91+.31*bloom;
  // The outer stars sweep in from the snow, follow the leading light, then
  // settle into a layered canopy. The tip lights a return wave down the tree.
  float ignition = smoothstep(.03,.15,uClock)*(1.-smoothstep(.15,.48,uClock));
  float waveBack = smoothstep(.662,.854,uClock);
  float pulse = exp(-pow((abs(y-waveBack))/.105,2.))*smoothstep(.64,.69,uClock)*(1.-smoothstep(.83,.915,uClock));
  p.xz *= 1.+.066*pulse;
  p.y -= .012*pulse;
  if(base>.5 && ignition>.0){
    float delay=ignition*(1.-smoothstep(order-.1,order+.11,sweep));
    p.xz*=1.-delay*.26;
  }
  p.x+=sin(uTime*.46+phase+y*10.)*(.0014+.0009*(1.-uGrowth))*uMotion;
  p.z+=cos(uTime*.51+phase)*.0015*uMotion;
  p.y+=sin(uTime*.7+aPose.w*19.)*.0017*uMotion;
  float depth=p.z*uTurn.x-p.x*uTurn.y;
  float xx=(p.x*uTurn.x+p.z*uTurn.y)*(1.+depth*.12);
  vec2 px=vec2(uBox.x+xx*uBox.z*uWidthScale,uBox.y+(p.y+depth*uPitch)*uBox.z);
  vec2 eye=vec2(uBox.x,uBox.y+uBox.z*uLens.y);
  px=eye+(px-eye)/(1.-depth*uLens.x);
  vec2 focus=canopyView(px,vec3(p.x*uTurn.x+p.z*uTurn.y,p.y,depth));
  ${galaxyVertex}
  gl_Position=vec4(px.x/uView.x*2.-1.,1.-px.y/uView.y*2.,0.,1.);
  vec3 champagne=mix(vec3(.99,.68,.35),vec3(1.,.945,.80),smoothstep(.15,.88,aFlair.z));
  float swatch=.5+.245*sin(y*21.+p.x*8.+p.z*5.)+.195*sin(y*45.-p.z*16.+p.x*9.);
  float slot=fract(aPose.w*17.17+aFlair.z*.41);
  float selection=mix(slot,clamp(swatch+(slot-.5)*.52,.0001,.9999),step(.46,aFlair.x))*total;
  vec3 pigment=pigmentAt(soft,jewel,berry,selection);
  float coverage=total<=0.?0.:min(.985,.12+1.52*total);
  float tinted=step(aFlair.w,coverage);
  float richness=.66+.33*smoothstep(.05,.90,total);
  vHue=mix(champagne,mix(champagne,pigment,richness),tinted);
  if(berry>0.&&selection>=total-berry&&tinted>.5)vHue=mix(champagne,uPalette[8],.87+.13*smoothstep(.1,.85,total));
  vHue=mix(vHue,vec3(1.,.985,.94),smoothstep(.90,1.,aFlair.y)*(.41-.26*tinted*total));
  float twinkle=.73+.27*sin(uTime*(.65+2.0*aPose.w)+phase*3.);
  float facets=pow(.5+.5*sin(uTime*2.21+phase*12.+y*48.),9.);
  twinkle+=facets*.77*smoothstep(.65,1.,aFlair.y);
  float front=clamp(.58+depth*1.98,.19,1.31);
  front=mix(front,.83+.21*aPose.w,uDive.w);
  float envelope=base+(1.-base)*smoothstep(.01,.50,q);
  float wave=(1.-smoothstep(.0,.115,abs(y-(1.-sweep))))*sin(uGrowth*3.14159);
  float hush=smoothstep(0.,.07,uGrowth)*(1.-smoothstep(.17,.62,uGrowth));
  float bead=(1.-base)*sin(q*3.14159);
  vHue=mix(vHue,vec3(1.,.94,.77),bead*.35);
  vLight=envelope*twinkle*front*(.85+aFlair.z*.48+wave*1.20+bead*1.25+pulse*1.18)*(1.23+.08*bloom)*(1.-.74*hush*(1.-q));
  vHue=mix(vHue,vec3(1.,.86,.58),pulse*.43);
  if(uScatter>.001){
    float glowTime=uOrbit.x;
    float nearLight=pow(aFlair.y,14.);
    float visibility=(1.-smoothstep(.60,.83,farSky.y));
    float flash=pow(.5+.5*sin(glowTime*(1.36+1.51*aPose.w)+phase*3.),6.);
    vec3 sky=dustTint(aSky.x,aSky.y,aFlair.x);
    sky=mix(sky,pigment,tinted*(.36+.36*step(.75,aFlair.x)));
    sky=mix(sky,vec3(1.,.965,.955),.17+.46*flash);
    float nearDepth=clamp(.91+.54*galacticDepth,.45,1.44);
    float light=visibility*(.18+.39*layer+.57*nearLight)*(.54+.52*twinkle+flash*1.17)*nearDepth;
    light*=aSky.w<0. ? 1.43 : (.63+.58*smoothstep(.0,.24,aSky.x));
    vLight=mix(vLight,light,driftOut)*(1.+.68*sin(driftOut*3.14159));
    vHue=mix(vHue,sky,driftOut);
    vLight*=(1.+.53*tide)*(1.-.74*smoothstep(.39,1.,tide)*uTide.z);
  }
  vLight+=.22*pulse;
  vFlare=step(.983,aFlair.y);
  float s=1.13+pow(aFlair.y,2.)*2.11+pow(aFlair.y,40.)*6.3+pow(aFlair.y,195.)*8.;
  s*=1.06-.075*bloom+.23*pulse; s=mix(s,(1.36+layer*1.42+pow(aFlair.y,18.)*3.1+pow(aFlair.y,120.)*6.8)*(1.+galacticDepth*.34),driftOut);
  if(uHalo>.5){s=13.+aFlair.z*27.;vLight*=(.026+.035*aFlair.z)*(1.-driftOut*.44);vFlare=0.;}
  if (uDive.w>0.) {
    float blur=smoothstep(2.1,5.2,focus.x);
    s*=uHalo>.5 ? 1.+.36*blur : focus.x*(1.+.67*blur);
    vLight*=focus.y*(1.-.76*blur);
    vFlare*=1.-blur;
    if(uField>1.5) vLight*=1.-uDive.w;
  }
  // Reproject the actual moving canopy in shallow ice. Short broken
  // highlights share their colour, depth and timing with the parent stars.
  if(uField>1.5) {
    float range=clamp((uBox.y+uBox.z*1.045-px.y)/uBox.z,0.,1.2);
    float x=(px.x-uBox.x)/uBox.z;
    float t=uTime*uMotion;
    float drift=sin(range*97.+x*5.-t*.6)*.56+sin(range*245.+x*7.+t*.86)*.37;
    float ripple=sin(range*165.+drift*5.5+x*11.+t*.95);
    float height=range*.412+.023+drift*.006;
    px.x+=uBox.z*(.003+.024*range)*(drift+(aFlair.z-.5)*2.);
    px.y=uBox.y+uBox.z*(1.+height);
    gl_Position=vec4(px.x/uView.x*2.-1.,1.-px.y/uView.y*2.,0.,1.);
    float decay=exp(-range*5.7);
    vLight*=decay*(.072+.42*smoothstep(.03,.98,ripple))*(1.-smoothstep(.0,.25,uScatter));
    vHue=mix(vHue,vec3(.72,.84,1.),.16);
    s=3.6+s*1.7;
    vFlare=-1.;
  }
  gl_PointSize=clamp(s*clamp(uBox.z/535.,.77,1.55)*uPixel*(.93+depth*.30),1.,56.);
}`;

const photonFragment = `
precision mediump float;
varying vec3 vHue;
varying float vLight, vFlare;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  if(vFlare<-.5) p.y*=3.1;
  float r=dot(p,p);
  if(r>1.) discard;
  float core=exp(-r*7.6), mist=exp(-r*3.)*.12;
  float spike=(exp(-abs(p.x)*29.)+exp(-abs(p.y)*35.))*exp(-length(p)*3.6)*.28*max(0.,vFlare);
  float power=(core+mist+spike)*vLight;
  gl_FragColor=vec4(vHue*power,power);
}`;

class PhotonTree {
  constructor(canvas) {
    this.canvas = canvas;
    this.points = createPhotonCloud();
    this.maxSkirt = 0;
    for (let i = 0; i < this.points.length; i += 8)
      this.maxSkirt = Math.max(this.maxSkirt, Math.hypot(this.points[i], this.points[i + 2]));
    this.starRain = makeStarRain();
    this.skyStart=(this.points.length+this.starRain.length)/8;
    this.skyOrbits=WinterSky.create(this.skyStart+WinterSky.extra);
    this.dyes = new Uint8Array(64 * 4 * Math.ceil(Night.palette.length / 4));
    this.lastField = '';
    this.gl = null;
    try {
      this.setup();
    } catch (error) {
      console.info('Particle canvas fallback:', error.message);
    }
    if (!this.gl) this.setupFallback();
  }
  setupFallback() {
    if (!this.fallback) {
      this.fallback = Night.layer();
      this.fallback.className = this.canvas.className;
      if (this.canvas.parentNode) this.canvas.after(this.fallback);
    }
    this.fallback.width = this.canvas.width;
    this.fallback.height = this.canvas.height;
    this.context = this.fallback.getContext('2d');
  }
  setup() {
    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
    });
    if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 1) return;
    const compile = (type, code) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, photonVertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, photonFragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.program = program;
    const buffer = gl.createBuffer();
    this.treeBuffer = buffer;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const grains=WinterSky.fineSeeds();
    gl.bufferData(gl.ARRAY_BUFFER, (this.skyStart+WinterSky.extra)*32, gl.STATIC_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, this.skyStart*32, grains);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.points);
    gl.bufferSubData(gl.ARRAY_BUFFER, this.points.byteLength, this.starRain);
    this.orbitBuffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.orbitBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,this.skyOrbits,gl.STATIC_DRAW);
    this.orbitAttribute=gl.getAttribLocation(program,'aSky');
    this.treeAttributes = ['aPose', 'aFlair'].map((name) => gl.getAttribLocation(program, name));
    this.bindTree(gl);
    this.u = {};
    for (const key of [
      'View',
      'Box',
      'Turn',
      'Time',
      'Growth',
      'Clock',
      'Rise',
      'Lens', 'Dive', 'Look',
      'Pixel',
      'Motion',
      'Pitch',
      'WidthScale',
      'Pigments',
      'Halo',
      'Field',
      'Dust',
      'Scatter',
      'Orbit', 'Centre', 'SkyHue', 'Tide', 'Pick',
      'RitualHue',
    ])
      this.u[key] = gl.getUniformLocation(program, 'u' + key);
    gl.uniform3fv(
      gl.getUniformLocation(program, 'uPalette[0]'),
      new Float32Array(Night.palette.flatMap((color) => color.pigment.map((c) => c / 255)))
    );
    gl.activeTexture(gl.TEXTURE0);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      64,
      Math.ceil(Night.palette.length / 4),
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.dyes
    );
    gl.uniform1i(this.u.Pigments, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0, 0, 0, 0);
    this.gl = gl;
    this.fireField = null;
    try {
      this.fireField = new SkyFireField(gl);
    } catch (error) {
      console.info('Firework canvas fallback:', error.message);
    } finally {
      gl.activeTexture(gl.TEXTURE0);
      this.bindTree(gl);
    }
    if (!this.listening) {
      this.listening = true;
      this.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.gl = null;
        this.setupFallback();
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        try {
          this.setup();
        } catch {}
        if (this.gl) {
          this.fallback?.remove();
          this.fallback = null;
          this.lastField = '';
        }
      });
    }
  }
  bindTree(gl) {
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.orbitBuffer);
    gl.enableVertexAttribArray(this.orbitAttribute);
    gl.vertexAttribPointer(this.orbitAttribute,4,gl.FLOAT,false,16,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.treeBuffer);
    this.treeAttributes.forEach((id, i) => {
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id, 4, gl.FLOAT, false, 32, i * 16);
    });
  }
  resize(w, h) {
    this.canvas.width = w;
    this.canvas.height = h;
    if (this.fallback) {
      this.fallback.width = w;
      this.fallback.height = h;
    }
  }
  updateDyes(drops, time, growth) {
    const tick = drops
      .map((d) => d.color + ':' + d.y.toFixed(3) + ':' + Math.round(Night.clamp((time - d.time) / 2.25) * 45))
      .join(',');
    const key = tick + '/' + Math.round(growth * 28);
    if (key === this.lastField) return;
    this.lastField = key;
    const acc = new Float32Array(this.dyes.length);
    for (const d of drops) {
      const age = time - d.time;
      if (!Night.palette[d.color] || age <= 0) continue;
      const row = (d.color >> 2) * 256,
        channel = d.color % 4;
      for (let j = 0; j < 64; j++) {
        const distance = Math.abs(j / 63 - d.y);
        const local = Math.exp(-Math.pow(distance / (0.16 + 0.065 * growth), 2) * 0.68);
        // The arrival starts where the hand opened. A slower second wave carries
        // that same hue down to the skirt and up to the tip, even after one throw.
        const arrival = Night.smooth(0.18, 0.83, age - distance * 1.05);
        const wash = Night.smooth(0.42, 1.64, age - distance * 0.82);
        acc[row + 4 * j + channel] += 0.47 * local * arrival + 0.93 * wash;
      }
    }
    // Preserve hue ratios and encode the total optical density separately in their sum.
    // A fourth layer still deepens the tree even where every particle already saw the first three.
    for (let j = 0; j < 64; j++) {
      let sum = 0;
      for (let c = 0; c < Night.palette.length; c++) sum += acc[(c >> 2) * 256 + 4 * j + (c % 4)];
      const scale = 255 / (sum + 3.9);
      for (let c = 0; c < Night.palette.length; c++) {
        const at = (c >> 2) * 256 + 4 * j + (c % 4);
        this.dyes[at] = Math.round(acc[at] * scale);
      }
    }
    if (this.gl)
      this.gl.texSubImage2D(
        this.gl.TEXTURE_2D,
        0,
        0,
        0,
        64,
        Math.ceil(Night.palette.length / 4),
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        this.dyes
      );
  }
  render(box, state) {
    const { time, growth, angle, drops, motion } = state;
    this.updateDyes(drops, time, growth);
    if (!this.gl) {
      this.renderFallback(box, state);
      return;
    }
    const gl = this.gl,
      u = this.u;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.View, box.w, box.h);
    gl.uniform3f(u.Box, box.cx, box.top, box.tall);
    gl.uniform2f(u.Turn, Math.cos(angle), Math.sin(angle));
    gl.uniform1f(u.Time, time);
    gl.uniform1f(u.Growth, growth);
    const clock = ceremonyClock(growth);
    gl.uniform1f(u.Clock, clock);
    gl.uniform1f(u.Rise, ceremonyRise(clock));
    gl.uniform2f(u.Lens, box.camera?.lens || 0, box.camera?.pivot || 0);
    const lens=box.camera;
    gl.uniform4f(u.Dive, lens?.cy || 0,lens?.cz || 0,lens?.focal || 0,lens?.dive || 0);
    gl.uniform3f(u.Look,lens?.cs ?? 1,lens?.sn ?? 0,lens?.aim ?? .49);
    gl.uniform1f(u.Scatter, state.scatter || 0);
    gl.uniform1f(u.Pixel, this.canvas.width / box.w);
    gl.uniform1f(u.Motion, motion);
    gl.uniform1f(u.Pitch, box.pitch ?? 0.105);
    gl.uniform1f(u.WidthScale, box.xScale ?? 1);
    const dust = this.dustStrength(state);
    const hue = Night.palette[drops.at(-1)?.color]?.rgb || Night.gold;
    gl.uniform3f(u.RitualHue, hue[0] / 255, hue[1] / 255, hue[2] / 255);
    gl.uniform1f(u.Dust, dust);
    if (this.fireField?.draw(box, state, this.canvas.width / box.w)) this.bindTree(gl);
    if (lens?.inside > 0 && clock > 1.85/9 && clock < 5.15/9) {
      gl.uniform1f(u.Field,6);
      gl.drawArrays(gl.POINTS,this.skyStart,43700);
    }
    if (state.scatter > 0) {
      const cam=WinterSky.view(box,state);
      const f=state.flow;
      if(f){
        gl.uniform4f(u.Tide,f.x,f.y,f.power*f.lift,f.wave*f.lift);
        gl.uniform4f(u.Pick,f.ox,f.oy,f.hover*f.lift*.46,f.age);
      }else{
        gl.uniform4f(u.Tide,0,0,0,0);
        gl.uniform4f(u.Pick,0,0,0,0);
      }
      gl.uniform4f(u.Orbit,cam.t,cam.turn,cam.tilt,cam.roll);
      gl.uniform3f(u.Centre,cam.x,cam.y,cam.phone);
      const colors=drops.length ? drops.map(d=>Night.palette[d.color].rgb) : [Night.gold];
      const tone=[0,1,2].map(channel=>colors.reduce((sum,c)=>sum+c[channel],0)/(colors.length*255));
      gl.uniform3fv(u.SkyHue,tone);
      if(state.scatter>.16) {
        gl.uniform1f(u.Field,5);
        gl.drawArrays(gl.POINTS,this.skyStart,WinterSky.extra);
      }
    }
    if (dust > 0.008) {
      gl.uniform1f(u.Field, 1);
      gl.drawArrays(gl.POINTS, this.points.length / 8, this.starRain.length / 8);
    }
    if (growth > 0.012) {
      gl.uniform1f(u.Field, 3);
      gl.drawArrays(gl.POINTS, this.points.length / 8, this.starRain.length / 8);
    }
    if (box.base < box.h && state.scatter < .25) {
      gl.uniform1f(u.Field, 2);
      gl.uniform1f(u.Halo, 0);
      gl.drawArrays(gl.POINTS, 0, this.points.length / 8);
    }
    gl.uniform1f(u.Field, 0);
    gl.uniform1f(u.Halo, 1);
    gl.drawArrays(gl.POINTS, 0, this.points.length / 8);
    gl.uniform1f(u.Halo, 0);
    gl.drawArrays(gl.POINTS, 0, this.points.length / 8);
    if (growth > 0.012) {
      gl.uniform1f(u.Field, 4);
      gl.drawArrays(gl.POINTS, this.points.length / 8, this.starRain.length / 8);
    }
  }
  dustStrength(state) {
    const base = 0.17 + (state.streamLight ?? (state.crown ? 0 : 1)) * 0.21;
    return base * (1 - 0.88 * (state.scatter || 0));
  }
  renderFallback(box, state) {
    const { w, h, tall } = box,
      { time, growth, angle, motion } = state,
      ctx = this.context;
    const px = this.fallback.width / w,
      p = this.points;
    ctx.setTransform(px, 0, 0, this.fallback.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    drawDustFallback(
      ctx,
      box,
      state,
      this.starRain,
      this.dustStrength(state),
      Night.palette[state.drops.at(-1)?.color]?.rgb || Night.gold
    );
    const clock = ceremonyClock(growth);
    const sweep = ceremonyRise(clock);
    const galaxyLight = Night.mix(1, .62, Night.smooth(.001,.94,state.scatter || 0));
    const skyView=WinterSky.view(box,state),skyPoint={};
    if (state.scatter>.17) {
      const hues=[[154,191,255],[239,213,227],[255,189,141]];
      const spread=Night.smooth(.17,.94,state.scatter);
      for(let j=this.skyStart*4;j<this.skyOrbits.length;j+=28) {
        const orb=WinterSky.project(box,skyView,this.skyOrbits,j,skyPoint);
        WinterSky.bend(box,state.flow,orb,this.skyOrbits[j+1]/Night.tau%1,this.skyOrbits[j]);
        const x=Night.mix(skyView.x*w,orb.x,spread),y=Night.mix(skyView.y*h,orb.y,spread);
        if(y<0||y>h*.8||x<0||x>w)continue;
        const ink=hues[orb.r<.17?2:orb.k>.56?1:0];
        const visible=spread*spread*Night.smooth(.0,.22,orb.r)*(1-Night.smooth(.61,.81,y/h));
        if(j%11===0) Night.mote(ctx,x,y,40+orb.r*74,ink,visible*.045);
        else Night.mote(ctx,x,y,5,ink,visible*.62);
      }
    }
    for (let i = 0; i < p.length; i += 16) {
      const y = p[i + 1],
        at = Math.min(63, Math.max(0, Math.round(y * 63))) * 4;
      const weights = Night.palette.map((_, c) => this.dyes[(c >> 2) * 256 + at + (c % 4)] / 255);
      const total = weights.reduce((v, n) => v + n, 0),
        base = p[i + 4] < 0.135 + Math.min(total, 1) * 0.385;
      const start = 1 - y + (p[i + 3] - 0.5) * 0.065;
      const q = base ? 1 : Night.smooth(.035,.135,clock) * Night.smooth(start - 0.095, start + 0.067, sweep + 0.14 * Night.smooth(0.64, 0.7, clock));
      if (q < 0.01) continue;
      let x = p[i], height = y, z = p[i + 2];
      if (!base && q < 0.999) {
        const launch = Math.max(0, 1 - y);
        const bearing = launch * 19.2 + 0.92 + 0.19 * Math.sin(launch * 7.1);
        const a = bearing + (1 - q) * (0.90 + p[i + 4] * 0.64) + (p[i + 6] - 0.5) * 0.25;
        const r = (0.017 + 0.375 * y ** 0.93) * (0.91 + 0.16 * p[i + 5]);
        x = Night.mix(Math.cos(a) * r, x, q);
        z = Night.mix(Math.sin(a) * r, z, q);
        height += (1 - q) ** 2 * (0.047 + 0.075 * p[i + 3]);
      }
      const pt = projectCeremony(box, x, height, z, angle);
      if (state.scatter > 0.001) {
        const orbit=WinterSky.project(box,skyView,this.skyOrbits,i/2,skyPoint);
        WinterSky.bend(box,state.flow,orbit,p[i+4],p[i+6]);
        const blend = Night.smooth(.012+.20*p[i+3],.70+.29*p[i+5]**2,state.scatter);
        pt.x = Night.mix(pt.x, orbit.x, blend);
        pt.y = Night.mix(pt.y, orbit.y, blend);
        const lift=Math.sin(Math.PI*blend)*motion;
        pt.x-=w*lift*(orbit.y/h-.43)*.26;
        pt.y+=h*lift*((orbit.x/w-.505)*.26-.052*p[i+5]**2);
      }
      let color = Night.gold;
      if (total > 0 && p[i + 7] < Math.min(0.985, 0.12 + total * 1.52)) {
        let slot = ((p[i + 3] * 17.17 + p[i + 6] * 0.41) % 1) * total,
          idx = 0;
        while (idx < weights.length - 1 && slot >= weights[idx]) slot -= weights[idx++];
        const saturation =
          Night.palette[idx].id === 'dragon'
            ? 0.87 + 0.13 * Night.smooth(0.1, 0.85, total)
            : 0.66 + 0.33 * Night.smooth(0.05, 0.9, total);
        const richness = Math.round(saturation * 24) / 24;
        color = Night.palette[idx].pigment.map((v, k) => Math.round(Night.mix(Night.gold[k], v, richness)));
      }
      if (pt.visibility === 0 || pt.x < -45 || pt.x > w + 45 || pt.y < -45 || pt.y > h + 45) continue;
      const sz = (pt.distance ? Night.clamp(.32/pt.distance,.9,3.8) : 1) * (2.45 + p[i + 5] ** 2 * 5.25 + p[i + 5] ** 33 * 17.2) * Night.clamp(tall / 520, 0.8, 1.68);
      if (y > .42 && i % 48 === 0 && box.base < h && state.scatter < .25) {
        const r=Night.clamp((box.base-pt.y)/tall+.045);
        const v=Math.sin(r*140+pt.x*.03+time*motion);
        const ry=box.base+tall*(.023+.41*r+.003*v);
        if(ry<h) Night.mote(ctx,pt.x+tall*.012*v,ry,sz*1.25,color,
          q*(1-state.scatter*4)*Math.exp(-r*5)*(.31+.26*v));
      }
      Night.mote(
        ctx,
        pt.x,
        pt.y,
        sz,
        color,
        (pt.visibility ?? 1) * galaxyLight * (1-(state.scatter||0)*.74*(1-Night.smooth(.0,.25,skyPoint.r||0))) * (1-(state.scatter||0)*Night.smooth(.62,.88,pt.y/h)) * q * (1 + 0.34 * growth + (base ? 0 : 1.45 * Math.sin(q * Math.PI))) * (0.64 + pt.z) * (0.85 + 0.15 * Math.sin(time + p[i + 3] * 20))
      );
    }
  }
  get output() {
    return this.gl ? this.canvas : this.fallback;
  }
}
