'use strict';

// Each tree photon has a persistent orbit. A second, finer cloud only becomes
// visible as the larger lights reach the disc. Radius, azimuth and height
// are saved in the galaxy frame so the camera can turn without reseeding it.
const WinterSky = (() => {
  const {random, smooth, clamp, mix, tau} = Night;
  const extra = 86500;
  function create(count) {
    const rng=random(612242), jitter=()=>rng()+rng()+rng()+rng()-2;
    const cloud=new Float32Array(count * 4);
    const knots=Array.from({length:146},(_,i)=>{
      const r=.062+.70*rng()**.83;
      const a=rng()*tau;
      return [r,a,jitter()*.027, .007+.065*rng()**2, rng()];
    });
    for(let n=0;n<count;n++) {
      const i=n*4, fine=n>=count-extra;
      let r, a, z, group;
      const u=rng();
      if(u<(fine?.022:.30)) {
        // A spherical population extends past all four edges of the disk.
        r=.025+.99*Math.sqrt(rng()); a=tau*rng(); z=jitter()*.67;
        group=-.2-rng();
      } else if (u<(fine?.092:.335)){
        r=.002+.174*rng()**1.43; a=tau*rng(); z=jitter()*(.007+.17*r);
        group=1.5;
      } else {
        if(u<(fine?.37:.46)) {
          // A bright, discontinuous lane splits into several narrower braids.
          r=.017+.78*rng()**1.18;
          const strand=Math.floor(rng()*13);
          const side=rng()<.48 ? 0 : 3.37;
          const curve=Math.sin(10*r+.18*strand);
          a=side-3.91+.11*curve+.28*Math.sin(strand*3.6+r*2)+jitter()*(.034+.012*(strand%5));
          z=(.003+.011*rng())*jitter()+.010*Math.cos(strand*3.4+.6+23*r);
          group=.34+.66*rng();
        } else if(u<(fine?.69:.71)){
          const [radius,az,height,scale,family]=knots[Math.floor(rng()*knots.length)];
          const wide=.45+rng();
          r=Math.abs(radius+jitter()*scale*wide);
          a=az+jitter()*scale*wide*1.93/(radius+.065);
          z=height+jitter()*(.007+.26*scale)*wide;
          group=family;
        } else {
          r=.02+.86*rng()**.8;
          // Uneven sheared filaments with gaps, broken again by the tidal waves below.
          const band=Math.floor(rng()*7);
          a=band*2.39996+.19*Math.sin(3.7*band+r*9.)+jitter()*(.095+.14*rng());
          if (rng()<.41) a=rng()*tau;
          z=jitter()*(.016+.135*rng()**3);
          group=rng();
        }
        a += 2.65*Math.log(1+r*4.25);
        const slope=.016*Math.sin(3*a+12*r)+.013*Math.cos(6*a-7*r)+.009*Math.sin(11*a+16*r);
        z+=slope+.006*Math.sin(24*a+47*r)+.003*Math.cos(73*a-16*r);
        r+=.012*Math.sin(4*a+11*r)*Math.min(1,r*14);
      }
      cloud[i]=r;cloud[i+1]=a;cloud[i+2]=z;cloud[i+3]=group;
    }
    return cloud;
  }
  function fineSeeds() {
    const values=new Float32Array(extra*8), r=random(118338);
    for(let i=0;i<values.length;i++)values[i]=r();
    return values;
  }
  // Use the same transform for WebGL, the foreground glints and Canvas 2D.
  function view(box,state){
    const turn=state.skyTurn||0, t=state.skyTime||0, phone=clamp((1.17-box.w/box.h)/.65);
    const tilt=.247+.107*Math.sin(turn*.87+.087*t)+.044*phone;
    const roll=-.428-.26*phone+.225*Math.sin(.95*turn+.105*t);
    return {t,turn,tilt,roll,phone,x:.445+.049*phone+.048*Math.sin(turn+.084*t),
      y:.364+.035*phone+.029*Math.sin(.115*t-.71*turn)};
  }
  function project(box,cam,cloud,i,out) {
    const r=cloud[i], h=cloud[i+2], group=cloud[i+3];
    const speed=group<0?.033+.036*(1+group):.069+.153/(1+5.7*r);
    const phase=group<0 ? cam.t*speed : .097*cam.t+(speed-.097)*6*Math.sin(cam.t/6);
    const a=cloud[i+1]-cam.turn*(group<0?.51+.46*(1+group):1)-phase;
    const u=r*Math.cos(a), d=r*Math.sin(a);
    const scl=1/(1-.32*d);
    const x=u*scl;
    out.x=(cam.x+x*(1+.56*cam.phone))*box.w;
    out.y=(cam.y+(d*cam.tilt+h+u*cam.roll)*scl)*box.h;
    out.depth=d; out.r=r;out.k=group;
    return out;
  }
  // One parcel of dust remains tethered to the original pickup point.
  // Dragging it across the sky draws arcs of increasing length, then the
  // spring and a short radial impulse return each star to its own orbit.
  function advance(field, state, dt){
    const input=state.tide;
    if(!state.expanded || !input) return null;
    const f=field || {x:input.x,y:input.y,ox:input.x,oy:input.y,age:4,power:0,held:false,hover:0};
    const ease=1-Math.exp(-dt*26);
    if(input.held && !f.held) {
      f.ox=f.x=input.x; f.oy=f.y=input.y;
      f.power=0; f.age=4;
    }
    if(!input.held && f.held) {
      f.age=0;
      f.pulse=f.power;
    }
    f.held=input.held;
    f.hover=Night.mix(f.hover,input.active ? 1 : 0,1-Math.exp(-dt*10));
    if(f.held || (f.age>1.18 && input.active)) {
      f.x=mix(f.x,input.x,ease);f.y=mix(f.y,input.y,ease);
    }
    if(f.held) f.power=mix(f.power,1,1-Math.exp(-dt*5.7));
    else {
      f.age+=dt;
      f.power=(f.pulse || 0)*(1-smooth(0,.80,f.age));
    }
    f.wave=(f.pulse || 0)*smooth(0,.14,f.age)*(1-smooth(.24,1.19,f.age));
    f.lift=state.motion*smooth(.36,.96,state.scatter);
    return f;
  }
  function bend(b,f,pt,seed,phase) {
    if(!f || (f.power<.001 && f.wave<.001))return;
    const span=Math.min(b.h,b.w*1.12);
    const dx=pt.x-f.ox,dy=pt.y-f.oy;
    const local=1-smooth(.018,.43,Math.sqrt(dx*dx+dy*dy)/span);
    const k=(.18+.82*local)*f.lift;
    const pull=f.power*k,blast=f.wave*k;
    const a=phase*6.283+3.6*pull;
    const arm=span*(.008+.071*seed*seed+.39*blast);
    const w=clamp((pull+.82*blast)*(1.2-.35*seed));
    pt.x=mix(pt.x,f.x+Math.cos(a)*arm,w);
    pt.y=mix(pt.y,f.y+Math.sin(a)*arm*.79,w);
  }
  const vertex = `
    attribute vec4 aSky;
    uniform vec4 uOrbit;
    uniform vec3 uCentre;
    uniform vec3 uSkyHue;
    uniform vec4 uTide;  // grip position in CSS pixels, pull, release
    uniform vec4 uPick;  // original pick position, approach, time since release
    float bendSky(inout vec2 uv, float seed, float strand) {
      if(uTide.z+uTide.w+uPick.z<.001)return 0.;
      float span=min(uView.y,uView.x*1.12);
      vec2 p=uv*uView, diff=(p-uPick.xy)/span;
      float dist=length(diff), neighbour=1.-smoothstep(.025,.41,dist);
      float activeGroup=smoothstep(.66,.93,seed);
      float select=max(neighbour*(.64+.36*seed),activeGroup*.45);
      vec2 around=(p-uTide.xy)/span;
      float wave=uTide.w*select;
      float pull=uTide.z*select;
      float hover=(1.-smoothstep(.0,.17,length(around)))*uPick.z;
      // Clockwise, foreshortened ribbons arrive at different speeds.
      float r=fract(13.7*strand+.39*seed);
      float a=(floor(4.*strand)*1.5708+r*4.7+uOrbit.x*2.8+seed*.38);
      float lift=.008+.084*r*r;
      vec2 swirl=vec2(cos(a)*1.17,sin(a)*.77-.34*cos(a));
      vec2 locus=uTide.xy+swirl*span*lift;
      float amount=smoothstep(.0,.86,pull*(1.35-.48*r)+.49*wave);
      float turn=pull*(1.-amount)*2.6+hover*.28;
      vec2 wrapped=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*around;
      p=mix(uTide.xy+wrapped*span,locus,amount);
      float flight=(1.-exp(-uPick.w*5.5));
      float phi=seed*78.+r*.36+flight*.57;
      vec2 dir=vec2(cos(phi),sin(phi));
      p+=dir*span*wave*flight*(.12+.70*r);
      uv=p/uView;
      return amount+.56*hover+.56*wave;
    }
    vec3 starPosition(vec4 orbit) {
      float r=orbit.x, k=orbit.w;
      float speed=k<0.?.033+.036*(1.+k):.069+.153/(1.+5.7*r);
      float spin=k<0. ? uOrbit.x*speed : .097*uOrbit.x+(speed-.097)*6.*sin(uOrbit.x/6.);
      float a=orbit.y-uOrbit.y*(k<0.?.51+.46*(1.+k):1.)-spin;
      float u=r*cos(a), d=r*sin(a);
      vec2 xy=vec2(u*(1.+.56*uCentre.z),d*uOrbit.z+orbit.z+u*uOrbit.w);
      return vec3(uCentre.xy+xy/(1.-.32*d),d);
    }
    vec3 dustTint(float r,float az,float seed) {
      float w=.5+.23*cos(az*3.+r*13.)+.16*sin(az*5.-r*11.)+.29*seed;
      float core=1.-smoothstep(.03,.27,r);
      vec3 indigo=vec3(.23,.385,1.);
      vec3 pink=vec3(1.,.41,.53);
      vec3 tint=mix(indigo,pink,smoothstep(.43,.91,w));
      tint=mix(tint,vec3(1.,.745,.52),max(core,smoothstep(.94,1.13,w)));
      return mix(tint,uSkyHue,.14+.09*seed);
    }`;
  const dust = `
    vec3 position=starPosition(aSky);
    float r=aSky.x;
    float show=smoothstep(.16+.22*min(r,1.),.76+.21*aFlair.w,uScatter);
    float travel=sin(show*3.14159)*uMotion;
    vec2 dest=position.xy-uCentre.xy;
    vec2 xy=uCentre.xy+dest*(.11+.89*show)+travel*vec2(-dest.y,dest.x)*.27;
    float tide=bendSky(xy,aFlair.x,aFlair.z);
    gl_Position=vec4(xy.x*2.-1.,1.-2.*xy.y,0.,1.);
    float fade=(1.-smoothstep(.58,.80,xy.y))*(1.-smoothstep(.64,.89,r));
    float pulse=.54+.46*pow(.5+.5*sin(uOrbit.x*1.62+aFlair.z*49.+r*12.),3.);
    float cluster=.58+.42*smoothstep(.13,.83,aSky.w);
    float core=1.-smoothstep(.0,.22,r);
    float light=fade*show*show*(.95+position.z*.25)*(1.+travel*.58);
    float scale=clamp(sqrt(uView.x*uView.y/1430000.),.52,1.72)*uPixel;
    float size=1.36+aFlair.x*1.96;
    vHue=dustTint(r,aSky.y,aFlair.z);
    vLight=light*pulse*(.11+.47*cluster)*(1.20-.52*core);
    vFlare=0.;
    if(aFlair.y>.953){
      size=21.+aFlair.x*68.;
      vLight=light*cluster*(.029+.010*pulse)*(1.-.75*core);
    } else if(aFlair.y>.90) {
      size=3.7+aFlair.w*6.2;
      vLight=light*pulse*.22*(1.-.59*core);
    } else {
      vHue=mix(vHue,vec3(1.,.951,.92),.15+.50*aFlair.w);
    }
    vHue=mix(vHue,vec3(1.,.88,.77),.29*tide);
    vLight*=(1.+.72*tide)*(1.-.61*smoothstep(.47,1.,tide)*uTide.z);
    gl_PointSize=clamp(size*scale,1.,132.);
    return;
  `;
  return {create,project,view,vertex,dust,fineSeeds,extra,advance,bend};
})();
