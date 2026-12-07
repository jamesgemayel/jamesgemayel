/*
  Full-screen image viewer.
  Click (or press Enter on) any image to open it full screen at the largest
  available size. Left and right arrow keys, the on-screen arrows, or a
  horizontal swipe move through every image on the page in order. Esc closes.
  Images that are links (project cards) keep working as links.
*/
(function () {
  'use strict';

  var HIRES = window.JG_HIRES || {};
  var SKIP = '.menu, .footer2, .social02, .contacts02, .form5, .navbar, .jg-viewer';

  function fullSrc(img) {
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
    var item = img.closest('.jg-tile, .item, .item-wrapper, .card, .embla__slide');
    if (item) {
      var t = item.querySelector('.jg-tile__title, .item-title, .card-title, .mbr-gallery-title');
      if (t && t.textContent.trim()) return t.textContent.trim().replace(/\s+/g, ' ');
    }
    var alt = (img.getAttribute('alt') || '').trim();
    return alt;
  }

  // ----- Build the overlay once
  var root, stage, pic, cap, count, btnPrev, btnNext, btnClose;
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
      '<div class="jg-viewer__bar"><p class="jg-viewer__cap"></p><p class="jg-viewer__count" aria-live="polite"></p></div>';
    document.body.appendChild(root);
    stage = root.querySelector('.jg-viewer__stage');
    pic = root.querySelector('.jg-viewer__img');
    cap = root.querySelector('.jg-viewer__cap');
    count = root.querySelector('.jg-viewer__count');
    btnPrev = root.querySelector('.jg-viewer__prev');
    btnNext = root.querySelector('.jg-viewer__next');
    btnClose = root.querySelector('.jg-viewer__close');

    btnPrev.addEventListener('click', function (e) { e.stopPropagation(); go(-1); });
    btnNext.addEventListener('click', function (e) { e.stopPropagation(); go(1); });
    btnClose.addEventListener('click', function (e) { e.stopPropagation(); close(); });
    stage.addEventListener('click', function (e) { if (e.target === stage) close(); });

    // Swipe on touch screens; pinch-zoom is left to the browser.
    var x0 = null, y0 = null, multi = false;
    root.addEventListener('touchstart', function (e) {
      multi = e.touches.length > 1;
      if (multi) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    root.addEventListener('touchmove', function (e) { if (e.touches.length > 1) multi = true; }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (multi || x0 === null) { x0 = null; return; }
      if (window.visualViewport && window.visualViewport.scale > 1.05) { x0 = null; return; }
      var t = e.changedTouches[0];
      var dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) close();
    });
  }

  var list = [], index = 0, opener = null, lastScroll = 0;

  function collect() {
    var seen = {};
    list = [];
    Array.prototype.forEach.call(document.images, function (img) {
      if (!isEligible(img) || !isShown(img)) return;
      var key = img.getAttribute('src');
      if (seen[key]) return;      // carousels repeat their slides
      seen[key] = true;
      list.push(img);
    });
  }

  function show(i) {
    index = (i + list.length) % list.length;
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
    else if (e.key === 'Home') { e.preventDefault(); show(0); }
    else if (e.key === 'End') { e.preventDefault(); show(list.length - 1); }
    else if (e.key === 'Tab') {
      // keep focus inside the viewer
      var f = [btnPrev, btnNext, btnClose].filter(function (b) { return !b.hidden; });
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
