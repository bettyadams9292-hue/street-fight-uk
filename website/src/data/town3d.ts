/**
 * The pictures in "A walk round the 3D town" (news), cut from Leeko's ten sheets of 25 Dec 2026, a sheet to a group.
 * Files are static/img/news/3d-town/<file>-01.webp and up, in the order of the captions.
 */
import type { PhotoSet } from './content.js';

const set = (name: string, ...parts: [file: string, captions: string[]][]): PhotoSet => ({
  name,
  shots: parts.flatMap(([file, captions]) => captions.map((caption, i) => ({ src: `/img/news/3d-town/${file}-${String(i + 1).padStart(2, '0')}.webp`, caption }))),
});
const pairs = (...names: string[]) => names.flatMap((n) => [`${n}, before`, `${n}, after`]);

export const TOWN_3D: PhotoSet[] = [
  set('The shops',
    ['shops', ['Canny Bakes, and Heslop & Son next door', 'The Bait Cabin and Primeark', 'Purvis\u2019s Hardware', 'Gantry Chambers, with Florist Gump next door', 'Looking up the shopping street', 'The High Street florist, chalkboard out', 'The zebra crossing outside Brack Council', 'Embankment Road']],
    ['windows', ['The baker\u2019s window', 'The launderette', 'The florist', 'Alterations', 'The takeaway', 'The pet shop', 'Cards and balloons', 'The barber\u2019s window']]),
  set('The terraces', ['streets', ['Tyneside flats, two front doors to a building', 'Pit cottages next to the pub', 'A stone terrace with bay windows', 'Red-brick Tyneside flats by the bus stop', 'Hetton Road', 'The flats after dark']]),
  set('The estates', ['estates', ['Council flats, four to a block', 'A pebbledash terrace on bin day', 'A 1950s council terrace', 'A newer house on Mooring Close', 'The park', 'Beech Crescent']]),
  set('Pubs and shops inside', ['pub', ['The bar at Weatherspoons', 'The Firm in the back room', 'The Grand Gamble', 'Peaky Barbers', 'The pawn shop', 'B&THC Hydroponics', 'H. Sterling, the jeweller', 'The estate agent', 'Custody at the police station', 'A cell', 'The Scrap Yard', 'A basement']]),
  set('Before and after', ['rooms', pairs('Weatherspoons', 'JD Streets', 'The police station', 'The boxing gym')]),
  set('Your house', ['tanner', [...pairs('The living room', 'The bedroom', 'The kitchen'), 'The hall and stairs', 'The cellar door under the stairs']]),
  set('Homes to buy', ['homes', ['9 Tanner Road', 'The landing at 27 Hollins Road', 'Flat B, 58 Kirkgate Street', 'Flat 7, Kingsway Point', 'Bonded Wharf at night', 'The pool at The Glasshouse', 'The games room at Wyvern Hall', 'Your garage']]),
  set('The yards', ['yards', ['A haulage shed, before', 'A haulage shed, after', 'The scaffolders', 'The tyre place', 'The scrap yard\u2019s bins', 'Plant hire', 'A site cabin', 'Workshops from behind', 'The sheds by the river', 'Trailers in the haulage yard']]),
  set('Hedges and walls', ['hedges', pairs('A front hedge', 'A field hedge', 'A garden fence', 'The fence by the shed', 'Front garden walls', 'The cemetery wall')]),
  set('Brick and cobbles', ['surfaces', pairs('A back yard', 'A brick wall', 'A stone wall', 'A wooden fence', 'A driveway', 'Staithes Haulage', 'P. Stobbs Plastics')]),
];
