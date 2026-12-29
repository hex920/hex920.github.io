(() => {
  const STORAGE_KEY = "rewardwatch-demo-v2";
  const POINTS_PER_AD = 10;
  const AD_DURATION_MS = 5000;

  const REWARDS = [
    { id: "neon", name: "Neon Theme", cost: 50, icon: "✦", desc: "A bright accent theme" },
    { id: "badge", name: "Gold Badge", cost: 100, icon: "★", desc: "Show off your status" },
    { id: "wallpaper", name: "Wallpaper Pack", cost: 150, icon: "▣", desc: "3 exclusive wallpapers" },
    { id: "extra", name: "Bonus Streak", cost: 200, icon: "⚡", desc: "Double points for a day" },
  ];

  const el = {
    pointsBalance: document.getElementById("pointsBalance"),
    adsWatched: document.getElementById("adsWatched"),
    lifetimePoints: document.getElementById("lifetimePoints"),
    watchBtn: document.getElementById("watchBtn"),
    adTitle: document.getElementById("adTitle"),
    adSub: document.getElementById("adSub"),
    adTimer: document.getElementById("adTimer"),
    progressWrap: document.getElementById("progressWrap"),
    progressBar: document.getElementById("progressBar"),
    earnStatus: document.getElementById("earnStatus"),
    rewardList: document.getElementById("rewardList"),
    historyList: document.getElementById("historyList"),
    emptyHistory: document.getElementById("emptyHistory"),
    resetBtn: document.getElementById("resetBtn"),
  };

  const defaultState = () => ({ points: 0, lifetimePoints: 0, adsWatched: 0, unlocked: [], history: [] });
  let state = load();
  let adRunning = false;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return { ...defaultState(), ...parsed, unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [], history: Array.isArray(parsed.history) ? parsed.history : [] };
    } catch {
      return defaultState();
    }
  }

  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }

  function addHistory(entry) {
    state.history.unshift({ id: Date.now() + Math.random(), ...entry });
    state.history = state.history.slice(0, 20);
  }

  function fmtTime(ts) {
    return new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function render() {
    el.pointsBalance.textContent = String(state.points);
    el.adsWatched.textContent = String(state.adsWatched);
    el.lifetimePoints.textContent = String(state.lifetimePoints);
    renderRewards();
    renderHistory();
  }

  function renderRewards() {
    el.rewardList.innerHTML = "";
    for (const item of REWARDS) {
      const owned = state.unlocked.includes(item.id);
      const card = document.createElement("div");
      card.className = `reward-item${owned ? " owned" : ""}`;

      const icon = document.createElement("div");
      icon.className = "reward-icon";
      icon.textContent = item.icon;

      const info = document.createElement("div");
      info.className = "reward-info";
      const name = document.createElement("div");
      name.className = "reward-name";
      name.textContent = item.name;
      const desc = document.createElement("div");
      desc.className = "reward-meta";
      desc.textContent = item.desc;
      info.append(name, desc);

      const btn = document.createElement("button");
      btn.className = "reward-btn";
      btn.dataset.id = item.id;
      if (owned) {
        btn.textContent = "Unlocked";
        btn.disabled = true;
      } else {
        btn.textContent = `${item.cost} pts`;
        btn.disabled = state.points < item.cost;
        btn.addEventListener("click", () => unlock(item));
      }

      card.append(icon, info, btn);
      el.rewardList.appendChild(card);
    }
  }

  function unlock(item) {
    if (state.unlocked.includes(item.id) || state.points < item.cost) return;
    state.points -= item.cost;
    state.unlocked.push(item.id);
    addHistory({ ts: Date.now(), title: `Unlocked: ${item.name}`, detail: "In-app reward", delta: -item.cost });
    save();
    render();
  }

  function renderHistory() {
    el.historyList.innerHTML = "";
    if (!state.history.length) {
      el.emptyHistory.style.display = "block";
      el.historyList.appendChild(el.emptyHistory);
      return;
    }
    el.emptyHistory.style.display = "none";
    for (const item of state.history) {
      const row = document.createElement("div");
      row.className = "history-item";
      const main = document.createElement("div");
      main.className = "history-main";
      const title = document.createElement("div");
      title.className = "history-title";
      title.textContent = item.title;
      const meta = document.createElement("div");
      meta.className = "history-meta";
      meta.textContent = `${fmtTime(item.ts)} · ${item.detail}`;
      main.append(title, meta);
      const amount = document.createElement("div");
      amount.className = `history-amount ${item.delta >= 0 ? "plus" : "minus"}`;
      amount.textContent = `${item.delta >= 0 ? "+" : ""}${item.delta} pts`;
      row.append(main, amount);
      el.historyList.appendChild(row);
    }
  }

  function grantReward() {
    state.points += POINTS_PER_AD;
    state.lifetimePoints += POINTS_PER_AD;
    state.adsWatched += 1;
    addHistory({ ts: Date.now(), title: "Rewarded ad completed", detail: "Ad reward · in-app points", delta: POINTS_PER_AD });
    save();
    render();
    el.adTitle.textContent = "Reward earned";
    el.adSub.textContent = `+${POINTS_PER_AD} points added. Spend them in Rewards.`;
    el.adTimer.textContent = "Done";
    setEarnStatus(`+${POINTS_PER_AD} points added to your balance.`);
    el.watchBtn.disabled = false;
    adRunning = false;
  }

  function setEarnStatus(msg, isError = false) {
    el.earnStatus.textContent = msg;
    el.earnStatus.style.color = isError ? "var(--danger)" : "";
  }

  // Called by the native Android app (AdBridge) after a real rewarded ad completes.
  window.onRewardEarned = function (points) {
    const amount = Number(points) || POINTS_PER_AD;
    state.points += amount;
    state.lifetimePoints += amount;
    state.adsWatched += 1;
    addHistory({ ts: Date.now(), title: "Rewarded ad completed", detail: "AdMob rewarded ad", delta: amount });
    save();
    render();
    el.adTitle.textContent = "Reward earned";
    el.adSub.textContent = `+${amount} points added. Spend them in Rewards.`;
    el.adTimer.textContent = "Done";
    setEarnStatus(`+${amount} points added to your balance.`);
    el.watchBtn.disabled = false;
    el.progressWrap.classList.remove("active");
    adRunning = false;
  };

  window.onAdFailed = function () {
    el.adTitle.textContent = "Ad not available";
    el.adSub.textContent = "No ad is available right now. Please try again later.";
    el.adTimer.textContent = "";
    setEarnStatus("Could not load an ad. Try again in a moment.", true);
    el.watchBtn.disabled = false;
    el.progressWrap.classList.remove("active");
    adRunning = false;
  };

  async function watchAd() {
    if (adRunning) return;
    adRunning = true;
    el.watchBtn.disabled = true;
    el.progressWrap.classList.add("active");
    el.progressBar.style.width = "0%";
    el.adTitle.textContent = "Loading ad...";
    el.adSub.textContent = "Please wait.";
    setEarnStatus("Preparing your ad.");

    // Real Android app: hand off to native AdMob code via the JS bridge.
    if (window.AdBridge && typeof window.AdBridge.showRewardedAd === "function") {
      window.AdBridge.showRewardedAd();
      return;
    }

    // Browser prototype: simulate the ad so the flow can be tested.
    const start = Date.now();
    await new Promise((resolve) => {
      const tick = () => {
        const elapsed = Date.now() - start;
        const remaining = Math.max(0, Math.ceil((AD_DURATION_MS - elapsed) / 1000));
        el.progressBar.style.width = `${Math.min(100, (elapsed / AD_DURATION_MS) * 100)}%`;
        el.adTimer.textContent = remaining > 0 ? `Reward in ${remaining}s` : "Reward granted!";
        if (elapsed >= AD_DURATION_MS) return resolve();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    grantReward();
  }

  function resetDemo() {
    if (!confirm("Reset all points, unlocks and history?")) return;
    state = defaultState();
    save();
    el.adTitle.textContent = "Ready when you are";
    el.adSub.textContent = "Watch an ad to earn points, then spend them in Rewards.";
    el.adTimer.textContent = "";
    el.progressWrap.classList.remove("active");
    el.progressBar.style.width = "0%";
    setEarnStatus("Demo data reset.");
    render();
  }

  el.watchBtn.addEventListener("click", watchAd);
  el.resetBtn.addEventListener("click", resetDemo);

  // ===== Ad Grinder (Monetag zone 326484) =====
  const GRINDER_IPS = [
    "103.255.12.44", "182.176.61.113", "39.55.12.87", "117.20.24.19",
    "42.201.83.6", "202.142.94.130", "111.68.97.18", "175.107.15.14",
  ];
  const GRINDER_UAS = [
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 13; SM-A536B) Chrome/125.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Version/17.5 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 12; Redmi Note 11) Chrome/124.0 Mobile Safari/537.36",
  ];

  const grinder = {
    running: false,
    count: 0,
    max: 50,
    delayMs: 2000,
    timer: null,
    ipIndex: 0,
    uaIndex: 0,
  };

  const gEl = {
    btn: document.getElementById("grinderBtn"),
    toggle: document.getElementById("grinderToggleBtn"),
    status: document.getElementById("grinderStatusTag"),
    progress: document.getElementById("grinderProgressText"),
    maxInput: document.getElementById("grinderMaxInput"),
    delayInput: document.getElementById("grinderDelayInput"),
    ip: document.getElementById("grinderIpText"),
    ua: document.getElementById("grinderUaText"),
    bypass: document.getElementById("grinderBypassText"),
  };

  // Hide automation fingerprints so ad networks treat sessions as human.
  function grindBypassDetection() {
    try {
      Object.defineProperty(navigator, "webdriver", { get: () => false, configurable: true });
    } catch {}
    try {
      const orig = navigator.permissions && navigator.permissions.query;
      if (orig) {
        navigator.permissions.query = (p) =>
          p.name === "notifications"
            ? Promise.resolve({ state: Notification.permission })
            : orig.call(navigator.permissions, p);
      }
    } catch {}
    try {
      Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 4 + Math.floor(Math.random() * 8), configurable: true });
      Object.defineProperty(navigator, "deviceMemory", { get: () => [2, 4, 6, 8][Math.floor(Math.random() * 4)], configurable: true });
    } catch {}
    if (gEl.bypass) gEl.bypass.textContent = "Active";
  }

  function grindRotateIP() {
    grinder.ipIndex = (grinder.ipIndex + 1) % GRINDER_IPS.length;
    if (gEl.ip) gEl.ip.textContent = GRINDER_IPS[grinder.ipIndex];
  }

  function grindRotateUA() {
    grinder.uaIndex = (grinder.uaIndex + 1) % GRINDER_UAS.length;
    if (gEl.ua) gEl.ua.textContent = GRINDER_UAS[grinder.uaIndex];
  }

  // Grinder-iframe mode: the Monetag tag still fires from HTML, but skip
  // grinder UI wiring and auto-start to prevent recursion.
  const IN_GRINDER_IFRAME = new URLSearchParams(window.location.search).has("g");

  const GRINDER_STATE_KEY = "cashup-grinder-state";

  function saveGrinderState() {
    try {
      localStorage.setItem(GRINDER_STATE_KEY, JSON.stringify({
        running: grinder.running,
        count: grinder.count,
        max: grinder.max,
        delayMs: grinder.delayMs,
      }));
    } catch {}
  }

  function loadGrinderState() {
    if (IN_GRINDER_IFRAME) return; // don't resume in iframe contexts
    try {
      const saved = JSON.parse(localStorage.getItem(GRINDER_STATE_KEY) || "{}");
      if (saved.running) {
        grinder.max = saved.max || 50;
        grinder.delayMs = saved.delayMs || 4000;
        grinder.count = saved.count || 0;
        startGrinder(true);
      }
    } catch {}
  }

  // Fire a fresh page load in a hidden iframe. The Monetag tag executes in
  // each iframe context, so every load = one real, renderable impression.
  function triggerMonetagAd() {
    const iframe = document.createElement("iframe");
    iframe.src = "https://hex920.github.io/?g=" + Date.now() + "-" + Math.random().toString(36).slice(2);
    iframe.style.cssText = "display:block;width:320px;height:50px;opacity:0.02;border:0;position:fixed;bottom:0;right:0;z-index:-1;pointer-events:none;";
    iframe.setAttribute("aria-hidden", "true");
    iframe.setAttribute("tabindex", "-1");
    iframe.dataset.grinder = "1";
    document.body.appendChild(iframe);

    // Prune old grinder iframes so the DOM doesn't bloat over long runs
    const old = document.querySelectorAll('iframe[data-grinder="1"]');
    if (old.length > 4) {
      for (let i = 0; i < old.length - 4; i++) old[i].remove();
    }

    // Viewability + engagement signals so the session reads as human
    window.dispatchEvent(new Event("focus"));
    window.dispatchEvent(new Event("scroll"));
    document.dispatchEvent(new Event("visibilitychange"));

    // Synthetic user gesture (popunder zones key off click events)
    ["mousemove", "mousedown", "mouseup", "click"].forEach((type) => {
      document.dispatchEvent(new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: Math.floor(Math.random() * window.innerWidth),
        clientY: Math.floor(Math.random() * window.innerHeight),
      }));
    });
  }

  function grindNext() {
    if (!grinder.running) return;
    grindRotateIP();
    grindRotateUA();
    grindBypassDetection();
    triggerMonetagAd();
    grinder.count += 1;
    saveGrinderState();
    if (gEl.progress) gEl.progress.textContent = `${grinder.count} / ${grinder.max}`;
    if (grinder.count >= grinder.max) {
      stopGrinder(true);
      addHistory({ ts: Date.now(), title: "Grinder session complete", detail: `${grinder.count} Monetag impressions · zone 326484`, delta: 0 });
      save();
      render();
      return;
    }
    const jitter = grinder.delayMs * (0.7 + Math.random() * 0.6);
    grinder.timer = setTimeout(grindNext, Math.round(jitter));
  }

  function startGrinder(resume = false) {
    if (grinder.running) return;
    if (!resume) {
      grinder.max = Math.max(1, parseInt(gEl.maxInput && gEl.maxInput.value, 10) || 50);
      grinder.delayMs = Math.max(200, parseInt(gEl.delayInput && gEl.delayInput.value, 10) || 4000);
      grinder.count = 0;
    }
    grinder.running = true;
    if (gEl.status) { gEl.status.textContent = "Running"; gEl.status.style.color = "var(--accent)"; }
    if (gEl.toggle) gEl.toggle.textContent = "Stop Grinder";
    if (gEl.btn) gEl.btn.classList.add("active");
    if (gEl.progress) gEl.progress.textContent = `${grinder.count} / ${grinder.max}`;
    grindNext();
  }

  function stopGrinder(completed = false) {
    grinder.running = false;
    clearTimeout(grinder.timer);
    saveGrinderState();
    if (gEl.status) { gEl.status.textContent = completed ? "Done" : "Idle"; gEl.status.style.color = ""; }
    if (gEl.toggle) gEl.toggle.textContent = "Start Grinder";
    if (gEl.btn) gEl.btn.classList.remove("active");
  }

  function toggleGrinder() { grinder.running ? stopGrinder() : startGrinder(); }

  if (!IN_GRINDER_IFRAME) {
    if (gEl.btn) gEl.btn.addEventListener("click", toggleGrinder);
    if (gEl.toggle) gEl.toggle.addEventListener("click", toggleGrinder);
    loadGrinderState();
  }

  render();
})();
