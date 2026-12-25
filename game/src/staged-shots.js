// staged-shots: four maker stills of one living world, designed before
// the code was. Every frame shares the same sea — flood tide, water at
// +0.42 m and rising, the same cargo, the same leveed Saltmarket and the
// same sunken Lowmarsh — so the screenshots are one honest moment seen
// from four places, never four different games. Open the game with
// ?shot=hero, ?shot=map, ?shot=task or ?shot=consequence to stand in
// exactly the frame the maker stood in; without the parameter the same
// world simply plays.

// Classic script for file:// offline play: DISTRICTS, TIDE_TOWERS,
// MARKET_ORDERS, STAGED_TIDE_PHASE and tideLevelAtPhase arrive as
// globals from the sibling scripts loaded before this one.

const SHOT_NAMES = ["hero", "map", "task", "consequence"];

// Walk the Saltmarket–Lowmarsh causeway until the water is exactly at the
// wheels: hull floating, tyres still biting. That point is the hero.
function findWaterlinePoint(groundAt, level) {
  const a = DISTRICTS[5], b = DISTRICTS[6];
  let best = null, bestScore = Infinity;
  for (let t = 0.18; t <= 0.85; t += 0.004) {
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const depth = level - groundAt(x, y);
    // ankle-deep at her centre: stern wheels still on dry crown,
    // bow hull already afloat — the transition itself, photographed
    const score = Math.abs(depth - 0.005);
    if (score < bestScore) { bestScore = score; best = { x, y, depth, t }; }
  }
  return best;
}

function applyStagedShot(S, shotName) {
  S.phase = STAGED_TIDE_PHASE;
  S.level = tideLevelAtPhase(S.phase);
  S.time = 12.0;
  S.cycle = 3;
  S.purse = { coins: 186, delivered: 7 };
  // One shared history: Saltmarket was saved, Lowmarsh was neglected.
  S.states[5].levee = true;
  S.states[5].savedCycles = 2;
  S.states[6].sink = 0.24;
  S.states[8].sink = 0.12;
  // The same cargo in every frame: tide charts for drowned Lowmarsh,
  // priced by the rising water.
  S.activeOrder = MARKET_ORDERS.find((o) => o.fromIndex === 5 && o.toIndex === 6);
  S.cargoCrates = S.activeOrder.crates;
  S.refreshPrices();
  S.refreshRoute();

  const hero = findWaterlinePoint(S.groundAt, S.level);
  const roadAngle = Math.atan2(DISTRICTS[6].y - DISTRICTS[5].y, DISTRICTS[6].x - DISTRICTS[5].x);

  if (shotName === "hero") {
    // The half-drowned road on the diagonal, cart-boat ON the road at
    // the waterline — wheels biting the dry crown, hull already afloat
    // on the drowned stretch — keeper big at the helm, the great bell
    // tower behind her, the market board small in the background.
    S.vehicle.x = hero.x; S.vehicle.y = hero.y; S.vehicle.angle = roadAngle;
    S.riding = true;
    S.player.x = hero.x; S.player.y = hero.y;
    S.keeperScale = 1.7;
    // wider and calmer: the road runs out of frame both ways — dry
    // Saltmarket behind, drowned Lowmarsh ahead — one crossing of a
    // coast, not one pretty corner. Gentle tilt, houses stay upright.
    // Framing, measured on the 1280x720 canvas with the hero point
    // near (-121, 93): at zoom 1.0 the Lowmarsh market board's right
    // edge projected to x≈1359 — cut by the frame. Pulling back to
    // zoom 0.9 and shifting the camera 55 units east brings that
    // edge to x≈1239 (about 40px of margin), the LOWMARSH sign tip
    // to x≈1165, and Saltmarket's board still starts near x≈189,
    // well inside the left edge. The keeper and cart-boat stay the
    // focus just left of centre (x≈600, y≈453), tagline untouched:
    // the quest's destination must never be the thing the frame cuts.
    S.cam.x = hero.x + 65; S.cam.y = hero.y - 92;
    S.cam.zoom = 0.9; S.cam.rot = -0.2;
    S.caption = "The road is only a road twice a day.";
  } else if (shotName === "map") {
    // The chart unrolled beside the living coast: world on the left,
    // parchment on the right, the same sea in both.
    S.vehicle.x = hero.x; S.vehicle.y = hero.y; S.vehicle.angle = roadAngle;
    S.riding = true;
    S.player.x = hero.x; S.player.y = hero.y;
    S.keeperScale = 1.3;
    S.cam.x = hero.x - 330; S.cam.y = hero.y - 10;
    S.cam.zoom = 1.12; S.cam.rot = -0.16;
    S.mapOpen = true;
    S.caption = "";
  } else if (shotName === "task") {
    // Close on the dock: keeper shouldering a crate of tide charts, a
    // neighbour handing over the next, cart-boat loaded in the
    // foreground, the chalk board behind with her order in gold.
    S.vehicle.x = -210; S.vehicle.y = 292; S.vehicle.angle = -0.10;
    S.riding = false;
    S.player.x = -448; S.player.y = 252;
    S.keeperScale = 1.6;
    S.keeperCarry = true;
    // a step back: board whole and readable, cart-boat loaded, and
    // the causeway leaving frame toward the water she must cross
    S.cam.x = -330; S.cam.y = 165;
    S.cam.zoom = 1.02; S.cam.rot = 0.02;
    S.caption = "Prices rise with the water — deliver before the sea takes the route back.";
  } else if (shotName === "consequence") {
    // Zoomed-in contrast, not a second map: Saltmarket's levee wall
    // and dry market on the left, Lowmarsh drowned to the windows on
    // the right, the keeper big on the great tower between them,
    // looking at what neglect cost.
    const great = TIDE_TOWERS.find((t) => t.great);
    S.keeperOnTower = { x: great.x, y: great.y - 150 };
    S.keeperScale = 2.1;
    S.vehicle.x = -58; S.vehicle.y = 196; S.vehicle.angle = 0.24;
    S.riding = false;
    S.player.x = great.x; S.player.y = great.y;
    // pulled back until the coast itself testifies: leveed Saltmarket
    // and drowned Lowmarsh in front, more districts and crossings
    // running out of frame — breadth, not one diorama
    S.cam.x = -40; S.cam.y = 60;
    S.cam.zoom = 0.66; S.cam.rot = -0.03;
    S.caption = "Saltmarket's levee holds. Lowmarsh, neglected, sank deeper.";
  }
  S.staged = shotName;
  return S;
}
