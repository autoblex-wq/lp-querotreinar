/* LP Quero Treinar — interações da versão de conversão.
   1. Cabeçalho sólido ao rolar + seção atual no menu.
   2. Seta "role" e barra fixa de CTA no celular.
   3. Abas dos vídeos (teclado incluso; pausa o vídeo ao trocar).
   4. Revelação ao rolar (IntersectionObserver, uma vez por elemento).
   5. Lightbox com zoom (pinça, arrastar, duplo toque, roda do mouse). */

(function () {
  "use strict";

  var doc = document.documentElement;
  var top = document.querySelector(".qt-top");
  var hint = document.querySelector(".qt-scroll-hint");
  var mbar = document.querySelector(".qt-mbar");
  var finalCta = document.getElementById("cta");

  /* ---------- 1 e 2: estado ligado à rolagem ---------- */
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;
    if (top) top.classList.toggle("is-solid", y > 40);
    if (hint) hint.classList.toggle("is-hidden", y > vh * 0.15);
    if (mbar) {
      // Aparece quando o texto do herói (preso na tela) já sumiu; some no
      // convite final, que tem os próprios botões.
      var finalTop = finalCta ? finalCta.getBoundingClientRect().top : Infinity;
      var finalBottom = finalCta ? finalCta.getBoundingClientRect().bottom : Infinity;
      var onFinal = finalTop < vh * 0.85 && finalBottom > 0;
      mbar.classList.toggle("is-on", y > vh * 0.45 && !onFinal);
    }
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  // Menu: marca a seção que está no meio da tela (nenhuma no herói).
  var navLinks = Array.prototype.slice.call(document.querySelectorAll(".qt-top__nav a"));
  if ("IntersectionObserver" in window && navLinks.length) {
    var targets = navLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var visible = [];
    var paint = function () {
      var on = -1;
      targets.forEach(function (el, i) { if (el && visible.indexOf(el) !== -1) on = i; });
      navLinks.forEach(function (a, i) { a.classList.toggle("is-on", i === on); });
    };
    var navIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var k = visible.indexOf(e.target);
        if (e.isIntersecting && k === -1) visible.push(e.target);
        if (!e.isIntersecting && k !== -1) visible.splice(k, 1);
      });
      paint();
    }, { rootMargin: "-45% 0px -50% 0px" });
    targets.forEach(function (el) { if (el) navIo.observe(el); });
  }

  /* ---------- 3: abas (cada lista de abas cuida só dos seus painéis) ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[role="tablist"]'), function (list) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    var vertical = list.getAttribute("aria-orientation") === "vertical";
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        if (!panel) return;
        if (on) {
          panel.hidden = false;
          panel.classList.remove("is-entering");
          void panel.offsetWidth;
          panel.classList.add("is-entering");
        } else {
          panel.hidden = true;
          var v = panel.querySelector("video");
          if (v && !v.paused) v.pause();
        }
      });
      if (focus) tab.focus();
    }
    // Avanço automático com barrinha de progresso na aba ativa. Para de vez
    // quando a pessoa escolhe uma aba ou dá play num vídeo; só pausa quando o
    // bloco sai da tela ou o mouse/foco está sobre ele.
    var stopAuto = function () {};
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (list.hasAttribute("data-auto") && !reduced && "IntersectionObserver" in window) {
      var box = list.parentElement, seen = false, over = false;
      var sync = function () { list.classList.toggle("is-paused", !seen || over); };
      list.classList.add("is-auto", "is-paused");
      stopAuto = function () { list.classList.remove("is-auto"); };
      list.addEventListener("animationend", function (e) {
        if (e.animationName !== "qt-tab-prog" || !list.classList.contains("is-auto")) return;
        var k = tabs.indexOf(e.target);
        if (k !== -1) select(tabs[(k + 1) % tabs.length], false);
      });
      new IntersectionObserver(function (en) { seen = en[0].isIntersecting; sync(); }, { threshold: 0.5 }).observe(box);
      box.addEventListener("mouseenter", function () { over = true; sync(); });
      box.addEventListener("mouseleave", function () { over = false; sync(); });
      box.addEventListener("play", stopAuto, true);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () {
        stopAuto();
        select(t, false);
        // Aba de vídeo: o clique já é o "play".
        if (t.hasAttribute("data-play")) {
          var pv = document.getElementById(t.getAttribute("aria-controls"));
          var vid = pv && pv.querySelector("video");
          if (vid) { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
        }
      });
      t.addEventListener("keydown", function (e) {
        var next = vertical ? "ArrowDown" : "ArrowRight", prev = vertical ? "ArrowUp" : "ArrowLeft";
        var n = null;
        if (e.key === next) n = tabs[(i + 1) % tabs.length];
        else if (e.key === prev) n = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") n = tabs[0];
        else if (e.key === "End") n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); stopAuto(); select(n, true); }
      });
    });
  });

  // Botões que levam a uma aba (ex.: "ver em vídeo" sobre a foto).
  Array.prototype.forEach.call(document.querySelectorAll("[data-goto]"), function (b) {
    b.addEventListener("click", function () {
      var t = document.getElementById(b.getAttribute("data-goto"));
      if (t) t.click();
    });
  });

  // Trilho de telas: bolinhas de paginação quando ele desliza (celular/tablet).
  Array.prototype.forEach.call(document.querySelectorAll(".qt-rail"), function (rail) {
    var lis = Array.prototype.slice.call(rail.children);
    if (lis.length < 2) return;
    var dots = document.createElement("div");
    dots.className = "qt-dots";
    dots.setAttribute("aria-hidden", "true");
    var btns = lis.map(function (li) {
      var d = document.createElement("button");
      d.type = "button"; d.tabIndex = -1;
      d.addEventListener("click", function () {
        rail.scrollTo({ left: li.offsetLeft - lis[0].offsetLeft, behavior: "smooth" });
      });
      dots.appendChild(d);
      return d;
    });
    rail.parentNode.insertBefore(dots, rail.nextSibling);
    var busy = false;
    function paintDots() {
      busy = false;
      var max = rail.scrollWidth - rail.clientWidth;
      dots.hidden = max < 8;
      if (max < 8) return;
      var on = 0, best = Infinity, x = rail.scrollLeft;
      if (x >= max - 4) on = lis.length - 1;
      else lis.forEach(function (li, i) {
        var dx = Math.abs(li.offsetLeft - lis[0].offsetLeft - x);
        if (dx < best) { best = dx; on = i; }
      });
      btns.forEach(function (d, i) { d.classList.toggle("is-on", i === on); });
    }
    rail.addEventListener("scroll", function () {
      if (!busy) { busy = true; requestAnimationFrame(paintDots); }
    }, { passive: true });
    window.addEventListener("resize", paintDots);
    paintDots();
  });

  // Um vídeo de cada vez na página inteira.
  document.addEventListener("play", function (e) {
    var vids = document.querySelectorAll("main video[controls]");
    Array.prototype.forEach.call(vids, function (v) { if (v !== e.target && !v.paused) v.pause(); });
  }, true);

  /* ---------- 4: revelação ---------- */
  if (doc.classList.contains("qt-rv")) {
    var items = Array.prototype.slice.call(document.querySelectorAll(".rv"));
    // Cascata curta entre irmãos revelados juntos.
    items.forEach(function (el) {
      var sibs = el.parentElement ? el.parentElement.querySelectorAll(":scope > .rv") : [];
      var idx = Array.prototype.indexOf.call(sibs, el);
      if (idx > 0) el.style.setProperty("--d", Math.min(idx, 6) * 0.07 + "s");
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
    // Segurança: se algo não disparar, nada fica escondido para sempre.
    window.addEventListener("load", function () {
      setTimeout(function () {
        items.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-in");
        });
      }, 400);
    });
  }

  /* ---------- 5: lightbox ---------- */
  var box = document.getElementById("qt-lightbox");
  if (box) {
    var img = box.querySelector("img");
    var closeBtn = box.querySelector(".qt-lightbox__close");
    var scale = 1, tx = 0, ty = 0, lockedY = 0;
    var startDist = 0, startScale = 1, startX = 0, startY = 0, startTx = 0, startTy = 0, lastTap = 0;
    var apply = function () { img.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + scale + ")"; };
    var reset = function () { scale = 1; tx = 0; ty = 0; apply(); };
    var open = function (src, alt) {
      img.src = src; img.alt = alt || "";
      reset();
      box.classList.add("open");
      lockedY = window.scrollY || window.pageYOffset;
      document.body.style.position = "fixed";
      document.body.style.top = -lockedY + "px";
      document.body.style.left = "0";
      document.body.style.right = "0";
      window.__qtScrubPaused = true;
      closeBtn.focus();
    };
    var close = function () {
      if (!box.classList.contains("open")) return;
      box.classList.remove("open");
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      var prev = doc.style.scrollBehavior;
      doc.style.scrollBehavior = "auto";
      window.scrollTo(0, lockedY);
      doc.style.scrollBehavior = prev;
      window.__qtScrubPaused = false;
    };
    Array.prototype.forEach.call(document.querySelectorAll("[data-zoom]"), function (el) {
      el.addEventListener("click", function () { open(el.currentSrc || el.src, el.alt); });
    });
    closeBtn.addEventListener("click", close);
    box.addEventListener("click", function (e) {
      if (e.target === box || (e.target === img && scale === 1)) close();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    window.addEventListener("pagehide", close);
    window.addEventListener("popstate", close);
    box.addEventListener("wheel", function (e) {
      e.preventDefault();
      scale = Math.min(6, Math.max(1, scale * (e.deltaY < 0 ? 1.15 : 0.87)));
      if (scale === 1) { tx = 0; ty = 0; }
      apply();
    }, { passive: false });
    var dist = function (t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); };
    box.addEventListener("touchstart", function (e) {
      if (e.touches.length === 2) { startDist = dist(e.touches); startScale = scale; }
      else if (e.touches.length === 1) {
        startX = e.touches[0].clientX; startY = e.touches[0].clientY; startTx = tx; startTy = ty;
        var now = Date.now();
        if (now - lastTap < 300) { if (scale > 1) reset(); else { scale = 2.5; apply(); } }
        lastTap = now;
      }
    }, { passive: true });
    box.addEventListener("touchmove", function (e) {
      e.preventDefault();
      if (e.touches.length === 2) { scale = Math.min(6, Math.max(1, startScale * dist(e.touches) / startDist)); apply(); }
      else if (e.touches.length === 1 && scale > 1) {
        tx = startTx + (e.touches[0].clientX - startX);
        ty = startTy + (e.touches[0].clientY - startY);
        apply();
      }
    }, { passive: false });
    box.addEventListener("touchend", function () { if (scale === 1) { tx = 0; ty = 0; apply(); } });
  }

  var ano = document.getElementById("qt-ano");
  if (ano) ano.textContent = String(new Date().getFullYear());
})();
