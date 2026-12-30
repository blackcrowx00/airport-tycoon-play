// Every number worth tuning, in one place. Seconds are game seconds at 1x. Tiles are about 1.5 m.
export const N = {
  tick: 0.1,
  // The day: four rushes. `fill` makes morning and evening the busy ones.
  waves: [{ at: 90, gap: 3.5, fill: 1.12 }, { at: 132, gap: 5.5, fill: 0.84 }, { at: 178, gap: 5.5, fill: 0.88 }, { at: 220, gap: 3.5, fill: 1.16 }],
  spread: 6, // with more gates than this plus one, planes in a rush leave closer together, so a rush never gets longer than this many gaps
  seats: 16, fillLow: 0.4, fillHigh: 1, // how full planes are at 0 and at 5 stars
  early: [88, 44], // passengers reach the door this long before their plane leaves
  farFrom: 20, farPace: 1.4, // with a gate farther along the hall than this, people come earlier: by the time the rest of the walk takes
  boardOpen: 19, boardClose: 3, planeIn: 30,
  pace: [1.7, 2.7], linePace: 2.4,
  gateDeep: 4, // how many tiles a gate room reaches back from the hall. The room is laid out in world.js
  // Lines: seconds of service, people served at once.
  security: 2.3, fastTime: 1.15, badge: 0.4, scanner: 0.65, // the better scanner multiplies lane time by this
  gateTime: 0.68, cafe: { time: 7, at: 2, earns: 5 }, shop: { time: 6.5, at: 2, earns: 8 }, bath: { time: 6, at: 2 },
  muddle: 1.9, // gates, cafes and shops: service slows by this while people crowd around outside the line
  hurry: 0.25, hurryFrom: 0.4, swamp: 1.55, // security: staff work this much faster once the line is full, from this full on. With people outside the line it gets slower, up to this much
  slowDay: 0.95, // the forecast calls security fine only if it also copes when the staff are this much slower
  giveUp: 0.08, mob: 1, // chance each second, for someone standing outside a full cafe or shop line
  // The ticket hall. `shift`: with a hall, planes leave this much later, so there is time for it. `lead`: people with something to do here come this much earlier than the others. `walk`: from its door to security.
  // Who comes: `bags` have a bag to check, `odd` of those have a bag only a person at a desk can take, `ticket` still need a ticket (of the people with, and without, a bag). `fill`: how much fuller planes are, because people with bags can fly from here now. Word gets around: `word` is how much of all this comes on the hall's first day, and how much more on each day after. `light`: without the bag they walk this much quicker.
  tickets: { shift: 36, lead: [12, 34], walk: 5, bags: 0.45, odd: 0.2, ticket: [0.55, 0.2], fill: 0.1, word: [0.4, 0.2], fee: 4, slowCost: 0.15, light: 1.12, ok: 16, limit: 32 },
  desk: { time: 7, most: 5 }, kiosk: { time: 5, most: 6 }, drop: { time: 2.8, most: 3 }, // seconds for each person, and how many fit
  belt: 1.6, // tiles a second
  soon: 60, // how far ahead the warning during the day looks
  secOk: 15, secLimit: 28, // the longest wait at security, in seconds: fine below the first, and from the second on people miss planes
  // Needs run 0 to 1. Above `want` a person looks for a place.
  want: 0.5, rise: { food: 0.0022, wc: 0.0058, rest: 0.0032 }, shopper: 0.6, hunger: 1, margin: 5,
  busy: { across: 2, from: 0.7, full: 1.6, slow: 0.5 }, // a busy hall: people on the move for each free tile, over this many columns to each side. Walking slows from the first number, and is down to `slow` at the second
  jam: [3, 5], jamSlow: [0.65, 0.33], standing: 1.5, crowding: 2.5, // people on a tile before it slows you, and how much
  // Dirt
  litterWalk: 0.011, litterFood: 0.1, litterDrop: 0.34, bathUse: 0.035, bathShut: 1, night: 0.45, sweep: 0.9, scrub: 4.5, cleanerPace: 2.4,
  // Money
  fare: 6, hallDay: 1.8, start: { cleaners: 0, lanes: 2 },
  price: { kiosk: 120, gate: 450, window: 250, bath: 200, cafe: 300, shop: 300, seats: 60, floor: 15, wide: 10, fast: 500, scanner: 750, ads: 150 },
  priceBefore: { gate: 600, floor: 30 }, // what these cost before 2026-12-30: a day saved back then is played again at the prices of that day
  day: { desk: 65, kiosk: 8, drop: 45, gate: 45, window: 5, bath: 10, cafe: 60, shop: 60, seats: 0, fast: 45, scanner: 20, lane: 90, cleaner: 60 },
  back: 0.5, adsFill: 0.2,
  maxLong: 60, maxWide: 6, stepLong: 5, maxLanes: 5, maxCleaners: 4,
  // Stars and score
  comfort: { needs: 0.37, seat: 0.17, clean: 0.33, view: 0.13 }, // what Comfort is made of. Adds up to 1
  farCost: 0.25, farMost: 1, // what a long walk takes off Ease: points for each second past 5, and the most
  drift: 0.42, // how far stars move each evening toward what today deserved
  profitTen: 1200, // a day's profit that earns 10 of 10
};
export const CHALLENGES = {
  pebble: {
    name: 'Pebble Cove', kind: 'New', days: 8, seed: 11, L: 20, w: 4, money: 1500, appeal: 50, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['bath', 12], ['seats', 9, 2], ['seats', 19, 2]],
    story: 'A small town by the sea has a brand new terminal. Show that it can grow.',
    goal: { gates: 4, stars: 3, flown: 1250 },
  },
  last: {
    name: 'Last Call', kind: 'Failing', days: 4, seed: 23, L: 50, w: 4, money: 1200, appeal: 39, loan: 150,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['gate', 28], ['gate', 33], ['gate', 38], ['gate', 43], ['gate', 48], ['bath', 24]],
    story: 'Too many gates, one bathroom, nothing to eat and a loan to repay. Save it.',
    goal: { stars: 3, profitDays: [3, 4] },
  },
};
// Upgrades that open during a game. `at`: what it takes to be offered one. `start`: how it looks when it is new. They live in `S.ups`, and in `S.pend` until the morning.
export const UPGRADES = {
  tickets: { name: 'Ticket hall', at: { flown: 500 }, price: 1000, day: 40, start: { days: 0, desks: 2, machines: 0, drops: 0, lines: { desk: [], kiosk: [], drop: [] } } },
};
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
// The baggage level below the terminal. The rules are in baggage.js. Tiles are the hall's tiles, seen from below; seconds are game seconds.
export const BAGGAGE = {
  upgrade: { name: 'Baggage level', at: { bags: 150 }, after: 'tickets', /* shown once that one is there */ price: 600, day: 30, /* it opens when the player says so: until then an outside crew carries the bags, for nothing */ start: { days: 0, machines: 1, handlers: 1, carts: 1, fast: false, edges: [], racks: [], shut: true } },
  rows: 6, mouths: [1, 3, 5], // rows of floor for belts, and the row where each screening machine lets go of its bags
  belt: { pace: 1.2, fast: 2, turn: 1.3, sort: 0.4, join: 0.3 }, // tiles a second, plain and with fast motors. A turn takes this much longer; a sorter and a join hold each bag this many seconds more
  machine: { time: 1.5, look: 12, long: 3, most: 3 }, // seconds a bag. One bag in `look` is opened by hand, which takes `long` times as long
  cart: { pace: 3, holds: 5, lift: 0.8, patience: 7, most: 8 }, // tiles a second, bags, seconds to load or unload one, and how long it waits for more bags before it goes
  handler: { pace: 3, load: 1.4, holds: 3, grab: 0.5, near: 2, most: 12 }, // tiles a second, seconds to load a bag, bags carried by hand, seconds to pick one up, and how much they mind a walk when choosing where to load next
  dock: { holds: 9, shelf: 9 }, // how many bags fit beside each plane, and how many more a shelf holds
  close: 1, planeIn: 28, // the hold shuts this long before the plane leaves. A plane is there to load from this long before it leaves
  tooLate: 16, // a bag that comes down with less time than this, plus the drive, never had a chance. It is not held against the player
  jam: 5, waits: 9, // a bag that has stood still on a belt this long is stuck. This many bags waiting for screening is a pile
  price: { tile: 6, sorter: 30, machine: 300, fast: 450, shelf: 70 }, back: 0.5,
  day: { machine: 20, handler: 35, cart: 45, tile: 0.3, fast: 30 },
  earn: 4, lost: 8, lostMost: 400, // for a bag on its plane, what one left behind costs, and the most that can cost in a day
  ease: { best: 0.6, slope: 9, worst: -2.5 }, // what the bags do to Ease: this much when none is missed, down by the share missed times the slope
  // The bags a day will probably bring, when nobody hands in real ones: for the test page, the bots and the forecast. The shares are the ticket hall's.
  pretend: { shift: 36, fill: 0.1, bags: 0.45, big: 0.2, lead: [12, 34], walk: 5, counter: [3, 15] },
};
UPGRADES.baggage = BAGGAGE.upgrade;
