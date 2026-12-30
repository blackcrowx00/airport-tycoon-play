// What people think, what they carry, and what the loudspeaker says. The jokes live here.
const BAGS = ['a full-size garden gnome', 'forty jars of jam', 'one very small backpack', 'three hats, all worn', 'a cello that has its own ticket', 'a suitcase held shut with tape', 'a cake for someone important', 'nine paperbacks', 'a lamp', 'a tuba', 'two left shoes', 'a neck pillow, worn since home', 'a houseplant named Gary', 'a bowling ball', 'every charger ever made', 'an inflatable flamingo, inflated', 'a rug, rolled', 'a kite', 'a sandwich from Tuesday', 'nothing at all, suspiciously'];
const NAMES = ['Ada', 'Bo', 'Cleo', 'Dev', 'Edda', 'Finn', 'Gus', 'Hana', 'Ivo', 'June', 'Kofi', 'Lena', 'Milo', 'Nia', 'Otto', 'Pia', 'Quin', 'Rosa', 'Sami', 'Tess', 'Umar', 'Vera', 'Wes', 'Yuki', 'Zed'];
const SAY = {
  desk: ['I would like one ticket and some advice.', 'The person at the desk knows my whole name.'], kiosk: ['The machine asks if I packed it myself. I did. Badly.', 'I have pressed Continue nine times.'], drop: ['Bye, bag. Be good.', 'My bag gets to skip security. Lucky bag.'],
  'tix-out': ['I came to the airport to stand in a doorway.', 'Is this the ticket line? Nobody will say.'], 'tix-slow': ['I aged a season in that line.', 'That line had its own weather.'], bag: ['There it goes. I feel lighter.', 'Goodbye, bag. See you on the other side.'], ticket: ['I have a ticket! It has my name on it!', 'One ticket. Nobody take it from me.'],
  'sec-line': ['My belt is off. This is my life now.', 'I packed the liquids at the bottom. Of course I did.', 'This line has seen three birthdays.', 'If I tap my foot faster, the line moves faster.'],
  'sec-open': ['Is this the line, or are we just friends now?', 'Nobody knows where this line ends. It may be me.'],
  'sec-ok': ['Through already? I had a whole speech ready.', 'Shoes back on. Dignity soon.'], 'sec-slow': ['I aged in there.', 'I went in as a young person.'],
  'no-food': ['I would eat this boarding pass.', 'Nothing to eat here. My stomach is giving a speech.'], 'rush-food': ['I want a sandwich, but there is no time.', 'The café is right there. So is my plane.'],
  'no-wc': ['There has to be a bathroom somewhere.'], 'rush-wc': ['I need a bathroom, but I need my plane more.', 'I am walking like this for a reason.'],
  'no-shop': ['I promised everyone a magnet. There is no shop.', 'No shop? What will I regret buying?'], 'rush-shop': ['I had plans for that shop.'],
  shut: ['The bathroom is closed. I understand why.'], ate: ['A sandwich! I am a new person.', 'Coffee first, opinions later.', 'Crumbs are just luggage for later.'], bought: ['Nobody needs a third magnet. I do.', 'A snow globe of an airport. Perfect.', 'I came for gum. I left with a scarf.'],
  'wc-ok': ['Clean bathroom. Five stars.', 'Now I can enjoy things again.'], 'wc-bad': ['I have seen things in there.', 'That bathroom needs a cleaner. And an apology.'],
  view: ['Look at that. A whole plane.', 'I could watch them load bags all day.', 'Is that one mine? I love it already.'], jam: ['Excuse me. Sorry. Excuse me. Sorry.', 'We are one big slow person now.'],
  full: ['The gate is full. I live in the hall now.', 'I can see my gate from here. It is very popular.'], stand: ['No seats. My bag is a chair now.', 'I am leaning on this wall in a casual way.'], quit: ['That line? No. I have my pride.', 'I gave up on that line. It never knew me.'], late: ['No time left. Go, go, go.', 'I should have left that line sooner.'],
  sit: ['A good seat, a view of the gate. Bliss.', 'I will just rest my eyes. Not sleep. Rest.', 'Nobody take my seat. I am watching you.'], stroll: ['Plenty of time. I will walk like a tourist.', 'I love airports. Do not tell anyone.', 'Left foot, right foot, tiny wheels.'],
  far: ['My gate is in another zip code.', 'Is that my gate, or the horizon?'], board: ['Window seat. I checked nine times.', 'Boarding! Everyone stands up at once.'], gateline: ['We all have seats. Why are we pushing?', 'I am group four. I have always been group four.'], aboard: ['Made it! Seat 7A, here I come.'], food: ['This line smells like lunch.', 'I know my order. I have known for years.'], shop: ['Only one thing. Maybe two.'],
  miss: ['There it goes. Goodbye, plane.'],
};
// Told once, when a new upgrade can be bought: a card or two, each with a title, a few lines (an icon and its words), and a last word.
export const CARDS = {
  parking: { first: (n) => `Fly ${n} people`, unit: 'Flown', so: 'people flown', start: 'It starts with 20 spaces and', news: 'You can build a car park now.', pages: [
    { title: 'A car park', lead: 'So far, everyone got to the door by themselves. With a car park more people come, and many of them drive.', rows: [['parking', 'They pay to park, then walk in. You set the price.'], ['main', 'Cheap fills up early. Dear sends cars to the drop-off by the door.'], ['gate', 'No space, or a jam, and people miss their planes.']] },
    { title: 'Outside', lead: 'The car park has its own place on the map. Tap Outside to go there and Inside to come back.', rows: [['parking', 'Add rows, pay gates and drop-off places there.'], ['long', 'One clock runs everywhere. So does Pause.'], ['bath', 'A yellow or red button means trouble in that place.']], last: 'You can win without it. It costs money every day.' },
  ] },
  shuttle: { first: (n) => `Fly ${n} people`, unit: 'Flown', so: 'people flown', start: 'One bus and 36 far spaces', news: 'You can build a far lot with shuttles now.', pages: [
    { title: 'Shuttles', lead: 'A cheap car park farther away, and buses that bring people to the door. Many more people can come.', rows: [['shuttle', 'Buy buses, and choose how often one leaves.'], ['main', 'Draw the waiting line at the stop, so getting on is quick.'], ['parking', 'You set its price, too. It can be free.']] },
    { title: 'Twelve at a time', lead: 'A full bus drops 12 people at your door at once.', rows: [['main', 'Watch security: is its line long enough?'], ['shuttle', 'Too few buses make people late.'], ['cafe', 'People from the far lot come early, with time to eat and shop.']], last: 'Every round costs money, even with an empty bus.' },
  ] },
  baggage: { first: (n) => `Take ${n} bags in the ticket hall`, unit: 'Bags', so: 'bags taken', start: 'It stays closed until you open it, and then it', news: 'You can build a baggage level now.', pages: [
    { title: 'A baggage level', lead: 'Under the terminal, bags go from the ticket hall to their planes. You draw the belts.', rows: [['baggage', 'Bags come down, and a machine checks each one'], ['gate', 'Draw a belt from the machine to each gate'], ['shop', 'Every bag on time earns money and makes people happy']], last: 'Bags that miss the plane cost money and stars.' },
    { title: 'Two floors, one clock', lead: 'The day goes on upstairs while you are below. Pause works on both floors.', rows: [['long', 'Belts bring the bags to their gates. Handlers load the planes'], ['baggage', 'Carts take odd bags, and bags for gates with no belt'], ['bath', 'A sign tells you when the other floor needs you']], last: 'It stays closed until you open it. Until then an outside crew carries the bags.' },
  ] },
  tickets: { first: (n) => `Fly ${n} people`, unit: 'Flown', so: 'people flown', start: 'It starts with 2 desks and', news: 'You can build a ticket hall now.', pages: [
    { title: 'A ticket hall', lead: 'So far, everyone came with a ticket and one small bag. A ticket hall lets in people who need more.', rows: [['desk', 'Desks help everyone, but slowly.'], ['kiosk', 'Machines are quick. They only give tickets.'], ['drop', 'The bag drop is quick. It only takes bags.']] },
    { title: 'Run it well', lead: 'It means more people, and money for every bag. A few come at first, more each day.', rows: [['main', 'Each kind has its own line. You draw it.'], ['gate', 'Slow lines here make people miss planes.']], last: 'You can win without it. It needs money to buy and people to staff it.' },
  ] },
};
export const PIECE_TIP = {
  parking: 'More people come, and many drive. They pay to park and walk in. A full car park makes them late.',
  shuttle: 'A cheap far lot and buses to the door. Many more people, in groups of 12. Is security ready for them?',
  gate: 'More flights, so more people and money. Also more people at security. Has 8 seats and room for a line.', window: 'People love a view. Makes your stars rise.', bath: 'One fills up and gets dirty fast.', cafe: 'Feeds people and earns money. Draw it a line.', shop: 'Earns the most, from people with time to spare.', seats: 'For people who find no seat in their gate.',
  baggage: 'Your own belts take the bags to the planes. Every bag on time earns money. Bags left behind cost money and stars.',
  tickets: 'People who need a ticket or check a bag can fly from here too. More people, and a fee for every bag. Their lines are yours to run.',
  long: 'Room for one more gate. A longer walk.', wide: 'People get past each other, and there is room for lines and seats. Best in a long or busy hall.',
};
const pick = (list, n) => list[Math.abs(n) % list.length];
export const nameOf = (p) => pick(NAMES, p.look);
export const bagOf = (p) => pick(BAGS, p.look >> 4);
// One thought for a passenger, from what is happening to them right now.
export function thought(p, S, d) {
  if (p.st === 7) return pick(SAY.miss, p.look); if (p.st === 6) return pick(SAY.aboard, p.look);
  const n = p.look >> 7; if (p.sayT > 0 && SAY[p.say]) return pick(SAY[p.say], n);
  if (p.st === 1 || p.st === 2) { const k = p.line; if (SAY[k] && /^(desk|kiosk|drop)$/.test(k)) return pick(SAY[!p.inR && p.st === 1 ? 'tix-out' : k], n); if (k === 'main' || k === 'fast') return pick(SAY[!p.inR && p.st === 1 ? 'sec-open' : 'sec-line'], n); if (k.startsWith('gate')) return pick(SAY.gateline, n); return pick(SAY[k.startsWith('cafe') ? 'food' : k.startsWith('shop') ? 'shop' : 'rush-wc'], n); }
  if (p.st === 3) return pick(SAY.sit, n); if (p.st === 4) return pick(p.out ? SAY.full : SAY.stand, n); if (p.st === 5) return pick(SAY.view, n);
  if (p.goal?.line?.startsWith('gate')) return pick(SAY.board, n); if (p.lWalk > 8 && p.goal?.seat?.startsWith('gate')) return pick(SAY.far, n); return pick(SAY.stroll, n);
}
const TIX = { desk: ['Off to a ticket desk', 'In line for a ticket desk', 'At a ticket desk'], kiosk: ['Off to a ticket machine', 'In line for a ticket machine', 'Getting a ticket'], drop: ['Off to the bag drop', 'In line for the bag drop', 'Handing over a bag'] };
export const doing = (p) => p.st === 6 ? 'On board' : p.st === 7 ? `Missed the plane${p.why ? `. ${{ parking: 'Late from the car park or the shuttle', security: 'The security line took too long', jam: 'Stuck in a crowded hall', line: 'The café or shop line was slow', walk: 'The gate was too far', gate: 'The gate line was too slow', tickets: 'The lines in the ticket hall took too long' }[p.why]}` : ''}` : TIX[p.line || p.goal?.line] ? TIX[p.line || p.goal.line][p.st === 1 ? 1 : p.st === 2 ? 2 : 0] : p.st === 1 ? { m: 'In line for security', f: 'In the Fast Lane line', g: 'In line to board', c: 'In line for food', s: 'In line at the shop', b: 'Waiting for the bathroom' }[p.line[0]] : p.st === 2 ? { m: 'Being checked', f: 'Being checked', g: 'Boarding', c: 'Ordering', s: 'Shopping', b: 'In the bathroom' }[p.line[0]] : p.st === 3 ? 'Sitting' : p.st === 4 ? (p.out ? 'Waiting in the hall, the gate is full' : 'Standing, no seat') : p.st === 5 ? 'Enjoying the view' : p.goal?.line ? { m: 'Off to security', f: 'Off to the Fast Lane', g: 'Off to board', c: 'Off to eat', s: 'Off to the shop', b: 'Off to the bathroom' }[p.goal.line[0]] : p.goal?.seat ? 'Looking for a seat' : 'Walking';
const CALLS = [
  'Would the owner of a full-size garden gnome please return to security.', 'Gate 2 passengers: your pilot has found the good coffee. Boarding soon.', 'Please do not feed the self-driving floor.', 'The person in seat 7A has already claimed both armrests.', 'A single shoe is waiting at security. It misses you.', 'Please keep your bags with you. They get lonely.',
  'If you are hearing this, you are at an airport.', 'Lost: one houseplant. Answers to Gary.', 'Today\'s special is a sandwich. Yesterday\'s was too.', 'The moving walkway is out of order, because we do not have one.', 'Whoever is playing the tuba: thank you, but no.', 'Please stop asking the window which plane is yours.', 'Will the family with nine suitcases please pick a favorite.', 'Would the owner of the small yellow car please check which one is theirs. There are nine.', 'The shuttle driver says hello back. To all of you.', 'The time is now. It was also now earlier.',
];
export const announcement = (n) => pick(CALLS, n);
