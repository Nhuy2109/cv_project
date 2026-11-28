/* =========================================================
   HIỆU ỨNG CUỘN + CHUYỂN TRANG cho các trang con
   (an toàn khi gắn vào trang chủ: chỉ chạy phần chuyển trang)
   ========================================================= */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  /* ---------- 1. Tấm màn chuyển trang ---------- */
  var cur = document.createElement("div");
  cur.className = "curtain";
  cur.setAttribute("aria-hidden", "true");
  for (var k = 0; k < 5; k++) cur.appendChild(document.createElement("i"));
  document.body.appendChild(cur);

  function reveal() {
    cur.classList.add("out");
    setTimeout(function () {
      cur.classList.add("reset");
      cur.classList.remove("out");
      void cur.offsetWidth;
      cur.classList.remove("reset");
    }, 1100);
  }
  function enter() {
    if (root.classList.contains("is-entering")) {
      requestAnimationFrame(function () {
        root.classList.remove("is-entering");
        requestAnimationFrame(reveal);
      });
    }
  }
  if (document.readyState === "complete") enter(); else window.addEventListener("load", enter);

  window.addEventListener("pageshow", function (e) {
    if (e.persisted) { cur.classList.remove("on"); }
  });

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var h = a.getAttribute("href");
    if (!h || h.charAt(0) === "#" || a.target === "_blank" || a.hasAttribute("download")) return;
    if (/^(mailto:|tel:|https?:)/i.test(h) && a.hostname !== location.hostname) return;
    if (reduce) return;
    e.preventDefault();
    cur.classList.add("on");
    setTimeout(function () { location.href = a.href; }, 800);
  });

  /* ---------- Các hiệu ứng cuộn chỉ chạy ở trang con ---------- */
  if (!document.body.classList.contains("page")) return;

  function $(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 2. Hiện dần khi cuộn tới ---------- */
  var rv = $(".rv");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: .15, rootMargin: "0px 0px -6% 0px" });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add("in"); });

  /* ---------- 3. Chữ sáng dần từng từ ---------- */
  var words = $(".words").map(function (p) {
    var parts = p.textContent.trim().split(/\s+/);
    p.textContent = "";
    var spans = parts.map(function (w) {
      var s = document.createElement("span"); s.className = "w"; s.textContent = w; p.appendChild(s); p.appendChild(document.createTextNode(" ")); return s;
    });
    return { el: p, spans: spans };
  });

  /* ---------- 4. Các phần tử cuộn khác ---------- */
  var stacks = $(".stack").map(function (st) { return $(".scard", st); });
  var tls = $(".tl");
  var steps = $(".tl-step");
  var srows = $(".srow");
  var mqs = $(".mq").map(function (m) {
    var tr = m.querySelector(".mq-track");
    var html = tr.innerHTML; tr.innerHTML = html + html + html;
    return { el: m, tr: tr, dir: m.classList.contains("alt") ? 1 : -1, w: 0 };
  });
  var drift = $("[data-drift]");

  function measure() { mqs.forEach(function (m) { m.w = m.tr.scrollWidth / 3; }); }
  measure(); window.addEventListener("resize", measure); window.addEventListener("load", measure);

  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight, sy = window.pageYOffset;

    words.forEach(function (g) {
      var r = g.el.getBoundingClientRect();
      var p = clamp((vh * .82 - r.top) / (r.height + vh * .25), 0, 1);
      var n = Math.round(p * g.spans.length);
      g.spans.forEach(function (s, i) { s.classList.toggle("lit", i < n); });
    });

    if (window.innerWidth > 860) {
      stacks.forEach(function (cards) {
        cards.forEach(function (c, i) {
          var nx = cards[i + 1];
          if (!nx) { c.style.setProperty("--s", 1); return; }
          var cr = c.getBoundingClientRect(), nr = nx.getBoundingClientRect();
          var cover = clamp((cr.bottom - nr.top) / cr.height, 0, 1);
          c.style.setProperty("--s", (1 - .05 * cover).toFixed(4));
        });
      });
    }

    tls.forEach(function (t) {
      var r = t.getBoundingClientRect();
      t.style.setProperty("--tl", clamp((vh * .55 - r.top) / r.height, 0, 1).toFixed(4));
    });
    steps.forEach(function (s) { s.classList.toggle("on", s.getBoundingClientRect().top < vh * .55); });

    srows.forEach(function (s) { if (s.getBoundingClientRect().top < vh * .85) s.classList.add("seen"); });

    mqs.forEach(function (m) {
      if (!m.w) return;
      var r = m.el.getBoundingClientRect();
      var off = ((sy * .45) % m.w);
      var x = m.dir < 0 ? -off - m.w * 0.0 : -m.w + off;
      m.tr.style.transform = "translate3d(" + x.toFixed(1) + "px,0,0)";
    });

    drift.forEach(function (d) {
      var f = parseFloat(d.getAttribute("data-drift")) || .1;
      var r = d.getBoundingClientRect();
      var y = (r.top + r.height / 2 - vh / 2) * -f;
      d.style.transform = "translate3d(0," + y.toFixed(1) + "px,0)";
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  update();

  /* ---------- 5. Mở/đóng hàng kỹ năng (cho điện thoại và bàn phím) ---------- */
  srows.forEach(function (s, i) {
    var b = s.querySelector(".srow-head");
    if (i === 0) { s.classList.add("open"); b.setAttribute("aria-expanded", "true"); }
    b.addEventListener("click", function () {
      var o = s.classList.toggle("open"); b.setAttribute("aria-expanded", o ? "true" : "false");
    });
  });

  /* ---------- 6. Nút về đầu trang ---------- */
  $("[data-top]").forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  });
})();
