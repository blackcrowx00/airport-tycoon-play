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
  // Lounges: a big room off the hall with an entry price. `at`: how many people fit. `need`: when it can be built. `fee`: the price a new one asks, and the most. `serve`: what food and drink for one guest cost.
  // `least`: nobody goes in for less time than this. They leave so that they reach their gate `back` seconds after boarding begins, if the walk takes `slack` times as long as on an empty floor.
  // `errand`: only for the forecast, about how long someone is busy in the ticket hall.
  // What someone would pay: `purse` from the first number to the second, `spare` more for each second they could stay, and `fast` more if they fly with the Fast Lane and it is open.
  // Comfort: guests add up to `lift` to it, all of it when `liftAt` of the people who fly were guests. People who find it full take some off: `away` for each tenth of the people who fly, at most `awayMost`.
  // Advice: `busy` is the share of guests that may find it full before it says to ask more. `poor`: below this share of its places over the day it is called nearly empty. `gates`: from this many gates on the airline in New Wings suggests one.
  lounge: { at: 20, need: { flown: 1400 }, fee: [6, 12], serve: 3, least: 12, errand: 15, back: 2, slack: 1.35, purse: [0, 8], spare: 0.05, fast: 4, lift: 0.8, liftAt: 0.25, away: 0.25, awayMost: 0.5, busy: 0.25, poor: 0.25, gates: 6 },
  // The coffee cart: a small café on the floor. Two tiles, one of them is where people order. `earns` for each person.
  cart: { time: 3.5, at: 1, earns: 3 },
  // Things people like to look at: `likes` is how much someone enjoys each kind, against 1 for a big window. Each kind counts once for each person, and every further one only adds its share of what is still missing, up to `most`. `near`: from this many columns away. Someone stuck in a crowd sees none of it.
  pretty: { likes: { plant: 0.15, flowers: 0.2, statue: 0.25, fountain: 0.3, clock: 0.2 }, near: 2, most: 0.5, blame: 0.25 },
  // Ads beside the one-day one (`price.ads` and `adsFill`). One campaign at a time, paid at the start. `fill`: how much fuller planes are, 1 is a whole plane.
  // Free drinks bring nobody extra: people want one this much sooner than a meal (`food`, see `want`), a café or cart gets `pays` of its usual money, and Comfort gains up to `lift`, all of it when `liftAt` of the people who fly had one.
  campaigns: {
    posters: { name: 'Posters in town', price: 300, days: 4, fill: 0.1 },
    gate: { name: 'Ads for one gate', price: 70, days: 3, fill: 0.4 },
    free: { name: 'Free drinks', price: 90, days: 2, food: 0.3, pays: 0.4, lift: 0.8, liftAt: 0.25 },
  },
  // The control tower (tower.js): one runway, one plane at a time. `gap`: seconds each plane takes it, by the number of gates with flights that day (0, 1, 2 and so on), because in a big airport planes follow closer together.
  // Careful with `gap`: a tenth of a second more and twice as many planes are late (`node tools/tower-bots.js runway` shows it). Fog would add to it for a while.
  // `drift`: planes come in this much before or after their time, and one in a few (`odd`) is `oddBy` later still. `turn`: from landing to leaving, at least. `clear`: a gate is free this long after a plane left it. `grace`: up to here a plane is on time.
  // `board`: how many planes the card shows, `look`: how far ahead, and from `red` on the button for it turns red: that many people or more would be helped by another order. `fee`: for each plane on time.
  // `ease`: points when no plane is late, less `slope` for each second the average person was held up (`most` for one plane), down to `worst`. `trust`: none when this share of the planes was on time, all of it from the second on. It starts at `start`, and brings planes that are up to `more` fuller.
  tower: { gap: [4, 4, 4, 4, 4, 3.8, 3.4, 3, 2.6, 2.3, 2.1, 1.8, 1.7], drift: [-7, 7], odd: 0.12, oddBy: 5, turn: 22, clear: 5, grace: 5, board: 6, look: 20, red: 20, fee: 14, ease: { best: 0.8, slope: 0.35, worst: 2.5 }, most: 40, trust: [0.6, 0.95], start: 0.5, more: 0.06 },
  muddle: 1.9, // gates, cafes and shops: service slows by this while people crowd around outside the line
  hurry: 0.25, hurryFrom: 0.4, swamp: 1.55, // security: staff work this much faster once the line is full, from this full on. With people outside the line it gets slower, up to this much
  slowDay: 0.95, // the forecast calls security fine only if it also copes when the staff are this much slower
  giveUp: 0.08, mob: 1, // chance each second, for someone standing outside a full cafe or shop line
  // The ticket hall. `shift`: with a hall, planes leave this much later, so there is time for it. `lead`: people with something to do here come this much earlier than the others. `walk`: from its door to security.
  // Who comes: `bags` have a bag to check, `odd` of those have a bag only a person at a desk can take, `ticket` still need a ticket (of the people with, and without, a bag). `fill`: how much fuller planes are, because people with bags can fly from here now. Word gets around: `word` is how much of all this comes on the hall's first day, and how much more on each day after. `light`: without the bag they walk this much quicker.
  tickets: { shift: 36, lead: [12, 34], walk: 5, bags: 0.45, odd: 0.2, ticket: [0.55, 0.2], fill: 0.1, word: [0.4, 0.2], fee: 4, slowCost: 0.15, light: 1.12, ok: 16, limit: 32 },
  desk: { time: 7, most: 5 }, kiosk: { time: 5, most: 6 }, drop: { time: 2.8, most: 3 }, // seconds for each person, and how many fit
  helper: { from: 9, quick: 0.65 }, // with this many counters open (desks, machines and bag drops together), a helper gets people in line ready, and every counter takes this much of the time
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
  trouble: { missed: 0.08, lines: 0.04, big: 0.17 }, // when the advice puts mending first: this share of the people missed planes, or this share because of a line, or one thing in the evening's list hurt this much for each person
  deep: 400, // this much in the red, after two days at a loss, the evening says it will be hard to turn around
  fare: 6, hallDay: 1.8, start: { cleaners: 0, lanes: 2 },
  price: { kiosk: 120, gate: 450, window: 250, bath: 200, cafe: 300, shop: 300, lounge: 900, seats: 60, cart: 120, plant: 25, flowers: 40, statue: 90, floor: 15, wide: 10, fast: 500, scanner: 750, ads: 150 },
  priceBefore: { gate: 600, floor: 30 }, // what these cost before 2026-12-30: a day saved back then is played again at the prices of that day
  day: { desk: 65, kiosk: 8, drop: 45, gate: 45, window: 5, bath: 10, cafe: 60, shop: 60, lounge: 220, seats: 0, cart: 25, plant: 2, flowers: 3, statue: 1, fountain: 12, clock: 3, fast: 45, scanner: 20, lane: 90, cleaner: 60 },
  back: 0.5, adsFill: 0.2,
  maxLong: 60, maxWide: 6, stepLong: 5, maxLanes: 5, maxCleaners: 4,
  // Stars and score
  comfort: { needs: 0.37, seat: 0.17, clean: 0.33, view: 0.13 }, // what Comfort is made of. Adds up to 1
  farCost: 0.25, farMost: 1, // what a long walk takes off Ease: points for each second past 5, and the most
  drift: 0.42, // how far stars move each evening toward what today deserved
  profitTen: 1200, // a day's profit that earns 10 of 10
};
export const CHALLENGES = {
  // `level` and the days are said on the start screen, which lists the challenges by `region` (see REGIONS below), and inside each in the order they have here: from easy to hard.
  pebble: {
    name: 'Pebble Cove', region: 'coast', kind: 'New', level: 'Easy', days: 8, seed: 11, L: 20, w: 4, money: 1500, appeal: 50, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['bath', 12], ['seats', 9, 2], ['seats', 19, 2]],
    story: 'A small town by the sea has a brand new terminal. Show that it can grow.',
    goal: { gates: 4, stars: 3, flown: 1250 },
  },
  // Small and quiet: two gates earn little, and the window stands where a gate could go.
  lobster: {
    name: 'Lobster Point', region: 'coast', kind: 'Small', level: 'Easy', days: 8, seed: 53, L: 20, w: 4, money: 1500, appeal: 50, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['window', 23], ['bath', 12]],
    story: 'Two gates, one bathroom and a great view. Two gates earn little, so grow one step at a time.',
    goal: { gates: 4, stars: 3, flown: 1000 },
  },
  // `region`: which part of the plan it is in (docs/LEVELS.md). `say`, for the evening's advice: with `least` gates open or fewer it never says to close one, and with `bath` it names the line at a bathroom when that is the slow one.
  // Four gates that have all they need to fly, and nothing that earns. No new gate is asked for: the money is in the hall.
  saltbox: {
    name: 'Saltbox Landing', kind: 'Shabby', level: 'Easy', region: 'coast', days: 8, seed: 71, L: 25, w: 4, money: 500, appeal: 30, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['bath', 12, 0, { dirt: 0.6 }]],
    story: 'Four gates, already open and rather shabby. Nobody ever added food. Feed people, clean up, and see how much four gates can earn.',
    goal: { stars: 3.2, earn: 800 },
  },
  // Two gates can't pay for a hall this long. Only more gates can, and the far ones are a long walk away.
  driftwood: {
    name: 'Driftwood Sands', kind: 'Empty', level: 'Easy', region: 'coast', days: 8, seed: 79, L: 40, w: 4, money: 2500, appeal: 45, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['bath', 12]],
    story: 'A very long, very empty hall with two gates at the near end. All that floor costs money every day, so fill it.',
    goal: { gates: 6, stars: 2.8, flown: 1300 }, path: [[1, 2], [2, 3], [6, 6]], fit: { bath: 2, cafe: 3, shop: 4, window: 5 }, say: { least: 2 },
  },
  // The other way round: a full house from the start, with little money and two lanes. The stars can only be lost.
  ferry: {
    name: 'Ferry Flats', region: 'coast', kind: 'Busy', level: 'Medium', days: 8, seed: 59, L: 25, w: 4, money: 900, appeal: 95, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['bath', 12]],
    story: 'The ferry stopped running, so planes are full from the very first day. Can your terminal take it?',
    goal: { gates: 5, stars: 3, flown: 1600 },
  },
  // The first morning there is nothing to buy but seats and decorations, and not even a bathroom. Lines are free.
  gull: {
    name: 'Gull Rock', kind: 'Broke', level: 'Medium', region: 'coast', days: 12, seed: 73, L: 20, w: 4, money: 100, appeal: 30, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18]],
    story: 'Three gates, no bathroom and hardly any money, but plenty of time. Drawing a line is free, so start there. Then buy one thing at a time.',
    goal: { gates: 5, stars: 3 }, path: [[1, 3], [6, 3], [9, 4], [12, 5]], fit: { bath: 2, cafe: 3, shop: 4, window: 5 }, say: { least: 3 },
  },
  // The wall across from the gates is full of cafés and shops. A bathroom fits only where one of them goes, or in a longer hall.
  anchor: {
    name: 'Anchor Street', kind: 'Crowded', level: 'Medium', region: 'coast', days: 8, seed: 83, L: 35, w: 4, money: 700, appeal: 30, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['gate', 28], ['gate', 33], ['cafe', 8], ['shop', 12], ['bath', 16], ['shop', 20], ['cafe', 23], ['shop', 27], ['cafe', 30], ['shop', 34], ['shop', 38]],
    story: 'Six gates share one bathroom, and people have noticed. The wall is full of cafés and shops, so something has to make room.',
    goal: { gates: 6, stars: 3 }, path: [[1, 6]], fit: { bath: 1.5 }, say: { least: 6, bath: true },
  },
  last: {
    name: 'Last Call', region: 'dust', kind: 'Failing', level: 'Medium', days: 4, seed: 23, L: 50, w: 4, money: 1200, appeal: 39, loan: 150,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['gate', 28], ['gate', 33], ['gate', 38], ['gate', 43], ['gate', 48], ['bath', 24]],
    story: 'Too many gates, one bathroom, nothing to eat and a loan to repay. Save it.',
    goal: { stars: 3, profitDays: [3, 4] },
  },
  // Every place on the runway wall is taken, and the loan eats more than the three gates bring in.
  creek: {
    name: 'Thirsty Creek', region: 'dust', kind: 'In debt', level: 'Medium', days: 12, seed: 61, L: 15, w: 4, money: 2000, appeal: 50, loan: 400,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['bath', 12]],
    story: 'A tiny hall, nothing to drink and a very large loan. The bank takes $400 every day, so make each dollar count.',
    goal: { gates: 4, stars: 3.2, profitDays: [11, 12] },
  },
  // All six places on the runway wall are taken, four of them by windows. People love them, and stars are what is asked for.
  lighthouse: {
    name: 'Lighthouse Reach', kind: 'Pretty', level: 'Medium', region: 'coast', days: 12, seed: 89, L: 30, w: 4, money: 1000, appeal: 55, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['window', 18], ['window', 23], ['window', 28], ['window', 33], ['bath', 12]],
    story: 'Nearly all the runway wall is windows. Lovely, but where do the gates go? Sell a window and its place is free. Just don\'t sell them all.',
    goal: { gates: 5, stars: 3.3 }, path: [[1, 2], [3, 3], [6, 4], [10, 5]], fit: { bath: 2, cafe: 3, shop: 4, window: 5 }, say: { least: 2, sell: 'window' },
  },
  // Rent and no checks: an airport that is doing fine, until what it costs each day goes up twice.
  tide: {
    name: 'Turning Tide', kind: 'Rent', level: 'Medium', region: 'coast', days: 12, seed: 97, L: 25, w: 4, money: 1000, appeal: 60, loan: 0, rent: [0, 350, 700],
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['cafe', 9], ['bath', 15], ['shop', 22]],
    story: 'Four gates, a café, a shop, and a first year that is free. Then the rent arrives: $350 a day in year 2, and $700 a day in year 3. Be ready for it.',
    goal: { gates: 6, stars: 3, profitDays: [11, 12] }, path: [[1, 4], [4, 5], [9, 6]], fit: { bath: 2, cafe: 3, shop: 4, window: 5 }, say: { least: 4 },
  },
  // The largest one on the coast. The hall is as wide as it gets, so a longer one costs more.
  harbor: {
    name: 'Harbor Grand', kind: 'Big', level: 'Medium', region: 'coast', days: 12, seed: 101, L: 30, w: 6, money: 2000, appeal: 50, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['bath', 14], ['cafe', 20]],
    story: 'The biggest town on the coast wants a terminal to match. The hall is wide, so there is room on the floor. But making it longer costs more here, and so does every day.',
    goal: { gates: 7, stars: 3, flown: 2700 }, path: [[1, 4], [6, 5], [12, 7]], fit: { bath: 2, cafe: 3, shop: 4, window: 5 }, say: { least: 4 },
  },
  // A working airport with a control tower, to try that at once. `starts`: what is there on the first morning, as with `given` below, but in good order. `lines`: the line at each of these, as [steps along the wall from it, y].
  // `saved`: how many fewer planes are late than if nobody had tapped (tower.js), counted from day 1. `fixed`: the tower keeps its one rule until the level is over, so only taps count, and no rule makes the goal easier or harder. `slow`: seconds more for each plane, so tapping just anything hardly ever wins: run `node tools/tower-bots.js bluff`.
  bluff: {
    name: 'Beacon Bluff', kind: 'Tower', level: 'Medium', region: 'plains', days: 4, seed: 91, L: 45, w: 5, money: 400, appeal: 62, loan: 0,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['gate', 28], ['gate', 33], ['gate', 38], ['gate', 43], ['gate', 48], ['bath', 12], ['bath', 19], ['bath', 26], ['bath', 33], ['bath', 40], ['cafe', 8], ['cafe', 44], ['shop', 16], ['shop', 23], ['shop', 30], ['shop', 37]],
    starts: { lanes: 5, cleaners: 3, fast: true, main: [[4, 1], [4, 0], [3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [2, 4], [2, 3], [2, 2], [2, 1], [2, 0], [1, 0], [1, 1], [1, 2], [0, 2]], lines: { gate: [[3, -4], [4, -4], [4, -3], [3, -3]], cafe: [[1, 4], [2, 4]], shop: [[1, 4], [1, 3]] }, ups: { tower: { days: 1, rule: 'leave', fixed: true, slow: 0.2 } } },
    story: 'Nine gates, one slow runway, and a control tower of your own. Here leaving goes before landing, and some planes will be late. Send the right ones first and save 7 of them in four days.',
    goal: { saved: 7 },
  },
  // Made for large terminals. `rent`: what the city asks each day, by year; the last one goes on. `checks`: on these evenings the airline looks at the same things a goal can ask for, and pays if they are all there.
  // `at`: upgrades that are offered earlier here than in `UPGRADES`. `after`: a good one to play first. Nothing is ever locked. `tail`: the color of the airline's planes.
  wings: {
    name: 'New Wings', region: 'plains', kind: 'Trial', level: 'Hard', after: 'pebble', days: 16, seed: 37, L: 30, w: 4, money: 2000, appeal: 45, loan: 0, rent: [0, 550, 1100, 1650],
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['bath', 14]],
    story: 'Kettle City wants a new terminal for a new airline, Marigold Air. You get a bare hall to try it out in. The first year has no rent. After that, it goes up every year.',
    checks: [{ day: 4, gates: 5, pay: 1000 }, { day: 8, stars: 3, pay: 1250 }, { day: 12, flown: 3600, pay: 1500 }],
    at: { tickets: { flown: 300 }, parking: { flown: 1100 }, baggage: { bags: 350 }, lounge: { flown: 1900 }, shuttle: { flown: 2700 } }, airline: 'Marigold Air', tail: '#f39a1e',
    goal: { gates: 10, stars: 2.8, flown: 4700 }, path: [[1, 3], [4, 5], [12, 10]], fit: { bath: 1.5, cafe: 2.6, shop: 3.4, window: 5, seats: 2.5 }, // for the advice in the evening about what comes first. `path`: day and gates. `fit`: how many gates share one of these
  },
  // A big old airport with everything there and everything set up wrongly. `given`: how it is on the first morning, on top of `pieces`. Lines and belts are lists of [x, y]; the belts go from corner to corner, in tiles of the floor below. `litter`: how dirty the floor is, 0 to 1. The upgrades say only what differs from new.
  muddle: {
    name: 'Grand Muddle', region: 'quarter', kind: 'Rescue', level: 'Hard', after: 'pebble', days: 10, seed: 41, L: 50, w: 4, money: 2000, appeal: 34, loan: 1200,
    pieces: [['gate', 8], ['gate', 13], ['gate', 18], ['gate', 23], ['gate', 28], ['gate', 33], ['gate', 38], ['gate', 43], ['gate', 48, 0, { shut: true }], ['gate', 53, 0, { shut: true }], ['bath', 40, 0, { dirt: 0.6 }], ['cafe', 14], ['cafe', 46], ['shop', 30], ['seats', 11, 1], ['seats', 11, 2]],
    given: {
      lanes: 2, cleaners: 0, fast: true, main: [[4, 1], [4, 0]], litter: 0.5, flown: 0, bags: 0,
      ups: {
        tickets: { days: 9, desks: 1, machines: 3, drops: 0 },
        baggage: { days: 9, machines: 2, handlers: 2, carts: 1, shut: false, belts: [[[8, 1], [9, 1], [9, 4], [52, 4], [52, 2], [10, 2], [10, -1]], [[14, 2], [14, 0], [15, 0], [15, -1]], [[20, 2], [20, -1]], [[24, 2], [24, 0], [25, 0], [25, -1]], [[30, 2], [30, -1]]] },
        parking: { days: 9, trust: 0.3, price: 15, rows: 2 }, shuttle: { days: 9, trust: 0.5, price: 3, rows: 3, buses: 1, every: 40 },
      },
    },
    story: 'Old Brambleport Airport was the pride of the coast. Then nobody looked after it. It has everything a big airport needs, and all of it is set up wrong. Find out what, and put it right.',
    at: { lounge: { flown: 2400 } }, // the other upgrades are here already. A lounge is offered around day 6 or 7, when the worst is mended
    goal: { gates: 10, stars: 2.7, earn: 1500 }, fit: { bath: 2, cafe: 3, shop: 3.4, window: 5 }, // for the list of what is in order: how many gates share one of these
  },
  // A protected building. `keep`: this piece stays where it is, and can't be sold. A fountain and an old clock always stay. The shops leave gaps of 3 tiles between them, and a café or bathroom needs 4.
  marble: {
    name: 'Marble Hall', region: 'quarter', kind: 'Protected', level: 'Hard', after: 'pebble', days: 12, seed: 67, L: 35, w: 4, money: 2200, appeal: 42, loan: 0,
    pieces: [['gate', 8], ['gate', 18], ['gate', 23], ['window', 13, 0, { keep: true }], ['window', 28, 0, { keep: true }], ['shop', 11, 0, { keep: true }], ['shop', 17, 0, { keep: true }], ['shop', 23, 0, { keep: true }], ['shop', 29, 0, { keep: true }], ['bath', 34], ['fountain', 15, 1], ['clock', 25, 2]],
    story: 'Marble Hall is older than flying, and it is protected. Its shops, its windows, a fountain and a big clock stay where they are. Fit a working airport around them.',
    goal: { gates: 6, stars: 3 },
  },
};
// Where the levels are, in the order of the start screen. Each challenge names its `region`. A region without any is not shown.
export const REGIONS = {
  coast: { name: 'Harbor Coast', line: 'First steps' },
  dust: { name: 'Dust Country', line: 'Money trouble' },
  plains: { name: 'Kettle Plains', line: 'Very big terminals' },
  quarter: { name: 'Old Quarter', line: 'Grand old terminals' },
};
// Upgrades that open during a game. `at`: what it takes to be offered one. `start`: how it looks when it is new. They live in `S.ups`, and in `S.pend` until the morning.
export const UPGRADES = {
  tickets: { name: 'Ticket hall', at: { flown: 500 }, price: 1000, day: 40, start: { days: 0, desks: 2, machines: 0, drops: 0, lines: { desk: [], kiosk: [], drop: [] } } },
};
export const DAY_TAKES = 5; // minutes that a day takes to play, with the building before it. A guess, for the start screen
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
// Parking and shuttles: every number for web/parking.js. Seconds are game seconds, money is dollars, distances are tiles.
export const PARK = {
  // What it takes to be offered each one, what it costs, what a day costs, and how it looks when new. `after`: this one comes first.
  ups: {
    parking: { name: 'Car park', at: { flown: 900 }, price: 500, day: 20, start: { days: 0, trust: 0.7, price: 6, rows: 1, gates: 1, kerb: 2, quick: false, over: [] } },
    shuttle: { name: 'Shuttles', at: { flown: 1800 }, after: 'parking', price: 700, day: 20, start: { days: 0, trust: 0.7, price: 3, rows: 2, buses: 1, every: 15, line: [], over: [] } },
  },
  buy: { rows: 250, gates: 200, kerb: 150, frows: 250, buses: 300 }, back: 0.5,
  daily: { rows: 35, gates: 25, kerb: 0, frows: 12, buses: 45 }, trip: 2, // each round a bus drives costs `trip`
  most: { price: 15, rows: 4, gates: 2, kerb: 5, fprice: 10, frows: 4, buses: 4 }, least: { price: 0, rows: 1, gates: 1, kerb: 2, fprice: 0, frows: 1, buses: 1 },
  every: [8, 15, 25, 40], // a bus leaves at least this often while someone is on it
  // Who drives. `own`: the share of the usual people who drive once there is a car park, and `stick` the part of them who still do when trust is gone. `more`: how much fuller planes are thanks to it, at best. `word`: how many know about it on the first day, and how many more each day after.
  own: 0.42, stick: 0.35, more: { parking: 0.05, shuttle: 0.15 }, word: [0.7, 0.15],
  crowded: [0.03, 0.08], // the share of people who miss planes, for any reason, over the last two days: from the first on fewer extra people come, and from the second on none
  purse: [3, 14], bother: [0.5, 0.55], distrust: 4, ride: 0.4, // the most a driver pays to park by the door. A shuttle ride costs them trouble too: the first number, and the second for each dollar they have above the least. Up to `distrust` more once it has let people down. `ride`: of those who find it too dear, the part who take the town bus. The rest are dropped off by the door
  quickMore: 3, // what the short-stay row costs on top
  stay: [55, 125], night: [0.12, 0.38], nightFar: 0.5, // how long a car stays. Some stay for the night, and more do when parking is a bargain
  party: [0.55, 0.9], // one person in the car below the first, two below the second, else three
  plan: { near: 19, far: 36, kerb: 10 }, before: 60, // how long people think it takes from the road to the door. The day outside starts this long before the doors open
  // Driving
  road: 9, lot: 6.5, gap: 2, pay: 2.2, drop: 5, dropMore: 0.8, search: 0.6, blocked: 1.2, town: [30, 46], // `search`: how much slower people drive in a full car park. `town`: no space, so they park in town and walk
  pace: [1.9, 2.7], linePace: 2.4,
  bus: { seats: 12, speed: 6, gap: 3.9, on: 0.42, off: 0.28, crowd: 3.2 }, // `crowd`: getting on is this many times slower with people outside the line
  soon: [6, 20], // the bus leaves people time to spare: they come this much earlier than they would by themselves, so they reach security more spread out and have time to eat and shop
  late: 10, drift: 0.5, // seconds after their plan that people forgive, and how far trust moves each evening
  lift: 1.4, liftAt: 0.25, offFor: 3, offEase: 3, // Ease: a smooth day out front adds up to `lift` (all of it when `liftAt` of the people who fly parked with you and got in on time), and being late takes this much off for each second (past what people forgive, over everyone who flies), at most `offEase`
};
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
// In the order they are offered.
UPGRADES.parking = PARK.ups.parking; UPGRADES.baggage = BAGGAGE.upgrade; UPGRADES.shuttle = PARK.ups.shuttle;
UPGRADES.tower = { name: 'Control tower', at: { flown: 2000 }, price: 900, day: 140, start: { days: 0, trust: N.tower.start, rule: 'come' } };
// Everything a game offers one day, with a note in the morning, in this order. A lounge is no upgrade: it is a room like a café, and there can be more than one.
export const OFFERS = ['tickets', 'parking', 'baggage', 'lounge', 'shuttle', 'tower'];
// The list of today, where everybody is, and the ribbons (today.js). None of this changes a day, stars or money.
export const TODAY = {
  look: 5, grow: 1.03, // steps between two looks at the lines, the litter and the other floors. The people are counted four times as rarely, and only when there are `grow` times as many as at the fullest moment so far
  line: 3, gate: 5, room: 3, lasts: 3, // a line counts as full with more than `line` people outside it (`gate`: at a gate's door), a gate room with more than `room` waiting in the hall. It has to last this many seconds
  litter: [0.4, 0.3], quit: 3, // the floor is dirty from the first number on, and clean again below the second. This many people have to give up on a place before it is told
  most: 80, planes: 3, // the longest list that is kept, and more planes than this in one rush are told together
  // Ribbons. None on a day at a loss, with less Comfort than `comfort`, or when more than `missed` of the people missed their plane. The same one again only after `rest` days, and at most `evening` on one evening.
  ribbon: { evening: 2, rest: 4, missed: 0.08, comfort: 5, from: 3, /* a record counts from this day on */ aboard: 130, /* people who flew, at least */ floors: 0.9, floorsFlown: 150, quick: 0.5, /* seconds better than ever */ quickMost: 15, crowd: 1.05, /* times the best day */ climb: 3, climbBy: 0.15, /* stars, over that many evenings */ even: 6, bags: 40 },
};
