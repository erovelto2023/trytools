/**
 * The shared list of bad eating habits behind the habit tools. Each habit has
 * a short reason, one practical fix and three quick swaps. Groups show where
 * the habit most often happens.
 */

export type HabitGroupId =
  | "drinks"
  | "meals"
  | "snacks"
  | "night"
  | "mindless"
  | "workstudy"
  | "family"
  | "pregnancy"
  | "sport";

export const HABIT_GROUPS: { id: HabitGroupId; label: string; blurb: string }[] = [
  { id: "drinks", label: "Drinks", blurb: "Sweet drinks, coffee and alcohol." },
  { id: "meals", label: "Meals", blurb: "Meal timing, size and what is on the plate." },
  { id: "snacks", label: "Snacks", blurb: "Snacking between meals and treats." },
  { id: "night", label: "Late night", blurb: "Eating close to bedtime or in bed." },
  { id: "mindless", label: "Mindless eating", blurb: "Eating without noticing, from habit or mood." },
  { id: "workstudy", label: "Work and study", blurb: "Eating at a desk or grabbing food on the go." },
  { id: "family", label: "Kids and family", blurb: "Habits parents pass on at home." },
  { id: "pregnancy", label: "Pregnancy", blurb: "Eating habits during pregnancy." },
  { id: "sport", label: "Sport and training", blurb: "Eating around exercise." },
];

export type Habit = {
  id: string;
  title: string;
  group: HabitGroupId;
  /** One short sentence: why the habit is a problem. */
  why: string;
  /** One short, practical fix. */
  fix: string;
  /** Three quick swaps. */
  swaps: [string, string, string];
};

export const HABITS: Habit[] = [
  {
    id: "sugary-drinks",
    title: "Sugary drinks",
    group: "drinks",
    why: "Sweet drinks add a lot of sugar without filling you up.",
    fix: "Swap most sweet drinks for water or sparkling water.",
    swaps: ["Water with lemon", "Sparkling water", "Unsweetened tea"],
  },
  {
    id: "energy-drinks",
    title: "Energy drinks",
    group: "drinks",
    why: "They bring a lot of sugar and caffeine in a small can.",
    fix: "Keep energy drinks for rare days and drink water first.",
    swaps: ["Cold water", "Green tea", "A small coffee"],
  },
  {
    id: "too-much-coffee",
    title: "Too much coffee",
    group: "drinks",
    why: "Late coffee can spoil sleep, and poor sleep makes you hungrier.",
    fix: "Stop coffee by early afternoon.",
    swaps: ["Herbal tea", "Decaf", "Warm milk"],
  },
  {
    id: "alcohol-after-work",
    title: "Alcohol after work",
    group: "drinks",
    why: "Alcohol adds empty calories and can wake you at night.",
    fix: "Pick a few drink-free days each week.",
    swaps: ["Sparkling water and lime", "Alcohol-free beer", "Ginger tea"],
  },
  {
    id: "juice-instead-of-fruit",
    title: "Juice instead of whole fruit",
    group: "drinks",
    why: "Juice loses the fibre that slows the sugar down.",
    fix: "Eat the fruit and drink water.",
    swaps: ["A whole orange", "Apple slices", "A handful of berries"],
  },
  {
    id: "skipping-breakfast",
    title: "Skipping breakfast",
    group: "meals",
    why: "Starting the day empty can lead to big snacks later.",
    fix: "Eat something small with protein in the morning.",
    swaps: ["Yogurt and fruit", "Boiled egg and toast", "Oats"],
  },
  {
    id: "skipping-lunch",
    title: "Skipping lunch",
    group: "meals",
    why: "Long gaps make you overeat at dinner.",
    fix: "Take a real lunch break and eat a simple meal.",
    swaps: ["Sandwich and salad", "Rice and beans", "Soup and bread"],
  },
  {
    id: "eating-too-fast",
    title: "Eating too fast",
    group: "meals",
    why: "The body needs time to feel full.",
    fix: "Put the fork down between bites and take 15 minutes.",
    swaps: ["Chew slowly", "No phone at the table", "Sit down to eat"],
  },
  {
    id: "big-portions",
    title: "Very large portions",
    group: "meals",
    why: "Big plates teach the brain that a big meal is normal.",
    fix: "Use a smaller plate and wait before a second helping.",
    swaps: ["Smaller plate", "Half now, half later", "Fill half with vegetables"],
  },
  {
    id: "no-vegetables",
    title: "No vegetables with meals",
    group: "meals",
    why: "Meals low in fibre and vitamins fill you up less.",
    fix: "Add one vegetable to every main meal.",
    swaps: ["Carrot sticks", "Side salad", "Frozen peas"],
  },
  {
    id: "fast-food",
    title: "Fast food most days",
    group: "meals",
    why: "Fast food is high in salt, fat and sugar.",
    fix: "Set a limit, such as once a week.",
    swaps: ["A home burger", "A baked sandwich", "Cook extra and freeze it"],
  },
  {
    id: "late-heavy-dinner",
    title: "A heavy dinner late at night",
    group: "meals",
    why: "A big meal near bedtime can spoil sleep and cause heartburn.",
    fix: "Eat dinner at least two hours before bed.",
    swaps: ["A smaller dinner", "Soup or salad late", "An earlier dinner"],
  },
  {
    id: "irregular-meal-times",
    title: "Meals at random times",
    group: "meals",
    why: "An irregular day makes hunger hard to read.",
    fix: "Pick rough times for three meals and keep to them.",
    swaps: ["Set two alarms", "Keep a snack ready", "Plan the next meal"],
  },
  {
    id: "takeout-most-evenings",
    title: "Takeout most evenings",
    group: "meals",
    why: "Restaurant food often has more salt, oil and sugar.",
    fix: "Cook two nights a week, even a simple meal.",
    swaps: ["Simple pasta", "Omelette and salad", "A slow cooker meal"],
  },
  {
    id: "constant-snacking",
    title: "Snacking all day",
    group: "snacks",
    why: "Many small snacks add up to a big extra meal.",
    fix: "Leave three to four hours between eating.",
    swaps: ["Water first", "One planned snack", "Brush your teeth after meals"],
  },
  {
    id: "chips-and-crisps",
    title: "Chips and crisps",
    group: "snacks",
    why: "They are easy to overeat and add little goodness.",
    fix: "Buy one small bag, not a big bag for home.",
    swaps: ["Popcorn", "Roasted chickpeas", "A small handful of nuts"],
  },
  {
    id: "sweets-after-every-meal",
    title: "Sweets after every meal",
    group: "snacks",
    why: "A daily sweet treat is easy to forget and hard to stop.",
    fix: "Pick set days, or a small square.",
    swaps: ["A square of dark chocolate", "Fruit", "Sugar-free gum"],
  },
  {
    id: "biscuits-with-every-drink",
    title: "Biscuits with every drink",
    group: "snacks",
    why: "A biscuit with every cup adds up over the week.",
    fix: "Make biscuits a treat, not a pair for every drink.",
    swaps: ["Oatcakes", "A rice cake", "Take the drink without biscuits"],
  },
  {
    id: "eating-from-the-packet",
    title: "Eating straight from the packet",
    group: "snacks",
    why: "You cannot see how much you have eaten.",
    fix: "Put a portion on a plate and put the packet away.",
    swaps: ["A small bowl", "Share the bag", "Plate first"],
  },
  {
    id: "late-night-snacking",
    title: "Late-night snacking",
    group: "night",
    why: "Night snacks are often extra, on top of the whole day.",
    fix: "Brush your teeth after dinner and close the kitchen.",
    swaps: ["Herbal tea", "A small glass of milk", "Go to bed earlier"],
  },
  {
    id: "eating-in-bed",
    title: "Eating in bed",
    group: "night",
    why: "Crumbs and habits link the bed to food, not sleep.",
    fix: "Keep food in the kitchen.",
    swaps: ["Water by the bed", "Read instead", "No snacks upstairs"],
  },
  {
    id: "waking-to-eat",
    title: "Waking up at night to eat",
    group: "night",
    why: "Broken sleep can make hunger worse the next day.",
    fix: "Have a good dinner, and talk to a doctor if it keeps happening.",
    swaps: ["Protein at dinner", "Herbal tea", "Talk to a doctor"],
  },
  {
    id: "eating-when-bored",
    title: "Eating when bored",
    group: "mindless",
    why: "The food does not fix the boredom, so it repeats.",
    fix: "Wait ten minutes and do something else first.",
    swaps: ["A short walk", "Call a friend", "A glass of water"],
  },
  {
    id: "eating-when-stressed",
    title: "Eating when stressed",
    group: "mindless",
    why: "Stress makes the brain reach for fast energy.",
    fix: "Pick one non-food way to calm down and use it first.",
    swaps: ["Slow breathing", "Stretch", "Text a friend"],
  },
  {
    id: "finishing-the-plate",
    title: "Finishing the plate when full",
    group: "mindless",
    why: "Eating past full teaches you to ignore the signal.",
    fix: "Leave a bite, or take the rest home.",
    swaps: ["A smaller plate", "Box the rest", "Pause at half"],
  },
  {
    id: "eating-in-front-of-the-tv",
    title: "Eating in front of the TV",
    group: "mindless",
    why: "You stop noticing the food and keep eating.",
    fix: "Eat at the table and watch TV later.",
    swaps: ["Table only", "One plate", "Record the show"],
  },
  {
    id: "tasting-while-cooking",
    title: "Tasting while cooking",
    group: "mindless",
    why: "Small spoons add up before the meal starts.",
    fix: "Taste once, on a clean spoon.",
    swaps: ["One taste", "Chew gum while cooking", "Chew a carrot"],
  },
  {
    id: "eating-at-the-desk",
    title: "Eating at the computer or desk",
    group: "workstudy",
    why: "You eat more when your attention is on a screen.",
    fix: "Eat away from screens, even for ten minutes.",
    swaps: ["Kitchen table", "A no-phone lunch", "A short walk after"],
  },
  {
    id: "vending-machine-snacks",
    title: "Vending machine snacks",
    group: "workstudy",
    why: "Quick visits add up and are rarely filling.",
    fix: "Keep a planned snack in your bag.",
    swaps: ["Fruit in your bag", "Nuts", "Oatcakes"],
  },
  {
    id: "forcing-the-plate",
    title: "Forcing children to finish their plate",
    group: "family",
    why: "It teaches children to eat past full.",
    fix: "Offer small portions and let them say when they are done.",
    swaps: ["A small portion", "Let them stop", "Offer the food again later"],
  },
  {
    id: "sweets-as-rewards",
    title: "Using sweets as a reward or bribe",
    group: "family",
    why: "It makes sweets feel more special than other foods.",
    fix: "Reward with play, time or a sticker.",
    swaps: ["Stickers", "Extra playtime", "Let them pick the family meal"],
  },
  {
    id: "juice-for-kids",
    title: "Juice for children all day",
    group: "family",
    why: "Juice has a lot of sugar and little fibre.",
    fix: "Give water or milk, and keep juice small and rare.",
    swaps: ["Water", "Milk", "A piece of fruit"],
  },
  {
    id: "eating-for-two",
    title: "Eating for two",
    group: "pregnancy",
    why: "Most of pregnancy needs only a little extra food.",
    fix: "Eat well rather than eating more.",
    swaps: ["One extra snack", "A balanced plate", "Ask your midwife"],
  },
  {
    id: "skipping-meals-pregnancy",
    title: "Skipping meals in pregnancy",
    group: "pregnancy",
    why: "Long gaps can add nausea and tiredness.",
    fix: "Eat a few small meals through the day.",
    swaps: ["Small snacks", "Dry toast early", "Ginger tea"],
  },
  {
    id: "sugary-cravings-pregnancy",
    title: "Giving in to every sugary craving",
    group: "pregnancy",
    why: "Frequent sweet treats raise blood sugar in pregnancy.",
    fix: "Pair a sweet treat with a meal.",
    swaps: ["Fruit and yogurt", "A small square of chocolate", "Toast and nut butter"],
  },
  {
    id: "too-much-caffeine-pregnancy",
    title: "Too much caffeine in pregnancy",
    group: "pregnancy",
    why: "Caffeine reaches the baby, and too much is not safe.",
    fix: "Keep to about one or two small coffees a day.",
    swaps: ["Decaf coffee", "Herbal tea", "Warm milk"],
  },
  {
    id: "training-empty",
    title: "Training on an empty stomach",
    group: "sport",
    why: "Low fuel can make a session weak and mood low.",
    fix: "Eat a small snack with carbs before training.",
    swaps: ["Banana", "Toast with honey", "Yogurt"],
  },
  {
    id: "skipping-post-workout",
    title: "No food after training",
    group: "sport",
    why: "The body needs food to repair and refill.",
    fix: "Eat within an hour or two after training.",
    swaps: ["Chocolate milk", "Egg sandwich", "Rice and chicken"],
  },
  {
    id: "sports-drinks-at-rest",
    title: "Sports drinks when sitting still",
    group: "sport",
    why: "They are made for hard training, not the sofa.",
    fix: "Use water for normal days.",
    swaps: ["Water", "Water with squash", "Sports drink only for long sessions"],
  },
];

/** Good habits for the "good or bad?" sorter and the list comparison. */
export const GOOD_HABITS: string[] = [
  "Eating breakfast",
  "Drinking water with meals",
  "Adding a vegetable to each meal",
  "Eating slowly",
  "Sitting at a table to eat",
  "Planning meals for the week",
  "Cooking at home",
  "Eating fruit instead of sweets",
  "Stopping when full",
  "Drinking water instead of soda",
  "Eating protein with breakfast",
  "Keeping regular meal times",
  "Eating a small snack before training",
  "Eating together as a family",
  "Reading food labels",
  "Keeping a shopping list",
];

export function habitById(id: string): Habit | undefined {
  return HABITS.find((habit) => habit.id === id);
}

export function habitsByGroup(group: HabitGroupId): Habit[] {
  return HABITS.filter((habit) => habit.group === group);
}

export function groupLabel(group: HabitGroupId): string {
  return HABIT_GROUPS.find((item) => item.id === group)?.label ?? group;
}
