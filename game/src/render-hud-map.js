// render-hud-map: the harbour instruments. A tide clock that is always
// readable, the active delivery, a minimap with the waterline drawn on
// it, and the full chart where land routes and sailing routes swap
// colours as the sea rises. The map matches the world because both are
// drawn from the same thresholds.

// Classic script for file:// offline play: DISTRICTS, ROADS, the tide
// helpers and friends arrive as globals from the sibling scripts that
// load before this one — no imports, no exports.

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = "rgba(10,42,56,0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(247,239,219,0.42)"; ctx.lineWidth = 1.4;
  ctx.stroke();
}

// One instrument, one job: the tide. Slim enough that the world, not
// the gauge, is the first thing the eye lands on.
function drawTideClockHud(ctx, S) {
  panel(ctx, 16, 14, 268, 92);
  // semicircular gauge: ebb left, flood right, needle = the sea now
  const cx = 60, cy = 72, r = 36;
  ctx.lineWidth = 9; ctx.lineCap = "butt";
  ctx.strokeStyle = "#2e7d6b";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * 1.5); ctx.stroke();
  ctx.strokeStyle = "#c98a1b";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 1.5, Math.PI * 1.78); ctx.stroke();
  ctx.strokeStyle = "#14606e";
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 1.78, Math.PI * 2); ctx.stroke();
  const needle = Math.PI + ((S.level + 1) / 2) * Math.PI;
  ctx.strokeStyle = "#f7efdb"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 4), cy + Math.sin(needle) * (r - 4)); ctx.stroke();
  ctx.fillStyle = "#c1272d";
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  // words beside the dial: name, level, slack — nothing else competes
  ctx.textAlign = "left";
  ctx.fillStyle = "#f7efdb"; ctx.font = "bold 20px Georgia, serif";
  ctx.fillText(`${tideName(S.phase)} ${tideClockText(S.phase)}`, 108, 42);
  ctx.font = "16px Georgia, serif"; ctx.fillStyle = "#ffd97a";
  ctx.fillText(
    `water ${formatWaterLevel(S.level)} ${tideIsRising(S.phase) ? "▲ rising" : "▼ falling"}`,
    108, 66);
  ctx.font = "italic 13px Georgia, serif"; ctx.fillStyle = "#bfe3d8";
  const slack = Math.round(secondsToSlackWater(S.phase));
  ctx.fillText(`slack water in ${Math.floor(slack / 60)}:${String(slack % 60).padStart(2, "0")}`, 108, 88);
  // district flood pips: twelve towns, blue when drowned, gold when leveed
  DISTRICTS.forEach((d, i) => {
    const flooded = S.level > districtThreshold(d, S.states[i]);
    ctx.fillStyle = S.states[i].levee ? "#e8b13a" : flooded ? "#3fa7c4" : "#7fb069";
    ctx.beginPath(); ctx.arc(30 + i * 11, 96, 3.6, 0, Math.PI * 2); ctx.fill();
  });
}

// The task is the second instrument and the last: one banner, two
// quiet lines — the delivery on top, and beneath it the labelled
// proof of progress (purse, cargo aboard, deliveries made) so no
// number ever floats without its name. No stat pill stealing focus.
function drawTaskHud(ctx, W, S) {
  // Destination distance, always on the banner while an order is
  // aboard: straight-line from the keeper (S.player) to the delivery
  // district. Scale: 3 world units = 1 m, rounded to the nearest
  // 10 m so the number reads steady instead of jittering every step.
  // The panel width below still follows measureText(task), so the
  // longer line widens the banner rather than overflowing it.
  const dest = S.activeOrder ? DISTRICTS[S.activeOrder.toIndex] : null;
  const distM = dest
    ? Math.round(Math.hypot(dest.x - S.player.x, dest.y - S.player.y) / 3 / 10) * 10
    : 0;
  const task = S.activeOrder
    ? `Deliver ${S.activeOrder.crates}× ${S.activeOrder.goods} · ${dest.name} ${distM} m → · ${S.activePrice} coins${S.activeRisk > 0.12 ? " ↑ water bonus" : ""}`
    : "Take an order from a market board (F) — prices rise with the water";
  const progress = S.activeOrder
    ? `purse ${S.purse.coins} coins · cargo ${S.cargoCrates} · delivered ${S.purse.delivered}`
    : `purse ${S.purse.coins} coins · delivered ${S.purse.delivered}`;
  ctx.font = "bold 18px Georgia, serif";
  const w = Math.min(W - 620, Math.max(
    ctx.measureText(task).width, ctx.measureText(progress).width) + 52);
  const x = (W - w) / 2;
  panel(ctx, x, 14, w, 62, 20);
  ctx.fillStyle = "#ffd97a"; ctx.textAlign = "left";
  ctx.fillText("⚑", x + 18, 42);
  ctx.fillStyle = "#f7efdb";
  ctx.fillText(task, x + 44, 42, w - 58);
  ctx.font = "italic bold 14.5px Georgia, serif";
  ctx.fillStyle = "#bfe3d8";
  ctx.fillText(progress, x + 44, 65, w - 58);
}

const WORLD_BOUNDS = { minX: -1850, maxX: 1850, minY: -1180, maxY: 1240 };

function mapProject(x, y, box) {
  return [
    box.x + ((x - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * box.w,
    box.y + ((y - WORLD_BOUNDS.minY) / (WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY)) * box.h,
  ];
}

function drawChartRoutes(ctx, box, S, lineWidth) {
  for (const road of ROADS) {
    const [ax, ay] = mapProject(DISTRICTS[road[0]].x, DISTRICTS[road[0]].y, box);
    const [bx, by] = mapProject(DISTRICTS[road[1]].x, DISTRICTS[road[1]].y, box);
    const state = roadState(road, S.states, S.level, S.groundAt);
    ctx.lineWidth = lineWidth; ctx.lineCap = "round";
    if (state === "sailing") {
      ctx.strokeStyle = "#0d6e8c"; ctx.setLineDash([8, 6]);
    } else if (state === "waterline") {
      ctx.strokeStyle = "#e07a3f"; ctx.setLineDash([3, 5]);
    } else {
      ctx.strokeStyle = "#7a4d12"; ctx.setLineDash([]);
    }
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (S.routePath && S.routePath.length > 1) {
    ctx.strokeStyle = "#c1272d"; ctx.lineWidth = lineWidth + 1.6;
    ctx.setLineDash([2, 7]); ctx.lineCap = "round";
    ctx.beginPath();
    S.routePath.forEach((di, i) => {
      const [px, py] = mapProject(DISTRICTS[di].x, DISTRICTS[di].y, box);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawMinimap(ctx, W, S) {
  // a thumbnail of the coast, not a second chart fighting the world
  const box = { x: W - 152, y: 12, w: 140, h: 92 };
  panel(ctx, box.x - 6, box.y - 6, box.w + 12, box.h + 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(box.x, box.y, box.w, box.h, 8); ctx.clip();
  ctx.fillStyle = "#bfe0e2"; ctx.fillRect(box.x, box.y, box.w, box.h);
  drawChartRoutes(ctx, box, S, 3);
  DISTRICTS.forEach((d, i) => {
    const [px, py] = mapProject(d.x, d.y, box);
    const flooded = S.level > districtThreshold(d, S.states[i]);
    ctx.fillStyle = S.states[i].levee ? "#e8b13a" : flooded ? "#1b7f96" : "#7fb069";
    ctx.strokeStyle = "#274b3a"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(px, py, d.hero ? 7 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  const [px, py] = mapProject(S.player.x, S.player.y, box);
  // the keeper herself: a red ring with a white heart, named, so the
  // eye finds her on the thumbnail in one glance
  ctx.strokeStyle = "#c1272d"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(px, py, 7.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#f7efdb"; ctx.strokeStyle = "#c1272d"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c1272d"; ctx.font = "bold 11px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("you", px, Math.max(box.y + 11, py - 12));
  ctx.restore();
}

// The chart table: parchment unrolled on the dock beside the living
// world, never a modal over it — the drowned coast stays visible on the
// left while every district is named on the chart. Land routes dark
// ochre, sailing routes blue dashes, waterline routes burning orange.
function drawWorldMap(ctx, W, H, S) {
  const box = { x: Math.round(W * 0.40), y: 104, w: Math.round(W * 0.55), h: H - 208 };
  ctx.fillStyle = "#f0e2c0"; ctx.strokeStyle = "#7a5a2e"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(box.x - 26, box.y - 58, box.w + 52, box.h + 142, 18);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#274b3a"; ctx.textAlign = "center";
  ctx.font = "bold 27px Georgia, serif";
  ctx.fillText("TIDEWATER ROADS", box.x + box.w / 2, box.y - 22);
  ctx.font = "italic 15px Georgia, serif"; ctx.fillStyle = "#7a5a2e";
  ctx.fillText(
    `the road is only a road twice a day · ${tideName(S.phase)} ${tideClockText(S.phase)} · water ${formatWaterLevel(S.level)}`,
    box.x + box.w / 2, box.y + 2);
  const chart = { x: box.x, y: box.y + 16, w: box.w, h: box.h - 16 };
  ctx.save();
  ctx.beginPath(); ctx.roundRect(chart.x, chart.y, chart.w, chart.h, 10); ctx.clip();
  const sea = ctx.createLinearGradient(0, chart.y, 0, chart.y + chart.h);
  sea.addColorStop(0, "#a8d4d8"); sea.addColorStop(1, "#6fb3c0");
  ctx.fillStyle = sea; ctx.fillRect(chart.x, chart.y, chart.w, chart.h);
  drawChartRoutes(ctx, chart, S, 5);
  DISTRICTS.forEach((d, i) => {
    const [px, py] = mapProject(d.x, d.y, chart);
    const flooded = S.level > districtThreshold(d, S.states[i]);
    // an island blob, not an oval: the coast is irregular on the chart too
    ctx.fillStyle = flooded ? "#7fb8c9" : "#a9c47e";
    ctx.strokeStyle = "#7a5a2e"; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const rr = 1 + 0.16 * Math.sin(a * 3 + i * 1.7);
      const bx = px + Math.cos(a) * 40 * rr, by = py + Math.sin(a) * 27 * rr;
      if (k === 0) ctx.moveTo(bx, by); else ctx.lineTo(bx, by);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (S.states[i].levee) {
      ctx.strokeStyle = "#46545f"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(px, py, 47, 33, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // roof-coloured house cluster: every town wears its own colour,
    // so the chart reads as twelve different places, not twelve ovals
    ctx.fillStyle = d.roof;
    for (const [ox, oy] of [[-22, -12], [-9, -17], [13, -14], [24, -8]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox - 6, py + oy); ctx.lineTo(px + ox, py + oy - 7);
      ctx.lineTo(px + ox + 6, py + oy); ctx.closePath(); ctx.fill();
    }
    // tiny tower mark: the landmark every district steers by
    ctx.fillStyle = "#43525e";
    ctx.fillRect(px - 3, py - 26, 6, 20);
    ctx.fillStyle = "#c1272d";
    ctx.beginPath(); ctx.moveTo(px - 6, py - 26); ctx.lineTo(px, py - 36); ctx.lineTo(px + 6, py - 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#22333f"; ctx.font = "bold 14.5px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText(d.name, px, py + 8, 78);
    ctx.font = "italic bold 12.5px Georgia, serif";
    ctx.fillStyle = S.states[i].levee ? "#8a6d1b" : flooded ? "#0d5a73" : "#4d7038";
    ctx.fillText(
      S.states[i].levee ? "levee holds" : flooded ? "under water" : `dry to ${formatWaterLevel(districtThreshold(d, S.states[i]))}`,
      px, py + 25);
  });
  const [px, py] = mapProject(S.player.x, S.player.y, chart);
  ctx.fillStyle = "#c1272d"; ctx.strokeStyle = "#f7efdb"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c1272d"; ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("you", px, py - 14);
  // compass rose in the open sea: this is a coast you cross, not a menu
  const cxp = chart.x + chart.w * 0.505, cyp = chart.y + chart.h - 48;
  ctx.strokeStyle = "rgba(39,75,58,0.75)"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cxp, cyp, 26, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 - Math.PI / 2;
    ctx.fillStyle = k === 0 ? "#c1272d" : "#274b3a";
    ctx.beginPath();
    ctx.moveTo(cxp + Math.cos(a) * 24, cyp + Math.sin(a) * 24);
    ctx.lineTo(cxp + Math.cos(a + 2.6) * 8, cyp + Math.sin(a + 2.6) * 8);
    ctx.lineTo(cxp + Math.cos(a - 2.6) * 8, cyp + Math.sin(a - 2.6) * 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#274b3a"; ctx.font = "bold 13px Georgia, serif"; ctx.textAlign = "center";
  ctx.fillText("N", cxp, cyp - 32);
  ctx.restore();
  // legend: the two geographies and the line between them
  ctx.textAlign = "left"; ctx.font = "bold 13.5px Georgia, serif";
  const ly = box.y + box.h + 38;
  const items = [
    ["#7a4d12", [], "land — drive"],
    ["#e07a3f", [3, 5], "waterline"],
    ["#0d6e8c", [8, 6], "sailing — canal"],
    ["#c1272d", [2, 7], "your delivery"],
  ];
  let lx = box.x - 6;
  for (const [colour, dash, label] of items) {
    ctx.strokeStyle = colour; ctx.lineWidth = 5; ctx.setLineDash(dash); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(lx, ly - 5); ctx.lineTo(lx + 42, ly - 5); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#274b3a";
    ctx.fillText(label, lx + 50, ly);
    lx += 58 + ctx.measureText(label).width + 26;
  }
  // the scale of the world, chalked on the chart itself
  ctx.textAlign = "center"; ctx.font = "bold 15px Georgia, serif"; ctx.fillStyle = "#7a5a2e";
  ctx.fillText(
    "12 districts · 36 tide towers · 48 crossings · 96 market orders",
    box.x + box.w / 2, ly + 28);
}

function drawControlsHint(ctx, W, H, S) {
  ctx.font = "12px Georgia, serif"; ctx.textAlign = "left";
  const hint = S.riding
    ? "WASD drive/sail · E ashore · F deliver · B levee · M chart"
    : "WASD walk · E board · F order · B levee · M chart";
  const w = ctx.measureText(hint).width + 28;
  panel(ctx, 14, H - 42, w, 30, 15);
  ctx.fillStyle = "rgba(247,239,219,0.88)";
  ctx.fillText(hint, 28, H - 22);
}

function drawCaption(ctx, W, H, text) {
  if (!text) return;
  ctx.font = "italic bold 19px Georgia, serif"; ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 48;
  panel(ctx, (W - w) / 2, H - 88, w, 42, 21);
  ctx.fillStyle = "#f7efdb";
  ctx.fillText(text, W / 2, H - 60);
}

function drawDistrictBanner(ctx, W, S) {
  if (!S.banner) return;
  ctx.textAlign = "center";
  ctx.font = "bold 34px Georgia, serif";
  ctx.fillStyle = "rgba(10,42,56,0.55)";
  const w = ctx.measureText(S.banner).width + 70;
  ctx.beginPath(); ctx.roundRect((W - w) / 2, 112, w, 52, 16); ctx.fill();
  ctx.fillStyle = "#f7efdb";
  ctx.fillText(S.banner, W / 2, 148);
}
