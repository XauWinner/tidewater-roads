// Classic script: loaded in dependency order by index.html (no ES modules, file:// offline).
// district-flood: twelve named districts, each with its own drowning
// threshold. The same tide that leaves Saltmarket dry puts Lowmarsh under
// water, so geography itself changes twice a day. A levee raises a
// district's threshold for good; neglect lets it sink a little deeper
// every cycle. Both are permanent and both show on the map.

const DISTRICTS = [
  { id: "gullhaven",    name: "Gullhaven",    x: -1420, y: -760, elev: 0.25, roof: "#b4552d", landmark: "gull roost",   houses: 13 },
  { id: "brinewick",    name: "Brinewick",    x: -500,  y: -770, elev: 0.75, roof: "#7a4a8c", landmark: "salt pans",    houses: 12 },
  { id: "oyster-row",   name: "Oyster Row",   x: 430,   y: -750, elev: 0.30, roof: "#2e7d6b", landmark: "oyster beds",  houses: 14 },
  { id: "lantern-quay", name: "Lantern Quay", x: 1360,  y: -760, elev: 0.60, roof: "#c98a1b", landmark: "lantern row",  houses: 12 },
  { id: "anchorfall",   name: "Anchorfall",   x: -1420, y: 60,   elev: 0.65, roof: "#4a6fa5", landmark: "fallen anchor", houses: 11 },
  { id: "saltmarket",   name: "Saltmarket",   x: -500,  y: 60,   elev: 0.55, roof: "#c1442e", landmark: "bell tower",   houses: 26, hero: true },
  { id: "lowmarsh",     name: "Lowmarsh",     x: 430,   y: 140,  elev: 0.05, roof: "#5d7a3a", landmark: "reed chapel",  houses: 15 },
  { id: "kelpford",     name: "Kelpford",     x: 1360,  y: -40,  elev: 0.45, roof: "#2e7d6b", landmark: "kelp ford",    houses: 12 },
  { id: "mudsparrow",   name: "Mudsparrow",   x: -1400, y: 800,  elev: -0.05, roof: "#8c5a2b", landmark: "mud sparrows", houses: 13 },
  { id: "herringgate",  name: "Herringgate",  x: -490,  y: 810,  elev: 0.35, roof: "#b4552d", landmark: "herring gate", houses: 12 },
  { id: "tidemill",     name: "Tidemill",     x: 440,   y: 820,  elev: 0.85, roof: "#7a4a8c", landmark: "tide mill",    houses: 11 },
  { id: "cormorant",    name: "Cormorant Bay", x: 1370, y: 770,  elev: 0.15, roof: "#4a6fa5", landmark: "cormorant rock", houses: 12 },
];

const SEABED_ELEVATION = -0.55;
const LEVEE_BONUS_METRES = 0.55;
const NEGLECT_SINK_PER_CYCLE = 0.04;

// Runtime flood state per district: levee built, neglect sink, saved flag.
function freshDistrictState() {
  return DISTRICTS.map(() => ({ levee: false, sink: 0, savedCycles: 0 }));
}

function districtThreshold(district, state) {
  return district.elev - state.sink + (state.levee ? LEVEE_BONUS_METRES : 0);
}

function districtIsFlooded(district, state, waterLevel) {
  return waterLevel > districtThreshold(district, state);
}

function nearestDistrict(x, y) {
  let best = null, bestD = Infinity;
  for (const d of DISTRICTS) {
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return { district: best, distance: bestD };
}

// Ground height anywhere in the world: seabed, plus a smooth island bump
// under every district, plus the raised causeway of every crossing road
// (added by crossing-routes through roadElevationAt, injected to avoid a
// circular import). Water depth is then just level minus ground.
function islandElevationAt(x, y, states) {
  let elev = SEABED_ELEVATION;
  for (let i = 0; i < DISTRICTS.length; i++) {
    const d = DISTRICTS[i];
    const dist = Math.hypot(d.x - x, d.y - y);
    const radius = d.hero ? 470 : 400;
    if (dist < radius) {
      const t = 1 - dist / radius;
      const smooth = t * t * (3 - 2 * t);
      const top = districtThreshold(d, states[i]);
      elev = Math.max(elev, SEABED_ELEVATION + (top - SEABED_ELEVATION) * smooth);
    }
  }
  return elev;
}

// 36 tide towers: three per district, ringing the harbour edge so the bell
// and the water gauge are never out of sight. The hero district's first
// tower is the great bell tower of Saltmarket.
const TIDE_TOWERS = DISTRICTS.flatMap((d, di) =>
  [0, 1, 2].map((k) => {
    // the great bell tower stands east of Saltmarket, over the Lowmarsh
    // causeway, so the hero road runs under its bell
    const angle = d.hero && k === 0 ? -0.18 : (k / 3) * Math.PI * 2 + di * 0.7 + 0.5;
    const ring = d.hero && k === 0 ? 175 : 265;
    return {
      district: d.id,
      name: `${d.name} tide tower ${["north", "east", "south"][k]}`,
      x: d.x + Math.cos(angle) * ring,
      y: d.y + Math.sin(angle) * ring * 0.78,
      great: Boolean(d.hero && k === 0),
      gaugeMetres: 2,
    };
  })
);

// One full tide cycle passes: leveed districts hold, neglected ones sink.
function advanceFloodCycle(states) {
  const events = [];
  DISTRICTS.forEach((d, i) => {
    if (states[i].levee) {
      states[i].savedCycles += 1;
      events.push(`${d.name}'s levee held.`);
    } else if (states[i].sink < 0.32) {
      states[i].sink = Math.min(0.32, states[i].sink + NEGLECT_SINK_PER_CYCLE);
      events.push(`${d.name} sank a little deeper.`);
    }
  });
  return events;
}
