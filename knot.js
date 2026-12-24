(() => {
  'use strict';
  const canvas = document.getElementById('knot');
  const ctx = canvas.getContext('2d');
  const toggle = document.getElementById('motion');
  const reset = document.getElementById('reset');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos, PI, hypot} = Math;
  const turn = 2 * PI;
  const count = 256, ribs = 42, radius = 0.694;
  const curve = t => [sin(t) + 2 * sin(2*t), cos(t) - 2*cos(2*t), -sin(3*t)];
  const unit = v => v.map(x => x / hypot(...v));
  const cross = ([a,b,c], [d,e,f]) => [b*f-c*e, c*d-a*f, a*e-b*d];
  const sub = (v,w) => v.map((x,i) => x - w[i]);
  // Resample the trefoil by arc length to keep the ink dots evenly spaced.
  const samples = 2048, distance = [0];
  let prev = curve(0);
  for (let i = 1; i <= samples; i++) {
    const p = curve(turn*i/samples);
    distance.push(distance[i-1] + hypot(...sub(p,prev)));
    prev = p;
  }
  const points = [], centers = [];
  let step = 1;
  for (let i=0; i<count; i++) {
    const s = i * distance[samples] / count;
    while (s > distance[step]) step++;
    const u = (s-distance[step-1]) / (distance[step]-distance[step-1]);
    const t = turn*(step-1+u)/samples;
    const p = curve(t);
    centers.push({pos:p});
    const tangent = unit(sub(curve(t+0.001),curve(t-0.001)));
    const b = unit(cross(tangent,[0,0,1])), c = cross(tangent,b);
    for (let j=0; j<ribs; j++) {
      const a = turn * (j/ribs + i/count);
      const normal = b.map((x,k) => x*cos(a)+c[k]*sin(a));
      const pos = p.map((x,k) => x + radius*normal[k]);
      points.push({pos,normal, band: i>=6 && i<89, index:i});
    }
  }

  let pitch, yaw, roll, width, height, scale, pixelRatio;
  let playing=false, frame=0, last=0, inView=true, drag=null;
  function pose() { pitch=-0.18; yaw=0.25; roll=-0.38; }
  function draw() {
    if (!width || !height) return;
    const a=sin(pitch), b=cos(pitch), c=sin(yaw), d=cos(yaw), e=sin(roll), f=cos(roll);
    const xx=f*d-e*a*c, xy=-e*b, xz=f*c+e*a*d;
    const yx=e*d+f*a*c, yy=f*b, yz=e*c-f*a*d;
    const zx=-b*c, zy=a, zz=b*d;
    let l=Infinity, r=-Infinity, top=Infinity, bottom=-Infinity;
    const visible=[];
    for (const pt of points) {
      const [i,j,k] = pt.normal;
      const nz=zx*i+zy*j+zz*k;
      if (nz < -0.04) continue;
      const [x,y,z]=pt.pos;
      pt.x=xx*x+xy*y+xz*z;
      pt.y=yx*x+yy*y+yz*z;
      pt.z=zx*x+zy*y+zz*z;
      pt.light=0.5+0.5*(0.78*nz-0.4*(xx*i+xy*j+xz*k)-0.48*(yx*i+yy*j+yz*k));
      pt.front=nz;
      visible.push(pt);
      if(pt.x<l)l=pt.x;if(pt.x>r)r=pt.x;
      if(pt.y<top)top=pt.y;if(pt.y>bottom)bottom=pt.y;
    }
    const scaleNow = Math.min(width*.96/(r-l),height*.95/(bottom-top),scale);
    const dx=(width-scaleNow*(r+l))/2,dy=(height-scaleNow*(top+bottom))/2;
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    ctx.clearRect(0,0,width,height);
    // The tube is a sweep of spheres. Suppress dots hidden by a nearer arc.
    for(const q of centers) {
      const [x,y,z]=q.pos;
      q.x=xx*x+xy*y+xz*z; q.y=yx*x+yy*y+yz*z; q.z=zx*x+zy*y+zz*z;
    }
    const colors=[[],[]], cutoff=(radius+.032)**2;
    for (const p of visible) {
      let hidden=false;
      for (let j=0;j<count;j++) {
        const gap=Math.abs(p.index-j);
        if(gap<12 || gap>count-12)continue;
        const q=centers[j];
        if(q.z>p.z && (q.x-p.x)**2+(q.y-p.y)**2<cutoff) {hidden=true; break;}
      }
      if(!hidden){
        p.r=scaleNow*(0.021+0.03*(1-p.light)+0.001*(1-p.front));
        colors[p.band?1:0].push(p);
      }
    }
    colors.forEach((group,i)=>{
      ctx.fillStyle=i?'#df4521':'#1d2727';
      ctx.beginPath();
      for(const p of group) {
        const u=dx+p.x*scaleNow,v=dy+p.y*scaleNow;
        ctx.moveTo(u+p.r,v);ctx.arc(u,v,p.r,0,turn);
      }
      ctx.fill();
    });
  }
  function resize() {
    width=canvas.clientWidth; height=canvas.clientHeight;
    pixelRatio=Math.max(1.5,Math.min(3,window.devicePixelRatio||1));
    canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(height*pixelRatio);
    scale=height/6.38;
    draw();
  }
  function animate(time) {
    if (!playing || !inView || document.hidden) {frame=0;last=0;return;}
    if (!last)last=time;
    if (time-last>=40) {
      roll+=Math.min(80,time-last)*0.000095;last=time;draw();
    }
    frame=requestAnimationFrame(animate);
  }
  function motion(on) {
    playing=on;
    toggle.classList.toggle('playing',playing);
    const label=on?toggle.dataset.stop:toggle.dataset.start;
    toggle.setAttribute('aria-label',label);toggle.title=label;
    if (frame) cancelAnimationFrame(frame);
    frame=0;last=0;
    if (on && inView && !document.hidden) frame=requestAnimationFrame(animate);
  }
  toggle.addEventListener('click',()=>motion(!playing));
  reset.addEventListener('click',()=>{motion(false);pose();draw()});
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(hypot(x,y)<3)return;
    if(playing)motion(false);
    yaw=drag.yaw+x*.012;pitch=drag.pitch-y*.012;draw();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
  canvas.addEventListener('keydown',e=>{
    const step={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowDown:[0,-.13],ArrowUp:[0,.13]}[e.key];
    if(!step)return;
    e.preventDefault();motion(false);yaw+=step[0];pitch+=step[1];draw();
  });
  const language=document.getElementById('switch');
  function syncLanguage() {
    const hash=location.hash.slice(1);
    if(['winding','compiler','audio','pintos','research','projects','about','top'].includes(hash)){
      language.hash=hash;
      const section=document.getElementById(hash);
      if(section.tagName==='DETAILS')section.open=true;
    } else language.hash='';
  }
  syncLanguage();
  window.addEventListener('hashchange',syncLanguage);
  document.addEventListener('visibilitychange',()=>motion(playing));
  reduce.addEventListener('change',e=>{if(e.matches)motion(false)});
  pose();resize();motion(!reduce.matches);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;motion(playing)}).observe(canvas);
})();
