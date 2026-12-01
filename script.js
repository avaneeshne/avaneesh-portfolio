/* Avaneesh's Cozy Corner: Multi-room pixel cottage, live weather/time, guided tour, and weather-reactive lo-fi audio */
(() => {
  const C = window.CONTENT || {};
  const $ = s => document.querySelector(s);
  const WX = ['clear', 'cloudy', 'rain', 'snow', 'fog'];

  let S = {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    weather: 'clear',
    auto: false,
    city: '',
    lat: null,
    lon: null,
    hour: null,
    sound: true,
    font: 'readable',
    guided: false
  };
  try { Object.assign(S, JSON.parse(localStorage.getItem('cozy') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('cozy', JSON.stringify(S)); } catch (e) {} };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Content Injection ---------- */
  document.title = C.siteTitle || 'Cozy Corner';
  $('#name').textContent = C.name || 'Welcome';
  $('#greeting').textContent = C.greeting || '';
  $('#tagline').textContent = C.tagline || '';

  const extras = C.extraPages || [];
  const firstExtra = extras[0] || null;

  $('#about').innerHTML = `
    <div class="panel">
      <div class="room-bar">
        <h2 data-type>Living Room · About</h2>
        <div class="row">
          <button class="small-btn" data-nav="projects">Bookshelf (Projects) →</button>
          ${firstExtra ? `<button class="small-btn" data-nav="${esc(firstExtra.id)}">Desk (${esc(firstExtra.title)}) →</button>` : ''}
          <button class="small-btn" data-nav="home">← Step Outside</button>
        </div>
      </div>
      ${(C.about || []).map(p => `<p data-type>${esc(p)}</p>`).join('')}
      <h3>Skills</h3>
      <div>${(C.skills || []).map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>
    </div>
    <div class="panel">
      <h2>Education</h2>
      ${(C.education || []).map(e => `<div class="edu"><b>${esc(e.school)}</b><br>${esc(e.degree)} <span class="soft">${esc(e.years)}</span><br>${esc(e.note)}</div>`).join('')}
    </div>
    <div class="panel">
      <h2>Find me</h2>
      ${(C.links || []).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' &nbsp; ')}
    </div>
  `;

  $('#projects').innerHTML = `
    <div class="panel">
      <div class="room-bar">
        <h2 data-type>Study · Bookshelf</h2>
        <button class="small-btn" data-nav="about">← Back to Living Room</button>
      </div>
      <p class="soft" data-type>Selected builds, experiments, and code from the shelves.</p>
    </div>
    <div class="grid">
      ${(C.projects || []).map(p => `
        <div class="panel">
          <b data-type>${esc(p.title)}</b>
          <p data-type>${esc(p.description)}</p>
          ${(p.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}
          ${p.link ? `<p><a href="${esc(p.link)}" target="_blank" rel="noopener">Open →</a></p>` : ''}
        </div>
      `).join('')}
    </div>
  `;

  extras.forEach(x => {
    const s = document.createElement('section');
    s.className = 'page';
    s.id = x.id;
    s.innerHTML = `
      <div class="panel">
        <div class="room-bar">
          <h2 data-type>${esc(x.title)}</h2>
          <button class="small-btn" data-nav="about">← Back to Living Room</button>
        </div>
        ${(x.text || []).map(p => `<p data-type>${esc(p)}</p>`).join('')}
      </div>
    `;
    $('#extras').appendChild(s);
  });

  const pages = [
    ['home', 'Outside'],
    ['about', 'Living Room'],
    ['projects', 'Bookshelf'],
    ...extras.map(x => [x.id, x.title])
  ];

  $('#links').innerHTML = pages.map(p => `<a href="#${p[0]}" data-p="${p[0]}">${esc(p[1])}</a>`).join('');

  /* ---------- Retro Pixel Typewriter Animation ---------- */
  let typeTimers = [];
  function clearTyping() {
    typeTimers.forEach(id => clearInterval(id));
    typeTimers = [];
    document.querySelectorAll('.typing').forEach(el => el.classList.remove('typing'));
  }

  function runTypewriter(sectionEl) {
    clearTyping();
    if (!sectionEl) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const nodes = [...sectionEl.querySelectorAll('[data-type]')];
    nodes.forEach(el => {
      if (!el.dataset.full) el.dataset.full = el.textContent;
      el.textContent = '';
    });

    let delay = 40;
    nodes.forEach(el => {
      const full = el.dataset.full;
      const speed = full.length > 90 ? 12 : 22;
      const startTimer = setTimeout(() => {
        let i = 0;
        el.classList.add('typing');
        const iv = setInterval(() => {
          i += full.length > 110 ? 2 : 1;
          el.textContent = full.slice(0, i);
          if (i >= full.length) {
            el.textContent = full;
            el.classList.remove('typing');
            clearInterval(iv);
          }
        }, speed);
        typeTimers.push(iv);
      }, delay);
      typeTimers.push(startTimer);
      delay += Math.min(480, full.length * speed * 0.55 + 90);
    });
  }

  /* ---------- Room State & Animated Scene Transitions ---------- */
  let currentRoom = 'home';
  let transitionLock = false;
  let doorOpenAmt = 0; // 0 = closed, 1 = wide open
  let cameraZoom = 1;  // zooms toward cottage door on entry
  let hoveredObj = null;

  function goToRoom(targetId, opts = {}) {
    const valid = pages.some(p => p[0] === targetId) ? targetId : 'home';
    if (transitionLock && !opts.instant) return;

    if (opts.instant || valid === currentRoom) {
      currentRoom = valid;
      doorOpenAmt = 0;
      cameraZoom = 1;
      applyRouteDOM(valid, !opts.skipType);
      return;
    }

    transitionLock = true;
    const enteringHouse = currentRoom === 'home' && valid !== 'home';
    const fade = $('#fade');

    if (enteringHouse) {
      // Game-like entry: door swings open + camera steps forward into cottage
      const start = performance.now();
      const dur = 680;
      function stepEnter(now) {
        const p = Math.min(1, (now - start) / dur);
        doorOpenAmt = Math.min(1, p * 1.6);
        cameraZoom = 1 + p * p * 0.55;
        if (p > 0.58) fade.classList.add('on');
        if (p < 1) {
          requestAnimationFrame(stepEnter);
        } else {
          currentRoom = valid;
          doorOpenAmt = 0;
          cameraZoom = 1;
          applyRouteDOM(valid, false);
          setTimeout(() => {
            fade.classList.remove('on');
            runTypewriter(document.getElementById(valid));
            transitionLock = false;
          }, 160);
        }
      }
      requestAnimationFrame(stepEnter);
    } else {
      // Smooth room-to-room crossfade
      fade.classList.add('on');
      setTimeout(() => {
        currentRoom = valid;
        doorOpenAmt = 0;
        cameraZoom = 1;
        applyRouteDOM(valid, false);
        setTimeout(() => {
          fade.classList.remove('on');
          runTypewriter(document.getElementById(valid));
          transitionLock = false;
        }, 150);
      }, 360);
    }
  }

  function applyRouteDOM(id, shouldType) {
    if (location.hash.slice(1) !== id) {
      history.replaceState(null, '', '#' + id);
    }
    document.querySelectorAll('.page').forEach(e => e.classList.toggle('on', e.id === id));
    document.querySelectorAll('#links a').forEach(a => a.classList.toggle('on', a.dataset.p === id));
    scrollTo(0, 0);
    rebuildHotspots();
    if (shouldType) runTypewriter(document.getElementById(id));
  }

  $('#links').addEventListener('click', e => {
    const a = e.target.closest('a[data-p]');
    if (!a) return;
    e.preventDefault();
    goToRoom(a.dataset.p);
  });

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-nav]');
    if (btn) goToRoom(btn.dataset.nav);
  });

  $('#enterBtn').onclick = () => goToRoom('about');

  addEventListener('hashchange', () => {
    const id = location.hash.slice(1) || 'home';
    if (id !== currentRoom) goToRoom(id);
  });

  /* ---------- Settings Drawer & Weather/Timezone ---------- */
  const drawer = $('#settingsDrawer');
  function toggleSettings(force) {
    const open = typeof force === 'boolean' ? force : !drawer.classList.contains('on');
    drawer.classList.toggle('on', open);
    drawer.setAttribute('aria-hidden', String(!open));
  }
  $('#gearBtn').onclick = () => toggleSettings();
  $('#closeSettings').onclick = () => toggleSettings(false);

  function cityBox(el, done) {
    el.innerHTML = `
      <p style="margin-top:0">Search your city to sync local time and live weather.</p>
      <div class="row">
        <input type="text" placeholder="e.g. Hyderabad" value="${esc(S.city)}">
        <button>Find</button>
      </div>
      <p class="soft" role="status" style="margin-bottom:0"></p>
    `;
    const inp = el.querySelector('input');
    const st = el.querySelector('p.soft');
    const go = async () => {
      if (!inp.value.trim()) return;
      st.textContent = 'Looking up weather...';
      try {
        const found = await lookup(inp.value.trim());
        st.textContent = `Synced: ${found} (${S.weather})`;
        done && done();
      } catch (e) {
        st.textContent = 'Could not reach weather service. Pick weather manually below.';
      }
    };
    el.querySelector('button').onclick = go;
    inp.onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  function wxButtons(el) {
    el.innerHTML = WX.map(w => `<button data-w="${w}">${w[0].toUpperCase() + w.slice(1)}</button>`).join('');
    el.onclick = e => {
      const w = e.target.dataset.w;
      if (w) {
        S.weather = w;
        S.auto = false;
        save();
        apply();
        updateLofiWeather();
      }
    };
  }

  const WMAP = c =>
    (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' :
    (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95 ? 'rain' :
    c === 45 || c === 48 ? 'fog' :
    c >= 2 ? 'cloudy' : 'clear';

  async function weatherFor(p) {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=weather_code`);
    const w = await res.json();
    return WMAP(w.current.weather_code);
  }

  async function lookup(city) {
    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city));
    const j = await res.json();
    const p = j.results && j.results[0];
    if (!p) throw 0;
    S.tz = p.timezone || S.tz;
    S.city = p.name;
    S.lat = p.latitude;
    S.lon = p.longitude;
    S.weather = await weatherFor(p);
    S.auto = true;
    S.hour = null;
    save();
    apply();
    updateLofiWeather();
    return p.name + (p.country ? ', ' + p.country : '');
  }

  // Refresh live weather every 15 minutes if synced to a city
  setInterval(async () => {
    if (S.auto && S.lat != null) {
      try {
        S.weather = await weatherFor({ latitude: S.lat, longitude: S.lon });
        apply();
        updateLofiWeather();
      } catch (e) {}
    }
  }, 900000);

  const tzs = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['UTC', S.tz];
  $('#tz').innerHTML = tzs.map(z => `<option>${esc(z)}</option>`).join('');
  $('#tz').onchange = e => { S.tz = e.target.value; save(); apply(); };
  $('#real').onchange = e => { S.hour = e.target.checked ? null : Math.round(clockHour() * 4) / 4; save(); apply(); };
  $('#hr').oninput = e => { S.hour = +e.target.value; save(); apply(); };
  $('#snd').onchange = e => { S.sound = e.target.checked; save(); S.sound ? startAudio() : stopAudio(); };
  $('#font').onchange = e => { S.font = e.target.value; save(); apply(); };
  $('#replay').onclick = () => { toggleSettings(false); openGuide(); };

  cityBox($('#cityBox'));
  wxButtons($('#wx'));

  function apply() {
    document.body.className = S.font === 'readable' ? '' : S.font;
    $('#tz').value = S.tz;
    $('#real').checked = S.hour === null;
    $('#hr').value = S.hour === null ? clockHour() : S.hour;
    $('#hr').disabled = S.hour === null;
    $('#snd').checked = S.sound;
    $('#font').value = S.font;
    document.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('sel', b.dataset.w === S.weather));
  }

  /* ---------- Guided Tour (Starts immediately on first visit) ---------- */
  let tourStep = 0;
  function openGuide() {
    tourStep = 0;
    goToRoom('home', { instant: true });
    $('#guide').classList.remove('tour-dock');
    $('#guide').classList.add('on');
    drawGuide();
  }

  function drawGuide() {
    const c = $('#gcard');
    const gOverlay = $('#guide');
    $('#gearBtn').classList.remove('pulse');
    document.querySelectorAll('.hotspot').forEach(h => h.classList.remove('highlight'));

    if (tourStep === 0) {
      // Step 0: Immediate Welcome Modal
      gOverlay.classList.remove('tour-dock');
      c.innerHTML = `
        <h2>Welcome to ${esc(C.siteTitle || "Avaneesh's Cozy Corner")}</h2>
        <p>${esc(C.greeting)}</p>
        <p>This little cottage mirrors real-time weather and daylight. Let's take a quick walk through the settings and rooms.</p>
        <div class="row">
          <button id="nx">Start Tour →</button>
          <button class="small-btn" id="sk">Explore on my own</button>
        </div>
      `;
    } else if (tourStep === 1) {
      // Step 1: Open Corner Settings Bar so user can sync city/weather & lo-fi
      gOverlay.classList.add('tour-dock');
      toggleSettings(true);
      $('#gearBtn').classList.add('pulse');
      c.innerHTML = `
        <h2>1. Corner Settings</h2>
        <p>Use the <b>Settings</b> drawer on the right to enter your city—it automatically syncs your local time and live outside weather, plus weather-reactive lo-fi music.</p>
        <div class="row">
          <button id="nx">Step Inside Cottage →</button>
          <button class="small-btn" id="sk">Finish</button>
        </div>
      `;
    } else if (tourStep === 2) {
      // Step 2: Transition into the house -> Living Room
      toggleSettings(false);
      gOverlay.classList.add('tour-dock');
      goToRoom('about');
      c.innerHTML = `
        <h2>2. The Living Room</h2>
        <p>Welcome inside! The windows look out onto your live weather and sky, while the warm hearth keeps things cozy.</p>
        <div class="row">
          <button id="nx">Check Interactive Objects →</button>
          <button class="small-btn" id="sk">Finish</button>
        </div>
      `;
    } else if (tourStep === 3) {
      // Step 3: Highlight glowing tilted objects (Bookshelf & Desk)
      gOverlay.classList.add('tour-dock');
      document.querySelectorAll('.hotspot').forEach(h => h.classList.add('highlight'));
      c.innerHTML = `
        <h2>3. Glowing Room Objects</h2>
        <p>Notice the slightly tilted <b>Bookshelf</b> and <b>Writing Desk</b>? Hovering over objects in any room makes them glow—click them (or use the top bar) to explore Projects and Notes!</p>
        <div class="row">
          <button id="nx">Finish Tour ✓</button>
        </div>
      `;
    }

    $('#nx').onclick = () => {
      if (tourStep === 0 && S.sound) startAudio();
      if (tourStep < 3) {
        tourStep++;
        drawGuide();
      } else {
        closeGuide();
      }
    };
    if ($('#sk')) $('#sk').onclick = closeGuide;
  }

  function closeGuide() {
    S.guided = true;
    save();
    toggleSettings(false);
    $('#gearBtn').classList.remove('pulse');
    document.querySelectorAll('.hotspot').forEach(h => h.classList.remove('highlight'));
    $('#guide').classList.remove('on', 'tour-dock');
    apply();
    if (S.sound) startAudio();
  }

  /* ---------- Time & Refined Morning-to-Night Color Palettes ---------- */
  function clockHour() {
    try {
      const p = new Intl.DateTimeFormat('en-GB', {
        timeZone: S.tz,
        hour: 'numeric',
        minute: 'numeric',
        hour12: false
      }).formatToParts(new Date());
      const g = t => +p.find(x => x.type === t).value;
      return (g('hour') % 24) + g('minute') / 60;
    } catch (e) {
      const d = new Date();
      return d.getHours() + d.getMinutes() / 60;
    }
  }

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const x = hex(a), y = hex(b);
    return x.map((v, i) => Math.round(v + (y[i] - v) * t));
  };

  // Refined dawn, golden morning, crisp noon, warm golden hour, twilight, and deep starry night
  const KF = [
    [0,   '#090d26', '#171f45', '#1b3328'],
    [4.5, '#191d42', '#4c3866', '#213c2e'],
    [6,   '#49588f', '#f29563', '#497d42'],
    [8,   '#78b7e6', '#fbe1a8', '#68b352'],
    [12,  '#5ab3e8', '#cceeff', '#58b349'],
    [16.5,'#6aa8db', '#f7d594', '#63a347'],
    [18.5,'#9e4747', '#f58b54', '#416e36'],
    [20,  '#24234f', '#573663', '#264230'],
    [22,  '#0d1230', '#1d254f', '#1c3629'],
    [24,  '#090d26', '#171f45', '#1b3328']
  ];
  const NK = [[0, 1], [5.2, 1], [7.2, 0], [17.2, 0], [19.8, 1], [24, 1]];

  function seg(K, h) {
    let i = 0;
    while (i < K.length - 2 && h >= K[i + 1][0]) i++;
    return [K[i], K[i + 1], (h - K[i][0]) / (K[i + 1][0] - K[i][0])];
  }
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
  const hexOf = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  function pal(h) { const [a, b, t] = seg(KF, h); return [1, 2, 3].map(k => mix(a[k], b[k], t)); }
  function night(h) { const [a, b, t] = seg(NK, h); return a[1] + (b[1] - a[1]) * t; }

  /* ---------- Higher-Resolution Pixel Art Canvas (360×202 base) ---------- */
  const cv = $('#scene');
  const g = cv.getContext('2d');
  let W = 360, H = 202, GY = 148;

  function size() {
    const a = innerWidth / innerHeight;
    if (a >= 1) {
      H = 202;
      W = Math.max(240, Math.ceil(202 * a));
    } else {
      W = 200;
      H = Math.ceil(200 / a);
    }
    cv.width = W;
    cv.height = H;
    GY = Math.round(H * 0.73);
    rebuildHotspots();
  }
  addEventListener('resize', size);

  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const disc = (cx, cy, r, c) => {
    for (let y = -r; y <= r; y++) {
      const w = Math.floor(Math.sqrt(r * r - y * y));
      R(cx - w, cy + y, 2 * w + 1, 1, c);
    }
  };
  const rnd = i => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
  const parts = [...Array(120)].map((_, i) => ({ x: rnd(i) * 500, y: rnd(i + 9) * 240, s: 0.6 + rnd(i + 3) }));

  /* ---------- Interactive Scene Objects & Hotspots ---------- */
  function getSceneObjects() {
    const cx = Math.round(W / 2);
    if (currentRoom === 'home') {
      return [
        { id: 'door_enter', label: 'Enter Cottage', target: 'about', x: cx - 16, y: GY - 34, w: 24, h: 42 }
      ];
    }
    if (currentRoom === 'about') {
      return [
        { id: 'bookshelf', label: 'Bookshelf · Projects', target: 'projects', x: cx - 122, y: GY - 86, w: 46, h: 90 },
        { id: 'desk', label: firstExtra ? `Desk · ${firstExtra.title}` : 'Writing Desk', target: firstExtra ? firstExtra.id : 'projects', x: cx + 76, y: GY - 48, w: 54, h: 52 },
        { id: 'door_out', label: 'Step Outside', target: 'home', x: cx + 138, y: GY - 82, w: 32, h: 86 }
      ];
    }
    if (currentRoom === 'projects') {
      return [
        { id: 'study_door', label: 'Back to Living Room', target: 'about', x: cx + 115, y: GY - 82, w: 34, h: 86 }
      ];
    }
    // Extra room (Hobbies / Notes)
    return [
      { id: 'nook_door', label: 'Back to Living Room', target: 'about', x: cx - 145, y: GY - 82, w: 34, h: 86 }
    ];
  }

  function rebuildHotspots() {
    const box = $('#hotspots');
    if (!box) return;
    const objs = getSceneObjects();
    box.innerHTML = '';
    objs.forEach(o => {
      const btn = document.createElement('button');
      btn.className = 'hotspot';
      btn.dataset.obj = o.id;
      btn.setAttribute('aria-label', o.label);
      btn.style.left = (o.x / W * 100) + '%';
      btn.style.top = (o.y / H * 100) + '%';
      btn.style.width = (o.w / W * 100) + '%';
      btn.style.height = (o.h / H * 100) + '%';
      btn.innerHTML = `<span class="hotspot-label">${esc(o.label)}</span>`;
      btn.onmouseenter = () => { hoveredObj = o.id; };
      btn.onmouseleave = () => { if (hoveredObj === o.id) hoveredObj = null; };
      btn.onfocus = () => { hoveredObj = o.id; };
      btn.onblur = () => { if (hoveredObj === o.id) hoveredObj = null; };
      btn.onclick = () => goToRoom(o.target);
      box.appendChild(btn);
    });
  }

  size();

  /* ---------- Sky & Outdoor Backdrop (Shared by Exterior & Interior Windows) ---------- */
  function drawSkyAndWeather(t, h, n, top, bot, grass, isWindowView) {
    const skyH = isWindowView ? H : GY;
    for (let y = 0; y < skyH; y += 2) {
      R(0, y, W, 2, rgb(mix(hexOf(top), hexOf(bot), y / skyH)));
    }

    // Stars at night
    if (n > 0.18) {
      for (let i = 0; i < 65; i++) {
        const tw = 0.5 + 0.5 * Math.sin(t / 450 + i * 3.1);
        g.globalAlpha = Math.max(0, n - 0.18) * tw * (S.weather === 'clear' ? 1 : 0.35);
        R(rnd(i) * W, rnd(i + 50) * skyH * 0.68, i % 5 === 0 ? 2 : 1, 1, '#fff9e6');
      }
      g.globalAlpha = 1;
    }

    // Sun / Crescent Moon with soft atmospheric halo
    const sunUp = h >= 6 && h < 18.5;
    const p = sunUp ? (h - 6) / 12.5 : ((h < 6 ? h + 5.5 : h - 18.5)) / 11.5;
    const ax = W * (0.1 + 0.8 * p);
    const ay = skyH * 0.85 - Math.sin(Math.PI * p) * skyH * 0.68;

    if (sunUp && S.weather !== 'rain' && S.weather !== 'fog') {
      const lowSun = Math.sin(Math.PI * p) < 0.35;
      g.globalAlpha = 0.16;
      disc(ax, ay, 22, lowSun ? '#ff9f5a' : '#fff0a6');
      g.globalAlpha = 0.3;
      disc(ax, ay, 15, lowSun ? '#ffb36b' : '#fff5bd');
      g.globalAlpha = 1;
      disc(ax, ay, 10, lowSun ? '#ff944d' : '#ffe680');
    } else if (!sunUp) {
      g.globalAlpha = 0.14;
      disc(ax, ay, 16, '#dce8ff');
      g.globalAlpha = 1;
      disc(ax, ay, 8, '#f7f3dc');
      disc(ax + 3, ay - 2, 7, rgb(mix(hexOf(top), hexOf(bot), Math.max(0, Math.min(1, ay / skyH)))));
    }

    // Multi-puff Pixel Clouds
    const nc = S.weather === 'clear' ? 4 : S.weather === 'cloudy' ? 10 : S.weather === 'fog' ? 6 : 12;
    const cloudBase = S.weather === 'rain' || S.weather === 'cloudy' ? '#9aa3b2' : '#ffffff';
    const cc = rgb(mix(cloudBase, '#3c4269', n * 0.78));
    const ccHi = rgb(mix('#ffffff', '#5b6391', n * 0.82));
    for (let i = 0; i < nc; i++) {
      const x = ((t / 1000 * (2.2 + rnd(i) * 3.5) + rnd(i + 5) * (W + 90)) % (W + 90)) - 45;
      const y = 10 + rnd(i + 2) * skyH * 0.38;
      R(x, y, 28, 5, cc);
      R(x + 4, y - 4, 16, 4, cc);
      R(x + 12, y - 6, 10, 3, ccHi);
      R(x + 6, y + 5, 22, 3, cc);
    }

    // Distant Rolling Hills & Pine Silhouettes
    const hill = (off, amp, baseY, c) => {
      g.fillStyle = c;
      for (let x = 0; x < W; x++) {
        const y = Math.round(baseY - amp * (1 + Math.sin(x / (22 + off) + off)));
        g.fillRect(x, y, 1, H - y);
      }
    };
    const farBase = isWindowView ? H * 0.72 : GY - 10;
    hill(3, 8, farBase, rgb(mix(hexOf(grass), '#5d82ab', 0.42)));
    hill(9, 6, farBase + 5, rgb(mix(hexOf(grass), '#24422a', 0.25)));
  }

  /* ---------- Refined Exterior Cottage Scene (#home) ---------- */
  function drawExterior(t, dt, h, n, top, bot, grass) {
    drawSkyAndWeather(t, h, n, top, bot, grass, false);
    const cx = Math.round(W / 2);
    const snowCover = S.weather === 'snow';

    // Meadow Ground + Grass Tufts + Snow Dusting
    R(0, GY, W, H - GY, snowCover ? rgb(mix(hexOf(grass), '#eef4fa', 0.78)) : rgb(grass));
    for (let i = 0; i < 65; i++) {
      const gx = rnd(i + 70) * W;
      const gy = GY + 4 + rnd(i + 80) * (H - GY - 6);
      R(gx, gy, 3, 1, rgb(mix(hexOf(grass), '#ffffff', 0.16)));
      if (i % 4 === 0 && !snowCover) {
        R(gx + 1, gy - 1, 1, 1, i % 8 === 0 ? '#ffd93d' : '#ff8fb1');
      }
    }

    // Cobblestone Stepping Path
    const doorX = cx - 4;
    const porchY = GY + 12;
    for (let y = porchY + 4; y < H; y += 5) {
      const k = y - porchY;
      const spread = 12 + Math.floor(k * 0.35);
      R(doorX - spread / 2, y, spread, 3, rgb(mix('#c8a97e', hexOf(grass), 0.12)));
      R(doorX - spread / 2 + 2, y + 1, spread - 4, 1, '#e0c59e');
    }

    // Background Garden Fence & Swaying Trees
    for (let fx = cx - 95; fx <= cx + 95; fx += 8) {
      if (Math.abs(fx - cx) < 54) continue;
      R(fx, GY - 9, 2, 11, '#8c6244');
      R(fx, GY - 10, 2, 1, '#b5845e');
    }
    R(cx - 96, GY - 6, 42, 2, '#734e34');
    R(cx + 54, GY - 6, 42, 2, '#734e34');

    [Math.max(24, cx - 108), Math.min(W - 24, cx + 110)].forEach((tx, i) => {
      const sw = Math.round(Math.sin(t / 1300 + i * 2));
      R(tx - 2, GY - 18, 5, 22, '#5c3c26');
      R(tx - 1, GY - 18, 2, 22, '#754e33');
      disc(tx + sw, GY - 28, 15, snowCover ? '#6b9478' : '#2a6e37');
      disc(tx - 7 + sw, GY - 22, 10, snowCover ? '#7fa88b' : '#3a8745');
      disc(tx + 8 + sw, GY - 23, 10, snowCover ? '#7fa88b' : '#3a8745');
      disc(tx + sw, GY - 35, 11, snowCover ? '#d9e8f5' : '#4fa34e');
    });

    // --- REFINED COZY COTTAGE ---
    const houseW = 96;
    const houseH = 48;
    const wallLeft = cx - houseW / 2;
    const wallTop = porchY - houseH;

    // Stone Foundation
    R(wallLeft - 2, porchY - 8, houseW + 4, 8, '#6e6a68');
    for (let sx = wallLeft; sx < wallLeft + houseW; sx += 10) {
      R(sx, porchY - 7, 8, 3, '#8a8582');
      R(sx + 3, porchY - 3, 7, 3, '#575351');
    }

    // Warm Cream Plaster + Timber Framing (Half-timbered cozy look)
    R(wallLeft, wallTop, houseW, houseH - 8, '#e6cfb3');
    R(wallLeft, wallTop, houseW, 3, '#c7ab8b'); // under-eave shadow
    // Vertical & horizontal oak beams
    [wallLeft, wallLeft + 28, wallLeft + 66, wallLeft + houseW - 4].forEach(bx => {
      R(bx, wallTop, 4, houseH - 8, '#5e3c26');
    });
    R(wallLeft, wallTop + 18, houseW, 3, '#5e3c26');

    // Stone Chimney on right + Curled Smoke Puffs
    const chimX = cx + 24;
    const roofPeak = wallTop - 32;
    R(chimX, roofPeak + 4, 12, 26, '#78726f');
    R(chimX + 2, roofPeak + 6, 4, 6, '#948e8a');
    R(chimX - 2, roofPeak + 2, 16, 3, '#4f4a48');
    for (let j = 0; j < 6; j++) {
      const k = (t / 65 + j * 9) % 46;
      g.globalAlpha = Math.max(0, 1 - k / 46) * 0.65;
      disc(chimX + 6 + Math.sin(t / 550 + j) * 3.5, roofPeak - k, 2 + Math.floor(k / 11), '#e4e7ed');
    }
    g.globalAlpha = 1;

    // Steep Gabled Shingled Roof + Dormer + Overhang
    for (let i = 0; i < 32; i++) {
      const halfW = Math.round(i * 1.75) + 4;
      const shingleCol = i % 4 === 3 ? '#6b2926' : (i % 2 === 0 ? '#8c3932' : '#9c433b');
      R(cx - halfW, roofPeak + i, halfW * 2, 1, shingleCol);
      if (snowCover && i < 28) {
        R(cx - halfW, roofPeak + i, 5, 1, '#eef5fc');
        R(cx + halfW - 5, roofPeak + i, 5, 1, '#eef5fc');
      }
      // Roof trim bargeboard
      R(cx - halfW - 2, roofPeak + i, 3, 1, '#472b1a');
      R(cx + halfW - 1, roofPeak + i, 3, 1, '#472b1a');
    }
    R(wallLeft - 8, wallTop - 1, houseW + 16, 3, '#472b1a');

    // Attic Round Window in Gable
    disc(cx, roofPeak + 18, 6, '#472b1a');
    disc(cx, roofPeak + 18, 4, n > 0.25 ? '#ffd478' : '#9cd2f0');
    R(cx, roofPeak + 14, 1, 9, '#472b1a');
    R(cx - 4, roofPeak + 18, 9, 1, '#472b1a');

    // Covered Porch & Wooden Steps
    R(doorX - 16, wallTop + 14, 24, 3, '#472b1a');
    R(doorX - 14, wallTop + 17, 2, 23, '#5e3c26');
    R(doorX + 4, wallTop + 17, 2, 23, '#5e3c26');
    R(doorX - 15, porchY, 22, 3, '#7a5035');
    R(doorX - 17, porchY + 3, 26, 3, '#5e3c26');

    // Interactive Cottage Front Door (Opens when entering + glows on hover!)
    const doorHovered = hoveredObj === 'door_enter';
    const dX = doorX - 11;
    const dY = porchY - 26;
    const dW = 14;
    const dH = 26;

    if (doorHovered) {
      g.globalAlpha = 0.45 + 0.2 * Math.sin(t / 180);
      R(dX - 3, dY - 3, dW + 6, dH + 4, '#ffcf6e');
      g.globalAlpha = 1;
    }
    // Door frame & warm interior glow behind door
    R(dX - 1, dY - 1, dW + 2, dH + 1, '#3b2214');
    R(dX, dY, dW, dH, '#ffcf6e'); // warm light inside

    // Swinging wooden door slab based on doorOpenAmt
    const slabW = Math.max(2, Math.round(dW * (1 - doorOpenAmt * 0.85)));
    R(dX, dY, slabW, dH, '#7d492d');
    if (slabW > 5) {
      R(dX + 2, dY + 3, slabW - 4, 8, '#5e341e');
      R(dX + 2, dY + 14, slabW - 4, 9, '#5e341e');
      R(dX + slabW - 3, dY + 13, 2, 2, '#ffd93d'); // brass knob
    }

    // Two Mullioned Cottage Windows with Flower Boxes
    const drawCottageWindow = (wx, wy) => {
      const lit = mix('#9ad0f0', '#ffd27a', n);
      const fl = n > 0.3 ? Math.sin(t / 180) * 0.05 : 0;
      R(wx - 2, wy - 2, 22, 20, '#472b1a');
      R(wx, wy, 18, 16, rgb(lit.map(v => Math.min(255, Math.round(v * (1 + fl))))));
      // Window crossbars
      R(wx + 8, wy, 2, 16, '#472b1a');
      R(wx, wy + 7, 18, 2, '#472b1a');
      // Shutters
      R(wx - 5, wy - 1, 3, 18, '#3c6e47');
      R(wx + 20, wy - 1, 3, 18, '#3c6e47');
      // Flower box
      R(wx - 2, wy + 18, 22, 4, '#7a4f32');
      for (let i = 0; i < 6; i++) {
        R(wx + i * 3, wy + 16, 2, 2, i % 2 ? '#ff8fb1' : '#ffd93d');
      }
    };
    drawCottageWindow(wallLeft + 7, wallTop + 21);
    drawCottageWindow(wallLeft + 71, wallTop + 21);

    // Lush Bushes & Potted Herbs around Porch
    const bush = (bx, by) => {
      disc(bx, by, 7, '#2a6e37');
      disc(bx - 4, by + 2, 5, '#3a8745');
      disc(bx + 4, by + 2, 5, '#3a8745');
      if (!snowCover) {
        R(bx - 3, by - 2, 2, 2, '#ff8fb1');
        R(bx + 3, by, 2, 2, '#ffd93d');
      } else {
        R(bx - 4, by - 6, 8, 2, '#eef5fc');
      }
    };
    bush(wallLeft - 12, porchY - 3);
    bush(wallLeft + houseW + 12, porchY - 3);

    drawWeatherParticles(t, dt);

    // Night Tint + Warm Exterior Lanterns + Only 5 Gentle Fireflies
    g.fillStyle = `rgba(8, 11, 38, ${n * 0.42})`;
    g.fillRect(0, 0, W, H);

    if (n > 0.15) {
      // Porch lantern & window spill
      g.globalAlpha = n * 0.3;
      disc(doorX - 18, wallTop + 21, 14, '#ffb347');
      disc(wallLeft + 16, wallTop + 29, 18, '#ffcf6e');
      disc(wallLeft + 80, wallTop + 29, 18, '#ffcf6e');
      g.globalAlpha = n;
      R(doorX - 19, wallTop + 19, 3, 5, '#ffd478');
      g.globalAlpha = 1;

      // Just 5 soft fireflies drifting lazily
      if (S.weather !== 'rain' && S.weather !== 'snow' && S.weather !== 'fog') {
        for (let i = 0; i < 5; i++) {
          const fx = cx - 95 + i * 48 + Math.sin(t / 1100 + i * 2.1) * 14;
          const fy = GY - 8 + Math.cos(t / 900 + i * 1.7) * 10;
          const a = n * (0.35 + 0.65 * Math.max(0, Math.sin(t / 650 + i * 2.4)));
          g.globalAlpha = a * 0.28;
          disc(fx, fy, 4, '#d8ff6a');
          g.globalAlpha = a;
          R(fx, fy, 1, 1, '#f7ffc2');
        }
        g.globalAlpha = 1;
      }
    }
  }

  /* ---------- Cozy Interior Rooms (#about, #projects, #extras) ---------- */
  function drawInterior(t, dt, h, n, top, bot, grass) {
    // 1. Draw the live outdoor world behind the room so windows show real weather & time!
    drawSkyAndWeather(t, h, n, top, bot, grass, true);
    drawWeatherParticles(t, dt);
    g.fillStyle = `rgba(8, 11, 38, ${n * 0.38})`;
    g.fillRect(0, 0, W, H);

    const cx = Math.round(W / 2);

    // Helper: carves a wooden interior wall with window cutouts so live outside shows through
    const drawWallWithWindows = (wallCol, plankCol, windows) => {
      // Top header above windows
      const minY = Math.min(...windows.map(w => w.y));
      const maxY = Math.max(...windows.map(w => w.y + w.h));
      R(0, 0, W, minY, wallCol);
      R(0, maxY, W, GY - maxY, wallCol);

      // Vertical wall columns between windows
      let curX = 0;
      windows.sort((a, b) => a.x - b.x).forEach(win => {
        if (win.x > curX) R(curX, minY, win.x - curX, maxY - minY, wallCol);
        if (win.y > minY) R(win.x, minY, win.w, win.y - minY, wallCol);
        if (win.y + win.h < maxY) R(win.x, win.y + win.h, win.w, maxY - (win.y + win.h), wallCol);
        curX = win.x + win.w;
      });
      if (curX < W) R(curX, minY, W - curX, maxY - minY, wallCol);

      // Subtle vertical wood paneling lines
      for (let x = 0; x < W; x += 18) {
        const inWin = windows.some(w => x > w.x && x < w.x + w.w);
        if (!inWin) R(x, 0, 1, GY, plankCol);
      }

      // Window frames, mullions & sills
      windows.forEach(win => {
        R(win.x - 3, win.y - 3, win.w + 6, 3, '#3b2214');
        R(win.x - 3, win.y, 3, win.h, '#3b2214');
        R(win.x + win.w, win.y, 3, win.h, '#3b2214');
        R(win.x - 5, win.y + win.h, win.w + 10, 4, '#5e3822'); // window sill
        // Mullion crossbars
        R(win.x + Math.floor(win.w / 2), win.y, 2, win.h, '#3b2214');
        R(win.x, win.y + Math.floor(win.h / 2), win.w, 2, '#3b2214');
        // Potted plant on window sill
        R(win.x + 8, win.y + win.h - 6, 6, 6, '#b5654a');
        disc(win.x + 11, win.y + win.h - 9, 4, '#3a8745');
      });
    };

    // Ceiling Timber Beams & Hardwood Plank Floor
    const drawBeamsAndFloor = () => {
      R(0, 0, W, 10, '#3b2214');
      R(0, 10, W, 2, '#24140b');
      R(0, GY, W, H - GY, '#6b4228');
      for (let y = GY; y < H; y += 8) {
        R(0, y, W, 1, '#472a18');
      }
      // Woven cozy rug in the center
      R(cx - 72, GY + 10, 144, 24, '#8f3932');
      R(cx - 68, GY + 13, 136, 18, '#c78b4e');
      R(cx - 62, GY + 16, 124, 12, '#7a2e28');
    };

    if (currentRoom === 'about') {
      // === LIVING ROOM ===
      drawWallWithWindows('#543624', '#472c1c', [
        { x: cx - 64, y: GY - 94, w: 50, h: 48 },
        { x: cx + 14, y: GY - 94, w: 50, h: 48 }
      ]);
      drawBeamsAndFloor();

      // Warm Brick Fireplace in the center below the windows
      R(cx - 24, GY - 40, 48, 40, '#78362b');
      R(cx - 27, GY - 43, 54, 4, '#472b1a'); // mantel
      R(cx - 14, GY - 24, 28, 24, '#1f1410'); // firebox
      // Animated fire glow
      const fFlicker = Math.sin(t / 110) * 2;
      disc(cx, GY - 8, 9 + fFlicker * 0.4, '#ff7b29');
      disc(cx, GY - 6, 5, '#ffd452');
      g.globalAlpha = 0.22;
      disc(cx, GY - 10, 34, '#ffae42');
      g.globalAlpha = 1;

      // Interactive Object 1: Slightly Tilted Bookshelf (Left -> Projects)
      const bsX = cx - 122, bsY = GY - 86, bsW = 46, bsH = 86;
      const bsHover = hoveredObj === 'bookshelf';
      g.save();
      g.translate(bsX + bsW / 2, bsY + bsH);
      g.rotate(bsHover ? -0.045 : -0.022); // playfully slightly askew!
      if (bsHover) {
        g.shadowColor = '#ffcf6e';
        g.shadowBlur = 16;
      }
      R(-bsW / 2, -bsH, bsW, bsH, '#4a2b18');
      R(-bsW / 2 + 3, -bsH + 3, bsW - 6, bsH - 3, '#2e1a0e');
      for (let sy = -bsH + 22; sy < -8; sy += 20) {
        R(-bsW / 2 + 2, sy, bsW - 4, 3, '#5e3822');
        // Colorful books on shelves
        const bookCols = ['#c2594a', '#4d82a8', '#5b9c5a', '#d9a441', '#8d5ea8'];
        for (let bx = -bsW / 2 + 5, bi = 0; bx < bsW / 2 - 8; bx += 6, bi++) {
          const bh = 11 + ((bi + sy) % 4);
          R(bx, sy - bh, 4, bh, bookCols[(bi + Math.abs(sy)) % bookCols.length]);
        }
      }
      g.restore();

      // Interactive Object 2: Slightly Tilted Writing Desk & Lamp (Right -> Extra Room)
      const dkX = cx + 76, dkY = GY - 48, dkW = 54, dkH = 48;
      const dkHover = hoveredObj === 'desk';
      g.save();
      g.translate(dkX + dkW / 2, dkY + dkH);
      g.rotate(dkHover ? 0.042 : 0.02); // subtly tilted
      if (dkHover) {
        g.shadowColor = '#ffcf6e';
        g.shadowBlur = 16;
      }
      R(-dkW / 2, -24, dkW, 4, '#7a4b2e'); // desk top
      R(-dkW / 2 + 4, -20, 4, 20, '#4f2f1c');
      R(dkW / 2 - 8, -20, 4, 20, '#4f2f1c');
      // Open notebook & glowing brass desk lamp
      R(-12, -26, 14, 2, '#fbeed6');
      R(10, -36, 3, 12, '#d4a348');
      disc(11, -38, 5, '#ffcf6e');
      g.restore();

      // Interactive Object 3: Cottage Exit Door (Far Right -> Outside)
      const drX = cx + 138, drY = GY - 82, drW = 32, drH = 82;
      if (hoveredObj === 'door_out') {
        g.globalAlpha = 0.35;
        R(drX - 3, drY - 3, drW + 6, drH + 4, '#ffcf6e');
        g.globalAlpha = 1;
      }
      R(drX, drY, drW, drH, '#3b2214');
      R(drX + 3, drY + 3, drW - 6, drH - 3, '#6e4228');
      R(drX + 6, drY + 10, drW - 12, 22, '#9ad0f0'); // frosted door glass
      R(drX + drW - 7, drY + 42, 3, 3, '#ffd93d');

    } else if (currentRoom === 'projects') {
      // === STUDY / LIBRARY (Projects) ===
      drawWallWithWindows('#4a3020', '#3d2618', [
        { x: cx - 32, y: GY - 96, w: 64, h: 52 }
      ]);
      drawBeamsAndFloor();

      // Tall Twin Bookcases flanking the Study Window
      [cx - 118, cx + 62].forEach(bx => {
        R(bx, GY - 96, 56, 96, '#3b2214');
        R(bx + 3, GY - 93, 50, 90, '#26150c');
        for (let sy = GY - 74; sy < GY - 6; sy += 22) {
          R(bx + 3, sy, 50, 3, '#5e3822');
          for (let x = bx + 6, i = 0; x < bx + 48; x += 6, i++) {
            R(x, sy - 13, 4, 13, i % 3 === 0 ? '#c2693f' : i % 2 === 0 ? '#4f8f4a' : '#5885af');
          }
        }
      });

      // Return Door to Living Room
      const drX = cx + 115, drY = GY - 82, drW = 34, drH = 82;
      if (hoveredObj === 'study_door') {
        g.globalAlpha = 0.35;
        R(drX - 3, drY - 3, drW + 6, drH + 4, '#ffcf6e');
        g.globalAlpha = 1;
      }
      R(drX, drY, drW, drH, '#3b2214');
      R(drX + 3, drY + 3, drW - 6, drH - 3, '#6e4228');
      R(drX + 6, drY + 42, 3, 3, '#ffd93d');

    } else {
      // === COZY HOBBY NOOK (Extra Pages) ===
      drawWallWithWindows('#593927', '#4a2e1f', [
        { x: cx - 40, y: GY - 92, w: 80, h: 50 }
      ]);
      drawBeamsAndFloor();

      // Cozy Armchair & String Lights
      R(cx - 28, GY - 34, 56, 34, '#8f3932');
      R(cx - 34, GY - 22, 10, 22, '#732b25');
      R(cx + 24, GY - 22, 10, 22, '#732b25');
      R(cx - 22, GY - 14, 44, 8, '#c78b4e');

      // Return Door
      const drX = cx - 145, drY = GY - 82, drW = 34, drH = 82;
      if (hoveredObj === 'nook_door') {
        g.globalAlpha = 0.35;
        R(drX - 3, drY - 3, drW + 6, drH + 4, '#ffcf6e');
        g.globalAlpha = 1;
      }
      R(drX, drY, drW, drH, '#3b2214');
      R(drX + 3, drY + 3, drW - 6, drH - 3, '#6e4228');
      R(drX + drW - 9, drY + 42, 3, 3, '#ffd93d');
    }

    // Warm indoor ambient vignette
    g.fillStyle = `rgba(255, 195, 110, ${0.06 + n * 0.08})`;
    g.fillRect(0, 0, W, H);
  }

  /* ---------- Weather Particles (Rain, Snow, Fog, Cloudy) ---------- */
  function drawWeatherParticles(t, dt) {
    if (S.weather === 'rain' || S.weather === 'snow') {
      g.globalAlpha = S.weather === 'rain' ? 0.72 : 0.92;
      parts.forEach(q => {
        q.y += dt * (S.weather === 'rain' ? 195 : 28) * q.s;
        q.x += S.weather === 'rain' ? -dt * 24 : Math.sin(t / 700 + q.s * 9) * 0.25;
        if (q.y > H) { q.y = -4; q.x = rnd(q.s * 99 + t) * W; }
        if (q.x < 0) q.x += W;
        if (S.weather === 'rain') {
          R(q.x % W, q.y, 1, 5, '#a8d1ff');
        } else {
          R(q.x % W, q.y, q.s > 1.1 ? 2 : 1, q.s > 1.1 ? 2 : 1, '#ffffff');
        }
      });
      g.globalAlpha = 1;
    }
    if (S.weather === 'rain') {
      g.fillStyle = 'rgba(32, 44, 68, 0.24)';
      g.fillRect(0, 0, W, H);
    }
    if (S.weather === 'fog') {
      g.fillStyle = 'rgba(222, 228, 235, 0.44)';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(240, 244, 248, 0.28)';
        g.fillRect(((t / 75 + i * 65) % (W + 100)) - 50, GY - 24 + i * 8, 70, 5);
      }
    }
    if (S.weather === 'cloudy') {
      g.fillStyle = 'rgba(110, 122, 138, 0.14)';
      g.fillRect(0, 0, W, H);
    }
  }

  /* ---------- Main Animation Loop ---------- */
  let H0 = null, tgt = 12, lastT = 0, sec = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (t - sec > 1000) {
      sec = t;
      tgt = S.hour === null ? clockHour() : S.hour;
      const clockStr = new Intl.DateTimeFormat([], {
        timeZone: S.tz,
        hour: 'numeric',
        minute: '2-digit'
      }).format(new Date());
      $('#clock').textContent = `${S.city ? S.city + ' · ' : ''}${clockStr} · ${S.weather}`;
    }

    if (H0 === null) H0 = tgt;
    const d = ((tgt - H0 + 36) % 24) - 12;
    H0 = (H0 + d * 0.06 + 24) % 24;

    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;

    const h = H0;
    const n = night(h);
    const [top, bot, grass] = pal(h);

    g.save();
    if (cameraZoom !== 1) {
      g.translate(W / 2, GY - 10);
      g.scale(cameraZoom, cameraZoom);
      g.translate(-W / 2, -(GY - 10));
    }

    if (currentRoom === 'home') {
      drawExterior(t, dt, h, n, top, bot, grass);
    } else {
      drawInterior(t, dt, h, n, top, bot, grass);
    }
    g.restore();
  }
  requestAnimationFrame(frame);

  /* ---------- Weather-Reactive Procedural Lo-Fi Beat & Rhodes Engine ---------- */
  let ac = null, masterGain = null, rainGain = null, vinylGain = null, audioOn = false, loopTimer = null, stepIdx = 0;

  // Chill lo-fi chord progressions per weather mood (MIDI notes)
  const LOFI_MOODS = {
    clear:  { tempo: 76, filter: 1650, chords: [[60, 64, 67, 71], [57, 60, 64, 69], [53, 57, 60, 64], [55, 59, 62, 67]] }, // Cmaj7 -> Am7 -> Fmaj7 -> G6
    cloudy: { tempo: 72, filter: 1250, chords: [[58, 62, 65, 69], [55, 58, 62, 65], [51, 55, 58, 62], [53, 57, 60, 63]] }, // Bbmaj7 -> Gm7 -> Ebmaj7 -> F7
    rain:   { tempo: 66, filter: 920,  chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 64]] }, // Am7 -> Fmaj7 -> Dm7 -> E7
    snow:   { tempo: 64, filter: 1400, chords: [[64, 68, 71, 75], [61, 64, 68, 71], [57, 61, 64, 68], [59, 63, 66, 71]] }, // Emaj7 -> C#m7 -> Amaj7 -> B6
    fog:    { tempo: 62, filter: 820,  chords: [[55, 58, 62, 65], [51, 55, 58, 62], [48, 51, 55, 58], [50, 53, 57, 60]] }  // Gm7 -> Ebmaj7 -> Cm7 -> Dm7
  };

  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

  function updateLofiWeather() {
    if (!ac || !audioOn) return;
    const mood = LOFI_MOODS[S.weather] || LOFI_MOODS.clear;
    if (window._lofiFilter) {
      window._lofiFilter.frequency.setTargetAtTime(mood.filter, ac.currentTime, 0.8);
    }
    if (rainGain) {
      const targetRain = S.weather === 'rain' ? 0.085 : S.weather === 'fog' ? 0.025 : 0;
      rainGain.gain.setTargetAtTime(targetRain, ac.currentTime, 1.0);
    }
  }

  function playRhodesChord(notes, durSec) {
    if (!ac || !audioOn) return;
    const now = ac.currentTime;
    notes.forEach((m, idx) => {
      const osc = ac.createOscillator();
      const sub = ac.createOscillator();
      const env = ac.createGain();
      osc.type = 'triangle';
      sub.type = 'sine';
      // Slight lo-fi tape wow/detune
      const detune = (Math.random() - 0.5) * 7;
      osc.frequency.value = midiToFreq(m);
      sub.frequency.value = midiToFreq(m) * 2;
      osc.detune.value = detune;
      sub.detune.value = -detune;

      const subGain = ac.createGain();
      subGain.gain.value = 0.14;

      env.gain.setValueAtTime(0.0001, now + idx * 0.03);
      env.gain.linearRampToValueAtTime(0.042, now + idx * 0.03 + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durSec);

      osc.connect(env);
      sub.connect(subGain);
      subGain.connect(env);
      env.connect(window._lofiFilter);

      osc.start(now + idx * 0.03);
      sub.start(now + idx * 0.03);
      osc.stop(now + durSec + 0.05);
      sub.stop(now + durSec + 0.05);
    });
  }

  function playLofiDrum(type) {
    if (!ac || !audioOn) return;
    const now = ac.currentTime;
    if (type === 'kick') {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(115, now);
      o.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g);
      g.connect(masterGain);
      o.start(now);
      o.stop(now + 0.2);
    } else if (type === 'snare' && window._noiseBuf) {
      const src = ac.createBufferSource();
      const bp = ac.createBiquadFilter();
      const g = ac.createGain();
      src.buffer = window._noiseBuf;
      bp.type = 'bandpass';
      bp.frequency.value = 1350;
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp);
      bp.connect(g);
      g.connect(masterGain);
      src.start(now);
      src.stop(now + 0.14);
    } else if (type === 'hat' && window._noiseBuf) {
      const src = ac.createBufferSource();
      const hp = ac.createBiquadFilter();
      const g = ac.createGain();
      src.buffer = window._noiseBuf;
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      g.gain.setValueAtTime(0.014, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(masterGain);
      src.start(now);
      src.stop(now + 0.05);
    }
  }

  function scheduleLofiTick() {
    if (!audioOn) return;
    const mood = LOFI_MOODS[S.weather] || LOFI_MOODS.clear;
    const eighthMs = (60 / mood.tempo / 2) * 1000;
    const barStep = stepIdx % 8;
    const chordIdx = Math.floor(stepIdx / 8) % mood.chords.length;

    // Warm electric piano chord every bar (and soft syncopated push on step 6)
    if (barStep === 0) {
      playRhodesChord(mood.chords[chordIdx], (eighthMs * 7.5) / 1000);
    } else if (barStep === 6 && Math.random() > 0.35) {
      playRhodesChord(mood.chords[chordIdx].slice(1), (eighthMs * 2) / 1000);
    }

    // Mellow boom-bap lo-fi groove
    if (barStep === 0 || barStep === 3) playLofiDrum('kick');
    if (barStep === 2 || barStep === 6) playLofiDrum('snare');
    if (barStep % 2 === 0 || Math.random() > 0.45) playLofiDrum('hat');

    stepIdx++;
    loopTimer = setTimeout(scheduleLofiTick, eighthMs);
  }

  function startAudio() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = ac.createGain();
        masterGain.gain.value = 0.85;
        masterGain.connect(ac.destination);

        const lofiFilter = ac.createBiquadFilter();
        lofiFilter.type = 'lowpass';
        lofiFilter.frequency.value = 1400;
        lofiFilter.connect(masterGain);
        window._lofiFilter = lofiFilter;

        // Create noise buffer for soft vinyl warmth, drums & weather rain
        const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.996 ? 0.9 : 0.22);
        }
        window._noiseBuf = buf;

        // Subtle vinyl crackle bed
        const vinylSrc = ac.createBufferSource();
        const vinylHp = ac.createBiquadFilter();
        vinylGain = ac.createGain();
        vinylSrc.buffer = buf;
        vinylSrc.loop = true;
        vinylHp.type = 'bandpass';
        vinylHp.frequency.value = 2400;
        vinylGain.gain.value = 0.015;
        vinylSrc.connect(vinylHp);
        vinylHp.connect(vinylGain);
        vinylGain.connect(masterGain);
        vinylSrc.start();

        // Weather rain/mist layer
        const rainSrc = ac.createBufferSource();
        const rainLp = ac.createBiquadFilter();
        rainGain = ac.createGain();
        rainSrc.buffer = buf;
        rainSrc.loop = true;
        rainLp.type = 'lowpass';
        rainLp.frequency.value = 950;
        rainGain.gain.value = 0;
        rainSrc.connect(rainLp);
        rainLp.connect(rainGain);
        rainGain.connect(masterGain);
        rainSrc.start();
      }
      ac.resume();
      if (!audioOn) {
        audioOn = true;
        masterGain.gain.setTargetAtTime(0.85, ac.currentTime, 0.5);
        updateLofiWeather();
        scheduleLofiTick();
      }
    } catch (e) {}
  }

  function stopAudio() {
    audioOn = false;
    clearTimeout(loopTimer);
    if (ac && masterGain) {
      masterGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.25);
    }
  }

  /* ---------- Init ---------- */
  apply();
  const initialRoom = pages.some(p => p[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  goToRoom(initialRoom, { instant: true });

  if (!S.guided) {
    openGuide();
  } else {
    const once = () => {
      if (S.sound) startAudio();
      removeEventListener('pointerdown', once);
    };
    addEventListener('pointerdown', once);
  }
})();