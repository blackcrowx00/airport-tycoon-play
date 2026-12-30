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
  price: { gate: 450, window: 250, bath: 200, cafe: 300, shop: 300, seats: 60, floor: 15, wide: 10, fast: 500, scanner: 750, ads: 150 },
  priceBefore: { gate: 600, floor: 30 }, // what these cost before 2026-12-30: a day saved back then is played again at the prices of that day
  day: { gate: 45, window: 5, bath: 10, cafe: 60, shop: 60, seats: 0, fast: 45, scanner: 20, lane: 90, cleaner: 60 },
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
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
