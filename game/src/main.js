// main: Tidewater Roads — an open world where the road is only a road
// twice a day. Walk the seabed at low tide, sail the same street at high
// water, deliver market orders whose prices rise with the flood, and
// spend the earnings on levees before the sea takes a district for good.
// Twelve districts, thirty-six tide towers, forty-eight crossings and
// ninety-six market orders, all ruled by one tide clock.

// Classic script for file:// offline play: the sibling scripts load
// before this one and share their declarations as globals — no imports.

const canvas = document.getElementById("sea");
const ctx = canvas.getContext("2d");

const S = {
  phase: Math.asin(0.1), level: 0.1, time: 0, cycle: 1,
  states: freshDistrictState(),
  player: { x: -560, y: 190, walking: false, flip: false },
  vehicle: freshVehicle(-468, 222, -0.2),
  riding: false,
  purse: { coins: 40, delivered: 0 },
  activeOrder: null, activePrice: 0, activeRisk: 0, cargoCrates: 0,
  cam: { x: -480, y: 90, zoom: 1.0, rot: 0 },
  mapOpen: false, caption: "", banner: "", bannerUntil: 0,
  routePath: [], waypoint: null, staged: null, keeperOnTower: null,
  lastDistrict: "saltmarket",
};
S.groundAt = (x, y) => Math.max(
  islandElevationAt(x, y, S.states),
  roadElevationAt(x, y, S.states)
);
S.boardFor = (di) => {
  const rows = ordersOnBoard(di, S.states, S.level);
  // the order you are carrying stays chalked first, in gold, so the
  // board and the task banner always tell the same story
  if (S.activeOrder && S.activeOrder.fromIndex === di) {
    const i = rows.findIndex((r) => r.order.id === S.activeOrder.id);
    if (i >= 0) { const [row] = rows.splice(i, 1); row.active = true; rows.unshift(row); }
  }
  return rows;
};
S.refreshPrices = () => {
  if (!S.activeOrder) { S.activePrice = 0; S.activeRisk = 0; return; }
  S.activePrice = orderPriceNow(S.activeOrder, S.states, S.level);
  S.activeRisk = orderWaterRisk(S.activeOrder, S.states, S.level);
};
S.refreshRoute = () => {
  if (!S.activeOrder) { S.routePath = []; return; }
  const from = DISTRICTS.indexOf(nearestDistrict(S.player.x, S.player.y).district);
  S.routePath = planRoute(from, S.activeOrder.toIndex, S.states, S.level,
    S.groundAt, S.vehicle.mode === "hull" ? "hull" : "wheels");
};

// --- harbour sounds, made with oscillators: bell, coins, splash --------
let audio = null;
function ensureAudio() {
  if (!audio) {
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  }
  if (audio && audio.state === "suspended") audio.resume();
}
function tone(freq, dur, gain, type = "sine", when = 0) {
  if (!audio) return;
  const t = audio.currentTime + when;
  const osc = audio.createOscillator(), g = audio.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(audio.destination);
  osc.start(t); osc.stop(t + dur);
}
const bellSound = () => { tone(392, 1.6, 0.16); tone(587, 1.2, 0.08); };
const coinSound = () => { tone(988, 0.16, 0.12, "triangle"); tone(1319, 0.3, 0.12, "triangle", 0.09); };
const splashSound = () => tone(180 + Math.random() * 60, 0.35, 0.05, "triangle");

// --- input ---------------------------------------------------------------
const keys = new Set();
window.addEventListener("keydown", (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  keys.add(k);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (S.staged) return;
  if (k === "m") S.mapOpen = !S.mapOpen;
  if (k === "e") toggleBoarding();
  if (k === "f") marketAction();
  if (k === "b") leveeAction();
  if (k === " ") { bellSound(); splashSound(); }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointerdown", (e) => {
  ensureAudio();
  if (S.staged) return;
  const world = screenToWorld(e.clientX, e.clientY);
  S.waypoint = world;
  const near = nearestDistrict(world.x, world.y);
  showBanner(`Route marked toward ${near.district.name}`);
});

function screenToWorld(sx, sy) {
  const dx = (sx - canvas.width / 2) / S.cam.zoom;
  const dy = (sy - canvas.height / 2) / S.cam.zoom;
  const cos = Math.cos(-S.cam.rot), sin = Math.sin(-S.cam.rot);
  return { x: S.cam.x + dx * cos - dy * sin, y: S.cam.y + dx * sin + dy * cos };
}

function showBanner(text, seconds = 3.2) {
  S.banner = text;
  S.bannerUntil = S.time + seconds;
}
function showCaption(text) { S.caption = text; }

function toggleBoarding() {
  if (S.riding) {
    S.riding = false;
    S.player.x = S.vehicle.x + 54;
    S.player.y = S.vehicle.y + 44;
    showCaption("Ashore. The street may be a canal when you return.");
  } else if (Math.hypot(S.player.x - S.vehicle.x, S.player.y - S.vehicle.y) < 120) {
    S.riding = true;
    showCaption("At the helm — wheels for the seabed, hull for the street-canal.");
    splashSound();
  } else {
    showCaption("Your cart-boat waits where you left her — follow the red pennant.");
  }
}

function marketAction() {
  const { district, distance } = nearestDistrict(
    S.riding ? S.vehicle.x : S.player.x, S.riding ? S.vehicle.y : S.player.y);
  const di = DISTRICTS.indexOf(district);
  if (distance > 360) { showCaption("Find a district market board to trade."); return; }
  if (S.activeOrder && S.activeOrder.toIndex === di) {
    const paid = deliverOrder(S.activeOrder, S.states, S.level, S.purse);
    coinSound();
    showCaption(`Delivered to ${district.name}: ${paid} coins. The town remembers.`);
    S.activeOrder = null; S.cargoCrates = 0; S.routePath = [];
    S.refreshPrices();
    return;
  }
  if (S.activeOrder) {
    showCaption(`Cargo aboard for ${DISTRICTS[S.activeOrder.toIndex].name} — deliver it first.`);
    return;
  }
  const board = S.boardFor(di);
  const pick = board[0];
  S.activeOrder = pick.order;
  S.cargoCrates = pick.order.crates;
  S.refreshPrices();
  S.refreshRoute();
  coinSound();
  showCaption(
    `${pick.order.crates}× ${pick.order.goods} for ${DISTRICTS[pick.order.toIndex].name} — ${S.activePrice} coins, and rising with the water.`);
}

function leveeAction() {
  const { district, distance } = nearestDistrict(
    S.riding ? S.vehicle.x : S.player.x, S.riding ? S.vehicle.y : S.player.y);
  if (distance > 420) { showCaption("Stand in a district to raise its levee."); return; }
  const result = buildLevee(DISTRICTS.indexOf(district), S.states, S.purse);
  showCaption(result.say);
  if (result.ok) bellSound();
}

// --- simulation ------------------------------------------------------------
let lastSlackSign = 1;
function update(dt) {
  if (S.staged) return; // maker still: the sea holds its breath
  S.time += dt;
  const prevPhase = S.phase;
  S.phase += (dt / TIDE_CYCLE_SECONDS) * Math.PI * 2;
  if (Math.floor(S.phase / (Math.PI * 2)) > Math.floor(prevPhase / (Math.PI * 2))) {
    S.cycle += 1;
    const events = advanceFloodCycle(S.states);
    showBanner(`Cycle ${S.cycle} — ${events[5]}`);
    bellSound();
  }
  S.level = tideLevelAtPhase(S.phase);
  const slackSign = Math.sign(Math.cos(S.phase)) || 1;
  if (slackSign !== lastSlackSign) {
    lastSlackSign = slackSign;
    bellSound();
    showCaption(S.level > 0
      ? "High water. Every road is a canal now — sail the streets."
      : "Low water. The seabed is a road again — drive it while it lasts.");
  }
  S.refreshPrices();

  const ix = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  const iy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  const hurry = keys.has("shift") ? 1.45 : 1;

  if (S.riding) {
    const depth = S.level - S.groundAt(S.vehicle.x, S.vehicle.y);
    S.vehicle.mode = vehicleModeAtDepth(depth);
    const speed = vehicleSpeedForMode(S.vehicle.mode, S.cargoCrates) * hurry;
    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const targetAngle = Math.atan2(iy, ix);
      let turn = targetAngle - S.vehicle.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      S.vehicle.angle += turn * Math.min(1, dt * 3.4);
      S.vehicle.vx += Math.cos(S.vehicle.angle) * speed * 2.2 * dt;
      S.vehicle.vy += Math.sin(S.vehicle.angle) * speed * 2.2 * dt;
      S.vehicle.wheelSpin = (S.vehicle.wheelSpin || 0) + dt * 6;
    }
    const drag = Math.pow(0.22, dt);
    S.vehicle.vx *= drag; S.vehicle.vy *= drag;
    const vNow = Math.hypot(S.vehicle.vx, S.vehicle.vy);
    if (vNow > speed) { S.vehicle.vx *= speed / vNow; S.vehicle.vy *= speed / vNow; }
    S.vehicle.x += S.vehicle.vx * dt;
    S.vehicle.y += S.vehicle.vy * dt;
    S.player.x = S.vehicle.x; S.player.y = S.vehicle.y;
    S.player.walking = false;
    if (moving && S.vehicle.mode !== "wheels" && Math.random() < dt * 2) splashSound();
  } else {
    const depth = S.level - S.groundAt(S.player.x, S.player.y);
    const wading = depth > 0.12 ? 0.45 : depth > -0.05 ? 0.75 : 1;
    const speed = 235 * hurry * wading;
    S.player.walking = ix !== 0 || iy !== 0;
    if (S.player.walking) {
      const len = Math.hypot(ix, iy);
      S.player.x += (ix / len) * speed * dt;
      S.player.y += (iy / len) * speed * dt;
      if (ix !== 0) S.player.flip = ix < 0;
    }
  }
  S.player.x = Math.max(-1950, Math.min(1950, S.player.x));
  S.player.y = Math.max(-1300, Math.min(1350, S.player.y));
  S.vehicle.x = Math.max(-1950, Math.min(1950, S.vehicle.x));
  S.vehicle.y = Math.max(-1300, Math.min(1350, S.vehicle.y));

  // camera glides after the keeper; the chart freezes the world view
  const focus = S.riding ? S.vehicle : S.player;
  const lead = S.riding ? 90 : 30;
  const tx = focus.x + Math.cos(S.vehicle.angle) * (S.riding ? lead : 0);
  const ty = focus.y + Math.sin(S.vehicle.angle) * (S.riding ? lead : 0) - 24;
  S.cam.x += (tx - S.cam.x) * Math.min(1, dt * 2.6);
  S.cam.y += (ty - S.cam.y) * Math.min(1, dt * 2.6);
  S.cam.rot += (0 - S.cam.rot) * Math.min(1, dt * 1.4);
  const targetZoom = S.riding ? 0.94 : 1.06;
  S.cam.zoom += (targetZoom - S.cam.zoom) * Math.min(1, dt * 1.6);

  const near = nearestDistrict(S.player.x, S.player.y);
  if (near.distance < 330 && near.district.id !== S.lastDistrict) {
    S.lastDistrict = near.district.id;
    const di = DISTRICTS.indexOf(near.district);
    const flooded = S.level > districtThreshold(near.district, S.states[di]);
    showBanner(
      `${near.district.name} — ${near.district.landmark}${flooded ? " · under water" : ""}`);
  }
  if (S.banner && S.time > S.bannerUntil) S.banner = "";
  if (S.activeOrder && Math.floor(S.time * 2) !== Math.floor((S.time - dt) * 2)) S.refreshRoute();
}

// --- rendering -------------------------------------------------------------
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

function drawRouteInWorld() {
  if (!S.activeOrder) return;
  const dest = DISTRICTS[S.activeOrder.toIndex];
  ctx.save();
  ctx.strokeStyle = "rgba(193,39,45,0.85)"; ctx.lineWidth = 5;
  ctx.setLineDash([4, 16]); ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(S.player.x, S.player.y);
  for (const di of S.routePath.slice(1)) ctx.lineTo(DISTRICTS[di].x, DISTRICTS[di].y);
  ctx.lineTo(dest.x, dest.y);
  ctx.stroke(); ctx.setLineDash([]);
  // name the dotted line where it crosses the water, so no one has
  // to guess whether it is a safe channel or merely an arrow
  const lx = S.player.x + (dest.x - S.player.x) * 0.30;
  const ly = S.player.y + (dest.y - S.player.y) * 0.30 + 62;
  ctx.font = "italic bold 17px Georgia, serif"; ctx.textAlign = "center";
  const label = "your delivery route →";
  const lw = ctx.measureText(label).width + 30;
  ctx.fillStyle = "rgba(140,24,30,0.88)";
  ctx.beginPath(); ctx.roundRect(lx - lw / 2, ly - 19, lw, 27, 13); ctx.fill();
  ctx.strokeStyle = "rgba(247,239,219,0.75)"; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = "#f7efdb";
  ctx.fillText(label, lx, ly);
  // destination flag over the market
  ctx.fillStyle = "#c1272d";
  ctx.beginPath();
  ctx.moveTo(dest.x, dest.y - 300); ctx.lineTo(dest.x + 64, dest.y - 282);
  ctx.lineTo(dest.x, dest.y - 264); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(dest.x, dest.y - 300); ctx.lineTo(dest.x, dest.y - 210); ctx.stroke();
  ctx.restore();
}

function render() {
  const W = canvas.width, H = canvas.height;
  const viewRadius = Math.hypot(W, H) / 2 / S.cam.zoom + 260;
  const view = {
    minX: S.cam.x - viewRadius, maxX: S.cam.x + viewRadius,
    minY: S.cam.y - viewRadius, maxY: S.cam.y + viewRadius,
  };
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(S.cam.rot);
  ctx.scale(S.cam.zoom, S.cam.zoom);
  ctx.translate(-S.cam.x, -S.cam.y);

  drawSeabedAndSea(ctx, view, S.level, S.time);
  drawDistrictIslands(ctx, S.states, S.level);
  drawCausewayRoads(ctx, S.level, S.groundAt);
  drawFloodWater(ctx, view, S.level, S.groundAt, S.time);
  drawDrownedRoads(ctx, S.level, S.groundAt);
  drawTowns(ctx, S.states, S.level, S.time, S.boardFor, view);
  // the delivery route rides over rooftops and trees: it is the
  // keeper's own chart-line, and its label must never be eaten
  drawRouteInWorld();

  const vehicleDepth = S.level - S.groundAt(S.vehicle.x, S.vehicle.y);
  S.vehicle.mode = drawAmphibiousVehicle(ctx, S.vehicle, vehicleDepth, S.cargoCrates, S.time);

  // the keeper, always upright against the tilted world, at human scale
  ctx.save();
  if (S.keeperOnTower) {
    ctx.translate(S.keeperOnTower.x, S.keeperOnTower.y);
    ctx.rotate(-S.cam.rot);
    drawKeeper(ctx, 0, 0, S.keeperScale || 1.35, { time: S.time, waving: true });
  } else if (S.riding) {
    const helmX = S.vehicle.x - Math.cos(S.vehicle.angle) * 16;
    const helmY = S.vehicle.y - Math.sin(S.vehicle.angle) * 16 - 14;
    ctx.translate(helmX, helmY);
    ctx.rotate(-S.cam.rot);
    drawKeeper(ctx, 0, 0, S.keeperScale || 1.12, { time: S.time, flip: Math.cos(S.vehicle.angle) < -0.3 });
  } else {
    ctx.translate(S.player.x, S.player.y);
    ctx.rotate(-S.cam.rot);
    drawKeeper(ctx, 0, 0, S.keeperScale || 1.12,
      { time: S.time, walking: S.player.walking, flip: S.player.flip, carry: S.keeperCarry });
  }
  ctx.restore();
  drawGulls(ctx, view, S.time);
  ctx.restore();

  // dawn vignette and harbour light
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, "rgba(255,190,90,0.05)");
  vig.addColorStop(1, "rgba(6,30,44,0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  drawTideClockHud(ctx, S);
  // the chart table carries its own legend; the banner steps aside
  // rather than peeking half-cut from behind the parchment
  if (!S.mapOpen) drawTaskHud(ctx, W, S);
  if (!S.mapOpen) drawMinimap(ctx, W, S);
  drawDistrictBanner(ctx, W, S);
  drawCaption(ctx, W, H, S.caption);
  drawControlsHint(ctx, W, H, S);
  if (S.mapOpen) drawWorldMap(ctx, W, H, S);
}

// --- boot ------------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot && SHOT_NAMES.includes(shot)) {
  applyStagedShot(S, shot);
} else {
  showCaption("Low water soon. Take an order at Saltmarket market (F), board the cart-boat (E).");
}
S.refreshPrices();

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for the maker's own checks: counts must be true.
window.__tidewater = { S, DISTRICTS };
