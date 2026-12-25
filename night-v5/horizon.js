'use strict';

// A shallow, moving point field under the snow. All particles keep a persistent
// world position through the rise, including the ones visible between glints.
function snowHorizon(b) {
  const weight=b.camera?.weight || 0, rise=b.camera?.rise || 0;
  // Never let the forest pass underneath the toe of the tree in a close shot.
  return Math.min(b.base-b.h*(.090+.015*weight), b.h*(.73+weight*(.015+.50*rise)));
}
const drawHorizon = (() => {
  const grain = `
  precision highp float;
  attribute vec4 seed;
  uniform vec4 view, clock, orbit;
  uniform float ratio;
  uniform vec3 pigment;
  varying vec3 color;
  varying float flare, defocus;
  void main() {
    // Wind lifts alternating ice and champagne grains from the surface.
    // Restrict swells to a fraction of the field to keep the snow visible.
    float wind=fract(seed.x*3.0);
    float band=floor(seed.x*3.0);
    float sheet=1.-step(.355,wind);
    float radius=2.54*pow(max(0.,(wind-.355)/.645),.68)+.026;
    float gather=clock.z*(.43+.32*seed.w);
    float a=seed.y*6.2831853+orbit.x+gather*1.32;
    vec2 uv=radius*vec2(cos(a),sin(a))*(1.-gather);

    float f=clock.x;
    if(sheet>.5) {
      float width=clamp(view.x/view.y,.74,1.68);
      float u=(seed.y-.5)*2.47*width+sin(f*.24+seed.w*2.)*.041;
      float path=.09*sin(u*4.9/width+band*2.36+f*.27)+.032*cos(u*11.+f*.22);
      float v=(wind/.355-.5)*2.;
      float z=-.13+.348*band+path+.088*v*(abs(v)*.91+.1)+.033*(seed.w-.5);
      float angle=orbit.x+gather*1.32;
      float c=cos(angle),d=sin(angle);
      uv=vec2(c*u-d*z,c*z+d*u)*(1.-gather);
      radius=length(uv);
      a=u*2.;
    }
    float k=1./max(.12,1.-uv.y*.61);
    float phase=6.28*seed.w;
    float swirl=radius*14.-f*.53+sin(a*3.+f*.21)*1.83;
    float roll=sin(uv.x*6.2+uv.y*8.-f*.42)+.7*sin(uv.y*23.-uv.x*4.8+f*.30);
    float lip=sin(swirl+roll*.66);
    float shock=exp(-pow(abs(radius-orbit.z)*13.,2.))*orbit.w;
    float relief=(.009*roll+.008*lip)*(1.-.61*sheet)+.007*seed.z-.027*shock;
    vec2 p=vec2(view.z,view.w)+vec2(uv.x,.181*uv.y+.018-relief)*orbit.y*k;
    gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.);
    float fade=(1.-smoothstep(1.93,2.57,radius))*smoothstep(.67,.77,p.y/view.y);
    float crest=smoothstep(.54,1.,lip);
    float ice=smoothstep(.73,1.,cos(uv.y*38.+roll*2.-f*.36));
    float lane=exp(-abs(uv.x)*6.3)*(.45+.55*sin(uv.y*74.+roll*4.+f*.45));
    float pulse=.5+.5*sin(f*(.66+1.78*seed.z)+phase*13.);
    float twinkle=pow(pulse,6.);
    float glint=pow(seed.z,15.);
    float nearEye=smoothstep(.48,1.7,k);
    float warm=clamp(.16+.57*crest+.43*lane+gather+shock-.16*ice,0.,1.);
    if(sheet>.5)warm=clamp(.04+mod(band,2.)*.90+.19*crest+.34*lane+.24*shock+gather,0.,1.);
    vec3 hue=mix(vec3(.24,.67,1.),vec3(1.,.668,.27),warm);
    hue=mix(hue,pigment,step(.65,seed.w)*.47*lane);
    hue+=vec3(.32,.21,.16)*twinkle;
    float flux=.086+.21*ice+.44*crest+.48*lane+.72*shock+.2*gather;
    float pool=.44+.56*sin(uv.x*7.1+f*.37+band);
    if(sheet>.5)flux=(.115+.18*pool+.14*twinkle+.29*shock+.1*gather)*(.74+.63*nearEye);
    defocus=step(.992,seed.z)*smoothstep(.86,1.52,k);
    color=hue*fade*flux*(.53+.8*twinkle+glint)*(.76+.87*nearEye)*clock.w;
    flare=step(.965,seed.z);
    float size=(.71+seed.w*.71+glint*.94)*(.43+1.22*nearEye)*ratio;
    gl_PointSize=max(1.,size*(1.+flare*(3.2+twinkle*2.9)+defocus*2.6));
    color*=min(1.,size*size);
  }`;
  const lens = `
  precision mediump float;
  varying vec3 color;
  varying float flare, defocus;
  void main(){
    vec2 pt=gl_PointCoord*2.-1.;
    float r=dot(pt,pt);
    float light=mix(max(0.,1.-r),exp(-r*46.)*1.7+.31*exp(-r*5.),flare);
    float bokeh=.118*(1.-smoothstep(.14,.56,r))+.041*exp(-r*2.7);
    light=mix(light,bokeh,defocus);
    gl_FragColor=vec4(color*light,clamp(max(color.r,max(color.g,color.b))*light,0.,1.));
  }`;

  function field() {
    const c=Night.layer();
    const gl=c.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false});
    if (!gl) return null;
    const program=gl.createProgram();
    for (const [type,text] of [[gl.VERTEX_SHADER,grain],[gl.FRAGMENT_SHADER,lens]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,text);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform=name=>gl.getUniformLocation(program,name);
    const view=uniform('view'),clock=uniform('clock'),orbit=uniform('orbit'),pigment=uniform('pigment'),ratio=uniform('ratio');
    const random=Night.random(403500);
    const points=Float32Array.from({length:4*132000},random);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
    const seed=gl.getAttribLocation(program,'seed');
    gl.enableVertexAttribArray(seed);
    gl.vertexAttribPointer(seed,4,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    return (ctx,b,t,pull,surge,ring,alpha,hue)=>{
      if (gl.isContextLost()) return false;
      const {w,h,cx,base,tall,camera}=b;
      const scale=Night.clamp(ctx.canvas.width/w,.78,1.5);
      const pw=Math.round(w*scale), ph=Math.round(h*scale);
      // Only the lower strip is copied to the landscape.
      const strip=Math.max(1,Math.round(.36*ph));
      if (c.width!==pw||c.height!==strip) { c.width=pw; c.height=strip; }
      gl.viewport(0,0,pw,ph);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform4f(view,w,h,cx,base);
      gl.uniform4f(clock,t,0,pull,alpha);
      gl.uniform4f(orbit,camera?.yaw||0,tall,ring,surge);
      gl.uniform1f(ratio,scale*Night.clamp(h/860,.79,1.31));
      gl.uniform3f(pigment,hue[0]/255,hue[1]/255,hue[2]/255);
      gl.drawArrays(gl.POINTS,0,Math.floor(Night.clamp(w/h*74900,79500,132000)));
      const range=h*strip/ph;
      ctx.drawImage(c,0,h-range,w,range);
      return true;
    };
  }
  let water;
  const random=Night.random(88244);
  const dust=Array.from({length:1950},()=>[random(),random(),random(),random()]);
  const ice=[135,207,250];
  return function(ctx,b,s) {
    const {w,h,tall,base,cx,camera}=b;
    const {smooth,clamp}=Night;
    const t=s.time*(s.motion??1), at=ceremonyClock(s.growth)*9;
    const gain=1-.91*(s.scatter||0);
    const pull=smooth(0,1.34,at)*(1-smooth(1.43,3.2,at));
    const surge=smooth(6,6.93,at)*(1-smooth(7.54,8.45,at));
    const ring=.13+1.96*smooth(6.58,8.38,at);
    const hue=Night.palette[s.drops?.at(-1)?.color]?.rgb||Night.gold;
    ctx.save();
    ctx.setTransform(ctx.canvas.width/w,0,0,ctx.canvas.height/h,0,0);
    ctx.globalCompositeOperation='lighter';
    const lens=1+.88*(camera?.weight||0);
    const horizon=snowHorizon(b);
    const dx=w*(1-lens)*(.5+.13*Math.sin(camera?.yaw||0));
    const dy=clamp(horizon-h*.73*lens,h*(1-lens),0);
    for(let i=0;i<360;i++) {
      const [x,y,z,p]=dust[i];
      const px=x*w*lens+dx, py=(i%3? .475-.55*x+.047*Math.sin(x*5.3)+(y-.5)*.23 : y*.46)*h*lens+dy;
      if(px<0||px>w||py<0||py>h)continue;
      const pulse=.5+.5*Math.sin(t*(.42+1.6*z)+p*45);
      const light=(.12+.77*pulse**4)*gain*(.69+.31*z);
      const tint=i%3?ice:Night.gold;
      Night.mote(ctx,px,py,(3+11*z**4)*lens,tint,light);
      if(i%12===0&&pulse>.62)Night.glint(ctx,px,py,(4+6*z)*lens,tint,light*(pulse-.62)*2,.17);
    }
    if(base<h+tall*.20) {
      const light=gain*(1-.58*(camera?.rise||0)*(camera?.weight||0));
      if(water===undefined) {
        try {water=field();} catch(e) {console.warn('Snow field',e);water=null;}
      }
      Night.glow(ctx,cx,base+tall*.042,tall*.46,tall*.044,Night.gold,light*(.13+.14*pull+.14*surge));
      Night.glow(ctx,cx,base+tall*.13,tall*.21,tall*.19,hue,light*.097);
      if(!water?.(ctx,b,t,pull,surge,ring,light,hue)) {
        // Canvas devices use fewer grains on the same three receding swells.
        const width=clamp(w/h,.74,1.68);
        const yaw=(camera?.yaw||0)+pull*.72;
        const cs=Math.cos(yaw),sn=Math.sin(yaw);
        for(let i=0;i<dust.length;i++) {
          const [x,y,z,p]=dust[i];
          const lane=i%3;
          const u=(y-.5)*2.47*width+Math.sin(t*.24+p*2)*.041;
          const path=.09*Math.sin(u*4.9/width+lane*2.36+t*.27)+.032*Math.cos(u*11+t*.22);
          const v=x*2-1;
          const depth=-.13+.348*lane+path+.088*v*(Math.abs(v)*.91+.1)+.033*(p-.5);
          const drift=1-pull*(.43+.32*p);
          const side=(cs*u-sn*depth)*drift;
          const forward=(sn*u+cs*depth)*drift;
          const k=tall/Math.max(.12,1-.61*forward);
          const shock=surge*Math.exp(-((Math.hypot(side,forward)-ring)**2)*158);
          const px=cx+side*k;
          const py=base+(.181*forward+.018-.005*Math.sin(6*side+8*forward-t*.42)-.027*shock)*k;
          if(px<0||px>w||py>h||py<h*.72)continue;
          const strength=.38+.53*Math.sin(t*.7+p*39)**6+shock*.49;
          Night.mote(ctx,px,py,(2.6+z**4*7.1+shock*2)*k/tall,
            lane===1||pull>.68?Night.gold:ice,light*strength);
        }
        for(const [x,y,z,p] of dust) {
          const a=y*Night.tau+(camera?.yaw||0)+pull*.67;
          const r=(.065+1.46*x)*(1-pull*(.35+.32*z));
          const depth=r*Math.sin(a);
          const k=tall/(1-.43*depth);
          const px=cx+r*Math.cos(a)*k;
          const py=base+k*(.023+.177*depth+.014*Math.sin(r*17+a*2-t*.4));
          if(px<0||px>w||py>h||py<h*.72)continue;
          const ripple=surge*Math.exp(-((r-ring)**2)*100);
          Night.mote(ctx,px,py,(1.6+5.2*z*z+2*ripple)*k/tall,p>.52?Night.gold:ice,
            light*(.28+.52*Math.sin(t+p*99)**4+.64*ripple));
        }
      }
    }
    ctx.restore();
  };
})();
