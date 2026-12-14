(function () {
  var desk = document.querySelector('.desk');
  if (!desk) return;

  var narrow = window.matchMedia('(max-width: 940px)');
  var path = location.pathname;
  var lkey = 'km.garden:layout2:' + path;
  var nkey = 'km.garden:notes2:' + path;
  var LOOSE = '.sprout,.sw,.tag,.file';
  var z = 10;
  var free = false;
  var saved = read(lkey, {});
  var notes = read(nkey, []);
  var boxes = [].slice.call(desk.querySelectorAll('.box'));
  var loose = [].slice.call(desk.querySelectorAll(LOOSE));
  var stickies = [];

  function read(k, d) {
    try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function slug(s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'box';
  }
  function front(el) {
    z += 1;
    el.style.zIndex = z;
    var p = el.closest('.box');
    if (p && p !== el) p.style.zIndex = z;
  }
  function tilt(el, extra) {
    var r = (el._r || 0) + (extra || 0);
    el.style.transform = r ? 'rotate(' + r + 'deg)' : '';
  }
  function fit() {
    if (!free) { desk.style.height = ''; return; }
    var m = 0;
    boxes.concat(stickies).forEach(function (el) {
      m = Math.max(m, el.offsetTop + el.offsetHeight);
    });
    desk.style.height = Math.max(m + 120, window.innerHeight) + 'px';
  }
  function clampX(x, w) {
    return Math.max(0, Math.min(desk.clientWidth - w, x));
  }

  var seen = {};
  boxes.forEach(function (box) {
    var bar = box.querySelector(':scope > .bar');
    var title = box.querySelector(':scope > .bar .t');
    if (!bar) return;
    var id = slug(title ? title.textContent : 'box');
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) id += '-' + seen[id];
    box._id = id;
    box._bar = bar;

    var grip = document.createElement('span');
    grip.className = 'grip';
    grip.textContent = '::';
    grip.tabIndex = 0;
    grip.setAttribute('role', 'button');
    grip.setAttribute('aria-label', 'move ' + (title ? title.textContent : 'box'));
    bar.insertBefore(grip, bar.firstChild);
    bar.title = 'drag to move, click to fold';

    bar.addEventListener('click', function (e) {
      if (e.target.closest('.grip')) e.preventDefault();
    });
    box.addEventListener('pointerdown', function () { front(box); });
    box.addEventListener('toggle', fit);

    track(bar, box, function (x, y, st) {
      box.style.left = clampX(x, box.offsetWidth) + 'px';
      box.style.top = Math.max(0, y) + 'px';
    }, function () {
      saved[box._id] = [box.offsetLeft, box.offsetTop, box._r || 0];
      write(lkey, saved);
      fit();
    }, 'box');

    grip.addEventListener('dblclick', function () {
      delete saved[box._id];
      write(lkey, saved);
      layout();
    });

    grip.addEventListener('keydown', function (e) {
      if (!free) return;
      var s = e.shiftKey ? 64 : 16;
      var dx = 0, dy = 0;
      if (e.key === 'ArrowLeft') dx = -s;
      else if (e.key === 'ArrowRight') dx = s;
      else if (e.key === 'ArrowUp') dy = -s;
      else if (e.key === 'ArrowDown') dy = s;
      else return;
      e.preventDefault();
      box.style.left = clampX(box.offsetLeft + dx, box.offsetWidth) + 'px';
      box.style.top = Math.max(0, box.offsetTop + dy) + 'px';
      saved[box._id] = [box.offsetLeft, box.offsetTop, box._r || 0];
      write(lkey, saved);
      fit();
    });
  });

  loose.forEach(function (el, i) {
    el._key = 'i' + i;
    el.classList.add('loose');
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('pointerdown', function () { front(el); });
    track(el, el, function (x, y) {
      el.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }, function () {
      saved[el._key] = [el._ox, el._oy];
      write(lkey, saved);
    }, 'item');
  });

  function track(handle, el, move, done, kind) {
    handle.addEventListener('pointerdown', function (e) {
      if (!free || e.button > 0 || e.target.closest('.sx')) return;
      if (kind === 'item') e.stopPropagation();
      var ox = kind === 'item' ? (el._ox || 0) : el.offsetLeft;
      var oy = kind === 'item' ? (el._oy || 0) : el.offsetTop;
      var sx = e.clientX, sy = e.clientY, moved = false;

      function mv(ev) {
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved) {
          if (Math.abs(dx) + Math.abs(dy) < 5) return;
          moved = true;
          el.classList.add('lift');
          document.body.classList.add('dragging');
          front(el);
          if (kind !== 'item') tilt(el, -0.8);
        }
        if (kind === 'item') { el._ox = ox + dx; el._oy = oy + dy; move(el._ox, el._oy); }
        else move(ox + dx, oy + dy);
        if (kind !== 'item' && ev.clientY > window.innerHeight - 40) window.scrollBy(0, 12);
      }
      function up() {
        document.removeEventListener('pointermove', mv);
        document.removeEventListener('pointerup', up);
        document.removeEventListener('pointercancel', up);
        if (!moved) return;
        el.classList.remove('lift');
        document.body.classList.remove('dragging');
        if (kind !== 'item') tilt(el, 0);
        var stop = function (ev) { ev.preventDefault(); ev.stopPropagation(); };
        window.addEventListener('click', stop, true);
        setTimeout(function () { window.removeEventListener('click', stop, true); }, 0);
        done();
      }
      document.addEventListener('pointermove', mv);
      document.addEventListener('pointerup', up);
      document.addEventListener('pointercancel', up);
    });
  }

  function thaw() {
    desk.classList.remove('free');
    desk.style.height = '';
    boxes.forEach(function (b) {
      b.style.left = b.style.top = b.style.width = b.style.transform = '';
    });
    loose.forEach(function (el) { el.style.transform = ''; });
    stickies.forEach(function (s) { s.style.display = 'none'; });
    free = false;
  }

  function layout() {
    thaw();
    if (narrow.matches) return;
    var d = desk.getBoundingClientRect();
    var rs = boxes.map(function (b) { return b.getBoundingClientRect(); });
    desk.classList.add('free');
    free = true;
    boxes.forEach(function (b, i) {
      var p = saved[b._id];
      var w = Math.round(rs[i].width);
      b.style.width = w + 'px';
      b.style.left = clampX(p ? p[0] : rs[i].left - d.left, w) + 'px';
      b.style.top = Math.max(0, p ? p[1] : rs[i].top - d.top) + 'px';
      b._r = p && p[2] ? p[2] : 0;
      tilt(b, 0);
    });
    loose.forEach(function (el) {
      var p = saved[el._key];
      el._ox = p ? p[0] : 0;
      el._oy = p ? p[1] : 0;
      if (p) el.style.transform = 'translate(' + el._ox + 'px,' + el._oy + 'px)';
    });
    stickies.forEach(function (s) {
      s.style.display = '';
      s.style.left = clampX(s._n.x, s.offsetWidth) + 'px';
      s.style.top = s._n.y + 'px';
    });
    fit();
  }

  function sticky(n, focus) {
    var s = document.createElement('div');
    s.className = 'sticky';
    s._n = n;
    s._r = n.r || 0;
    var bar = document.createElement('div');
    bar.className = 'sbar';
    var g = document.createElement('span');
    g.className = 'grip';
    g.textContent = '::';
    var f = document.createElement('span');
    f.className = 'fill';
    var x = document.createElement('button');
    x.className = 'sx';
    x.type = 'button';
    x.textContent = '[x]';
    x.setAttribute('aria-label', 'delete note');
    bar.appendChild(g);
    bar.appendChild(f);
    bar.appendChild(x);
    var body = document.createElement('div');
    body.className = 'sbody';
    body.contentEditable = 'true';
    body.spellcheck = false;
    body.textContent = n.t || '';
    s.appendChild(bar);
    s.appendChild(body);
    desk.appendChild(s);
    stickies.push(s);
    tilt(s, 0);

    s.addEventListener('pointerdown', function () { front(s); });
    body.addEventListener('input', function () { n.t = body.textContent; write(nkey, notes); });
    x.addEventListener('click', function () {
      notes.splice(notes.indexOf(n), 1);
      stickies.splice(stickies.indexOf(s), 1);
      s.remove();
      write(nkey, notes);
      fit();
    });
    track(bar, s, function (px, py) {
      s.style.left = clampX(px, s.offsetWidth) + 'px';
      s.style.top = Math.max(0, py) + 'px';
    }, function () {
      n.x = s.offsetLeft;
      n.y = s.offsetTop;
      write(nkey, notes);
      fit();
    }, 'box');
    if (free) {
      s.style.left = clampX(n.x, s.offsetWidth) + 'px';
      s.style.top = n.y + 'px';
      front(s);
      if (focus) body.focus();
    } else {
      s.style.display = 'none';
    }
  }

  notes.forEach(function (n) { sticky(n, false); });

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-reset],[data-scatter],[data-note]');
    if (!a) return;
    e.preventDefault();
    if (a.hasAttribute('data-reset')) {
      saved = {};
      write(lkey, saved);
      layout();
    } else if (a.hasAttribute('data-scatter')) {
      if (!free) return;
      boxes.forEach(function (b) {
        var w = b.offsetWidth;
        b._r = Math.round((Math.random() * 2.4 - 1.2) * 10) / 10;
        b.style.left = Math.round(Math.random() * Math.max(0, desk.clientWidth - w)) + 'px';
        b.style.top = Math.round(Math.random() * 700) + 'px';
        tilt(b, 0);
        saved[b._id] = [b.offsetLeft, b.offsetTop, b._r];
      });
      write(lkey, saved);
      fit();
    } else if (free) {
      var n = {
        x: Math.round(window.scrollX + 80 + Math.random() * 240),
        y: Math.round(window.scrollY + 100 + Math.random() * 160),
        r: Math.round((Math.random() * 3 - 1.5) * 10) / 10,
        t: ''
      };
      notes.push(n);
      write(nkey, notes);
      sticky(n, true);
      fit();
    }
  });

  var lastW = window.innerWidth;
  var timer = null;
  window.addEventListener('resize', function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (window.innerWidth !== lastW) { lastW = window.innerWidth; layout(); }
      else fit();
    }, 150);
  });
  window.addEventListener('load', layout);
  if (narrow.addEventListener) narrow.addEventListener('change', layout);
  layout();
})();
