// Ohayo Mart landing — dependency-free interactions
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const LANGS = ["en", "vi", "ja"];
  let lang = "en";
  const t = k => (I18N[lang][k] !== undefined ? I18N[lang][k] : I18N.en[k]);
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* ───────── tiny sound kit (all generated, all optional) ───────── */
  let ctx;
  function tone(freq, at, dur, { type = "sine", vol = 0.12 } = {}) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime + at;
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + dur + 0.05);
    } catch (_) { /* no audio, no problem */ }
  }
  const sfx = {
    chime: () => { tone(659.3, 0, 1.1); tone(523.3, 0.42, 1.2); },          // generic two-tone door chime
    beep: () => tone(1760, 0, 0.12, { type: "square", vol: 0.05 }),         // barcode scanner
    clack: () => [0, .09, .2, .28, .37].forEach((d, i) => tone(320 + i * 40, d, 0.06, { type: "triangle", vol: 0.09 })), // wooden omikuji box
    pop: () => tone(880, 0, 0.09, { type: "triangle", vol: 0.07 }),
    coin: () => { tone(1318, 0, 0.18, { type: "triangle", vol: 0.06 }); tone(1975, 0.07, 0.3, { type: "triangle", vol: 0.05 }); },
  };

  /* ───────── language ───────── */
  function applyLang(l) {
    lang = LANGS.includes(l) ? l : "en";
    document.documentElement.lang = lang;
    document.body.className = document.body.className.replace(/\blang-\w+/, "") + " lang-" + lang;
    document.title = t("doc.title");
    $('meta[name="description"]').setAttribute("content", t("doc.desc"));
    $$("[data-i18n]").forEach(el => {
      const v = t(el.dataset.i18n);
      el.textContent = v; el.hidden = v === "";
    });
    $$("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    $$(".langs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
    greet(); buildTicker(); buildShelf();
    nekoLine = 0; $("#nekoBubble").textContent = t("neko.lines")[0];
    if (lastKuji >= 0) showKuji(lastKuji, false);
    try { localStorage.setItem("ohayo-lang", lang); } catch (_) {}
  }
  $$(".langs button").forEach(b => b.addEventListener("click", () => {
    applyLang(b.dataset.lang);
    const u = new URL(location.href); u.searchParams.set("lang", lang); history.replaceState(null, "", u);
  }));

  // greeting follows the visitor's clock, like the shop's day cycle
  function greet() {
    const h = new Date().getHours();
    const i = h >= 5 && h < 11 ? 0 : h >= 11 && h < 18 ? 1 : 2;
    const jp = I18N.ja.greet[i];
    $("#greet").textContent = lang === "ja" ? `${jp}、${t("greet.who")}` : `${jp} · ${t("greet")[i]}, ${t("greet.who")}`;
  }

  /* ───────── goods: ticker + shelf ───────── */
  const nameOf = g => (lang === "vi" ? g[2] : lang === "ja" ? g[3] : g[1]);
  const price = n => (lang === "ja" ? n.toLocaleString("ja-JP") + "円" : "¥" + n.toLocaleString("en-US"));
  const img = (sku, alt) => `<img src="assets/goods/${sku}.png" alt="${alt}" width="160" height="160" loading="lazy" draggable="false">`;

  function buildTicker() {
    const tags = GOODS.map(g => `<div class="tag">${img(g[0], "")}<div><b>${g[3]}</b><span>${price(g[4])}</span></div></div>`).join("");
    $("#ticker").innerHTML = tags + tags; // doubled for a seamless loop
  }
  function buildShelf() {
    let html = "";
    for (let r = 0; r < 3; r++) {
      html += `<div class="tier">` + GOODS.slice(r * 8, r * 8 + 8).map(g =>
        `<div class="col"><button class="good" type="button" data-jp="${g[3]}" aria-label="${nameOf(g)}">${img(g[0], nameOf(g))}</button>
         <span class="talker" data-c="${g[5]}"><i>${nameOf(g)}</i><b>${price(g[4])}</b></span></div>`).join("") + `</div>`;
    }
    $("#shelf").innerHTML = html;
  }
  $("#shelf").addEventListener("click", e => {
    const b = e.target.closest(".good");
    if (!b) return;
    restart(b, "hop"); sfx.pop();
    const pop = document.createElement("span");
    pop.className = "pop"; pop.textContent = `${b.dataset.jp} ${t("pop")}`;
    b.appendChild(pop); setTimeout(() => pop.remove(), 1200);
  });

  /* ───────── noren: wind from the cursor + door chime ───────── */
  const noren = $("#noren"), flaps = $$(".nr-flap", noren);
  noren.addEventListener("click", () => {
    restart(noren, "rung"); sfx.chime();
    clearTimeout(noren._t); noren._t = setTimeout(() => noren.classList.remove("rung"), 1600);
    flaps.forEach((f, i) => (f._v += (i % 2 ? -1 : 1) * 4));
  });
  flaps.forEach(f => { f._a = 0; f._v = 0; });
  if (!reduce) {
    let lastX = null;
    addEventListener("pointermove", e => {
      if (lastX !== null) {
        const r = noren.getBoundingClientRect();
        const near = Math.max(0, 1 - Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) / 420);
        const push = Math.max(-5, Math.min(5, (e.clientX - lastX) * 0.2)) * near;
        flaps.forEach((f, i) => (f._v += push * (0.7 + 0.12 * i)));
      }
      lastX = e.clientX;
    }, { passive: true });
    (function swing() { // damped spring per flap
      flaps.forEach(f => {
        f._v += -f._a * 0.08; f._v *= 0.9; f._a += f._v * 0.16;
        f._a = Math.max(-4, Math.min(4, f._a));
        f.style.rotate = f._a.toFixed(2) + "deg";
      });
      requestAnimationFrame(swing);
    })();
  }

  /* ───────── hero: parallax + tilting card + petal burst ───────── */
  const hero = $("#hero"), card = $("#heroCard"), bg = $("#heroBg");
  if (finePointer && !reduce) {
    hero.addEventListener("pointermove", e => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      bg.style.transform = `scale(1.05) translate(${(-x * 14).toFixed(1)}px, ${(-y * 8).toFixed(1)}px)`;
      const c = card.getBoundingClientRect();
      const cx = (e.clientX - c.left) / c.width - 0.5, cy = (e.clientY - c.top) / c.height - 0.5;
      if (Math.abs(cx) < 0.8 && Math.abs(cy) < 0.8) {
        card.style.setProperty("--rx", (cx * 6).toFixed(2) + "deg");
        card.style.setProperty("--ry", (-cy * 6).toFixed(2) + "deg");
      } else { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); }
    });
    hero.addEventListener("pointerleave", () => {
      bg.style.transform = ""; card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
    });
  }
  hero.addEventListener("click", e => {
    if (reduce || e.target.closest("button, a, .hero-card, .notice")) return;
    for (let i = 0; i < 12; i++) petal(e.clientX, e.clientY, true);
  });

  /* ───────── scroll reveals: fade-up, brush underline, hanko stamps ───────── */
  const io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add("in");
    io.unobserve(en.target);
  }), { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });
  $$(".reveal").forEach(el => io.observe(el));
  $$(".slip, .polaroid").forEach(el => el.addEventListener("mouseenter", () => {
    const h = $(".hanko", el); if (h && el.classList.contains("in")) restart(h, "restamp");
  }));

  /* ───────── maneki-neko ───────── */
  const neko = $("#neko"), bubble = $("#nekoBubble");
  let nekoLine = 0;
  neko.addEventListener("click", e => {
    restart(neko, "wave"); restart(bubble, "boing"); sfx.coin();
    const lines = t("neko.lines");
    bubble.textContent = lines[++nekoLine % lines.length];
    const r = neko.parentElement.getBoundingClientRect();
    for (let i = 0; i < 5; i++) coin(e.clientX - r.left, e.clientY - r.top, i);
  });
  neko.addEventListener("animationend", e => { if (e.animationName === "wave") neko.classList.remove("wave"); });
  function coin(x, y, i) {
    const c = document.createElement("span");
    c.className = "fly-coin";
    c.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.random() * 160 - 80).toFixed(0)}px;--dy:${(-120 - Math.random() * 90).toFixed(0)}px;animation-delay:${i * 45}ms`;
    neko.parentElement.appendChild(c); setTimeout(() => c.remove(), 1400);
  }

  /* ───────── omikuji ───────── */
  const box = $("#kujiBox"), paper = $("#kujiPaper");
  let lastKuji = -1, busy = false;
  function showKuji(i, animate = true) {
    const k = KUJI[i];
    $("#kujiRank").textContent = k[0];
    $("#kujiGloss").textContent = lang === "ja" ? "" : lang === "vi" ? k[2] : k[1];
    $("#kujiMsg").textContent = lang === "ja" ? k[5] : lang === "vi" ? k[4] : k[3];
    $("#kujiRank").classList.toggle("lucky", i === 0);
    paper.hidden = false;
    $("#kujiHint").textContent = t("kuji.again");
    if (animate) restart(paper, "unfold");
  }
  box.addEventListener("click", () => {
    if (busy) return;
    busy = true; box.classList.remove("drawn");
    restart(box, "shake"); sfx.clack();
    setTimeout(() => {
      let i; do { i = Math.floor(Math.random() * KUJI.length); } while (i === lastKuji);
      lastKuji = i; box.classList.add("drawn"); showKuji(i); busy = false;
    }, reduce ? 0 : 750);
  });

  /* ───────── barcode: scan it ───────── */
  const bar = $("#barcode");
  bar.addEventListener("click", () => { restart(bar, "scanned"); sfx.beep(); });

  /* ───────── sakura petals (in-game petal VFX sprite) ───────── */
  const petalBox = $("#petals");
  function petal(x, y, burst) {
    const p = document.createElement("span");
    const s = 12 + Math.random() * 12, dur = burst ? 2.2 + Math.random() * 1.6 : 9 + Math.random() * 8;
    p.className = "petal" + (burst ? " burst" : "");
    p.style.cssText = `left:${burst ? x : Math.random() * innerWidth}px;top:${burst ? y : -40}px;width:${s}px;height:${s}px;animation-duration:${dur}s;` +
      (burst ? `--dx:${(Math.random() * 240 - 120).toFixed(0)}px;--dy:${(Math.random() * 160 - 40).toFixed(0)}px;`
             : `--dx:${(Math.random() * 30 - 8).toFixed(1)}vw;`) +
      `--rot:${Math.round(Math.random() * 720 - 360)}deg`;
    petalBox.appendChild(p);
    setTimeout(() => p.remove(), dur * 1000);
  }
  if (!reduce) {
    const ambient = () => { if (!document.hidden && petalBox.childElementCount < (innerWidth < 600 ? 8 : 16)) petal(); };
    for (let i = 0; i < 4; i++) setTimeout(ambient, i * 500);
    setInterval(ambient, innerWidth < 600 ? 1800 : 1100);
  }

  /* ───────── boot ───────── */
  // ?shot=1: static final state for review screenshots (no transitions, everything revealed)
  if (new URLSearchParams(location.search).has("shot")) {
    document.documentElement.classList.add("shot");
    $$(".reveal").forEach(el => { el.classList.add("in"); io.unobserve(el); });
  }
  let start = new URLSearchParams(location.search).get("lang");
  if (!LANGS.includes(start)) { try { start = localStorage.getItem("ohayo-lang"); } catch (_) {} }
  applyLang(start || "en");
})();
