// Classic script: loaded in dependency order by index.html (no ES modules, file:// offline).
// tide-clock: the sea is the clock. One global tide rewrites every road,
// every price and every district threshold in Tidewater Roads. Water level
// is a pure function of phase, so a staged frame and a played frame agree.

const TIDE_CYCLE_SECONDS = 300; // one full flood-and-ebb, twice a "day"
const TIDE_AMPLITUDE_METRES = 1.0;

// Phase 0 = slack low water, PI/2 = high water. Level in metres, -1..+1.
function tideLevelAtPhase(phase) {
  return Math.sin(phase) * TIDE_AMPLITUDE_METRES;
}

function tideIsRising(phase) {
  return Math.cos(phase) > 0;
}

// The harbour clock face: two tides a day, so phase maps to 24h twice over.
function tideClockText(phase) {
  const dayFraction = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
  const minutes = Math.floor(dayFraction * 12 * 60) + 6 * 60; // dawn low water
  const hh = String(Math.floor(minutes / 60) % 24).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function tideName(phase) {
  const level = tideLevelAtPhase(phase);
  if (level > 0.82) return "HIGH WATER";
  if (level < -0.82) return "LOW WATER";
  return tideIsRising(phase) ? "FLOOD TIDE" : "EBB TIDE";
}

// Seconds of play until the water next turns (high or low slack).
function secondsToSlackWater(phase) {
  const turn = Math.PI / 2;
  const into = ((phase % turn) + turn) % turn;
  return ((turn - into) / (Math.PI * 2)) * TIDE_CYCLE_SECONDS;
}

function formatWaterLevel(level) {
  const sign = level >= 0 ? "+" : "−";
  return `${sign}${Math.abs(level).toFixed(2)} m`;
}

// A deterministic staged phase: mid flood, water at +0.42 m and rising, so
// the hero road is half drowned and every screenshot shares one sea.
const STAGED_TIDE_PHASE = Math.asin(0.42);
