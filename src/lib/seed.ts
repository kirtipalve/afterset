import type {
  Artist,
  Attendance,
  BucketListItem,
  EventType,
  Friend,
  Genre,
  Library,
  MusicEvent,
  Performance,
  Photo,
  Review,
  SetNote,
  ShowList,
  Venue,
} from "./types";
import { hashHue } from "./util";

export const LIBRARY_VERSION = 5;
export const DEMO_USERNAME = "janedoe";

/* ---------------------------------------------------------------- artists */

const A = (id: string, name: string, genre: Genre, origin: string, subgenres: string[] = []): Artist => ({
  id,
  name,
  genre,
  origin,
  subgenres,
  hue: hashHue(id),
});

export const SEED_ARTISTS: Artist[] = [
  A("fred-again", "Fred again..", "House", "London, UK", ["UK garage", "Electronic"]),
  A("anyma", "Anyma", "Melodic Techno", "New York, US", ["Afterlife", "Audiovisual"]),
  A("coldplay", "Coldplay", "Pop", "London, UK", ["Stadium pop"]),
  A("rufus-du-sol", "RÜFÜS DU SOL", "Indie Electronic", "Sydney, AU", ["Live electronic"]),
  A("odesza", "ODESZA", "Indie Electronic", "Seattle, US", ["Future bass"]),
  A("peggy-gou", "Peggy Gou", "House", "Incheon, KR", ["Disco house"]),
  A("four-tet", "Four Tet", "Indie Electronic", "London, UK", ["Folktronica"]),
  A("skrillex", "Skrillex", "Bass", "Los Angeles, US", ["Dubstep"]),
  A("bicep", "Bicep", "Indie Electronic", "Belfast, UK", ["Breakbeat"]),
  A("disclosure", "Disclosure", "House", "Reigate, UK", ["UK garage"]),
  A("jamie-xx", "Jamie xx", "Indie Electronic", "London, UK", []),
  A("charlotte-de-witte", "Charlotte de Witte", "Techno", "Ghent, BE", ["Acid techno"]),
  A("tale-of-us", "Tale Of Us", "Melodic Techno", "Milan, IT", ["Afterlife"]),
  A("solomun", "Solomun", "House", "Hamburg, DE", ["Melodic house"]),
  A("black-coffee", "Black Coffee", "House", "Durban, ZA", ["Afro house"]),
  A("keinemusik", "Keinemusik", "House", "Berlin, DE", ["Afro house"]),
  A("fisher", "FISHER", "House", "Gold Coast, AU", ["Tech house"]),
  A("john-summit", "John Summit", "House", "Chicago, US", ["Tech house"]),
  A("chris-lake", "Chris Lake", "House", "Isle of Wight, UK", ["Tech house"]),
  A("dom-dolla", "Dom Dolla", "House", "Melbourne, AU", ["Tech house"]),
  A("kaytranada", "Kaytranada", "Hip-Hop & R&B", "Montréal, CA", ["Dance R&B"]),
  A("bonobo", "Bonobo", "Indie Electronic", "Brighton, UK", ["Downtempo"]),
  A("caribou", "Caribou", "Indie Electronic", "Dundas, CA", []),
  A("jungle", "Jungle", "Soul & Funk", "London, UK", ["Neo-soul"]),
  A("tame-impala", "Tame Impala", "Indie / Alt", "Perth, AU", ["Psych"]),
  A("arctic-monkeys", "Arctic Monkeys", "Indie / Alt", "Sheffield, UK", ["Rock"]),
  A("the-1975", "The 1975", "Indie / Alt", "Manchester, UK", []),
  A("phoebe-bridgers", "Phoebe Bridgers", "Indie / Alt", "Los Angeles, US", ["Folk"]),
  A("billie-eilish", "Billie Eilish", "Pop", "Los Angeles, US", ["Alt pop"]),
  A("dua-lipa", "Dua Lipa", "Pop", "London, UK", ["Dance pop"]),
  A("sza", "SZA", "Hip-Hop & R&B", "St. Louis, US", ["R&B"]),
  A("kendrick-lamar", "Kendrick Lamar", "Hip-Hop & R&B", "Compton, US", ["Rap"]),
  A("tyler-the-creator", "Tyler, The Creator", "Hip-Hop & R&B", "Los Angeles, US", ["Rap"]),
  A("charli-xcx", "Charli xcx", "Pop", "Cambridge, UK", ["Hyperpop"]),
  A("lana-del-rey", "Lana Del Rey", "Pop", "New York, US", ["Dream pop"]),
  A("doja-cat", "Doja Cat", "Hip-Hop & R&B", "Los Angeles, US", ["Rap"]),
  A("calvin-harris", "Calvin Harris", "Pop", "Dumfries, UK", ["Dance pop"]),
  A("swedish-house-mafia", "Swedish House Mafia", "House", "Stockholm, SE", ["Progressive house"]),
  A("eric-prydz", "Eric Prydz", "Techno", "Stockholm, SE", ["Progressive"]),
  A("amelie-lens", "Amelie Lens", "Techno", "Antwerp, BE", []),
  A("boris-brejcha", "Boris Brejcha", "Techno", "Ludwigshafen, DE", ["High-tech minimal"]),
  A("ben-bohmer", "Ben Böhmer", "Melodic Techno", "Berlin, DE", ["Melodic house"]),
  A("lane-8", "Lane 8", "Melodic Techno", "Denver, US", ["Deep house"]),
  A("overmono", "Overmono", "Bass", "Monmouth, UK", ["UK bass"]),
  A("floating-points", "Floating Points", "Indie Electronic", "Manchester, UK", []),
  A("romy", "Romy", "Pop", "London, UK", ["Club pop"]),
  A("khruangbin", "Khruangbin", "Soul & Funk", "Houston, US", ["Psych funk"]),
  // On lineups the user did not see: these must never count towards stats.
  A("no-doubt", "No Doubt", "Pop", "Anaheim, US"),
  A("martin-garrix", "Martin Garrix", "House", "Amstelveen, NL"),
  A("mochakk", "Mochakk", "House", "São Carlos, BR"),
  A("raye", "RAYE", "Hip-Hop & R&B", "London, UK"),
  A("sabrina-carpenter", "Sabrina Carpenter", "Pop", "Pennsylvania, US"),
  // Bucket list
  A("aphex-twin", "Aphex Twin", "Indie Electronic", "Cornwall, UK", ["IDM"]),
  A("bjork", "Björk", "Indie / Alt", "Reykjavík, IS", ["Art pop"]),
  A("radiohead", "Radiohead", "Indie / Alt", "Abingdon, UK", ["Art rock"]),
  A("lcd-soundsystem", "LCD Soundsystem", "Indie Electronic", "New York, US", ["Dance punk"]),
  A("massive-attack", "Massive Attack", "Indie Electronic", "Bristol, UK", ["Trip hop"]),
  A("kraftwerk", "Kraftwerk", "Indie Electronic", "Düsseldorf, DE", ["Krautrock"]),
];

/* ----------------------------------------------------------------- venues */

const V = (id: string, name: string, city: string, country: string, countryCode: string, lat: number, lng: number, capacity?: number): Venue => ({
  id, name, city, country, countryCode, lat, lng, capacity,
});

export const SEED_VENUES: Venue[] = [
  V("forest-hills", "Forest Hills Stadium", "New York", "United States", "US", 40.7196, -73.8466, 13000),
  V("barclays", "Barclays Center", "New York", "United States", "US", 40.6826, -73.9754, 19000),
  V("msg", "Madison Square Garden", "New York", "United States", "US", 40.7505, -73.9934, 20000),
  V("elsewhere", "Elsewhere", "New York", "United States", "US", 40.7096, -73.9235, 1000),
  V("brooklyn-mirage", "Brooklyn Mirage", "New York", "United States", "US", 40.7111, -73.9263, 6000),
  V("brooklyn-steel", "Brooklyn Steel", "New York", "United States", "US", 40.7193, -73.9389, 1800),
  V("knockdown", "Knockdown Center", "New York", "United States", "US", 40.7155, -73.9196, 3000),
  V("flushing-meadows", "Flushing Meadows Corona Park", "New York", "United States", "US", 40.7400, -73.8407),
  V("grant-park", "Grant Park", "Chicago", "United States", "US", 41.8758, -87.6189),
  V("gorge", "The Gorge Amphitheatre", "George", "United States", "US", 47.1013, -119.9958, 27500),
  V("empire-polo", "Empire Polo Club", "Indio", "United States", "US", 33.6803, -116.2378),
  V("lvms", "Las Vegas Motor Speedway", "Las Vegas", "United States", "US", 36.2722, -115.0103),
  V("sphere", "Sphere", "Las Vegas", "United States", "US", 36.1208, -115.1622, 18600),
  V("kia-forum", "Kia Forum", "Los Angeles", "United States", "US", 33.9583, -118.3417, 17500),
  V("shrine", "Shrine Expo Hall", "Los Angeles", "United States", "US", 34.0233, -118.2817, 5000),
  V("brixton", "O2 Academy Brixton", "London", "United Kingdom", "GB", 51.4651, -0.1150, 4900),
  V("ally-pally", "Alexandra Palace", "London", "United Kingdom", "GB", 51.5942, -0.1310, 10400),
  V("wembley", "Wembley Stadium", "London", "United Kingdom", "GB", 51.5560, -0.2796, 90000),
  V("drumsheds", "Drumsheds", "London", "United Kingdom", "GB", 51.6159, -0.0437, 15000),
  V("parc-forum", "Parc del Fòrum", "Barcelona", "Spain", "ES", 41.4107, 2.2270),
  V("pacha", "Pacha Ibiza", "Ibiza", "Spain", "ES", 38.9187, 1.4440, 3000),
  V("hi-ibiza", "Hï Ibiza", "Ibiza", "Spain", "ES", 38.8848, 1.4049, 5000),
  V("ushuaia", "Ushuaïa Ibiza", "Ibiza", "Spain", "ES", 38.8833, 1.4034, 7000),
  V("dc10", "DC-10", "Ibiza", "Spain", "ES", 38.8798, 1.3920, 1500),
  V("gashouder", "Gashouder, Westergas", "Amsterdam", "Netherlands", "NL", 52.3855, 4.8737, 4000),
  V("kraftwerk-berlin", "Kraftwerk Berlin", "Berlin", "Germany", "DE", 52.5106, 13.4199, 3000),
  V("de-schorre", "De Schorre", "Boom", "Belgium", "BE", 51.0917, 4.3780),
];

/* ----------------------------------------------------------------- friends */

export const SEED_FRIENDS: Friend[] = [
  { id: "maya", name: "Maya Okafor", handle: "mayaravez", hue: 320 },
  { id: "leo", name: "Leo Brandt", handle: "leo.bpm", hue: 210 },
  { id: "priya", name: "Priya Raman", handle: "priyaloud", hue: 265 },
  { id: "sam", name: "Sam Whitaker", handle: "samwhit", hue: 90 },
  { id: "ines", name: "Inès Morel", handle: "inesmorel", hue: 25 },
  { id: "jonah", name: "Jonah Kim", handle: "jonahk", hue: 180 },
];

/* ------------------------------------------------------------------ events */

/** Artist IDs prefixed with "-" were on the lineup but the user did not see them. */
interface SeedEvent {
  id: string;
  name: string;
  type: EventType;
  venue: string;
  date: string;
  end?: string;
  tour?: string;
  lineup: string[];
  friends: string[];
  rating?: number;
  review?: string;
  moment?: string;
  song?: string;
  /** Approximate time the main act came on. Used for the "late night" personality trait. */
  time?: string;
  photos?: number;
  status?: "planned";
  section?: string;
  price?: string;
}

const EVENTS: SeedEvent[] = [
  // 2022
  { id: "e01", name: "Phoebe Bridgers", tour: "Reunion Tour", type: "concert", venue: "forest-hills", date: "2022-06-11", lineup: ["phoebe-bridgers"], friends: ["priya"], rating: 4.5, time: "20:45", section: "GA Floor", price: "$79",
    review: "Rain all day, cleared up for the encore. Whole stadium screaming the last line of I Know The End. Lost my voice, found a reason to keep doing this.", moment: "The scream at the end of I Know The End", song: "I Know The End", photos: 2 },
  { id: "e02", name: "Tame Impala", tour: "The Slow Rush Tour", type: "concert", venue: "barclays", date: "2022-10-22", lineup: ["tame-impala"], friends: ["sam"], rating: 4, time: "21:15", section: "Sec 112", price: "$96",
    review: "The confetti cannon during Let It Happen should be studied by scientists. Sound was huge.", moment: "Confetti during Let It Happen", song: "Let It Happen", photos: 1 },
  // 2023
  { id: "e03", name: "Fred again..", tour: "Actual Life Live", type: "concert", venue: "msg", date: "2023-02-25", lineup: ["fred-again"], friends: ["maya"], rating: 5, time: "21:30", section: "Floor B", price: "$85",
    review: "Felt like a 20,000 person group therapy session. Strangers hugging. The one that started everything.", moment: "Delilah (pull me out of this) and the whole floor went down then up", song: "Delilah (pull me out of this)", photos: 3 },
  { id: "e04", name: "Romy", tour: "Mid Air", type: "gig", venue: "elsewhere", date: "2023-04-21", lineup: ["romy"], friends: ["maya"], rating: 4, time: "22:30", price: "$30",
    review: "Tiny room, huge heart. Romy played Loveher and the whole room did a slow sway.", moment: "Loveher in the rooftop afterglow", song: "Loveher", photos: 1 },
  { id: "e05", name: "Lollapalooza 2023", type: "festival", venue: "grant-park", date: "2023-08-03", end: "2023-08-06", lineup: ["kendrick-lamar", "billie-eilish", "odesza", "fred-again", "kaytranada"], friends: ["maya", "jonah"], rating: 4.5, time: "20:00", price: "$365",
    review: "Four days, 60,000 steps, one sunburn. Kendrick was a masterclass, ODESZA's drumline gave me chills.", moment: "ODESZA's drumline marching out for Line of Sight", song: "Line of Sight", photos: 3 },
  { id: "e06", name: "ODESZA", tour: "The Last Goodbye Tour", type: "concert", venue: "gorge", date: "2023-09-02", lineup: ["odesza"], friends: ["leo"], rating: 5, time: "20:30", section: "GA Lawn", price: "$110",
    review: "Sunset over the Columbia River, then lasers. Camped overnight. Best venue on earth, I'm not taking questions.", moment: "Sunset slipping behind the gorge as the first drop hit", song: "A Moment Apart", photos: 3 },
  { id: "e07", name: "Keinemusik", type: "dj_set", venue: "brooklyn-mirage", date: "2023-10-07", lineup: ["keinemusik"], friends: ["maya"], rating: 4.5, time: "23:00",
    review: "Last weekend of the Mirage season. &ME into Move was the closest thing to flying.", moment: "&ME dropping Move at 3am", song: "Move", photos: 2 },
  // 2024
  { id: "e08", name: "Jungle", tour: "Volcano Tour", type: "concert", venue: "brixton", date: "2024-02-17", lineup: ["jungle"], friends: ["ines"], rating: 4, time: "21:00", section: "Stalls", price: "£42",
    review: "First show in London. Brixton was one giant choreographed dance. Back On 74 forever.", moment: "The whole room doing the Back On 74 dance", song: "Back On 74", photos: 2 },
  { id: "e09", name: "Coachella 2024", type: "festival", venue: "empire-polo", date: "2024-04-12", end: "2024-04-14", lineup: ["lana-del-rey", "tyler-the-creator", "doja-cat", "peggy-gou", "anyma", "john-summit", "khruangbin", "-no-doubt"], friends: ["maya", "leo", "priya"], rating: 5, time: "22:00", price: "$549",
    review: "Desert wind, Sahara tent, Anyma's giant robots staring down at us. Peggy Gou at golden hour was the moment.", moment: "Peggy Gou at golden hour, (It Goes Like) Nanana", song: "(It Goes Like) Nanana", photos: 3 },
  { id: "e10", name: "Primavera Sound 2024", type: "festival", venue: "parc-forum", date: "2024-05-30", end: "2024-06-01", lineup: ["sza", "charli-xcx", "disclosure", "overmono", "floating-points", "-raye"], friends: ["ines"], rating: 4.5, time: "02:00", price: "€325",
    review: "Barcelona sunrise by the sea at 6am. Charli previewing brat before brat was brat. Overmono at 4am, broken in the best way.", moment: "Sunrise over the Mediterranean during Overmono", song: "Good Lies", photos: 3 },
  { id: "e11", name: "Solomun +1", type: "dj_set", venue: "pacha", date: "2024-08-10", lineup: ["solomun"], friends: ["maya", "ines"], rating: 4, time: "01:00", price: "€80",
    review: "Cherries everywhere. Solomun played for six hours and nobody left.", moment: "Lights up at 6am and nobody moved", photos: 2 },
  { id: "e12", name: "Black Coffee", type: "dj_set", venue: "hi-ibiza", date: "2024-08-11", lineup: ["black-coffee"], friends: ["maya", "ines"], rating: 4.5, time: "00:30", price: "€70",
    review: "Afro house in the Theatre room. Patient, hypnotic, perfect. Ibiza ruined me (positive).", moment: "The ten minute build into Drive", song: "Drive", photos: 2 },
  { id: "e13", name: "Amsterdam Dance Event 2024", type: "festival", venue: "gashouder", date: "2024-10-16", end: "2024-10-19", lineup: ["tale-of-us", "amelie-lens", "charlotte-de-witte", "ben-bohmer"], friends: ["leo"], rating: 4.5, time: "23:30", price: "€190",
    review: "Four nights, canals, bikes, techno. Amelie Lens in the Gashouder was a religious experience in a gas tank.", moment: "Amelie Lens under the Gashouder dome", photos: 2 },
  { id: "e14", name: "RÜFÜS DU SOL", tour: "Surrender Tour", type: "concert", venue: "kia-forum", date: "2024-11-09", lineup: ["rufus-du-sol"], friends: ["priya"], rating: 4.5, time: "21:00", section: "Floor", price: "$120",
    review: "Innerbloom live is nine minutes of pure catharsis. Cried a normal amount (a lot).", moment: "Innerbloom, all nine minutes", song: "Innerbloom", photos: 2 },
  // 2025
  { id: "e15", name: "Fred again.., Four Tet & Skrillex", type: "rave", venue: "ally-pally", date: "2025-02-22", lineup: ["fred-again", "four-tet", "skrillex"], friends: ["ines", "maya"], rating: 5, time: "22:00", price: "£65",
    review: "Announced two days before. Three of them b2b2b on a stage in the middle of the crowd. Chaos, joy, Baby again..", moment: "Baby again.. live with all three on decks", song: "Baby again..", photos: 3 },
  { id: "e16", name: "Caribou", tour: "Honey Tour", type: "gig", venue: "brooklyn-steel", date: "2025-03-15", lineup: ["caribou"], friends: ["sam"], rating: 4, time: "21:30", price: "$55",
    review: "Can't Do Without You went on for what felt like a week and I wanted another one.", moment: "Can't Do Without You's endless build", song: "Can't Do Without You", photos: 1 },
  { id: "e17", name: "EDC Las Vegas 2025", type: "festival", venue: "lvms", date: "2025-05-16", end: "2025-05-18", lineup: ["fisher", "chris-lake", "dom-dolla", "eric-prydz", "john-summit", "-mochakk"], friends: ["leo", "jonah"], rating: 4.5, time: "01:30", price: "$449",
    review: "Kinetic Field at 4am, a fireworks show, and Eric Prydz's HOLO. Sleeping all day, dancing all night.", moment: "Prydz's HOLO hologram at 3am", song: "Opus", photos: 3 },
  { id: "e18", name: "Peggy Gou", tour: "I Hear You Tour", type: "dj_set", venue: "kraftwerk-berlin", date: "2025-06-21", lineup: ["peggy-gou"], friends: ["ines"], rating: 4, time: "00:00", price: "€45",
    review: "A concrete cathedral and Peggy grinning the whole time. Berlin felt like the right city to dance in.", moment: "Starry Night in a concrete cathedral", song: "Starry Night", photos: 2 },
  { id: "e19", name: "Tomorrowland 2025", type: "festival", venue: "de-schorre", date: "2025-07-25", end: "2025-07-27", lineup: ["swedish-house-mafia", "charlotte-de-witte", "boris-brejcha", "anyma", "-martin-garrix"], friends: ["leo", "maya"], rating: 5, time: "23:00", price: "€390",
    review: "Like walking into a fairytale someone built for ravers. SHM closing the mainstage, fireworks reflecting in the lake.", moment: "Don't You Worry Child with fireworks over the lake", song: "Don't You Worry Child", photos: 3 },
  { id: "e20", name: "Anyma: Afterlife", type: "rave", venue: "hi-ibiza", date: "2025-08-09", lineup: ["anyma", "tale-of-us"], friends: ["maya"], rating: 5, time: "01:30", price: "€90",
    review: "The visuals made the walls disappear. Tale Of Us warm-up into Anyma's Genesys. Unreal.", moment: "The giant face opening its eyes during Genesys", song: "Eternity", photos: 3 },
  { id: "e21", name: "Coldplay", tour: "Music of the Spheres", type: "concert", venue: "wembley", date: "2025-08-22", lineup: ["coldplay"], friends: ["priya", "maya"], rating: 5, time: "20:45", section: "Block 112", price: "£135",
    review: "90,000 glowing wristbands. Yellow during golden hour. I'm a cynic and I wept.", moment: "90,000 wristbands turning yellow", song: "Yellow", photos: 3 },
  { id: "e22", name: "Bonobo", tour: "Fragments Live", type: "concert", venue: "shrine", date: "2025-10-04", lineup: ["bonobo"], friends: ["jonah"], rating: 4, time: "21:00", price: "$65",
    review: "Live band, strings, the works. Kerala sounds even better at full volume.", song: "Kerala", photos: 1 },
  // 2026
  { id: "e23", name: "Lane 8", tour: "Brightest Lights Tour", type: "dj_set", venue: "knockdown", date: "2026-01-24", lineup: ["lane-8"], friends: ["sam"], rating: 4, time: "23:00", price: "$60",
    review: "No phones on the dance floor (stickered cameras). Should be the law. Everyone actually danced.", moment: "Phones taped over, everyone actually dancing", photos: 1 },
  { id: "e24", name: "Bicep", tour: "CHROMA AV", type: "concert", venue: "drumsheds", date: "2026-02-14", lineup: ["bicep"], friends: ["ines"], rating: 4.5, time: "22:15", price: "£55",
    review: "Valentine's at a warehouse with 15,000 strangers. Glue played and the whole place lit up.", moment: "Glue played on Valentine's", song: "Glue", photos: 2 },
  { id: "e25", name: "Coachella 2026", type: "festival", venue: "empire-polo", date: "2026-04-10", end: "2026-04-12", lineup: ["fred-again", "anyma", "jamie-xx", "dom-dolla", "kaytranada", "-sabrina-carpenter"], friends: ["maya", "leo", "priya"], rating: 5, time: "22:30", price: "$599",
    review: "Back in the desert with the same crew. Jamie xx's sunset set and Fred closing Sahara. Better than 2024, which I didn't think was possible.", moment: "Fred closing the Sahara tent", song: "adore u", photos: 3 },
  { id: "e26", name: "Dua Lipa", tour: "Radical Optimism Tour", type: "concert", venue: "msg", date: "2026-05-09", lineup: ["dua-lipa"], friends: ["priya"], rating: 4, time: "21:00", section: "Sec 108", price: "$140",
    review: "Pure pop perfection, zero wasted minutes. Levitating hit different live.", song: "Levitating", photos: 2 },
  { id: "e27", name: "Governors Ball 2026", type: "festival", venue: "flushing-meadows", date: "2026-06-05", end: "2026-06-07", lineup: ["arctic-monkeys", "the-1975", "khruangbin", "overmono"], friends: ["sam", "jonah"], rating: 4, time: "21:00", price: "$330",
    review: "Indie-kid me and raver me shook hands at last. 505 was a full stadium singalong.", moment: "Arctic Monkeys' 505 singalong", song: "505", photos: 2 },
  { id: "e28", name: "Calvin Harris", type: "dj_set", venue: "ushuaia", date: "2026-08-01", lineup: ["calvin-harris"], friends: ["maya", "ines"], rating: 4.5, time: "21:30", price: "€95",
    review: "Open-air hits party. Confetti, pool, Summer at sundown. No shame, only joy.", moment: "Summer at sundown by the pool", song: "Summer", photos: 3 },
  { id: "e29", name: "Circoloco", type: "rave", venue: "dc10", date: "2026-08-03", lineup: ["black-coffee"], friends: ["maya", "ines"], rating: 4.5, time: "02:00", price: "€75",
    review: "Monday at DC-10. Planes overhead, terrace heaving, Black Coffee at 4am.", moment: "A plane roaring over the terrace mid-drop", photos: 2 },
  { id: "e30", name: "RÜFÜS DU SOL", tour: "Inhale / Exhale Tour", type: "concert", venue: "gorge", date: "2026-08-15", lineup: ["rufus-du-sol"], friends: ["leo"], rating: 5, time: "20:30", section: "GA Lawn", price: "$125",
    review: "Back to the Gorge. Innerbloom at sunset, so I cried with a better view this time.", moment: "Innerbloom as the sun dropped into the canyon", song: "Innerbloom", photos: 3 },
  { id: "e31", name: "Fred again.. & Skrillex", type: "rave", venue: "barclays", date: "2026-08-28", lineup: ["fred-again", "skrillex"], friends: ["maya", "sam"], rating: 5, time: "22:30", price: "$95",
    review: "Five times now. Every Fred show is someone else's diary read aloud, and it gets me every time.", moment: "Rumble ripping through Barclays", song: "Rumble", photos: 3 },
  { id: "e32", name: "Tyler, The Creator", tour: "CHROMAKOPIA: The World Tour", type: "concert", venue: "kia-forum", date: "2026-10-17", lineup: ["tyler-the-creator"], friends: ["jonah", "sam"], rating: 4.5, time: "21:00", section: "Sec 107", price: "$150",
    review: "The production was a theatre show. St. Chroma opening with the masks. Theatrical, unhinged, perfect.", moment: "St. Chroma and the masked army", song: "St. Chroma", photos: 2 },
  // Upcoming
  { id: "u01", name: "Four Tet NYE", type: "dj_set", venue: "ally-pally", date: "2026-12-31", lineup: ["four-tet"], friends: ["ines", "maya"], status: "planned", time: "22:00", price: "£70" },
  { id: "u02", name: "Anyma: ÆDEN", type: "concert", venue: "sphere", date: "2027-01-22", lineup: ["anyma"], friends: ["maya", "leo"], status: "planned", time: "21:00", section: "Sec 202", price: "$210" },
  { id: "u03", name: "LCD Soundsystem", type: "concert", venue: "brooklyn-steel", date: "2027-03-06", lineup: ["lcd-soundsystem"], friends: ["sam"], status: "planned", time: "21:00", price: "$85" },
  { id: "u04", name: "Coachella 2027", type: "festival", venue: "empire-polo", date: "2027-04-16", end: "2027-04-18", lineup: [], friends: ["maya", "leo", "priya"], status: "planned", price: "$599" },
];

/* -------------------------------------------------------------- builders */

function ticketNo(id: string): string {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return `AS-${(h >>> 0).toString(36).toUpperCase().slice(0, 6).padEnd(6, "7")}`;
}

export function buildSeedLibrary(): Library {
  const events: MusicEvent[] = [];
  const performances: Performance[] = [];
  const attendances: Attendance[] = [];
  const reviews: Review[] = [];
  const photos: Photo[] = [];

  for (const s of EVENTS) {
    events.push({
      id: s.id,
      name: s.name,
      type: s.type,
      venueId: s.venue,
      startDate: s.date,
      endDate: s.end,
      tour: s.tour,
      hue: hashHue(s.id + s.name),
      source: "seed",
    });

    const seen: string[] = [];
    s.lineup.forEach((raw, i) => {
      const notSeen = raw.startsWith("-");
      const artistId = notSeen ? raw.slice(1) : raw;
      const pid = `p-${s.id}-${artistId}`;
      performances.push({
        id: pid,
        eventId: s.id,
        artistId,
        isHeadliner: i === 0 || s.type !== "festival",
        day: s.type === "festival" ? (i % 3) + 1 : undefined,
        startTime: i === 0 ? s.time : undefined,
        stage: s.type === "festival" ? ["Main Stage", "Sahara", "Outdoor", "Mojave"][i % 4] : undefined,
      });
      if (!notSeen) seen.push(pid);
    });

    const attId = `a-${s.id}`;
    const tags = s.status ? [] : [EVENT_TAG[s.type], ...(SEED_TAGS[s.id] ?? [])];
    const sets: Record<string, SetNote> = {};
    for (const [artistId, note] of Object.entries(SEED_SET_NOTES[s.id] ?? {})) sets[`p-${s.id}-${artistId}`] = note;
    attendances.push({
      id: attId,
      userId: "u-demo",
      eventId: s.id,
      status: s.status ?? "attended",
      performanceIds: seen,
      friendIds: s.friends,
      createdAt: s.date + "T12:00:00.000Z",
      ticket: { ticketNo: ticketNo(s.id), section: s.section, price: s.price },
      liked: !s.status && s.rating === 5,
      tags,
      sets: Object.keys(sets).length ? sets : undefined,
      coverPhotoId: PHOTO_COVERS.has(s.id) && s.photos ? `ph-${s.id}-0` : undefined,
    });

    if (!s.status) {
      reviews.push({
        id: `r-${s.id}`,
        attendanceId: attId,
        rating: s.rating,
        body: s.review,
        favouriteMoment: s.moment,
        favouriteSong: s.song,
        createdAt: s.date + "T12:00:00.000Z",
      });
      for (let i = 0; i < (s.photos ?? 0); i++) {
        // Photo covers get distinct crops of the sample contact sheet, so the top four never repeat
        const coverIdx = PHOTO_COVER_ORDER.indexOf(s.id);
        const artSeed = i === 0 && coverIdx >= 0 ? coverIdx : hashHue(s.id + i) * 7 + i;
        photos.push({ id: `ph-${s.id}-${i}`, attendanceId: attId, artSeed });
      }
    }
  }

  const bucketList: BucketListItem[] = [
    { id: "b1", artistId: "aphex-twin", addedAt: "2024-01-02", priority: 1, note: "In a field, at night, at full volume" },
    { id: "b2", artistId: "bjork", addedAt: "2023-05-11", priority: 1, note: "Cornucopia. Anywhere. Please." },
    { id: "b3", artistId: "radiohead", addedAt: "2022-09-30", priority: 2, note: "Everything In Its Right Place live" },
    { id: "b4", artistId: "lcd-soundsystem", addedAt: "2025-03-16", priority: 1, note: "Tickets booked for March 2027!" },
    { id: "b5", artistId: "massive-attack", addedAt: "2024-11-20", priority: 2 },
    { id: "b6", artistId: "kraftwerk", addedAt: "2025-06-23", priority: 3, note: "Saw the venue named after them. Not the same." },
  ];

  return {
    version: LIBRARY_VERSION,
    user: {
      id: "u-demo",
      username: DEMO_USERNAME,
      displayName: "Jane Doe",
      bio: "Chasing basslines across time zones. Will cry at a sunset set. Brooklyn based, Ibiza minded.",
      homeCity: "New York",
      pronouns: "she/her",
      joinedAt: "2022-06-01",
      isPublic: true,
      onboarded: true,
    },
    artists: SEED_ARTISTS,
    venues: SEED_VENUES,
    events,
    performances,
    attendances,
    reviews,
    photos,
    friends: SEED_FRIENDS,
    bucketList,
    favourites: ["a-e06", "a-e15", "a-e19", "a-e30"],
    lists: SEED_LISTS,
  };
}

/** Entries that use one of their photos as the cover; the rest use the generated cover. */
const PHOTO_COVER_ORDER = ["e06", "e15", "e19", "e30", "e31", "e25", "e21", "e03"];
const PHOTO_COVERS = new Set(PHOTO_COVER_ORDER);

const EVENT_TAG: Record<EventType, string> = { concert: "concert", festival: "festival", dj_set: "dj set", rave: "rave", gig: "gig" };

const SEED_TAGS: Record<string, string[]> = {
  e06: ["sunset", "camping"],
  e10: ["sunrise"],
  e11: ["ibiza"],
  e12: ["ibiza"],
  e19: ["belgium"],
  e20: ["ibiza"],
  e25: ["desert"],
  e28: ["ibiza", "sunset"],
  e29: ["ibiza"],
  e30: ["sunset"],
};

/** Per-set ratings and notes, for entries where the "Rate sets" toggle was used. */
const SEED_SET_NOTES: Record<string, Record<string, SetNote>> = {
  e19: {
    "swedish-house-mafia": { rating: 5, note: "Don't You Worry Child with fireworks over the lake." },
    "charlotte-de-witte": { rating: 4.5, note: "Relentless. Best techno of the weekend." },
    "boris-brejcha": { rating: 4 },
    anyma: { rating: 5, note: "The robots came out at midnight." },
  },
  e25: {
    "fred-again": { rating: 5, note: "Closed the Sahara tent. Everyone sang." },
    "jamie-xx": { rating: 5, note: "Sunset set, pure joy." },
    anyma: { rating: 4.5 },
    "dom-dolla": { rating: 4 },
    kaytranada: { rating: 4.5 },
  },
  e10: {
    overmono: { rating: 5, note: "4am by the sea." },
    "charli-xcx": { rating: 4.5 },
    sza: { rating: 4 },
  },
};

const SEED_LISTS: ShowList[] = [
  {
    id: "l1",
    slug: "sunset-sets-ranked",
    title: "Sunset sets, ranked",
    description: "Golden hour, big feelings, perfect endings.",
    ranked: true,
    isPublic: true,
    items: [
      { attendanceId: "a-e06", note: "The sky turned pink exactly as the first drop hit." },
      { attendanceId: "a-e30", note: "Innerbloom with a better view." },
      { attendanceId: "a-e25", note: "Jamie xx at golden hour." },
      { attendanceId: "a-e28", note: "No shame, only joy." },
      { attendanceId: "a-e09" },
    ],
    createdAt: "2026-08-20T12:00:00.000Z",
    updatedAt: "2026-08-20T12:00:00.000Z",
  },
  {
    id: "l2",
    slug: "every-ibiza-night",
    title: "Every Ibiza night",
    description: "Planes overhead, terraces heaving.",
    ranked: false,
    isPublic: true,
    items: [{ attendanceId: "a-e11" }, { attendanceId: "a-e12" }, { attendanceId: "a-e20" }, { attendanceId: "a-e28" }, { attendanceId: "a-e29" }],
    createdAt: "2026-08-05T12:00:00.000Z",
    updatedAt: "2026-08-05T12:00:00.000Z",
  },
];

/** A new person's library: their profile and nothing logged yet. */
export function emptyLibrary(): Library {
  const seed = buildSeedLibrary();
  return {
    ...seed,
    user: { ...seed.user, username: "", displayName: "", bio: "", homeCity: "", pronouns: undefined, avatarUrl: undefined, onboarded: false },
    artists: [],
    venues: [],
    events: [],
    performances: [],
    attendances: [],
    reviews: [],
    photos: [],
    friends: [],
    bucketList: [],
    favourites: [],
    lists: [],
  };
}

/** Extra catalogue entries (not attended) that can be found in Log → Search. */
export const CATALOG_EXTRA_EVENTS: SeedEvent[] = [
  { id: "c01", name: "Sónar 2026", type: "festival", venue: "parc-forum", date: "2026-06-18", end: "2026-06-20", lineup: ["bicep", "jamie-xx", "peggy-gou", "floating-points", "overmono"], friends: [] },
  { id: "c02", name: "Fred again.. — USB Ibiza", type: "dj_set", venue: "ushuaia", date: "2026-09-12", lineup: ["fred-again"], friends: [] },
  { id: "c03", name: "Afterlife: Tale Of Us", type: "rave", venue: "drumsheds", date: "2026-11-21", lineup: ["tale-of-us", "anyma"], friends: [] },
  { id: "c04", name: "Peggy Gou b2b Four Tet", type: "dj_set", venue: "brooklyn-mirage", date: "2026-09-26", lineup: ["peggy-gou", "four-tet"], friends: [] },
  { id: "c05", name: "ODESZA", tour: "Final Goodbye", type: "concert", venue: "gorge", date: "2026-09-05", lineup: ["odesza"], friends: [] },
  { id: "c06", name: "Kaytranada", tour: "Timeless Tour", type: "concert", venue: "shrine", date: "2026-11-14", lineup: ["kaytranada"], friends: [] },
  { id: "c07", name: "Charlotte de Witte presents KNTXT", type: "rave", venue: "gashouder", date: "2026-10-17", lineup: ["charlotte-de-witte", "amelie-lens"], friends: [] },
  { id: "c08", name: "Lollapalooza 2026", type: "festival", venue: "grant-park", date: "2026-07-30", end: "2026-08-02", lineup: ["sabrina-carpenter", "tyler-the-creator", "john-summit", "the-1975", "raye"], friends: [] },
  { id: "c09", name: "Coldplay", tour: "Music of the Spheres", type: "concert", venue: "wembley", date: "2025-08-23", lineup: ["coldplay"], friends: [] },
  { id: "c10", name: "Tomorrowland 2026", type: "festival", venue: "de-schorre", date: "2026-07-17", end: "2026-07-19", lineup: ["martin-garrix", "swedish-house-mafia", "anyma", "boris-brejcha", "amelie-lens"], friends: [] },
];

export function buildCatalogEvents(): { events: MusicEvent[]; performances: Performance[] } {
  const events: MusicEvent[] = [];
  const performances: Performance[] = [];
  for (const s of CATALOG_EXTRA_EVENTS) {
    events.push({ id: s.id, name: s.name, type: s.type, venueId: s.venue, startDate: s.date, endDate: s.end, tour: s.tour, hue: hashHue(s.id + s.name), source: "catalog" });
    s.lineup.forEach((artistId, i) =>
      performances.push({ id: `p-${s.id}-${artistId}`, eventId: s.id, artistId, isHeadliner: i === 0, day: s.type === "festival" ? (i % 3) + 1 : undefined }),
    );
  }
  return { events, performances };
}
