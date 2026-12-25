// Classic script: loaded in dependency order by index.html (no ES modules, file:// offline).
// crossing-routes: 48 named crossings join the twelve districts. Every
// crossing is a causeway at low water and a canal at high water; its gate
// posts carry the water gauge, so a route's state can be read from the
// road itself. Land routes and water routes swap places with the tide.

// Causeway roads between neighbouring districts (indices into DISTRICTS).
const ROADS = [
  [0, 1], [1, 2], [2, 3],
  [4, 5], [5, 6], [6, 7],
  [8, 9], [9, 10], [10, 11],
  [0, 4], [1, 5], [2, 6], [3, 7],
  [4, 8], [5, 9], [6, 10], [7, 11],
  [5, 2], [5, 10], [6, 9], [1, 6],
];

const GATE_NAMES = ["North Gate", "East Gate", "South Gate", "West Gate"];
const GATE_DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// 48 crossings: four gated causeway mouths per district, each with its own
// sill height. When the water tops the sill, that crossing stops being a
// road and becomes a sailing channel.
const CROSSINGS = DISTRICTS.flatMap((d, di) =>
  GATE_NAMES.map((gate, k) => ({
    id: `${d.id}-${gate.toLowerCase().replace(" ", "-")}`,
    name: `${d.name} ${gate}`,
    district: d.id,
    x: d.x + GATE_DIRS[k][0] * 330,
    y: d.y + GATE_DIRS[k][1] * 255,
    sill: d.elev - 0.22 + k * 0.05,
    districtIndex: di,
  }))
);

function crossingIsSailing(crossing, waterLevel) {
  return waterLevel > crossing.sill;
}

// Distance from a point to a road segment, for causeway elevation.
function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), t };
}

// The causeway crown: a little below the lower of its two districts, so
// the road drowns before the towns do — the sea takes the route first.
function roadElevationAt(x, y, states) {
  let elev = -Infinity;
  for (const [a, b] of ROADS) {
    const da = DISTRICTS[a], db = DISTRICTS[b];
    const { dist, t } = distanceToSegment(x, y, da.x, da.y, db.x, db.y);
    if (dist < 58) {
      const ea = districtThreshold(da, states[a]) - 0.16;
      const eb = districtThreshold(db, states[b]) - 0.16;
      const crown = ea + (eb - ea) * t - (dist / 58) * 0.22;
      elev = Math.max(elev, crown);
    }
  }
  return elev;
}

// Is this road, right now, a road or a canal? Sampled at its midpoint.
function roadState(road, states, waterLevel, groundAt) {
  const [a, b] = road;
  const mx = (DISTRICTS[a].x + DISTRICTS[b].x) / 2;
  const my = (DISTRICTS[a].y + DISTRICTS[b].y) / 2;
  const depth = waterLevel - groundAt(mx, my);
  if (depth > 0.14) return "sailing";
  if (depth > -0.05) return "waterline";
  return "driving";
}

// The route the player is following: straight causeway hops through the
// road graph, chosen by Dijkstra with a cost that punishes drowned roads
// on wheels and dry roads under a hull. The tide literally re-routes you.
function planRoute(fromIndex, toIndex, states, waterLevel, groundAt, mode) {
  const cost = new Array(DISTRICTS.length).fill(Infinity);
  const prev = new Array(DISTRICTS.length).fill(-1);
  cost[fromIndex] = 0;
  const open = new Set([fromIndex]);
  while (open.size) {
    let u = -1, best = Infinity;
    for (const i of open) if (cost[i] < best) { best = cost[i]; u = i; }
    open.delete(u);
    if (u === toIndex) break;
    for (const road of ROADS) {
      const v = road[0] === u ? road[1] : road[1] === u ? road[0] : -1;
      if (v < 0) continue;
      const d = Math.hypot(DISTRICTS[u].x - DISTRICTS[v].x, DISTRICTS[u].y - DISTRICTS[v].y);
      const state = roadState(road, states, waterLevel, groundAt);
      let factor = 1;
      if (mode === "wheels" && state === "sailing") factor = 3.2;
      if (mode === "hull" && state === "driving") factor = 3.2;
      if (state === "waterline") factor = 1.25;
      if (cost[u] + d * factor < cost[v]) {
        cost[v] = cost[u] + d * factor;
        prev[v] = u;
        open.add(v);
      }
    }
  }
  const path = [];
  for (let at = toIndex; at !== -1; at = prev[at]) path.unshift(at);
  return path;
}
