/* Avaneesh's Cozy Corner: Distinct Rooms, Clean Labels & Deeper 2.5D/3D Room Depth */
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

  /* ---------- Views & Room Pan/Zoom State ---------- */
  // Views: 'outside' | 'living' | 'kitchen' | 'bedroom' | 'bookshelf' | 'desk'
  let currentView = 'outside';
  let hoveredObj = null;
  let doorOpenAmt = 0;
  let sessionPhotos = [...(C.photos || [])];

  // Room world centers spaced far enough apart so each room feels like its own space
  const ROOM_X = { living: 0, kitchen: -460, bedroom: 460 };
  let cam = { x: 0, y: 0, z: 1, tilt: 0 };
  let targetCam = { x: 0, y: 0, z: 1, tilt: 0 };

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

  /* ---------- HUD & Room Wing Buttons (Clean Labels, No Obstruction) ---------- */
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
        <p class="soft" style="margin:0">Hover and click directly on a project book spine on the shelf to view details.</p>
      `;
    } else if (view === 'desk') {
      $('#zoomTitle').textContent = 'Standing Desk';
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

  /* ---------- Camera Targets for Each Room & Zoom ---------- */
  function setCameraTargetFor(view) {
    const cx = Math.round(W / 2);
    if (view === 'outside' || view === 'living') {
      targetCam = { x: 0, y: 0, z: 1, tilt: 0 };
    } else if (view === 'kitchen') {
      targetCam = { x: ROOM_X.kitchen, y: 0, z: 1.04, tilt: -1 };
    } else if (view === 'bedroom') {
      targetCam = { x: ROOM_X.bedroom, y: 0, z: 1.04, tilt: 1 };
    } else if (view === 'bookshelf') {
      targetCam = { x: -84, y: -12, z: 1.75, tilt: 0 };
    } else if (view === 'desk') {
      targetCam = { x: 102, y: -6, z: 1.75, tilt: 0 };
    }
    void cx;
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
        <p>Step inside a 3D-shaded pixel-art cottage with separate Kitchen, Common Room, and Bedroom wings, live weather, and daily routines. Ready for a quick tour?</p>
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
        <p>Search your city to sync local time and live weather, scrub the time slider, or toggle weather lo-fi audio.</p>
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
        <h2>2. Kitchen & Bedroom</h2>
        <p>Use <b>← Kitchen</b> and <b>Bedroom →</b> to pan across each room, with the left window visible right beside the bookshelf.</p>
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
        <p>Zoom into the <b>Bookshelf</b> to pick spaced project books, click the <b>Photo Frame</b> for your photo album, or zoom into the <b>Standing Desk</b>.</p>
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

  /* ---------- 2.5D / 3D Shaded Pixel Canvas ---------- */
  const cv = $('#scene');
  const g = cv.getContext('2d');
  let W = 400, H = 225, GY = 136;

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

  // True 3D-extruded block with top plane, front plane, right/left depth side plane, outline & contact shadow
  const Block3D = (x, y, w, h, d, sideW, topCol, frontCol, sideCol, outline = '#1e100a', shadow = true) => {
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w), rh = Math.round(h), rd = Math.round(d), sd = Math.round(sideW);
    if (shadow) {
      g.fillStyle = 'rgba(14, 8, 5, 0.34)';
      g.fillRect(rx - 2, ry + rh, rw + sd + 4, 5);
    }
    // Outer silhouette outline
    R(rx - 1, ry - rd - 1, rw + sd + 2, rh + rd + 2, outline);
    // Top face
    R(rx, ry - rd, rw + sd, rd, topCol);
    // Front face
    R(rx, ry, rw, rh, frontCol);
    // Extruded 3D side face
    if (sd > 0) {
      R(rx + rw, ry, sd, rh, sideCol);
    }
    // Bevel rim highlight
    R(rx, ry, rw + sd, 1, 'rgba(255, 246, 224, 0.38)');
  };

  const disc = (cx, cy, r, c) => {
    for (let y = -r; y <= r; y++) {
      const w = Math.floor(Math.sqrt(r * r - y * y));
      R(cx - w, cy + y, 2 * w + 1, 1, c);
    }
  };
  const rnd = i => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
  const parts = [...Array(120)].map((_, i) => ({ x: rnd(i) * 500, y: rnd(i + 9) * 240, s: 0.6 + rnd(i + 3) }));

  /* ---------- Exact World-to-Screen Projection for Hotspots ---------- */
  function worldRectToScreenPct(wx, wy, ww, wh) {
    const sx1 = W / 2 + (wx - W / 2 - cam.x) * cam.z;
    const sy1 = H / 2 + (wy - H / 2 - cam.y) * cam.z;
    const sw = ww * cam.z;
    const sh = wh * cam.z;
    return {
      left: (sx1 / W * 100) + '%',
      top: (sy1 / H * 100) + '%',
      width: (sw / W * 100) + '%',
      height: (sh / H * 100) + '%'
    };
  }

  function getSpacedBookLayout(cx) {
    const shelfYs = [GY - 58, GY - 39, GY - 20];
    const slots = [];
    shelfYs.forEach((sy, row) => {
      for (let col = 0; col < 3; col++) {
        slots.push({
          x: cx - 94 + col * 12,
          y: sy - 13,
          w: 8,
          h: 13,
          row,
          col
        });
      }
    });
    return slots;
  }

  function getSceneObjects() {
    const cx = Math.round(W / 2);
    if (currentView === 'outside') {
      return [
        { id: 'door_enter', label: 'Enter Cottage', action: () => switchView('living'), x: cx - 16, y: GY + 40, w: 26, h: 42 }
      ];
    }
    if (currentView === 'living') {
      return [
        { id: 'bookshelf', label: 'Bookshelf · Projects', action: () => switchView('bookshelf'), x: cx - 98, y: GY - 76, w: 38, h: 76 },
        { id: 'photo_frame', label: 'Photo Album', action: showPhotoAlbumModal, x: cx + 36, y: GY - 54, w: 14, h: 18 },
        { id: 'desk', label: 'Standing Desk · Hobbies', action: () => switchView('desk'), x: cx + 82, y: GY - 48, w: 54, h: 52 }
      ];
    }
    if (currentView === 'bookshelf') {
      const projs = C.projects || [];
      const slots = getSpacedBookLayout(cx);
      const items = [
        { id: 'step_back', label: '← Step Back', action: () => switchView('living'), x: cx - 32, y: 14, w: 64, h: 18 }
      ];
      projs.forEach((p, idx) => {
        const sl = slots[idx];
        if (sl) {
          items.push({
            id: `book_${idx}`,
            label: `📖 ${p.title}`,
            action: () => showProjectBookModal(idx),
            x: sl.x,
            y: sl.y,
            w: sl.w,
            h: sl.h
          });
        }
      });
      return items;
    }
    if (currentView === 'desk') {
      return [
        { id: 'step_back', label: '← Step Back', action: () => switchView('living'), x: cx - 32, y: 14, w: 64, h: 18 }
      ];
    }
    return [];
  }

  let hotspotDefs = [];
  function rebuildHotspots() {
    const box = $('#hotspots');
    if (!box) return;
    hotspotDefs = getSceneObjects();
    box.innerHTML = '';
    hotspotDefs.forEach(o => {
      const btn = document.createElement('button');
      btn.className = 'hotspot';
      btn.dataset.obj = o.id;
      btn.setAttribute('aria-label', o.label);
      btn.innerHTML = `<span class="hotspot-label">${esc(o.label)}</span>`;
      btn.onmouseenter = () => { hoveredObj = o.id; };
      btn.onmouseleave = () => { if (hoveredObj === o.id) hoveredObj = null; };
      btn.onclick = o.action;
      box.appendChild(btn);
    });
    syncHotspotPositions();
  }

  function syncHotspotPositions() {
    const box = $('#hotspots');
    if (!box || !hotspotDefs.length) return;
    const btns = box.children;
    for (let i = 0; i < hotspotDefs.length; i++) {
      const o = hotspotDefs[i];
      const btn = btns[i];
      if (!btn) continue;
      const rect = worldRectToScreenPct(o.x, o.y, o.w, o.h);
      btn.style.left = rect.left;
      btn.style.top = rect.top;
      btn.style.width = rect.width;
      btn.style.height = rect.height;
    }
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
      return { guyLoc: 'couch_chill', guyAct: 'tv_pet', catLoc: 'couch_beside', catAct: 'purr' };
    }
    if (h >= 21.3 && h < 22.5) {
      return { guyLoc: 'desk_work', guyAct: 'code', catLoc: 'hearth_nap', catAct: 'sleep' };
    }
    return { guyLoc: 'couch_chill', guyAct: 'phone', catLoc: 'hearth_nap', catAct: 'sleep' };
  }

  /* ---------- 3D-Shaded Characters & Cat ---------- */
  function drawGuy(x, y, t, act, dayIdx) {
    const dayShirts = ['#4d82a8', '#c2594a', '#4f8f4a', '#d49a35', '#7c5299', '#3b857e', '#b86442'];
    const shirtCol = dayShirts[dayIdx % dayShirts.length];
    const isCold = S.weather === 'rain' || S.weather === 'snow' || S.weather === 'fog';
    const skin = '#f5c79e';
    const hair = '#24140d';
    const pants = '#2c3647';

    g.fillStyle = 'rgba(14, 8, 5, 0.35)';
    g.fillRect(Math.round(x - 7), Math.round(y - 1), 14, 3);

    if (act === 'sleep') {
      R(x - 13, y - 6, 24, 6, '#1e100a');
      R(x - 12, y - 5, 22, 4, shirtCol);
      R(x - 17, y - 8, 7, 7, '#1e100a');
      R(x - 16, y - 7, 5, 5, skin);
      R(x - 16, y - 8, 5, 3, hair);
      const zOff = (t / 600) % 10;
      g.globalAlpha = 1 - zOff / 10;
      R(x - 14, y - 13 - zOff, 2, 2, '#fbf1de');
      g.globalAlpha = 1;
      return;
    }

    if (act === 'phone' || act === 'tv_pet') {
      R(x - 6, y - 15, 12, 10, '#1e100a');
      R(x - 5, y - 14, 10, 8, shirtCol);
      R(x - 5, y - 21, 10, 7, '#1e100a');
      R(x - 4, y - 20, 8, 5, hair);
      R(x - 4, y - 17, 2, 2, skin);
      R(x + 2, y - 17, 2, 2, skin);
      if (act === 'phone') {
        g.globalAlpha = 0.32;
        disc(x, y - 14, 6, '#9ad8ff');
        g.globalAlpha = 1;
      } else {
        const petWave = Math.sin(t / 170) * 1.5;
        R(x + 5, y - 10 + petWave, 6, 3, '#1e100a');
        R(x + 6, y - 9 + petWave, 4, 2, skin);
      }
      return;
    }

    const bob = Math.round(Math.sin(t / 280));
    R(x - 4, y - 9, 8, 9, '#1e100a');
    R(x - 3, y - 8, 6, 8, pants);
    R(x - 5, y - 18 + bob, 10, 10, '#1e100a');
    R(x - 4, y - 17 + bob, 8, 8, shirtCol);
    R(x - 7, y - 16 + bob, 2, isCold ? 7 : 3, shirtCol);
    R(x + 5, y - 16 + bob, 2, isCold ? 7 : 3, shirtCol);
    R(x - 4, y - 25 + bob, 8, 7, '#1e100a');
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
    const bodyCol = '#f29f4b';
    const patchCol = '#a65319';
    const bellyCol = '#fff3de';
    const outline = '#1e100a';

    g.fillStyle = 'rgba(14, 8, 5, 0.28)';
    g.fillRect(Math.round(x - 6), Math.round(y - 1), 12, 2);

    if (act === 'sleep' || act === 'purr') {
      const breath = Math.sin(t / 380) * 0.6;
      R(x - 6, y - 6 - breath * 0.4, 12, 6, outline);
      R(x - 5, y - 5 - breath * 0.4, 10, 4, bodyCol);
      R(x - 2, y - 5, 3, 2, patchCol);
      R(x + 2, y - 4, 2, 2, bellyCol);
      R(x - 6, y - 8, 2, 2, outline);
      R(x - 2, y - 8, 2, 2, outline);
      R(x - 5, y - 7, 1, 1, bodyCol);
      R(x - 2, y - 7, 1, 1, bodyCol);
      const wag = Math.round(Math.sin(t / 320));
      R(x + 6, y - 4 + wag, 4, 2, outline);
      R(x + 6, y - 3 + wag, 3, 1, bodyCol);
    } else {
      const walkX = act === 'walk' ? Math.sin(t / 950) * 16 : 0;
      const cx = Math.round(x + walkX);
      const dir = act === 'walk' ? (Math.cos(t / 950) >= 0 ? 1 : -1) : 1;
      const step = act === 'walk' ? Math.round(Math.sin(t / 130)) : 0;

      R(cx - 6, y - 8, 12, 6, outline);
      R(cx - 5, y - 7, 10, 4, bodyCol);
      R(cx - 2, y - 7, 3, 2, patchCol);
      R(cx - 4, y - 2 + step, 2, 2, bellyCol);
      R(cx + 2, y - 2 - step, 2, 2, bellyCol);

      const hx = dir > 0 ? cx + 3 : cx - 8;
      const hy = act === 'eat' ? y - 5 : y - 12;
      R(hx - 1, hy - 1, 7, 6, outline);
      R(hx, hy, 5, 4, bodyCol);
      R(hx, hy - 2, 2, 2, outline);
      R(hx + 3, hy - 2, 2, 2, outline);
      R(hx + (dir > 0 ? 3 : 1), hy + 1, 1, 1, outline);

      const tx = dir > 0 ? cx - 8 : cx + 6;
      R(tx, y - 11 + Math.round(Math.sin(t / 240)), 2, 5, outline);
      R(tx, y - 10 + Math.round(Math.sin(t / 240)), 1, 4, bodyCol);
    }

    if (beingPetted) {
      const hy = y - 12 - ((t / 120) % 7);
      R(x - 1, hy, 3, 2, '#ff6b8b');
      R(x, hy + 2, 1, 1, '#ff6b8b');
    }
  }

  function drawPlant(x, y, t, seed, tall) {
    const sw = Math.round(Math.sin(t / 950 + seed));
    Block3D(x - 4, y - 5, 8, 5, 2, 2, '#d9876b', '#b5654a', '#874530', '#1e100a', true);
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

  /* ---------- Exterior Cottage Scene ---------- */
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
      Block3D(doorX - spread / 2, y, spread, 3, 1, 2, '#e6cca5', '#c4a478', '#997b54', '#3b2818', false);
    }

    [Math.max(24, cx - 114), Math.min(W - 24, cx + 116)].forEach((tx, i) => {
      const sw = Math.round(Math.sin(t / 1300 + i * 2));
      R(tx - 3, groundY - 19, 7, 23, '#1e100a');
      R(tx - 2, groundY - 18, 5, 22, '#69442b');
      disc(tx + sw, groundY - 29, 16, '#1e100a');
      disc(tx + sw, groundY - 29, 15, snowCover ? '#6b9478' : '#2d753b');
      disc(tx - 7 + sw, groundY - 23, 10, snowCover ? '#7fa88b' : '#3d8f49');
      disc(tx + 8 + sw, groundY - 24, 10, snowCover ? '#7fa88b' : '#3d8f49');
    });

    const houseW = 108, houseH = 50;
    const wallLeft = cx - houseW / 2, wallTop = porchY - houseH;

    Block3D(wallLeft - 2, porchY - 8, houseW + 4, 8, 2, 4, '#8a8582', '#666260', '#484544', '#1e100a', true);
    R(wallLeft - 1, wallTop - 1, houseW + 2, houseH - 7, '#1e100a');
    R(wallLeft, wallTop, houseW, houseH - 8, '#ebdac3');
    [wallLeft, wallLeft + 32, wallLeft + 72, wallLeft + houseW - 4].forEach(bx => R(bx, wallTop, 4, houseH - 8, '#4a2e1d'));
    R(wallLeft, wallTop + 18, houseW, 3, '#4a2e1d');

    const chimX = cx + 28, roofPeak = wallTop - 32;
    Block3D(chimX, roofPeak + 4, 12, 26, 2, 3, '#948e8a', '#736d6a', '#524d4b', '#1e100a', false);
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
      R(cx - halfW - 2, roofPeak + i, 3, 1, '#1e100a');
      R(cx + halfW - 1, roofPeak + i, 3, 1, '#1e100a');
    }

    Block3D(doorX - 16, wallTop + 14, 24, 3, 2, 3, '#5c3824', '#3b2214', '#26140b', '#1e100a', false);
    R(doorX - 14, wallTop + 17, 2, 23, '#4a2e1d');
    R(doorX + 4, wallTop + 17, 2, 23, '#4a2e1d');
    Block3D(doorX - 15, porchY, 22, 3, 2, 3, '#966544', '#7a5035', '#523421', '#1e100a', true);

    const dX = doorX - 11, dY = porchY - 26, dW = 14, dH = 26;
    if (hoveredObj === 'door_enter') {
      g.globalAlpha = 0.5 + 0.2 * Math.sin(t / 180);
      R(dX - 3, dY - 3, dW + 6, dH + 4, '#ffd166');
      g.globalAlpha = 1;
    }
    R(dX - 1, dY - 1, dW + 2, dH + 1, '#1e100a');
    R(dX, dY, dW, dH, '#ffd166');
    const slabW = Math.max(2, Math.round(dW * (1 - doorOpenAmt * 0.85)));
    R(dX, dY, slabW, dH, '#7d492d');
    if (slabW > 5) R(dX + slabW - 3, dY + 13, 2, 2, '#ffd93d');

    [wallLeft + 8, wallLeft + 78].forEach(wx => {
      const wy = wallTop + 21;
      const lit = mix('#9ad0f0', '#ffd27a', n);
      R(wx - 2, wy - 2, 22, 20, '#1e100a');
      R(wx, wy, 18, 16, rgb(lit));
      R(wx + 8, wy, 2, 16, '#1e100a');
      R(wx, wy + 7, 18, 2, '#1e100a');
      R(wx - 5, wy - 1, 3, 18, '#4a6b4e');
      R(wx + 20, wy - 1, 3, 18, '#4a6b4e');
      Block3D(wx - 2, wy + 18, 22, 3, 1, 2, '#966544', '#7a4f32', '#523421', '#1e100a', false);
      for (let i = 0; i < 6; i++) R(wx + i * 3, wy + 16, 2, 2, i % 2 ? '#ff8fb1' : '#ffd93d');
    });

    drawPlant(wallLeft - 10, porchY, t, 1, true);
    drawPlant(wallLeft - 22, porchY + 2, t, 2, false);
    drawPlant(wallLeft + houseW + 10, porchY, t, 3, true);
    drawPlant(wallLeft + houseW + 22, porchY + 2, t, 4, false);

    drawWeatherParticles(t, dt);
    g.fillStyle = `rgba(8, 11, 38, ${n * 0.42})`;
    g.fillRect(0, 0, W, H);
  }

  /* ---------- 3D-Shaded Room Helper (Walls + Receding 3D Perspective Floor Grid) ---------- */
  function drawRoomShell(roomCenterX, t, h, n, top, bot, grass, windows) {
    const upperWall = '#dfd1bc';
    const lowerWainscot = '#4d634e';
    const trimWood = '#1e100a';
    const floorWood = '#9c633b';
    const floorHi = '#b5784b';
    const roomW = 360;
    const leftEdge = roomCenterX - roomW / 2;

    // Back wall
    R(leftEdge, 0, roomW, GY - 30, upperWall);

    // Windows with live outdoor sky
    (windows || []).forEach(w => {
      g.save();
      g.beginPath();
      g.rect(w.x, w.y, w.w, w.h);
      g.clip();
      drawSkyAndWeather(t, h, n, top, bot, grass, true);
      drawWeatherParticles(t, dtDummy);
      g.fillStyle = `rgba(8, 11, 38, ${n * 0.36})`;
      g.fillRect(w.x, w.y, w.w, w.h);
      g.restore();

      R(w.x - 3, w.y - 3, w.w + 6, 3, trimWood);
      R(w.x - 3, w.y, 3, w.h, trimWood);
      R(w.x + w.w, w.y, 3, w.h, trimWood);
      Block3D(w.x - 4, w.y + w.h, w.w + 8, 3, 2, 2, '#8a5836', '#5e3820', '#3d2314', trimWood, false);
      R(w.x + Math.floor(w.w / 2), w.y, 2, w.h, trimWood);
      R(w.x, w.y + Math.floor(w.h / 2), w.w, 2, trimWood);
      drawPlant(w.x + 8, w.y + w.h, t, w.x, false);
    });

    // Lower wainscoting & chair rail
    R(leftEdge, GY - 30, roomW, 30, lowerWainscot);
    R(leftEdge, GY - 32, roomW, 2, trimWood);
    for (let px = leftEdge; px < leftEdge + roomW; px += 18) R(px, GY - 29, 1, 29, '#3a4a3b');

    // Ceiling & 3D receding perspective floor planks
    R(leftEdge, 0, roomW, 10, trimWood);
    R(leftEdge, GY, roomW, H - GY, floorWood);
    for (let fy = GY; fy < H; fy += 8) {
      const depthT = (fy - GY) / Math.max(1, H - GY);
      R(leftEdge, fy, roomW, 1, '#663a1b');
      R(leftEdge, fy + 1, roomW, 1, depthT > 0.45 ? '#c48554' : floorHi);
    }
    // Receding 3D perspective plank seams fanning from center vanishing point
    g.strokeStyle = 'rgba(46, 24, 10, 0.38)';
    g.lineWidth = 1;
    for (let sx = -150; sx <= 150; sx += 30) {
      g.beginPath();
      g.moveTo(roomCenterX + sx * 0.72, GY);
      g.lineTo(roomCenterX + sx * 1.28, H);
      g.stroke();
    }

    // Left & Right 3D angled side walls giving true 3D room depth
    R(leftEdge - 14, 0, 14, H, '#6e472c');
    R(leftEdge - 1, 0, 2, H, trimWood);
    R(leftEdge + roomW, 0, 14, H, '#593821');
    R(leftEdge + roomW - 1, 0, 2, H, trimWood);
  }

  let dtDummy = 0.016;

  /* ---------- Full Multi-Room 3D Scene (Each Room Separate When Panned!) ---------- */
  function drawCabinInterior(t, dt, h, n, top, bot, grass, dayIdx, isWeekend) {
    dtDummy = dt;
    R(0, 0, W, H, '#180f0a');
    const cx = Math.round(W / 2);
    const routine = getRoutineState(h, isWeekend);
    const trimWood = '#1e100a';

    // ================= 1. KITCHEN WING (Separate Room at ROOM_X.kitchen) =================
    const kx = ROOM_X.kitchen;
    drawRoomShell(kx, t, h, n, top, bot, grass, []);

    // Tall 3D Double-Door Fridge on the Right
    Block3D(kx + 46, GY - 60, 30, 60, 5, 8, '#f5f9fc', '#cfd8e3', '#9fb0c4', trimWood, true);
    R(kx + 60, GY - 60, 2, 60, trimWood);
    R(kx + 46, GY - 39, 30, 2, trimWood);
    R(kx + 57, GY - 33, 2, 10, '#6c7a89');
    R(kx + 63, GY - 33, 2, 10, '#6c7a89');

    // Upper Storage Cabinets on the Left
    Block3D(kx - 82, GY - 78, 48, 22, 4, 6, '#96623e', '#663e24', '#472916', trimWood, false);
    R(kx - 66, GY - 78, 1, 22, trimWood);
    R(kx - 50, GY - 78, 1, 22, trimWood);

    // Hanging Rack of Pans & Utensils
    R(kx - 24, GY - 65, 56, 2, trimWood);
    [kx - 17, kx - 5, kx + 7].forEach((px, idx) => {
      R(px, GY - 63, 1, 6, '#555');
      disc(px, GY - 53, 5 - (idx % 2), trimWood);
      disc(px, GY - 53, 4 - (idx % 2), '#484d59');
    });
    [kx + 18, kx + 23, kx + 28].forEach(ux => {
      R(ux, GY - 63, 1, 8, '#8c96a6');
      R(ux - 1, GY - 55, 3, 2, '#646d7a');
    });

    // 3D L-Shaped Peninsula Counter + Stovetop + Juicer + Plant + 2 Bar Stools
    Block3D(kx - 80, GY - 26, 46, 26, 10, 8, '#f5ede0', '#5e3820', '#3d2314', trimWood, true);
    R(kx - 58, GY - 33, 18, 6, '#2b2d36');
    R(kx - 55, GY - 35, 11, 3, '#484d59');
    if (routine.guyLoc === 'kitchen_cook') {
      for (let s = 0; s < 3; s++) {
        const sy = (t / 70 + s * 6) % 16;
        g.globalAlpha = 1 - sy / 16;
        R(kx - 52 + s * 3, GY - 38 - sy, 2, 2, '#ffffff');
      }
      g.globalAlpha = 1;
    }
    Block3D(kx - 80, GY - 10, 96, 24, 10, 8, '#faf2e6', '#6e4226', '#4a2b18', trimWood, true);
    Block3D(kx - 74, GY - 16, 7, 6, 2, 2, '#ffad5c', '#e67e22', '#b86216', trimWood, false);
    R(kx - 72, GY - 19, 3, 3, '#dff9fb');
    drawPlant(kx + 8, GY - 12, t, 8, false);
    [kx - 56, kx - 18].forEach(sx => {
      R(sx - 1, GY + 8, 3, 12, trimWood);
      R(sx - 5, GY + 18, 11, 2, trimWood);
      Block3D(sx - 6, GY + 5, 13, 3, 3, 3, '#d49d72', '#966544', '#6b452d', trimWood, false);
    });
    R(kx + 24, GY + 4, 7, 3, '#c2594a');
    R(kx + 33, GY + 4, 7, 3, '#4d82a8');

    // ================= 2. COMMON ROOM (Separate Room at ROOM_X.living = 0) =================
    const winLeft = { x: cx - 152, y: GY - 76, w: 32, h: 36 };
    const winRight = { x: cx + 138, y: GY - 78, w: 30, h: 34 };
    drawRoomShell(ROOM_X.living, t, h, n, top, bot, grass, [winLeft, winRight]);

    // Patterned 3D Carpet
    const rugX = cx - 46, rugY = GY + 12, rugW = 92, rugH = 36;
    R(rugX - 1, rugY - 1, rugW + 2, rugH + 2, trimWood);
    R(rugX, rugY, rugW, rugH, '#9c3d34');
    R(rugX + 4, rugY + 4, rugW - 8, rugH - 8, '#e3b26b');
    for (let dx = rugX + 10; dx < rugX + rugW - 12; dx += 14) {
      R(dx, rugY + 9, 6, 6, '#3e6e58');
      R(dx, rugY + 20, 6, 6, '#9c3d34');
    }

    // 3D Brick Fireplace
    const fpX = cx - 16, fpY = GY - 34;
    Block3D(fpX, fpY, 32, 34, 4, 6, '#96623e', '#7d392d', '#54241b', trimWood, true);
    Block3D(fpX - 2, fpY - 3, 36, 4, 4, 6, '#ab724a', '#5e3820', '#3d2314', trimWood, false);
    R(fpX + 9, GY - 18, 14, 18, '#1a100c');
    const flicker = Math.sin(t / 110) * 1.4;
    disc(cx, GY - 6, 6 + flicker * 0.4, '#ff7b29');
    disc(cx, GY - 4, 3, '#ffd452');

    // 3D Wall-Mounted TV above Fireplace
    const tvX = cx - 26, tvY = GY - 72, tvW = 52, tvH = 28;
    Block3D(tvX, tvY, tvW, tvH, 3, 4, '#474550', '#222026', '#16151a', trimWood, false);
    const tvOn = routine.guyLoc === 'couch_chill' || routine.guyLoc === 'couch_sleep';
    R(tvX + 3, tvY + 3, tvW - 6, tvH - 7, tvOn ? '#5ca8db' : '#181b22');
    if (tvOn) {
      R(tvX + 10 + Math.round(Math.sin(t / 400) * 4), tvY + 9, 10, 8, '#ffd166');
      R(tvX + 8, tvY + 6, 2, 11, 'rgba(255,255,255,0.35)');
    }

    // Spotlighted Photo Frame
    const pfX = cx + 36, pfY = GY - 54, pfW = 14, pfH = 18;
    R(pfX + 4, pfY - 11, 6, 3, '#d4a348');
    g.globalAlpha = hoveredObj === 'photo_frame' ? 0.45 : 0.18;
    disc(pfX + 7, pfY + 4, 14, '#ffd166');
    g.globalAlpha = 1;
    Block3D(pfX, pfY, pfW, pfH, 2, 3, '#ab724a', '#5e3820', '#3d2314', trimWood, false);
    R(pfX + 2, pfY + 2, pfW - 4, pfH - 4, '#87bce0');
    R(pfX + 5, pfY + 7, 4, 6, trimWood);

    // 4-Tier Bookshelf with Cleanly Spaced Project Books
    const bsX = cx - 98, bsY = GY - 76, bsW = 38, bsH = 76;
    const bsHover = hoveredObj === 'bookshelf' || currentView === 'bookshelf';
    if (bsHover) {
      g.globalAlpha = 0.32;
      R(bsX - 2, bsY - 2, bsW + 4, bsH + 4, '#ffd166');
      g.globalAlpha = 1;
    }
    Block3D(bsX, bsY, bsW, bsH, 4, 6, '#7a4b2c', '#4a2b18', '#301b0e', trimWood, true);
    R(bsX + 2, bsY + 2, bsW - 4, bsH - 3, '#26150c');

    const projs = C.projects || [];
    const slots = getSpacedBookLayout(cx);
    [GY - 58, GY - 39, GY - 20].forEach(sy => R(bsX + 2, sy, bsW - 4, 2, '#7a4b2c'));

    slots.forEach((sl, idx) => {
      const p = projs[idx];
      if (!p) return;
      const isBookHovered = hoveredObj === `book_${idx}`;
      const col = isBookHovered ? '#ffd166' : BOOK_COLORS[idx % BOOK_COLORS.length];
      R(sl.x - 1, sl.y - 1, sl.w + 2, sl.h + 1, trimWood);
      R(sl.x, sl.y, sl.w, sl.h, col);
      R(sl.x + 2, sl.y + 3, 4, 1, '#fbf1de');
    });

    const botSy = GY - 2;
    R(bsX + 6, botSy - 4, 4, 4, '#b5654a');
    disc(bsX + 8, botSy - 6, 2, '#4fa34e');
    R(bsX + 17, botSy - 4, 4, 4, '#ffd166');
    R(bsX + 27, botSy - 4, 4, 4, '#b5654a');
    disc(bsX + 29, botSy - 6, 2, '#4fa34e');

    // 3D Standing Desk + Laptop + Electronics + Robot + 3D Gaming Chair
    const dkX = cx + 82, dkY = GY - 34, dkW = 50, dkH = 34;
    const dkHover = hoveredObj === 'desk' || currentView === 'desk';
    if (dkHover) {
      g.globalAlpha = 0.32;
      R(dkX - 2, dkY - 14, dkW + 4, dkH + 16, '#ffd166');
      g.globalAlpha = 1;
    }
    R(dkX + 3, dkY, 3, dkH, trimWood);
    R(dkX + dkW - 6, dkY, 3, dkH, trimWood);
    R(dkX + dkW - 18, dkY + 2, 9, 4, '#2b2b30');
    Block3D(dkX, dkY - 2, dkW, 4, 10, 6, '#ab724a', '#6e4226', '#4a2b18', trimWood, false);
    R(dkX + 4, dkY - 16, 2, 8, '#3b3b42');
    R(dkX + 4, dkY - 17, 6, 2, '#3b3b42');
    R(dkX + 8, dkY - 15, 4, 2, '#ffd166');
    R(dkX + 5, dkY - 8, 8, 5, '#fbf1de');
    R(dkX + 8, dkY - 6, 8, 5, '#ede0c8');
    Block3D(dkX + 19, dkY - 6, 12, 2, 3, 2, '#c7d1db', '#6d7782', '#4c545c', trimWood, false);
    R(dkX + 19, dkY - 15, 12, 9, trimWood);
    R(dkX + 20, dkY - 14, 10, 7, '#1d2b3a');
    R(dkX + 21, dkY - 12, 6, 1, '#6bcb77');
    R(dkX + 21, dkY - 10, 8, 1, '#ffd166');
    R(dkX + 33, dkY - 7, 5, 4, '#e8e4d8');
    Block3D(dkX + 40, dkY - 10, 7, 6, 2, 2, '#a8bccf', '#75889c', '#526170', trimWood, false);
    Block3D(dkX + 41, dkY - 15, 5, 4, 2, 2, '#c7d9eb', '#8fa3b8', '#657585', trimWood, false);
    R(dkX + 43, dkY - 18, 1, 3, '#ffd166');
    const eyeCol = Math.sin(t / 280) > 0 ? '#6bcb77' : '#ffd166';
    R(dkX + 42, dkY - 14, 1, 1, eyeCol);
    R(dkX + 44, dkY - 14, 1, 1, eyeCol);

    const chX = dkX + 18, chY = GY + 4;
    R(chX + 5, chY + 2, 2, 5, '#2b2b30');
    R(chX + 2, chY + 6, 8, 2, '#2b2b30');
    Block3D(chX, chY - 12, 12, 13, 3, 3, '#d4594c', '#8f3329', '#63211a', trimWood, true);
    R(chX - 2, chY - 6, 2, 6, '#2b2b30');
    R(chX + 12, chY - 6, 2, 6, '#2b2b30');

    // Foreground 3D Couch facing the TV
    const couchX = cx - 22, couchY = GY + 24;
    if (routine.guyLoc === 'couch_chill') {
      drawGuy(couchX + 16, couchY + 4, t, routine.guyAct, dayIdx);
    } else if (routine.guyLoc === 'couch_sleep') {
      drawGuy(couchX + 22, couchY + 4, t, 'sleep', dayIdx);
    }
    if (routine.catLoc === 'couch_beside') {
      drawCat(couchX + 31, couchY + 3, t, 'purr', routine.guyAct === 'tv_pet');
    }
    Block3D(couchX - 4, couchY - 4, 6, 12, 4, 4, '#ab4d41', '#783027', '#521e18', trimWood, true);
    Block3D(couchX + 42, couchY - 4, 6, 12, 4, 4, '#ab4d41', '#783027', '#521e18', trimWood, true);
    Block3D(couchX + 2, couchY - 2, 40, 10, 4, 5, '#c45e50', '#8f3b30', '#63271f', trimWood, true);
    if (routine.catLoc === 'on_guy_couch') {
      drawCat(couchX + 20, couchY - 3, t, 'sleep', false);
    }

    // ================= 3. BEDROOM WING (Separate Room at ROOM_X.bedroom = +460) =================
    const bx = ROOM_X.bedroom;
    drawRoomShell(ROOM_X.bedroom, t, h, n, top, bot, grass, []);

    const bRugX = bx - 54, bRugY = GY + 4, bRugW = 108, bRugH = 44;
    R(bRugX - 1, bRugY - 1, bRugW + 2, bRugH + 2, trimWood);
    R(bRugX, bRugY, bRugW, bRugH, '#486b56');
    R(bRugX + 4, bRugY + 4, bRugW - 8, bRugH - 8, '#d9a45b');

    [bx - 56, bx + 34].forEach((tx, idx) => {
      Block3D(tx, GY - 18, 22, 4, 6, 4, '#a6724e', '#663e24', '#422614', trimWood, false);
      const lampX = idx === 0 ? tx + 13 : tx + 4;
      const plantX = idx === 0 ? tx + 5 : tx + 16;
      R(lampX + 1, GY - 27, 2, 4, '#d4a348');
      Block3D(lampX - 1, GY - 32, 6, 5, 2, 2, '#ffe89e', '#ffd166', '#cfa33e', trimWood, false);
      g.globalAlpha = 0.22;
      disc(lampX + 2, GY - 29, 18, '#ffd166');
      g.globalAlpha = 1;
      drawPlant(plantX, GY - 20, t, 20 + idx, false);
    });

    Block3D(bx - 30, GY - 34, 60, 22, 3, 6, '#875536', '#54321d', '#361f11', trimWood, false);
    Block3D(bx - 30, GY - 12, 60, 34, 10, 8, '#faf2e4', '#7a4b2e', '#52301c', trimWood, true);
    Block3D(bx - 24, GY - 16, 18, 6, 3, 3, '#ffffff', '#e6dcc8', '#c7bca7', trimWood, false);
    Block3D(bx + 6, GY - 16, 18, 6, 3, 3, '#ffffff', '#e6dcc8', '#c7bca7', trimWood, false);
    Block3D(bx - 30, GY - 2, 60, 20, 4, 7, '#679477', '#41634d', '#2b4233', trimWood, false);

    // ================= 4. CHARACTERS & CAT IN THEIR ROOMS =================
    if (routine.guyLoc === 'kitchen_cook') {
      drawGuy(kx - 56, GY - 10, t, 'cook', dayIdx);
    } else if (routine.guyLoc === 'desk_work') {
      drawGuy(dkX + 24, GY + 8, t, 'code', dayIdx);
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

    cam.x += (targetCam.x - cam.x) * 0.095;
    cam.y += (targetCam.y - cam.y) * 0.095;
    cam.z += (targetCam.z - cam.z) * 0.095;
    cam.tilt += (targetCam.tilt - cam.tilt) * 0.095;

    syncHotspotPositions();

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