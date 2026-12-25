// vehicle-amphibious: one cart-boat for a world that is road twice a day.
// On the dry causeway she rolls on four iron-rimmed wheels; when the sea
// takes the street her hull lifts, the wheels trail in the water, and she
// sails the same road. The keeper stands at her helm in a yellow coat, at
// human scale, so the waterline can always be read against a person.
// Classic script for file:// offline play: declarations are globals
// shared with the sibling scripts — no imports, no exports.

function vehicleModeAtDepth(depth) {
  if (depth > 0.14) return "hull";
  if (depth < -0.04) return "wheels";
  return "waterline"; // wheels still biting, hull already floating
}

function vehicleSpeedForMode(mode, loadedCrates) {
  const base = mode === "hull" ? 215 : mode === "waterline" ? 165 : 265;
  return Math.max(95, base - loadedCrates * 9); // cargo slows the sailing
}

function freshVehicle(x, y, angle) {
  return { x, y, angle, vx: 0, vy: 0, mode: "wheels", bob: 0 };
}

// The keeper: yellow oilskin coat, red scarf, readable at a glance and at
// two seconds. Drawn upright in screen space so she is never swallowed by
// the top-down camera.
function drawKeeper(ctx, x, y, scale, opts = {}) {
  const t = opts.time || 0;
  const walk = opts.walking ? Math.sin(t * 11) * 5 : 0;
  const wave = opts.waving ? Math.sin(t * 6) * 0.5 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (opts.flip ? -1 : 1), scale);
  // shadow
  ctx.fillStyle = "rgba(6,30,40,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 2, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  // boots and legs
  ctx.strokeStyle = "#26313a"; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-5 + walk, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -20); ctx.lineTo(5 - walk, -2); ctx.stroke();
  // yellow oilskin coat, flared like a bell
  ctx.fillStyle = "#f2b705";
  ctx.strokeStyle = "#7a5200"; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -52); ctx.lineTo(7, -52); ctx.lineTo(13, -16); ctx.lineTo(-13, -16);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#d99a06";
  ctx.fillRect(-2, -50, 4, 32); // coat placket
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath(); ctx.moveTo(-7, -52); ctx.lineTo(-2, -52); ctx.lineTo(-6, -16);
  ctx.lineTo(-13, -16); ctx.closePath(); ctx.fill(); // dawn on one shoulder
  ctx.fillStyle = "#5e421f";
  ctx.fillRect(-10.5, -30, 21, 4); // belt
  ctx.fillStyle = "#e8b13a"; ctx.fillRect(-2.4, -30, 4.8, 4);
  // arms
  ctx.strokeStyle = "#e0a504"; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-7, -48); ctx.lineTo(-15, -30 + walk * 0.6); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(7, -48);
  if (opts.waving) ctx.lineTo(17, -58 + wave * 6); else ctx.lineTo(15, -30 - walk * 0.6);
  ctx.stroke();
  // red scarf, streaming — the two-second read
  ctx.fillStyle = "#c1272d";
  ctx.beginPath();
  ctx.moveTo(-6, -54); ctx.lineTo(6, -54); ctx.lineTo(4, -46); ctx.lineTo(-4, -46);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  const flutter = Math.sin(t * 5) * 3;
  ctx.moveTo(-4, -50); ctx.quadraticCurveTo(-20, -46 + flutter, -27, -36 + flutter);
  ctx.quadraticCurveTo(-16, -38, -5, -42); ctx.closePath(); ctx.fill();
  if (opts.carry) { // a crate of tide charts on her shoulder
    ctx.fillStyle = "#b98a4e"; ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 2;
    ctx.save(); ctx.translate(13, -46); ctx.rotate(-0.12);
    ctx.fillRect(-11, -11, 22, 22); ctx.strokeRect(-11, -11, 22, 22);
    ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(11, 11);
    ctx.moveTo(11, -11); ctx.lineTo(-11, 11); ctx.stroke();
    ctx.restore();
  }
  // a lit harbour lantern in her free hand: she works this coast
  if (!opts.carry && !opts.waving) {
    ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-15, -30 + walk * 0.6); ctx.lineTo(-17, -22); ctx.stroke();
    const glow = ctx.createRadialGradient(-17, -16, 2, -17, -16, 17);
    glow.addColorStop(0, "rgba(255,217,122,0.85)");
    glow.addColorStop(1, "rgba(255,217,122,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(-17, -16, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd97a"; ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 1.8;
    ctx.fillRect(-21, -22, 8, 11); ctx.strokeRect(-21, -22, 8, 11);
  }
  // head in a sou'wester hat, with a face the camera can remember:
  // dark hair under the brim, two eyes, a weathered smile
  ctx.fillStyle = "#f0c297";
  ctx.beginPath(); ctx.arc(0, -60, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4a3220";
  ctx.beginPath(); ctx.arc(-6.5, -57, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6.5, -57, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f2b705"; ctx.strokeStyle = "#7a5200"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, -65, 14, 4.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -66, 8.6, Math.PI, 0); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#26313a";
  ctx.beginPath(); ctx.arc(-3, -60, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4, -60, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a3a"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0.4, -56.5, 3.2, 0.25, Math.PI - 0.7); ctx.stroke();
  ctx.fillStyle = "rgba(217,122,99,0.55)";
  ctx.beginPath(); ctx.arc(-5.4, -56.4, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, -56.4, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A waiting neighbour on a dock: smaller, muted, still a person.
function drawNeighbour(ctx, x, y, scale, coat, opts = {}) {
  const t = opts.time || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(6,30,40,0.30)";
  ctx.beginPath(); ctx.ellipse(0, 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#26313a"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-3, -16); ctx.lineTo(-4, -1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, -16); ctx.lineTo(4, -1); ctx.stroke();
  ctx.fillStyle = coat; ctx.strokeStyle = "rgba(20,30,40,0.55)"; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -42); ctx.lineTo(6, -42); ctx.lineTo(10, -13); ctx.lineTo(-10, -13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = coat; ctx.lineWidth = 6;
  const raise = opts.waving ? -52 + Math.sin(t * 6 + (opts.phase || 0)) * 4 : -24;
  ctx.beginPath(); ctx.moveTo(6, -39); ctx.lineTo(13, raise + 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, -39); ctx.lineTo(-12, -24); ctx.stroke();
  ctx.fillStyle = "#e8b98d";
  ctx.beginPath(); ctx.arc(0, -49, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = opts.hat || "#37505e";
  ctx.beginPath(); ctx.ellipse(0, -53, 10, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -54, 6.5, Math.PI, 0); ctx.fill();
  ctx.restore();
}

// The cart-boat herself, drawn along her heading. Wheels, hull, cabin,
// mast and cargo all stay visible in every mode: the transition IS the
// game, so it is never hidden by a sprite swap.
function drawAmphibiousVehicle(ctx, v, depth, cargoCrates, time) {
  const mode = vehicleModeAtDepth(depth);
  const floatLift = mode === "hull" ? 7 + Math.sin(time * 2.1) * 2.2
    : mode === "waterline" ? 3.5 + Math.sin(time * 2.6) * 1.4 : 0;
  ctx.save();
  ctx.translate(v.x, v.y);
  // reflection / shadow on road or water
  ctx.fillStyle = depth > 0 ? "rgba(8,60,80,0.38)" : "rgba(40,35,20,0.30)";
  ctx.beginPath(); ctx.ellipse(4, 16, 86, 30, v.angle, 0, Math.PI * 2); ctx.fill();
  if (mode !== "wheels") { // wake rings where hull meets water
    ctx.strokeStyle = "rgba(240,252,255,0.75)"; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 12, 84 + i * 17 + Math.sin(time * 3 + i) * 3, 30 + i * 8, v.angle, 0, Math.PI * 2);
      ctx.globalAlpha = 0.55 - i * 0.16; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  ctx.rotate(v.angle);
  ctx.translate(0, -floatLift);
  // wheels first, outboard of the hull, iron rims and pale spokes —
  // they must read at the waterline, half drowned and still biting
  for (const [wx, wy] of [[-48, -42], [44, -42], [-48, 42], [44, 42]]) {
    ctx.save(); ctx.translate(wx, wy);
    ctx.fillStyle = "#2e2114"; ctx.strokeStyle = "#f2d492"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e8c87a"; ctx.lineWidth = 3;
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI / 4 + (v.wheelSpin || 0);
      ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 17, -Math.sin(a) * 17);
      ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); ctx.stroke();
    }
    ctx.fillStyle = "#c1272d";
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // hull: pointed bow to the right, tarred teal strakes, cream gunwale
  const hull = new Path2D();
  hull.moveTo(88, 0);
  hull.quadraticCurveTo(58, -34, 6, -38);
  hull.lineTo(-66, -34);
  hull.quadraticCurveTo(-82, 0, -66, 34);
  hull.lineTo(6, 38);
  hull.quadraticCurveTo(58, 34, 88, 0);
  ctx.fillStyle = "#14606e"; ctx.fill(hull);
  ctx.strokeStyle = "#0a2e3a"; ctx.lineWidth = 3.4; ctx.stroke(hull);
  ctx.save(); ctx.clip(hull);
  ctx.strokeStyle = "rgba(240,230,200,0.5)"; ctx.lineWidth = 3;
  for (const off of [-24, -10, 4, 18]) {
    ctx.beginPath(); ctx.moveTo(-84, off); ctx.quadraticCurveTo(0, off + 7, 90, off - 3); ctx.stroke();
  }
  ctx.fillStyle = "#e8dcc0"; // deck
  ctx.beginPath(); ctx.ellipse(-4, 0, 66, 27, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(120,90,50,0.55)"; ctx.lineWidth = 1.6;
  for (let px = -62; px <= 56; px += 13) {
    ctx.beginPath(); ctx.moveTo(px, -26); ctx.lineTo(px, 26); ctx.stroke();
  }
  ctx.restore();
  // red waterline stripe painted on the hull — the sea reads against it
  ctx.strokeStyle = "#c1272d"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-70, 30); ctx.quadraticCurveTo(10, 42, 82, 6); ctx.stroke();
  // cargo crates amidships, one per crate carried
  const shown = Math.min(6, cargoCrates);
  for (let i = 0; i < shown; i++) {
    const cx = -30 + (i % 3) * 24, cy = -11 + Math.floor(i / 3) * 22;
    ctx.fillStyle = i % 2 ? "#b98a4e" : "#a1763f";
    ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 2;
    ctx.fillRect(cx - 10, cy - 9, 20, 18); ctx.strokeRect(cx - 10, cy - 9, 20, 18);
    ctx.beginPath(); ctx.moveTo(cx - 10, cy - 9); ctx.lineTo(cx + 10, cy + 9);
    ctx.moveTo(cx + 10, cy - 9); ctx.lineTo(cx - 10, cy + 9); ctx.stroke();
  }
  // little cabin aft with a warm window and a chimney
  ctx.fillStyle = "#f3e9d2"; ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 2.4;
  ctx.fillRect(-72, -19, 30, 38); ctx.strokeRect(-72, -19, 30, 38);
  ctx.fillStyle = "#c1442e";
  ctx.beginPath(); ctx.moveTo(-76, -19); ctx.lineTo(-57, -30); ctx.lineTo(-38, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffd97a"; ctx.fillRect(-66, -9, 13, 13);
  ctx.strokeRect(-66, -9, 13, 13);
  ctx.fillStyle = "#37505e"; ctx.fillRect(-50, -34, 7, 13);
  // mast and furled sail, ready for the canal the road becomes
  ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 4.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(30, -74); ctx.stroke();
  ctx.fillStyle = mode === "hull" ? "#f7efdb" : "#e2d3ac";
  ctx.strokeStyle = "#8a6d3b"; ctx.lineWidth = 2;
  ctx.beginPath();
  if (mode === "hull") { ctx.moveTo(32, -72); ctx.quadraticCurveTo(70, -40, 34, -8); }
  else if (mode === "waterline") { ctx.moveTo(32, -72); ctx.quadraticCurveTo(58, -42, 34, -8); }
  else { ctx.moveTo(32, -72); ctx.quadraticCurveTo(42, -40, 34, -8); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c1272d"; // pennant
  ctx.beginPath(); ctx.moveTo(30, -74); ctx.lineTo(52, -68 + Math.sin(time * 6) * 2); ctx.lineTo(30, -62);
  ctx.closePath(); ctx.fill();
  // bow lantern
  ctx.fillStyle = "#ffd97a"; ctx.strokeStyle = "#5e421f"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(80, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  return mode;
}
