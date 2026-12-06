import type {
  AttributeDef,
  BookTheme,
  CategoryDefinition,
  EntityKind,
  EntitySchema,
} from "./types";

const attr = (
  key: string,
  label: string,
  short: string,
  values: string[],
  phrase: (value: string) => string
): AttributeDef => ({ key, label, short, values, phrase });

const ORDINALS = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
  "eleventh",
  "twelfth",
  "thirteenth",
  "fourteenth",
  "fifteenth",
  "sixteenth",
  "seventeenth",
  "eighteenth",
  "nineteenth",
  "twentieth",
];

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIGITS = "0123456789".split("");
const NON_ZERO_DIGITS = "123456789".split("");

const PERSON_FIRST_ROOTS = [
  "Al", "Bel", "Cor", "Dar", "El", "Fen", "Gar", "Hal", "Is", "Jor",
  "Kal", "Lor", "Mar", "Nor", "Or", "Per", "Quin", "Ros", "Sar", "Tor",
  "Ul", "Var", "Wyn", "Xan", "Yor", "Zel", "Bran", "Ced", "Dun", "Ev",
];
const PERSON_FIRST_TAILS = ["a", "an", "en", "ia", "is", "on", "or", "us", "y", "ette"];
const PERSON_LAST_ROOTS = [
  "Ash", "Black", "Briar", "Car", "Dun", "Ever", "Fair", "Fen", "Gar", "Grey",
  "Hollow", "Hol", "Kings", "Lang", "Lock", "Mar", "Mer", "North", "Oak", "Pen",
  "Raven", "Red", "Rook", "Salt", "Silver", "Stone", "Storm", "Thorn", "Vale", "West",
  "Whit", "Wild", "Winter", "Wolfe", "Wren", "Yar", "Beck", "Crane", "Dale", "Frost",
];
const PERSON_LAST_TAILS = ["field", "ford", "wood", "well", "ley", "ton", "ham", "stead", "worth", "mere"];
const PERSON_FIRST_NAMES = PERSON_FIRST_ROOTS.flatMap((root) => PERSON_FIRST_TAILS.map((tail) => `${root}${tail}`));
const PERSON_LAST_NAMES = PERSON_LAST_ROOTS.flatMap((root) => PERSON_LAST_TAILS.map((tail) => `${root}${tail}`));

const ANIMAL_REGIONS = ["Northern", "Southern", "Eastern", "Western", "Central", "Coastal", "Highland", "Lowland", "Tropical", "Polar"];
const ANIMAL_SIZES = ["Lesser", "Common", "Greater", "Giant", "Dwarf"];
const ANIMAL_COLORS = ["Amber", "Ash", "Crimson", "Emerald", "Golden", "Ivory", "Onyx", "Silver"];
const ANIMAL_NOUNS = [
  "Fox", "Lynx", "Heron", "Otter", "Badger", "Falcon", "Marten", "Ibis", "Bison", "Gecko",
  "Panda", "Tapir", "Crane", "Shrew", "Viper", "Beetle", "Moth", "Newt", "Finch", "Hare",
  "Seal", "Wolf", "Tiger", "Kite", "Adder", "Grouse", "Pika", "Quoll", "Tern", "Wombat",
];

const OBJECT_ERAS = ["18th-century", "19th-century", "1920s", "1950s", "modern", "ancient"];
const OBJECT_ORIGINS = [
  "Venetian", "London", "Parisian", "Cairo", "Kyoto", "New York", "Lisbon", "Prague", "Vienna", "Oslo",
  "Madrid", "Dublin", "Athens", "Istanbul", "Marrakesh", "Amsterdam", "Stockholm", "Warsaw", "Bruges", "Florence",
];
const OBJECT_STYLES = ["engraved", "polished", "blackened", "gilded", "carved", "inlaid", "hammered", "lacquered", "beaded", "woven"];
const OBJECT_NOUNS = [
  "dagger", "revolver", "candlestick", "letter opener", "sculpture", "pendant", "music box", "compass",
  "spyglass", "ring", "bracelet", "bell", "mask", "chess piece", "inkwell", "camera", "locket", "key",
  "mirror", "vase", "trophy", "brooch", "figurine", "clock",
];

const LOCATION_ARTICLES = ["North", "South", "East", "West"];
const LOCATION_PREFIXES = ["Upper", "Lower", "New", "Old", "Greater", "Little"];
const LOCATION_ROOTS = [
  "Ash", "Black", "Briar", "Cedar", "Crane", "Dun", "Elm", "Fen", "Gale", "Grey",
  "Harbor", "Haw", "Hollow", "Iron", "Kestrel", "Lark", "Marsh", "Mist", "Oak", "Pine",
  "Raven", "Reed", "Rook", "Salt", "Silver", "Stone", "Thorn", "Vale", "Willow", "Wren",
];
const LOCATION_SUFFIXES = ["ford", "haven", "brook", "field", "gate", "hollow", "moor", "port", "reach", "ridge", "stead", "vale", "water", "wick", "wood"];

const FOOD_ORIGINS = ["Italian", "Mexican", "Indian", "Japanese", "French", "Greek", "Thai", "Peruvian", "Moroccan", "Korean"];
const FOOD_FLAVORS = ["smoked", "honeyed", "spiced", "citrus", "herbed", "roasted", "pickled", "creamy", "peppered", "sweet"];
const FOOD_PREPARATIONS = ["baked", "fried", "grilled", "raw", "steamed", "braised", "toasted", "fermented"];
const FOOD_NOUNS = ["pear", "tart", "rice", "bread", "stew", "salad", "cake", "dumpling", "soup", "pie", "noodle", "pastry", "curry", "pudding", "flatbread", "skewer", "broth", "scone", "casserole", "wafer"];
const FOOD_FORMS = ["platter", "bowl", "plate", "basket", "board"];

function personName(index: number): string {
  const first = PERSON_FIRST_NAMES[index % PERSON_FIRST_NAMES.length];
  // Mix the surname cycle with the index so a roster shorter than the first-name
  // pool still gets varied surnames instead of one repeated family name.
  const last =
    PERSON_LAST_NAMES[
      (Math.floor(index / PERSON_FIRST_NAMES.length) + index) % PERSON_LAST_NAMES.length
    ];
  const extra = Math.floor(index / (PERSON_FIRST_NAMES.length * PERSON_LAST_NAMES.length));
  return `${first} ${last}${extra ? ` ${extra + 1}` : ""}`;
}

function animalName(index: number): string {
  const region = ANIMAL_REGIONS[index % ANIMAL_REGIONS.length];
  const size = ANIMAL_SIZES[Math.floor(index / ANIMAL_REGIONS.length) % ANIMAL_SIZES.length];
  const color = ANIMAL_COLORS[Math.floor(index / (ANIMAL_REGIONS.length * ANIMAL_SIZES.length)) % ANIMAL_COLORS.length];
  const noun = ANIMAL_NOUNS[Math.floor(index / (ANIMAL_REGIONS.length * ANIMAL_SIZES.length * ANIMAL_COLORS.length)) % ANIMAL_NOUNS.length];
  const extra = Math.floor(index / (ANIMAL_REGIONS.length * ANIMAL_SIZES.length * ANIMAL_COLORS.length * ANIMAL_NOUNS.length));
  return `${region} ${size} ${color} ${noun}${extra ? ` ${extra + 1}` : ""}`;
}

function objectName(index: number, attributes: Record<string, string>): string {
  const era = OBJECT_ERAS[index % OBJECT_ERAS.length];
  const origin = OBJECT_ORIGINS[Math.floor(index / OBJECT_ERAS.length) % OBJECT_ORIGINS.length];
  const style = OBJECT_STYLES[Math.floor(index / (OBJECT_ERAS.length * OBJECT_ORIGINS.length)) % OBJECT_STYLES.length];
  const noun = OBJECT_NOUNS[Math.floor(index / (OBJECT_ERAS.length * OBJECT_ORIGINS.length * OBJECT_STYLES.length)) % OBJECT_NOUNS.length];
  const material = attributes.material ? ` ${attributes.material}` : "";
  const extra = Math.floor(index / (OBJECT_ERAS.length * OBJECT_ORIGINS.length * OBJECT_STYLES.length * OBJECT_NOUNS.length));
  return `${era} ${origin} ${style}${material} ${noun}${extra ? ` ${extra + 1}` : ""}`;
}

function locationName(index: number): string {
  const direction = LOCATION_ARTICLES[index % LOCATION_ARTICLES.length];
  const prefix = LOCATION_PREFIXES[Math.floor(index / LOCATION_ARTICLES.length) % LOCATION_PREFIXES.length];
  const root = LOCATION_ROOTS[Math.floor(index / (LOCATION_ARTICLES.length * LOCATION_PREFIXES.length)) % LOCATION_ROOTS.length];
  const suffix = LOCATION_SUFFIXES[Math.floor(index / (LOCATION_ARTICLES.length * LOCATION_PREFIXES.length * LOCATION_ROOTS.length)) % LOCATION_SUFFIXES.length];
  const extra = Math.floor(index / (LOCATION_ARTICLES.length * LOCATION_PREFIXES.length * LOCATION_ROOTS.length * LOCATION_SUFFIXES.length));
  return `${prefix} ${direction} ${root}${suffix}${extra ? ` ${extra + 1}` : ""}`;
}

function foodName(index: number): string {
  const origin = FOOD_ORIGINS[index % FOOD_ORIGINS.length];
  const flavor = FOOD_FLAVORS[Math.floor(index / FOOD_ORIGINS.length) % FOOD_FLAVORS.length];
  const preparation = FOOD_PREPARATIONS[Math.floor(index / (FOOD_ORIGINS.length * FOOD_FLAVORS.length)) % FOOD_PREPARATIONS.length];
  const noun = FOOD_NOUNS[Math.floor(index / (FOOD_ORIGINS.length * FOOD_FLAVORS.length * FOOD_PREPARATIONS.length)) % FOOD_NOUNS.length];
  const extra = Math.floor(index / (FOOD_ORIGINS.length * FOOD_FLAVORS.length * FOOD_PREPARATIONS.length * FOOD_NOUNS.length));
  return `${origin} ${flavor} ${preparation} ${noun}${extra ? ` ${extra + 1}` : ""}`;
}

const personAttributes: AttributeDef[] = [
  attr("hair", "Hair", "H", ["black", "brown", "blonde", "red"], (v) => `has ${v} hair`),
  attr("eyes", "Eyes", "E", ["blue", "brown", "green", "hazel"], (v) => `has ${v} eyes`),
  attr("age", "Age band", "A", ["20s", "30s", "40s", "50s", "60s"], (v) => `is in their ${v}`),
  attr("height", "Height", "T", ["short", "average", "tall", "very tall"], (v) => `is ${v}`),
  attr("city", "City", "C", ["Northport", "Easton", "Westbrook", "Southgate", "Harborview", "Redmont", "Ashford", "Kingsley"], (v) => `lives in ${v}`),
  attr("occupation", "Occupation", "J", ["chef", "nurse", "teacher", "engineer", "journalist", "artist", "lawyer", "mechanic", "librarian", "pilot"], (v) => `works as a ${v}`),
  attr("birthSeason", "Birth season", "S", ["winter", "spring", "summer", "autumn"], (v) => `was born in ${v}`),
  attr("pet", "Pet", "P", ["a cat", "a dog", "a parrot", "no pet"], (v) => (v === "no pet" ? "does not keep a pet" : `keeps ${v}`)),
  attr("transport", "Transport", "R", ["bicycle", "train", "car", "motorcycle", "on foot"], (v) => (v === "on foot" ? "travels on foot" : `travels by ${v}`)),
  attr("hobby", "Hobby", "B", ["painting", "running", "chess", "gardening", "photography", "singing"], (v) => `enjoys ${v}`),
  attr("handedness", "Handedness", "D", ["left-handed", "right-handed"], (v) => `is ${v}`),
  attr("ageExact", "Exact age", "X", Array.from({ length: 58 }, (_, index) => String(index + 18)), (v) => `is ${v} years old`),
  attr("heightCm", "Height in centimetres", "Z", Array.from({ length: 28 }, (_, index) => String(150 + index * 2)), (v) => `is ${v} cm tall`),
  attr("firstInitial", "First initial", "I", LETTERS, (v) => `has a first name beginning with ${v}`),
  attr("coffee", "Coffee order", "K", ["black", "milky", "iced", "no"], (v) => (v === "no" ? "does not drink coffee" : `orders ${v} coffee`)),
  attr("music", "Music", "M", ["jazz", "rock", "classical", "pop"], (v) => `listens to ${v}`),
  attr("houseBand", "House number", "N", ["1–25", "26–50", "51–75", "76–100"], (v) => `lives at a house numbered ${v}`),
  attr("favouriteSeason", "Favourite season", "V", ["winter", "spring", "summer", "autumn"], (v) => `prefers ${v}`),
  attr("commute", "Commute", "U", ["walking", "cycling", "bus", "train", "car"], (v) => `commutes by ${v}`),
  attr("weekend", "Weekend habit", "Q", ["reading", "hiking", "cooking", "visiting markets", "restoring furniture"], (v) => `spends weekends ${v}`),
];

const animalAttributes: AttributeDef[] = [
  attr("animalClass", "Class", "C", ["mammal", "bird", "reptile", "amphibian", "fish"], (v) => `is a ${v}`),
  attr("habitat", "Habitat", "H", ["forests", "grasslands", "deserts", "wetlands", "mountains", "oceans"], (v) => `lives in ${v}`),
  attr("diet", "Diet", "D", ["herbivore", "carnivore", "omnivore", "insectivore"], (v) => `is a ${v}`),
  attr("size", "Size", "S", ["tiny", "small", "medium", "large", "enormous"], (v) => `is ${v}`),
  attr("legs", "Legs", "L", ["no legs", "two legs", "four legs", "six legs", "eight legs"], (v) => `has ${v}`),
  attr("region", "Region", "R", ["north", "south", "east", "west", "central"], (v) => `lives in the ${v}`),
  attr("color", "Colour", "B", ["black", "brown", "white", "grey", "golden", "green"], (v) => `is ${v}`),
  attr("activity", "Activity", "A", ["diurnal", "nocturnal", "crepuscular"], (v) => `is ${v}`),
  attr("tail", "Tail", "T", ["no tail", "a short tail", "a bushy tail", "a long tail"], (v) => `has ${v}`),
  attr("skin", "Covering", "K", ["fur", "feathers", "scales", "smooth skin"], (v) => `is covered in ${v}`),
  attr("temperament", "Temperament", "P", ["shy", "bold", "docile", "aggressive"], (v) => `is ${v}`),
  attr("lifespan", "Lifespan", "F", ["under 5 years", "5–10 years", "10–20 years", "over 20 years"], (v) => `lives ${v}`),
  attr("weight", "Weight", "W", ["under 1 kg", "1–10 kg", "10–100 kg", "over 100 kg"], (v) => `weighs ${v}`),
  attr("social", "Social life", "G", ["solitary", "paired", "herd-living", "colonial"], (v) => `is ${v}`),
  attr("habitatZone", "Climate zone", "Z", ["tropical", "temperate", "arid", "polar"], (v) => `lives in a ${v} zone`),
  attr("endangered", "Conservation status", "E", ["common", "vulnerable", "endangered", "critically endangered"], (v) => `is ${v}`),
  attr("call", "Call", "V", ["a whistle", "a low call", "a sharp cry", "a rattle", "silent"], (v) => `makes ${v}`),
  attr("nest", "Nest", "N", ["a burrow", "a nest", "a den", "a hollow", "no nest"], (v) => `uses ${v}`),
  attr("migration", "Migration", "U", ["migratory", "sedentary", "partly migratory"], (v) => `is ${v}`),
  attr("marking", "Marking", "Q", ["stripes", "spots", "a pale belly", "a dark mask", "no distinct marking"], (v) => `has ${v}`),
];

const objectAttributes: AttributeDef[] = [
  attr("material", "Material", "M", ["silver", "brass", "iron", "wood", "glass", "porcelain"], (v) => `is made of ${v}`),
  attr("color", "Colour", "B", ["black", "gold", "red", "blue", "green", "ivory"], (v) => `is ${v}`),
  attr("size", "Size", "S", ["pocket-sized", "hand-sized", "shoebox-sized", "large"], (v) => `is ${v}`),
  attr("weight", "Weight", "W", ["under 1 lb", "1–5 lb", "5–20 lb", "over 20 lb"], (v) => `weighs ${v}`),
  attr("era", "Era", "E", ["1700s", "1800s", "1900s", "1920s", "1950s", "modern"], (v) => `dates from the ${v}`),
  attr("origin", "Origin", "O", ["Venice", "London", "Paris", "Cairo", "Kyoto", "New York", "Lisbon", "Prague"], (v) => `comes from ${v}`),
  attr("condition", "Condition", "C", ["pristine", "good", "worn", "damaged"], (v) => `is in ${v} condition`),
  attr("purpose", "Purpose", "P", ["cutting", "hiding", "writing", "lighting", "decoration", "navigation"], (v) => `was made for ${v}`),
  attr("marking", "Marking", "K", ["a crescent mark", "a spiral mark", "an eagle mark", "initials", "a floral pattern"], (v) => `has ${v}`),
  attr("rarity", "Rarity", "R", ["common", "uncommon", "rare", "unique"], (v) => `is ${v}`),
  attr("finish", "Finish", "F", ["polished", "matte", "engraved", "painted"], (v) => `has a ${v} finish`),
  attr("length", "Length", "L", ["under 6 inches", "6–12 inches", "1–2 feet", "over 2 feet"], (v) => `is ${v} long`),
  attr("inscription", "Inscription", "I", ["a date", "a name", "a motto", "no inscription"], (v) => `carries ${v}`),
  attr("yearExact", "Exact year", "Y", Array.from({ length: 50 }, (_, index) => String(1880 + index * 3)), (v) => `was made in ${v}`),
  attr("weightExact", "Exact weight", "X", ["2 oz", "4 oz", "6 oz", "8 oz", "10 oz", "12 oz", "1 lb", "2 lb", "3 lb", "5 lb"], (v) => `weighs exactly ${v}`),
  attr("maker", "Maker", "U", ["a royal workshop", "a village smith", "an unknown maker", "a clockmaker", "a jeweller"], (v) => `was made by ${v}`),
  attr("serial", "Serial mark", "Q", ["A-12", "B-04", "C-77", "D-31", "E-58"], (v) => `carries serial mark ${v}`),
  attr("packaging", "Packaging", "G", ["a wooden box", "a velvet pouch", "a paper sleeve", "no packaging", "a leather case"], (v) => `is kept in ${v}`),
  attr("stand", "Display", "H", ["a wall mount", "a plinth", "a glass case", "a table stand", "no stand"], (v) => `is displayed on ${v}`),
  attr("label", "Label", "J", ["a museum label", "a handwritten tag", "a dealer's mark", "no label"], (v) => `carries ${v}`),
];

const locationAttributes: AttributeDef[] = [
  attr("region", "Region", "R", ["north", "south", "east", "west", "central", "coastal"], (v) => `is in the ${v} region`),
  attr("climate", "Climate", "C", ["cold", "temperate", "warm", "tropical", "arid"], (v) => `has a ${v} climate`),
  attr("population", "Population", "P", ["under 1,000", "1,000–10,000", "10,000–50,000", "50,000–100,000", "over 100,000"], (v) => `has a population of ${v}`),
  attr("terrain", "Terrain", "T", ["mountainous", "valley", "plain", "forested", "island", "marshland"], (v) => `is ${v}`),
  attr("feature", "Landmark", "F", ["a lighthouse", "a cathedral", "a market square", "a castle", "a stone bridge", "a harbour"], (v) => `is known for ${v}`),
  attr("era", "Founding era", "E", ["1600s", "1700s", "1800s", "1900s", "modern"], (v) => `was founded in the ${v}`),
  attr("nameLength", "Name length", "L", ["4–5 letters", "6–7 letters", "8–9 letters", "10+ letters"], (v) => `has a name of ${v}`),
  attr("coastal", "Coast", "O", ["coastal", "inland"], (v) => `is ${v}`),
  attr("island", "Island", "I", ["on an island", "on the mainland"], (v) => `is ${v}`),
  attr("size", "Settlement size", "S", ["village", "town", "city", "metropolis"], (v) => `is a ${v}`),
  attr("country", "Country", "N", ["Valdoria", "Lyonesse", "Bellara", "Tarsia", "Norvik"], (v) => `is in ${v}`),
  attr("temperature", "Average temperature", "H", ["below 0°C", "0–10°C", "10–20°C", "over 20°C"], (v) => `has an average temperature of ${v}`),
  attr("populationExact", "Exact population", "X", ["640", "980", "1,480", "2,360", "4,900", "8,200", "12,000", "18,400", "27,500", "41,000", "63,000", "87,000"], (v) => `has a population of exactly ${v}`),
  attr("river", "River", "V", ["a wide river", "a narrow river", "a tidal river", "no river"], (v) => `has ${v} nearby`),
  attr("road", "Road", "U", ["a coastal road", "a mountain road", "a market road", "a dead-end lane", "no main road"], (v) => `is reached by ${v}`),
  attr("language", "Language", "J", ["Valdorian", "Lyonesse", "Bellaran", "Tarsian", "Norvik"], (v) => `speaks ${v}`),
  attr("timezone", "Timezone", "Z", ["GMT-2", "GMT-1", "GMT", "GMT+1", "GMT+2"], (v) => `keeps ${v} time`),
  attr("altitude", "Altitude", "A", ["below sea level", "sea level", "hills", "highlands", "mountains"], (v) => `sits in ${v}`),
  attr("festival", "Festival", "Q", ["a lantern festival", "a harvest fair", "a music week", "a winter market", "no annual festival"], (v) => `hosts ${v}`),
  attr("founding", "Founding century", "G", ["the 12th century", "the 14th century", "the 16th century", "the 18th century", "the 20th century"], (v) => `was founded in ${v}`),
];

const foodAttributes: AttributeDef[] = [
  attr("foodType", "Dish type", "T", ["fruit", "vegetable", "grain", "dairy", "meat", "dessert"], (v) => `is a ${v}`),
  attr("flavor", "Flavour", "F", ["sweet", "sour", "salty", "bitter", "savoury"], (v) => `tastes ${v}`),
  attr("color", "Colour", "C", ["red", "green", "yellow", "brown", "white", "purple"], (v) => `is ${v}`),
  attr("texture", "Texture", "X", ["soft", "crunchy", "creamy", "chewy"], (v) => `is ${v}`),
  attr("serving", "Serving temperature", "S", ["hot", "cold", "at room temperature", "frozen"], (v) => `is served ${v}`),
  attr("origin", "Origin", "O", ["Italy", "Mexico", "India", "Japan", "France", "Greece", "Thailand", "Peru"], (v) => `comes from ${v}`),
  attr("season", "Season", "E", ["spring", "summer", "autumn", "winter", "all year"], (v) => `is in season in ${v}`),
  attr("preparation", "Preparation", "P", ["baked", "fried", "grilled", "raw", "steamed"], (v) => `is ${v}`),
  attr("allergen", "Allergen", "A", ["nuts", "dairy", "gluten", "shellfish", "no common allergens"], (v) => `contains ${v}`),
  attr("price", "Price", "R", ["budget", "moderate", "premium", "luxury"], (v) => `is ${v}`),
  attr("rarity", "Rarity", "Y", ["common", "seasonal", "rare", "exotic"], (v) => `is ${v}`),
  attr("portion", "Portion", "N", ["snack", "side", "main", "dessert"], (v) => `is served as a ${v}`),
  attr("spice", "Spice", "H", ["mild", "medium", "hot"], (v) => `is ${v}`),
  attr("mainIngredient", "Main ingredient", "I", ["rice", "wheat", "fruit", "vegetables", "meat", "seafood"], (v) => `is made with ${v}`),
  attr("priceExact", "Exact price", "Z", ["$4", "$6", "$8", "$10", "$12", "$15", "$18", "$22", "$26", "$30"], (v) => `costs exactly ${v}`),
  attr("course", "Course", "V", ["a starter", "a main", "a side", "a dessert", "a snack"], (v) => `is ${v}`),
  attr("garnish", "Garnish", "U", ["herbs", "a citrus twist", "seeds", "a cream drizzle", "no garnish"], (v) => `is finished with ${v}`),
  attr("drink", "Drink pairing", "Q", ["tea", "coffee", "cider", "water", "wine"], (v) => `is paired with ${v}`),
  attr("originRegion", "Origin region", "G", ["the coast", "the mountains", "the lowlands", "the islands", "the desert"], (v) => `comes from ${v}`),
  attr("servingSize", "Serving size", "J", ["one bite", "small", "medium", "large", "family-sized"], (v) => `is served in a ${v} portion`),
];

const numberAttributes: AttributeDef[] = Array.from({ length: 20 }, (_, index) => {
  const ordinal = ORDINALS[index];
  return attr(
    `digit${index + 1}`,
    `${ordinal[0].toUpperCase()}${ordinal.slice(1)} digit`,
    `D${index + 1}`,
    index === 0 ? NON_ZERO_DIGITS : DIGITS,
    (value) => `has ${value} as its ${ordinal} digit`
  );
});

const wordAttributes: AttributeDef[] = Array.from({ length: 20 }, (_, index) => {
  const ordinal = ORDINALS[index];
  return attr(
    `letter${index + 1}`,
    `${ordinal[0].toUpperCase()}${ordinal.slice(1)} letter`,
    `L${index + 1}`,
    LETTERS,
    (value) => `has ${value} as its ${ordinal} letter`
  );
});

export const ENTITY_SCHEMAS: Record<EntityKind, EntitySchema> = {
  person: {
    id: "person",
    label: "Person",
    noun: "person",
    attributes: personAttributes,
    rosterMode: "attributes",
    displayName: (index) => personName(index),
  },
  animal: {
    id: "animal",
    label: "Animal",
    noun: "animal",
    attributes: animalAttributes,
    rosterMode: "attributes",
    displayName: (index) => animalName(index),
  },
  object: {
    id: "object",
    label: "Object",
    noun: "object",
    attributes: objectAttributes,
    rosterMode: "attributes",
    displayName: (index, attributes) => objectName(index, attributes),
  },
  location: {
    id: "location",
    label: "Location",
    noun: "location",
    attributes: locationAttributes,
    rosterMode: "attributes",
    displayName: (index) => locationName(index),
  },
  food: {
    id: "food",
    label: "Food",
    noun: "food",
    attributes: foodAttributes,
    rosterMode: "attributes",
    displayName: (index) => foodName(index),
  },
  number: {
    id: "number",
    label: "Number",
    noun: "number",
    attributes: numberAttributes,
    rosterMode: "names",
    displayName: (_index, attributes) =>
      Object.keys(attributes)
        .filter((key) => key.startsWith("digit"))
        .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
        .map((key) => attributes[key])
        .join(""),
  },
  word: {
    id: "word",
    label: "Word",
    noun: "word",
    attributes: wordAttributes,
    rosterMode: "names",
    displayName: (_index, attributes) =>
      Object.keys(attributes)
        .filter((key) => key.startsWith("letter"))
        .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
        .map((key) => attributes[key])
        .join(""),
  },
};

const category = (id: string, name: string, subject: string, entity: EntityKind, description: string): CategoryDefinition => ({
  id,
  name,
  subject,
  entity,
  description,
});

export const CATEGORY_LIBRARY: CategoryDefinition[] = [
  category("find-killer", "Find the Killer", "The killer", "person", "A room of suspects, one guilty party."),
  category("find-victim", "Find the Victim", "The victim", "person", "Identify the person at the centre of the case."),
  category("find-weapon", "Find the Murder Weapon", "The murder weapon", "object", "One object among thousands holds the answer."),
  category("find-accomplice", "Find the Accomplice", "The accomplice", "person", "Someone helped. Identify who."),
  category("find-crime-scene", "Find the Crime Scene", "The crime scene", "location", "Locate the place the evidence points to."),
  category("find-witness", "Find the Missing Witness", "The witness", "person", "A witness has disappeared into the crowd."),
  category("find-evidence", "Find the Stolen Evidence", "The evidence", "object", "One missing exhibit breaks the case open."),
  category("find-motive", "Find the Motive", "The motive", "word", "Reconstruct the hidden reason behind the crime."),
  category("find-mastermind", "Find the Mastermind", "The mastermind", "person", "The planner is hidden among the suspects."),
  category("find-escape-vehicle", "Find the Escape Vehicle", "The escape vehicle", "object", "Trace the vehicle used to leave the scene."),
  category("find-animal", "Find the Animal", "The animal", "animal", "A rare creature is hidden in the record."),
  category("find-hidden-object", "Find the Hidden Object", "The hidden object", "object", "One ordinary object is not what it seems."),
  category("find-missing-person", "Find the Missing Person", "The missing person", "person", "A face has vanished from the files."),
  category("find-secret-agent", "Find the Secret Agent", "The secret agent", "person", "Uncover the agent operating under cover."),
  category("find-impostor", "Find the Impostor", "The impostor", "person", "One identity in the group is false."),
  category("find-treasure", "Find the Treasure", "The treasure", "object", "One cache is real; the rest are decoys."),
  category("find-artifact", "Find the Artifact", "The artifact", "object", "A lost object has resurfaced in the archive."),
  category("find-mystery-location", "Find the Mystery Location", "The mystery location", "location", "Follow the clues to the unknown place."),
  category("find-historical-figure", "Find the Historical Figure", "The historical figure", "person", "One name in the record belongs to the past."),
  category("find-secret-identity", "Find the Secret Identity", "The secret identity", "person", "The person behind the mask is in the list."),
  category("find-stolen-painting", "Find the Stolen Painting", "The stolen painting", "object", "Identify the canvas that left the gallery."),
  category("find-missing-diamond", "Find the Missing Diamond", "The missing diamond", "object", "One stone is missing from the collection."),
  category("find-counterfeit", "Find the Counterfeit Item", "The counterfeit item", "object", "One object in the collection is a fake."),
  category("find-document", "Find the Hidden Document", "The hidden document", "object", "A document is concealed among the records."),
  category("find-book", "Find the Mystery Book", "The mystery book", "object", "One volume holds the missing pages."),
  category("find-photograph", "Find the Missing Photograph", "The missing photograph", "object", "Identify the photograph taken from the file."),
  category("find-vehicle", "Find the Correct Vehicle", "The correct vehicle", "object", "One vehicle matches every witness report."),
  category("find-relic", "Find the Ancient Relic", "The ancient relic", "object", "A relic has been separated from its history."),
  category("find-lost-treasure", "Find the Lost Treasure", "The lost treasure", "object", "A legendary hoard is hidden in plain sight."),
  category("find-invention", "Find the Mystery Invention", "The mystery invention", "object", "A strange machine needs to be identified."),
  category("find-number", "Find the Correct Number", "The correct number", "number", "A code is hidden inside a sea of numbers."),
  category("find-word", "Find the Hidden Word", "The hidden word", "word", "A word has been buried in the word list."),
  category("find-date", "Find the Missing Date", "The missing date", "number", "Recover the date that completes the record."),
  category("find-sequence", "Find the Correct Sequence", "The correct sequence", "number", "One sequence follows every rule."),
  category("find-odd-one-out", "Find the Odd One Out", "The odd one out", "word", "One entry does not belong with the rest."),
  category("find-secret-code", "Find the Secret Code", "The secret code", "word", "Decode the phrase hidden in the candidates."),
  category("find-combination", "Find the Correct Combination", "The correct combination", "number", "A lock combination is waiting to be found."),
  category("find-city", "Find the Missing City", "The missing city", "location", "One city matches the scattered clues."),
  category("find-person", "Find the Mystery Person", "The mystery person", "person", "The description points to one person."),
  category("find-pattern", "Find the Hidden Pattern", "The hidden pattern", "word", "A pattern is concealed in the list."),

  // Cross-genre investigation library. Each type keeps its own answer domain:
  // people, objects, locations, animals or word-based evidence.
  category("find-kidnapper", "Find the Kidnapper", "The kidnapper", "person", "Trace the person holding the missing victim."),
  category("find-traitor", "Find the Traitor", "The traitor", "person", "One trusted ally has betrayed the operation."),
  category("find-double-agent", "Find the Double Agent", "The double agent", "person", "Two networks are being played against each other."),
  category("find-informant", "Find the Informant", "The informant", "person", "Secrets are leaving the operation through one person."),
  category("find-blackmailer", "Find the Blackmailer", "The blackmailer", "person", "Someone is turning private evidence into leverage."),
  category("find-forger", "Find the Forger", "The forger", "person", "One hand has been manufacturing convincing fakes."),
  category("find-saboteur", "Find the Saboteur", "The saboteur", "person", "The failures were deliberate. Find who caused them."),
  category("find-spy", "Find the Spy", "The spy", "person", "An operative is hiding inside the organisation."),
  category("find-liar", "Find the Liar", "The liar", "person", "One account of the night cannot be true."),
  category("find-poisoner", "Find the Poisoner", "The poisoner", "person", "Trace the person who introduced the poison."),
  category("find-fingerprint-owner", "Find the Fingerprint Owner", "The fingerprint owner", "person", "Match the print to the person who left it."),
  category("find-lost-explorer", "Find the Lost Explorer", "The lost explorer", "person", "A missing expedition member is still in the records."),

  category("find-fake-alibi", "Find the Fake Alibi", "The fake alibi", "word", "One alibi is a carefully constructed lie."),
  category("find-secret-message", "Find the Secret Message", "The secret message", "word", "Decode the message hidden in the evidence."),
  category("find-ancient-civilization", "Find the Ancient Civilization", "The ancient civilization", "word", "A forgotten culture survives only in fragments."),
  category("find-hidden-relationship", "Find the Hidden Relationship", "The hidden relationship", "word", "Two names are connected by a concealed link."),

  category("find-murder-method", "Find the Murder Method", "The murder method", "object", "Reconstruct how the crime was carried out."),
  category("find-poison", "Find the Poison", "The poison", "object", "Identify the substance used in the crime."),
  category("find-disguise", "Find the Disguise", "The disguise", "object", "One outfit was designed to hide an identity."),
  category("find-missing-manuscript", "Find the Missing Manuscript", "The missing manuscript", "object", "A lost text has vanished from the archive."),

  category("find-escape-route", "Find the Escape Route", "The escape route", "location", "Follow the trail taken by the culprit."),
  category("find-secret-meeting-place", "Find the Secret Meeting Place", "The secret meeting place", "location", "Find where the conspirators gathered."),
  category("find-hidden-room", "Find the Hidden Room", "The hidden room", "location", "A concealed space is missing from the floor plan."),
  category("find-secret-headquarters", "Find the Secret Headquarters", "The secret headquarters", "location", "Locate the centre of the hidden operation."),
  category("find-tomb", "Find the Tomb", "The tomb", "location", "The burial place is hidden among the ruins."),
  category("find-secret-passage", "Find the Secret Passage", "The secret passage", "location", "A forgotten route connects two parts of the site."),

  category("find-predator", "Find the Predator", "The predator", "animal", "Identify the hunter at the top of the food chain."),
  category("find-endangered-species", "Find the Endangered Species", "The endangered species", "animal", "One vulnerable species is the subject of the case."),
  category("find-extinct-species", "Find the Extinct Species", "The extinct species", "animal", "A species survives only in the fossil record."),
  category("find-dinosaur-species", "Find the Dinosaur Species", "The dinosaur species", "animal", "Identify the creature from the excavated evidence."),
];

export const BOOK_THEMES: BookTheme[] = [
  {
    id: "murder",
    name: "Murder mystery",
    tagline: "Five investigations, one crime, a crowd of suspects.",
    categoryIds: ["find-killer", "find-victim", "find-weapon", "find-accomplice", "find-crime-scene"],
    story: (chapterNumber, count, seed) => {
      const locations = ["Blackwood Manor", "the Holloway Hotel", "the Meridian Museum", "the Frost Estate", "the Lantern Theatre", "the Saltmarsh Observatory"];
      const detectives = ["Inspector Vale", "Detective Rowan", "Sergeant Finch", "Inspector Marlowe", "Detective Quill"];
      const place = locations[(chapterNumber - 1) % locations.length];
      const detective = detectives[(chapterNumber + seed) % detectives.length];
      return {
        title: `The Case at ${place.replace(/^the /, "")}`,
        paragraphs: [
          `At ${place}, a crime has brought the household to a standstill. ${detective} arrives to find a scene full of contradictions and far too many people with something to hide.`,
          `The official file contains ${count.toLocaleString()} possible answers for each of the five investigations. The killer, the victim, the weapon, the accomplice and the crime scene are all buried in those records.`,
          `Work through each section in order. Read every clue, strike out the candidates it eliminates, and let the evidence narrow the field to a single answer. The final answer key records the proof.`,
        ],
      };
    },
  },
  {
    id: "animal",
    name: "Animal detective",
    tagline: "Track a vanished creature through five living-world investigations.",
    categoryIds: ["find-animal", "find-wildlife-habitat", "find-food-source", "find-missing-species", "find-animal-traits"],
    story: (chapterNumber, count, seed) => {
      const places = ["the Silver Fen Sanctuary", "the Cinder Ridge Reserve", "the Blue Reed wetlands", "the Hollow Pine refuge", "the Longwater animal park", "the Northwind conservation centre"];
      const rangers = ["Ranger Wren", "Dr. Moss", "Keeper Hollis", "Field Officer Lark", "Dr. Rowan"];
      const place = places[(chapterNumber - 1) % places.length];
      const ranger = rangers[(chapterNumber + seed) % rangers.length];
      return {
        title: `The Vanishing at ${place.replace(/^the /, "")}`,
        paragraphs: [
          `A rare animal has disappeared from ${place}. The records are incomplete, the trail is cold, and ${ranger} has only the evidence left behind.`,
          `For every question there are ${count.toLocaleString()} possible entries to sift through: species, habitats, food sources and identifying traits. Somewhere in each list is the one answer that fits every clue.`,
          `Compare the evidence, cross out impossible entries and follow the surviving record. Each section has its own answer; together they reveal what happened to the animal.`,
        ],
      };
    },
  },
  {
    id: "treasure",
    name: "Treasure hunter",
    tagline: "A lost hoard, five trails, and an archive full of decoys.",
    categoryIds: ["find-treasure", "find-mystery-location", "find-artifact", "find-vehicle", "find-historical-figure"],
    story: (chapterNumber, count, seed) => {
      const places = ["the Vault of Saint Orra", "the Mariner's Archive", "the Amber Library", "the Sunken Gallery", "the Kestrel Collection", "the Old Customs House"];
      const hunters = ["Elena Marlow", "Professor Pike", "Cassian Reed", "Mara Voss", "Theo Grey"];
      const place = places[(chapterNumber - 1) % places.length];
      const hunter = hunters[(chapterNumber + seed) % hunters.length];
      return {
        title: `The Hunt Beneath ${place.replace(/^the /, "")}`,
        paragraphs: [
          `A lost treasure has surfaced in the margins of ${place}. ${hunter} has five trails to follow, but every archive is crowded with convincing fakes.`,
          `Each investigation begins with ${count.toLocaleString()} candidates. The clues are the only reliable guide through the collection, and every one of them has been checked against the complete list.`,
          `Mark off the impossible entries section by section. The final key records the surviving answers and the elimination count behind each clue.`,
        ],
      };
    },
  },
];

export function themeById(id: string): BookTheme | undefined {
  return BOOK_THEMES.find((theme) => theme.id === id);
}

/** The animal preset uses section templates that live alongside the core library. */
CATEGORY_LIBRARY.push(
  category("find-wildlife-habitat", "Find Its Habitat", "The habitat", "location", "Where does the missing creature live?"),
  category("find-food-source", "Find Its Food Source", "The food source", "food", "What does the missing creature eat?"),
  category("find-missing-species", "Find the Missing Species", "The missing species", "animal", "A species has fallen out of the record."),
  category("find-animal-traits", "Identify the Animal", "The animal", "animal", "Use the traits to identify the creature."),
);

const byId = new Map(CATEGORY_LIBRARY.map((item) => [item.id, item]));
export function categoryById(id: string): CategoryDefinition | undefined {
  return byId.get(id);
}
