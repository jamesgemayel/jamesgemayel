/*
  Full-screen image viewer.
  Click (or press Enter on) any image to open it full screen at the largest
  available size. Left and right arrow keys, the on-screen arrows, or a
  horizontal swipe move through every image on the page in order. Esc closes.
  Zoom: the + and - buttons, the mouse wheel, double-click or double-tap,
  pinch on touch screens, or the + / - / 0 keys. Drag to move around a
  zoomed image.
  Images that are links (project cards) keep working as links.
*/
(function () {
  'use strict';

  var HIRES = window.JG_HIRES || {};
  var SKIP = '.site-nav, .site-footer, .pager, .jg-viewer';

  function fullSrc(img) {
    var full = img.getAttribute('data-full');
    if (full) return full;
    var src = img.getAttribute('src') || '';
    var name = src.split('/').pop();
    return HIRES[name] ? src.replace(name, HIRES[name]) : (img.currentSrc || img.src);
  }

  function isEligible(img) {
    if (img.closest(SKIP)) return false;
    if (img.closest('a[href]')) return false;
    var src = img.getAttribute('src') || '';
    if (!/assets\/images\//.test(src)) return false;
    return true;
  }

  function isShown(img) {
    return img.getClientRects().length > 0 && img.naturalWidth !== 1;
  }

  function captionFor(img) {
    var item = img.closest('.jg-tile');
    if (item) {
      var t = item.querySelector('.jg-tile__title');
      if (t && t.textContent.trim()) return t.textContent.trim().replace(/\s+/g, ' ');
    }
    var alt = (img.getAttribute('alt') || '').trim();
    return alt;
  }

  // ----- Build the overlay once
  var root, stage, pic, cap, count, btnPrev, btnNext, btnClose, btnIn, btnOut;
  function build() {
    root = document.createElement('div');
    root.className = 'jg-viewer';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Image viewer');
    root.hidden = true;
    root.innerHTML =
      '<div class="jg-viewer__stage"><img class="jg-viewer__img" alt=""></div>' +
      '<button type="button" class="jg-viewer__btn jg-viewer__prev" aria-label="Previous image"><span aria-hidden="true">&#8249;</span></button>' +
      '<button type="button" class="jg-viewer__btn jg-viewer__next" aria-label="Next image"><span aria-hidden="true">&#8250;</span></button>' +
      '<button type="button" class="jg-viewer__btn jg-viewer__close" aria-label="Close viewer"><span aria-hidden="true">&#215;</span></button>' +
      '<button type="button" class="jg-viewer__btn jg-viewer__zin" aria-label="Zoom in"><span aria-hidden="true">+</span></button>' +
      '<button type="button" class="jg-viewer__btn jg-viewer__zout" aria-label="Zoom out"><span aria-hidden="true">&#8722;</span></button>' +
      '<div class="jg-viewer__bar"><p class="jg-viewer__cap"></p><p class="jg-viewer__count" aria-live="polite"></p></div>';
    document.body.appendChild(root);
    stage = root.querySelector('.jg-viewer__stage');
    pic = root.querySelector('.jg-viewer__img');
    cap = root.querySelector('.jg-viewer__cap');
    count = root.querySelector('.jg-viewer__count');
    btnPrev = root.querySelector('.jg-viewer__prev');
    btnNext = root.querySelector('.jg-viewer__next');
    btnClose = root.querySelector('.jg-viewer__close');
    btnIn = root.querySelector('.jg-viewer__zin');
    btnOut = root.querySelector('.jg-viewer__zout');

    btnPrev.addEventListener('click', function (e) { e.stopPropagation(); go(-1); });
    btnNext.addEventListener('click', function (e) { e.stopPropagation(); go(1); });
    btnClose.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    btnIn.addEventListener('click', function (e) { e.stopPropagation(); zoomBy(1.6); });
    btnOut.addEventListener('click', function (e) { e.stopPropagation(); zoomBy(1 / 1.6); });
    stage.addEventListener('click', function (e) {
      if (dragged) { dragged = false; return; }
      // background click closes, unless it turns out to be a double-click
      clearTimeout(closeTimer);
      if (e.target === stage && z.s === 1) closeTimer = setTimeout(close, 260);
    });
    stage.addEventListener('dblclick', function (e) {
      clearTimeout(closeTimer);
      if (e.target === pic || z.s > 1) toggleZoom(e.clientX, e.clientY);
    });
    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0025));
      zoomAt(z.s * f, e.clientX, e.clientY);
    }, { passive: false });

    // Pointer gestures: drag to pan when zoomed, pinch to zoom,
    // swipe to change image or swipe down to close when not zoomed.
    var pts = {}, start = null, pinch = null, lastTap = 0, lastTapX = 0, lastTapY = 0;
    function n() { return Object.keys(pts).length; }
    function two() { var k = Object.keys(pts); return [pts[k[0]], pts[k[1]]]; }
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      // capturing a mouse would retarget click and double-click to the stage
      if (e.pointerType !== 'mouse' || z.s > 1) { try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
      if (n() === 1) {
        start = { x: e.clientX, y: e.clientY, tx: z.x, ty: z.y, t: Date.now(), type: e.pointerType };
        pinch = null;
      } else if (n() === 2) {
        var p = two();
        pinch = { d: dist(p), s: z.s, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, tx: z.x, ty: z.y };
        start = null;
      }
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch && n() >= 2) {
        var p = two(), c = center();
        var s = clampS(pinch.s * dist(p) / pinch.d);
        var mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
        var k = s / pinch.s;
        set(s, mx - c.x - k * (pinch.mx - c.x - pinch.tx), my - c.y - k * (pinch.my - c.y - pinch.ty));
        dragged = true;
      } else if (start && z.s > 1) {
        set(z.s, start.tx + e.clientX - start.x, start.ty + e.clientY - start.y);
        if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 4) dragged = true;
      }
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      delete pts[e.pointerId];
      if (pinch) {
        if (n() === 1) {          // one finger left: continue as a pan
          var k = Object.keys(pts)[0];
          start = { x: pts[k].x, y: pts[k].y, tx: z.x, ty: z.y, t: 0, type: 'touch' };
          pinch = null;
        } else if (n() === 0) { pinch = null; start = null; }
        if (z.s < 1.02) set(1, 0, 0);
        return;
      }
      if (!start || e.type === 'pointercancel') { start = null; return; }
      var dx = e.clientX - start.x, dy = e.clientY - start.y, moved = Math.abs(dx) + Math.abs(dy);
      if (start.type !== 'mouse') {
        if (moved < 10 && Date.now() - start.t < 300) {
          var now = Date.now();
          if (now - lastTap < 320 && Math.abs(e.clientX - lastTapX) < 30 && Math.abs(e.clientY - lastTapY) < 30) {
            toggleZoom(e.clientX, e.clientY); lastTap = 0; dragged = true;
          } else { lastTap = now; lastTapX = e.clientX; lastTapY = e.clientY; }
        } else if (z.s === 1) {
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1);
          else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
        }
      } else if (z.s === 1 && moved > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        go(dx < 0 ? 1 : -1); dragged = true;
      }
      start = null;
    }
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
  }

  // ----- Zoom state: translate (x, y) then scale s, about the image centre
  var z = { s: 1, x: 0, y: 0 }, dragged = false, closeTimer = null;
  function dist(p) { return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; }
  function maxS() {
    var w = pic.getBoundingClientRect().width / z.s;
    var nat = pic.naturalWidth || w;
    return Math.max(4, Math.min(8, (nat / (w || 1)) * 2));
  }
  function clampS(s) { return Math.min(maxS(), Math.max(1, s)); }
  function center() {
    var r = pic.getBoundingClientRect();
    return { x: r.left + r.width / 2 - z.x, y: r.top + r.height / 2 - z.y, w: r.width / z.s, h: r.height / z.s };
  }
  function set(s, x, y) {
    var c = center(), sr = stage.getBoundingClientRect();
    if (s <= 1) { s = 1; x = 0; y = 0; }
    // keep the image covering the view where it is larger than the view
    var mx = Math.max(0, (c.w * s - sr.width) / 2) + Math.abs(c.x - (sr.left + sr.width / 2));
    var my = Math.max(0, (c.h * s - sr.height) / 2) + Math.abs(c.y - (sr.top + sr.height / 2));
    if (c.w * s <= sr.width) mx = 0;
    if (c.h * s <= sr.height) my = 0;
    z.s = s; z.x = Math.max(-mx, Math.min(mx, x)); z.y = Math.max(-my, Math.min(my, y));
    pic.style.transform = s === 1 ? '' : 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + s + ')';
    root.classList.toggle('is-zoomed', s > 1);
    if (btnOut) { btnOut.disabled = s <= 1; btnIn.disabled = s >= maxS() - 0.01; }
  }
  function zoomAt(s, px, py) {
    s = clampS(s);
    var c = center(), k = s / z.s;
    set(s, px - c.x - k * (px - c.x - z.x), py - c.y - k * (py - c.y - z.y));
  }
  function zoomBy(f) {
    var sr = stage.getBoundingClientRect();
    pic.classList.add('is-animating');
    zoomAt(z.s * f, sr.left + sr.width / 2, sr.top + sr.height / 2);
    setTimeout(function () { pic.classList.remove('is-animating'); }, 220);
  }
  function toggleZoom(px, py) {
    pic.classList.add('is-animating');
    if (z.s > 1) set(1, 0, 0); else zoomAt(2.5, px, py);
    setTimeout(function () { pic.classList.remove('is-animating'); }, 220);
  }
  function resetZoom() { z.s = 1; z.x = 0; z.y = 0; if (pic) { pic.style.transform = ''; root.classList.remove('is-zoomed'); btnOut.disabled = true; btnIn.disabled = false; } }

  var list = [], index = 0, opener = null, lastScroll = 0;

  function collect() {
    var seen = {};
    list = [];
    Array.prototype.forEach.call(document.images, function (img) {
      if (!isEligible(img) || !isShown(img)) return;
      var key = fullSrc(img);
      if (seen[key]) return;      // the same picture shown twice (cover and gallery)
      seen[key] = true;
      list.push(img);
    });
  }

  function show(i) {
    index = (i + list.length) % list.length;
    resetZoom();
    var img = list[index];
    var big = fullSrc(img);
    var text = captionFor(img);
    pic.classList.add('is-loading');
    pic.src = img.currentSrc || img.src;  // instant preview
    pic.alt = img.getAttribute('alt') || text || '';
    if (big !== pic.src) {
      var hi = new Image();
      hi.onload = function () { if (list[index] === img) { pic.src = big; pic.classList.remove('is-loading'); } };
      hi.src = big;
    } else {
      pic.classList.remove('is-loading');
    }
    cap.textContent = text;
    count.textContent = (index + 1) + ' / ' + list.length;
    var single = list.length < 2;
    btnPrev.hidden = single; btnNext.hidden = single;
    // warm the neighbours
    [1, -1].forEach(function (d) {
      var n = list[(index + d + list.length) % list.length];
      if (n) { var p = new Image(); p.src = fullSrc(n); }
    });
  }

  function open(img) {
    if (!root) build();
    collect();
    var i = list.indexOf(img);
    if (i < 0) {
      var key = img.getAttribute('src');
      i = list.findIndex(function (x) { return x.getAttribute('src') === key; });
    }
    if (i < 0) return;
    opener = img;
    lastScroll = window.scrollY;
    root.hidden = false;
    document.documentElement.classList.add('jg-viewer-open');
    show(i);
    btnClose.focus({ preventScroll: true });
  }

  function close() {
    if (!root || root.hidden) return;
    root.hidden = true;
    resetZoom();
    document.documentElement.classList.remove('jg-viewer-open');
    pic.removeAttribute('src');
    // return to the image the visitor reached, so they keep their place
    var target = list[index] || opener;
    if (target && target !== opener) {
      var r = target.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) {
        window.scrollTo({ top: window.scrollY + r.top - window.innerHeight / 3, behavior: 'auto' });
      }
    }
    if (target && target.focus) target.focus({ preventScroll: true });
  }

  function go(d) { if (list.length) show(index + d); }

  document.addEventListener('keydown', function (e) {
    if (!root || root.hidden) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('jg-zoomable')) {
        e.preventDefault(); open(e.target);
      }
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(1.6); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomBy(1 / 1.6); }
    else if (e.key === '0') { e.preventDefault(); resetZoom(); }
    else if (e.key === 'Home') { e.preventDefault(); show(0); }
    else if (e.key === 'End') { e.preventDefault(); show(list.length - 1); }
    else if (e.key === 'Tab') {
      // keep focus inside the viewer
      var f = [btnPrev, btnNext, btnOut, btnIn, btnClose].filter(function (b) { return !b.hidden && !b.disabled; });
      var at = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('img');
    if (!img || !isEligible(img)) return;
    e.preventDefault();
    e.stopPropagation();
    open(img);
  }, true);

  function mark() {
    Array.prototype.forEach.call(document.images, function (img) {
      if (!isEligible(img) || img.classList.contains('jg-zoomable')) return;
      img.classList.add('jg-zoomable');
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
      var label = captionFor(img);
      img.setAttribute('aria-label', 'Open image full screen' + (label ? ': ' + label : ''));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark);
  else mark();
})();
