/**
 * The question bank for Hustle Squares.
 *
 * Every question has four answers and one correct answer. The bank lives on the
 * server and on the client, but a room keeps only the question id, so the
 * answer never travels with the board.
 */

export type HustleCategory =
  | "Business & Finance"
  | "Tech & AI"
  | "Logic & Riddles"
  | "General Knowledge";

export type HustleQuestion = {
  id: string;
  category: HustleCategory;
  text: string;
  options: string[];
  /** The index of the right answer in options. */
  answer: number;
};

export const HUSTLE_CATEGORIES: HustleCategory[] = [
  "Business & Finance",
  "Tech & AI",
  "Logic & Riddles",
  "General Knowledge",
];

export const HUSTLE_QUESTIONS: HustleQuestion[] = [
  /* ---------------- Business & Finance ---------------- */
  {
    id: "biz-1",
    category: "Business & Finance",
    text: "What does EBITDA stand for?",
    options: [
      "Earnings Before Interest, Taxes, Depreciation and Amortization",
      "Estimated Balance In Total Assets",
      "Equity Basis In Trade And Debt",
      "Earnings By Interest, Taxes And Deposits",
    ],
    answer: 0,
  },
  {
    id: "biz-2",
    category: "Business & Finance",
    text: "You buy a share at $50 and sell it at $75. What is your return on investment?",
    options: ["25%", "50%", "75%", "33%"],
    answer: 1,
  },
  {
    id: "biz-3",
    category: "Business & Finance",
    text: "What is gross profit?",
    options: [
      "Revenue after every cost is paid",
      "Revenue minus the cost of the goods sold",
      "The cash in the bank at year end",
      "The tax owed on sales",
    ],
    answer: 1,
  },
  {
    id: "biz-4",
    category: "Business & Finance",
    text: "What does a company's burn rate measure?",
    options: [
      "How fast it spends its cash",
      "How many staff leave each year",
      "How quickly stock sells",
      "How much tax it pays",
    ],
    answer: 0,
  },
  {
    id: "biz-5",
    category: "Business & Finance",
    text: "What does KPI stand for?",
    options: ["Key Product Idea", "Key Performance Indicator", "Known Profit Index", "Keep Profit In"],
    answer: 1,
  },
  {
    id: "biz-6",
    category: "Business & Finance",
    text: "At the break-even point, what is true?",
    options: [
      "Revenue equals total costs",
      "Profit is at its highest",
      "The company has no debt",
      "Every product is sold",
    ],
    answer: 0,
  },
  {
    id: "biz-7",
    category: "Business & Finance",
    text: "In business, what is a moat?",
    options: [
      "A tax on imported goods",
      "A lasting advantage that keeps competitors away",
      "A loan from a bank",
      "A debt that must be paid this year",
    ],
    answer: 1,
  },
  {
    id: "biz-8",
    category: "Business & Finance",
    text: "What does B2B mean?",
    options: ["Back to Basics", "Business to Business", "Buyer to Banker", "Brand to Brand"],
    answer: 1,
  },
  {
    id: "biz-9",
    category: "Business & Finance",
    text: "Which of these is usually a fixed cost?",
    options: ["Office rent", "Raw materials", "Delivery fuel", "Sales packaging"],
    answer: 0,
  },
  {
    id: "biz-10",
    category: "Business & Finance",
    text: "What does CAC mean in marketing?",
    options: [
      "Customer Acquisition Cost",
      "Cost After Commission",
      "Campaign Ad Cost",
      "Client Account Charge",
    ],
    answer: 0,
  },
  {
    id: "biz-11",
    category: "Business & Finance",
    text: "What is equity in a company?",
    options: [
      "A short term loan",
      "An ownership share",
      "The value of the office furniture",
      "The yearly wage bill",
    ],
    answer: 1,
  },
  {
    id: "biz-12",
    category: "Business & Finance",
    text: "A product costs $40 and has a 25% discount. What is the new price?",
    options: ["$10", "$30", "$35", "$25"],
    answer: 1,
  },
  {
    id: "biz-13",
    category: "Business & Finance",
    text: "What is a unicorn startup?",
    options: [
      "A company that never takes funding",
      "A private company worth more than $1 billion",
      "A company with one employee",
      "A company that sells only online",
    ],
    answer: 1,
  },
  {
    id: "biz-14",
    category: "Business & Finance",
    text: "What does a profit and loss statement show?",
    options: [
      "Revenue and expenses over a period",
      "Every employee and their pay",
      "The value of the buildings",
      "Only the cash in the bank",
    ],
    answer: 0,
  },
  {
    id: "biz-15",
    category: "Business & Finance",
    text: "What is customer churn?",
    options: [
      "Customers who buy again",
      "Customers who stop paying or leave",
      "The cost of finding a customer",
      "The time to answer a support ticket",
    ],
    answer: 1,
  },

  /* ---------------- Tech & AI ---------------- */
  {
    id: "tech-1",
    category: "Tech & AI",
    text: "What does API stand for?",
    options: [
      "Application Programming Interface",
      "Automatic Program Input",
      "Applied Protocol Internet",
      "Application Process Index",
    ],
    answer: 0,
  },
  {
    id: "tech-2",
    category: "Tech & AI",
    text: "Who is the CEO of Nvidia?",
    options: ["Sam Altman", "Jensen Huang", "Satya Nadella", "Tim Cook"],
    answer: 1,
  },
  {
    id: "tech-3",
    category: "Tech & AI",
    text: "What year was the first iPhone released?",
    options: ["2005", "2007", "2009", "2010"],
    answer: 1,
  },
  {
    id: "tech-4",
    category: "Tech & AI",
    text: "What does the web error 404 mean?",
    options: ["The page was not found", "The server is down", "You need to sign in", "The request was too large"],
    answer: 0,
  },
  {
    id: "tech-5",
    category: "Tech & AI",
    text: "What does CPU stand for?",
    options: [
      "Central Processing Unit",
      "Computer Power Unit",
      "Central Program Utility",
      "Core Panel Usage",
    ],
    answer: 0,
  },
  {
    id: "tech-6",
    category: "Tech & AI",
    text: "Which of these is a database?",
    options: ["PostgreSQL", "Photoshop", "Firefox", "Figma"],
    answer: 0,
  },
  {
    id: "tech-7",
    category: "Tech & AI",
    text: "When a file is in the cloud, where is it kept?",
    options: [
      "On remote servers reached over the internet",
      "In the computer's power supply",
      "Only in the browser cache",
      "On the screen",
    ],
    answer: 0,
  },
  {
    id: "tech-8",
    category: "Tech & AI",
    text: "In the name GPT, what does the G stand for?",
    options: ["Graphic", "Generative", "General", "Global"],
    answer: 1,
  },
  {
    id: "tech-9",
    category: "Tech & AI",
    text: "What does CSS control on a web page?",
    options: ["The style and layout", "The database", "The server", "The domain name"],
    answer: 0,
  },
  {
    id: "tech-10",
    category: "Tech & AI",
    text: "What is the decimal value of the binary number 1010?",
    options: ["8", "10", "12", "20"],
    answer: 1,
  },
  {
    id: "tech-11",
    category: "Tech & AI",
    text: "What does two-factor authentication add to a password?",
    options: [
      "A second proof of who you are",
      "A longer password",
      "A second email address",
      "A faster login",
    ],
    answer: 0,
  },
  {
    id: "tech-12",
    category: "Tech & AI",
    text: "Which company makes the M series computer chip?",
    options: ["Intel", "Apple", "AMD", "Qualcomm"],
    answer: 1,
  },
  {
    id: "tech-13",
    category: "Tech & AI",
    text: "What does a VPN do?",
    options: [
      "Makes a private, encrypted connection over the internet",
      "Speeds up every web page",
      "Stores your files on the screen",
      "Blocks every advert",
    ],
    answer: 0,
  },
  {
    id: "tech-14",
    category: "Tech & AI",
    text: "What is Git used for?",
    options: ["Version control of code", "Writing songs", "Editing photos", "Buying domains"],
    answer: 0,
  },
  {
    id: "tech-15",
    category: "Tech & AI",
    text: "What does open source mean?",
    options: [
      "The source code is public and can be read and reused",
      "The app is always free of bugs",
      "The app has no owner",
      "The files are open in a browser tab",
    ],
    answer: 0,
  },

  /* ---------------- Logic & Riddles ---------------- */
  {
    id: "logic-1",
    category: "Logic & Riddles",
    text: "I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?",
    options: ["A map", "A dream", "A painting", "A story"],
    answer: 0,
  },
  {
    id: "logic-2",
    category: "Logic & Riddles",
    text: "What comes next: 2, 4, 8, 16, ?",
    options: ["20", "24", "32", "64"],
    answer: 2,
  },
  {
    id: "logic-3",
    category: "Logic & Riddles",
    text: "Five machines make five widgets in five minutes. How long do 100 machines take to make 100 widgets?",
    options: ["5 minutes", "20 minutes", "100 minutes", "1 minute"],
    answer: 0,
  },
  {
    id: "logic-4",
    category: "Logic & Riddles",
    text: "A bat and a ball cost $1.10 together. The bat costs $1 more than the ball. What does the ball cost?",
    options: ["$0.10", "$0.05", "$0.15", "$0.01"],
    answer: 1,
  },
  {
    id: "logic-5",
    category: "Logic & Riddles",
    text: "A farmer has 17 sheep. All but 9 run away. How many are left?",
    options: ["8", "9", "17", "26"],
    answer: 1,
  },
  {
    id: "logic-6",
    category: "Logic & Riddles",
    text: "What comes next: 1, 1, 2, 3, 5, 8, ?",
    options: ["11", "12", "13", "16"],
    answer: 2,
  },
  {
    id: "logic-7",
    category: "Logic & Riddles",
    text: "Which is heavier: a kilogram of feathers or a kilogram of iron?",
    options: ["The feathers", "The iron", "They weigh the same", "It depends on the weather"],
    answer: 2,
  },
  {
    id: "logic-8",
    category: "Logic & Riddles",
    text: "How many months of the year have 28 days?",
    options: ["One", "Two", "Six", "All twelve"],
    answer: 3,
  },
  {
    id: "logic-9",
    category: "Logic & Riddles",
    text: "What can you catch but never throw?",
    options: ["A cold", "A ball", "A shadow", "A coin"],
    answer: 0,
  },
  {
    id: "logic-10",
    category: "Logic & Riddles",
    text: "The more you take, the more you leave behind. What are they?",
    options: ["Footsteps", "Photos", "Coins", "Promises"],
    answer: 0,
  },
  {
    id: "logic-11",
    category: "Logic & Riddles",
    text: "What has keys but cannot open a single lock?",
    options: ["A piano", "A car", "A door", "A safe"],
    answer: 0,
  },
  {
    id: "logic-12",
    category: "Logic & Riddles",
    text: "What is half of 2 plus 2?",
    options: ["1", "2", "3", "4"],
    answer: 2,
  },
  {
    id: "logic-13",
    category: "Logic & Riddles",
    text: "At 3:15, how many degrees are between the hour hand and the minute hand?",
    options: ["0", "7.5", "15", "30"],
    answer: 1,
  },
  {
    id: "logic-14",
    category: "Logic & Riddles",
    text: "Two fathers and two sons go fishing. Each catches one fish, and they bring home three fish. How?",
    options: [
      "One fish was thrown back",
      "They are a grandfather, a father and a son",
      "One person caught two",
      "They shared a boat",
    ],
    answer: 1,
  },
  {
    id: "logic-15",
    category: "Logic & Riddles",
    text: "I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?",
    options: ["An echo", "A ghost", "A river", "A cloud"],
    answer: 0,
  },

  /* ---------------- General Knowledge ---------------- */
  {
    id: "gen-1",
    category: "General Knowledge",
    text: "What is the capital of Australia?",
    options: ["Sydney", "Melbourne", "Canberra", "Perth"],
    answer: 2,
  },
  {
    id: "gen-2",
    category: "General Knowledge",
    text: "Which is the largest ocean?",
    options: ["Atlantic", "Indian", "Arctic", "Pacific"],
    answer: 3,
  },
  {
    id: "gen-3",
    category: "General Knowledge",
    text: "Who painted the Mona Lisa?",
    options: ["Michelangelo", "Leonardo da Vinci", "Raphael", "Vincent van Gogh"],
    answer: 1,
  },
  {
    id: "gen-4",
    category: "General Knowledge",
    text: "In which year did the Second World War end?",
    options: ["1943", "1944", "1945", "1946"],
    answer: 2,
  },
  {
    id: "gen-5",
    category: "General Knowledge",
    text: "Which river runs through Egypt?",
    options: ["The Amazon", "The Nile", "The Danube", "The Volga"],
    answer: 1,
  },
  {
    id: "gen-6",
    category: "General Knowledge",
    text: "What is the currency of Japan?",
    options: ["Won", "Yuan", "Yen", "Baht"],
    answer: 2,
  },
  {
    id: "gen-7",
    category: "General Knowledge",
    text: "How many continents are there?",
    options: ["5", "6", "7", "8"],
    answer: 2,
  },
  {
    id: "gen-8",
    category: "General Knowledge",
    text: "Which planet is closest to the sun?",
    options: ["Venus", "Mercury", "Mars", "Earth"],
    answer: 1,
  },
  {
    id: "gen-9",
    category: "General Knowledge",
    text: "Who wrote Romeo and Juliet?",
    options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"],
    answer: 1,
  },
  {
    id: "gen-10",
    category: "General Knowledge",
    text: "What is the chemical symbol for gold?",
    options: ["Ag", "Au", "Go", "Gd"],
    answer: 1,
  },
  {
    id: "gen-11",
    category: "General Knowledge",
    text: "Which country has the most people?",
    options: ["China", "India", "The United States", "Indonesia"],
    answer: 1,
  },
  {
    id: "gen-12",
    category: "General Knowledge",
    text: "Which sport uses a shuttlecock?",
    options: ["Squash", "Badminton", "Tennis", "Table tennis"],
    answer: 1,
  },
  {
    id: "gen-13",
    category: "General Knowledge",
    text: "What is the tallest mountain above sea level?",
    options: ["K2", "Mount Everest", "Kangchenjunga", "Mont Blanc"],
    answer: 1,
  },
  {
    id: "gen-14",
    category: "General Knowledge",
    text: "Which is the largest hot desert?",
    options: ["Gobi", "Sahara", "Kalahari", "Atacama"],
    answer: 1,
  },
  {
    id: "gen-15",
    category: "General Knowledge",
    text: "Who was the first person to walk on the moon?",
    options: ["Yuri Gagarin", "Buzz Aldrin", "Neil Armstrong", "Michael Collins"],
    answer: 2,
  },
];

/** One question by id, or null when the id is not in the bank. */
export function hustleQuestion(id: string): HustleQuestion | null {
  return HUSTLE_QUESTIONS.find((question) => question.id === id) ?? null;
}

/** A question the room has not used yet, or any question when all are used. */
export function hustleDrawQuestion(
  used: string[],
  random: () => number = Math.random
): HustleQuestion | null {
  const fresh = HUSTLE_QUESTIONS.filter((question) => !used.includes(question.id));
  const pool = fresh.length ? fresh : HUSTLE_QUESTIONS;
  if (!pool.length) return null;
  const at = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[at];
}
