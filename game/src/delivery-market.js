// Classic script: loaded in dependency order by index.html (no ES modules, file:// offline).
// delivery-market: 96 market orders, eight chalked on every district's
// board. An order's price climbs as the water climbs toward the route
// that carries it — deliver into a closing sea and the town pays for the
// risk. Earnings build levees and pumps: a saved district stays dry next
// cycle, a neglected one sinks. The economy is the tide, priced.

const GOODS = [
  "smoked herring", "sea salt", "lamp oil", "oyster baskets",
  "kelp rope", "brine cheese", "tarred canvas", "pearl barley",
  "dried mussels", "crab pots", "wool blankets", "copper nails",
  "pickled samphire", "gull eggs", "driftwood beams", "tide charts",
];

// 96 orders: eight per district, destinations fanned across the map so
// every tide state closes some routes and opens others. The first order
// on every board is always to the neighbouring district along the road.
const DESTINATION_OFFSETS = [1, 3, 5, 7, 9, 11, 2, 6];
const MARKET_ORDERS = DISTRICTS.flatMap((from, fi) =>
  Array.from({ length: 8 }, (_, k) => {
    const toIndex = (fi + DESTINATION_OFFSETS[k]) % DISTRICTS.length;
    const to = DISTRICTS[toIndex];
    const distance = Math.hypot(from.x - to.x, from.y - to.y);
    return {
      id: `${from.id}-order-${k + 1}`,
      from: from.id,
      fromIndex: fi,
      to: to.id,
      toIndex: DISTRICTS.indexOf(to),
      goods: GOODS[(fi * 3 + k * 5) % GOODS.length],
      crates: 2 + ((fi + k * 3) % 7),
      basePrice: Math.round(18 + distance / 42 + ((fi * 7 + k * 11) % 17)),
    };
  })
);

// Water risk on an order: how close the sea is to taking the destination
// (or has already taken it). 0 = dry run, 1 = sailing into a drowned town.
function orderWaterRisk(order, states, waterLevel) {
  const dest = DISTRICTS[order.toIndex];
  const threshold = districtThreshold(dest, states[order.toIndex]);
  const headroom = threshold - waterLevel;
  if (headroom <= 0) return 1;
  if (headroom >= 0.45) return 0;
  return 1 - headroom / 0.45;
}

// The chalk price, rewritten by the tide: up to 2.6x into a closing route.
function orderPriceNow(order, states, waterLevel) {
  const risk = orderWaterRisk(order, states, waterLevel);
  return Math.round(order.basePrice * (1 + risk * 1.6));
}

function ordersOnBoard(districtIndex, states, waterLevel) {
  return MARKET_ORDERS
    .filter((o) => o.fromIndex === districtIndex)
    .map((o) => ({
      order: o,
      price: orderPriceNow(o, states, waterLevel),
      risk: orderWaterRisk(o, states, waterLevel),
    }))
    .sort((a, b) => b.price - a.price);
}

const LEVEE_COST_COINS = 120;

// Spend earnings on stone and pumps. Returns a harbour-crier sentence.
function buildLevee(districtIndex, states, purse) {
  const d = DISTRICTS[districtIndex];
  if (states[districtIndex].levee) return { ok: false, say: `${d.name} already has its levee.` };
  if (purse.coins < LEVEE_COST_COINS)
    return { ok: false, say: `A levee for ${d.name} costs ${LEVEE_COST_COINS} coins — deliver first.` };
  purse.coins -= LEVEE_COST_COINS;
  states[districtIndex].levee = true;
  states[districtIndex].sink = 0;
  return { ok: true, say: `Levee and pumps raised at ${d.name}. It will hold next tide.` };
}

function deliverOrder(order, states, waterLevel, purse) {
  const paid = orderPriceNow(order, states, waterLevel);
  purse.coins += paid;
  purse.delivered += 1;
  return paid;
}
