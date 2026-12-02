/* Avaneesh's Cozy Corner: Connected 3-Wing Cabin, Camera Zooms, Live Guy & Cat Schedule, Weather & Lo-Fi */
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

  /* ---------- Views & Smooth Camera Pan/Zoom State ---------- */
  // Views: 'outside' | 'living' | 'kitchen' | 'bedroom' | 'bookshelf' | 'desk'
  let currentView = 'outside';
  let selectedBookIdx = 0;
  let hoveredObj = null;
  let doorOpenAmt = 0;
  let petTimer = 0;

  // Smooth camera parameters (panX in virtual world pixels, zoom scale, focusY)
  let cam = { x: 0, y: 0, z: 1 };
  let targetCam = { x: 0, y: 0, z: 1 };

  const BOOK_COLORS = ['#b84a39', '#3d749c', '#4d8c4a', '#c98e32', '#7c4d99', '#3b857e'];

  /* ---------- Render HUD Content for Each View ---------- */
  document.title = C.siteTitle || "Avaneesh's Cozy Corner";
  $('#name').textContent = C.name || 'Welcome';
  $('#greeting').textContent = C.greeting || '';
  $('#tagline').textContent = C.tagline || '';

  const extras = C.extraPages || [];
  const firstExtra = extras[0] || { title: 'Hobbies & Notes', text: ['ADD: your hobbies in content.js'] };

  function renderHudForView(view) {
    const outCard = $('#view-outside');
    const inCard = $('#view-interior');
    const titleEl = $('#hudTitle');
    const bodyEl = $('#hudBody');
    const wLeft = $('#wingLeft');
    const wRight = $('#wingRight');

    if (view === 'outside') {
      outCard.hidden = false;
      inCard.hidden = true;
      wLeft.hidden = true;
      wRight.hidden = true;
      runTypewriter(outCard);
      return;
    }

    outCard.hidden = true;
    inCard.hidden = false;
    inCard.classList.remove('collapsed');
    $('#toggleHud').textContent = 'Hide';

    // Side arrows for navigating between Kitchen (left), Common Room (center), Bedroom (right)
    if (view === 'living') {
      wLeft.hidden = false;
      wLeft.textContent = '← Kitchen';
      wLeft.onclick = () => switchView('kitchen');
      wRight.hidden = false;
      wRight.textContent = 'Bedroom →';
      wRight.onclick = () => switchView('bedroom');
    } else if (view === 'kitchen') {
      wLeft.hidden = true;
      wRight.hidden = false;
      wRight.textContent = 'Common Room →';
      wRight.onclick = () => switchView('living');
    } else if (view === 'bedroom') {
      wLeft.hidden = false;
      wLeft.textContent = '← Common Room';
      wLeft.onclick = () => switchView('living');
      wRight.hidden = true;
    } else {
      // Zoomed in (bookshelf or desk)
      wLeft.hidden = true;
      wRight.hidden = true;
    }

    if (view === 'living') {
      titleEl.textContent = 'Common Room · About';
      bodyEl.innerHTML = `
        ${(C.about || []).map(p => `<p data-type>${esc(p)}</p>`).join('')}
        <h3>Skills</h3>
        <div>${(C.skills || []).map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>
        <h3>Education</h3>
        ${(C.education || []).map(e => `<div class="edu"><b>${esc(e.school)}</b><br>${esc(e.degree)} <span class="soft">${esc(e.years)}</span>${e.note ? `<br>${esc(e.note)}` : ''}</div>`).join('')}
        <div class="row" style="margin-top:8px">
          ${(C.links || []).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join(' &nbsp; ')}
          <button class="mini-btn" data-go="outside">Step Outside</button>
        </div>
      `;
    } else if (view === 'bookshelf') {
      const projs = C.projects || [];
      const activeProj = projs[selectedBookIdx] || projs[0];
      titleEl.textContent = 'Bookshelf · Projects';
      bodyEl.innerHTML = `
        <p class="soft" style="margin:4px 0 8px">Each spine on the shelf is a project—pick a book:</p>
        <div class="book-list">
          ${projs.map((p, idx) => `
            <button class="book-spine-btn ${idx === selectedBookIdx ? 'active' : ''}" data-book="${idx}" style="background:${BOOK_COLORS[idx % BOOK_COLORS.length]}">
              📖 ${esc(p.title)}
            </button>
          `).join('')}
        </div>
        ${activeProj ? `
          <div style="margin-top:10px;padding-top:8px;border-top:2px solid var(--trim)">
            <b style="font-family:var(--head);font-size:10px;color:var(--glow)">${esc(activeProj.title)}</b>
            <p data-type style="margin:6px 0">${esc(activeProj.description)}</p>
            <div>${(activeProj.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>
            ${activeProj.link ? `<p style="margin:6px 0"><a href="${esc(activeProj.link)}" target="_blank" rel="noopener">Open Project →</a></p>` : ''}
          </div>
        ` : ''}
        <p style="margin-bottom:0"><button class="mini-btn" data-go="living">← Step Back to Room</button></p>
      `;
    } else if (view === 'desk') {
      titleEl.textContent = 'Messy Desk & Robot';
      bodyEl.innerHTML = `
        <p class="soft" style="margin:4px 0">A half-built desk robot, jumper wires, and a scribbled notepad:</p>
        <div class="notepad-sheet">
          <h3>${esc(firstExtra.title)}</h3>
          ${(firstExtra.text || []).map(p => `<p data-type style="margin:6px 0">${esc(p)}</p>`).join('')}
        </div>
        <p style="margin-bottom:0;margin-top:10px"><button class="mini-btn" data-go="living">← Step Back to Room</button></p>
      `;
    } else if (view === 'kitchen') {
      titleEl.textContent = 'Kitchen Wing';
      bodyEl.innerHTML = `
        <p data-type>Cast-iron pans hanging over the stove, fresh herbs on the counter, and dinner simmering in the evening.</p>
        <p style="margin-bottom:0"><button class="mini-btn" data-go="living">Back to Common Room →</button></p>
      `;
    } else if (view === 'bedroom') {
      titleEl.textContent = 'Bedroom Nook';
      bodyEl.innerHTML = `
        <p data-type>Warm bedside lamps, leafy corner plants, and a quiet place to crash late at night.</p>
        <p style="margin-bottom:0"><button class="mini-btn" data-go="living">← Back to Common Room</button></p>
      `;
    }

    runTypewriter(bodyEl);
  }

  /* ---------- Retro Pixel Typewriter ---------- */
  let typeTimers = [];
  function runTypewriter(root) {
    typeTimers.forEach(id => clearInterval(id));
    typeTimers = [];
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const nodes = [...root.querySelectorAll('[data-type]')];
    nodes.forEach(el => {
      const full = el.textContent;
      el.textContent = '';
      let i = 0;
      const iv = setInterval(() => {
        i += full.length > 80 ? 2 : 1;
        el.textContent = full.slice(0, i);
        if (i >= full.length) {
          el.textContent = full;
          clearInterval(iv);
        }
      }, 18);
      typeTimers.push(iv);
    });
  }

  /* ---------- View Switching & Camera Targets ---------- */
  function setCameraTargetFor(view) {
    if (view === 'outside' || view === 'living') {
      targetCam = { x: 0, y: 0, z: 1 };
    } else if (view === 'kitchen') {
      targetCam = { x: -250, y: 0, z: 1.05 };
    } else if (view === 'bedroom') {
      targetCam = { x: 250, y: 0, z: 1.05 };
    } else if (view === 'bookshelf') {
      // Zoom right into the tilted bookshelf on the left of the Common Room
      targetCam = { x: -92, y: -14, z: 2.15 };
    } else if (view === 'desk') {
      // Zoom right onto the messy desk & robot on the right of the Common Room
      targetCam = { x: 96, y: 12, z: 2.25 };
    }
  }

  function switchView(nextView) {
    closeSettings();
    const fade = $('#fade');
    const crossingDoor = (currentView === 'outside' && nextView !== 'outside') || (currentView !== 'outside' && nextView === 'outside');

    if (crossingDoor) {
      if (currentView === 'outside') doorOpenAmt = 1;
      fade.classList.add('on');
      setTimeout(() => {
        currentView = nextView;
        doorOpenAmt = 0;
        setCameraTargetFor(nextView);
        cam = { ...targetCam };
        updateNavActive();
        renderHudForView(nextView);
        rebuildHotspots();
        setTimeout(() => fade.classList.remove('on'), 130);
      }, 340);
    } else {
      currentView = nextView;
      setCameraTargetFor(nextView);
      updateNavActive();
      renderHudForView(nextView);
      rebuildHotspots();
    }
  }

  function updateNavActive() {
    document.querySelectorAll('#links a').forEach(a => {
      a.classList.toggle('on', a.dataset.view === currentView);
    });
  }

  $('#links').addEventListener('click', e => {
    const a = e.target.closest('a[data-view]');
    if (!a) return;
    e.preventDefault();
    switchView(a.dataset.view);
  });

  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) switchView(go.dataset.go);

    const bk = e.target.closest('[data-book]');
    if (bk) {
      selectedBookIdx = +bk.dataset.book;
      renderHudForView('bookshelf');
    }
  });

  $('#enterBtn').onclick = () => switchView('living');
  $('#toggleHud').onclick = () => {
    const card = $('#view-interior');
    const collapsed = card.classList.toggle('collapsed');
    $('#toggleHud').textContent = collapsed ? 'Show Info' : 'Hide';
  };

  /* ---------- Corner Settings Drawer (Auto-closes on outside click or nav) ---------- */
  const drawer = $('#settingsDrawer');
  function openSettings() {
    drawer.classList.add('on');
    drawer.setAttribute('aria-hidden', 'false');
  }
  function closeSettings() {
    drawer.classList.remove('on');
    drawer.setAttribute('aria-hidden', 'true');
  }
  $('#gearBtn').onclick = e => {
    e.stopPropagation();
    drawer.classList.contains('on') ? closeSettings() : openSettings();
  };
  $('#closeSettings').onclick = closeSettings;
  document.addEventListener('pointerdown', e => {
    if (drawer.classList.contains('on') && !drawer.contains(e.target) && e.target !== $('#gearBtn')) {
      closeSettings();
    }
  });

  function cityBox(el) {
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
      st.textContent = 'Syncing weather...';
      try {
        const found = await lookup(inp.value.trim());
        st.textContent = `Synced: ${found} (${S.weather})`;
      } catch (e) {
        st.textContent = 'Could not reach weather service. Pick weather below.';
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

  // Auto-detect visitor location weather on first load if no city saved yet
  async function autoDetectWeatherOnce() {
    if (S.city || S.lat != null) return;
    try {
      const geoRes = await fetch('https://ipapi.co/json/');
      const gData = await geoRes.json();
      if (gData && gData.latitude && gData.longitude) {
        S.city = gData.city || '';
        S.lat = gData.latitude;
        S.lon = gData.longitude;
        S.tz = gData.timezone || S.tz;
        S.weather = await weatherFor({ latitude: S.lat, longitude: S.lon });
        S.auto = true;
        save();
        apply();
        updateLofiWeather();
      }
    } catch (e) {}
  }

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
  $('#replay').onclick = () => { closeSettings(); openGuide(); };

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

  /* ---------- First-Visit Guided Tour ---------- */
  let tourStep = 0;
  function openGuide() {
    tourStep = 0;
    switchView('outside');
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
      gOverlay.classList.remove('tour-dock');
      c.innerHTML = `
        <h2>Welcome to ${esc(C.siteTitle || "Avaneesh's Cozy Corner")}</h2>
        <p>${esc(C.greeting)}</p>
        <p>This cottage syncs with live weather, day-to-night light, and has a little life of its own inside. Take a quick tour?</p>
        <div class="row">
          <button id="nx">Start Tour →</button>
          <button class="mini-btn" id="sk">Explore on my own</button>
        </div>
      `;
    } else if (tourStep === 1) {
      gOverlay.classList.add('tour-dock');
      openSettings();
      $('#gearBtn').classList.add('pulse');
      c.innerHTML = `
        <h2>1. Corner Settings</h2>
        <p>Search your city here to sync live weather and time, scrub the time slider to see daily routines, or toggle weather-reactive lo-fi beats.</p>
        <div class="row">
          <button id="nx">Step Inside Cottage →</button>
          <button class="mini-btn" id="sk">Finish</button>
        </div>
      `;
    } else if (tourStep === 2) {
      closeSettings();
      gOverlay.classList.add('tour-dock');
      switchView('living');
      c.innerHTML = `
        <h2>2. Living Cabin & Daily Life</h2>
        <p>Inside, you'll see the Common Room with a live weather window, TV, fireplace, and a cat & coder following a morning-to-night (and weekend!) routine. Use the side arrows to peek into the <b>Kitchen</b> and <b>Bedroom</b>.</p>
        <div class="row">
          <button id="nx">Check Interactive Objects →</button>
          <button class="mini-btn" id="sk">Finish</button>
        </div>
      `;
    } else if (tourStep === 3) {
      gOverlay.classList.add('tour-dock');
      document.querySelectorAll('.hotspot').forEach(h => h.classList.add('highlight'));
      c.innerHTML = `
        <h2>3. Zoom Into Shelves & Desk</h2>
        <p>Click the tilted <b>Bookshelf</b> to inspect each project book spine, or click the <b>Messy Desk</b> (with the tiny robot!) to zoom in on hobbies and notes.</p>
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
    closeSettings();
    $('#gearBtn').classList.remove('pulse');
    document.querySelectorAll('.hotspot').forEach(h => h.classList.remove('highlight'));
    $('#guide').classList.remove('on', 'tour-dock');
    apply();
    if (S.sound) startAudio();
  }

  /* ---------- Time, Day of Week & Sky Colors ---------- */
  function timeInfo() {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: S.tz,
        weekday: 'short',
        hour: 'numeric',
        minute: 'numeric',
        hour12: false
      }).formatToParts(now);
      const get = t => parts.find(x => x.type === t).value;
      const wd = get('weekday'); // Mon, Tue, ...
      const dayIdx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd);
      const isWeekend = dayIdx === 0 || dayIdx === 6;
      const realH = (+get('hour') % 24) + (+get('minute')) / 60;
      return { realH, dayIdx: dayIdx < 0 ? 1 : dayIdx, isWeekend };
    } catch (e) {
      const d = new Date();
      return { realH: d.getHours() + d.getMinutes() / 60, dayIdx: d.getDay(), isWeekend: d.getDay() === 0 || d.getDay() === 6 };
    }
  }
  const clockHour = () => timeInfo().realH;

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => {
    const x = hex(a), y = hex(b);
    return x.map((v, i) => Math.round(v + (y[i] - v) * t));
  };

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

  /* ---------- Pixel Art Canvas Setup (384×216 base) ---------- */
  const cv = $('#scene');
  const g = cv.getContext('2d');
  let W = 384, H = 216, GY = 158;

  function size() {
    const a = innerWidth / innerHeight;
    if (a >= 1) {
      H = 216;
      W = Math.max(260, Math.ceil(216 * a));
    } else {
      W = 216;
      H = Math.ceil(216 / a);
    }
    cv.width = W;
    cv.height = H;
    GY = Math.round(H * 0.74);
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

  /* ---------- Interactive Hotspots ---------- */
  function getSceneObjects() {
    const cx = Math.round(W / 2);
    if (currentView === 'outside') {
      return [
        { id: 'door_enter', label: 'Enter Cottage', action: () => switchView('living'), x: cx - 16, y: GY - 34, w: 24, h: 42 }
      ];
    }
    if (currentView === 'living') {
      return [
        { id: 'bookshelf', label: 'Bookshelf · Projects', action: () => switchView('bookshelf'), x: cx - 118, y: GY - 82, w: 44, h: 82 },
        { id: 'desk', label: 'Messy Desk · Hobbies', action: () => switchView('desk'), x: cx + 70, y: GY - 48, w: 54, h: 48 },
        { id: 'cat_pet', label: 'Pet Cat', action: () => { petTimer = 3.0; }, x: cx - 14, y: GY - 16, w: 24, h: 18 }
      ];
    }
    if (currentView === 'bookshelf' || currentView === 'desk') {
      return [
        { id: 'step_back', label: '← Step Back', action: () => switchView('living'), x: cx - 35, y: 24, w: 70, h: 24 }
      ];
    }
    return [];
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
      btn.onclick = o.action;
      box.appendChild(btn);
    });
  }
  size();

  /* ---------- Daily Routine Engine (Man & Cat across Time + Weekends) ---------- */
  function getRoutineState(h, isWeekend) {
    // Returns where the guy is, what he's doing, and what the cat is doing!
    if (h >= 23.2 || h < 6.5) {
      // Late night / early morning: sleeping either in Bed or on the Couch, cat sometimes curled on top!
      const onCouch = Math.floor(h) % 2 === 0;
      return {
        guyLoc: onCouch ? 'couch_sleep' : 'bed_sleep',
        guyAct: 'sleep',
        catLoc: onCouch ? 'on_guy_couch' : 'on_guy_bed',
        catAct: 'sleep'
      };
    }
    if (!isWeekend && h >= 8.5 && h < 17.5) {
      // Weekday daytime: guy is out at college/work; cat roams, eats, and naps
      if (h < 11.5) return { guyLoc: 'away', guyAct: 'away', catLoc: 'living_roam', catAct: 'walk' };
      if (h < 13.0) return { guyLoc: 'away', guyAct: 'away', catLoc: 'kitchen_bowl', catAct: 'eat' };
      if (h < 15.5) return { guyLoc: 'away', guyAct: 'away', catLoc: 'hearth_nap', catAct: 'sleep' };
      return { guyLoc: 'away', guyAct: 'away', catLoc: 'living_roam', catAct: 'walk' };
    }
    if (isWeekend && h >= 6.5 && h < 11.0) {
      return { guyLoc: 'couch_chill', guyAct: 'phone', catLoc: 'hearth_nap', catAct: 'sleep' };
    }
    if (isWeekend && h >= 11.0 && h < 14.0) {
      return { guyLoc: 'kitchen_cook', guyAct: 'cook', catLoc: 'kitchen_bowl', catAct: 'eat' };
    }
    if (isWeekend && h >= 14.0 && h < 18.0) {
      return { guyLoc: 'desk_work', guyAct: 'code', catLoc: 'living_roam', catAct: 'walk' };
    }
    // Evening routine (both weekdays after 5:30 PM & weekends after 6 PM)
    if (h >= 18.5 && h < 20.0) {
      // ~7 PM cooking dinner in the Kitchen!
      return { guyLoc: 'kitchen_cook', guyAct: 'cook', catLoc: 'kitchen_bowl', catAct: 'eat' };
    }
    if (h >= 20.0 && h < 21.3) {
      // Eating & watching TV on the couch, petting the cat
      return { guyLoc: 'couch_chill', guyAct: 'tv_pet', catLoc: 'couch_beside', catAct: 'purr' };
    }
    if (h >= 21.3 && h < 22.5) {
      // Coding & working on the desk robot
      return { guyLoc: 'desk_work', guyAct: 'code', catLoc: 'hearth_nap', catAct: 'sleep' };
    }
    // Default chill on couch scrolling phone / chatting
    return { guyLoc: 'couch_chill', guyAct: 'phone', catLoc: 'hearth_nap', catAct: 'sleep' };
  }

  /* ---------- Pixel Character & Cat Renderers ---------- */
  function drawGuy(x, y, t, act, dayIdx) {
    // Outfit color changes by day of week; wears cozy long-sleeve sweater in cold/rainy weather
    const dayShirts = ['#4d82a8', '#c2594a', '#4f8f4a', '#d49a35', '#7c5299', '#3b857e', '#b86442'];
    const shirtCol = dayShirts[dayIdx % dayShirts.length];
    const isCold = S.weather === 'rain' || S.weather === 'snow' || S.weather === 'fog';
    const skin = '#f2c29b';
    const hair = '#261812';
    const pants = '#2c3545';

    if (act === 'sleep') {
      // Lying horizontally tucked in
      R(x - 12, y - 5, 22, 6, shirtCol);
      R(x - 16, y - 7, 6, 6, skin);
      R(x - 16, y - 8, 6, 3, hair);
      // Floating Zzz
      const zOff = (t / 600) % 10;
      g.globalAlpha = 1 - zOff / 10;
      R(x - 14, y - 12 - zOff, 2, 2, '#fbeed6');
      g.globalAlpha = 1;
      return;
    }

    if (act === 'phone' || act === 'tv_pet') {
      // Lounging back on the couch
      R(x - 8, y - 11, 12, 7, shirtCol); // torso leaning
      R(x + 2, y - 7, 10, 4, pants);   // legs stretched on couch
      R(x - 9, y - 17, 6, 6, skin);      // head
      R(x - 9, y - 18, 6, 3, hair);
      if (act === 'phone') {
        // Holding glowing phone scrolling/chatting
        R(x - 2, y - 13, 3, 4, '#cbe8ff');
        g.globalAlpha = 0.35;
        disc(x - 1, y - 11, 4, '#9ad8ff');
        g.globalAlpha = 1;
      } else {
        // Reaching down to pet the cat!
        const petWave = Math.sin(t / 180) * 1.5;
        R(x - 1, y - 9 + petWave, 6, 2, skin);
      }
      return;
    }

    // Standing / Sitting upright (cooking in kitchen or coding at desk)
    const bob = Math.round(Math.sin(t / 280));
    R(x - 3, y - 8, 6, 8, pants);
    R(x - 4, y - 16 + bob, 8, 9, shirtCol);
    // Sleeves (long sleeves if cold weather)
    R(x - 6, y - 15 + bob, 2, isCold ? 7 : 3, shirtCol);
    R(x + 4, y - 15 + bob, 2, isCold ? 7 : 3, shirtCol);
    R(x - 3, y - 22 + bob, 6, 6, skin);
    R(x - 3, y - 23 + bob, 6, 3, hair);
    if (act === 'cook') {
      // Stirring pan arm
      R(x + 4, y - 13 + bob, 5, 2, skin);
    } else if (act === 'code') {
      // Typing / tinkering hands
      const tap = Math.sin(t / 90) > 0 ? 1 : 0;
      R(x - 6, y - 11 + tap, 3, 2, skin);
    }
  }

  function drawCat(x, y, t, act) {
    const fur = '#e08a3c';
    const stripe = '#a85a1c';
    const isPetted = petTimer > 0;

    if (act === 'sleep' || act === 'purr') {
      // Curled into a cozy orange tabby ball with gently breathing tail
      const breath = Math.sin(t / 400) * 0.6;
      R(x - 5, y - 4 - breath * 0.4, 10, 4, fur);
      R(x - 3, y - 4, 2, 2, stripe);
      R(x + 1, y - 4, 2, 2, stripe);
      // Ears
      R(x - 5, y - 6, 2, 2, fur);
      R(x - 2, y - 6, 2, 2, fur);
      // Tail wag
      R(x + 5, y - 3 + Math.round(Math.sin(t / 350)), 3, 2, fur);
    } else {
      // Walking / Eating cat
      const walkX = act === 'walk' ? Math.sin(t / 900) * 18 : 0;
      const cx = x + walkX;
      const step = act === 'walk' ? Math.round(Math.sin(t / 140)) : 0;
      R(cx - 5, y - 6, 9, 4, fur);
      R(cx - 2, y - 6, 2, 2, stripe);
      // Legs
      R(cx - 4, y - 2 + step, 2, 2, fur);
      R(cx + 2, y - 2 - step, 2, 2, fur);
      // Head (dips down when eating)
      const headY = act === 'eat' ? y - 4 : y - 9;
      R(cx + 3, headY, 5, 4, fur);
      R(cx + 3, headY - 2, 1, 2, fur);
      R(cx + 7, headY - 2, 1, 2, fur);
      // Tail up
      R(cx - 7, y - 9 + Math.round(Math.sin(t / 250)), 2, 4, fur);
    }

    if (isPetted) {
      // Cute floating pixel heart when petted!
      const hy = y - 12 - ((3 - petTimer) * 5);
      R(x - 1, hy, 3, 2, '#ff6b8b');
      R(x, hy + 2, 1, 1, '#ff6b8b');
    }
  }

  /* ---------- Potted Plant & Hanging Vine Helper ---------- */
  function drawPlant(x, y, t, seed, tall) {
    const sw = Math.round(Math.sin(t / 950 + seed));
    R(x - 4, y - 6, 8, 6, '#b5654a');
    R(x - 5, y - 7, 10, 2, '#cf7a5d');
    const h = tall ? 14 : 8;
    R(x + sw, y - 7 - h, 2, h, '#2f7a3c');
    disc(x - 3 + sw, y - 7 - h + 3, 3, '#3d8f4a');
    disc(x + 4 + sw, y - 7 - h + 2, 3, '#4fa34e');
    disc(x + sw, y - 8 - h, 3, '#63ba61');
  }

  function drawHangingVine(x, y, t, seed) {
    R(x - 3, y, 6, 4, '#b5654a');
    for (let i = 0; i < 4; i++) {
      const sw = Math.round(Math.sin(t / 800 + seed + i));
      R(x - 2 + sw, y + 4 + i * 4, 2, 3, i % 2 ? '#4fa34e' : '#2f7a3c');
      R(x + 2 - sw, y + 5 + i * 4, 2, 3, '#3d8f4a');
    }
  }

  /* ---------- Sky & Outdoor Backdrop ---------- */
  function drawSkyAndWeather(t, h, n, top, bot, grass, isWindowView) {
    const skyH = isWindowView ? H : GY;
    for (let y = 0; y < skyH; y += 2) {
      R(0, y, W, 2, rgb(mix(hexOf(top), hexOf(bot), y / skyH)));
    }
    if (n > 0.18) {
      for (let i = 0; i < 65; i++) {
        const tw = 0.5 + 0.5 * Math.sin(t / 450 + i * 3.1);
        g.globalAlpha = Math.max(0, n - 0.18) * tw * (S.weather === 'clear' ? 1 : 0.35);
        R(rnd(i) * W, rnd(i + 50) * skyH * 0.68, i % 5 === 0 ? 2 : 1, 1, '#fff9e6');
      }
      g.globalAlpha = 1;
    }
    const sunUp = h >= 6 && h < 18.5;
    const p = sunUp ? (h - 6) / 12.5 : ((h < 6 ? h + 5.5 : h - 18.5)) / 11.5;
    const ax = W * (0.1 + 0.8 * p);
    const ay = skyH * 0.85 - Math.sin(Math.PI * p) * skyH * 0.68;

    if (sunUp && S.weather !== 'rain' && S.weather !== 'fog') {
      const lowSun = Math.sin(Math.PI * p) < 0.35;
      g.globalAlpha = 0.18;
      disc(ax, ay, 22, lowSun ? '#ff9f5a' : '#fff0a6');
      g.globalAlpha = 1;
      disc(ax, ay, 10, lowSun ? '#ff944d' : '#ffe680');
    } else if (!sunUp) {
      disc(ax, ay, 8, '#f7f3dc');
      disc(ax + 3, ay - 2, 7, rgb(mix(hexOf(top), hexOf(bot), Math.max(0, Math.min(1, ay / skyH)))));
    }

    const nc = S.weather === 'clear' ? 4 : S.weather === 'cloudy' ? 10 : S.weather === 'fog' ? 6 : 12;
    const cc = rgb(mix(S.weather === 'rain' || S.weather === 'cloudy' ? '#9aa3b2' : '#ffffff', '#3c4269', n * 0.78));
    for (let i = 0; i < nc; i++) {
      const x = ((t / 1000 * (2.2 + rnd(i) * 3.5) + rnd(i + 5) * (W + 90)) % (W + 90)) - 45;
      const y = 10 + rnd(i + 2) * skyH * 0.38;
      R(x, y, 28, 5, cc);
      R(x + 5, y - 4, 16, 4, cc);
    }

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

  /* ---------- Exterior Cottage Scene ---------- */
  function drawExterior(t, dt, h, n, top, bot, grass) {
    drawSkyAndWeather(t, h, n, top, bot, grass, false);
    const cx = Math.round(W / 2);
    const snowCover = S.weather === 'snow';

    R(0, GY, W, H - GY, snowCover ? rgb(mix(hexOf(grass), '#eef4fa', 0.78)) : rgb(grass));
    for (let i = 0; i < 65; i++) {
      const gx = rnd(i + 70) * W;
      const gy = GY + 4 + rnd(i + 80) * (H - GY - 6);
      R(gx, gy, 3, 1, rgb(mix(hexOf(grass), '#ffffff', 0.16)));
      if (i % 4 === 0 && !snowCover) R(gx + 1, gy - 1, 1, 1, i % 8 === 0 ? '#ffd93d' : '#ff8fb1');
    }

    const doorX = cx - 4;
    const porchY = GY + 12;
    for (let y = porchY + 4; y < H; y += 5) {
      const spread = 12 + Math.floor((y - porchY) * 0.35);
      R(doorX - spread / 2, y, spread, 3, '#c8a97e');
    }

    // Garden trees & extra outdoor potted plants
    [Math.max(24, cx - 112), Math.min(W - 24, cx + 114)].forEach((tx, i) => {
      const sw = Math.round(Math.sin(t / 1300 + i * 2));
      R(tx - 2, GY - 18, 5, 22, '#5c3c26');
      disc(tx + sw, GY - 28, 15, snowCover ? '#6b9478' : '#2a6e37');
      disc(tx - 7 + sw, GY - 22, 10, snowCover ? '#7fa88b' : '#3a8745');
      disc(tx + 8 + sw, GY - 23, 10, snowCover ? '#7fa88b' : '#3a8745');
    });

    const houseW = 104, houseH = 48;
    const wallLeft = cx - houseW / 2, wallTop = porchY - houseH;

    // Stone foundation & warm cream plaster with sage-green shutters/trim
    R(wallLeft - 2, porchY - 8, houseW + 4, 8, '#6e6a68');
    R(wallLeft, wallTop, houseW, houseH - 8, '#e8d5bc');
    [wallLeft, wallLeft + 30, wallLeft + 70, wallLeft + houseW - 4].forEach(bx => R(bx, wallTop, 4, houseH - 8, '#4a2e1d'));
    R(wallLeft, wallTop + 18, houseW, 3, '#4a2e1d');

    // Stone Chimney + Smoke
    const chimX = cx + 26, roofPeak = wallTop - 32;
    R(chimX, roofPeak + 4, 12, 26, '#78726f');
    for (let j = 0; j < 6; j++) {
      const k = (t / 65 + j * 9) % 46;
      g.globalAlpha = Math.max(0, 1 - k / 46) * 0.65;
      disc(chimX + 6 + Math.sin(t / 550 + j) * 3.5, roofPeak - k, 2 + Math.floor(k / 11), '#e4e7ed');
    }
    g.globalAlpha = 1;

    // Gabled Roof
    for (let i = 0; i < 32; i++) {
      const halfW = Math.round(i * 1.85) + 4;
      R(cx - halfW, roofPeak + i, halfW * 2, 1, i % 4 === 3 ? '#6b2926' : '#8c3932');
      if (snowCover && i < 28) {
        R(cx - halfW, roofPeak + i, 5, 1, '#eef5fc');
        R(cx + halfW - 5, roofPeak + i, 5, 1, '#eef5fc');
      }
      R(cx - halfW - 2, roofPeak + i, 3, 1, '#3b2214');
      R(cx + halfW - 1, roofPeak + i, 3, 1, '#3b2214');
    }

    // Porch & Interactive Glowing Door
    R(doorX - 16, wallTop + 14, 24, 3, '#3b2214');
    R(doorX - 14, wallTop + 17, 2, 23, '#4a2e1d');
    R(doorX + 4, wallTop + 17, 2, 23, '#4a2e1d');
    R(doorX - 15, porchY, 22, 3, '#7a5035');

    const dX = doorX - 11, dY = porchY - 26, dW = 14, dH = 26;
    if (hoveredObj === 'door_enter') {
      g.globalAlpha = 0.48 + 0.2 * Math.sin(t / 180);
      R(dX - 3, dY - 3, dW + 6, dH + 4, '#ffd166');
      g.globalAlpha = 1;
    }
    R(dX - 1, dY - 1, dW + 2, dH + 1, '#2b180e');
    R(dX, dY, dW, dH, '#ffd166');
    const slabW = Math.max(2, Math.round(dW * (1 - doorOpenAmt * 0.85)));
    R(dX, dY, slabW, dH, '#7d492d');
    if (slabW > 5) R(dX + slabW - 3, dY + 13, 2, 2, '#ffd93d');

    // Mullioned Windows + Flower Boxes + Porch Plants
    [wallLeft + 7, wallLeft + 75].forEach(wx => {
      const wy = wallTop + 21;
      const lit = mix('#9ad0f0', '#ffd27a', n);
      R(wx - 2, wy - 2, 22, 20, '#3b2214');
      R(wx, wy, 18, 16, rgb(lit));
      R(wx + 8, wy, 2, 16, '#3b2214');
      R(wx, wy + 7, 18, 2, '#3b2214');
      R(wx - 5, wy - 1, 3, 18, '#4a6b4e');
      R(wx + 20, wy - 1, 3, 18, '#4a6b4e');
      R(wx - 2, wy + 18, 22, 4, '#7a4f32');
      for (let i = 0; i < 6; i++) R(wx + i * 3, wy + 16, 2, 2, i % 2 ? '#ff8fb1' : '#ffd93d');
    });

    drawPlant(wallLeft - 10, porchY, t, 1, true);
    drawPlant(wallLeft - 22, porchY + 2, t, 2, false);
    drawPlant(wallLeft + houseW + 10, porchY, t, 3, true);
    drawPlant(wallLeft + houseW + 22, porchY + 2, t, 4, false);

    drawWeatherParticles(t, dt);
    g.fillStyle = `rgba(8, 11, 38, ${n * 0.42})`;
    g.fillRect(0, 0, W, H);

    if (n > 0.15) {
      g.globalAlpha = n * 0.3;
      disc(doorX - 18, wallTop + 21, 14, '#ffb347');
      g.globalAlpha = n;
      R(doorX - 19, wallTop + 19, 3, 5, '#ffd478');
      g.globalAlpha = 1;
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

  /* ---------- Connected 3-Wing Cabin Interior (Kitchen | Common Room | Bedroom) ---------- */
  function drawCabinInterior(t, dt, h, n, top, bot, grass, dayIdx, isWeekend) {
    // Live outdoor weather backdrop behind windows
    drawSkyAndWeather(t, h, n, top, bot, grass, true);
    drawWeatherParticles(t, dt);
    g.fillStyle = `rgba(8, 11, 38, ${n * 0.36})`;
    g.fillRect(0, 0, W, H);

    const cx = Math.round(W / 2);
    const routine = getRoutineState(h, isWeekend);

    // Rich Contrasting Wall Palette: Warm Cream Upper Plaster + Sage-Olive Wainscoting + Golden Oak Floor
    const upperWall = '#d8cab4';
    const lowerWainscot = '#4b5e4c';
    const trimWood = '#2e1b12';
    const floorWood = '#8c5832';

    // Window Cutout in Common Room (placed neatly on the left-center so TV & furniture have plenty of room!)
    const win = { x: cx - 56, y: GY - 92, w: 38, h: 42 };

    // Draw full panorama across Kitchen (-250), Common Room (0), and Bedroom (+250)
    const spanL = cx - 420, spanR = cx + 420, spanW = spanR - spanL;

    // Upper plaster wall around the window cutout
    R(spanL, 0, spanW, win.y, upperWall);
    R(spanL, win.y, win.x - spanL, win.h, upperWall);
    R(win.x + win.w, win.y, spanR - (win.x + win.w), win.h, upperWall);
    R(spanL, win.y + win.h, spanW, GY - 34 - (win.y + win.h), upperWall);

    // Contrasting Sage-Green Lower Wainscoting & Chair Rail
    R(spanL, GY - 34, spanW, 34, lowerWainscot);
    R(spanL, GY - 36, spanW, 3, trimWood);
    for (let px = spanL; px < spanR; px += 16) {
      R(px, GY - 33, 1, 33, '#3b4a3c');
    }

    // Ceiling Beams & Honey-Oak Floorboards
    R(spanL, 0, spanW, 10, trimWood);
    R(spanL, GY, spanW, H - GY, floorWood);
    for (let fy = GY; fy < H; fy += 7) {
      R(spanL, fy, spanW, 1, '#633c20');
    }

    // Room Divider Archways separating Kitchen | Common Room | Bedroom
    [cx - 135, cx + 135].forEach(ax => {
      R(ax - 5, 10, 10, GY - 10, trimWood);
      R(ax - 12, 10, 24, 8, trimWood);
    });

    // Window Frame, Mullions & Potted Herb
    R(win.x - 3, win.y - 3, win.w + 6, 3, trimWood);
    R(win.x - 3, win.y, 3, win.h, trimWood);
    R(win.x + win.w, win.y, 3, win.h, trimWood);
    R(win.x - 5, win.y + win.h, win.w + 10, 4, '#5c3824');
    R(win.x + Math.floor(win.w / 2), win.y, 2, win.h, trimWood);
    R(win.x, win.y + Math.floor(win.h / 2), win.w, 2, trimWood);
    drawPlant(win.x + 8, win.y + win.h, t, 11, false);

    // ================= 1. COMMON ROOM (CENTER) =================
    // Cozy Woven Rug
    R(cx - 58, GY + 8, 116, 22, '#8f3932');
    R(cx - 53, GY + 11, 106, 16, '#d49a5a');

    // Brick Fireplace (Left-Center)
    R(cx - 62, GY - 36, 36, 36, '#7d392d');
    R(cx - 65, GY - 39, 42, 4, trimWood);
    R(cx - 52, GY - 20, 16, 20, '#1c120e');
    const flicker = Math.sin(t / 110) * 1.5;
    disc(cx - 44, GY - 7, 7 + flicker * 0.4, '#ff7b29');
    disc(cx - 44, GY - 5, 4, '#ffd452');

    // TV Stand & Glowing Retro TV (Center-Right, replacing old window spot!)
    const tvX = cx + 16, tvY = GY - 34;
    R(tvX - 4, GY - 16, 34, 16, '#4a2c1b'); // console
    R(tvX, tvY, 26, 18, '#262429');         // TV casing
    const tvOn = routine.guyLoc === 'couch_chill' || routine.guyLoc === 'couch_sleep';
    R(tvX + 2, tvY + 2, 22, 13, tvOn ? '#5ca4d6' : '#1a1d24');
    if (tvOn) {
      // Animated cozy show pixels on TV screen
      R(tvX + 5 + Math.round(Math.sin(t / 400) * 3), tvY + 6, 6, 5, '#ffd166');
      g.globalAlpha = 0.2;
      disc(tvX + 13, tvY + 9, 22, '#8ad0ff');
      g.globalAlpha = 1;
    }
    // Rabbit-ear antenna
    R(tvX + 10, tvY - 4, 1, 4, '#888');
    R(tvX + 15, tvY - 4, 1, 4, '#888');

    // Plush Couch facing the TV
    const couchX = cx - 22, couchY = GY - 20;
    R(couchX, couchY, 34, 20, '#9c4338');
    R(couchX - 4, couchY + 6, 5, 14, '#7a3128');
    R(couchX + 33, couchY + 6, 5, 14, '#7a3128');
    R(couchX + 2, couchY + 10, 30, 5, '#c46658'); // cushions

    // Tilted Bookshelf (Left -> Zooms into Project Book Spines!)
    const bsX = cx - 118, bsY = GY - 82, bsW = 44, bsH = 82;
    const bsHover = hoveredObj === 'bookshelf' || currentView === 'bookshelf';
    g.save();
    g.translate(bsX + bsW / 2, bsY + bsH);
    g.rotate(bsHover ? -0.045 : -0.022);
    if (bsHover) {
      g.shadowColor = '#ffd166';
      g.shadowBlur = 16;
    }
    R(-bsW / 2, -bsH, bsW, bsH, '#4a2b18');
    R(-bsW / 2 + 3, -bsH + 3, bsW - 6, bsH - 3, '#26150c');
    const projs = C.projects || [];
    for (let row = 0; row < 3; row++) {
      const sy = -bsH + 25 + row * 24;
      R(-bsW / 2 + 2, sy, bsW - 4, 3, '#633b22');
      // Draw colorful book spines representing projects
      for (let bi = 0; bi < 5; bi++) {
        const pIdx = (row * 5 + bi) % Math.max(1, projs.length);
        const bx = -bsW / 2 + 5 + bi * 7;
        const bh = 14 + (bi % 3) * 2;
        const isSel = currentView === 'bookshelf' && pIdx === selectedBookIdx;
        R(bx, sy - bh, 5, bh, isSel ? '#ffd166' : BOOK_COLORS[(row + bi) % BOOK_COLORS.length]);
      }
    }
    g.restore();

    // Messy Desk with Little Desk Robot & Papers (Right -> Zooms into Hobbies Notepad!)
    const dkX = cx + 70, dkY = GY - 48, dkW = 54, dkH = 48;
    const dkHover = hoveredObj === 'desk' || currentView === 'desk';
    g.save();
    g.translate(dkX + dkW / 2, dkY + dkH);
    g.rotate(dkHover ? 0.038 : 0.018);
    if (dkHover) {
      g.shadowColor = '#ffd166';
      g.shadowBlur = 16;
    }
    R(-dkW / 2, -24, dkW, 4, '#7a4b2e');
    R(-dkW / 2 + 4, -20, 4, 20, '#4a2b18');
    R(dkW / 2 - 8, -20, 4, 20, '#4a2b18');
    // Messy scattered papers, mug & crooked tools on tabletop
    R(-22, -26, 12, 2, '#fbf1de');
    R(-18, -27, 9, 1, '#e8d5b5');
    R(-4, -29, 4, 5, '#c2594a'); // coffee mug
    // Cute Miniature Desk Robot!
    R(8, -32, 9, 8, '#7d8fa1');  // robot body
    R(9, -38, 7, 6, '#9cb0c4');  // robot head
    R(12, -41, 1, 3, '#ffd166'); // antenna
    const eyeBlink = Math.sin(t / 300) > 0 ? '#6bcb77' : '#ffd166';
    R(10, -36, 2, 2, eyeBlink); // glowing eyes
    R(13, -36, 2, 2, eyeBlink);
    R(6, -30, 2, 5, '#5b6978');  // tiny robot arm
    R(17, -31, 2, 5, '#5b6978');
    g.restore();

    // Plants & Hanging Vines in Common Room
    drawHangingVine(cx - 82, 10, t, 1);
    drawHangingVine(cx + 56, 10, t, 2);
    drawPlant(cx - 72, GY, t, 3, true);
    drawPlant(cx + 56, GY, t, 4, false);

    // ================= 2. ATTACHED KITCHEN WING (LEFT, cx - 250) =================
    const kx = cx - 250;
    // Kitchen Counter, Sink & Stove
    R(kx - 55, GY - 28, 110, 28, '#5c3824');
    R(kx - 57, GY - 30, 114, 3, '#e8dcc8'); // marble/cream countertop
    // Stove burners & simmering pan
    R(kx + 12, GY - 32, 24, 2, '#2b2b30');
    R(kx + 16, GY - 35, 14, 3, '#444852'); // frying pan
    if (routine.guyLoc === 'kitchen_cook') {
      // Steam rising from pan while cooking!
      for (let s = 0; s < 3; s++) {
        const sy = (t / 70 + s * 6) % 16;
        g.globalAlpha = 1 - sy / 16;
        R(kx + 20 + s * 3, GY - 38 - sy, 2, 2, '#ffffff');
      }
      g.globalAlpha = 1;
    }
    // Hanging Pots, Pans & Utensil Rack on Kitchen Wall
    R(kx - 42, GY - 68, 74, 2, trimWood);
    [kx - 36, kx - 20, kx - 4].forEach((px, idx) => {
      R(px, GY - 66, 1, 7, '#888');
      disc(px, GY - 55, 5 - (idx % 2), '#444852');
    });
    // Spice shelf & potted kitchen herbs
    R(kx + 16, GY - 64, 34, 3, '#633b22');
    R(kx + 20, GY - 70, 4, 6, '#c2594a');
    R(kx + 27, GY - 70, 4, 6, '#4f8f4a');
    drawPlant(kx - 46, GY - 30, t, 5, false);
    drawPlant(kx + 66, GY, t, 6, true);
    // Cat's food & water bowls
    R(kx - 28, GY - 3, 7, 3, '#c2594a');
    R(kx - 18, GY - 3, 7, 3, '#4d82a8');

    // ================= 3. ATTACHED BEDROOM WING (RIGHT, cx + 250) =================
    const bx = cx + 250;
    // Cozy Wooden Bed with Quilt & Pillows
    R(bx - 36, GY - 24, 6, 24, '#4a2b18');  // headboard
    R(bx + 34, GY - 16, 4, 16, '#4a2b18');  // footboard
    R(bx - 30, GY - 14, 64, 14, '#7a4b2e'); // frame
    R(bx - 30, GY - 18, 64, 6, '#4d7358');  // sage quilt
    R(bx - 28, GY - 21, 14, 4, '#fbf1de'); // pillow
    // Nightstand & Glowing Bedside Lamp
    R(bx - 54, GY - 18, 15, 18, '#5c3824');
    R(bx - 49, GY - 24, 5, 6, '#d4a348');
    disc(bx - 47, GY - 27, 6, '#ffd166');
    g.globalAlpha = 0.24;
    disc(bx - 47, GY - 27, 22, '#ffd166');
    g.globalAlpha = 1;
    // Framed Starry Art & Bedroom Plants
    R(bx - 10, GY - 68, 26, 20, trimWood);
    R(bx - 8, GY - 66, 22, 16, '#1d284f');
    disc(bx + 6, GY - 60, 3, '#ffd166');
    drawPlant(bx + 46, GY, t, 7, true);
    drawPlant(bx - 64, GY, t, 8, false);
    drawHangingVine(bx + 26, 10, t, 9);

    // ================= 4. RENDER GUY & CAT IN THEIR ROUTINE SPOTS =================
    if (routine.guyLoc === 'couch_chill') {
      drawGuy(couchX + 12, couchY + 10, t, routine.guyAct, dayIdx);
    } else if (routine.guyLoc === 'couch_sleep') {
      drawGuy(couchX + 18, couchY + 10, t, 'sleep', dayIdx);
    } else if (routine.guyLoc === 'kitchen_cook') {
      drawGuy(kx + 4, GY, t, 'cook', dayIdx);
    } else if (routine.guyLoc === 'desk_work') {
      drawGuy(dkX + 16, GY, t, 'code', dayIdx);
    } else if (routine.guyLoc === 'bed_sleep') {
      drawGuy(bx + 4, GY - 16, t, 'sleep', dayIdx);
    }

    // Cat location
    if (routine.catLoc === 'on_guy_couch') {
      drawCat(couchX + 16, couchY + 4, t, 'sleep');
    } else if (routine.catLoc === 'on_guy_bed') {
      drawCat(bx + 2, GY - 22, t, 'sleep');
    } else if (routine.catLoc === 'couch_beside') {
      drawCat(couchX + 26, couchY + 10, t, 'purr');
    } else if (routine.catLoc === 'kitchen_bowl') {
      drawCat(kx - 24, GY, t, 'eat');
    } else if (routine.catLoc === 'hearth_nap') {
      drawCat(cx - 44, GY, t, 'sleep');
    } else {
      drawCat(cx - 6, GY, t, 'walk');
    }

    // Warm indoor lamp & hearth glow
    g.fillStyle = `rgba(255, 195, 110, ${0.05 + n * 0.09})`;
    g.fillRect(0, 0, W, H);
  }

  /* ---------- Weather Particles ---------- */
  function drawWeatherParticles(t, dt) {
    if (S.weather === 'rain' || S.weather === 'snow') {
      g.globalAlpha = S.weather === 'rain' ? 0.72 : 0.92;
      parts.forEach(q => {
        q.y += dt * (S.weather === 'rain' ? 195 : 28) * q.s;
        q.x += S.weather === 'rain' ? -dt * 24 : Math.sin(t / 700 + q.s * 9) * 0.25;
        if (q.y > H) { q.y = -4; q.x = rnd(q.s * 99 + t) * W; }
        if (q.x < 0) q.x += W;
        S.weather === 'rain'
          ? R(q.x % W, q.y, 1, 5, '#a8d1ff')
          : R(q.x % W, q.y, q.s > 1.1 ? 2 : 1, q.s > 1.1 ? 2 : 1, '#ffffff');
      });
      g.globalAlpha = 1;
    }
    if (S.weather === 'rain') { g.fillStyle = 'rgba(32, 44, 68, 0.24)'; g.fillRect(0, 0, W, H); }
    if (S.weather === 'fog') {
      g.fillStyle = 'rgba(222, 228, 235, 0.44)';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(240, 244, 248, 0.28)';
        g.fillRect(((t / 75 + i * 65) % (W + 100)) - 50, GY - 24 + i * 8, 70, 5);
      }
    }
    if (S.weather === 'cloudy') { g.fillStyle = 'rgba(110, 122, 138, 0.14)'; g.fillRect(0, 0, W, H); }
  }

  /* ---------- Main Animation Loop ---------- */
  let H0 = null, tgt = 12, lastT = 0, sec = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    const info = timeInfo();
    if (t - sec > 1000) {
      sec = t;
      tgt = S.hour === null ? info.realH : S.hour;
      const clockStr = new Intl.DateTimeFormat([], {
        timeZone: S.tz,
        weekday: 'short',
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
    if (petTimer > 0) petTimer = Math.max(0, petTimer - dt);

    // Smooth camera pan & zoom interpolation
    cam.x += (targetCam.x - cam.x) * 0.1;
    cam.y += (targetCam.y - cam.y) * 0.1;
    cam.z += (targetCam.z - cam.z) * 0.1;

    const h = H0;
    const n = night(h);
    const [top, bot, grass] = pal(h);

    g.save();
    g.translate(W / 2, H / 2);
    g.scale(cam.z, cam.z);
    g.translate(-W / 2 - cam.x, -H / 2 - cam.y);

    if (currentView === 'outside') {
      drawExterior(t, dt, h, n, top, bot, grass);
    } else {
      drawCabinInterior(t, dt, h, n, top, bot, grass, info.dayIdx, info.isWeekend);
    }
    g.restore();
  }
  requestAnimationFrame(frame);

  /* ---------- Weather-Reactive Procedural Lo-Fi Audio ---------- */
  let ac = null, masterGain = null, rainGain = null, audioOn = false, loopTimer = null, stepIdx = 0;
  const LOFI_MOODS = {
    clear:  { tempo: 76, filter: 1650, chords: [[60, 64, 67, 71], [57, 60, 64, 69], [53, 57, 60, 64], [55, 59, 62, 67]] },
    cloudy: { tempo: 72, filter: 1250, chords: [[58, 62, 65, 69], [55, 58, 62, 65], [51, 55, 58, 62], [53, 57, 60, 63]] },
    rain:   { tempo: 66, filter: 920,  chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 64]] },
    snow:   { tempo: 64, filter: 1400, chords: [[64, 68, 71, 75], [61, 64, 68, 71], [57, 61, 64, 68], [59, 63, 66, 71]] },
    fog:    { tempo: 62, filter: 820,  chords: [[55, 58, 62, 65], [51, 55, 58, 62], [48, 51, 55, 58], [50, 53, 57, 60]] }
  };
  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

  function updateLofiWeather() {
    if (!ac || !audioOn) return;
    const mood = LOFI_MOODS[S.weather] || LOFI_MOODS.clear;
    if (window._lofiFilter) window._lofiFilter.frequency.setTargetAtTime(mood.filter, ac.currentTime, 0.8);
    if (rainGain) rainGain.gain.setTargetAtTime(S.weather === 'rain' ? 0.085 : S.weather === 'fog' ? 0.025 : 0, ac.currentTime, 1.0);
  }

  function playRhodesChord(notes, durSec) {
    if (!ac || !audioOn) return;
    const now = ac.currentTime;
    notes.forEach((m, idx) => {
      const osc = ac.createOscillator(), env = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.value = midiToFreq(m);
      osc.detune.value = (Math.random() - 0.5) * 7;
      env.gain.setValueAtTime(0.0001, now + idx * 0.03);
      env.gain.linearRampToValueAtTime(0.042, now + idx * 0.03 + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durSec);
      osc.connect(env);
      env.connect(window._lofiFilter);
      osc.start(now + idx * 0.03);
      osc.stop(now + durSec + 0.05);
    });
  }

  function playLofiDrum(type) {
    if (!ac || !audioOn) return;
    const now = ac.currentTime;
    if (type === 'kick') {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(115, now);
      o.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g); g.connect(masterGain);
      o.start(now); o.stop(now + 0.2);
    } else if (type === 'snare' && window._noiseBuf) {
      const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = window._noiseBuf;
      bp.type = 'bandpass'; bp.frequency.value = 1350;
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp); bp.connect(g); g.connect(masterGain);
      src.start(now); src.stop(now + 0.14);
    }
  }

  function scheduleLofiTick() {
    if (!audioOn) return;
    const mood = LOFI_MOODS[S.weather] || LOFI_MOODS.clear;
    const eighthMs = (60 / mood.tempo / 2) * 1000;
    const barStep = stepIdx % 8;
    const chordIdx = Math.floor(stepIdx / 8) % mood.chords.length;
    if (barStep === 0) playRhodesChord(mood.chords[chordIdx], (eighthMs * 7.5) / 1000);
    if (barStep === 0 || barStep === 3) playLofiDrum('kick');
    if (barStep === 2 || barStep === 6) playLofiDrum('snare');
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

        const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
        window._noiseBuf = buf;

        const rainSrc = ac.createBufferSource(), rainLp = ac.createBiquadFilter();
        rainGain = ac.createGain();
        rainSrc.buffer = buf; rainSrc.loop = true;
        rainLp.type = 'lowpass'; rainLp.frequency.value = 950;
        rainGain.gain.value = 0;
        rainSrc.connect(rainLp); rainLp.connect(rainGain); rainGain.connect(masterGain);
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
    if (ac && masterGain) masterGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.25);
  }

  /* ---------- Init ---------- */
  apply();
  autoDetectWeatherOnce();
  updateNavActive();
  renderHudForView('outside');
  rebuildHotspots();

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