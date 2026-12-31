/* =====================================================================
 *  跨年 NFC 情书 · 交互与动效
 *  所有内容来自 config.js；本文件一般不需要修改
 * ===================================================================== */
(function () {
  "use strict";

  var cfg = window.LETTER_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text == null ? "" : String(text);
  }

  var toastTimer;
  function toast(msg) {
    var el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  /* ---------- 口令门 ---------- */
  function initGate() {
    var pass = (cfg.passcode || "").trim();
    if (!pass) return;

    var gate = $("gate");
    var input = $("gate-input");
    var btn = $("gate-btn");
    var err = $("gate-error");
    setText("gate-hint", cfg.passcodeHint || "输入口令");

    // 同一会话内已解锁则不再重复询问
    try {
      if (sessionStorage.getItem("letter-unlocked") === "1") return;
    } catch (e) {}

    gate.hidden = false;
    function check() {
      if (input.value.trim() === pass) {
        try { sessionStorage.setItem("letter-unlocked", "1"); } catch (e) {}
        gate.hidden = true;
        setTimeout(function () { input.blur(); }, 50);
      } else {
        err.textContent = "不对哦，再想想～";
        input.select();
      }
    }
    btn.addEventListener("click", check);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") check(); });
    setTimeout(function () { input.focus(); }, 200);
  }

  /* ---------- 第一幕：文案与天数 ---------- */
  function initHero() {
    var h = cfg.hero || {};
    setText("hero-overline", h.overline);
    setText("hero-title", h.title);
    setText("hero-subtitle", h.subtitle);
    setText("scroll-hint", h.scrollHint);
    document.title = h.title || "写给跨年夜的你";

    if (!h.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(h.startDate)) {
      var counter = document.querySelector(".day-counter");
      if (counter) counter.hidden = true;
      return;
    }

    var startDate = new Date(h.startDate + "T00:00:00");
    if (isNaN(startDate.getTime())) {
      var c = document.querySelector(".day-counter");
      if (c) c.hidden = true;
      return;
    }

    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.max(0, Math.floor((today - startDate) / 86400000) + 1);
    setText("day-sub", "从 " + h.startDate + " 到现在，一直在一起");

    var el = $("day-number");
    if (reduceMotion) {
      el.textContent = days;
    } else {
      var start = performance.now();
      var duration = 1400;
      function tick(t) {
        var p = Math.min(1, (t - start) / duration);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(days * eased);
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = days;
      }
      requestAnimationFrame(tick);
    }
  }

  /* ---------- 第二幕：信纸 ---------- */
  function initLetter() {
    var l = cfg.letter || {};
    setText("letter-salutation", l.salutation);
    setText("letter-lead", l.lead || "");
    setText("letter-signature", l.signature);
    setText("letter-date", l.date);

    var body = $("letter-body");
    var paragraphs = Array.isArray(l.paragraphs) ? l.paragraphs : [];
    paragraphs.forEach(function (text) {
      var p = document.createElement("p");
      p.textContent = text;
      body.appendChild(p);
    });
  }

  /* ---------- 触感与视觉反馈 ---------- */
  function haptic(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
  }
  function tapPulse(el) {
    if (!el || reduceMotion) return;
    el.classList.remove("is-tap");
    void el.offsetWidth;
    el.classList.add("is-tap");
  }
  function shakeScreen() {
    if (reduceMotion) return;
    var page = $("content");
    if (!page) return;
    page.classList.remove("is-shaking");
    void page.offsetWidth;
    page.classList.add("is-shaking");
  }

  /* ---------- 第三幕：照片 ---------- */
  function initPhotos() {
    var grid = $("photo-grid");
    var photos = Array.isArray(cfg.photos) ? cfg.photos : [];

    photos.forEach(function (item, i) {
      var card = document.createElement("figure");
      card.className = "photo-card reveal";
      card.style.transitionDelay = (i % 4) * 0.075 + "s";
      card.style.margin = "0";

      var frame = document.createElement("div");
      frame.className = "photo-frame";

      if (item.src && item.src.trim()) {
        var img = document.createElement("img");
        img.src = item.src.trim();
        img.alt = item.caption || ("照片 " + (i + 1));
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", function () {
          frame.innerHTML = "";
          addPlaceholder(frame, i);
          toast("诶，这张没加载出来：" + item.src);
        });
        frame.appendChild(img);
        card.classList.add("is-clickable");
        card.addEventListener("click", function () {
          haptic(14);
          tapPulse(img);
          openLightbox(item.src.trim(), item.caption || "");
        });
      } else {
        addPlaceholder(frame, i);
      }

      var caption = document.createElement("figcaption");
      caption.className = "photo-caption" + ((item.caption || "").length <= 6 ? " is-short" : "");
      caption.textContent = item.caption || "";

      card.appendChild(frame);
      card.appendChild(caption);
      grid.appendChild(card);
    });
  }

  function addPlaceholder(frame, i) {
    var icon = document.createElement("span");
    icon.className = "photo-placeholder-icon";
    icon.textContent = "✦";
    var label = document.createElement("span");
    label.className = "photo-placeholder-label";
    label.textContent = "照片 " + (i + 1) + " 占位";
    frame.appendChild(icon);
    frame.appendChild(label);
  }

  function openLightbox(src, caption) {
    $("lightbox-img").src = src;
    setText("lightbox-caption", caption);
    $("lightbox").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    $("lightbox").hidden = true;
    document.body.style.overflow = "";
    $("lightbox-img").src = "";
  }

  /* ---------- 第四幕：录音 ---------- */
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  function initVoice() {
    var v = cfg.voice || {};
    var src = (v.src || "").trim();
    setText("voice-title", v.title || "听我念给你听呀");
    setText("voice-note", v.note || "");

    var audio = $("voice-audio");
    var playBtn = $("voice-play");
    var icon = $("voice-icon");
    var wave = $("wave");
    var fill = $("voice-fill");
    var cur = $("voice-current");
    var dur = $("voice-duration");
    var status = $("voice-status");
    var track = $("voice-track");

    // 装饰性波形条
    for (var i = 0; i < 28; i++) {
      var bar = document.createElement("i");
      bar.style.animationDelay = (i * 0.045) + "s";
      wave.appendChild(bar);
    }

    if (!src) {
      status.textContent = "声音还没放进来呢";
    } else {
      audio.src = src;
      status.textContent = "点一下，就能听见我";
      audio.addEventListener("waiting", function () {
        status.textContent = "等我一下下…";
      });
      audio.addEventListener("playing", function () {
        setPlaying(true);
        setBgmDucking(true);
        status.textContent = "在放啦～";
      });
      audio.addEventListener("loadedmetadata", function () {
        dur.textContent = fmtTime(audio.duration);
      });
      audio.addEventListener("timeupdate", function () {
        cur.textContent = fmtTime(audio.currentTime);
        if (audio.duration) fill.style.width = (audio.currentTime / audio.duration * 100) + "%";
      });
      audio.addEventListener("pause", function () {
        setPlaying(false);
        setBgmDucking(false);
      });
      audio.addEventListener("ended", function () {
        setPlaying(false);
        setBgmDucking(false);
        status.textContent = "听完啦，想我再念一遍就再点";
      });
      audio.addEventListener("error", function () {
        setPlaying(false);
        setBgmDucking(false);
        status.textContent = "哎呀，声音没出来，刷新一下再试试";
      });
    }

    function setPlaying(on) {
      icon.textContent = on ? "❚❚" : "▶";
      playBtn.classList.toggle("is-playing", on);
      wave.classList.toggle("is-playing", on);
    }

    playBtn.addEventListener("click", function () {
      haptic(18);
      tapPulse(playBtn);
      if (!src) {
        toast("还没有声音哦");
        return;
      }
      if (audio.paused) {
        // 必须由点击手势触发，手机浏览器才允许播放
        var p = audio.play();
        if (p && typeof p.catch === "function") {
          p.then(function () { setPlaying(true); }).catch(function () {
            setPlaying(false);
            setBgmDucking(false);
            toast("没放出来，再点我一下～");
          });
        } else {
          setPlaying(true);
        }
      } else {
        audio.pause();
        setPlaying(false);
      }
    });

    track.addEventListener("click", function (e) {
      if (!src || !isFinite(audio.duration) || !audio.duration) return;
      haptic(8);
      var rect = track.getBoundingClientRect();
      var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.currentTime = ratio * audio.duration;
    });
  }

  /* ---------- 背景音乐（自动起播 + 读信时压低音量） ---------- */
  var bgmRefs = null;
  var bgmDucked = false;
  var bgmDuckTimer = null;

  function setBgmDucking(on) {
    if (!bgmRefs || bgmDucked === on) return;
    bgmDucked = on;
    var audio = bgmRefs.audio;
    var target = bgmRefs.baseVolume * (on ? bgmRefs.duckRatio : 1);
    if (bgmDuckTimer) clearInterval(bgmDuckTimer);
    var step = (target - audio.volume) / 10;
    var n = 0;
    bgmDuckTimer = setInterval(function () {
      n++;
      audio.volume = n >= 10 ? target : Math.max(0, Math.min(1, audio.volume + step));
      if (n >= 10) { clearInterval(bgmDuckTimer); bgmDuckTimer = null; }
    }, 30);
  }

  function syncBgmButton(on) {
    if (!bgmRefs) return;
    bgmRefs.btn.classList.toggle("is-on", on);
    bgmRefs.icon.textContent = on ? "♫" : "♪";
  }

  function initBgm() {
    var b = cfg.bgm || {};
    var src = (b.src || "").trim();
    if (!src) return;

    var btn = $("bgm-toggle");
    var audio = $("bgm-audio");
    var icon = $("bgm-icon");
    btn.hidden = false;
    audio.src = src;
    audio.preload = "auto";
    var baseVolume = typeof b.volume === "number" ? b.volume : 0.32;
    audio.volume = baseVolume;
    bgmRefs = {
      btn: btn, audio: audio, icon: icon,
      baseVolume: baseVolume,
      duckRatio: typeof b.duckRatio === "number" ? b.duckRatio : 0.18,
      userMuted: false
    };

    function tryAutoPlay() {
      if (bgmRefs.userMuted || !audio.paused) return;
      var p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(function () { syncBgmButton(true); removeUnlock(); })
         .catch(function () {});
      } else {
        syncBgmButton(true);
        removeUnlock();
      }
    }

    var unlockEvents = ["touchstart", "pointerdown", "click", "keydown"];
    function onFirstGesture(e) {
      if (e && e.target && e.target.closest && e.target.closest("#bgm-toggle")) return;
      tryAutoPlay();
    }
    function removeUnlock() {
      unlockEvents.forEach(function (ev) {
        document.removeEventListener(ev, onFirstGesture, true);
      });
    }
    if (b.autoPlay !== false) {
      tryAutoPlay();
      // 手机浏览器通常拦掉无手势的自动播放，首次触碰页面时自动起播
      unlockEvents.forEach(function (ev) {
        document.addEventListener(ev, onFirstGesture, true);
      });
    }

    btn.addEventListener("click", function () {
      haptic(12);
      tapPulse(btn);
      if (audio.paused) {
        bgmRefs.userMuted = false;
        audio.play().then(function () {
          syncBgmButton(true);
          removeUnlock();
        }).catch(function () { toast("点一下才有声音哦"); });
      } else {
        bgmRefs.userMuted = true;
        audio.pause();
        syncBgmButton(false);
        removeUnlock();
      }
    });
  }

  /* ---------- 第五幕：尾声与烟花 ---------- */
  function initFinale() {
    var f = cfg.finale || {};
    setText("finale-promise", f.promise);
    setText("finale-btn-text", f.buttonText || "点一下，放个烟花");
    var seal = $("finale-seal");
    seal.textContent = f.sealText || "2027 · 一起";
    var btn = $("finale-btn");

    btn.addEventListener("click", function () {
      haptic([22, 35, 28, 50, 40, 70, 60]);
      tapPulse(btn);
      seal.classList.remove("show");
      void seal.offsetWidth;
      seal.classList.add("show");
      launchFireworks();
    });
  }

  /* ---------- 星空 / 飘雪背景 ---------- */
  function initSky() {
    var canvas = $("sky-canvas");
    var ctx = canvas.getContext("2d");
    var stars = [];
    var flakes = [];
    var w = 0, h = 0, dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = [];
      var starCount = Math.min(90, Math.round(w * h / 11000));
      for (var i = 0; i < starCount; i++) {
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 1.25 + 0.3,
          a: Math.random() * 0.6 + 0.2,
          phase: Math.random() * Math.PI * 2
        });
      }
      flakes = [];
      var flakeCount = Math.min(45, Math.round(w / 14));
      for (var j = 0; j < flakeCount; j++) {
        flakes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: Math.random() * 1.6 + 0.6,
          vy: Math.random() * 0.35 + 0.15,
          vx: (Math.random() - 0.5) * 0.25
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      var t = Date.now() * 0.0015;
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var alpha = s.a * (0.65 + 0.35 * Math.sin(t + s.phase));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(245, 224, 180, " + alpha.toFixed(3) + ")";
        ctx.fill();
      }
      if (!reduceMotion) {
        for (var j = 0; j < flakes.length; j++) {
          var f = flakes[j];
          f.y += f.vy;
          f.x += f.vx + Math.sin(t + j) * 0.12;
          if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
          if (f.x < -4) f.x = w + 4;
          if (f.x > w + 4) f.x = -4;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
          ctx.fill();
        }
      }
      requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    if (reduceMotion) {
      draw(); // 静态星空，不跑动画循环
    } else {
      requestAnimationFrame(draw);
    }
  }

  /* ---------- 烟花与爆炸音效 ---------- */
  var fxCtx = null;
  function playBoom() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!fxCtx) fxCtx = new Ctx();
      if (fxCtx.state === "suspended") fxCtx.resume();
      var now = fxCtx.currentTime;
      var len = Math.floor(fxCtx.sampleRate * 0.42);
      var buf = fxCtx.createBuffer(1, len, fxCtx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
      var src = fxCtx.createBufferSource();
      src.buffer = buf;
      var filter = fxCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1000, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.38);
      var g = fxCtx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.2, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      src.connect(filter);
      filter.connect(g);
      g.connect(fxCtx.destination);
      src.start(now);
      src.stop(now + 0.44);
    } catch (e) {}
  }

  var fwActive = false;
  function launchFireworks() {
    if (reduceMotion || fwActive) return;
    var canvas = $("fireworks-canvas");
    var rect = canvas.getBoundingClientRect();
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = rect.width, h = rect.height;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var particles = [];
    var flashes = [];
    var colors = ["#f3dcb3", "#e4bd7c", "#f0a3a3", "#ffffff", "#d9a45b", "#f7c98b"];
    var total = 6 + Math.floor(Math.random() * 4);
    var bursts = 0;
    var burstTimer = null;
    fwActive = true;

    function rand(a, b) { return a + Math.random() * (b - a); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function burst() {
      // 每发规模、形状、位置都不同，避免整齐排布
      var scale = rand(0.55, 1.35);
      var cx = w * rand(0.08, 0.92);
      var cy = h * rand(0.10, 0.62);
      var count = Math.round(rand(28, 88) * scale);
      var base = pick(colors);
      var accent = pick(colors);
      var ringStyle = Math.random() < 0.45;

      haptic(scale > 1 ? [18, 42, 28] : [10, 26, 16]);
      if (scale > 0.9) shakeScreen();
      playBoom();
      flashes.push({ x: cx, y: cy, life: 1, size: 18 + 26 * scale });

      for (var i = 0; i < count; i++) {
        var angle = ringStyle
          ? (Math.PI * 2 * i) / count + rand(-0.35, 0.35)
          : rand(0, Math.PI * 2);
        var speed = (ringStyle ? rand(1.4, 3.6) : Math.pow(Math.random(), 0.65) * 4.6 + 0.5) * scale;
        particles.push({
          x: cx, y: cy,
          px: cx, py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: rand(0.008, 0.022),
          color: Math.random() < 0.24 ? accent : base,
          r: rand(0.8, 2.2) * (0.8 + scale * 0.2)
        });
      }
      // 少量慢飘余烬，落下时更零散
      var embers = Math.round(rand(4, 11));
      for (var j = 0; j < embers; j++) {
        particles.push({
          x: cx + rand(-8, 8), y: cy + rand(-8, 8),
          px: cx, py: cy,
          vx: rand(-0.9, 0.9),
          vy: rand(-1.6, 0.4),
          life: 1,
          decay: rand(0.004, 0.009),
          color: base,
          r: rand(0.7, 1.4)
        });
      }
    }

    function scheduleNext() {
      // 间隔不固定，有快有慢，最后偶尔留一段停顿
      var gap = bursts === 0 ? rand(0, 120) : rand(190, 680);
      burstTimer = setTimeout(function () {
        burst();
        bursts++;
        if (bursts < total) scheduleNext();
      }, gap);
    }
    scheduleNext();

    var start = performance.now();
    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (var f = flashes.length - 1; f >= 0; f--) {
        var fl = flashes[f];
        fl.life -= 0.08;
        if (fl.life <= 0) { flashes.splice(f, 1); continue; }
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.size + (1 - fl.life) * fl.size * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 248, 225, " + (fl.life * 0.35).toFixed(3) + ")";
        ctx.fill();
      }
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.px = p.x;
        p.py = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.036;
        p.vx *= 0.984;
        p.life -= p.decay;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.r;
        ctx.globalAlpha = Math.max(0, p.life) * 0.85;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
        ctx.fillStyle = "#fff9ec";
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particles.length > 0 || flashes.length > 0 || burstTimer || performance.now() - start < 3200) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        clearTimeout(burstTimer);
        fwActive = false;
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- 滚动进度 ---------- */
  function initScrollProgress() {
    var bar = $("scroll-progress");
    if (!bar) return;
    var ticking = false;
    function update() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  /* ---------- 滚动渐入 ---------- */
  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 启动 ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initGate();
    initHero();
    initLetter();
    initPhotos();
    initVoice();
    initBgm();
    initFinale();
    initSky();
    initScrollProgress();
    initReveal();

    $("lightbox-close").addEventListener("click", closeLightbox);
    $("lightbox").addEventListener("click", function (e) {
      if (e.target === $("lightbox")) closeLightbox();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("lightbox").hidden) closeLightbox();
    });
  });
})();
