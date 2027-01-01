#!/usr/bin/env node
/**
 * Builds data/bizbox/TryTools_365_Best_Niches_PLR_2027.csv for the Business in
 * a Box PLR calendar (2027). Day 1 is unchanged. Days 2-365 are a curated list
 * of 364 niches, organized by the month themes.
 * Run: node scripts/seed-bizbox-plr-2027.mjs
 * Then: node scripts/build-bizbox-calendars.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_CSV = "data/bizbox/TryTools_365_Best_Niches_PLR_2027.csv";

const KITS = {
  s: "Sales page · Outreach DM/email · Proposal · Invoice · 15 social posts · Flyer · FAQ · Testimonial ask",
  d: "Sales page · Product mockups · 15 social posts · Email sequence · Pinterest pins · FAQ · Testimonial ask",
  p: "Sales page · Printable mockups · 15 social posts · Pinterest pins · Email sequence · FAQ · Testimonial ask",
  c: "Course outline · Lesson slides · Workbook · Sales page · 15 social posts · Email sequence · FAQ",
  l: "Flyer · Local ad copy · Booking form · Price list · 15 social posts · Follow-up script · Review request",
  k: "Channel art · Content calendar · Video scripts · 15 social posts · Email sequence · Media kit · Sponsor pitch",
  b: "Sales page · Proposal · Client intake form · Pricing sheet · 15 social posts · Email sequence · FAQ",
};

// [niche, category, who pays, tool, how they charge, kit code]
const JAN = [
  ["Side hustles for beginners", "Making Money & Side Hustles", "Beginners new to side hustles", "Business Picker Quiz + Startup Cost Calculator", "$27–$97 PLR bundle; $19/mo club; coaching $197", "s"],
  ["Budgeting for beginners", "Personal Finance & Budgeting", "People making their first monthly budget", "Budget Planner + Debt Payoff Calculator", "$27 budget pack; $19/mo club; $97 coaching", "p"],
  ["Debt payoff plans", "Personal Finance & Budgeting", "Households paying off credit card debt", "Debt Snowball Calculator + Payoff Tracker", "$17–$37 kits; $67 budget review", "d"],
  ["No-spend challenge", "Personal Finance & Budgeting", "Families cutting spending for 30 days", "No-Spend Challenge Tracker + Savings Calculator", "$7–$27 printables; $37 challenge kit", "p"],
  ["Meal planning for beginners", "Home-Based Food & Specialty Cooking", "Busy families new to meal prep", "Meal Plan Builder + Grocery Cost Calculator", "$27 meal plan pack; $9/mo menus", "d"],
  ["High-protein meal prep", "Home-Based Food & Specialty Cooking", "Gym-goers and busy workers eating more protein", "Protein Meal Planner + Portion Calculator", "$19–$37 recipe packs; coaching $97", "d"],
  ["Weight loss for beginners", "Health, Fitness & Movement", "Adults starting a gentle weight loss plan", "Calorie Planner + Habit Tracker", "$27 guide and tracker; $67 plan", "d"],
  ["Home workout plans", "Health, Fitness & Movement", "People who train at home with no gym", "Home Workout Planner + Progress Tracker", "$19–$47 programs; $29/mo membership", "d"],
  ["Walking for beginners", "Health, Fitness & Movement", "People over 40 starting daily walks", "Walking Plan Builder + Step Tracker", "$9–$27 plans; $19/mo club", "d"],
  ["Sleep better at night", "Health, Fitness & Movement", "Adults who wake up tired", "Sleep Routine Builder + Sleep Diary", "$17–$37 sleep kits; $67 coaching", "d"],
  ["Quit smoking plan", "Health, Fitness & Movement", "Smokers ready to quit for good", "Quit Plan Builder + Savings Counter", "$19 quit kit; $39/mo support", "d"],
  ["Dry January and mindful drinking", "Health, Fitness & Movement", "Adults taking a break from alcohol", "Drink Tracking Sheet + Mocktail Planner", "$9–$27 printables; $37 kit", "p"],
  ["Habit tracker printables", "Productivity & Organization", "People building new daily routines", "Habit Tracker Builder + Streak Calculator", "$7–$27 printables; $37 bundle", "p"],
  ["Home organization for beginners", "Home & Cleaning", "Busy homeowners clearing clutter", "Home Organizing Planner + Chore Chart Maker", "$19–$37 checklists; $97 consult", "p"],
  ["Declutter in 30 days", "Home & Cleaning", "Families with cluttered homes", "Declutter Checklist Builder + Donation Log", "$7–$27 challenge pack; $37 bundle", "p"],
  ["Morning routine planner", "Self-Improvement & Personal Growth", "Professionals who want calmer mornings", "Morning Routine Planner + Time Block Builder", "$9–$27 planners; $39 workshop", "p"],
  ["Goal setting for beginners", "Self-Improvement & Personal Growth", "First-time goal setters", "Goal Plan Builder + Progress Scorecard", "$17–$37 workbook; $67 review", "d"],
  ["Resume writing service", "Careers & Employment", "Job seekers who get no interview calls", "Resume Builder + ATS Keyword Scanner", "$37–$97 resumes; $47 templates", "s"],
  ["Job interview prep", "Careers & Employment", "Applicants preparing for a big interview", "Interview Prep Planner + Question Bank", "$27–$67 prep kits; $97 coaching", "d"],
  ["Career change after 40", "Careers & Employment", "People over 40 switching careers", "Career Picker Quiz + Skills Audit", "$27–$47 guides; $97–$197 coaching", "s"],
  ["LinkedIn profile optimization", "Careers & Employment", "Job seekers and freelancers on LinkedIn", "Profile Scorecard + Headline Generator", "$27 profile kit; $97 rewrite", "s"],
  ["Study skills for students", "Children's Education & Activities", "High school and college students", "Study Planner + Exam Timetable Builder", "$9–$27 printables; $37 course", "p"],
  ["Speed reading course", "Self-Improvement & Personal Growth", "Students and busy readers", "Speed Reading Timer + Reading Log", "$27 course and drills; $47 bundle", "c"],
  ["Spanish for beginners", "Language Learning", "Adults learning Spanish for travel and work", "Phrase Practice Planner + Progress Tracker", "$27 course; $9/mo club", "c"],
  ["New Year newsletter launch", "Blogging & Content Creation", "Coaches starting a paid newsletter", "Newsletter Plan Builder + Signup Box Generator", "$37 launch kit; $19/mo club", "k"],
  ["Online course launch", "Online Business & Entrepreneurship", "First-time course creators", "Course Launch Planner + Pricing Calculator", "$47–$97 launch kit; $197 coaching", "b"],
  ["Etsy shop setup", "Online Business & Entrepreneurship", "New Etsy sellers opening a first shop", "Shop Setup Checklist + Title Tag Generator", "$27–$47 seller kits; $97 setup service", "b"],
  ["Print-on-demand starter", "Making Money & Side Hustles", "Beginners selling print designs online", "Design Niche Finder + Profit Calculator", "$17–$37 kits; $67 launch coaching", "d"],
  ["Freelance writing for beginners", "Making Money & Side Hustles", "Writers landing a first paid gig", "Writing Rate Calculator + Pitch Generator", "$27 pitch pack; $47 course", "d"],
  ["Virtual assistant business", "Making Money & Side Hustles", "Stay-at-home parents starting VA work", "VA Service Planner + Rate Calculator", "$37–$67 toolkits; $19/mo club", "s"],
  ["Airbnb hosting checklist", "Online Business & Entrepreneurship", "New short-term rental hosts", "Host Setup Checklist + Revenue Calculator", "$37–$97 host kits; $197 setup help", "b"],
];

const FEB = [
  ["Dating after divorce", "Relationships, Dating & Social Skills", "Singles back on the dating scene after divorce", "Dating Profile Checker + First-Date Planner", "$19–$37 guides; $97 coaching", "s"],
  ["Dating app profile help", "Relationships, Dating & Social Skills", "Singles who get few matches online", "Dating Bio Generator + Photo Checklist", "$27 profile kit; $67 profile revamp", "s"],
  ["Relationship communication guide", "Relationships, Dating & Social Skills", "Couples who want better everyday talks", "Couples Check-in Builder + Conversation Cards", "$19–$37 kits; $47 workshop", "d"],
  ["Budget wedding planning", "Weddings, Parties & Events", "Engaged couples planning a low-cost wedding", "Wedding Budget Calculator + Vendor Tracker", "$27–$67 planning kits; $197 coaching", "d"],
  ["Wedding guest list and RSVP tracker", "Weddings, Parties & Events", "Couples tracking guests and replies", "Guest List Builder + RSVP Tracker", "$9–$27 spreadsheets; $37 bundle", "d"],
  ["Bachelorette party planner", "Weddings, Parties & Events", "Bridesmaids planning a bachelorette weekend", "Party Budget Planner + Itinerary Builder", "$17–$37 kits; $67 planning help", "d"],
  ["Valentine's date night at home", "Weddings, Parties & Events", "Couples planning a cozy night in", "Date Night Planner + Menu Card Maker", "$7–$19 printables; $27 date-night kit", "p"],
  ["Handmade wedding gifts", "Crafts & Handmade Products", "Guests and couples making personal gifts", "Gift Project Planner + Tag Maker", "$9–$27 pattern packs; $37 bundle", "p"],
  ["Engagement ring buying guide", "Weddings, Parties & Events", "Shoppers buying an engagement ring", "Ring Budget Calculator + Diamond Comparison Sheet", "$19–$37 guides; $97 shopping help", "d"],
  ["Self-love journal", "Self-Improvement & Personal Growth", "Women building a kinder inner voice", "Self-Love Journal Builder + Prompt Generator", "$17–$27 journals; $37 bundle", "p"],
  ["Galentine's party printables", "Weddings, Parties & Events", "Friends hosting a girls' night in", "Party Printable Maker + Signup Sheet", "$9–$19 printable packs; $27 bundle", "p"],
  ["Custom cake topper shop", "Crafts & Handmade Products", "Hobby bakers and party planners", "Design Preview Tool + Order Form Builder", "$19–$37 templates; $47 starter kit", "b"],
  ["Soup and stew recipes", "Home-Based Food & Specialty Cooking", "Home cooks making easy winter meals", "Recipe Card Maker + Grocery List Builder", "$9–$27 recipe packs; $37 ebook", "d"],
  ["Sourdough starter for beginners", "Home-Based Food & Specialty Cooking", "Home bakers learning sourdough", "Sourdough Schedule Planner + Recipe Scaler", "$17–$37 baking kits; $47 course", "c"],
  ["Cozy home decor ideas", "Home Décor & Interior Design", "Renters and owners making rooms feel cozy", "Room Style Planner + Mood Board Maker", "$9–$27 guides; $47 decor consult", "d"],
  ["Indoor plants for beginners", "Gardening & Plants", "New plant owners keeping houseplants alive", "Plant Care Planner + Watering Tracker", "$9–$27 care cards; $37 bundle", "p"],
  ["Candle making business", "Crafts & Handmade Products", "Makers selling homemade candles", "Candle Cost Calculator + Label Maker", "$27–$47 starter kits; $97 workshop", "c"],
  ["Handmade soap business", "Crafts & Handmade Products", "Hobby soap makers selling at markets", "Soap Recipe Scaler + Label Generator", "$27–$47 starter kits; $97 workshop", "c"],
  ["Reading journal for book lovers", "Books, Writing & Publishing", "Readers tracking their yearly book list", "Reading Tracker + Review Prompts", "$7–$17 printables; $27 bundle", "p"],
  ["Book club starter kit", "Books, Writing & Publishing", "Friends starting a neighborhood book club", "Discussion Question Maker + Meeting Planner", "$9–$27 kits; $37 bundle", "p"],
  ["Valentine's classroom printables", "Children's Education & Activities", "Teachers and parents planning class parties", "Printable Activity Maker + Class List Tracker", "$7–$19 packs; $27 bundle", "p"],
  ["Baby sleep guide", "Parenting & Family Life", "Parents of babies who wake at night", "Sleep Schedule Planner + Wake Window Calculator", "$27–$47 guides; $97 coaching", "d"],
  ["Potty training guide", "Parenting & Family Life", "Parents potty training toddlers", "Potty Training Planner + Reward Chart Maker", "$17–$37 guides; $67 coaching", "d"],
  ["Toddler feeding guide", "Parenting & Family Life", "Parents of picky toddlers", "Feeding Planner + Menu Builder", "$17–$37 guides; $47 coaching", "d"],
  ["Pregnancy planner", "Parenting & Family Life", "Expecting parents preparing for baby", "Pregnancy Tracker + Hospital Bag Checklist", "$19–$37 planners; $47 bundle", "p"],
  ["Baby budget planner", "Personal Finance & Budgeting", "New parents planning first-year costs", "Baby Cost Calculator + Budget Planner", "$17–$49 planner; $67 coaching", "d"],
  ["Tax prep checklist", "Personal Finance & Budgeting", "Freelancers and workers filing taxes", "Tax Deduction Tracker + Checklist Builder", "$19–$37 tax kits; $97 review", "d"],
  ["Bookkeeping for small business", "Business Services & B2B", "Small business owners doing their own books", "Bookkeeping Spreadsheet + Expense Tracker", "$37–$67 template kits; $197 setup", "b"],
];

const MAR = [
  ["Spring cleaning checklist", "Home & Cleaning", "Busy homeowners doing a deep clean", "Cleaning Schedule Maker + Room Checklist", "$9–$27 printables; $37 bundle", "p"],
  ["Home repair basics", "Home Improvement & DIY", "First-time homeowners fixing small problems", "Repair Cost Estimator + Project Planner", "$17–$37 guides; $47 workshop", "c"],
  ["DIY home improvement planner", "Home Improvement & DIY", "Homeowners planning a renovation", "Renovation Budget Planner + Contractor Checklist", "$27–$47 kits; $97 planning help", "d"],
  ["Garden planning for beginners", "Gardening & Plants", "New gardeners starting a first bed", "Garden Planner + Planting Calendar", "$19–$37 garden kits; $47 coaching", "d"],
  ["Raised bed garden plans", "Gardening & Plants", "Backyard gardeners building raised beds", "Raised Bed Planner + Soil Calculator", "$19–$37 plans; $47 bundle", "d"],
  ["Vegetable gardening guide", "Gardening & Plants", "Families growing their own food", "Planting Calendar + Harvest Tracker", "$17–$37 guides; $47 course", "c"],
  ["Lawn care schedule", "Gardening & Plants", "Homeowners keeping a healthy lawn", "Lawn Care Calendar + Fertilizer Calculator", "$19–$37 plans; $67 consultation", "d"],
  ["Cleaning business starter kit", "Business Services & B2B", "Cleaners starting a local cleaning business", "Cleaning Quote Calculator + Client Checklist", "$27–$67 starter kits; $197 coaching", "b"],
  ["Home office setup guide", "Productivity & Organization", "Remote workers building a home office", "Desk Setup Planner + Gear Budget Calculator", "$9–$27 guides; $37 bundle", "d"],
  ["Home staging checklist", "Home Décor & Interior Design", "Sellers preparing a home for sale", "Staging Checklist Maker + Room Scorecard", "$27–$47 guides; $97 staging consult", "s"],
  ["First-time homebuyer guide", "Real Estate & Property", "Renters preparing to buy a first home", "Mortgage Affordability Calculator + Checklist", "$27–$47 guides; $197 coaching", "d"],
  ["House flipping budget planner", "Real Estate & Property", "New investors planning a first flip", "Flip Cost Calculator + Profit Estimator", "$47–$97 toolkits; $297 coaching", "d"],
  ["Landlord rental checklist", "Real Estate & Property", "Small landlords managing tenants", "Rent Ledger + Tenant Checklist", "$27–$47 templates; $97 setup", "d"],
  ["Notary business starter", "Business Services & B2B", "People starting a mobile notary business", "Notary Fee Calculator + Client Scripts", "$37–$67 starter kits; $97 coaching", "b"],
  ["Etsy pricing calculator", "Making Money & Side Hustles", "New makers pricing their products", "Product Pricing Calculator + Profit Sheet", "$17–$37 kits; $47 course", "d"],
  ["Spring capsule wardrobe", "Fashion, Beauty & Personal Style", "Busy women simplifying their outfits", "Wardrobe Planner + Outfit Builder", "$17–$37 guides; $67 styling", "d"],
  ["Wardrobe declutter guide", "Fashion, Beauty & Personal Style", "People with crowded, messy closets", "Declutter Checklist + Resale Sheet Maker", "$9–$27 kits; $47 consult", "d"],
  ["Easter basket ideas for kids", "Parenting & Family Life", "Parents planning Easter baskets", "Basket Planner + Printable Activity Pack", "$7–$19 printables; $27 bundle", "p"],
  ["Kids chore charts", "Parenting & Family Life", "Parents teaching kids to help at home", "Chore Chart Maker + Reward Tracker", "$7–$17 printables; $27 bundle", "p"],
  ["Allergy relief planner", "Health, Fitness & Movement", "People managing spring allergies", "Symptom Diary + Pollen Calendar", "$9–$27 trackers; $37 guide", "p"],
  ["Healthy eating for beginners", "Home-Based Food & Specialty Cooking", "Families improving everyday meals", "Meal Planner + Nutrition Calculator", "$17–$37 guides; $67 coaching", "d"],
  ["Sports watch party planner", "Weddings, Parties & Events", "Hosts planning a game-day party", "Party Planner + Printable Bracket Maker", "$7–$19 printables; $27 bundle", "p"],
  ["Golf for beginners", "Outdoor Activities & Recreation", "New golfers learning the game", "Swing Practice Log + Score Tracker", "$17–$37 guides; $47 lessons bundle", "d"],
  ["Fitness for busy moms", "Health, Fitness & Movement", "Moms who have 20 minutes a day", "Short Workout Planner + Habit Tracker", "$19–$37 plans; $29/mo club", "d"],
  ["Yoga for beginners", "Health, Fitness & Movement", "New yogis starting at home", "Yoga Plan Builder + Pose Checklist", "$17–$37 guides; $19/mo club", "d"],
  ["Grocery budget plan", "Personal Finance & Budgeting", "Families cutting their grocery bills", "Grocery Budget Calculator + Price Book", "$17–$37 kits; $47 coaching", "d"],
  ["Emergency fund plan", "Personal Finance & Budgeting", "Workers building a cash cushion", "Savings Goal Calculator + Fund Tracker", "$9–$27 kits; $37 course", "d"],
  ["Side hustle tax guide", "Making Money & Side Hustles", "New freelancers filing taxes", "Tax Estimate Calculator + Deduction List", "$27–$47 guides; $97 review", "d"],
  ["Blogging for beginners", "Blogging & Content Creation", "New writers starting a blog", "Blog Launch Planner + Content Calendar", "$27–$47 guides; $97 coaching", "k"],
  ["Pinterest marketing basics", "Marketing, Sales & Advertising", "Etsy sellers and bloggers getting traffic", "Pin Planner + Board Strategy Sheet", "$27–$47 guides; $97 coaching", "d"],
  ["YouTube channel setup", "Blogging & Content Creation", "New creators starting a channel", "Channel Setup Checklist + Video Planner", "$27–$47 guides; $97 coaching", "k"],
];

const APR = [
  ["Dog training for beginners", "Pets & Animal Lovers", "New dog owners teaching basic commands", "Dog Training Plan Builder + Progress Tracker", "$27–$47 courses; $97 coaching", "c"],
  ["Cat care for beginners", "Pets & Animal Lovers", "First-time cat owners", "Cat Care Planner + Vet Cost Calculator", "$17–$37 guides; $47 consult", "d"],
  ["Dog grooming at home", "Pets & Animal Lovers", "Dog owners grooming between salon visits", "Grooming Schedule + Breed Care Planner", "$17–$37 guides; $47 kit", "d"],
  ["Pet sitting business", "Pets & Animal Lovers", "Animal lovers starting a pet sitting business", "Pet Sitting Rate Calculator + Client Forms", "$37–$67 starter kits; $97 coaching", "b"],
  ["Dog walking business", "Pets & Animal Lovers", "Side hustlers launching dog walks", "Route Planner + Price Calculator", "$27–$47 starter kits; $67 coaching", "b"],
  ["Dog-friendly travel guide", "Travel & Adventure", "Owners taking their dogs on trips", "Pet Travel Checklist + Destination Planner", "$9–$27 guides; $37 bundle", "d"],
  ["Aquarium setup for beginners", "Pets & Animal Lovers", "New fish keepers", "Tank Planner + Care Schedule Maker", "$17–$37 guides; $47 bundle", "d"],
  ["Backyard chicken keeping", "Farming & Homesteading", "Households raising chickens for eggs", "Coop Planner + Cost Calculator", "$19–$37 guides; $47 course", "c"],
  ["Composting for beginners", "Gardening & Plants", "Home gardeners reducing food waste", "Compost Planner + Rotation Tracker", "$9–$27 guides; $37 bundle", "d"],
  ["Earth Day printables for kids", "Children's Education & Activities", "Teachers and parents teaching green habits", "Activity Sheet Maker + Promise Card Maker", "$7–$17 packs; $27 bundle", "p"],
  ["Recycling and reselling guide", "Making Money & Side Hustles", "Households making money from clutter", "Item Value Checker + Resale Listing Planner", "$17–$37 guides; $47 course", "d"],
  ["Secondhand flipping starter", "Making Money & Side Hustles", "Beginner resellers sourcing at thrift stores", "Profit Calculator + Listing Description Maker", "$27–$47 starter kits; $97 coaching", "d"],
  ["Thrift store styling guide", "Fashion, Beauty & Personal Style", "Shoppers who want secondhand style", "Outfit Planner + Shopping List Builder", "$9–$27 guides; $37 bundle", "d"],
  ["Prom dress shopping planner", "Fashion, Beauty & Personal Style", "Teens and parents planning for prom", "Budget Planner + Dress Checklist", "$7–$19 printables; $27 bundle", "p"],
  ["Graduation party planner", "Weddings, Parties & Events", "Parents hosting a grad party", "Party Budget Calculator + Guest Planner", "$17–$37 kits; $47 coaching", "d"],
  ["Spring wedding checklist", "Weddings, Parties & Events", "Couples marrying in spring", "Timeline Planner + Vendor Checklist", "$19–$37 kits; $97 coaching", "d"],
  ["Spring event flyer templates", "Marketing, Sales & Advertising", "Churches and schools promoting events", "Flyer Maker + Event Budget Sheet", "$9–$27 template packs; $37 bundle", "d"],
  ["Car maintenance for beginners", "Cars & Vehicles", "New drivers and car owners", "Car Care Schedule + Repair Cost Calculator", "$9–$27 guides; $37 bundle", "d"],
  ["Cycling for beginners", "Outdoor Activities & Recreation", "Adults getting back on a bike", "Bike Fit Planner + Route Builder", "$9–$27 guides; $37 bundle", "d"],
  ["Hiking for beginners", "Outdoor Activities & Recreation", "New hikers planning first trails", "Trail Planner + Gear Checklist", "$19–$37 guides; $47 bundle", "d"],
  ["Camping for beginners", "Outdoor Activities & Recreation", "Families planning a first campout", "Camping Checklist Builder + Meal Planner", "$19–$37 guides; $47 bundle", "d"],
  ["Freshwater fishing for beginners", "Outdoor Activities & Recreation", "New anglers learning to fish", "Tackle Planner + Fishing Log", "$17–$37 guides; $47 course", "d"],
  ["Backyard bird watching", "Outdoor Activities & Recreation", "Retirees and families watching birds", "Bird Log + Yard Setup Planner", "$9–$27 guides; $37 bundle", "d"],
  ["Stargazing for beginners", "Outdoor Activities & Recreation", "Families who want to see the night sky", "Star Chart Finder + Viewing Calendar", "$9–$27 guides; $37 bundle", "d"],
  ["Earth-friendly cleaning", "Home & Cleaning", "Households switching to natural cleaners", "Cleaning Recipe Maker + Cost Calculator", "$17–$37 guides; $47 course", "d"],
  ["Solar power for homes", "Home Improvement & DIY", "Homeowners considering solar panels", "Solar Savings Calculator + Quote Sheet", "$19–$37 guides; $97 consult", "d"],
  ["Rainwater harvesting guide", "Gardening & Plants", "Gardeners who want to save water", "Tank Size Calculator + Setup Planner", "$17–$37 guides; $47 course", "d"],
  ["Nature journaling", "Crafts & Handmade Products", "Nature lovers who sketch outdoors", "Journal Page Maker + Prompt Guide", "$9–$27 guides; $37 bundle", "d"],
  ["Birdhouse building plans", "Home Improvement & DIY", "Hobbyists building backyard birdhouses", "Plan Library + Cut List Builder", "$17–$37 plans; $47 bundle", "d"],
  ["Pet photography guide", "Photography, Video & Digital Media", "Pet owners taking better photos", "Shot List Maker + Photo Planner", "$17–$37 guides; $47 course", "c"],
];

const MAY = [
  ["Mother's Day gift guide", "Parenting & Family Life", "Adults finding meaningful gifts for mom", "Gift Finder Quiz + Gift Budget Planner", "$9–$27 guides; $37 bundle", "d"],
  ["Teacher resources pack", "Homeschooling & Teaching", "Teachers saving prep time", "Worksheet Maker + Lesson Plan Builder", "$19–$47 packs; $97 bundle", "d"],
  ["Classroom management guide", "Homeschooling & Teaching", "New teachers handling class behavior", "Classroom Plan Builder + Routine Cards", "$19–$37 guides; $47 course", "c"],
  ["Teacher side hustle guide", "Making Money & Side Hustles", "Teachers earning extra income in summer", "Teacher Side Hustle Picker + Rate Calculator", "$27–$47 guides; $97 coaching", "d"],
  ["Homeschool planning", "Homeschooling & Teaching", "Parents starting home education", "Homeschool Planner + Curriculum Tracker", "$29–$49 planners; $97 coaching", "d"],
  ["Scholarship essay help", "College Students & Adult Learning", "Students applying for scholarships", "Scholarship Tracker + Essay Outline Builder", "$27–$47 kits; $97 coaching", "s"],
  ["College application planner", "College Students & Adult Learning", "High schoolers applying to college", "Application Tracker + Essay Deadline Planner", "$19–$37 planners; $97 coaching", "d"],
  ["Graduation photo cards", "Photography, Video & Digital Media", "Families making grad announcements", "Card Maker + Photo Layout Templates", "$9–$27 template packs; $37 bundle", "d"],
  ["College dorm checklist", "College Students & Adult Learning", "Incoming freshmen packing for dorm life", "Dorm Packing List + Budget Calculator", "$7–$17 printables; $27 bundle", "p"],
  ["First apartment checklist", "Home & Cleaning", "Young adults moving into a first place", "Move Planner + Starter Budget Calculator", "$17–$37 kits; $47 bundle", "p"],
  ["Cooking for beginners", "Home-Based Food & Specialty Cooking", "Young adults learning basic meals", "Menu Planner + Skill Checklist", "$17–$37 guides; $47 course", "c"],
  ["30-minute dinner recipes", "Home-Based Food & Specialty Cooking", "Busy families cooking on weeknights", "Recipe Planner + Grocery List Builder", "$17–$37 recipe packs; $47 bundle", "d"],
  ["School lunch ideas", "Home-Based Food & Specialty Cooking", "Parents packing healthy lunches", "Lunch Planner + Menu Builder", "$9–$27 printables; $37 bundle", "p"],
  ["Mental health check-in toolkit", "Health, Fitness & Movement", "Adults managing stress day to day", "Mood Tracker + Coping Plan Builder", "$17–$37 kits; $67 coaching", "d"],
  ["Stress relief journal", "Self-Improvement & Personal Growth", "Busy workers who need to wind down", "Journal Prompt Generator + Calm Plan Builder", "$9–$27 journals; $37 bundle", "p"],
  ["Nurse side hustle guide", "Making Money & Side Hustles", "Nurses earning extra income outside shifts", "Nurse Side Hustle Picker + Rate Calculator", "$27–$47 guides; $97 coaching", "d"],
  ["Caregiver planner", "Senior Citizens & Retirement", "Adults caring for aging parents", "Caregiver Planner + Medication Log", "$19–$37 planners; $67 coaching", "p"],
  ["Menopause symptom journal", "Health, Fitness & Movement", "Women over 40 tracking symptoms", "Symptom Tracker + Doctor Visit Sheet", "$17–$37 journals; $67 coaching", "p"],
  ["Postpartum recovery planner", "Parenting & Family Life", "New mothers in the first months", "Recovery Planner + Support Schedule", "$19–$37 kits; $67 coaching", "d"],
  ["Fitness for seniors", "Senior Citizens & Retirement", "Adults over 60 staying active", "Chair Workout Planner + Balance Tracker", "$17–$37 guides; $47 course", "c"],
  ["Senior travel planner", "Senior Citizens & Retirement", "Retirees planning bucket-list trips", "Trip Planner + Budget Calculator", "$19–$37 kits; $97 planning", "d"],
  ["Retirement income planner", "Senior Citizens & Retirement", "Workers planning retirement savings", "Retirement Calculator + Withdrawal Planner", "$27–$67 kits; $197 coaching", "d"],
  ["Memory book for parents", "Parenting & Family Life", "Adult children making parent keepsakes", "Memory Page Builder + Photo Layout Templates", "$17–$37 templates; $67 custom work", "d"],
  ["Family photo organizing", "Photography, Video & Digital Media", "Families with years of digital photos", "Photo Backup Planner + Album Layout Builder", "$19–$37 guides; $97 done-for-you", "d"],
  ["Subscription audit", "Personal Finance & Budgeting", "Households cutting unused subscriptions", "Subscription Tracker + Savings Calculator", "$9–$27 kits; $37 challenge", "p"],
  ["Wedding planning for busy brides", "Weddings, Parties & Events", "Brides planning while working full time", "Wedding Timeline Builder + Vendor Checklist", "$27–$47 planner; $97 coaching", "d"],
  ["Bridal shower planner", "Weddings, Parties & Events", "Friends hosting a bridal shower", "Shower Planner + Printable Games Pack", "$9–$27 packs; $47 bundle", "d"],
  ["Wedding vow writing guide", "Weddings, Parties & Events", "Couples writing personal vows", "Vow Builder + Prompt Cards", "$9–$27 guides; $47 coaching", "d"],
  ["Wedding hashtag generator", "Weddings, Parties & Events", "Couples sharing guest photos", "Hashtag Maker + Sign Builder", "$7–$17 printables; $27 bundle", "p"],
  ["DIY wedding decorations", "Weddings, Parties & Events", "Couples decorating without a florist", "Decor Planner + Cost Estimator", "$19–$37 guides; $67 coaching", "d"],
  ["Wedding day timeline", "Weddings, Parties & Events", "Couples planning the wedding day", "Timeline Maker + Vendor Contact Sheet", "$9–$27 templates; $47 bundle", "d"],
];

const JUN = [
  ["Father's Day gift guide", "Parenting & Family Life", "Adults finding gifts for dad", "Gift Finder Quiz + Gift Budget Planner", "$9–$27 guides; $37 bundle", "d"],
  ["Summer travel itinerary", "Travel & Adventure", "Families planning summer trips", "Itinerary Builder + Trip Budget Calculator", "$17–$37 kits; $47 bundle", "d"],
  ["Summer bucket list for families", "Parenting & Family Life", "Parents keeping kids busy in summer", "Bucket List Maker + Activity Planner", "$7–$19 printables; $27 bundle", "p"],
  ["Kids summer schedule", "Parenting & Family Life", "Working parents structuring summer days", "Daily Schedule Maker + Chore Chart", "$9–$19 printables; $27 bundle", "p"],
  ["Summer reading journal for kids", "Children's Education & Activities", "Parents keeping kids reading in summer", "Reading Log Maker + Reward Chart", "$7–$17 printables; $27 bundle", "p"],
  ["Family road trip planner", "Travel & Adventure", "Families driving on vacation", "Road Trip Planner + Packing Checklist", "$17–$37 kits; $47 bundle", "d"],
  ["National parks trip planner", "Travel & Adventure", "Families visiting national parks", "Park Trip Planner + Budget Calculator", "$19–$37 guides; $47 bundle", "d"],
  ["Backyard BBQ party planner", "Home-Based Food & Specialty Cooking", "Hosts planning a summer cookout", "BBQ Menu Planner + Guest List Maker", "$9–$27 kits; $37 bundle", "d"],
  ["Grilling recipes for beginners", "Home-Based Food & Specialty Cooking", "Home cooks learning to grill", "Grill Planner + Recipe Card Maker", "$17–$37 recipe packs; $47 bundle", "d"],
  ["Homemade ice cream guide", "Home-Based Food & Specialty Cooking", "Families making frozen treats", "Recipe Planner + Flavor Log", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Lemonade stand business for kids", "Children's Education & Activities", "Kids and parents running a first stand", "Profit Calculator + Sign Maker", "$7–$19 kits; $27 bundle", "p"],
  ["Kids craft ideas for summer", "Crafts & Handmade Products", "Parents and teachers finding crafts", "Craft Planner + Supply List Builder", "$9–$27 packs; $37 bundle", "d"],
  ["Swimming for beginners", "Health, Fitness & Movement", "Kids and adults learning to swim", "Swim Plan Builder + Progress Tracker", "$17–$37 guides; $47 course", "c"],
  ["Kayaking for beginners", "Outdoor Activities & Recreation", "New kayakers planning first trips", "Kayak Trip Planner + Gear Checklist", "$17–$37 guides; $47 course", "d"],
  ["Water safety for kids", "Parenting & Family Life", "Parents teaching children about water safety", "Safety Checklist Maker + Pool Rules Sign", "$7–$17 printables; $27 bundle", "p"],
  ["Personal trainer business starter", "Health, Fitness & Movement", "New trainers finding first clients", "Client Plan Builder + Pricing Calculator", "$37–$67 starter kits; $197 coaching", "b"],
  ["Strength training for beginners", "Health, Fitness & Movement", "Adults lifting weights for the first time", "Workout Plan Builder + Lift Tracker", "$19–$37 programs; $29/mo club", "d"],
  ["Running for beginners", "Health, Fitness & Movement", "New runners training for a first 5K", "Couch-to-5K Planner + Pace Calculator", "$17–$37 programs; $29/mo club", "d"],
  ["Sports nutrition guide", "Health, Fitness & Movement", "Active adults fueling their workouts", "Protein Calculator + Meal Planner", "$19–$37 guides; $47 course", "d"],
  ["Healthy snacks for kids", "Home-Based Food & Specialty Cooking", "Parents packing better snacks", "Snack Planner + Lunchbox Menu Maker", "$9–$27 guides; $37 bundle", "d"],
  ["Local business website audit", "Business Services & B2B", "Local owners with weak websites", "Website Audit Scorecard + Fix Checklist", "$37–$97 toolkits; $197 service", "b"],
  ["Lead generation for local services", "Business Services & B2B", "Plumbers, cleaners and lawn crews", "Lead List Builder + Outreach Scripts", "$47–$97 kits; $297 setup", "b"],
  ["Google Business Profile setup", "Business Services & B2B", "Local shops that are hard to find on maps", "Profile Checklist + Review Request Scripts", "$37–$67 kits; $197 setup", "b"],
  ["Freelance graphic design starter", "Making Money & Side Hustles", "Designers finding their first clients", "Design Brief Builder + Rate Calculator", "$27–$47 kits; $97 coaching", "s"],
  ["Logo design templates shop", "Print-on-Demand & Printable Products", "Designers selling logo kits", "Logo Preview Maker + Pricing Sheet", "$17–$37 template packs; $67 bundle", "d"],
  ["Canva templates shop", "Print-on-Demand & Printable Products", "Creators selling Canva templates", "Template Planner + Shop Listing Builder", "$27–$47 toolkits; $97 course", "d"],
  ["Digital planner shop", "Print-on-Demand & Printable Products", "Planners selling digital planners", "Planner Page Planner + Listing Generator", "$27–$47 kits; $97 course", "d"],
  ["Ebook cover design", "Print-on-Demand & Printable Products", "Self-publishers needing covers", "Cover Brief Builder + Mockup Templates", "$9–$27 templates; $67 design", "s"],
  ["Self-publishing for beginners", "Books, Writing & Publishing", "New authors publishing a first ebook", "Book Launch Planner + Formatting Checklist", "$29–$49 guides; $197 coaching", "d"],
  ["Audiobook narration starter", "Books, Writing & Publishing", "Voice talent and authors", "Audio Setup Checklist + Rate Calculator", "$27–$47 guides; $97 coaching", "s"],
];

const JUL = [
  ["4th of July party printables", "Weddings, Parties & Events", "Families hosting a July 4th party", "Party Printable Maker + Menu Planner", "$7–$19 packs; $27 bundle", "p"],
  ["Fireworks photography guide", "Photography, Video & Digital Media", "Hobbyists who shoot fireworks", "Camera Settings Planner + Shot List", "$9–$27 guides; $37 course", "d"],
  ["Road trip budget planner", "Travel & Adventure", "Friends and families sharing trip costs", "Gas Cost Calculator + Trip Budget Sheet", "$9–$27 kits; $37 bundle", "d"],
  ["Travel hacking for beginners", "Travel & Adventure", "Travelers using points for cheap trips", "Points Tracker + Card Comparison Sheet", "$27–$47 guides; $97 coaching", "d"],
  ["Budget travel for beginners", "Travel & Adventure", "People traveling on a small budget", "Trip Budget Calculator + Itinerary Builder", "$19–$37 guides; $47 bundle", "d"],
  ["Solo travel planner", "Travel & Adventure", "First-time solo travelers", "Safety Checklist + Itinerary Builder", "$17–$37 guides; $47 bundle", "d"],
  ["RV travel planner", "Travel & Adventure", "Retirees and families traveling by RV", "RV Trip Planner + Budget Calculator", "$19–$37 guides; $47 bundle", "d"],
  ["Cruise packing checklist", "Travel & Adventure", "First-time cruisers", "Packing Checklist + Port Day Planner", "$7–$17 printables; $27 bundle", "p"],
  ["Theme park trip planner", "Travel & Adventure", "Families visiting theme parks", "Park Day Planner + Budget Calculator", "$17–$37 kits; $47 bundle", "d"],
  ["Beach vacation packing guide", "Travel & Adventure", "Families heading to the beach", "Packing List Maker + Daily Itinerary", "$7–$17 printables; $27 bundle", "p"],
  ["Kids boredom busters", "Parenting & Family Life", "Parents who keep hearing \"I'm bored\"", "Activity Picker + Printable Pack", "$9–$19 packs; $27 bundle", "p"],
  ["Summer science experiments for kids", "Children's Education & Activities", "Parents and teachers doing easy experiments", "Experiment Planner + Supply List Maker", "$9–$27 packs; $37 bundle", "d"],
  ["Summer camp business starter", "Children's Education & Activities", "Teachers and coaches running summer camps", "Camp Planner + Enrollment Forms", "$37–$67 starter kits; $197 coaching", "b"],
  ["Selling at farmers markets", "Making Money & Side Hustles", "Home bakers and makers selling at markets", "Market Stall Planner + Price Calculator", "$27–$47 kits; $97 coaching", "d"],
  ["Garage sale planner", "Making Money & Side Hustles", "Households running a garage sale", "Pricing Guide Maker + Sign Maker", "$7–$19 kits; $27 bundle", "p"],
  ["Part-time side hustle for teens", "Making Money & Side Hustles", "Teens earning their first income", "Hustle Picker Quiz + Rate Calculator", "$9–$27 kits; $37 bundle", "d"],
  ["Babysitting business kit", "Making Money & Side Hustles", "Teens and sitters finding jobs", "Sitter Rate Calculator + Parent Info Forms", "$9–$27 kits; $37 bundle", "d"],
  ["House sitting business", "Making Money & Side Hustles", "Travelers and sitters trading home care", "House Sit Checklist + Client Forms", "$19–$37 kits; $67 coaching", "b"],
  ["Lawn mowing business", "Making Money & Side Hustles", "Teens and adults mowing lawns", "Lawn Route Planner + Quote Calculator", "$19–$37 starter kits; $67 coaching", "b"],
  ["Car detailing business", "Making Money & Side Hustles", "Auto lovers starting a detailing side business", "Detailing Package Planner + Price Calculator", "$37–$67 starter kits; $197 coaching", "b"],
  ["Home inspection checklist for buyers", "Real Estate & Property", "Home buyers checking a property", "Walkthrough Checklist Maker + Repair Estimator", "$17–$37 guides; $97 consult", "d"],
  ["Rental property calculator", "Real Estate & Property", "Small investors checking a deal", "Rental Cash Flow Calculator + Deal Analyzer", "$37–$97 kits; $197 coaching", "d"],
  ["Tiny house planning", "Home Improvement & DIY", "People considering tiny living", "Tiny House Planner + Cost Calculator", "$19–$37 guides; $97 consult", "d"],
  ["Off-grid living planner", "Sustainability & Alternative Lifestyles", "Homesteaders planning off-grid basics", "Off-Grid Planner + Power Calculator", "$19–$37 guides; $47 bundle", "d"],
  ["Homesteading for beginners", "Sustainability & Alternative Lifestyles", "Families who want a simpler lifestyle", "Homestead Planner + Skill Checklist", "$19–$37 guides; $47 course", "c"],
  ["Hobby farm planning", "Farming & Homesteading", "Families planning a small farm", "Farm Planner + Cost Calculator", "$19–$37 guides; $47 bundle", "d"],
  ["Beekeeping for beginners", "Farming & Homesteading", "New beekeepers starting a hive", "Hive Planner + Harvest Log", "$27–$47 guides; $97 course", "c"],
  ["Foraging for beginners", "Outdoor Activities & Recreation", "Nature lovers looking for wild plants", "Forage Log + Safety Checklist", "$17–$37 guides; $47 course", "d"],
  ["Drone photography guide", "Photography, Video & Digital Media", "New drone pilots taking travel shots", "Flight Planner + Shot List Maker", "$19–$37 guides; $97 course", "c"],
  ["Video editing for beginners", "Photography, Video & Digital Media", "Creators editing their first videos", "Editing Workflow Planner + Project Checklist", "$27–$47 guides; $97 course", "c"],
  ["Backyard movie night", "Parenting & Family Life", "Families hosting outdoor movie nights", "Movie Night Planner + Projector Setup Checklist", "$7–$17 kits; $27 bundle", "p"],
];

const AUG = [
  ["Back to school checklist", "Children's Education & Activities", "Parents getting kids ready for school", "School Prep Checklist + Supply Budget Calculator", "$7–$17 printables; $27 bundle", "p"],
  ["Back to school budget planner", "Personal Finance & Budgeting", "Families paying for school supplies", "School Budget Planner + Supply Cost Estimator", "$7–$27 kits; $37 bundle", "d"],
  ["Dorm room checklist", "College Students & Adult Learning", "Freshmen moving into dorms", "Dorm Planner + Shopping List Builder", "$7–$17 printables; $27 bundle", "p"],
  ["Freshman year planner", "College Students & Adult Learning", "First-year students planning their term", "Semester Planner + Study Tracker", "$17–$37 planners; $47 bundle", "p"],
  ["Study planner for students", "Children's Education & Activities", "Students organizing schoolwork", "Study Planner + Exam Timetable Builder", "$9–$27 planners; $37 bundle", "p"],
  ["Homework routine for kids", "Parenting & Family Life", "Parents building better homework habits", "Homework Planner + Reward Chart", "$7–$19 kits; $27 bundle", "p"],
  ["Morning routine for school kids", "Parenting & Family Life", "Families with chaotic school mornings", "Routine Chart Maker + Checklist Builder", "$7–$17 printables; $27 bundle", "p"],
  ["School lunchbox planner", "Home-Based Food & Specialty Cooking", "Parents packing lunches every day", "Lunchbox Menu Planner + Grocery List Builder", "$9–$27 kits; $37 bundle", "d"],
  ["Healthy after-school snacks", "Home-Based Food & Specialty Cooking", "Parents feeding hungry kids after school", "Snack Planner + Recipe Card Maker", "$9–$27 guides; $37 bundle", "d"],
  ["Teacher lesson plan templates", "Homeschooling & Teaching", "Teachers planning weekly lessons", "Lesson Plan Builder + Template Pack", "$17–$37 packs; $67 bundle", "d"],
  ["Substitute teacher kit", "Homeschooling & Teaching", "Subs walking into new classes", "Sub Plan Builder + Activity Cards", "$17–$37 kits; $47 bundle", "d"],
  ["Preschool learning at home", "Children's Education & Activities", "Parents teaching preschoolers", "Learning Plan Builder + Activity Cards", "$17–$37 guides; $47 bundle", "d"],
  ["Youth sports team budget", "Outdoor Activities & Recreation", "Coaches managing team costs", "Team Budget Calculator + Fundraiser Planner", "$9–$27 kits; $37 bundle", "d"],
  ["Fantasy football league kit", "Outdoor Activities & Recreation", "Friends running a fantasy league", "Draft Board Maker + League Rules Template", "$9–$27 kits; $37 bundle", "d"],
  ["Martial arts for kids", "Children's Education & Activities", "Parents choosing a martial art for a child", "Class Planner + Practice Tracker", "$17–$37 guides; $47 bundle", "d"],
  ["Coaching youth soccer", "Outdoor Activities & Recreation", "Parent coaches running soccer practice", "Practice Plan Builder + Drill Cards", "$19–$37 plans; $47 bundle", "d"],
  ["Notion templates shop", "Print-on-Demand & Printable Products", "Creators selling Notion dashboards", "Template Planner + Listing Generator", "$27–$47 toolkits; $97 course", "d"],
  ["Spreadsheet templates shop", "Print-on-Demand & Printable Products", "Excel and Sheets template creators", "Spreadsheet Planner + Sales Page Builder", "$27–$47 kits; $97 course", "d"],
  ["Chatbot for small business", "Artificial Intelligence", "Business owners automating customer replies", "Chatbot Planner + FAQ Builder", "$37–$97 kits; $197 setup", "b"],
  ["AI writing services for small business", "Artificial Intelligence", "Local businesses that need copy", "AI Content Planner + Brand Voice Sheet", "$27–$67 kits; $197 service", "b"],
  ["AI prompts shop", "Artificial Intelligence", "Creators selling prompt packs", "Prompt Pack Planner + Sales Page Builder", "$17–$47 packs; $97 course", "d"],
  ["Online tutoring business", "Making Money & Side Hustles", "Tutors finding students online", "Tutoring Rate Calculator + Session Planner", "$27–$47 kits; $97 coaching", "b"],
  ["Freelance proofreading", "Making Money & Side Hustles", "Book lovers offering proofreading", "Proofreading Rate Calculator + Service Checklist", "$19–$47 guides; $97 coaching", "s"],
  ["Survey and research panel side hustle", "Making Money & Side Hustles", "People earning from paid surveys", "Survey Tracker + Earnings Calculator", "$9–$27 guides; $37 bundle", "d"],
  ["User testing side hustle", "Making Money & Side Hustles", "People testing apps and websites", "Test Plan Checklist + Earnings Tracker", "$9–$27 guides; $37 bundle", "d"],
  ["Tax prep for freelancers", "Personal Finance & Budgeting", "Freelancers preparing for tax season", "Quarterly Tax Calculator + Deduction Tracker", "$27–$47 guides; $97 review", "d"],
  ["Credit repair for beginners", "Personal Finance & Budgeting", "People fixing their credit score", "Credit Score Planner + Dispute Letter Maker", "$27–$47 guides; $97 coaching", "d"],
  ["Couponing for beginners", "Personal Finance & Budgeting", "Households cutting their grocery bills", "Coupon Planner + Savings Tracker", "$9–$27 guides; $37 bundle", "d"],
  ["Grocery price book", "Personal Finance & Budgeting", "Shoppers tracking the best grocery prices", "Price Book Builder + Store Comparison Sheet", "$9–$27 kits; $37 bundle", "p"],
  ["Meal prep for school weeks", "Home-Based Food & Specialty Cooking", "Busy parents prepping weekly meals", "Meal Prep Planner + Grocery List Builder", "$17–$37 kits; $47 bundle", "d"],
  ["End of summer photo book", "Photography, Video & Digital Media", "Families making a summer album", "Photo Book Planner + Layout Templates", "$17–$37 templates; $67 done-for-you", "d"],
];

const SEP = [
  ["Fall capsule wardrobe", "Fashion, Beauty & Personal Style", "Women planning fall outfits", "Outfit Planner + Shopping List Builder", "$17–$37 guides; $67 styling", "d"],
  ["Fall home decor guide", "Home Décor & Interior Design", "Homeowners adding cozy fall touches", "Room Mood Board Maker + Decor Budget Planner", "$9–$27 guides; $47 consult", "d"],
  ["Pumpkin decorating ideas", "Crafts & Handmade Products", "Families and hosts decorating pumpkins", "Project Planner + Pattern Pack", "$7–$19 idea packs; $27 bundle", "p"],
  ["Apple picking and canning guide", "Home-Based Food & Specialty Cooking", "Home cooks preserving the fall harvest", "Canning Planner + Recipe Card Maker", "$17–$37 guides; $47 course", "c"],
  ["Soup season recipe pack", "Home-Based Food & Specialty Cooking", "Home cooks making cozy soups", "Soup Recipe Planner + Grocery List Builder", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Slow cooker recipes", "Home-Based Food & Specialty Cooking", "Busy families cooking in a slow cooker", "Slow Cooker Meal Planner + Grocery Cost Calculator", "$17–$37 recipe packs; $47 bundle", "d"],
  ["Football watch party planner", "Weddings, Parties & Events", "Hosts planning game-day parties", "Party Planner + Printable Games Pack", "$9–$27 kits; $37 bundle", "d"],
  ["Tailgating recipes guide", "Home-Based Food & Specialty Cooking", "Sports fans feeding a crowd", "Tailgate Menu Planner + Recipe Card Maker", "$9–$27 packs; $37 bundle", "d"],
  ["Fall photography guide", "Photography, Video & Digital Media", "Hobbyists shooting autumn colors", "Photo Route Planner + Camera Settings Sheet", "$9–$27 guides; $37 course", "d"],
  ["Halloween costume ideas for kids", "Parenting & Family Life", "Parents planning kids' costumes", "Costume Planner + Budget Calculator", "$9–$19 idea packs; $27 bundle", "p"],
  ["DIY Halloween decorations", "Crafts & Handmade Products", "Families decorating on a budget", "Project Planner + Supply List Maker", "$7–$19 guides; $27 bundle", "d"],
  ["Halloween printables for parties", "Weddings, Parties & Events", "Hosts and teachers planning games", "Printable Maker + Game Pack", "$7–$17 packs; $27 bundle", "p"],
  ["Fall festival vendor kit", "Making Money & Side Hustles", "Makers selling at fall festivals", "Booth Planner + Price Calculator", "$27–$47 kits; $97 coaching", "b"],
  ["Back-to-routine reset", "Productivity & Organization", "Adults resetting routines after summer", "Routine Planner + Time Block Builder", "$9–$27 planners; $37 bundle", "p"],
  ["Deep cleaning for fall", "Home & Cleaning", "Homeowners refreshing a home before winter", "Cleaning Calendar + Checklist Maker", "$9–$27 kits; $37 bundle", "p"],
  ["Home maintenance calendar", "Home Improvement & DIY", "Homeowners keeping up with repairs", "Maintenance Schedule + Cost Planner", "$17–$37 kits; $47 bundle", "d"],
  ["Weatherproofing your home", "Home Improvement & DIY", "Homeowners getting ready for winter", "Winter Prep Checklist + Cost Estimator", "$17–$37 guides; $47 bundle", "d"],
  ["Woodworking plans for beginners", "Crafts & Handmade Products", "Hobbyists making simple furniture", "Project Plan Builder + Cut List Maker", "$17–$37 plans; $47 bundle", "d"],
  ["Knitting for beginners", "Crafts & Handmade Products", "New knitters starting their first project", "Pattern Planner + Progress Tracker", "$9–$27 patterns; $37 bundle", "d"],
  ["Crochet patterns shop", "Crafts & Handmade Products", "Crafters selling crochet patterns", "Pattern Planner + Listing Description Maker", "$17–$37 pattern packs; $47 course", "d"],
  ["Embroidery kit business", "Crafts & Handmade Products", "Makers selling embroidery kits", "Kit Cost Calculator + Pattern Planner", "$17–$37 starter kits; $47 bundle", "d"],
  ["Journaling for beginners", "Self-Improvement & Personal Growth", "People starting a daily journal", "Journal Prompt Generator + Habit Tracker", "$9–$27 journals; $37 bundle", "p"],
  ["Digital journal shop", "Print-on-Demand & Printable Products", "Creators selling digital journals", "Journal Page Planner + Listing Generator", "$17–$37 kits; $67 course", "d"],
  ["Affirmation cards shop", "Self-Improvement & Personal Growth", "Coaches selling affirmation decks", "Card Maker + Print Order Planner", "$17–$37 kits; $67 bundle", "d"],
  ["Meditation for beginners", "Self-Improvement & Personal Growth", "Busy adults starting meditation", "Meditation Timer Planner + Habit Tracker", "$9–$27 guides; $37 course", "d"],
  ["Pilates at home", "Health, Fitness & Movement", "Adults doing mat Pilates", "Pilates Plan Builder + Progress Tracker", "$17–$37 programs; $29/mo club", "d"],
  ["Fall fitness challenge", "Health, Fitness & Movement", "People restarting workouts in fall", "Challenge Planner + Habit Tracker", "$9–$27 kits; $37 bundle", "p"],
  ["Budget reset for fall", "Personal Finance & Budgeting", "Households redoing their monthly budget", "Monthly Budget Builder + Bill Tracker", "$9–$27 kits; $37 bundle", "d"],
  ["Christmas savings challenge", "Personal Finance & Budgeting", "Families saving ahead for gifts", "Savings Challenge Tracker + Gift Budget Planner", "$7–$17 printables; $27 bundle", "p"],
  ["Holiday prep planner", "Productivity & Organization", "Early birds planning December", "Holiday Planner + Gift List Builder", "$17–$37 planners; $47 bundle", "p"],
];

const OCT = [
  ["Halloween party planner", "Weddings, Parties & Events", "Adults hosting a Halloween party", "Party Planner + Printable Games and Signs", "$9–$27 kits; $37 bundle", "d"],
  ["Halloween costumes for adults", "Fashion, Beauty & Personal Style", "Adults planning easy costumes", "Costume Picker Quiz + DIY Checklist", "$7–$19 idea packs; $27 bundle", "p"],
  ["Face painting for parties", "Crafts & Handmade Products", "Local artists and parents", "Design Planner + Booking Form Builder", "$17–$37 guides; $97 workshop", "l"],
  ["Halloween cake and treat recipes", "Home-Based Food & Specialty Cooking", "Home bakers making spooky treats", "Recipe Planner + Printable Labels", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Halloween STEM activities for kids", "Children's Education & Activities", "Teachers and parents doing fun science", "Activity Planner + Supply List Maker", "$9–$27 packs; $37 bundle", "d"],
  ["Halloween class party kit", "Children's Education & Activities", "Room parents planning class parties", "Party Plan Builder + Game Cards Maker", "$7–$19 kits; $27 bundle", "p"],
  ["Creative writing prompts for kids", "Children's Education & Activities", "Parents and teachers getting kids writing", "Prompt Generator + Story Page Maker", "$7–$19 packs; $27 bundle", "p"],
  ["Movie night theme kit", "Parenting & Family Life", "Families planning cozy movie nights", "Movie Picker + Printable Snack Menu", "$7–$17 kits; $27 bundle", "p"],
  ["Fall festival booth kit", "Making Money & Side Hustles", "Craft vendors at autumn markets", "Booth Planner + Price Calculator", "$27–$47 kits; $97 coaching", "b"],
  ["Pumpkin carving stencils shop", "Crafts & Handmade Products", "Makers selling stencil designs", "Stencil Maker + Listing Generator", "$9–$27 packs; $37 bundle", "d"],
  ["Crochet amigurumi patterns", "Crafts & Handmade Products", "Crafters selling cute crochet kits", "Pattern Planner + Kit Cost Calculator", "$17–$37 pattern packs; $47 course", "d"],
  ["T-shirt printing side hustle", "Making Money & Side Hustles", "Print sellers making custom shirts", "Design Planner + Profit Calculator", "$27–$47 kits; $97 coaching", "d"],
  ["Etsy SEO guide", "Marketing, Sales & Advertising", "Etsy sellers who need more traffic", "Keyword Finder + Listing Optimizer", "$27–$47 guides; $97 audit", "d"],
  ["Small Business Saturday prep", "Marketing, Sales & Advertising", "Local shop owners getting ready for holidays", "Holiday Marketing Planner + Flyer Maker", "$19–$37 kits; $97 coaching", "b"],
  ["Email list building for creators", "Marketing, Sales & Advertising", "Bloggers starting an email list", "Lead Magnet Planner + Welcome Email Builder", "$27–$47 kits; $97 coaching", "d"],
  ["Digital product launch planner", "Online Business & Entrepreneurship", "Creators launching a first product", "Launch Planner + Sales Page Builder", "$27–$47 kits; $97 coaching", "b"],
  ["Sales funnel planner", "Online Business & Entrepreneurship", "Coaches selling from a simple funnel", "Funnel Map Builder + Email Sequence Planner", "$37–$67 kits; $197 coaching", "b"],
  ["Customer survey toolkit", "Business Services & B2B", "Owners asking customers the right questions", "Survey Builder + Feedback Tracker", "$19–$37 kits; $67 coaching", "b"],
  ["Pricing strategy guide", "Business Services & B2B", "Service owners setting their prices", "Pricing Calculator + Package Builder", "$27–$47 guides; $97 coaching", "b"],
  ["Debt-free Christmas", "Personal Finance & Budgeting", "Families paying cash for Christmas", "Holiday Budget Planner + Savings Tracker", "$9–$27 kits; $37 bundle", "p"],
  ["Holiday budget planner", "Personal Finance & Budgeting", "Households setting a gift budget", "Gift Budget Calculator + Spending Tracker", "$9–$27 kits; $37 bundle", "d"],
  ["Christmas card list planner", "Productivity & Organization", "Families organizing cards and gifts", "Address Book Builder + Gift List Tracker", "$7–$17 printables; $27 bundle", "p"],
  ["Podcast launch planner", "Blogging & Content Creation", "Beginners starting a podcast", "Podcast Plan Builder + Episode Planner", "$27–$47 kits; $97 coaching", "k"],
  ["Freelance photo editing", "Photography, Video & Digital Media", "Hobbyists editing photos for pay", "Editing Price Calculator + Client Intake Form", "$19–$47 kits; $97 coaching", "s"],
  ["Lightroom presets shop", "Photography, Video & Digital Media", "Photographers selling preset packs", "Preset Planner + Listing Generator", "$17–$37 packs; $67 course", "d"],
  ["Product photography for small shops", "Photography, Video & Digital Media", "Makers taking better product photos", "Shot List Builder + Photo Setup Guide", "$19–$37 guides; $97 service", "s"],
  ["Genealogy research starter", "Genealogy, History & Heritage", "People tracing their family roots", "Family Tree Builder + Research Log", "$19–$37 kits; $97 research help", "d"],
  ["Family history book maker", "Genealogy, History & Heritage", "Families printing ancestor stories", "Story Page Planner + Layout Templates", "$17–$37 templates; $97 done-for-you", "d"],
  ["History walking tour guide", "Travel & Adventure", "Local history fans and tour guides", "Tour Plan Builder + Script Pack", "$19–$37 guides; $67 booking setup", "d"],
  ["Escape room at home", "Gaming & Tabletop Entertainment", "Families and hosts planning a game night", "Puzzle Planner + Clue Card Maker", "$9–$27 kits; $37 bundle", "d"],
  ["Halloween trivia and games pack", "Gaming & Tabletop Entertainment", "Party hosts and teachers", "Trivia Question Maker + Game Sheet Builder", "$7–$17 packs; $27 bundle", "p"],
];

const NOV = [
  ["Thanksgiving dinner planner", "Home-Based Food & Specialty Cooking", "Home hosts planning the big meal", "Dinner Planner + Grocery List Builder", "$9–$27 kits; $37 bundle", "d"],
  ["Friendsgiving host kit", "Weddings, Parties & Events", "Friends hosting a potluck", "Party Planner + Printable Menu and Signs", "$9–$27 kits; $37 bundle", "d"],
  ["Printable gratitude journal", "Self-Improvement & Personal Growth", "People counting their blessings", "Journal Prompt Generator + Tracker", "$7–$17 printables; $27 bundle", "p"],
  ["Thanksgiving activities for kids", "Children's Education & Activities", "Parents keeping kids busy on the day", "Activity Sheet Maker + Game Pack", "$7–$17 packs; $27 bundle", "p"],
  ["Turkey recipes for beginners", "Home-Based Food & Specialty Cooking", "First-time Thanksgiving cooks", "Turkey Time Planner + Temperature Guide", "$9–$27 guides; $37 bundle", "d"],
  ["Pie baking guide", "Home-Based Food & Specialty Cooking", "Home bakers making holiday pies", "Recipe Planner + Cost Calculator", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Holiday hosting checklist", "Home & Cleaning", "Families preparing the house for guests", "Hosting Checklist Maker + Cleaning Planner", "$9–$27 kits; $37 bundle", "p"],
  ["Black Friday planner", "Personal Finance & Budgeting", "Shoppers planning deals without overspending", "Deal Tracker + Budget Calculator", "$9–$27 kits; $37 bundle", "d"],
  ["Small Business Saturday shop kit", "Marketing, Sales & Advertising", "Local shops running holiday promos", "Promo Planner + Flyer Maker", "$19–$37 kits; $97 coaching", "b"],
  ["Christmas gift budget tracker", "Personal Finance & Budgeting", "Families tracking gift spending", "Gift Budget Calculator + Spending Tracker", "$9–$27 kits; $37 bundle", "d"],
  ["Christmas gift guide for kids", "Parenting & Family Life", "Parents choosing gifts kids will use", "Gift Planner + Budget Calculator", "$9–$27 guides; $37 bundle", "d"],
  ["Gift guide for grandparents", "Parenting & Family Life", "Families finding gifts for grandparents", "Gift Finder Quiz + Gift List Tracker", "$9–$27 guides; $37 bundle", "d"],
  ["Gift baskets business starter", "Making Money & Side Hustles", "Makers selling holiday gift baskets", "Basket Cost Calculator + Order Form", "$27–$47 starter kits; $97 coaching", "b"],
  ["Christmas card design templates", "Print-on-Demand & Printable Products", "Designers selling card templates", "Card Maker + Listing Generator", "$17–$37 template packs; $67 course", "d"],
  ["Custom pet portraits", "Pets & Animal Lovers", "Pet owners buying personalized art", "Portrait Order Form + Price Calculator", "$19–$37 ordering kits; $67–$147 custom art", "s"],
  ["Pet gift guide", "Pets & Animal Lovers", "Pet owners spoiling their animals", "Gift Planner + Budget Calculator", "$7–$17 guides; $27 bundle", "d"],
  ["Holiday tipping budget", "Personal Finance & Budgeting", "Households planning tips for services", "Tipping Planner + Budget Tracker", "$7–$17 kits; $27 bundle", "p"],
  ["Elf on the Shelf ideas", "Parenting & Family Life", "Parents planning December elf fun", "Idea Planner + Activity Cards", "$7–$17 printable packs; $27 bundle", "p"],
  ["Advent calendar printables", "Children's Education & Activities", "Parents and teachers making countdowns", "Activity Card Maker + Printable Pack", "$7–$17 packs; $27 bundle", "p"],
  ["Christmas Eve box ideas", "Parenting & Family Life", "Parents making family traditions", "Planner + Printable Vouchers", "$7–$17 guides; $27 bundle", "p"],
  ["Christmas cookie recipes", "Home-Based Food & Specialty Cooking", "Home bakers making cookie platters", "Recipe Planner + Box Labels", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Holiday charcuterie boards", "Home-Based Food & Specialty Cooking", "Hosts building easy party boards", "Board Planner + Shopping List Builder", "$9–$27 guides; $37 bundle", "d"],
  ["Christmas morning breakfast planner", "Home-Based Food & Specialty Cooking", "Families making a simple morning meal", "Recipe Planner + Prep Timeline", "$7–$19 kits; $27 bundle", "d"],
  ["Holiday table decor guide", "Home Décor & Interior Design", "Hosts decorating the table", "Table Style Planner + Mood Board Maker", "$9–$27 guides; $37 bundle", "d"],
  ["Christmas lights and yard decor guide", "Home Décor & Interior Design", "Homeowners decorating the yard", "Lighting Planner + Budget Calculator", "$9–$27 guides; $37 bundle", "d"],
  ["Holiday cleaning and prep schedule", "Home & Cleaning", "Homeowners getting ready for guests", "Prep Schedule Maker + Checklist Builder", "$7–$17 kits; $27 bundle", "p"],
  ["Christmas movie night kit", "Parenting & Family Life", "Families planning cozy December nights", "Movie Picker + Printable Snack Menu", "$7–$17 kits; $27 bundle", "p"],
  ["Holiday burnout prevention plan", "Health, Fitness & Movement", "Busy adults protecting their energy", "Holiday Calendar Planner + Self-Care Checklist", "$9–$27 kits; $37 bundle", "p"],
  ["Winter wellness plan", "Health, Fitness & Movement", "People staying well through winter", "Wellness Planner + Habit Tracker", "$9–$27 kits; $37 bundle", "d"],
  ["Year-end tax checklist", "Personal Finance & Budgeting", "Workers wrapping up taxes and receipts", "Deduction Tracker + Year-End Checklist", "$19–$37 kits; $97 review", "d"],
];

const DEC = [
  ["Christmas party planner", "Weddings, Parties & Events", "Hosts planning an office or home party", "Party Planner + Printable Games Pack", "$9–$27 kits; $37 bundle", "d"],
  ["Winter wedding checklist", "Weddings, Parties & Events", "Couples marrying in winter", "Timeline Planner + Vendor Checklist", "$19–$37 kits; $97 coaching", "d"],
  ["New Year's Eve party kit", "Weddings, Parties & Events", "Hosts planning a countdown party", "Party Planner + Printable Decor Pack", "$9–$27 kits; $37 bundle", "d"],
  ["Christmas shopping list planner", "Personal Finance & Budgeting", "Shoppers finishing gifts without overspending", "Gift List Builder + Budget Tracker", "$7–$17 printables; $27 bundle", "p"],
  ["Last-minute gift guide", "Parenting & Family Life", "Shoppers finding quick meaningful gifts", "Gift Finder Quiz + Budget Planner", "$7–$19 guides; $27 bundle", "d"],
  ["Stocking stuffer ideas", "Parenting & Family Life", "Parents filling stockings on a budget", "Gift Planner + Printable List", "$7–$17 guides; $27 bundle", "p"],
  ["Christmas day activities for kids", "Children's Education & Activities", "Parents keeping kids happy on the day", "Activity Planner + Printable Games", "$7–$17 packs; $27 bundle", "p"],
  ["New Year family traditions guide", "Parenting & Family Life", "Families creating year-end rituals", "Tradition Planner + Printable Cards", "$7–$17 kits; $27 bundle", "p"],
  ["Holiday cocktail recipes", "Home-Based Food & Specialty Cooking", "Hosts serving festive drinks", "Drink Planner + Recipe Card Maker", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Mocktail recipes for hosts", "Home-Based Food & Specialty Cooking", "Non-drinkers and party hosts", "Mocktail Recipe Planner + Menu Maker", "$9–$27 recipe packs; $37 bundle", "d"],
  ["Gingerbread house guide", "Home-Based Food & Specialty Cooking", "Families building holiday houses", "Project Planner + Recipe and Pattern Pack", "$9–$27 kits; $37 bundle", "d"],
  ["Holiday leftovers recipe pack", "Home-Based Food & Specialty Cooking", "Families using up holiday food", "Leftover Meal Planner + Recipe Cards", "$7–$19 recipe packs; $27 bundle", "d"],
  ["Budget for next year", "Personal Finance & Budgeting", "Households setting next-year money goals", "Annual Budget Planner + Goal Tracker", "$17–$37 kits; $47 bundle", "d"],
  ["New Year health reset", "Health, Fitness & Movement", "Adults restarting healthy habits", "Habit Plan Builder + Progress Tracker", "$17–$37 kits; $47 bundle", "d"],
  ["Winter skincare routine", "Fashion, Beauty & Personal Style", "People with dry winter skin", "Skincare Routine Builder + Product Tracker", "$9–$27 guides; $47 consult", "d"],
  ["Cozy self-care kit", "Self-Improvement & Personal Growth", "Burnt-out adults who need real rest", "Self-Care Planner + Comfort Checklist", "$9–$27 kits; $37 bundle", "p"],
  ["Reading goal planner", "Books, Writing & Publishing", "Readers setting a next-year book goal", "Reading Tracker + Book List Builder", "$7–$17 printables; $27 bundle", "p"],
  ["Book lover gift guide", "Books, Writing & Publishing", "Shoppers buying gifts for readers", "Gift Finder Quiz + Reading List Builder", "$7–$17 guides; $27 bundle", "d"],
  ["Family game night kit", "Gaming & Tabletop Entertainment", "Families who want screen-free nights", "Game Picker + Score Sheet Maker", "$9–$27 kits; $37 bundle", "d"],
  ["Puzzle book creator", "Puzzle Books & Brain Games", "Creators making word search books", "Puzzle Builder + Book Layout Planner", "$17–$37 kits; $67 course", "d"],
  ["Word search for kids", "Puzzle Books & Brain Games", "Teachers and parents making puzzles", "Puzzle Generator + Activity Book Planner", "$9–$27 packs; $37 bundle", "p"],
  ["Christmas classroom printables", "Children's Education & Activities", "Teachers planning class parties", "Activity Maker + Class List Tracker", "$7–$17 packs; $27 bundle", "p"],
  ["Winter craft ideas for kids", "Crafts & Handmade Products", "Parents and teachers doing indoor crafts", "Craft Planner + Supply List Maker", "$7–$19 packs; $27 bundle", "d"],
  ["Handmade gift shop kit", "Crafts & Handmade Products", "Makers selling gifts at holiday markets", "Booth Planner + Price Calculator", "$27–$47 kits; $97 coaching", "b"],
  ["Custom invitation shop starter", "Print-on-Demand & Printable Products", "Designers selling digital invitations", "Invitation Planner + Listing Generator", "$17–$37 template packs; $67 course", "d"],
  ["Month-end bookkeeping close", "Business Services & B2B", "Freelancers closing the year's books", "Year-End Close Checklist + Expense Tracker", "$27–$47 kits; $197 setup", "b"],
  ["Annual business review", "Business Services & B2B", "Solo business owners planning next year", "Annual Review Planner + Goal Scorecard", "$17–$37 toolkits; $97 coaching", "b"],
  ["New Year launch planner", "Online Business & Entrepreneurship", "Coaches launching in January", "Launch Calendar Builder + Offer Planner", "$27–$47 kits; $97 coaching", "b"],
  ["New Year social content calendar", "Blogging & Content Creation", "Creators planning next-year posts", "Content Calendar Builder + Idea Bank", "$17–$37 kits; $67 bundle", "k"],
  ["New Year event planning kit", "Weddings, Parties & Events", "Planners booking winter and spring events", "Event Planner + Budget Calculator", "$27–$47 kits; $97 coaching", "b"],
  ["2028 goal planner", "Productivity & Organization", "People planning the next year", "Goal Planner + Weekly Review Builder", "$17–$37 planners; $47 bundle", "p"],
];

const MONTHS = [
  ["January", JAN, 31],
  ["February", FEB, 28],
  ["March", MAR, 31],
  ["April", APR, 30],
  ["May", MAY, 31],
  ["June", JUN, 30],
  ["July", JUL, 31],
  ["August", AUG, 31],
  ["September", SEP, 30],
  ["October", OCT, 31],
  ["November", NOV, 30],
  ["December", DEC, 31],
];

const entries = [];
for (const [month, list, expect] of MONTHS) {
  if (list.length !== expect) {
    throw new Error(`${month}: expected ${expect} entries, found ${list.length}`);
  }
  for (const entry of list) entries.push({ month, entry });
}
if (entries.length !== 365) throw new Error(`expected 365 days, found ${entries.length}`);

const seen = new Set();
for (const { entry } of entries) {
  const key = entry[0].toLowerCase();
  if (seen.has(key)) throw new Error(`duplicate niche: ${entry[0]}`);
  seen.add(key);
  if (!KITS[entry[5]]) throw new Error(`unknown kit code on: ${entry[0]}`);
}
if (entries[0].entry[0] !== "Side hustles for beginners") {
  throw new Error("Day 1 must stay Side hustles for beginners");
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvDate(day) {
  const d = new Date(Date.UTC(2027, 0, day));
  const weekday = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const month = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${weekday} ${month} ${dd}, ${d.getUTCFullYear()}`;
}

const THINK = "Picker Scorecard: skills · time/week · startup $ · who pays · why now";
const VIDEO = "5–7 lessons (60–90 min): 1 Pick & price 2 Tool demo 3 First 3 clients 4 Deliver 5 Referrals/reviews 6 Productize/raise prices";
const WORKBOOK = "Think & Act Workbook: Scorecard · Startup Budget · Pricing · Ideal Client · 7-Day Sprint · Client Tracker · Ops Checklist · Referral Scripts";
const RETAIL = "$27–$47 single · $97–$297 done-with-you upsell · all-365 flagship bundle";

const header = [
  "Day",
  "Date (2027)",
  "Source # (your 1,000)",
  "Source Category #",
  "Source Category",
  "Niche (from your list)",
  "Business of the Day (2027)",
  "Think First",
  "PLR Ebook",
  "PLR Video Lessons",
  "PLR Worksheets",
  "PLR Templates & Swipes",
  "Custom TryTools Tool",
  "How They Charge",
  "Suggested PLR Retail",
  "Status",
  "Priority 1–5",
  "Notes",
  "Who Pays",
];

const rows = [header];
entries.forEach(({ entry }, index) => {
  const day = index + 1;
  const [niche, category, whoPays, tool, pricing, kitCode] = entry;
  const title = `${niche} — Start-and-Run Business`;
  rows.push([
    day,
    csvDate(day),
    index === 0 ? 1 : "",
    index === 0 ? 1 : "",
    category,
    niche,
    title,
    THINK,
    `Launch & Run: ${niche} — 40–60pp: who pays, pricing, startup checklist, first 10 clients, scripts, 30-day plan`,
    VIDEO,
    WORKBOOK,
    KITS[kitCode],
    tool,
    pricing,
    RETAIL,
    "Idea banked",
    "",
    "",
    whoPays,
  ]);
});

const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
fs.writeFileSync(path.join(ROOT, OUT_CSV), csv);
console.log(`Wrote ${OUT_CSV}: ${entries.length} days, ${seen.size} unique niches.`);
