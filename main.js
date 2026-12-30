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
        err.textContent = "再想想，是我们之间很重要的数字";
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
    setText("day-sub", "从 " + h.startDate + " 起，到此刻仍在一起");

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

  /* ---------- 第三幕：照片 ---------- */
  function initPhotos() {
    var grid = $("photo-grid");
    var photos = Array.isArray(cfg.photos) ? cfg.photos : [];

    photos.forEach(function (item, i) {
      var card = document.createElement("figure");
      card.className = "photo-card reveal";
      card.style.transitionDelay = (i % 2) * 0.12 + "s";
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
          toast("有一张照片没找到：" + item.src);
        });
        frame.appendChild(img);
        card.classList.add("is-clickable");
        card.addEventListener("click", function () { openLightbox(item.src.trim(), item.caption || ""); });
      } else {
        addPlaceholder(frame, i);
      }

      var caption = document.createElement("figcaption");
      caption.className = "photo-caption";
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
    setText("voice-title", v.title || "听我念给你听");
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
      status.textContent = "【待填】录音放入 assets/voice.mp3 后，把 config.js 里的 voice.src 填上即可";
    } else {
      audio.src = src;
      status.textContent = "点一下播放，慢慢听";
      audio.addEventListener("waiting", function () {
        status.textContent = "正在缓冲，稍等一下～";
      });
      audio.addEventListener("playing", function () {
        setPlaying(true);
        status.textContent = "慢慢听，我在里面";
      });
      audio.addEventListener("loadedmetadata", function () {
        dur.textContent = fmtTime(audio.duration);
      });
      audio.addEventListener("timeupdate", function () {
        cur.textContent = fmtTime(audio.currentTime);
        if (audio.duration) fill.style.width = (audio.currentTime / audio.duration * 100) + "%";
      });
      audio.addEventListener("ended", function () {
        setPlaying(false);
        status.textContent = "听完了，再点一次也可以";
      });
      audio.addEventListener("error", function () {
        setPlaying(false);
        status.textContent = "录音没加载出来，检查 assets/voice.mp3 是否已上传";
      });
    }

    function setPlaying(on) {
      icon.textContent = on ? "❚❚" : "▶";
      playBtn.classList.toggle("is-playing", on);
      wave.classList.toggle("is-playing", on);
    }

    playBtn.addEventListener("click", function () {
      if (!src) {
        toast("录音还在等我把文件放进去呢");
        return;
      }
      if (audio.paused) {
        // 必须由点击手势触发，手机浏览器才允许播放
        var p = audio.play();
        if (p && typeof p.catch === "function") {
          p.then(function () { setPlaying(true); }).catch(function () {
            setPlaying(false);
            toast("浏览器拦住了播放，再点一下试试");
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
      var rect = track.getBoundingClientRect();
      var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audio.currentTime = ratio * audio.duration;
    });
  }

  /* ---------- 可选背景音乐 ---------- */
  function initBgm() {
    var b = cfg.bgm || {};
    var src = (b.src || "").trim();
    if (!src) return;

    var btn = $("bgm-toggle");
    var audio = $("bgm-audio");
    var icon = $("bgm-icon");
    btn.hidden = false;
    audio.src = src;
    audio.volume = typeof b.volume === "number" ? b.volume : 0.45;

    btn.addEventListener("click", function () {
      if (audio.paused) {
        audio.play().then(function () {
          btn.classList.add("is-on");
          icon.textContent = "♫";
        }).catch(function () { toast("点一下才能开启背景音乐"); });
      } else {
        audio.pause();
        btn.classList.remove("is-on");
        icon.textContent = "♪";
      }
    });
  }

  /* ---------- 第五幕：尾声与烟花 ---------- */
  function initFinale() {
    var f = cfg.finale || {};
    setText("finale-promise", f.promise);
    setText("finale-btn-text", f.buttonText || "点一下，收下 2027");
    var seal = $("finale-seal");
    seal.textContent = f.sealText || "2027 · 一起";

    $("finale-btn").addEventListener("click", function () {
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

  /* ---------- 烟花 ---------- */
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
    var colors = ["#f3dcb3", "#e4bd7c", "#f0a3a3", "#ffffff", "#d9a45b"];
    var bursts = 0;
    fwActive = true;

    function burst() {
      var cx = w * (0.18 + Math.random() * 0.64);
      var cy = h * (0.18 + Math.random() * 0.42);
      var count = 46;
      var color = colors[Math.floor(Math.random() * colors.length)];
      for (var i = 0; i < count; i++) {
        var angle = (Math.PI * 2 * i) / count + Math.random() * 0.15;
        var speed = Math.random() * 2.6 + 1.2;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: Math.random() * 0.014 + 0.012,
          color: color,
          r: Math.random() * 1.6 + 1
        });
      }
    }

    burst();
    var burstTimer = setInterval(function () {
      bursts++;
      if (bursts < 5) burst();
      else clearInterval(burstTimer);
    }, 420);

    var start = performance.now();
    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.985;
        p.life -= p.decay;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particles.length > 0 || performance.now() - start < 2600) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        clearInterval(burstTimer);
        fwActive = false;
      }
    }
    requestAnimationFrame(frame);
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
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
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
