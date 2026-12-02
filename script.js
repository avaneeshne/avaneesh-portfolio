/* Avaneesh's Cozy Corner: 2.5D Champion-Island Pixel Style, 3D Camera Pan/Zoom, Daily Routine & Photo Album */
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

  /* ---------- Views & 2.5D Camera State ---------- */
  // Views: 'outside' | 'living' | 'kitchen' | 'bedroom' | 'bookshelf' | 'desk'
  let currentView = 'outside';
  let hoveredObj = null;
  let doorOpenAmt = 0;
  let sessionPhotos = [...(C.photos || [])];

  // Smooth 3D-feel camera state (panX, panY, zoom, tilt perspective)
  let cam = { x: 0, y: 0, z: 1 };
  let targetCam = { x: 0, y: 0, z: 1 };

  const BOOK_COLORS = ['#c44d3d', '#3e78a3', '#4c9149', '#d19334', '#824fa1', '#3b8c84'];

  document.title = C.siteTitle || "Avaneesh's Cozy Corner";
  $('#name').textContent = C.name || 'Welcome';
  $('#greeting').textContent = C.greeting || '';
  $('#tagline').textContent = C.tagline || '';

  const extras = C.extraPages || [];
  const firstExtra = extras[0] || { title: 'Hobbies & Notes', text: ['ADD: your hobbies in content.js'] };

  /* ---------- Modals: About Me, Project Book Details, Photo Album ---------- */
  const modalOverlay = $('#modalOverlay');
  function openModal(title, html) {
    closeSettings();
    $('#modalTitle').textContent = title;
    $('#modalContent').innerHTML = html;
    modalOverlay.classList.add('on');
    modalOverlay.setAttribute('aria-hidden', 'false');
    runTypewriter($('#modalContent'));
  }
  function closeModal() {
    modalOverlay.classList.remove('on');
    modalOverlay.setAttribute('aria-hidden', 'true');
  }
  $('#closeModal').onclick = closeModal;
  modalOverlay.addEventListener('pointerdown', e => {
    if (e.target === modalOverlay) closeModal();
  });

  function showAboutModal() {
    openModal(`About · ${C.name || 'Avaneesh'}`, `
      ${(C.about || []).map(p => `<p data-type>${esc(p)}</p>`).join('')}
      <h3>Skills</h3>
      <div>${(C.skills || []).map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div>
      <h3>Education</h3>
      ${(C.education || []).map(e => `<div class="edu"><b>${esc(e.school)}</b><br>${esc(e.degree)} <span class="soft">${esc(e.years)}</span>${e.note ? `<br>${esc(e.note)}` : ''}</div>`).join('')}
      <div class="row" style="margin-top:10px">
        ${(C.links || []).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join(' &nbsp; ')}
      </div>
    `);
  }

  function showProjectBookModal(idx) {
    const projs = C.projects || [];
    const p = projs[idx];
    if (!p) return;
    openModal(`📖 ${p.title}`, `
      <p data-type>${esc(p.description)}</p>
      <div>${(p.tags || []).map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      ${p.link ? `<p style="margin-top:12px"><a class="btn" href="${esc(p.link)}" target="_blank" rel="noopener">Open Project →</a></p>` : ''}
    `);
  }

  function showPhotoAlbumModal() {
    const renderGallery = () => {
      const gridHtml = sessionPhotos.length
        ? `<div class="photo-grid">${sessionPhotos.map(ph => `
            <div class="photo-card">
              <img src="${esc(ph.src)}" alt="${esc(ph.caption || 'Photo')}">
              ${ph.caption ? `<p>${esc(ph.caption)}</p>` : ''}
            </div>
          `).join('')}</div>`
        : `<p class="soft">No photos added to <code>content.js</code> yet. Add images to a <code>photos/</code> folder in your repository, or preview one from your device below:</p>`;

      openModal('Wall Photo Album', `
        ${gridHtml}
        <div style="margin-top:14px;padding-top:10px;border-top:2px solid var(--trim)">
          <label class="mini-btn" style="display:inline-block;cursor:pointer">
            + Preview Photo from Device
            <input type="file" id="localPhotoInput" accept="image/*" hidden>
          </label>
        </div>
      `);

      const inp = $('#localPhotoInput');
      if (inp) {
        inp.onchange = e => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const url = URL.createObjectURL(file);
          sessionPhotos.push({ src: url, caption: file.name.replace(/\.[^.]+$/, '') });
          renderGallery();
        };
      }
    };
    renderGallery();
  }

  $('#aboutNav').onclick = e => {
    e.preventDefault();
    showAboutModal();
  };

  /* ---------- HUD & Wing Buttons (Zero Obstruction inside Rooms) ---------- */
  function updateHud(view) {
    const outCard = $('#view-outside');
    const zoomCard = $('#view-zoom');
    const wLeft = $('#wingLeft');
    const wRight = $('#wingRight');

    outCard.hidden = view !== 'outside';
    zoomCard.hidden = !(view === 'bookshelf' || view === 'desk');

    if (view === 'outside') {
      wLeft.hidden = true;
      wRight.hidden = true;
      runTypewriter(outCard);
      return;
    }

    // Side arrows for panning across Kitchen (left) <-> Common Room (center) <-> Bedroom (right)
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
      wLeft.hidden = true;
      wRight.hidden = true;
    }

    if (view === 'bookshelf') {
      $('#zoomTitle').textContent = 'Bookshelf · Projects';
      $('#zoomBody').innerHTML = `
        <p class="soft" style="margin:0">Click any book spine on the shelf to read about that project!</p>
      `;
    } else if (view === 'desk') {
      $('#zoomTitle').textContent = 'Messy Standing Desk';
      $('#zoomBody').innerHTML = `
        <div class="notepad-sheet">
          <h3>${esc(firstExtra.title)}</h3>
          ${(firstExtra.text || []).map(p => `<p data-type style="margin:6px 0">${esc(p)}</p>`).join('')}
        </div>
      `;
      runTypewriter($('#zoomBody'));
    }
  }

  /* ---------- Retro Pixel Typewriter ---------- */
  let typeTimers = [];
  function runTypewriter(root) {
    typeTimers.forEach(id => clearInterval(id));
    typeTimers = [];
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    [...root.querySelectorAll('[data-type]')].forEach(el => {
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
      }, 17);
      typeTimers.push(iv);
    });
  }

  /* ---------- 3D Camera Pan & Zoom Targets ---------- */
  function setCameraTargetFor(view) {
    if (view === 'outside' || view === 'living') {
      targetCam = { x: 0, y: 0, z: 1 };
    } else if (view === 'kitchen') {
      targetCam = { x: -270, y: 0, z: 1.06 };
    } else if (view === 'bedroom') {
      targetCam = { x: 270, y: 0, z: 1.06 };
    } else if (view === 'bookshelf') {
      // Smooth 3D zoom straight onto the 4-tier bookshelf
      targetCam = { x: -78, y: -12, z: 2.35 };
    } else if (view === 'desk') {
      // Smooth 3D zoom onto the standing desk, laptop, robot & messy hobby papers
      targetCam = { x: 108, y: 6, z: 2.25 };
    }
  }

  function switchView(nextView) {
    closeSettings();
    closeModal();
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
        updateHud(nextView);
        rebuildHotspots();
        setTimeout(() => fade.classList.remove('on'), 130);
      }, 330);
    } else {
      currentView = nextView;
      setCameraTargetFor(nextView);
      updateNavActive();
      updateHud(nextView);
      rebuildHotspots();
    }
  }

  function updateNavActive() {
    document.querySelectorAll('#links a[data-view]').forEach(a => {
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
  });

  $('#enterBtn').onclick = () => switchView('living');

  /* ---------- Settings Drawer ---------- */
  const drawer = $('#settingsDrawer');
  function openSettings() {
    closeModal();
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
        <p>Step inside a 2.5D pixel-art cabin that mirrors real weather, day-to-night light, and daily routines. Ready for a quick tour?</p>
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
        <p>Enter your city to sync local time and live outside weather, scrub the time slider to see daily & weekend routines, or toggle weather lo-fi music.</p>
        <div class="row">
          <button id="nx">Enter Common Room →</button>
          <button class="mini-btn" id="sk">Finish</button>
        </div>
      `;
    } else if (tourStep === 2) {
      closeSettings();
      gOverlay.classList.add('tour-dock');
      switchView('living');
      c.innerHTML = `
        <h2>2. 2.5D Cabin & Wings</h2>
        <p>Notice the foreground couch facing the wall TV, the fireplace, and the left window visible right toward the Kitchen! Use <b>← Kitchen</b> and <b>Bedroom →</b> to pan across rooms.</p>
        <div class="row">
          <button id="nx">Highlight Interactive Objects →</button>
          <button class="mini-btn" id="sk">Finish</button>
        </div>
      `;
    } else if (tourStep === 3) {
      gOverlay.classList.add('tour-dock');
      document.querySelectorAll('.hotspot').forEach(h => h.classList.add('highlight'));
      c.innerHTML = `
        <h2>3. Bookshelf, Desk & Photo Frame</h2>
        <p>Click the <b>Bookshelf</b> to zoom in and pick project books, click the <b>Photo Frame</b> for the photo album, or click the <b>Standing Desk</b> to inspect the robot & hobbies!</p>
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

  /* ---------- Time & Sky Palettes ---------- */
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
      const wd = get('weekday');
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
    [0,   '#0b102b', '#1a244d', '#244732'],
    [4.5, '#1d224a', '#523b6e', '#2c5439'],
    [6,   '#4d629c', '#f59b67', '#56944b'],
    [8,   '#72b8eb', '#fce4ad', '#6ec454'],
    [12,  '#52b2eb', '#ccf0ff', '#5ec24c'],
    [16.5,'#64a8e0', '#f7d694', '#69b34b'],
    [18.5,'#a34949', '#f78e54', '#49803c'],
    [20,  '#262654', '#5c3969', '#2b4d37'],
    [22,  '#0e1436', '#1e2854', '#23422f'],
    [24,  '#0b102b', '#1a244d', '#244732']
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

  /* ---------- Champion-Island Style 2.5D Pixel Art Canvas (400×225 base) ---------- */
  const cv = $('#scene');
  const g = cv.getContext('2d');
  let W = 400, H = 225, GY = 136; // GY = baseboard line where back wall meets 2.5D floor!

  function size() {
    const a = innerWidth / innerHeight;
    if (a >= 1) {
      H = 225;
      W = Math.max(280, Math.ceil(225 * a));
    } else {
      W = 225;
      H = Math.ceil(225 / a);
    }
    cv.width = W;
    cv.height = H;
    GY = Math.round(H * 0.60);
    rebuildHotspots();
  }
  addEventListener('resize', size);

  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // Champion-Island style outlined 3D box helper (top face, front face, dark pixel outline + floor drop shadow)
  const Box3D = (x, y, w, h, d, topCol, frontCol, outline = '#24140d', shadow = true) => {
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w), rh = Math.round(h), rd = Math.round(d);
    if (shadow) {
      g.fillStyle = 'rgba(18, 10, 6, 0.28)';
      g.fillRect(rx - 2, ry + rh - 1, rw + 4, 4);
    }
    R(rx - 1, ry - rd - 1, rw + 2, rh + rd + 2, outline);
    R(rx, ry - rd, rw, rd, topCol);
    R(rx, ry, rw, rh, frontCol);
    // Crisp highlight edge between top and front planes
    R(rx, ry, rw, 1, 'rgba(255, 245, 220, 0.35)');
  };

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
        { id: 'door_enter', label: 'Enter Cottage', action: () => switchView('living'), x: cx - 16, y: GY + 6, w: 26, h: 42 }
      ];
    }
    if (currentView === 'living') {
      return [
        { id: 'bookshelf', label: 'Bookshelf · Projects', action: () => switchView('bookshelf'), x: cx - 98, y: GY - 76, w: 40, h: 78 },
        { id: 'photo_frame', label: 'Photo Album', action: showPhotoAlbumModal, x: cx + 28, y: GY - 60, w: 20, h: 24 },
        { id: 'desk', label: 'Standing Desk · Hobbies', action: () => switchView('desk'), x: cx + 82, y: GY - 42, w: 54, h: 44 },
        { id: 'door_exit', label: 'Step Outside', action: () => switchView('outside'), x: cx - 144, y: GY - 66, w: 22, h: 66 }
      ];
    }
    if (currentView === 'bookshelf') {
      // Individual clickable project books when zoomed into the 4-tier shelf!
      const projs = C.projects || [];
      const items = [
        { id: 'step_back', label: '← Step Back', action: () => switchView('living'), x: cx - 35, y: 18, w: 70, h: 22 }
      ];
      projs.forEach((p, idx) => {
        const row = Math.floor(idx / 4);
        const col = idx % 4;
        if (row < 3) {
          items.push({
            id: `book_${idx}`,
            label: `📖 ${p.title}`,
            action: () => showProjectBookModal(idx),
            x: cx - 52 + col * 24,
            y: 52 + row * 48,
            w: 20,
            h: 40
          });
        }
      });
      return items;
    }
    if (currentView === 'desk') {
      return [
        { id: 'step_back', label: '← Step Back', action: () => switchView('living'), x: cx - 35, y: 18, w: 70, h: 22 }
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

  /* ---------- Daily Routine Engine (Only the Guy pets the Cat!) ---------- */
  function getRoutineState(h, isWeekend) {
    if (h >= 23.2 || h < 6.5) {
      const onCouch = Math.floor(h) % 2 === 0;
      return {
        guyLoc: onCouch ? 'couch_sleep' : 'bed_sleep',
        guyAct: 'sleep',
        catLoc: onCouch ? 'on_guy_couch' : 'on_guy_bed',
        catAct: 'sleep'
      };
    }
    if (!isWeekend && h >= 8.5 && h < 17.5) {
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
    if (h >= 18.5 && h < 20.0) {
      return { guyLoc: 'kitchen_cook', guyAct: 'cook', catLoc: 'kitchen_bowl', catAct: 'eat' };
    }
    if (h >= 20.0 && h < 21.3) {
      // Guy watches TV on couch & pets the cat sitting beside him!
      return { guyLoc: 'couch_chill', guyAct: 'tv_pet', catLoc: 'couch_beside', catAct: 'purr' };
    }
    if (h >= 21.3 && h < 22.5) {
      return { guyLoc: 'desk_work', guyAct: 'code', catLoc: 'hearth_nap', catAct: 'sleep' };
    }
    return { guyLoc: 'couch_chill', guyAct: 'phone', catLoc: 'hearth_nap', catAct: 'sleep' };
  }

  /* ---------- Champion-Island Style 2.5D Characters & Improved Cat ---------- */
  function drawGuy(x, y, t, act, dayIdx) {
    const dayShirts = ['#4d82a8', '#c2594a', '#4f8f4a', '#d49a35', '#7c5299', '#3b857e', '#b86442'];
    const shirtCol = dayShirts[dayIdx % dayShirts.length];
    const isCold = S.weather === 'rain' || S.weather === 'snow' || S.weather === 'fog';
    const skin = '#f5c79e';
    const hair = '#24140d';
    const pants = '#2c3647';

    // Contact shadow
    g.fillStyle = 'rgba(18, 10, 6, 0.3)';
    g.fillRect(Math.round(x - 6), Math.round(y - 1), 12, 3);

    if (act === 'sleep') {
      R(x - 13, y - 6, 24, 6, '#24140d');
      R(x - 12, y - 5, 22, 4, shirtCol);
      R(x - 17, y - 8, 7, 7, '#24140d');
      R(x - 16, y - 7, 5, 5, skin);
      R(x - 16, y - 8, 5, 3, hair);
      const zOff = (t / 600) % 10;
      g.globalAlpha = 1 - zOff / 10;
      R(x - 14, y - 13 - zOff, 2, 2, '#fbf1de');
      g.globalAlpha = 1;
      return;
    }

    if (act === 'phone' || act === 'tv_pet') {
      // Seated on couch facing TV (seen in 3/4 back-side perspective)
      R(x - 6, y - 15, 12, 10, '#24140d');
      R(x - 5, y - 14, 10, 8, shirtCol);
      R(x - 5, y - 21, 10, 7, '#24140d');
      R(x - 4, y - 20, 8, 5, hair); // back of head
      R(x - 4, y - 17, 2, 2, skin); // ear
      R(x + 2, y - 17, 2, 2, skin);
      if (act === 'phone') {
        g.globalAlpha = 0.32;
        disc(x, y - 14, 6, '#9ad8ff');
        g.globalAlpha = 1;
      } else {
        // Reaching out to gently pet the cat!
        const petWave = Math.sin(t / 170) * 1.5;
        R(x + 5, y - 10 + petWave, 6, 3, '#24140d');
        R(x + 6, y - 9 + petWave, 4, 2, skin);
      }
      return;
    }

    const bob = Math.round(Math.sin(t / 280));
    R(x - 4, y - 9, 8, 9, '#24140d');
    R(x - 3, y - 8, 6, 8, pants);
    R(x - 5, y - 18 + bob, 10, 10, '#24140d');
    R(x - 4, y - 17 + bob, 8, 8, shirtCol);
    R(x - 7, y - 16 + bob, 2, isCold ? 7 : 3, shirtCol);
    R(x + 5, y - 16 + bob, 2, isCold ? 7 : 3, shirtCol);
    R(x - 4, y - 25 + bob, 8, 7, '#24140d');
    R(x - 3, y - 24 + bob, 6, 5, skin);
    R(x - 3, y - 25 + bob, 6, 3, hair);
    if (act === 'cook') {
      R(x + 5, y - 14 + bob, 5, 2, skin);
    } else if (act === 'code') {
      const tap = Math.sin(t / 90) > 0 ? 1 : 0;
      R(x - 6, y - 12 + tap, 3, 2, skin);
    }
  }

  function drawCat(x, y, t, act, beingPetted) {
    // Improved Champion-Island style calico/tabby cat with pixel outline, paws, whiskers & expressive tail
    const bodyCol = '#f29f4b';
    const patchCol = '#a65319';
    const bellyCol = '#fff3de';
    const outline = '#24140d';

    g.fillStyle = 'rgba(18, 10, 6, 0.25)';
    g.fillRect(Math.round(x - 6), Math.round(y - 1), 12, 2);

    if (act === 'sleep' || act === 'purr') {
      const breath = Math.sin(t / 380) * 0.6;
      R(x - 6, y - 6 - breath * 0.4, 12, 6, outline);
      R(x - 5, y - 5 - breath * 0.4, 10, 4, bodyCol);
      R(x - 2, y - 5, 3, 2, patchCol);
      R(x + 2, y - 4, 2, 2, bellyCol);
      // Pointy ears & closed happy eyes
      R(x - 6, y - 8, 2, 2, outline);
      R(x - 2, y - 8, 2, 2, outline);
      R(x - 5, y - 7, 1, 1, bodyCol);
      R(x - 2, y - 7, 1, 1, bodyCol);
      // Curled swishing tail
      const wag = Math.round(Math.sin(t / 320));
      R(x + 6, y - 4 + wag, 4, 2, outline);
      R(x + 6, y - 3 + wag, 3, 1, bodyCol);
    } else {
      const walkX = act === 'walk' ? Math.sin(t / 950) * 20 : 0;
      const cx = Math.round(x + walkX);
      const dir = act === 'walk' ? (Math.cos(t / 950) >= 0 ? 1 : -1) : 1;
      const step = act === 'walk' ? Math.round(Math.sin(t / 130)) : 0;

      // Body + white paws
      R(cx - 6, y - 8, 12, 6, outline);
      R(cx - 5, y - 7, 10, 4, bodyCol);
      R(cx - 2, y - 7, 3, 2, patchCol);
      R(cx - 4, y - 2 + step, 2, 2, bellyCol);
      R(cx + 2, y - 2 - step, 2, 2, bellyCol);

      // Expressive head + ears
      const hx = dir > 0 ? cx + 3 : cx - 8;
      const hy = act === 'eat' ? y - 5 : y - 12;
      R(hx - 1, hy - 1, 7, 6, outline);
      R(hx, hy, 5, 4, bodyCol);
      R(hx, hy - 2, 2, 2, outline);
      R(hx + 3, hy - 2, 2, 2, outline);
      // Eyes
      R(hx + (dir > 0 ? 3 : 1), hy + 1, 1, 1, outline);
      // Upright curved tail
      const tx = dir > 0 ? cx - 8 : cx + 6;
      R(tx, y - 11 + Math.round(Math.sin(t / 240)), 2, 5, outline);
      R(tx, y - 10 + Math.round(Math.sin(t / 240)), 1, 4, bodyCol);
    }

    if (beingPetted) {
      // Little heart floats up when the guy pets the cat!
      const hy = y - 12 - ((t / 120) % 7);
      R(x - 1, hy, 3, 2, '#ff6b8b');
      R(x, hy + 2, 1, 1, '#ff6b8b');
    }
  }

  /* ---------- Potted Plant & Hanging Vine Helper ---------- */
  function drawPlant(x, y, t, seed, tall) {
    const sw = Math.round(Math.sin(t / 950 + seed));
    Box3D(x - 4, y - 5, 8, 5, 2, '#d48266', '#b5654a', '#24140d', true);
    const h = tall ? 13 : 7;
    R(x + sw, y - 7 - h, 2, h, '#245e2e');
    disc(x - 3 + sw, y - 7 - h + 3, 3, '#3b8c47');
    disc(x + 4 + sw, y - 7 - h + 2, 3, '#4fa34e');
    disc(x + sw, y - 8 - h, 3, '#6cc468');
  }

  /* ---------- Sky & Outdoor Backdrop ---------- */
  function drawSkyAndWeather(t, h, n, top, bot, grass, isWindowView) {
    const skyH = isWindowView ? H : GY + 34;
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
    const farBase = isWindowView ? H * 0.72 : GY + 24;
    hill(3, 8, farBase, rgb(mix(hexOf(grass), '#5d82ab', 0.42)));
    hill(9, 6, farBase + 5, rgb(mix(hexOf(grass), '#24422a', 0.25)));
  }

  /* ---------- Exterior Cottage Scene (Champion-Island 2.5D Style) ---------- */
  function drawExterior(t, dt, h, n, top, bot, grass) {
    drawSkyAndWeather(t, h, n, top, bot, grass, false);
    const cx = Math.round(W / 2);
    const snowCover = S.weather === 'snow';
    const groundY = GY + 34;

    R(0, groundY, W, H - groundY, snowCover ? rgb(mix(hexOf(grass), '#eef4fa', 0.78)) : rgb(grass));
    for (let i = 0; i < 65; i++) {
      const gx = rnd(i + 70) * W;
      const gy = groundY + 4 + rnd(i + 80) * (H - groundY - 6);
      R(gx, gy, 3, 1, rgb(mix(hexOf(grass), '#ffffff', 0.16)));
      if (i % 4 === 0 && !snowCover) R(gx + 1, gy - 1, 1, 1, i % 8 === 0 ? '#ffd93d' : '#ff8fb1');
    }

    const doorX = cx - 4;
    const porchY = groundY + 12;
    for (let y = porchY + 4; y < H; y += 5) {
      const spread = 14 + Math.floor((y - porchY) * 0.35);
      Box3D(doorX - spread / 2, y, spread, 3, 1, '#e6cca5', '#c4a478', '#3b2818', false);
    }

    [Math.max(24, cx - 114), Math.min(W - 24, cx + 116)].forEach((tx, i) => {
      const sw = Math.round(Math.sin(t / 1300 + i * 2));
      R(tx - 3, groundY - 19, 7, 23, '#24140d');
      R(tx - 2, groundY - 18, 5, 22, '#69442b');
      disc(tx + sw, groundY - 29, 16, '#24140d');
      disc(tx + sw, groundY - 29, 15, snowCover ? '#6b9478' : '#2d753b');
      disc(tx - 7 + sw, groundY - 23, 10, snowCover ? '#7fa88b' : '#3d8f49');
      disc(tx + 8 + sw, groundY - 24, 10, snowCover ? '#7fa88b' : '#3d8f49');
    });

    const houseW = 108, houseH = 50;
    const wallLeft = cx - houseW / 2, wallTop = porchY - houseH;

    Box3D(wallLeft - 2, porchY - 8, houseW + 4, 8, 2, '#8a8582', '#666260', '#24140d', true);
    R(wallLeft - 1, wallTop - 1, houseW + 2, houseH - 7, '#24140d');
    R(wallLeft, wallTop, houseW, houseH - 8, '#ebdac3');
    [wallLeft, wallLeft + 32, wallLeft + 72, wallLeft + houseW - 4].forEach(bx => R(bx, wallTop, 4, houseH - 8, '#4a2e1d'));
    R(wallLeft, wallTop + 18, houseW, 3, '#4a2e1d');

    const chimX = cx + 28, roofPeak = wallTop - 32;
    Box3D(chimX, roofPeak + 4, 12, 26, 2, '#948e8a', '#736d6a', '#24140d', false);
    for (let j = 0; j < 6; j++) {
      const k = (t / 65 + j * 9) % 46;
      g.globalAlpha = Math.max(0, 1 - k / 46) * 0.65;
      disc(chimX + 6 + Math.sin(t / 550 + j) * 3.5, roofPeak - k, 2 + Math.floor(k / 11), '#e4e7ed');
    }
    g.globalAlpha = 1;

    for (let i = 0; i < 32; i++) {
      const halfW = Math.round(i * 1.9) + 4;
      R(cx - halfW, roofPeak + i, halfW * 2, 1, i % 4 === 3 ? '#6b2926' : '#963d35');
      if (snowCover && i < 28) {
        R(cx - halfW, roofPeak + i, 5, 1, '#eef5fc');
        R(cx + halfW - 5, roofPeak + i, 5, 1, '#eef5fc');
      }
      R(cx - halfW - 2, roofPeak + i, 3, 1, '#24140d');
      R(cx + halfW - 1, roofPeak + i, 3, 1, '#24140d');
    }

    Box3D(doorX - 16, wallTop + 14, 24, 3, 2, '#5c3824', '#3b2214', '#24140d', false);
    R(doorX - 14, wallTop + 17, 2, 23, '#4a2e1d');
    R(doorX + 4, wallTop + 17, 2, 23, '#4a2e1d');
    Box3D(doorX - 15, porchY, 22, 3, 2, '#966544', '#7a5035', '#24140d', true);

    const dX = doorX - 11, dY = porchY - 26, dW = 14, dH = 26;
    if (hoveredObj === 'door_enter') {
      g.globalAlpha = 0.5 + 0.2 * Math.sin(t / 180);
      R(dX - 3, dY - 3, dW + 6, dH + 4, '#ffd166');
      g.globalAlpha = 1;
    }
    R(dX - 1, dY - 1, dW + 2, dH + 1, '#24140d');
    R(dX, dY, dW, dH, '#ffd166');
    const slabW = Math.max(2, Math.round(dW * (1 - doorOpenAmt * 0.85)));
    R(dX, dY, slabW, dH, '#7d492d');
    if (slabW > 5) R(dX + slabW - 3, dY + 13, 2, 2, '#ffd93d');

    [wallLeft + 8, wallLeft + 78].forEach(wx => {
      const wy = wallTop + 21;
      const lit = mix('#9ad0f0', '#ffd27a', n);
      R(wx - 2, wy - 2, 22, 20, '#24140d');
      R(wx, wy, 18, 16, rgb(lit));
      R(wx + 8, wy, 2, 16, '#24140d');
      R(wx, wy + 7, 18, 2, '#24140d');
      R(wx - 5, wy - 1, 3, 18, '#4a6b4e');
      R(wx + 20, wy - 1, 3, 18, '#4a6b4e');
      Box3D(wx - 2, wy + 18, 22, 3, 1, '#966544', '#7a4f32', '#24140d', false);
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
          const fy = groundY - 8 + Math.cos(t / 900 + i * 1.7) * 10;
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

  /* ---------- Connected 2.5D 3-Wing Cabin Interior (Matches All 5 Sketches!) ---------- */
  function drawCabinInterior(t, dt, h, n, top, bot, grass, dayIdx, isWeekend) {
    // Live weather backdrop behind windows
    drawSkyAndWeather(t, h, n, top, bot, grass, true);
    drawWeatherParticles(t, dt);
    g.fillStyle = `rgba(8, 11, 38, ${n * 0.36})`;
    g.fillRect(0, 0, W, H);

    const cx = Math.round(W / 2);
    const routine = getRoutineState(h, isWeekend);

    // Contrasting 2.5D Palette: Cream Upper Wall + Sage Wainscoting + Warm Honey-Oak Floor
    const upperWall = '#dfd1bc';
    const lowerWainscot = '#4d634e';
    const trimWood = '#24140d';
    const floorWood = '#9c633b';
    const floorHi = '#b37649';

    // Window Cutouts matching Sketch 3:
    // 1. Left window placed to the left of the bookshelf (visible as you enter Kitchen too!)
    // 2. Right window above the standing desk
    const winLeft = { x: cx - 154, y: GY - 76, w: 32, h: 36 };
    const winRight = { x: cx + 88, y: GY - 80, w: 36, h: 34 };

    const spanL = cx - 440, spanR = cx + 440, spanW = spanR - spanL;

    // Carve upper wall around both windows
    const drawUpperWallWithWindows = (wins) => {
      const wallBot = GY - 30;
      R(spanL, 0, spanW, wallBot, upperWall);
      // Redraw window holes with live outdoor sky
      wins.forEach(w => {
        g.save();
        g.beginPath();
        g.rect(w.x, w.y, w.w, w.h);
        g.clip();
        drawSkyAndWeather(t, h, n, top, bot, grass, true);
        drawWeatherParticles(t, dt);
        g.fillStyle = `rgba(8, 11, 38, ${n * 0.36})`;
        g.fillRect(w.x, w.y, w.w, w.h);
        g.restore();

        // 3D Window Frame, Mullions & Potted Plant on Sill
        R(w.x - 3, w.y - 3, w.w + 6, 3, trimWood);
        R(w.x - 3, w.y, 3, w.h, trimWood);
        R(w.x + w.w, w.y, 3, w.h, trimWood);
        Box3D(w.x - 4, w.y + w.h, w.w + 8, 3, 2, '#8a5836', '#5e3820', trimWood, false);
        R(w.x + Math.floor(w.w / 2), w.y, 2, w.h, trimWood);
        R(w.x, w.y + Math.floor(w.h / 2), w.w, 2, trimWood);
        drawPlant(w.x + 8, w.y + w.h, t, w.x, false);
      });
    };
    drawUpperWallWithWindows([winLeft, winRight]);

    // Contrasting Sage Wainscoting & Chair Rail
    R(spanL, GY - 30, spanW, 30, lowerWainscot);
    R(spanL, GY - 32, spanW, 2, trimWood);
    for (let px = spanL; px < spanR; px += 18) R(px, GY - 29, 1, 29, '#3a4a3b');

    // Ceiling Timber Beams & 2.5D Perspective Plank Floor
    R(spanL, 0, spanW, 10, trimWood);
    R(spanL, GY, spanW, H - GY, floorWood);
    for (let fy = GY; fy < H; fy += 9) {
      R(spanL, fy, spanW, 1, '#6b3e1e');
      R(spanL, fy + 1, spanW, 1, floorHi);
    }

    // Room Divider Beams & Pillars matching Sketch 3
    [cx - 112, cx + 68].forEach(ax => {
      R(ax - 3, 10, 6, GY - 10, trimWood);
      Box3D(ax - 10, 10, 20, 6, 2, '#5e3820', '#3d2314', trimWood, false);
    });

    // Potted Floor Plants flanking the pillars (matching Sketch 3)
    drawPlant(cx - 166, GY + 3, t, 1, false);
    drawPlant(cx - 104, GY + 3, t, 2, false);
    drawPlant(cx + 60, GY + 3, t, 3, false);
    drawPlant(cx + 144, GY + 3, t, 4, false);

    // ================= 1. COMMON ROOM (CENTER — Matches Sketch 3 & 4!) =================
    // Patterned Perspective Carpet in the center of the floor
    const rugX = cx - 48, rugY = GY + 12, rugW = 96, rugH = 38;
    R(rugX - 1, rugY - 1, rugW + 2, rugH + 2, trimWood);
    R(rugX, rugY, rugW, rugH, '#9c3d34');
    R(rugX + 4, rugY + 4, rugW - 8, rugH - 8, '#e3b26b');
    // Geometric carpet designs
    for (let dx = rugX + 10; dx < rugX + rugW - 12; dx += 14) {
      R(dx, rugY + 9, 6, 6, '#3e6e58');
      R(dx + 2, rugY + 11, 2, 2, '#fbf1de');
      R(dx, rugY + 21, 6, 6, '#9c3d34');
    }

    // Brick Fireplace (Center back wall) + 2 flanking potted plants
    const fpX = cx - 18, fpY = GY - 34;
    Box3D(fpX, fpY, 36, 34, 4, '#8a5836', '#7d392d', trimWood, true);
    Box3D(fpX - 3, fpY - 3, 42, 4, 4, '#9e6742', '#5e3820', trimWood, false);
    R(fpX + 10, GY - 18, 16, 18, '#1a100c');
    const flicker = Math.sin(t / 110) * 1.4;
    disc(cx, GY - 6, 6 + flicker * 0.4, '#ff7b29');
    disc(cx, GY - 4, 3, '#ffd452');
    drawPlant(fpX - 8, GY + 2, t, 5, false);
    drawPlant(fpX + 44, GY + 2, t, 6, false);

    // Large Wall-Mounted TV directly above the Fireplace (Matches Sketch 3!)
    const tvX = cx - 28, tvY = GY - 74, tvW = 56, tvH = 30;
    Box3D(tvX, tvY, tvW, tvH, 3, '#3b3942', '#222026', trimWood, false);
    const tvOn = routine.guyLoc === 'couch_chill' || routine.guyLoc === 'couch_sleep';
    R(tvX + 3, tvY + 3, tvW - 6, tvH - 7, tvOn ? '#5ca8db' : '#181b22');
    if (tvOn) {
      // Cozy animated scene + screen reflection lines
      R(tvX + 10 + Math.round(Math.sin(t / 400) * 4), tvY + 10, 10, 8, '#ffd166');
      R(tvX + 8, tvY + 6, 2, 12, 'rgba(255,255,255,0.35)');
      R(tvX + 42, tvY + 8, 2, 10, 'rgba(255,255,255,0.35)');
      g.globalAlpha = 0.16;
      disc(cx, tvY + 15, 28, '#8ad0ff');
      g.globalAlpha = 1;
    }

    // Spotlighted Photo Frame on the wall to the right of the TV (Matches Sketch 3!)
    const pfX = cx + 38, pfY = GY - 54, pfW = 14, pfH = 18;
    // Tiny ceiling/wall gallery light above photo frame
    R(pfX + 4, pfY - 12, 6, 3, '#d4a348');
    g.globalAlpha = hoveredObj === 'photo_frame' ? 0.42 : 0.18;
    disc(pfX + 7, pfY + 4, 14, '#ffd166');
    g.globalAlpha = 1;
    Box3D(pfX, pfY, pfW, pfH, 2, '#9e6742', '#5e3820', trimWood, false);
    R(pfX + 2, pfY + 2, pfW - 4, pfH - 4, '#87bce0');
    R(pfX + 5, pfY + 7, 4, 6, '#24140d'); // mini portrait silhouette

    // 4-Tier Messy Bookshelf on the Left (Matches Sketch 3 & Sketch 4!)
    const bsX = cx - 98, bsY = GY - 76, bsW = 38, bsH = 76;
    const bsHover = hoveredObj === 'bookshelf' || currentView === 'bookshelf';
    if (bsHover) {
      g.globalAlpha = 0.35;
      R(bsX - 3, bsY - 3, bsW + 6, bsH + 6, '#ffd166');
      g.globalAlpha = 1;
    }
    Box3D(bsX, bsY, bsW, bsH, 4, '#6e4226', '#4a2b18', trimWood, true);
    R(bsX + 2, bsY + 2, bsW - 4, bsH - 3, '#26150c');
    // 3 shelves of upright + tilted project books, 4th bottom shelf with 2 plants & trinkets!
    for (let row = 0; row < 4; row++) {
      const sy = bsY + 19 + row * 18;
      R(bsX + 2, sy, bsW - 4, 2, '#6e4226');
      if (row < 3) {
        for (let bi = 0; bi < 6; bi++) {
          const bx = bsX + 4 + bi * 5;
          const bh = 11 + ((bi + row) % 3);
          const col = BOOK_COLORS[(row * 2 + bi) % BOOK_COLORS.length];
          if ((row === 0 && bi === 4) || (row === 1 && bi === 1)) {
            // Leaning book just like Sketch 4!
            R(bx, sy - bh + 2, 4, bh - 2, col);
            R(bx + 1, sy - bh, 4, 3, col);
          } else {
            R(bx, sy - bh, 4, bh, col);
            R(bx + 1, sy - bh + 2, 2, 1, '#fbf1de'); // spine title mark
          }
        }
      } else {
        // Bottom shelf: 2 potted plants + little trophy/cube trinket
        R(bsX + 6, sy - 4, 4, 4, '#b5654a');
        disc(bsX + 8, sy - 6, 2, '#4fa34e');
        R(bsX + 17, sy - 4, 4, 4, '#ffd166');
        R(bsX + 27, sy - 4, 4, 4, '#b5654a');
        disc(bsX + 29, sy - 6, 2, '#4fa34e');
      }
    }

    // Messy Standing Desk + To-Scale Coding Laptop + Breadboard Electronics + Robot + 3D Gaming Chair (Matches Sketch 5!)
    const dkX = cx + 82, dkY = GY - 34, dkW = 54, dkH = 34;
    const dkHover = hoveredObj === 'desk' || currentView === 'desk';
    if (dkHover) {
      g.globalAlpha = 0.35;
      R(dkX - 3, dkY - 12, dkW + 6, dkH + 14, '#ffd166');
      g.globalAlpha = 1;
    }
    // Standing desk legs & under-desk height controller box
    R(dkX + 3, dkY, 3, dkH, trimWood);
    R(dkX + dkW - 6, dkY, 3, dkH, trimWood);
    R(dkX + dkW - 18, dkY + 2, 9, 4, '#2b2b30'); // standing desk control pad
    // 3D Desk Tabletop
    Box3D(dkX, dkY - 2, dkW, 4, 10, '#9e6742', '#6e4226', trimWood, false);
    // Table lamp on far left
    R(dkX + 4, dkY - 16, 2, 8, '#3b3b42');
    R(dkX + 4, dkY - 17, 6, 2, '#3b3b42');
    R(dkX + 8, dkY - 15, 4, 2, '#ffd166');
    // Messy papers with hobby notes on left side of desk
    R(dkX + 5, dkY - 8, 8, 5, '#fbf1de');
    R(dkX + 8, dkY - 6, 8, 5, '#ede0c8');
    // To-scale Open Laptop in center of desk showing glowing code
    Box3D(dkX + 20, dkY - 6, 12, 2, 3, '#b8c2cc', '#6d7782', trimWood, false); // keyboard base
    R(dkX + 20, dkY - 15, 12, 9, trimWood);
    R(dkX + 21, dkY - 14, 10, 7, '#1d2b3a');
    R(dkX + 22, dkY - 12, 6, 1, '#6bcb77'); // green code line
    R(dkX + 22, dkY - 10, 8, 1, '#ffd166'); // yellow code line
    // Messy breadboard electronics & jumper wires
    R(dkX + 34, dkY - 7, 6, 4, '#e8e4d8');
    R(dkX + 32, dkY - 6, 3, 1, '#c2594a');
    R(dkX + 39, dkY - 6, 3, 1, '#4d82a8');
    // Desk Robot on right
    Box3D(dkX + 43, dkY - 10, 7, 6, 2, '#9cb0c4', '#75889c', trimWood, false);
    Box3D(dkX + 44, dkY - 15, 5, 4, 2, '#b8cce0', '#8fa3b8', trimWood, false);
    R(dkX + 46, dkY - 18, 1, 3, '#ffd166');
    const eyeCol = Math.sin(t / 280) > 0 ? '#6bcb77' : '#ffd166';
    R(dkX + 45, dkY - 14, 1, 1, eyeCol);
    R(dkX + 47, dkY - 14, 1, 1, eyeCol);

    // 3D Gaming Chair tucked in front of the desk (Matches Sketch 5!)
    const chX = dkX + 20, chY = GY + 4;
    R(chX + 5, chY + 2, 2, 5, '#2b2b30'); // caster stem
    R(chX + 2, chY + 6, 8, 2, '#2b2b30'); // wheel base
    Box3D(chX, chY - 12, 12, 13, 3, '#c24a3e', '#8f3329', trimWood, true); // gaming backrest
    R(chX - 2, chY - 6, 2, 6, '#2b2b30'); // armrest L
    R(chX + 12, chY - 6, 2, 6, '#2b2b30'); // armrest R

    // Foreground 2.5D Couch facing the TV (Matches Sketch 3!)
    const couchX = cx - 22, couchY = GY + 24;
    // Draw guy & cat on/beside couch BEFORE couch backrest so they sit naturally inside it!
    if (routine.guyLoc === 'couch_chill') {
      drawGuy(couchX + 16, couchY + 4, t, routine.guyAct, dayIdx);
    } else if (routine.guyLoc === 'couch_sleep') {
      drawGuy(couchX + 22, couchY + 4, t, 'sleep', dayIdx);
    }
    if (routine.catLoc === 'couch_beside') {
      drawCat(couchX + 31, couchY + 3, t, 'purr', routine.guyAct === 'tv_pet');
    }

    // 3D Couch Backrest & Armrests (seen from behind facing the TV!)
    Box3D(couchX - 4, couchY - 4, 6, 12, 4, '#9c4338', '#783027', trimWood, true);
    Box3D(couchX + 42, couchY - 4, 6, 12, 4, '#9c4338', '#783027', trimWood, true);
    Box3D(couchX + 2, couchY - 2, 40, 10, 4, '#b85346', '#8f3b30', trimWood, true);

    if (routine.catLoc === 'on_guy_couch') {
      drawCat(couchX + 20, couchY - 3, t, 'sleep', false);
    }

    // ================= 2. ATTACHED KITCHEN WING (LEFT, cx - 270 — Matches Sketch 2!) =================
    const kx = cx - 270;
    // Tall Double-Door Fridge on the Right of the Kitchen
    Box3D(kx + 36, GY - 58, 30, 58, 5, '#edf2f7', '#cfd8e3', trimWood, true);
    R(kx + 50, GY - 58, 2, 58, trimWood); // vertical split
    R(kx + 36, GY - 38, 30, 2, trimWood); // freezer split
    R(kx + 47, GY - 32, 2, 10, '#6c7a89'); // handle L
    R(kx + 53, GY - 32, 2, 10, '#6c7a89'); // handle R
    R(kx + 40, GY - 32, 5, 7, '#34495e');  // water/ice dispenser

    // Upper Storage Cabinets on the Left
    Box3D(kx - 76, GY - 76, 46, 22, 4, '#8a5836', '#663e24', trimWood, false);
    R(kx - 61, GY - 76, 1, 22, trimWood);
    R(kx - 46, GY - 76, 1, 22, trimWood);

    // Hanging Rack of Pans & Utensils in the middle
    R(kx - 22, GY - 64, 52, 2, trimWood);
    [kx - 16, kx - 4, kx + 8].forEach((px, idx) => {
      R(px, GY - 62, 1, 6, '#555');
      disc(px, GY - 52, 5 - (idx % 2), '#24140d');
      disc(px, GY - 52, 4 - (idx % 2), '#484d59');
    });
    // Utensils (ladle, spatula)
    [kx + 18, kx + 23, kx + 28].forEach(ux => {
      R(ux, GY - 62, 1, 8, '#8c96a6');
      R(ux - 1, GY - 54, 3, 2, '#646d7a');
    });

    // 3D L-Shaped Peninsula Counter with Stovetop, Juicer & Potted Plants
    // Back leg with built-in stovetop
    Box3D(kx - 74, GY - 26, 44, 26, 10, '#ede4d5', '#5e3820', trimWood, true);
    R(kx - 52, GY - 33, 18, 6, '#2b2d36'); // stovetop burners
    R(kx - 49, GY - 35, 11, 3, '#484d59'); // frying pan
    if (routine.guyLoc === 'kitchen_cook') {
      for (let s = 0; s < 3; s++) {
        const sy = (t / 70 + s * 6) % 16;
        g.globalAlpha = 1 - sy / 16;
        R(kx - 46 + s * 3, GY - 38 - sy, 2, 2, '#ffffff');
      }
      g.globalAlpha = 1;
    }
    // Front peninsula counter + Juicer + Plant + 2 Bar Stools!
    Box3D(kx - 74, GY - 10, 92, 24, 10, '#f5ede0', '#6e4226', trimWood, true);
    // Juicer on left of counter
    Box3D(kx - 68, GY - 16, 7, 6, 2, '#ff9f43', '#e67e22', trimWood, false);
    R(kx - 66, GY - 19, 3, 3, '#dff9fb');
    // Potted plant on right end of counter
    drawPlant(kx + 8, GY - 12, t, 8, false);
    // Two 3D Bar Stools in front of peninsula counter
    [kx - 52, kx - 16].forEach(sx => {
      R(sx - 1, GY + 8, 3, 12, '#24140d');
      R(sx - 5, GY + 18, 11, 2, '#24140d');
      Box3D(sx - 6, GY + 5, 13, 3, 3, '#c48f65', '#966544', trimWood, false);
    });

    // Cat bowls in kitchen
    R(kx + 24, GY + 4, 7, 3, '#c2594a');
    R(kx + 33, GY + 4, 7, 3, '#4d82a8');

    // ================= 3. ATTACHED BEDROOM WING (RIGHT, cx + 270 — Matches Sketch 1!) =================
    const bx = cx + 270;
    // Large Patterned Bedroom Carpet under the Bed
    const bRugX = bx - 54, bRugY = GY + 4, bRugW = 108, bRugH = 44;
    R(bRugX - 1, bRugY - 1, bRugW + 2, bRugH + 2, trimWood);
    R(bRugX, bRugY, bRugW, bRugH, '#486b56');
    R(bRugX + 4, bRugY + 4, bRugW - 8, bRugH - 8, '#d9a45b');

    // Floating Wall-Mounted Side Tables with Bedside Lamps & Potted Plants on BOTH sides!
    [bx - 56, bx + 34].forEach((tx, idx) => {
      Box3D(tx, GY - 18, 22, 4, 6, '#966544', '#663e24', trimWood, false);
      const lampX = idx === 0 ? tx + 13 : tx + 4;
      const plantX = idx === 0 ? tx + 5 : tx + 16;
      // Glowing Bedside Lamp
      R(lampX + 1, GY - 27, 2, 4, '#d4a348');
      Box3D(lampX - 1, GY - 32, 6, 5, 2, '#ffe082', '#ffd166', trimWood, false);
      g.globalAlpha = 0.22;
      disc(lampX + 2, GY - 29, 18, '#ffd166');
      g.globalAlpha = 1;
      // Small Potted Plant on floating table
      drawPlant(plantX, GY - 20, t, 20 + idx, false);
    });

    // Centered 2.5D Bed with Headboard, Fluffy Pillows & Folded Blanket (Matches Sketch 1!)
    Box3D(bx - 30, GY - 34, 60, 22, 3, '#7a4b2e', '#54321d', trimWood, false); // headboard
    Box3D(bx - 30, GY - 12, 60, 34, 10, '#f2e8d5', '#7a4b2e', trimWood, true); // mattress & frame
    // Two fluffy pillows
    Box3D(bx - 24, GY - 16, 18, 6, 3, '#ffffff', '#e6dcc8', trimWood, false);
    Box3D(bx + 6, GY - 16, 18, 6, 3, '#ffffff', '#e6dcc8', trimWood, false);
    // Fluffy folded blanket across lower half of bed
    Box3D(bx - 30, GY - 2, 60, 20, 4, '#5a8268', '#41634d', trimWood, false);

    // ================= 4. RENDER GUY & CAT IN THEIR ROUTINE SPOTS =================
    if (routine.guyLoc === 'kitchen_cook') {
      drawGuy(kx - 44, GY - 10, t, 'cook', dayIdx);
    } else if (routine.guyLoc === 'desk_work') {
      drawGuy(dkX + 26, GY + 8, t, 'code', dayIdx);
    } else if (routine.guyLoc === 'bed_sleep') {
      drawGuy(bx - 4, GY - 2, t, 'sleep', dayIdx);
    }

    if (routine.catLoc === 'on_guy_bed') {
      drawCat(bx - 2, GY - 8, t, 'sleep', false);
    } else if (routine.catLoc === 'kitchen_bowl') {
      drawCat(kx + 20, GY + 6, t, 'eat', false);
    } else if (routine.catLoc === 'hearth_nap') {
      drawCat(fpX + 18, GY + 8, t, 'sleep', false);
    } else if (routine.catLoc === 'living_roam') {
      drawCat(cx - 24, GY + 10, t, 'walk', false);
    }

    // Warm indoor ambient glow
    g.fillStyle = `rgba(255, 195, 110, ${0.04 + n * 0.09})`;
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
        g.fillRect(((t / 75 + i * 65) % (W + 100)) - 50, GY - 10 + i * 8, 70, 5);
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

    // Smooth 3D-feel camera panning & zoom interpolation
    cam.x += (targetCam.x - cam.x) * 0.095;
    cam.y += (targetCam.y - cam.y) * 0.095;
    cam.z += (targetCam.z - cam.z) * 0.095;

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
  updateHud('outside');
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