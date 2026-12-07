function prepare(canvas) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const pixelRatio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * pixelRatio;
  canvas.height = height * pixelRatio;
  const context = canvas.getContext('2d');
  context.scale(pixelRatio, pixelRatio);
  return {context,width,height};
}

function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function heroArt(canvas) {
  const {context:ctx,width:w,height:h} = prepare(canvas);
  if (!w || !h) return;
  const arabic = document.documentElement.lang === 'ar';
  const light = document.documentElement.dataset.theme === 'light';
  const center = {x:w*(w<460?.50:.53),y:h*.53};
  const size = Math.min(w/8.2,h/5.2);
  const violet = arabic ? (light?'#a34883':'#ec87c4') : (light?'#714dc8':'#ad96f6');
  const green = arabic ? (light?'#a6572d':'#ffca91') : (light?'#547a39':'#d2f3a0');
  const project = (x,y,z) => [center.x+(x-y)*size*.93,center.y+(x+y)*size*.44-z*size*.65];
  function stroke(points,color,line=1) {
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.strokeStyle=color;
    ctx.lineWidth=line;
    ctx.stroke();
  }
  const floor = -1.37;
  for(let i=-3;i<=3.01;i+=.5){
    stroke([project(i,-3,floor),project(i,3,floor)],violet+(i===0?'76':'26'));
    stroke([project(-3,i,floor),project(3,i,floor)],violet+(i===0?'76':'26'));
  }
  stroke([project(0,0,floor),project(0,0,2.15)],violet+'76');
  const surface=(x,y)=>.36*(x*x-y*y);
  const gradient = ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,violet+'35');
  gradient.addColorStop(.5,violet);
  gradient.addColorStop(1,green+'dd');
  for(let i=-2.48;i<=2.49;i+=.248){
    const u=[],v=[];
    for(let j=-2.48;j<=2.49;j+=.062){
      u.push(project(i,j,surface(i,j)));
      v.push(project(j,i,surface(j,i)));
    }
    stroke(u,Math.abs(i)<.02?green:gradient,Math.abs(i)<.02?1.7:.8);
    stroke(v,gradient,.86);
  }
  const [x,y]=project(0,0,0);
  ctx.fillStyle=green;
  ctx.beginPath();ctx.arc(x,y,3.2,0,2*Math.PI);ctx.fill();
  ctx.font='12px ui-monospace, Consolas, monospace';
  for(const [label,point] of [['x',project(3,0,floor)],['y',project(0,3,floor)],['z',project(0,0,2.15)]]){
    ctx.fillText(label,point[0]+5,point[1]+1);
  }
}

function chart(canvas, chapter, mode, amount) {
  const {context:ctx,width:w,height:h}=prepare(canvas);
  const accent=css('--violet'), green=css('--accent'), grid=css('--line'), muted=css('--muted');
  const x0=w/2,y0=h/2,step=Math.min(w,h)/7.7;
  const X=x=>x0+x*step, Y=y=>y0-y*step;
  function path(points,color=accent,weight=2, dash=[]) {
    ctx.setLineDash(dash);
    ctx.strokeStyle=color;
    ctx.lineWidth=weight;
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function curve(fn,min,max,color,weight=2) {
    path(Array.from({length:101},(_,i)=>{const x=min+(max-min)*i/100;return [x,fn(x)]}),color,weight);
  }
  function dot(x,y,color=green){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(X(x),Y(y),4,0,Math.PI*2);ctx.fill();
  }
  function shade(points,color){
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y)));
    ctx.closePath();ctx.globalAlpha=.23;ctx.fillStyle=color;ctx.fill();ctx.globalAlpha=1;
  }
  if (!w || !h) return '';
  ctx.font='11px ui-monospace,Consolas,monospace';
  for(let i=-12;i<=12;i++){
    path([[i,-10],[i,10]],grid,.65);
    path([[-12,i],[12,i]],grid,.65);
  }
  path([[-12,0],[12,0]],muted,.76); path([[0,-10],[0,10]],muted,.76);
  ctx.fillStyle=muted;
  ctx.fillText('x',w-13,y0-6);ctx.fillText(chapter===3?'f(x)':'y',x0+5,13);
  if(chapter===0){
    const p=Number(amount);
    if(mode==='disk'){
      const points=Array.from({length:121},(_,i)=>[2*Math.cos(i/120*Math.PI*2),2*Math.sin(i/120*Math.PI*2)]);
      shade(points,accent);path(points,accent,2,[5,4]);dot(p,0,green);
      return 'x² + y² < 4  ·  ('+p.toFixed(1)+', 0) '+(Math.abs(p)<2?'∈ D':'∉ D');
    }
    if(mode==='wedge'){
      shade([[0,0],[w/step,h/step],[-w/step,h/step]],accent);
      path([[0,0],[10,10]],accent);path([[0,0],[-10,10]],accent,2,[5,4]);dot(p,1.4,green);
      return 'y ≥ x, y > −x  ·  ('+p.toFixed(1)+', 1.4) '+(p<=1.4&&p>-1.4?'∈ D':'∉ D');
    }
    shade([[-1,-1],[1,-1],[1,1],[-1,1]],accent);
    path([[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]],accent);dot(p,.65,green);
    return '[−1, 1] × [−1, 1]  ·  ('+p.toFixed(1)+', 0.65) '+(Math.abs(p)<=1?'∈ D':'∉ D');
  }
  if(chapter===1){
    const m=Number(amount), bound=3.5;
    path([[-bound,-bound*m],[bound,bound*m]],accent,2);
    dot(0,0);dot(1.1,1.1*m);
    return 'y = '+m.toFixed(2)+'x  ·  2m/(1 + m²) = '+(2*m/(1+m*m)).toFixed(3);
  }
  if(chapter===2){
    const value=Number(amount);
    path([[0,0],[3.5,3.5]],accent,1.4,[3,4]);dot(1,1,accent);dot(value,value,green);
    return 'λ = '+value.toFixed(2)+'  ·  f(λ, λ) = '+(4*value*value).toFixed(2)+' = 4λ²';
  }
  if(chapter===3){
    const x=Number(amount);
    curve(a=>Math.exp(a),-4,4,accent);
    curve(a=>1+a+a*a/2,-4,4,green);
    path([[x,0],[x,Math.exp(x)]],muted,1,[3,4]);
    dot(x,Math.exp(x),accent);dot(x,1+x+x*x/2,green);
    return 'x = '+x.toFixed(2)+'  ·  eˣ − T₂ = '+(Math.exp(x)-(1+x+x*x/2)).toFixed(4);
  }
  if(mode==='leibniz'){
    const a=Number(amount);
    const samples=Array.from({length:65},(_,i)=>{const x=a+a*i/64;return [x,.26*(x*x+a)]});
    shade([[a,0],...samples,[2*a,0]],accent);
    curve(x=>.26*(x*x+a),-3.7,3.7,accent);
    dot(a,.26*(a*a+a),green);dot(2*a,.26*(4*a*a+a),green);
    return 'u = '+a.toFixed(2)+'  ·  v = '+(2*a).toFixed(2)+'  ·  J′(a) = '+(7*a*a+2*a).toFixed(2);
  }
  const theta=Number(amount)*Math.PI/180;
  const curvature=Math.cos(2*theta);
  curve(t=>curvature*t*t,-3,3,accent);dot(0,0);
  return 'θ = '+amount+'°  ·  z(t) = ('+curvature.toFixed(2)+')t²';
}

window.studyVisuals = {heroArt,chart};
