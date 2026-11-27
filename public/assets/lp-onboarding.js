/* Herói animado: um onboarding contado pela rolagem.
   O palco fica preso na tela e uma "câmera" passeia pelos três aparelhos:
     1. computador (o profissional monta o treino)
     2. celular (o aluno recebe e abre o treino)
     3. relógio (o aluno treina com série, carga e descanso)
     4. todos juntos (o treino feito volta para o painel)
   Tudo é transform/opacity, calculado a partir de um progresso p (0..1) que
   segue a rolagem com uma suavização leve. Sem movimento reduzido, o herói
   fica parado no primeiro quadro (texto + aparelhos).

   Também cuida dos relógios da seção "No relógio": as três telas trocam
   juntas (início, série, descanso, exercícios, cardio) enquanto estão na tela. */

(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- utilidades ---------- */
  var clamp = function (n, a, b) { return n < a ? a : n > b ? b : n; };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  // Trilha: [[p, valor|objeto], ...] -> valor no ponto p (com easing entre chaves).
  var track = function (keys, p) {
    if (p <= keys[0][0]) return keys[0][1];
    for (var i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        var a = keys[i - 1], b = keys[i];
        var t = ease((p - a[0]) / (b[0] - a[0] || 1));
        if (typeof a[1] === "number") return lerp(a[1], b[1], t);
        var o = {};
        for (var k in b[1]) o[k] = lerp(a[1][k] != null ? a[1][k] : b[1][k], b[1][k], t);
        return o;
      }
    }
    return keys[keys.length - 1][1];
  };

  /* ================= Herói ================= */
  var sec = document.getElementById("inicio");
  var view = sec && sec.querySelector(".ob-view");
  var rig = sec && sec.querySelector(".ob-rig");

  if (sec && view && rig) {
    // Com movimento reduzido o palco não prende: fica só o primeiro quadro,
    // enquadrado pela mesma câmera.
    if (reduce) { rig.style.left = "0"; rig.style.top = "0"; rig.style.transformOrigin = "0 0"; }
    else sec.classList.add("is-on");

    var $ = function (s) { return sec.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(sec.querySelectorAll(s)); };

    /* Enquadramentos da câmera, em pixels do "rig" (1000 x 640). */
    var FOCO = {
      todos: { x: 20, y: 150, w: 960, h: 470, pad: 0.94 },
      mac: { x: 125, y: 10, w: 730, h: 490, pad: 0.92 },
      cel: { x: 742, y: 180, w: 232, h: 456, pad: 0.88 },
      rel: { x: 26, y: 262, w: 176, h: 236, pad: 0.8 },
    };
    /* Linha do tempo (p de 0 a 1). Sem pausa no começo: a primeira rolagem
       já tira o texto e leva a câmera ao computador. */
    var CAMERA = [[0, "todos"], [0.14, "mac"], [0.3, "mac"], [0.4, "cel"], [0.58, "cel"], [0.67, "rel"], [0.82, "rel"], [0.91, "todos"], [1, "todos"]];

    /* Aparelhos: deslocamento (x, y em px do rig) e opacidade por capítulo. */
    var DEV = {
      mac: { el: $(".ob-dev--mac"), keys: [[0, { x: 0, y: 0, o: 1 }], [0.3, { x: 0, y: 0, o: 1 }], [0.4, { x: 0, y: 0, o: 0.06 }], [0.58, { x: 0, y: 0, o: 0.06 }], [0.67, { x: 0, y: 0, o: 0 }], [0.82, { x: 0, y: 0, o: 0 }], [0.91, { x: 0, y: 0, o: 1 }]] },
      cel: { el: $(".ob-dev--phone"), keys: [[0, { x: 0, y: 0, o: 1 }], [0.14, { x: 150, y: 30, o: 0.12 }], [0.3, { x: 150, y: 30, o: 0.12 }], [0.4, { x: 0, y: 0, o: 1 }], [0.58, { x: 0, y: 0, o: 1 }], [0.67, { x: 0, y: 0, o: 0.14 }], [0.82, { x: 0, y: 0, o: 0.14 }], [0.91, { x: 0, y: 0, o: 1 }]] },
      rel: { el: $(".ob-dev--watch"), keys: [[0, { x: 0, y: 0, o: 1 }], [0.14, { x: -130, y: 30, o: 0 }], [0.3, { x: -130, y: 30, o: 0 }], [0.4, { x: 0, y: 0, o: 0.1 }], [0.58, { x: 0, y: 0, o: 0.1 }], [0.67, { x: 0, y: 0, o: 1 }], [0.91, { x: 0, y: 0, o: 1 }]] },
    };

    /* Telas: cada janela [início, fim] troca para a próxima tela. */
    var TELAS = [
      { box: $(".dv-mac .ob-scr"), modo: "fade", janelas: [[0.18, 0.24], [0.86, 0.9]] },
      { box: $(".dv-phone .ob-scr"), modo: "push", janelas: [[0.48, 0.53], [0.87, 0.91]] },
      { box: $(".dv-watch .ob-scr"), modo: "zoom", janelas: [[0.69, 0.72], [0.745, 0.775], [0.87, 0.9]] },
    ].map(function (t) { t.imgs = t.box ? Array.prototype.slice.call(t.box.querySelectorAll(":scope > img")) : []; return t; });

    /* Textos dos capítulos. */
    var TXT = [
      { el: $(".ob-txt--hero"), keys: [[0, { o: 1, y: 0 }], [0.065, { o: 0, y: -36 }]] },
      { el: $('[data-ob="1"]'), keys: [[0.06, { o: 0, y: 36 }], [0.12, { o: 1, y: 0 }], [0.3, { o: 1, y: 0 }], [0.35, { o: 0, y: -36 }]] },
      { el: $('[data-ob="2"]'), keys: [[0.35, { o: 0, y: 36 }], [0.4, { o: 1, y: 0 }], [0.58, { o: 1, y: 0 }], [0.63, { o: 0, y: -36 }]] },
      { el: $('[data-ob="3"]'), keys: [[0.63, { o: 0, y: 36 }], [0.68, { o: 1, y: 0 }], [0.82, { o: 1, y: 0 }], [0.86, { o: 0, y: -36 }]] },
      { el: $('[data-ob="4"]'), keys: [[0.86, { o: 0, y: 36 }], [0.91, { o: 1, y: 0 }], [1, { o: 1, y: 0 }]] },
    ];
    var CAP = [[0.06, 0.35], [0.35, 0.63], [0.63, 0.86], [0.86, 1]];
    var ALVO_CAP = [0.22, 0.5, 0.75, 0.97];
    var steps = $$(".ob-steps button");

    /* Detalhes: notificação, toque, vibração, aviso no painel, sincronia. */
    var banner = $(".ob-banner"), toast = $(".ob-toast");
    var taps = $$(".ob-tap");
    var TAP = [[0.455, 0.478]];
    var BANNER = [[0.4, 0], [0.425, 1], [0.448, 1], [0.462, 0]];
    var VIBRA = 0.778, SYNC = 0.88, TOAST = [[0.915, 0], [0.945, 1]];
    var watchPop = $(".ob-dev--watch .dv-watch");
    var paths = $$(".ob-sync path"), dots = $$(".ob-sync circle");
    var lens = paths.map(function (pa) { try { return pa.getTotalLength(); } catch (e) { return 300; } });
    paths.forEach(function (pa, i) { pa.style.strokeDasharray = lens[i] + " " + lens[i]; });

    /* ---------- medidas ---------- */
    var area = { w: 1, h: 1 }, topo = 0, curso = 1, vh = window.innerHeight, largura = window.innerWidth;
    var mobile = false;
    var medir = function () {
      vh = window.innerHeight;
      area.w = view.clientWidth; area.h = view.clientHeight;
      var r = sec.getBoundingClientRect();
      topo = r.top + (window.scrollY || window.pageYOffset);
      curso = Math.max(1, sec.offsetHeight - vh);
      mobile = window.matchMedia("(max-width: 860px)").matches;
    };

    var cam = function (nome) {
      var f = FOCO[nome];
      var s = Math.min(area.w * f.pad / f.w, area.h * f.pad / f.h);
      // Visão geral: no celular corta um pouco das bordas para os aparelhos ficarem maiores.
      if (nome === "todos") s = Math.min(s, area.w / (mobile ? 900 : 1000));
      return { cx: f.x + f.w / 2, cy: f.y + f.h / 2, s: s };
    };
    var camera = function (p) {
      if (p <= CAMERA[0][0]) return cam(CAMERA[0][1]);
      for (var i = 1; i < CAMERA.length; i++) {
        if (p <= CAMERA[i][0]) {
          var a = cam(CAMERA[i - 1][1]), b = cam(CAMERA[i][1]);
          var t = ease((p - CAMERA[i - 1][0]) / (CAMERA[i][0] - CAMERA[i - 1][0]));
          return { cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), t)) };
        }
      }
      return cam(CAMERA[CAMERA.length - 1][1]);
    };

    // Posição "contínua" na lista de telas: 1.4 = 40% da troca da tela 1 para a 2.
    var posTela = function (janelas, p) {
      var pos = 0;
      for (var i = 0; i < janelas.length; i++) {
        var a = janelas[i][0], b = janelas[i][1];
        if (p >= b) pos = i + 1;
        else if (p > a) { pos = i + ease((p - a) / (b - a)); break; }
        else break;
      }
      return pos;
    };
    var pintarTelas = function (t, p) {
      var pos = posTela(t.janelas, p);
      t.imgs.forEach(function (img, k) {
        var d = k - pos, st = img.style;
        if (d >= 1 || d <= -1) { st.opacity = "0"; st.visibility = "hidden"; return; }
        st.visibility = "visible";
        if (t.modo === "push") {
          // Como a navegação do iOS: a nova entra da direita, a antiga recua e escurece.
          if (d > 0) { st.opacity = "1"; st.transform = "translate3d(" + (d * 100) + "%,0,0)"; st.filter = ""; st.zIndex = 2; }
          else { st.opacity = "1"; st.transform = "translate3d(" + (d * 28) + "%,0,0)"; st.filter = "brightness(" + (1 + d * 0.55) + ")"; st.zIndex = 1; }
        } else if (t.modo === "zoom") {
          // Como o watchOS: a nova cresce de leve, a antiga encolhe e some.
          if (d > 0) { st.opacity = String(1 - d); st.transform = "scale(" + (1 + d * 0.14) + ")"; }
          else { st.opacity = String(1 + d); st.transform = "scale(" + (1 + d * 0.1) + ")"; }
        } else {
          if (d > 0) { st.opacity = String(1 - d); st.transform = "translate3d(0," + (d * 4) + "%,0)"; st.zIndex = 2; }
          else { st.opacity = "1"; st.transform = ""; st.zIndex = 1; }
        }
      });
    };

    var mostrar = function (el, o, y) {
      if (!el) return;
      el.style.opacity = o.toFixed(3);
      el.style.transform = y ? "translate3d(0," + y.toFixed(1) + "px,0)" : "";
      el.style.visibility = o < 0.02 ? "hidden" : "visible";
    };

    var pintar = function (p) {
      // Câmera
      var c = camera(p);
      var tx = area.w / 2 - c.cx * c.s, ty = area.h / 2 - c.cy * c.s;
      rig.style.transform = "translate3d(" + tx.toFixed(2) + "px," + ty.toFixed(2) + "px,0) scale(" + c.s.toFixed(4) + ")";

      // Aparelhos
      for (var k in DEV) {
        var d = DEV[k], v = track(d.keys, p);
        if (!d.el) continue;
        var x = v.x;
        if (k === "rel" && watchPop) {
          // Vibra quando o descanso acaba.
          var t = clamp((p - VIBRA) / 0.03, 0, 1);
          watchPop.style.transform = t > 0 && t < 1 ? "translate3d(" + (Math.sin(t * Math.PI * 10) * 3 * (1 - t)).toFixed(2) + "px,0,0)" : "";
        }
        d.el.style.transform = "translate3d(" + x.toFixed(1) + "px," + v.y.toFixed(1) + "px,0)";
        d.el.style.opacity = v.o.toFixed(3);
      }

      TELAS.forEach(function (t) { pintarTelas(t, p); });

      // Textos e progresso
      TXT.forEach(function (t) { var v = track(t.keys, p); mostrar(t.el, v.o, v.y); });
      steps.forEach(function (b, i) {
        var f = clamp((p - CAP[i][0]) / (CAP[i][1] - CAP[i][0]), 0, 1);
        b.style.setProperty("--f", f.toFixed(3));
        b.classList.toggle("is-on", p >= CAP[i][0] && p < CAP[i][1] + (i === 3 ? 1 : 0));
      });

      // Notificação no celular
      if (banner) {
        var b = track(BANNER, p);
        banner.style.opacity = b.toFixed(3);
        banner.style.transform = "translate3d(0," + ((1 - b) * -140).toFixed(1) + "%,0)";
      }
      // Toques na tela
      taps.forEach(function (el, i) {
        var t = clamp((p - TAP[i][0]) / (TAP[i][1] - TAP[i][0]), 0, 1);
        var o = t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI) * 0.95;
        el.style.opacity = o.toFixed(3);
        el.style.transform = "scale(" + (0.4 + t * 1.2).toFixed(3) + ")";
      });
      // Sincronia relógio/celular -> painel, e o aviso no computador
      paths.forEach(function (pa, i) {
        var t = clamp((p - SYNC - i * 0.008) / 0.045, 0, 1);
        pa.style.strokeDashoffset = (lens[i] * (1 - ease(t))).toFixed(1);
        pa.style.opacity = (t > 0 ? 1 - clamp((p - SYNC - 0.07) / 0.03, 0, 1) * 0.6 : 0).toFixed(3);
        var dot = dots[i];
        if (dot) {
          var pt = pa.getPointAtLength(lens[i] * ease(t));
          dot.setAttribute("cx", pt.x.toFixed(1)); dot.setAttribute("cy", pt.y.toFixed(1));
          dot.style.opacity = t > 0 && t < 1 ? "1" : "0";
        }
      });
      if (toast) {
        var q = track(TOAST, p);
        toast.style.opacity = q.toFixed(3);
        toast.style.transform = "translate3d(" + ((1 - q) * 60).toFixed(1) + "px,0,0) scale(" + (0.96 + q * 0.04).toFixed(3) + ")";
      }
    };

    /* ---------- laço: segue a rolagem com suavização ---------- */
    var alvo = 0, atual = 0, rodando = false, ultimo = 0;
    var lerAlvo = function () {
      if (reduce) { alvo = 0; return; }
      var y = window.scrollY || window.pageYOffset;
      alvo = clamp((y - topo) / curso, 0, 1);
    };
    var quadro = function (agora) {
      var dt = ultimo ? Math.min(64, agora - ultimo) : 16.7;
      ultimo = agora;
      var k = 1 - Math.pow(1 - 0.16, dt / 16.7);
      atual += (alvo - atual) * k;
      if (Math.abs(alvo - atual) < 0.0004) atual = alvo;
      window.__qtObP = atual;
      pintar(atual);
      if (atual !== alvo) requestAnimationFrame(quadro);
      else { rodando = false; ultimo = 0; }
    };
    var acordar = function () {
      lerAlvo();
      if (!rodando) { rodando = true; requestAnimationFrame(quadro); }
    };

    if (!reduce) window.addEventListener("scroll", acordar, { passive: true });
    window.addEventListener("resize", function () {
      // No celular a barra de endereço muda a altura: só remede quando a largura muda.
      if (window.innerWidth === largura && mobile) { area.h = view.clientHeight; pintar(atual); return; }
      largura = window.innerWidth;
      medir(); lerAlvo(); atual = alvo; pintar(atual);
    });
    window.addEventListener("load", function () { medir(); lerAlvo(); atual = alvo; pintar(atual); });

    // Barra de capítulos: leva até o começo de cada capítulo.
    steps.forEach(function (b, i) {
      b.addEventListener("click", function () {
        window.scrollTo({ top: topo + ALVO_CAP[i] * curso, behavior: "smooth" });
      });
    });

    medir(); lerAlvo(); atual = alvo; pintar(atual);
  }

  /* ================= Seção do relógio ================= */
  var relogios = Array.prototype.slice.call(document.querySelectorAll(".dv-cycle"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".qt-watch-telas li"));
  if (relogios.length) {
    var n = relogios[0].querySelectorAll(":scope > img").length;
    var idx = 0, timer = null;
    var ir = function (i) {
      relogios.forEach(function (box, r) {
        setTimeout(function () {
          Array.prototype.forEach.call(box.querySelectorAll(":scope > img"), function (img, k) {
            img.classList.toggle("is-on", k === i);
            img.classList.toggle("is-out", k === (i - 1 + n) % n && k !== i);
          });
        }, r * 120);
      });
      chips.forEach(function (c, k) { c.classList.toggle("is-on", k === i); });
    };
    ir(0);
    if (!reduce && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !timer) timer = setInterval(function () { idx = (idx + 1) % n; ir(idx); }, 2300);
          else if (!e.isIntersecting && timer) { clearInterval(timer); timer = null; }
        });
      }, { threshold: 0.35 });
      io.observe(relogios[0].closest(".qt-watches") || relogios[0]);
    }
    chips.forEach(function (c, k) {
      c.addEventListener("click", function () { idx = k; ir(k); });
    });
  }
})();
