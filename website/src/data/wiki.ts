/**
 * GraftWiki on the website: the game's own how-to (src/ui/phone/wikiApp.ts in the game), written up for the site.
 * Every number here comes from the game's code: check it there before changing one. The basement business and
 * the drug trade are left off the site on purpose, so the site stays friendly for any age.
 */

export interface WikiSection {
  h: string;
  p?: string[];
  list?: string[];
  table?: [string, string][];
}

export interface WikiArticle {
  id: string;
  title: string;
  /** One line for the contents and search. */
  blurb: string;
  /** A painted icon from the game (/icons/hg/<name>.webp). */
  icon: string;
  group: 'Basics' | 'Fighting' | 'Getting on' | 'Around town';
  lead: string;
  /** The facts at a glance, shown in a box beside the article. */
  info?: [string, string][];
  sections: WikiSection[];
}

/** Controls: [what it does, keyboard, controller, touch]. */
export const CONTROLS: { title: string; rows: [string, string, string, string][] }[] = [
  { title: 'Moving', rows: [
    ['Walk left and right', 'A / D', 'Left stick', 'Stick'],
    ['Walk in and out of the screen', 'W / S', 'Left stick', 'Stick'],
    ['Sprint', 'Double-tap A or D and hold', 'Stick all the way', 'Stick to the edge'],
    ['Jump', 'C', 'L3', 'JUMP'],
  ] },
  { title: 'Fighting', rows: [
    ['Punch', 'J', 'X', 'PUNCH'],
    ['Hard punch', 'I', 'Y', 'HARD (punch)'],
    ['Kick', 'K', 'A', 'KICK'],
    ['Hard kick', 'L', 'B', 'HARD (kick)'],
    ['Block (hold), or parry (tap just before a hit)', 'Space', 'RT', 'BLOCK'],
    ['Dodge (add up or down to sidestep)', 'Shift', 'LT', 'DODGE'],
    ['Grab, break free or let go', 'U', 'LB', 'GRAB'],
    ['Special (hold, then a button)', 'O', 'RB', 'SPECIAL'],
    ['Finisher', 'O + I', 'RB + Y', 'SPECIAL + HARD punch'],
    ['Swap fighting style', 'Tab', 'Back (let go)', 'STYLE'],
    ['Run for it', 'X', '—', 'The red button'],
  ] },
  { title: 'Getting about', rows: [
    ['Use (doors, shops, things at home, pick up)', 'E', 'LB', 'USE'],
    ['Phone', 'P', 'R3', 'Phone button'],
    ['Pockets and bag', 'B', '—', 'Bag button'],
    ['Hotbar: medical, food and drink, stamina, weapon', '1 / 2 / 3 / 4', 'Hold Back + X / Y / A / B', 'Hotbar slots'],
    ['Map', 'M', 'Phone, then Maps', 'Phone, then Maps'],
    ['Room view (indoors)', 'Z', '—', 'ROOM'],
    ['Pause', 'Esc', 'Start', 'Pause button'],
  ] },
];

export const WIKI: WikiArticle[] = [
  {
    id: 'controls', title: 'Controls', icon: 'gamepad', group: 'Basics',
    blurb: 'Every button on touch, keyboard and controller.',
    lead: 'Hard Graft plays on a phone, a keyboard or a controller. Pick yours below to see its buttons.',
    sections: [],
  },
  {
    id: 'fighting', title: 'Fighting', icon: 'boxing_gloves', group: 'Fighting',
    blurb: 'Blocking, parrying, combos, finishers and weapons.',
    lead: 'Most fights are won by blocking more than you get hit, then hitting back the moment they miss.',
    info: [['Finisher', 'Under 15% health and staggered'], ['Recharge', '25 seconds'], ['Weapons', '36, swung or thrown'], ['Running away', 'Not from bosses or the police']],
    sections: [
      { h: 'Timing, not mashing', p: ['Press the next button as each hit lands and your attacks flow into a combo. A press a moment early is remembered for you. Hammer the buttons, though, and your fighter flails: the combo drops and you’re left wide open for a second.'] },
      { h: 'Blocking and parrying', p: ['Hold BLOCK to guard. Tap it just before a hit lands to parry instead: your opponent is left open, and a quick hit straight back lands as a counter.'] },
      { h: 'Staggers and finishers', p: ['Heavy hits stagger people. When someone is nearly out (under 15% health) and staggered right in front of you, SPECIAL with a HARD punch finishes them in one go, and it can’t be blocked. It then takes 25 seconds to recharge, so you can’t finish a whole crowd with it.'] },
      { h: 'Running for it', p: ['When a fight is going badly, you can throw down some of the cash in your pocket and run. They go for the money instead of you. The button tells you how much you’ll drop before you press it, somewhere between a quarter and well over half. You can’t run from a boss, the police or a one-on-one duel.'] },
      { h: 'Weapons', p: ['There are 36 weapons around town, from bats to bottles, and every one is swung or thrown. There are no guns in Hard Graft. Pick one up with GRAB when nobody’s in reach. Weapons wear down with every hit, and the workbench at home mends them.'] },
    ],
  },
  {
    id: 'arches', title: 'The Arches', icon: 'title_belt', group: 'Fighting',
    blurb: 'The fight club under Kane’s Boxing, the ladder and the title belt.',
    lead: 'An unlicensed fight club in the cellar under Kane’s Boxing on Canal Side Works. Beat Sully and he runs the card for you: one fight a night, for money, all the way up to the title.',
    info: [['Fighters on the ladder', '6'], ['Purses', '£150 to £800'], ['Buy-in', '20% of the purse'], ['The champion', 'Iron Mick Doherty'], ['Title fight', '£3,000 and the belt']],
    sections: [
      { h: 'How it works', list: [
        'Talk to Sully and take tonight’s fight. You pay a buy-in and win the purse if you put them down.',
        'It’s one on one in the pit: no weapons and no crew. Go down and the fight’s over, but never your game.',
        'One fight a night, win or lose. Win and you take their place on the card.',
      ] },
      { h: 'The title', p: ['Beat the number one contender and you get your shot at Iron Mick Doherty. Win and you’re the champion, with a £3,000 purse and a one-of-a-kind title belt you can’t get anywhere else.'] },
      { h: 'Keeping it', list: [
        'Every three nights a challenger comes for your belt, and each is tougher than the last.',
        'The purse grows every time you defend it: £1,000 for the first, up to £5,000.',
        'Lose and the challenger takes the belt. Win it back in a rematch.',
        'Keep a challenger waiting too long and you’re stripped of the title.',
      ] },
    ],
  },
  {
    id: 'gear', title: 'Clothes and jewellery', icon: 'hoodie_red', group: 'Fighting',
    blurb: 'Clothing tiers, outfit bonuses and what jewellery does for you.',
    lead: 'What you wear isn’t just for show. Every piece of clothing has stats, better labels have more, and jewellery helps you learn faster.',
    info: [['Tiers', 'Basic, Branded, Designer, Luxury, Iconic'], ['Jewellery XP bonus', 'Up to 30%']],
    sections: [
      { h: 'Clothes', p: ['Each kind of clothing boosts one thing, and its tier sets how much. A Designer piece does three times what a Basic one does.'], list: [
        'Tracksuits, trackies and joggers: speed.',
        'Hoodies, beanies and bucket hats: endurance.',
        'T-shirts, vests, shorts and trainers: agility.',
        'Leather, denim, jeans and flat caps: defence.',
        'Bombers, workwear and boots: strength.',
        'Polos, shirts, Harringtons, caps and glasses: technique.',
        'Puffers, gilets and high-tops: balance. Coats, cargos and belts: extra health.',
      ] },
      { h: 'Outfit bonuses', p: ['Wear a whole fit (top, bottoms and shoes) and you get a bonus based on its lowest tier: Fresh, Dressed to kill, Dripping or Iconic fit. Matching sets add their own: Full tracky, On site, Smart casual and Training kit.'] },
      { h: 'Jewellery', p: ['Every piece you wear earns you extra XP, more for rarer pieces, precious metals and diamonds, up to 30% in all. Each kind adds something too: rings add damage, watches give stamina back, necklaces steady you, bracelets speed up your attacks, earrings sharpen your technique and grills help you take a hit. Wear four or six pieces at once for an extra bonus.'] },
    ],
  },
  {
    id: 'pockets', title: 'Pockets, bags and the hotbar', icon: 'backpack', group: 'Basics',
    blurb: 'What you can carry, how to carry more, and your four quick slots.',
    lead: 'You start with four pockets. A bag on your back carries a lot more.',
    info: [['Pockets', '4 slots'], ['Bum bag', '+8'], ['Rucksack', '+16'], ['Gym holdall', '+24'], ['Big rucksack', '+36']],
    sections: [
      { h: 'Bags', p: ['You wear one bag at a time and can see it on your fighter. JD Streets sells them. Buy a bigger one and it goes straight on, with the old one put away. A bag won’t come off while what’s inside wouldn’t fit in your pockets.'] },
      { h: 'The hotbar', p: ['Four quick slots along the bottom of the screen: medical, food and drink, stamina, and a weapon. They work in a fight too, with a moment between uses. When a slot runs out, the next suitable thing you’re carrying takes its place.'] },
      { h: 'Stamina boosters', p: ['Energy drinks, gels, stamina shots and electrolyte drinks go in the stamina slot. Order them to the house from the home computer. You can use three in a fight and two against a boss, with 12 seconds between each.'] },
    ],
  },
  {
    id: 'travel', title: 'Getting about', icon: 'signpost_multi', group: 'Around town',
    blurb: 'Running, Duber cabs, your own car and the Brack Metro.',
    lead: 'Pick a place on your phone’s Maps app and choose how to get there.',
    info: [['On foot', 'Free'], ['Duber cab', '£3.60 plus £2.40 a mile'], ['Minimum fare', '£5'], ['Your own car', 'Free once you own one'], ['Metro trains', 'Every 90 seconds']],
    sections: [
      { h: 'On foot', p: ['Choose Run there and your fighter runs the real streets on their own, through doors and round corners. Press anything to take over. Just be careful: every street you cross on foot is a small chance of getting jumped, more so in rough areas.'] },
      { h: 'Duber', p: ['A cab picks you up and drops you at the door, with no trouble on the way. Fares are on the meter from wherever you’re standing, and going home is always free.'] },
      { h: 'Your own car', p: ['Buy a car from Arnold Shark’s on the trading estate and drive it anywhere for free, with nobody jumping you on the way. It stays parked where you leave it and shows up on your map. You can also give it new paint, alloys, tints, a spoiler and more.'] },
      { h: 'The Brack Metro', p: ['Head down a subway stairwell to find a station with a ticket hall, a platform and trains running to a timetable. There are no barriers: you pay as you board, with cash or your card. Each station opens once you’ve beaten the boss who runs that part of town.'] },
    ],
  },
  {
    id: 'money', title: 'Money', icon: 'cash_twenties', group: 'Getting on',
    blurb: 'Cash, the tin at home, your bank, branches and cash machines.',
    lead: 'Your money lives in three places, and it only moves between them the way it would in real life.',
    info: [['Cash on you', 'Spend it anywhere, but it can be stolen'], ['The tin at home', 'Completely safe'], ['Bank account', 'Your card, branches and cash machines'], ['Cash machines', 'Up to £500 at a time']],
    sections: [
      { h: 'Where it lives', list: [
        'Cash in your pocket pays for anything, but it’s also what you lose if you’re robbed, beaten or arrested.',
        'The biscuit tin at home is your emergency fund. Nobody can touch it, and nothing ever pays from it. Only you put money in or take it out, at home.',
        'Your bank account pays by card when you run out of cash. Pay in at your bank’s branch, and take money out there or at a cash machine.',
      ] },
      { h: 'Your bank', p: ['Pick a bank in CaliStore on your phone: Califax, with a branch on the High Street, or Lloyd’s THC, with a branch on Market Square. Switch any time for free. Your own bank’s machines are free to use, and the other bank charges a small fee.'] },
      { h: 'Money coming in', p: ['Fight purses, job pay and things you sell over a counter are paid in cash. Rent and your businesses pay into your account. The cash machines are out of order until you’ve dealt with Sully, but the branch counters are open from the start.'] },
    ],
  },
  {
    id: 'jobs', title: 'Jobs', icon: 'target_skull', group: 'Getting on',
    blurb: 'Who gives out work, what the jobs are and how to earn their trust.',
    lead: 'People round here have work for someone who can handle themselves. Walk up to a contact and press USE to see what they’ve got. You take one job at a time, and the Jobs app on your phone shows the job, the clock and the way there.',
    info: [['Contacts', 'Terry Walsh, Bev Okafor, Kez, Nails and Dodgy Del'], ['Standing', 'Known, Trusted, Inner circle'], ['Best pay', 'Up to half as much again']],
    sections: [
      { h: 'The work', list: [
        'Sort someone out: find the lad in another part of town and put him down, mates and all.',
        'Collect a debt: they pay up, or they’d rather fight you for it.',
        'Deliver a parcel: get it to the door before time runs out.',
        'Get something back: take it off whoever nicked it and return it.',
      ] },
      { h: 'Standing', p: ['Every job you finish raises your standing with that contact, from Known to Trusted to Inner circle, and the better it gets, the more they pay. Each contact also has a story of three jobs that open up as they come to trust you. Their job boards change every few trips.'] },
      { h: 'When it goes wrong', p: ['Run out of time, or get knocked down while carrying the goods, and the job’s off. Dropping or failing a job costs you some standing.'] },
      { h: 'Odd jobs', p: ['Now and then someone on the street has a yellow mark over their head. They need a hand, and they’ll pay you once it’s done.'] },
    ],
  },
  {
    id: 'work', title: 'Shifts and businesses', icon: 'briefcase', group: 'Getting on',
    blurb: 'Honest work behind the bar, and running a business of your own.',
    lead: 'Not every pound has to be won with your fists. Take a shift when you need cash, or buy into a business and let it earn while you’re out.',
    info: [['Bar work', '£9 an hour'], ['Van runs', '£12 an hour'], ['Door work', '£15 an hour'], ['Most shifts a day', '8 hours']],
    sections: [
      { h: 'Shifts', list: [
        'Bar work at Weatherspoons with Ray, from eight in the morning till midnight.',
        'Van runs for Gary at Sofa So Good, during the day.',
        'Door work at The Grand Gamble with Tony, through the night. Sometimes there’s trouble, which pays extra.',
        'Shifts last two, four or six hours, and you’re paid in cash at the end.',
      ] },
      { h: 'Businesses', p: ['Once you’ve beaten Sully, five businesses come up for lease, one in each of five districts: Suds Up Launderette (£18,000), Sparkle Hand Car Wash (£28,000), The Codfather (£35,000), Glow Up Tanning (£45,000) and Booze Express (£70,000). Lease one from the bank in its district.'], list: [
        'Takings build up in the till while you play. Empty it in person.',
        'Rent, rates and wages come out of your bank account. Fall too far behind and you lose the lease.',
        'Hire more staff to take more, and fit CCTV to keep robbers away from a full till.',
      ] },
      { h: 'Pub games', p: ['Fancy a challenge at Weatherspoons? Play darts or pool against the regulars, Old Pete, Shaun and Big Deb, for a small stake. Each will take you on once a day.'] },
    ],
  },
  {
    id: 'home', title: 'Home and property', icon: 'house_terrace', group: 'Getting on',
    blurb: 'Your house, furniture, the radio and buying property.',
    lead: 'You start in a terrace on Tanner Road, with a kitchen, a home gym, a garage and a radio tuned to CaliLabs FM. Earn enough and the whole property ladder opens up.',
    info: [['Properties to buy', '20'], ['Mansions', 'On Ashcombe Park'], ['Estate agent', 'Wrongmove']],
    sections: [
      { h: 'Making it yours', p: ['Buy furniture from the shops or the home computer, then move it, turn it, store it or sell it with CaliHome on your phone. Sleep in your bed to wake up the next morning, cook from what’s in the fridge, and train on the kit in your home gym.'] },
      { h: 'Buying property', p: ['Wrongmove has 20 properties on its books, from flats to mansions behind the gates of Ashcombe Park. Live in them, let them out for rent that pays into your bank, or sell up when prices are high.'] },
    ],
  },
  {
    id: 'looks', title: 'The barber and tattoos', icon: 'portrait_man', group: 'Around town',
    blurb: 'NeXo Cutz on the High Street and Ink & Iron on Hollins Estate.',
    lead: 'Change your look any time. Every haircut, beard, colour and tattoo is tried on you before you pay.',
    info: [['Haircuts', '£10 to £45'], ['Beards', '£8 to £18'], ['Hair colour', '£30'], ['Tattoo designs', '11'], ['Tattoo spots', '6']],
    sections: [
      { h: 'NeXo Cutz', p: ['Vinny’s chair is on the High Street. Pick a haircut, a beard and a colour and watch each one appear on you as you tap it. You only pay for what’s changing, so keeping something you’ve already got is free.'] },
      { h: 'Ink & Iron', p: ['Shaz’s studio is by the garages on Hollins Estate. Choose from eleven designs for six different spots, including full sleeves. Changed your mind? Old pieces can be lasered off or re-inked in a new colour. Your tattoos show wherever your clothes don’t cover them.'] },
    ],
  },
  {
    id: 'time', title: 'Time of day', icon: 'stopwatch', group: 'Around town',
    blurb: 'The town’s clock, sleeping, waiting and opening hours.',
    lead: 'Brack runs on its own clock, shown beside your money and on your phone. A new game starts at eight on a Monday morning.',
    info: [['Morning', '06:00 to 12:00'], ['Afternoon', '12:00 to 18:00'], ['Evening', '18:00 to 22:00'], ['Night', '22:00 to 06:00'], ['A whole day', 'About an hour of play']],
    sections: [
      { h: 'What moves the clock', list: [
        'Walking: the clock keeps pace with your feet, at about a mile every twenty minutes.',
        'Sleeping in your own bed: you wake at seven the next morning.',
        'Waiting: sit on a bench, or the end of your bed, and let the hours pass. You’ll get hungry, so eat first.',
        'Rides, the Metro, haircuts, tattoos and shifts all take their own time.',
      ] },
      { h: 'What changes', list: [
        'The light, from grey British daytime to warm sunsets, street lamps and lit windows after dark.',
        'Who’s about: busy by day, quiet late at night, except round the bars and clubs.',
        'Opening hours: most shops open eight till eight, the casino through the night and the fight club late. Home, the police station, the Metro and the streets never shut.',
      ] },
    ],
  },
  {
    id: 'reputation', title: 'Reputation', icon: 'crown_red', group: 'Getting on',
    blurb: 'How each district sees you, and what a good name gets you.',
    lead: 'Every district makes up its own mind about you, based on what you do there.',
    info: [['From worst to best', 'Hated, Not welcome, Nobody, Known, Respected, A legend']],
    sections: [
      { h: 'Earning a name', p: ['Winning fights, beating bosses, finishing jobs, working shifts and helping people out all build your name. Robbing and hurting people knocks it down, and a bad name never fades on its own.'] },
      { h: 'What it gets you', list: [
        'Shops charge you less where you’re liked, and more where you’re not.',
        'People greet you by name, or warn each other to keep away.',
        'Some doors only open for the right name: Ray will let you stay in his spare room above Weatherspoons once you’re Known on the High Street.',
        'As your name grows, people let slip where hidden stashes are. They show up as rumours on your map.',
      ] },
    ],
  },
  {
    id: 'heat', title: 'Heat and the police', icon: 'police', group: 'Around town',
    blurb: 'How much trouble you’re in, and what happens if you’re arrested.',
    lead: 'Heat is how much trouble you’re in. Every part of town keeps its own: what the police, the people on the street and the local gang think of you. Check yours in the Heat app on your phone.',
    info: [['Levels', 'Cold, Simmering, Warm, Hot, Red hot'], ['Cools off', 'A little every time you move on'], ['Arrested', 'Pay bail or spend the night in the cells']],
    sections: [
      { h: 'The police', p: ['Crime makes it worse, especially with people watching. Once it’s Hot, losing any fight in that area means you’re arrested. The officers who come for you are always a step tougher than you, so there’s no beating them for good. Get it all the way to Red hot and it becomes a manhunt that only ends when they catch you.'] },
      { h: 'The locals and the gangs', p: ['Upset the people on the street and they start recognising you and calling the police. Each area’s gang leaves you alone until you take on their boss, then their lads come looking for you. Beat the boss and they’re done with you for good.'] },
      { h: 'Cooling off', p: ['Heat dies down a little every time you move from one area to another, and twice as fast in the parts of town you’re not in. The quickest way out is to lie low somewhere else for a while.'] },
      { h: 'Getting arrested', list: [
        'You’re taken to the police station on Market Square and your phone is kept at the desk.',
        'Anything stolen is taken off you, and so is any blade.',
        'Pay your bail and walk out, or ring one of your crew to pay it for you (you’ll owe them a little extra).',
        'Can’t pay? Then you serve your time in the cells.',
        'Visit the front counter any time to see your record and settle up early.',
      ] },
    ],
  },
];

export const wikiArticle = (id: string): WikiArticle | undefined => WIKI.find((a) => a.id === id);
