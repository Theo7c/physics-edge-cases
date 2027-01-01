'use strict';
const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
const pathFrom=(points)=>points.map((p,i)=>(i?'L':'M')+p[0].toFixed(3)+','+p[1].toFixed(3)).join(' ');
const fmt=(x,n=2)=>Number(x).toFixed(n);
function shape(tag,attrs){const q=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>q.setAttribute(k,v));return q;}
let timers={};
function animate(key,slider,button,update){if(timers[key]){clearInterval(timers[key]);delete timers[key];button.textContent='Play';return}if(Number(slider.value)>=.99)slider.value=0;button.textContent='Pause';timers[key]=setInterval(()=>{slider.value=Math.min(.99,Number(slider.value)+.01);update();if(Number(slider.value)>=.99){clearInterval(timers[key]);delete timers[key];button.textContent='Play'}},75)}
const fluidT=$('fluidT'), fluidPlay=$('fluidPlay');
const curvePts=Array.from({length:100},(_,i)=>i/100);
$('energyCurve').setAttribute('d',pathFrom(curvePts.map(t=>[325*t,248*(1-Math.sqrt(1-t))])));
$('ampCurve').setAttribute('d',pathFrom(curvePts.map(t=>[325*t,248*(1-(1/Math.sqrt(1-t)-1)/9)])));
function fluid(){const t=Number(fluidT.value),l=Math.sqrt(1-t),amp=1/l;let g=$('fluidRings');g.replaceChildren();for(let i=0;i<10;i++){let ratio=(i+1)/10,r=112*l*ratio;let wave=[];for(let j=0;j<=95;j++){let a=2*Math.PI*j/95;let z=r*(1+.07*Math.sin(a*4+i+t*9));wave.push([171+z*Math.cos(a),158+z*Math.sin(a)])}g.appendChild(shape('path',{d:pathFrom(wave),stroke:i%3===0?'#ffc46d':'#5fe3e1',fill:'none','stroke-width':1.4+1.4*t,opacity:.26+.07*i}))} $('fluidGlow').setAttribute('r',Math.max(7,42*l));$('fluidTime').setAttribute('x1',325*t);$('fluidTime').setAttribute('x2',325*t);$('fluidTimeVal').textContent=fmt(t);$('fluidWidth').textContent=fmt(l,3);$('fluidAmp').textContent=fmt(amp)+'×';$('fluidEnergy').textContent=fmt(l,3);}
fluidT.addEventListener('input',fluid);fluidPlay.addEventListener('click',()=>animate('fluid',fluidT,fluidPlay,fluid));$('fluidReset').addEventListener('click',()=>{if(timers.fluid){clearInterval(timers.fluid);delete timers.fluid;fluidPlay.textContent='Play'}fluidT.value=0;fluid()});fluid();
const gMode=$('gravityMode'),gT=$('gravityT'),gPlay=$('gravityPlay');function gR(mode,t){return mode==='finite'?1/(1-t):mode==='super'?1+Math.pow(10*t,2):1+10*t}
const gY=R=>248*(1-Math.min(1,Math.log(R)/Math.log(100)));
function gravity(){const mode=gMode.value,t=Number(gT.value),r=gR(mode,t),n=mode==='finite'?6:mode==='super'?5:3;
$('escapeCurve').setAttribute('d',pathFrom(curvePts.map(s=>[325*s,gY(gR(mode,s))])));let x=325*t;$('gravityTime').setAttribute('x1',x);$('gravityTime').setAttribute('x2',x);$('escapeDot').setAttribute('cx',x);$('escapeDot').setAttribute('cy',gY(r));$('gravityEnd').textContent=mode==='finite'?'t → 1':'t = 10 (continues)';
let radius=30+78*Math.log(r)/Math.log(100);let group=$('bodies');group.replaceChildren();for(let i=0;i<n;i++){let a=2*Math.PI*i/n+.35+t*.7;let rad=radius*(.88+.12*Math.sin(i*4+1));group.append(shape('line',{x1:167,y1:160,x2:167+rad*Math.cos(a),y2:160+rad*Math.sin(a),stroke:'#3c506d','stroke-dasharray':'3 4'}));group.append(shape('circle',{cx:167+rad*Math.cos(a),cy:160+rad*Math.sin(a),r:6+(i%3===0?2:0),fill:i%2?'#a89bff':'#5fe3e1'}))}
$('gravityTimeVal').textContent=mode==='finite'?fmt(t):fmt(10*t);$('gravityRadius').textContent=fmt(r)+'×';$('gravityThreshold').textContent=mode==='finite'?'6+ bodies':mode==='super'?'5+ bodies':'Contrast';}
gT.addEventListener('input',gravity);gMode.addEventListener('change',()=>{gT.value=.6;gravity()});gPlay.addEventListener('click',()=>animate('gravity',gT,gPlay,gravity));gravity();
function cosmic(){const visible=$('cosmicMode').value==='visible';$('hiddenHorizon').style.display=visible?'none':'';$('visibleRays').style.display=visible?'':'none';$('cosmicModeLabel').textContent=visible?'Visible model':'Hidden model';} $('cosmicMode').addEventListener('change',cosmic);cosmic();
let branches=true;$('branchToggle').addEventListener('click',()=>{branches=!branches;$('futureB').style.display=branches?'':'none';$('branchToggle').textContent=branches?'Show two extensions':'Show one extension';$('branchToggle').setAttribute('aria-pressed',String(branches))});
const root=(m,sign)=>(1+sign*Math.sqrt(Math.max(0,1-16*m)))/4;const py=a=>210*(1-a/.5);const vp=Array.from({length:126},(_,i)=>i*.0005);
$('vaidyaPlus').setAttribute('d',pathFrom(vp.map(m=>[6000*m,py(root(m,1))])));$('vaidyaMinus').setAttribute('d',pathFrom(vp.map(m=>[6000*m,py(root(m,-1))])));
let exactThreshold=false;function vaidya(){const mu=exactThreshold?1/16:Number($('muSlider').value),D=1-16*mu;const x=6000*mu;$('vaidyaCursor').setAttribute('x1',x);$('vaidyaCursor').setAttribute('x2',x);for(const [id,s] of [['vaidyaDot1',1],['vaidyaDot2',-1]]){const dot=$(id);dot.style.display=D<0?'none':'';dot.setAttribute('cx',x);dot.setAttribute('cy',py(root(mu,s)))}$('muValue').textContent=fmt(mu,4);$('muDiscriminant').textContent=fmt(D,3);$('muRoot').textContent=D<0?'No real slope':fmt(root(mu,1),4);}
$('muSlider').addEventListener('input',()=>{exactThreshold=false;vaidya()});$('muThreshold').addEventListener('click',()=>{exactThreshold=true;$('muSlider').value=.0625;vaidya()});vaidya();

