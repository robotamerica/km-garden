(function () {
  var narrow = window.matchMedia('(max-width: 940px)');
  var key = 'km.garden:layout:' + location.pathname;
  var saved = {};
  var top = 10;
  var drag = null;

  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { saved = {}; }

  function persist() {
    try { localStorage.setItem(key, JSON.stringify(saved)); } catch (e) {}
  }

  function slug(s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'box';
  }

  function place(box, x, y) {
    box._x = x;
    box._y = y;
    box.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }

  function clear(box) {
    box._x = 0;
    box._y = 0;
    box.style.transform = '';
  }

  function front(box) {
    top += 1;
    box.style.zIndex = top;
  }

  var boxes = Array.prototype.slice.call(document.querySelectorAll('.desk .box'));
  var seen = {};

  boxes.forEach(function (box) {
    var bar = box.querySelector('.bar');
    var title = box.querySelector('.bar .t');
    if (!bar) return;

    var id = slug(title ? title.textContent : 'box');
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) id += '-' + seen[id];
    box._id = id;
    box._x = 0;
    box._y = 0;

    var grip = document.createElement('span');
    grip.className = 'grip';
    grip.textContent = '::';
    grip.tabIndex = 0;
    grip.setAttribute('role', 'button');
    grip.setAttribute('aria-label', 'move ' + (title ? title.textContent : 'box'));
    bar.insertBefore(grip, bar.firstChild);

    bar.addEventListener('click', function (e) {
      if (e.target.closest('.grip')) e.preventDefault();
    });

    box.addEventListener('pointerdown', function () { front(box); });

    grip.addEventListener('pointerdown', function (e) {
      if (narrow.matches || e.button > 0) return;
      var r = box.getBoundingClientRect();
      drag = {
        box: box,
        pid: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        ox: box._x,
        oy: box._y,
        rect: r
      };
      grip.setPointerCapture(e.pointerId);
      box.classList.add('lift');
      document.body.classList.add('dragging');
      e.preventDefault();
    });

    grip.addEventListener('pointermove', function (e) {
      if (!drag || drag.box !== box || e.pointerId !== drag.pid) return;
      var dx = e.clientX - drag.sx;
      var dy = e.clientY - drag.sy;
      var minX = -drag.rect.left;
      var maxX = window.innerWidth - drag.rect.right;
      var minY = -(drag.rect.top + window.scrollY);
      if (maxX >= minX) dx = Math.max(minX, Math.min(maxX, dx));
      dy = Math.max(minY, dy);
      place(box, drag.ox + dx, drag.oy + dy);
    });

    function release(e) {
      if (!drag || drag.box !== box || e.pointerId !== drag.pid) return;
      drag = null;
      box.classList.remove('lift');
      document.body.classList.remove('dragging');
      saved[box._id] = [box._x, box._y];
      persist();
    }
    grip.addEventListener('pointerup', release);
    grip.addEventListener('pointercancel', release);

    grip.addEventListener('dblclick', function () {
      clear(box);
      delete saved[box._id];
      persist();
    });

    grip.addEventListener('keydown', function (e) {
      if (narrow.matches) return;
      var step = e.shiftKey ? 64 : 16;
      var dx = 0;
      var dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;
      e.preventDefault();
      place(box, box._x + dx, box._y + dy);
      saved[box._id] = [box._x, box._y];
      persist();
    });
  });

  function apply() {
    boxes.forEach(function (box) {
      var p = saved[box._id];
      if (narrow.matches || !p) {
        clear(box);
        return;
      }
      place(box, p[0], p[1]);
      var r = box.getBoundingClientRect();
      if (r.right < 48 || r.left > window.innerWidth - 48 || r.top + window.scrollY < 0) {
        clear(box);
        delete saved[box._id];
      }
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-reset]'), function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      saved = {};
      persist();
      boxes.forEach(clear);
    });
  });

  if (narrow.addEventListener) narrow.addEventListener('change', apply);
  apply();
})();
