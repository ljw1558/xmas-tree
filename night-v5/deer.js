'use strict';

// Fixed hoof positions in the clearing. The stag watches over a doe and calf;
// a much smaller silhouette is sometimes visible by the distant tree line.
const drawHerd = (() => {
  const herd = [
    { right: true, x: .205, ground: .762, scale: .52, dir: 1, period: 36.4, start: 19, distant: true },
    { right: true, x: .739, ground: .788, scale: .68, dir: -1, period: 18.7, start: 12, calf: true },
    { right: false, x: .655, ground: .801, scale: 1, dir: 1, period: 26.1, start: 1.7, stag: true },
    { right: true, x: .510, ground: .813, scale: .94, dir: -1, period: 23.8, start: 6.4 },
  ];
  const paths = new Map();
  function paint(c, d, fill, stroke, width) {
    let path = paths.get(d);
    if (!path) { path = new Path2D(d); paths.set(d, path); }
    if (fill) { c.fillStyle = fill; c.fill(path); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(path); }
  }
  const moon = '#ffe6b2', shade = '#365364', frost = '#cde1df';
  function bead(c, x, y, r, color) {
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.fillStyle = color;
    c.fill();
  }
  function coat(c, y, height) {
    const g = c.createLinearGradient(0,y,0,y+height);
    g.addColorStop(0,'#fbe5b5');
    g.addColorStop(.19,'#b5bfc0');
    g.addColorStop(.52,'#72939c');
    g.addColorStop(.82,'#38596e');
    g.addColorStop(1,'#95b0b4');
    return g;
  }
  function leg(c, x, front, far, stretch) {
    c.save();
    const lift = (front && !far) ? Math.sin(stretch*Math.PI) : 0;
    c.translate(x,-18);
    const angle=front ? (far ? .17 : -.10-.26*stretch) : (far ? -.14 : .17);
    c.rotate(angle);
    c.scale(1,(18-2.5*lift)/(18*Math.cos(angle)));
    const ink = far ? shade : '#789aa6';
    paint(c,front ?
      'M-2 -3 Q-2 1 -.8 3 L-.2 8 L.3 9 L-.3 15 L-.8 16 L-.4 18 H1.6 L.2 16 L1.2 9 Q1.6 8 .8 7 Q.5 4 2 -3Z' :
      'M-4 -4 Q-5 0 -2 4 L-3 8 L-2.5 9 L-1.2 15 L-1.6 16 L-1 18 H1 L-.5 16 L-1.3 9 Q-.9 7 2.7 3 Q3.5 1 3 -3Z',
      ink);
    if (!far) paint(c,front ? 'M2 -3 Q.5 4 .8 7 Q1.6 8 1.2 9 L.2 16' :
      'M-4 -4 Q-5 0 -2 4 L-3 8 L-1.2 15',null,frost,.57);
    c.restore();
  }
  function antlers(c, facing) {
    // Tines diverge as the face moves into a three-quarter view.
    c.save();
    c.translate(1.2,-2.1);
    c.scale(.87*facing-.62*(1-Math.abs(facing)),.97);
    paint(c,'M0 0 C.5 -5 -6 -7 -6 -13 Q-6 -16 -3 -18 M-5 -10 Q-10 -12 -10.6 -16 M-6 -13 Q-7.3 -15 -7.7 -19 M-1 -4 Q2 -6 .8 -10 M-3 -7 Q-3 -10 -2 -12',null,'#cbcab2',.68);
    c.restore();
    c.save();
    c.translate(-1.3,-2.3);
    c.scale(.97*facing+.62*(1-Math.abs(facing)),1);
    paint(c,'M0 0 C-.8 -5 -12 -6 -12.7 -15 C-11.5 -8 -1 -7 .9 .4Z',moon);
    paint(c,'M-3 -3.4 Q-1.4 -7 -3.6 -9.3 M-7 -6 C-6.4 -9 -9.6 -11 -8.4 -15 M-8 -12 Q-6 -13 -6.6 -15.7 M-10 -8 Q-15 -9 -17.3 -13.6 M-11.3 -10 Q-14.8 -14 -13.5 -18 M-12.4 -13 Q-10.5 -15.5 -11.5 -17.5',null,moon,.71);
    c.restore();
  }
  function head(c, deer, t, dip, turn) {
    const facing = Math.cos(turn*Math.PI);
    const profile = Math.abs(facing);
    const tilt = -.15 + Math.sin(t*1.34)*.038 + dip*.79;
    const x = 16 + dip*8.4 - turn*11.6 + Math.sin(t*.8)*.6;
    const y = -36 + dip*27.5 + (deer.calf ? 2*(1-dip) : 0) + Math.sin(t*1.06)*.3;
    c.save();
    c.translate(7,-21);
    const length = Math.hypot(x-7,y+21);
    c.rotate(Math.atan2(y+21,x-7));
    c.scale(length/18,1);
    paint(c,'M-2 -5 Q4 -4.6 8 -3 Q14 -1.7 18 -2.4 L18 2 Q14 1.6 10 3.8 Q1 7.5 -2 4Z',coat(c,-5,11));
    paint(c,'M-3 -5 Q4 -4.6 8 -3 Q14 -1.7 18 -2.4 M18 2 Q14 1.6 10 3.8 Q8 5 5 5.5',null,moon,.69);
    c.restore();
    c.save();
    c.translate(x,y);
    // The cheeks foreshorten independently, so a glance back passes through
    // a front view instead of flipping a flat silhouette from right to left.
    c.rotate(tilt*facing);
    for(const side of [-1,1]) {
      c.save();
      c.translate(side*1.4,-1.5);
      c.scale(side,1);
      c.rotate(-.48*Math.max(0,facing*side)+.29*Math.sin(t*1.69)**17);
      paint(c,'M0 0 Q.3 -3.6 5.3 -4.5 Q4.5 -.6 0 0Z',shade,moon,.61);
      c.restore();
    }
    if(deer.stag) antlers(c,facing);
    const nose=9.45*facing;
    const jaw=5.7-2.45*profile;
    c.beginPath();
    c.moveTo(-3.5,-.2);
    c.bezierCurveTo(-3.5,-4.5,3.5,-4.5,3.5,-.2);
    c.quadraticCurveTo(4.5+2.5*facing,1,nose+1,jaw);
    c.lineTo(nose-.7,jaw+1.15);
    c.quadraticCurveTo(-3.9+3.5*facing,4,-3.5,-.2);
    c.closePath();
    c.fillStyle=coat(c,-3.4,9.2);
    c.fill();
    c.strokeStyle=moon;
    c.lineWidth=.53;
    c.stroke();
    bead(c,nose,jaw,.94,'#142e42');
    for (const side of [-1,1]) {
      const eye=Night.smooth(-.71,-.16,side*facing);
      if (!eye) continue;
      bead(c,side*2.48+.94*facing,-.39,.87*eye,'#102735');
      bead(c,side*2.42+.94*facing,-.71,.32*eye,'#fff7db');
    }
    c.restore();
  }
  function animal(c,d,t) {
    const u=((t+d.start)/d.period)%1;
    const envelope=(a,b,end,out)=>Night.smooth(a,b,u)*(1-Night.smooth(end,out,u));
    const graze=envelope(.07,.21,.48,.57);
    const dip=graze*(d.stag ? .16 : .983+.014*Math.sin(t*3.16));
    const turn=envelope(.66,.741,.825,.91);
    const stretch=d.stag ? 0 : envelope(.078,.14,.53,.60);
    const beat=t+d.start;
    c.lineJoin=c.lineCap='round';
    leg(c,-8,false,true,stretch);
    leg(c,8,true,true,stretch);
    c.save();
    c.translate(-12,-23);
    c.rotate(.22*Math.sin(beat*1.22)**7);
    paint(c,'M0 0 Q-3 1 -4 5 Q-1 4 1 1Z',frost);
    c.restore();
    paint(c,'M-13 -19 C-14 -24 -11 -27 -6 -26 C-2 -25 2 -25.7 6 -26 Q13 -26 12 -19 C11 -15 7 -14 3 -15.5 Q0 -17 -6 -16 Q-12 -15 -13 -19Z',coat(c,-26,11));
    leg(c,-9,false,false,stretch);
    leg(c,8,true,false,stretch);
    paint(c,'M-13 -20 C-14 -24 -11 -27 -6 -26 C-2 -25 2 -25.7 6 -26',null,moon,.83);
    paint(c,'M-10 -25 Q-14 -24 -12 -19 L-11 -18 Q-12 -22 -8 -24Z',frost);
    head(c,d,beat,dip,turn);
    for(let i=0;i<(d.calf?13:7);i++) {
      const k=i*2.39996;
      const light=.5+.5*Math.sin(k+beat*1.67);
      bead(c,-9+(i*7%13),-21.7+Math.sin(k)*1.75,.34+light*.32,Night.rgba(Night.gold,.49+.5*light));
    }
    if(!d.distant) {
      const pulse=(.5+.5*Math.sin(beat*1.26))**4;
      Night.glow(c,-5,-22,5.8,4.2,Night.gold,pulse*.39);
      Night.glint(c,-5,-22,2.7,Night.gold,pulse*.92,.2);
    }
  }
  return function drawHerd(ctx,box,view,t,zoom,dy,maxSkirt) {
    const {w,h}=box;
    const weight=view.camera?.weight || 0;
    const fade=1-Night.smooth(.04,.45,weight);
    if (fade<=0) return;
    const room=box.tall*maxSkirt*1.22*box.xScale*1.045;
    const dx=w*(1-zoom)*(.5+.13*Math.sin(view.camera?.yaw||0));
    for (const d of herd) {
      const width=d.right ? w-box.cx-room : box.cx-room;
      if(width<32 || (d.calf && width<188) || (d.distant && width<300)) continue;
      const scale=Math.min(width/76,Night.clamp(h/860,.67,1.64))*d.scale*zoom;
      const edge=Math.min(31*scale,width*.45);
      const x0=Night.mix(edge,width-edge,d.x)+(d.right?w-width:0);
      const x=x0*zoom+dx, y=d.ground*h*zoom+dy;
      const gap=Math.abs(x-view.cx)-view.tall*maxSkirt*view.spread*view.xScale;
      const alpha=fade*Night.smooth(16,32,gap/scale)*(d.distant ? .49 : .86);
      if(alpha<=0)continue;
      ctx.save();
      ctx.globalAlpha=alpha;
      ctx.translate(x,y);
      ctx.scale(scale*d.dir,scale);
      Night.glow(ctx,0,0,21,2.5,[6,23,41],.92);
      Night.glow(ctx,0,.6,14,1.1,[169,223,235],.27);
      animal(ctx,d,t);
      ctx.restore();
    }
  };
})();
