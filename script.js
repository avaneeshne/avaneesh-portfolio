/* Cozy Corner: scene, settings, guide and sound. You don't need to edit this file. */
(()=>{
const C=window.CONTENT||{},$=s=>document.querySelector(s);
const WX=['clear','cloudy','rain','snow','fog'];
let S={tz:Intl.DateTimeFormat().resolvedOptions().timeZone,weather:'clear',auto:false,city:'',hour:null,sound:true,font:'readable',guided:false};
try{Object.assign(S,JSON.parse(localStorage.getItem('cozy')||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem('cozy',JSON.stringify(S))}catch(e){}};
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- content ---------- */
document.title=C.siteTitle||'Cozy Corner';
$('#name').textContent=C.name;$('#greeting').textContent=C.greeting;$('#tagline').textContent=C.tagline;
const extras=C.extraPages||[];
$('#about').innerHTML=`<div class="panel"><h2>About</h2>${(C.about||[]).map(p=>`<p>${esc(p)}</p>`).join('')}
<h3>Skills</h3>${(C.skills||[]).map(s=>`<span class="chip">${esc(s)}</span>`).join('')}</div>
<div class="panel"><h2>Education</h2>${(C.education||[]).map(e=>`<div class="edu"><b>${esc(e.school)}</b><br>${esc(e.degree)} <span class="soft">${esc(e.years)}</span><br>${esc(e.note)}</div>`).join('')}</div>
<div class="panel"><h2>Find me</h2>${(C.links||[]).map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' &nbsp; ')}</div>`;
$('#projects').innerHTML=`<h2 style="padding-left:4px">Projects</h2><div class="grid">${(C.projects||[]).map(p=>`<div class="panel"><b>${esc(p.title)}</b><p>${esc(p.description)}</p>${(p.tags||[]).map(t=>`<span class="chip">${esc(t)}</span>`).join('')}${p.link?`<p><a href="${esc(p.link)}" target="_blank" rel="noopener">Open</a></p>`:''}</div>`).join('')}</div>`;
extras.forEach(x=>{const s=document.createElement('section');s.className='page';s.id=x.id;s.innerHTML=`<div class="panel"><h2>${esc(x.title)}</h2>${(x.text||[]).map(p=>`<p>${esc(p)}</p>`).join('')}</div>`;$('#extras').appendChild(s)});
const pages=[['home','Home'],['about','About'],['projects','Projects'],...extras.map(x=>[x.id,x.title]),['settings','Settings']];
$('#links').innerHTML=pages.map(p=>`<a href="#${p[0]}" data-p="${p[0]}">${esc(p[1])}</a>`).join('');
function route(){const id=pages.some(p=>p[0]===location.hash.slice(1))?location.hash.slice(1):'home';
 document.querySelectorAll('.page').forEach(e=>e.classList.toggle('on',e.id===id));
 document.querySelectorAll('#links a').forEach(a=>a.classList.toggle('on',a.dataset.p===id));scrollTo(0,0)}
addEventListener('hashchange',route);route();

/* ---------- settings ---------- */
function cityBox(el,done){el.innerHTML=`<p>Search your city to set the time zone and live weather.</p><div class="row"><input type="text" placeholder="e.g. Hyderabad" value="${esc(S.city)}"><button>Find</button></div><p class="soft" role="status"></p>`;
 const inp=el.querySelector('input'),st=el.querySelector('p.soft'),go=async()=>{if(!inp.value.trim())return;st.textContent='Looking...';
  try{st.textContent='Found '+await lookup(inp.value.trim());done&&done()}catch(e){st.textContent='Could not find that city or reach the weather service. Pick the weather yourself below.'}};
 el.querySelector('button').onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()}}
function wxButtons(el){el.innerHTML=WX.map(w=>`<button data-w="${w}">${w}</button>`).join('');
 el.onclick=e=>{const w=e.target.dataset.w;if(w){S.weather=w;S.auto=false;save();apply()}}}
const WMAP=c=>(c>=71&&c<=77)||c===85||c===86?'snow':(c>=51&&c<=67)||(c>=80&&c<=82)||c>=95?'rain':c===45||c===48?'fog':c>=2?'cloudy':'clear';
async function weatherFor(p){const w=await(await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=weather_code`)).json();return WMAP(w.current.weather_code)}
async function lookup(city){const j=await(await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(city))).json();
 const p=j.results&&j.results[0];if(!p)throw 0;S.tz=p.timezone||S.tz;S.city=p.name;S.lat=p.latitude;S.lon=p.longitude;S.weather=await weatherFor(p);S.auto=true;S.hour=null;save();apply();return p.name+(p.country?', '+p.country:'')}
setInterval(async()=>{if(S.auto&&S.lat!=null)try{S.weather=await weatherFor({latitude:S.lat,longitude:S.lon});apply()}catch(e){}},18e5);
const tzs=(Intl.supportedValuesOf?Intl.supportedValuesOf('timeZone'):['UTC',S.tz]);
$('#tz').innerHTML=tzs.map(z=>`<option>${esc(z)}</option>`).join('');
$('#tz').onchange=e=>{S.tz=e.target.value;save();apply()};
$('#real').onchange=e=>{S.hour=e.target.checked?null:Math.round(clockHour()*4)/4;save();apply()};
$('#hr').oninput=e=>{S.hour=+e.target.value;save();apply()};
$('#snd').onchange=e=>{S.sound=e.target.checked;save();S.sound?startAudio():stopAudio()};
$('#font').onchange=e=>{S.font=e.target.value;save();apply()};
$('#replay').onclick=()=>openGuide();
cityBox($('#cityBox'));wxButtons($('#wx'));
function apply(){document.body.className=S.font==='readable'?'':S.font;$('#tz').value=S.tz;$('#real').checked=S.hour===null;$('#hr').value=S.hour===null?clockHour():S.hour;$('#hr').disabled=S.hour===null;$('#snd').checked=S.sound;$('#font').value=S.font;
 document.querySelectorAll('[data-w]').forEach(b=>b.classList.toggle('sel',b.dataset.w===S.weather));
 if(ac&&rainG)rainG.gain.setTargetAtTime(S.weather==='rain'&&on?.07:0,ac.currentTime,1)}

/* ---------- first-visit guide ---------- */
let step=0;
function openGuide(){step=0;$('#guide').classList.add('on');drawGuide()}
function drawGuide(){const c=$('#gcard');
 if(step===0)c.innerHTML=`<h2>Welcome</h2><p>${esc(C.greeting)}</p><p>This cottage follows the time and weather where you are. Two quick questions, then you can look around.</p><p><button id="nx">Let's go</button> <button id="sk">Skip</button></p>`;
 if(step===1)c.innerHTML=`<h2>Where are you?</h2><div id="gc"></div><p><button id="nx">Next</button></p>`;
 if(step===2)c.innerHTML=`<h2>Weather and sound</h2><div id="gw" class="row"></div><p><label><input type="checkbox" id="gs" ${S.sound?'checked':''}> Soft sound (starts when you click Enter)</label></p><p><button id="nx">Enter the cottage</button></p>`;
 if(step===1)cityBox($('#gc'));if(step===2){wxButtons($('#gw'));apply();$('#gs').onchange=e=>{S.sound=e.target.checked}}
 $('#nx').onclick=()=>{if(step<2){step++;drawGuide()}else closeGuide()};if($('#sk'))$('#sk').onclick=closeGuide}
function closeGuide(){S.guided=true;save();$('#guide').classList.remove('on');apply();S.sound?startAudio():stopAudio();$('#snd').checked=S.sound}

/* ---------- time and colours ---------- */
function clockHour(){try{const p=new Intl.DateTimeFormat('en-GB',{timeZone:S.tz,hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date()),g=t=>+p.find(x=>x.type===t).value;return g('hour')%24+g('minute')/60}catch(e){const d=new Date();return d.getHours()+d.getMinutes()/60}}
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,t)=>{const x=hex(a),y=hex(b);return x.map((v,i)=>Math.round(v+(y[i]-v)*t))};
const KF=[[0,'#0b1030','#1c2250','#1f3a2f'],[5,'#2a2a5a','#e8895a','#2f5a3a'],[6.5,'#5b6ea8','#f6a35f','#5f9a4a'],[9,'#8cc8e8','#d8f0c0','#7cc35a'],[13,'#6ec0e8','#c8f0d0','#5fbf4f'],[17,'#7ab0d8','#f4d08a','#6aa84a'],[19,'#c0503c','#f08a4a','#4a7a3a'],[21,'#14183a','#3a2f5a','#25402f'],[24,'#0b1030','#1c2250','#1f3a2f']];
const NK=[[0,1],[5,1],[7,0],[17,0],[20,1],[24,1]];
function seg(K,h){let i=0;while(i<K.length-2&&h>=K[i+1][0])i++;return[K[i],K[i+1],(h-K[i][0])/(K[i+1][0]-K[i][0])]}
const rgb=c=>`rgb(${c})`,hexOf=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
function pal(h){const[a,b,t]=seg(KF,h);return[1,2,3].map(k=>mix(a[k],b[k],t))}
function night(h){const[a,b,t]=seg(NK,h);return a[1]+(b[1]-a[1])*t}

/* ---------- scene ---------- */
const cv=$('#scene'),g=cv.getContext('2d');let W,H,GY;
function size(){const a=innerWidth/innerHeight;if(a>=.8){H=100;W=Math.ceil(100*a)}else{W=80;H=Math.ceil(80/a)}cv.width=W;cv.height=H;GY=Math.round(H*.72)}
addEventListener('resize',size);size();
const R=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
const disc=(cx,cy,r,c)=>{for(let y=-r;y<=r;y++){const w=Math.floor(Math.sqrt(r*r-y*y));R(cx-w,cy+y,2*w+1,1,c)}};
const rnd=i=>{const x=Math.sin(i*127.1)*43758.5;return x-Math.floor(x)};
const parts=[...Array(80)].map((_,i)=>({x:rnd(i)*300,y:rnd(i+9)*120,s:.5+rnd(i+3)}));
function plant(x,y,t,k,pot){R(x-3,y-5,7,5,'#b5654a');R(x-4,y-6,9,2,'#c97a5c');const sw=Math.round(Math.sin(t/900+k));
 for(let i=0;i<3;i++){const l=(i-1)*3;R(x+l+sw,y-12-(i===1?3:0),1,7,'#2f7a3c');R(x+l-1+sw,y-14-(i===1?3:0),4,3,'#4fa34e');R(x+l+sw,y-15-(i===1?3:0),2,1,'#6cc063')}}
function bush(x,y,n){disc(x,y,4,'#2f7a3c');R(x-5,y,11,3,'#2f7a3c');R(x-2,y-3,3,2,'#4fa34e');if(n<.85){R(x-3,y-1,1,1,'#ff8fb1');R(x+2,y,1,1,'#ffd93d')}}
let H0=null,tgt=12,lastT=0,sec=0;
function frame(t){requestAnimationFrame(frame);
 if(t-sec>1000){sec=t;tgt=S.hour===null?clockHour():S.hour;$('#clock').textContent=new Intl.DateTimeFormat([], {timeZone:S.tz,hour:'numeric',minute:'2-digit'}).format(new Date())+' · '+S.weather}
 if(H0===null)H0=tgt;let d=((tgt-H0+36)%24)-12;H0=(H0+d*.06+24)%24;const h=H0,n=night(h),[top,bot,grass]=pal(h),cx=Math.round(W/2),W2=g;
 const dt=Math.min(.05,(t-lastT)/1000||.016);lastT=t;
 for(let y=0;y<GY;y+=2)R(0,y,W,2,rgb(mix(hexOf(top),hexOf(bot),y/GY)));
 g.globalAlpha=1;
 if(n>.2)for(let i=0;i<45;i++){g.globalAlpha=Math.max(0,n-.2)*(.5+.5*Math.sin(t/500+i*3))*(S.weather==='clear'?1:.4);R(rnd(i)*W,rnd(i+50)*GY*.7,1,1,'#fff')}
 g.globalAlpha=1;
 const sunUp=h>=6&&h<18,p=sunUp?(h-6)/12:((h<6?h+6:h-18))/12,ax=W*(.08+.84*p),ay=GY*.9-Math.sin(Math.PI*p)*GY*.75;
 if(sunUp){disc(ax,ay,7,Math.sin(Math.PI*p)<.35?'#ff9a4a':'#ffe27a')}else{disc(ax,ay,5,'#f4f1d8');disc(ax+2,ay-1,4,rgb(mix(hexOf(top),hexOf(bot),ay/GY)))}
 const nc=S.weather==='clear'?3:S.weather==='cloudy'?7:S.weather==='fog'?4:9,cc=rgb(mix(S.weather==='rain'||S.weather==='cloudy'?'#aab0ba':'#ffffff','#4a4f78',n*.8));
 for(let i=0;i<nc;i++){const x=((t/1000*(2+rnd(i)*3)+rnd(i+5)*(W+60))%(W+60))-30,y=6+rnd(i+2)*GY*.4;R(x,y,16,3,cc);R(x+3,y-2,9,2,cc);R(x+8,y+3,12,2,cc)}
 const hill=(off,amp,c)=>{g.fillStyle=c;for(let x=0;x<W;x++){const y=Math.round(GY-6-amp*(1+Math.sin(x/(9+off)+off)))*1;g.fillRect(x,y,1,GY-y+1)}};
 hill(3,4,rgb(mix(hexOf(grass),'#6b8fb5',.35)));hill(9,3,rgb(mix(hexOf(grass),'#2b4a30',.2)));
 R(0,GY,W,H-GY,rgb(grass));
 for(let i=0;i<30;i++)R(rnd(i+70)*W,GY+3+rnd(i+80)*(H-GY-3),2,1,rgb(mix(hexOf(grass),'#ffffff',.12)));
 /* path */const px=cx-8,by=GY+6;for(let y=by;y<H;y++){const k=y-by;R(px-4-(k>>2),y,9+(k>>1),1,rgb(mix('#d9b98a',hexOf(grass),.15)))}
 /* trees */[Math.max(10,cx-48),Math.min(W-10,cx+50)].forEach((tx,i)=>{const sw=Math.round(Math.sin(t/1200+i*2));R(tx-1,GY-8,3,14,'#6b4a32');disc(tx+sw,GY-14,8,'#2f7a3c');disc(tx-4+sw,GY-10,5,'#3d8f4a');disc(tx+4+sw,GY-18,5,'#4fa34e')});
 /* cottage */const bt=by-26,rt=bt-14;
 R(cx-22,bt,44,26,'#c58f5c');for(let y=bt+4;y<by;y+=4)R(cx-22,y,44,1,'#a8744a');R(cx-22,by-2,44,2,'#7a5538');
 R(cx+12,rt+1,6,13,'#7a4a3a');R(cx+11,rt,8,2,'#5a3a2a');
 for(let j=0;j<4;j++){const k=(t/70+j*9)%32;g.globalAlpha=Math.max(0,1-k/32)*.7;disc(cx+15+Math.sin(t/600+j)*2,rt-k,2+(k>>3),'#cfd2d8')}g.globalAlpha=1;
 for(let i=0;i<14;i++){const w=Math.round(i*1.9)+3;R(cx-w,rt+i,2*w,1,i%3===2?'#6e2d2a':'#8c3b36')}R(cx-30,rt+13,60,2,'#5a1f1d');
 R(px-4,by-14,9,14,'#5a3a2a');R(px-3,by-13,7,12,'#7a4f36');R(px+2,by-7,1,1,'#ffd93d');
 const wx=cx+5,wy=bt+7,lit=mix('#9ad0f0','#ffd27a',n),fl=n>.3?Math.sin(t/180)*.06:0;
 R(wx-1,wy-1,14,12,'#5a3a2a');R(wx,wy,12,10,rgb(lit.map(v=>Math.min(255,Math.round(v*(1+fl))))));R(wx+5,wy,2,10,'#5a3a2a');R(wx,wy+4,12,1,'#5a3a2a');
 R(wx+2,wy+7,3,3,'#b5654a');R(wx+2,wy+4,1,3,'#2f7a3c');R(wx+3,wy+3,2,2,'#4fa34e');
 R(wx-2,wy+11,16,3,'#6b4a32');for(let i=0;i<5;i++)R(wx+i*3,wy+10,2,2,i%2?'#ff8fb1':'#ffd93d');
 plant(cx-27,by,t,1);plant(cx+27,by,t,4);bush(cx-34,by-1,.2);bush(cx+36,by-1,.9);bush(Math.max(6,cx-62),GY+10,.5);bush(Math.min(W-6,cx+64),GY+12,.2);
 /* weather */
 if(S.weather==='rain'||S.weather==='snow'){g.globalAlpha=S.weather==='rain'?.7:.9;parts.forEach(q=>{q.y+=dt*(S.weather==='rain'?110:18)*q.s;q.x+=S.weather==='rain'?-dt*8:Math.sin(t/700+q.s*9)*.15;if(q.y>H){q.y=-4;q.x=rnd(q.s*99+t)*W}if(q.x<0)q.x+=W;
  S.weather==='rain'?R(q.x%W,q.y,1,3,'#9ec9ff'):R(q.x%W,q.y,1,1,'#fff')});g.globalAlpha=1}
 if(S.weather==='rain'){g.fillStyle='rgba(40,50,70,.22)';g.fillRect(0,0,W,H)}
 if(S.weather==='fog'){g.fillStyle='rgba(225,228,232,.42)';g.fillRect(0,0,W,H);for(let i=0;i<5;i++){g.fillStyle='rgba(235,238,240,.25)';g.fillRect(((t/90+i*40)%(W+60))-30,GY-12+i*5,40,3)}}
 if(S.weather==='cloudy'){g.fillStyle='rgba(120,130,140,.12)';g.fillRect(0,0,W,H)}
 /* night tint, then lights */
 g.fillStyle=`rgba(8,10,40,${n*.42})`;g.fillRect(0,0,W,H);
 if(n>.15){g.globalAlpha=n*.28;disc(wx+6,wy+5,14,'#ffcf6e');R(wx-2,by,16,H-by,'#ffcf6e');g.globalAlpha=1;
  const cols=['#ff6b6b','#ffd93d','#6bcb77','#4d96ff'];
  for(let i=0,x=cx-20;x<=cx+20;x+=4,i++){const y=bt+1+Math.round(2.5*Math.sin(Math.PI*(x-cx+20)/40));g.globalAlpha=n*.3;disc(x,y+1,3,cols[i%4]);g.globalAlpha=n*(.65+.35*Math.sin(t/300+i*1.7));R(x,y,2,2,cols[i%4])}
  g.globalAlpha=n*.35;disc(px-8,by-14,6,'#ffb347');g.globalAlpha=n;R(px-9,by-16,3,4,'#ffd27a');g.globalAlpha=1;
  if(S.weather!=='rain'&&S.weather!=='snow'&&S.weather!=='fog')for(let i=0;i<16;i++){const x=rnd(i)*W+Math.sin(t/900+i)*5,y=GY-4+rnd(i+30)*(H-GY)*.8+Math.cos(t/700+i*2)*3,a=n*(.4+.6*Math.max(0,Math.sin(t/500+i*2)));g.globalAlpha=a*.3;disc(x,y,2,'#d8ff6a');g.globalAlpha=a;R(x,y,1,1,'#f4ffb0')}g.globalAlpha=1}
}
requestAnimationFrame(frame);

/* ---------- soft sound (made in the browser, no files) ---------- */
let ac,rainG,on=false;
function startAudio(){try{if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();const m=ac.createGain();m.gain.value=.9;m.connect(ac.destination);window._m=m;
  [130.8,196,261.6,329.6].forEach((f,i)=>{const o=ac.createOscillator(),v=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();o.frequency.value=f;v.gain.value=.025;l.frequency.value=.06+i*.03;lg.gain.value=.015;l.connect(lg);lg.connect(v.gain);o.connect(v);v.connect(m);o.start();l.start()});
  const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=b;n.loop=true;f.type='lowpass';f.frequency.value=1100;rainG=ac.createGain();rainG.gain.value=0;n.connect(f);f.connect(rainG);rainG.connect(m);n.start();
  setInterval(()=>{if(!on||Math.random()<.4)return;const o=ac.createOscillator(),v=ac.createGain(),f=[523.3,587.3,659.3,784,880][Math.floor(Math.random()*5)]/(night(H0||12)>.5?2:1);o.frequency.value=f;v.gain.setValueAtTime(.0001,ac.currentTime);v.gain.exponentialRampToValueAtTime(.05,ac.currentTime+.05);v.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+3);o.connect(v);v.connect(window._m);o.start();o.stop(ac.currentTime+3.2)},4000)}
  ac.resume();on=true;window._m.gain.setTargetAtTime(.9,ac.currentTime,1);apply()}catch(e){}}
function stopAudio(){on=false;if(ac)window._m.gain.setTargetAtTime(0,ac.currentTime,.2)}

apply();
if(!S.guided)openGuide();
else{const once=()=>{if(S.sound)startAudio();removeEventListener('pointerdown',once)};addEventListener('pointerdown',once)}
})();
