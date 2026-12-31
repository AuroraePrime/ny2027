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

  /* ---------- 开场：跨年倒计时与碰开时刻 ---------- */
  var newYearFired = false;
  function initCountdown() {
    var cd = cfg.countdown || {};
    var box = $("countdown");
    var note = $("arrival-note");

    // 到场时刻：只记打开这一刻的本地时间
    if (cfg.hero && cfg.hero.showArrivalTime !== false && note) {
      var now0 = new Date();
      var pad = function (n) { return n < 10 ? "0" + n : String(n); };
      var week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][now0.getDay()];
      note.textContent = "你在 " + now0.getFullYear() + " 年 " + (now0.getMonth() + 1) + " 月 " +
        now0.getDate() + " 日 " + pad(now0.getHours()) + ":" + pad(now0.getMinutes()) +
        "（" + week + "）碰开了这封信";
    } else if (note) {
      note.hidden = true;
    }

    var target = cd.target ? new Date(cd.target).getTime() : NaN;
    if (!box || !isFinite(target)) { if (box) box.hidden = true; return; }

    setText("countdown-label", cd.label || "离 2027 还有");
    var hEl = $("cd-h"), mEl = $("cd-m"), sEl = $("cd-s");
    var pad2 = function (n) { return n < 10 ? "0" + n : String(n); };

    function update() {
      var diff = target - Date.now();
      if (diff <= 0) {
        if (!newYearFired) {
          newYearFired = true;
          setText("countdown-label", cd.arrivedLabel || "我们已经一起走进 2027 啦");
          $("countdown-digits").hidden = true;
          toast("2027 到啦，新年快乐呀");
          if (!reduceMotion) {
            haptic([18, 40, 28, 40, 36]);
            finaleCelebrate();
          }
        }
        return false;
      }
      var totalSec = Math.floor(diff / 1000);
      var hours = Math.floor(totalSec / 3600);
      var mins = Math.floor((totalSec % 3600) / 60);
      var secs = totalSec % 60;
      hEl.textContent = pad2(hours);
      mEl.textContent = pad2(mins);
      sEl.textContent = pad2(secs);
      return true;
    }

    if (!update()) return;
    var timer = setInterval(function () {
      if (!update()) clearInterval(timer);
    }, 1000);
  }

  /* ---------- 开场：克制的滚动视差 ---------- */
  function initHeroParallax() {
    if (reduceMotion) return;
    var hero = $("hero");
    var inner = document.querySelector(".hero-inner");
    if (!hero || !inner) return;
    var ticking = false;
    function update() {
      var y = Math.min(window.scrollY, window.innerHeight);
      var ratio = y / Math.max(1, window.innerHeight);
      inner.style.setProperty("--hero-y", (y * 0.16).toFixed(1) + "px");
      inner.style.setProperty("--hero-op", String(Math.max(0, 1 - ratio * 1.2)));
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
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
    var nodes = [];
    paragraphs.forEach(function (text, i) {
      var p = document.createElement("p");
      p.textContent = text;
      if (i === paragraphs.length - 1) {
        p.classList.add("is-final-line");
        p.setAttribute("data-final", "1");
      }
      body.appendChild(p);
      nodes.push(p);
    });

    if (reduceMotion || !("IntersectionObserver" in window)) {
      nodes.forEach(function (p) { p.classList.add("is-read"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-read");
        io.unobserve(e.target);
        if (e.target.hasAttribute("data-final")) {
          e.target.classList.add("is-glow");
          haptic([12, 50, 18]);
        }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    nodes.forEach(function (p) { io.observe(p); });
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
          openLightbox(i);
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

  var lbIndex = -1;
  function openLightbox(index) {
    var photos = Array.isArray(cfg.photos) ? cfg.photos : [];
    if (!photos[index]) return;
    lbIndex = index;
    var img = $("lightbox-img");
    var item = photos[index];
    img.src = (item.src || "").trim();
    img.alt = item.caption || "";
    setText("lightbox-caption", item.caption || "");
    setText("lightbox-count", (index + 1) + " / " + photos.length);
    $("lightbox").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function stepLightbox(delta) {
    var photos = Array.isArray(cfg.photos) ? cfg.photos : [];
    if (lbIndex < 0 || !photos.length) return;
    lbIndex = (lbIndex + delta + photos.length) % photos.length;
    var item = photos[lbIndex];
    var img = $("lightbox-img");
    img.src = (item.src || "").trim();
    img.alt = item.caption || "";
    setText("lightbox-caption", item.caption || "");
    setText("lightbox-count", (lbIndex + 1) + " / " + photos.length);
    img.classList.remove("is-switching");
    void img.offsetWidth;
    img.classList.add("is-switching");
    haptic(10);
  }
  function closeLightbox() {
    $("lightbox").hidden = true;
    document.body.style.overflow = "";
    $("lightbox-img").src = "";
    lbIndex = -1;
  }
  function initLightboxNav() {
    var box = $("lightbox");
    $("lightbox-prev").addEventListener("click", function (e) {
      e.stopPropagation();
      stepLightbox(-1);
    });
    $("lightbox-next").addEventListener("click", function (e) {
      e.stopPropagation();
      stepLightbox(1);
    });
    var startX = 0;
    box.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) startX = e.touches[0].clientX;
    }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (lbIndex < 0 || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 48) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });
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
      var card = $("voice-card");
      if (card) card.classList.toggle("is-playing", on);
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

  /* ---------- 全局：触摸星尘 ---------- */
  var sparkEmitter = null;
  function initSparkField() {
    if (reduceMotion) return;
    var canvas = $("spark-canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var sparks = [];
    var w = 0, h = 0, dpr = 1, running = false;
    var colors = ["#f3dcb3", "#e4bd7c", "#f0a3a3", "#fff9ec"];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });

    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (var i = sparks.length - 1; i >= 0; i--) {
        var s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.014;
        s.vx *= 0.97;
        s.life -= s.decay;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (sparks.length) {
        requestAnimationFrame(frame);
      } else {
        running = false;
      }
    }

    sparkEmitter = function (x, y, count, spread) {
      for (var i = 0; i < count; i++) {
        var a = Math.random() * Math.PI * 2;
        var v = (Math.random() * 2.1 + 0.4) * (spread || 1);
        sparks.push({
          x: x, y: y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 0.8,
          r: Math.random() * 1.6 + 0.6,
          life: 1,
          decay: Math.random() * 0.022 + 0.014,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      if (!running) { running = true; requestAnimationFrame(frame); }
    };

    document.addEventListener("pointerdown", function (e) {
      // 支持压感的屏幕，按重一点星尘更多更散
      var pressure = (e.pointerType === "touch" && e.pressure > 0 && e.pressure < 1) ? e.pressure : 0.5;
      var count = Math.round((9 + Math.floor(Math.random() * 5)) * (0.8 + pressure * 0.9));
      sparkEmitter(e.clientX, e.clientY, count, 0.85 + pressure * 0.7);

      // 按钮上额外给一圈扩散的金色涟漪
      var host = e.target && e.target.closest
        ? e.target.closest(".btn-finale, .play-btn, .bgm-toggle, .btn-primary")
        : null;
      if (host) {
        var box = host.getBoundingClientRect();
        var ripple = document.createElement("span");
        ripple.className = "btn-ripple";
        ripple.style.left = (e.clientX - box.left) + "px";
        ripple.style.top = (e.clientY - box.top) + "px";
        host.appendChild(ripple);
        setTimeout(function () {
          if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
        }, 760);
      }
    }, { passive: true });
  }

  /* ---------- 尾声彩蛋：滚到尾声再放烟花 ---------- */
  function finaleCelebrate() {
    var finale = $("finale");
    if (finale) {
      finale.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    }
    setTimeout(function () {
      showSealTemporarily();
      shakeScreen();
      launchFireworks();
    }, reduceMotion ? 60 : 850);
  }

  var sealTimer = null;
  function showSealTemporarily() {
    var seal = $("finale-seal");
    var btn = $("finale-btn");
    if (!seal || !btn) return;
    clearTimeout(sealTimer);
    seal.classList.remove("show");
    btn.classList.remove("is-covered");
    void seal.offsetWidth;
    seal.classList.add("show");
    btn.classList.add("is-covered");
    sealTimer = setTimeout(function () {
      seal.classList.remove("show");
      btn.classList.remove("is-covered");
    }, 2400);
  }

  /* ---------- 第六幕：尾声与烟花 ---------- */
  function initFinale() {
    var f = cfg.finale || {};
    setText("finale-promise", f.promise);
    setText("finale-btn-text", f.buttonText || "点一下，放个烟花");
    var seal = $("finale-seal");
    var sealYear = $("seal-year");
    var sealWords = $("seal-words");
    if (sealYear && sealWords && (f.sealYear || f.sealWords)) {
      setText("seal-year", f.sealYear || "2027");
      setText("seal-words", f.sealWords || "一起");
    } else {
      seal.textContent = f.sealText || "2027 · 一起";
    }
    var btn = $("finale-btn");

    btn.addEventListener("click", function () {
      haptic([22, 35, 28, 50, 40, 70, 60]);
      tapPulse(btn);
      showSealTemporarily();
      launchFireworks();
    });
  }

  /* ---------- 星空 / 飘雪背景 ---------- */
  function initSky() {
    var canvas = $("sky-canvas");
    var ctx = canvas.getContext("2d");
    var stars = [];
    var flakes = [];
    var meteors = [];
    var nextMeteor = Date.now() + 4500 + Math.random() * 6000;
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
          d: Math.random() * 0.9 + 0.3,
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
      var scrollShift = reduceMotion ? 0 : (window.scrollY * 0.035) % h;
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var alpha = s.a * (0.65 + 0.35 * Math.sin(t + s.phase));
        var sy = (s.y - scrollShift + h) % h;
        // 手机倾斜时，近的星比远的星移动得多，形成一层很浅的纵深
        ctx.beginPath();
        ctx.arc(s.x - tilt.x * 15 * s.d, sy - tilt.y * 11 * s.d, s.r, 0, Math.PI * 2);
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
          ctx.arc(f.x - tilt.x * 7, f.y - tilt.y * 5, f.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
          ctx.fill();
        }

        // 偶发流星：斜向下划过，带柔和尾迹
        if (Date.now() > nextMeteor) {
          nextMeteor = Date.now() + 5500 + Math.random() * 8000;
          var mx = w * (0.15 + Math.random() * 0.8);
          var my = h * (0.02 + Math.random() * 0.3);
          var speed = 7 + Math.random() * 5;
          var angle = Math.PI * (0.22 + Math.random() * 0.16);
          meteors.push({
            x: mx, y: my,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            len: 70 + Math.random() * 80
          });
        }
        for (var k = meteors.length - 1; k >= 0; k--) {
          var m = meteors[k];
          m.x += m.vx;
          m.y += m.vy;
          m.life -= 0.018;
          if (m.life <= 0 || m.x > w + 180 || m.y > h + 180) {
            meteors.splice(k, 1);
            continue;
          }
          var tx = m.x - m.vx / Math.hypot(m.vx, m.vy) * m.len;
          var ty = m.y - m.vy / Math.hypot(m.vx, m.vy) * m.len;
          var grad = ctx.createLinearGradient(tx, ty, m.x, m.y);
          grad.addColorStop(0, "rgba(243, 220, 179, 0)");
          grad.addColorStop(1, "rgba(255, 248, 225, " + (m.life * 0.85).toFixed(3) + ")");
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(m.x, m.y);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.6, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 250, 235, " + (m.life * 0.95).toFixed(3) + ")";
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
    var rings = [];
    var rockets = [];
    var colors = ["#f3dcb3", "#e4bd7c", "#f0a3a3", "#ffffff", "#d9a45b", "#f7c98b"];
    var total = 6 + Math.floor(Math.random() * 4);
    var bursts = 0;
    var burstTimer = null;
    fwActive = true;

    function rand(a, b) { return a + Math.random() * (b - a); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function burstAt(cx, cy, scale) {
      var count = Math.round(rand(28, 88) * scale);
      var base = pick(colors);
      var accent = pick(colors);
      var ringStyle = Math.random() < 0.45;

      haptic(scale > 1 ? [18, 42, 28] : [10, 26, 16]);
      if (scale > 0.9) shakeScreen();
      playBoom();
      flashes.push({ x: cx, y: cy, life: 1, size: 18 + 26 * scale });
      rings.push({ x: cx, y: cy, life: 1, r: 8 + 10 * scale, speed: 2.6 + 2.2 * scale, color: base });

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

    function fireOne() {
      var scale = rand(0.55, 1.35);
      var cx = w * rand(0.08, 0.92);
      var cy = h * rand(0.10, 0.62);
      // 一半先升空再爆开，一半直接在夜色里绽开
      if (Math.random() < 0.58) {
        rockets.push({
          sx: cx + rand(-w * 0.10, w * 0.10),
          sy: h + 12,
          tx: cx, ty: cy,
          x: cx, y: h + 12,
          px: cx, py: h + 12,
          t: 0,
          step: rand(0.026, 0.038),
          scale: scale,
          color: pick(colors)
        });
      } else {
        burstAt(cx, cy, scale);
      }
    }

    function scheduleNext() {
      // 间隔不固定，有快有慢，最后偶尔留一段停顿
      var gap = bursts === 0 ? rand(0, 120) : rand(190, 680);
      burstTimer = setTimeout(function () {
        fireOne();
        bursts++;
        if (bursts < total) scheduleNext();
      }, gap);
    }
    scheduleNext();

    var start = performance.now();
    function frame() {
      ctx.clearRect(0, 0, w, h);

      // 升空尾迹
      for (var r = rockets.length - 1; r >= 0; r--) {
        var ro = rockets[r];
        ro.px = ro.x; ro.py = ro.y;
        ro.t = Math.min(1, ro.t + ro.step);
        var eased = 1 - Math.pow(1 - ro.t, 1.6);
        ro.x = ro.sx + (ro.tx - ro.sx) * eased;
        ro.y = ro.sy + (ro.ty - ro.sy) * eased;
        ctx.beginPath();
        ctx.moveTo(ro.px, ro.py);
        ctx.lineTo(ro.x, ro.y);
        ctx.strokeStyle = ro.color;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.9;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ro.x, ro.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#fff9ec";
        ctx.fill();
        ctx.globalAlpha = 1;
        if (ro.t >= 1) {
          burstAt(ro.tx, ro.ty, ro.scale);
          rockets.splice(r, 1);
        }
      }

      // 扩散光环
      for (var g = rings.length - 1; g >= 0; g--) {
        var ring = rings[g];
        ring.life -= 0.032;
        ring.r += ring.speed;
        if (ring.life <= 0) { rings.splice(g, 1); continue; }
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = ring.life * 0.32;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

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
      if (particles.length > 0 || flashes.length > 0 || rings.length > 0 ||
          rockets.length > 0 || burstTimer || performance.now() - start < 4200) {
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
    var glow = $("progress-glow");
    if (!bar) return;
    var ticking = false;
    function update() {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + ratio.toFixed(4) + ")";
      if (glow) {
        glow.style.transform = "translateX(" + (ratio * window.innerWidth - 4).toFixed(1) + "px)";
        glow.classList.toggle("is-on", ratio > 0.005);
      }
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  /* ---------- 照片墙轻视差 ---------- */
  function initParallax() {
    if (reduceMotion) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll(".photo-card"));
    if (!cards.length) return;
    var ticking = false;
    function update() {
      var vh = window.innerHeight;
      for (var i = 0; i < cards.length; i++) {
        var rect = cards[i].getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > vh + 120) continue;
        var center = rect.top + rect.height / 2;
        var ratio = (center - vh / 2) / vh;
        var dir = (i % 2 === 0) ? -1 : 1;
        var offset = Math.max(-11, Math.min(11, ratio * 22 * dir));
        cards[i].style.setProperty("--py", offset.toFixed(1) + "px");
      }
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  /* ---------- 指针柔光（桌面，带惯性） ---------- */
  function initPointerHalo() {
    if (reduceMotion) return;
    if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;
    var layer = $("halo-layer");
    if (!layer) return;
    var tx = 50, ty = 42, x = 50, y = 42, raf = null, idle = null;
    function frame() {
      x += (tx - x) * 0.075;
      y += (ty - y) * 0.075;
      layer.style.setProperty("--hx", x.toFixed(2) + "%");
      layer.style.setProperty("--hy", y.toFixed(2) + "%");
      if (Math.abs(tx - x) > 0.05 || Math.abs(ty - y) > 0.05) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = null;
      }
    }
    document.addEventListener("pointermove", function (e) {
      tx = e.clientX / window.innerWidth * 100;
      ty = e.clientY / window.innerHeight * 100;
      layer.classList.add("is-on");
      if (!raf) raf = requestAnimationFrame(frame);
      clearTimeout(idle);
      idle = setTimeout(function () { layer.classList.remove("is-on"); }, 2600);
    }, { passive: true });
  }

  /* ---------- 手机体感：陀螺仪视差 / 摇一摇 / 屏幕常亮 ---------- */
  var tilt = {
    x: 0, y: 0, tx: 0, ty: 0, active: false, granted: false,
    raf: null, baseBeta: null, lastShake: 0, gotEvent: false,
    lastOrient: 0, prevGx: 0, prevBy: 0
  };

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  var lastTiltKey = "";
  function applyTilt(x, y) {
    var key = x.toFixed(2) + "," + y.toFixed(2);
    if (key === lastTiltKey) return;
    lastTiltKey = key;
    var root = document.documentElement;
    root.style.setProperty("--tilt-rx", (-y * 3.4).toFixed(2) + "deg");
    root.style.setProperty("--tilt-ry", (x * 3.4).toFixed(2) + "deg");
    root.style.setProperty("--bg-x", (-x * 13).toFixed(1) + "px");
    root.style.setProperty("--bg-y", (-y * 13).toFixed(1) + "px");
    root.style.setProperty("--sx", (50 + x * 26).toFixed(1) + "%");
    root.style.setProperty("--sy", (46 + y * 22).toFixed(1) + "%");
    var halo = $("halo-layer");
    if (halo) {
      halo.style.setProperty("--hx", (50 + x * 26).toFixed(1) + "%");
      halo.style.setProperty("--hy", (46 + y * 22).toFixed(1) + "%");
    }
  }

  function tiltFrame() {
    tilt.x += (tilt.tx - tilt.x) * 0.09;
    tilt.y += (tilt.ty - tilt.y) * 0.09;
    applyTilt(tilt.x, tilt.y);
    if (Math.abs(tilt.tx - tilt.x) > 0.002 || Math.abs(tilt.ty - tilt.y) > 0.002) {
      tilt.raf = requestAnimationFrame(tiltFrame);
    } else {
      tilt.raf = null;
    }
  }
  function queueTilt() { if (!tilt.raf) tilt.raf = requestAnimationFrame(tiltFrame); }

  function onOrientation(e) {
    if (!tilt.active || e.gamma == null || e.beta == null) return;
    tilt.gotEvent = true;
    // 以刚打开时的持机角度为中立，躺着看也不会一直歪
    if (tilt.baseBeta === null) tilt.baseBeta = e.beta;
    var gx = clamp(e.gamma / 26, -1, 1);
    var by = clamp((e.beta - tilt.baseBeta) / 24, -1, 1);
    var angle = (window.screen && screen.orientation && typeof screen.orientation.angle === "number")
      ? screen.orientation.angle
      : (typeof window.orientation === "number" ? window.orientation : 0);
    if (angle === 90 || angle === -270) { tilt.tx = by; tilt.ty = -gx; }
    else if (angle === -90 || angle === 270) { tilt.tx = -by; tilt.ty = gx; }
    else { tilt.tx = gx; tilt.ty = by; }
    queueTilt();

    // 没有加速度计的设备，用方向突变兜底识别「摇一摇」
    var now = Date.now();
    if (tilt.lastOrient && now - tilt.lastOrient < 200) {
      var jerk = Math.abs(gx - tilt.prevGx) + Math.abs(by - tilt.prevBy);
      if (jerk > 0.95 && now - tilt.lastShake > 2800) {
        tilt.lastShake = now;
        shakeReward();
      }
    }
    tilt.lastOrient = now;
    tilt.prevGx = gx;
    tilt.prevBy = by;
  }

  function onDeviceMotion(e) {
    if (!tilt.active || !e.acceleration || e.acceleration.x == null) return;
    var a = e.acceleration;
    var mag = Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z);
    if (mag > 27 && Date.now() - tilt.lastShake > 2800) {
      tilt.lastShake = Date.now();
      shakeReward();
    }
  }

  function shakeReward() {
    haptic([15, 40, 20, 45, 30]);
    if (sparkEmitter) {
      for (var i = 0; i < 7; i++) {
        sparkEmitter(
          window.innerWidth * (0.12 + Math.random() * 0.76),
          window.innerHeight * (0.12 + Math.random() * 0.6),
          14 + Math.floor(Math.random() * 10), 1.5
        );
      }
    }
    shakeScreen();
    toast("摇出来一把星星");
    var finale = $("finale");
    if (finale) {
      var r = finale.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) launchFireworks();
    }
  }

  function setMotionOn(on) {
    tilt.active = on;
    var btn = $("motion-toggle");
    if (btn) btn.classList.toggle("is-on", on);
    document.body.classList.toggle("motion-on", on);
    var halo = $("halo-layer");
    if (halo) halo.classList.toggle("is-on", on);
    if (!on) { tilt.tx = 0; tilt.ty = 0; queueTilt(); }
  }

  function initMobileMotion() {
    if (reduceMotion) return;
    var btn = $("motion-toggle");
    if (!btn) return;
    var coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var hasOrient = typeof window.DeviceOrientationEvent !== "undefined";
    var hasAccel = typeof window.DeviceMotionEvent !== "undefined";
    if (!coarse || (!hasOrient && !hasAccel)) return;

    var needPermission =
      (hasOrient && typeof window.DeviceOrientationEvent.requestPermission === "function") ||
      (hasAccel && typeof window.DeviceMotionEvent.requestPermission === "function");
    btn.hidden = false;
    if (needPermission) setText("motion-label", "开启体感");

    if (hasOrient) window.addEventListener("deviceorientation", onOrientation, { passive: true });
    if (hasAccel) window.addEventListener("devicemotion", onDeviceMotion, { passive: true });

    function ask() {
      var reqs = [];
      if (hasOrient && typeof window.DeviceOrientationEvent.requestPermission === "function") {
        reqs.push(window.DeviceOrientationEvent.requestPermission());
      }
      if (hasAccel && typeof window.DeviceMotionEvent.requestPermission === "function") {
        reqs.push(window.DeviceMotionEvent.requestPermission());
      }
      Promise.all(reqs).then(function (res) {
        if (res.every(function (r) { return r === "granted"; })) {
          tilt.granted = true;
          setMotionOn(true);
          setText("motion-label", "体感");
          toast("斜一下手机，光会跟着走");
        } else {
          toast("没拿到体感权限，其他效果照常在");
        }
      }).catch(function () { toast("这台手机暂时开不了体感"); });
    }

    btn.addEventListener("click", function () {
      haptic(12);
      tapPulse(btn);
      if (tilt.active) { setMotionOn(false); return; }
      if (needPermission && !tilt.granted) { ask(); return; }
      setMotionOn(true);
    });

    if (!needPermission) {
      // 安卓 / 国产浏览器不需要授权，进页面就开
      setMotionOn(true);
      setTimeout(function () {
        try {
          if (localStorage.getItem("letter-motion-hint") === "1") return;
          localStorage.setItem("letter-motion-hint", "1");
        } catch (e) {}
        toast("斜一下手机，光会跟着走");
      }, 2600);
      // 拿不到方向数据时自动收起，避免留着一个没反应的开关
      setTimeout(function () {
        if (!tilt.gotEvent && tilt.active) {
          setMotionOn(false);
          btn.classList.add("is-unsupported");
        }
      }, 4200);
    }
  }

  /* ---------- 手机：读信时保持屏幕常亮 ---------- */
  function initWakeLock() {
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== "function") return;
    var lock = null;
    function request() {
      navigator.wakeLock.request("screen").then(function (l) {
        lock = l;
        if (l.addEventListener) l.addEventListener("release", function () { lock = null; });
      }).catch(function () {});
    }
    if (document.visibilityState === "visible") request();
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && !lock) request();
    });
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
    document.body.classList.add("js-enhanced");
    initGate();
    initHero();
    initCountdown();
    initHeroParallax();
    initLetter();
    initPhotos();
    initLightboxNav();
    initVoice();
    initBgm();
    initFinale();
    initSky();
    initSparkField();
    initScrollProgress();
    initParallax();
    initPointerHalo();
    initMobileMotion();
    initWakeLock();
    initReveal();

    $("lightbox-close").addEventListener("click", closeLightbox);
    $("lightbox").addEventListener("click", function (e) {
      if (e.target === $("lightbox")) closeLightbox();
    });
    document.addEventListener("keydown", function (e) {
      if ($("lightbox").hidden) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
    });
  });
})();
