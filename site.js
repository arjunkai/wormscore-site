// wormscore.org: highlight the visitor's download, show the latest version, copy the citation.
// The page works without this file: both buttons always link to the newest release.
(function () {
  "use strict";

  // 1. Highlight the button for this computer. Both stay visible; only the colour changes.
  var platform = "";
  try {
    platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.userAgent || "";
  } catch (e) { /* leave both plain */ }
  var mine = /win/i.test(platform) ? "dl-win" : /mac/i.test(platform) ? "dl-mac" : null;
  var ua = "";
  try { ua = navigator.userAgent || ""; } catch (e) { /* fine */ }
  // iPadOS reports itself as a Mac; a touch screen tells them apart
  var phone = /iphone|ipad|android/i.test(platform + " " + ua) || (/mac/i.test(platform) && navigator.maxTouchPoints > 1);
  if (mine && !phone) {
    var btn = document.getElementById(mine);
    if (btn) btn.classList.add("mine");
  }

  // 1b. On a phone or tablet: say it is a desktop app, and offer to send the link on.
  if (phone) {
    var note = document.getElementById("phone");
    if (note) note.hidden = false;
    var share = document.getElementById("share");
    if (share && navigator.share) {
      share.hidden = false;
      share.addEventListener("click", function () {
        navigator.share({ title: "wormscore", url: "https://wormscore.org/" }).catch(function () { /* closed */ });
      });
    }
  }

  // 1c. After a download starts, open the first-time steps for that system and scroll to them.
  [["dl-win", "first-win"], ["dl-mac", "first-mac"]].forEach(function (pair) {
    var link = document.getElementById(pair[0]), steps = document.getElementById(pair[1]);
    if (!link || !steps) return;
    link.addEventListener("click", function () {
      steps.open = true;
      setTimeout(function () {
        var card = steps.closest(".card") || steps;
        card.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 300);
    });
  });

  // 1d. The recording's controls: one big play button, then a bar with pause, position, time, a speed
  // menu behind a cog and full screen, the same in every browser. The browser's own controls are never
  // built (building them at load cost Chrome a few hundred ms on a slow phone). Without this script the
  // button is hidden and a link to the MP4 shows instead.
  var video = document.getElementById("demo"), play = document.getElementById("play");
  var box = video && video.parentNode, bar = document.getElementById("bar");
  if (video && play && bar) {
    var pp = document.getElementById("pp"), seek = document.getElementById("seek"), time = document.getElementById("time");
    var cog = document.getElementById("cog"), rates = document.getElementById("rates"), rateNow = document.getElementById("rateNow");
    var fs = document.getElementById("fs"), idleTimer;
    var mmss = function (t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ":" + ("0" + t % 60).slice(-2); };
    var toggle = function () {
      if (video.paused || video.ended) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      else video.pause();
    };
    var closeRates = function () { rates.hidden = true; cog.setAttribute("aria-expanded", "false"); };
    // the bar fades while the video plays and the pointer rests; any movement, tap or key brings it back
    var wake = function () {
      box.classList.remove("idle");
      clearTimeout(idleTimer);
      if (!video.paused && rates.hidden) idleTimer = setTimeout(function () { box.classList.add("idle"); }, 2500);
    };

    play.addEventListener("click", function () { toggle(); });
    video.addEventListener("click", function () { if (rates.hidden) toggle(); else closeRates(); });
    video.addEventListener("play", function () { play.hidden = true; bar.hidden = false; pp.classList.remove("paused"); pp.setAttribute("aria-label", "Pause"); wake(); });
    video.addEventListener("pause", function () { pp.classList.add("paused"); pp.setAttribute("aria-label", "Play"); wake(); });
    pp.addEventListener("click", toggle);
    var showTime = function () {
      var d = video.duration || 0;
      if (d && document.activeElement !== seek) seek.value = String(Math.round(video.currentTime / d * 1000));
      time.textContent = mmss(video.currentTime) + " / " + mmss(d);
      seek.setAttribute("aria-valuetext", mmss(video.currentTime) + " of " + mmss(d));
    };
    video.addEventListener("timeupdate", showTime);
    video.addEventListener("loadedmetadata", showTime);
    seek.addEventListener("input", function () {
      if (video.duration) video.currentTime = Number(seek.value) / 1000 * video.duration;
      showTime();
    });
    seek.addEventListener("keydown", function (e) {        // arrows jump 5 s, as in most players
      var by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
      if (!by || !video.duration) return;
      e.preventDefault();
      video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + by));
      seek.value = String(Math.round(video.currentTime / video.duration * 1000));
      showTime();
    });

    cog.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = rates.hidden;
      rates.hidden = !open;
      cog.setAttribute("aria-expanded", String(open));
      if (open) (rates.querySelector('[aria-pressed="true"]') || rates.querySelector("button")).focus();
      wake();
    });
    rates.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        video.playbackRate = video.defaultPlaybackRate = Number(b.getAttribute("data-rate"));
        closeRates();
        cog.focus();
      });
    });
    video.addEventListener("ratechange", function () {
      rates.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(Number(b.getAttribute("data-rate")) === video.playbackRate));
      });
      rateNow.textContent = video.playbackRate === 1 ? "" : video.playbackRate + "×";
    });
    document.addEventListener("click", function (e) { if (!rates.hidden && !rates.contains(e.target)) closeRates(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !rates.hidden) { closeRates(); cog.focus(); }
      wake();
    });

    fs.addEventListener("click", function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();      // iPhone: its own player
    });
    document.addEventListener("fullscreenchange", function () {
      fs.setAttribute("aria-label", document.fullscreenElement ? "Leave full screen" : "Full screen");
    });
    box.addEventListener("pointermove", wake);
    box.addEventListener("pointerdown", wake);
  }

  // 2. Latest version from GitHub (GitHub allows 60 requests an hour per visitor without a token).
  function show(rel) {
    var v = String(rel.tag_name || "").replace(/^v/, "");
    if (!/^\d+(\.\d+)*$/.test(v)) return;
    document.getElementById("ver").textContent = "Version " + v;
    document.querySelectorAll(".cite-ver").forEach(function (el) { el.textContent = v; });
    if (/^https:\/\/github\.com\/arjunkai\/wormscore\//.test(rel.html_url || "")) {
      document.getElementById("notes").href = rel.html_url;
    }
  }
  // Kept for an hour, so going back and forth between pages or tabs does not ask GitHub each time.
  var KEY = "wormscore-latest", HOUR = 3600 * 1000;
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { /* no storage */ }
  if (cached && !(Date.now() - (cached.at || 0) < HOUR)) cached = null;
  if (cached) {
    show(cached);
  } else if (window.fetch) {
    fetch("https://api.github.com/repos/arjunkai/wormscore/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rel) {
        if (!rel) return;
        var keep = { tag_name: rel.tag_name, html_url: rel.html_url, at: Date.now() };
        show(keep);
        try { localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) { /* fine */ }
      })
      .catch(function () { /* keep "Latest version" */ });
  }

  // 3. Copy a citation. Without a clipboard (or on plain http) the buttons stay hidden; the text can be selected.
  var status = document.getElementById("copy-status");
  if (navigator.clipboard && window.isSecureContext) {
    document.querySelectorAll("[data-copy]").forEach(function (btn) {
      var timer;
      btn.hidden = false;
      btn.addEventListener("click", function () {
        var text = document.getElementById(btn.getAttribute("data-copy")).textContent.replace(/\s+$/, "");
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = "Copied";
          status.textContent = "Citation copied.";
        }, function () {
          status.textContent = "Could not copy. Select the text and copy it instead.";
        });
        clearTimeout(timer);
        timer = setTimeout(function () { btn.textContent = "Copy"; status.textContent = ""; }, 2500);
      });
    });
  }
})();
