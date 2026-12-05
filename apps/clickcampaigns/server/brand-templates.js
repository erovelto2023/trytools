// Curated brand kit templates: 100 looks grouped into ten categories.
// Each row is [id, name, category, vibe, bestFor, heading, body, mono, primary, secondary, accent, bg, text].
// Hex codes come from the supplied list; font names use the listed free/web-available fallbacks.

const ROWS = [
  // 1. Tech Giants & Search
  ["google", "Google", "Tech Giants & Search", "Playful, Accessible, Trustworthy", "Clean, user-friendly portals and search interfaces", "Roboto", "Roboto", "Roboto Mono", "#4285F4", "#EA4335", "#FBBC05", "#FFFFFF", "#202124"],
  ["apple", "Apple", "Tech Giants & Search", "Premium, Minimalist, Sleek", "High-end product landing pages and minimalist portfolios", "Inter", "Inter", "SF Mono", "#000000", "#F5F5F7", "#0071E3", "#FFFFFF", "#1D1D1F"],
  ["microsoft", "Microsoft", "Tech Giants & Search", "Corporate, Reliable, Structured", "Enterprise software dashboards and B2B platforms", "Segoe UI", "Segoe UI", "Cascadia Code", "#0078D4", "#F25022", "#7FBA00", "#FFFFFF", "#242424"],
  ["ibm", "IBM", "Tech Giants & Search", "Authoritative, Innovative, Industrial", "Data-heavy applications, AI platforms and tech documentation", "IBM Plex Sans", "IBM Plex Sans", "IBM Plex Mono", "#0530AD", "#000000", "#0062FF", "#F4F4F4", "#161616"],
  ["intel", "Intel", "Tech Giants & Search", "Forward-looking, Precise, Engineering-focused", "Hardware tech sites and developer portals", "Inter", "Inter", "Roboto Mono", "#0071C5", "#00315C", "#00C7FD", "#FFFFFF", "#222222"],
  ["nvidia", "Nvidia", "Tech Giants & Search", "High-performance, Futuristic, Bold", "Gaming, AI and high-performance computing websites", "Montserrat", "Montserrat", "Fira Code", "#76B900", "#000000", "#FFFFFF", "#1A1A1A", "#FFFFFF"],
  ["amd", "AMD", "Tech Giants & Search", "Aggressive, Energetic, Competitive", "Esports, gaming hardware and tech review sites", "Barlow", "Barlow", "JetBrains Mono", "#ED1C24", "#000000", "#FFFFFF", "#111111", "#FFFFFF"],
  ["cisco", "Cisco", "Tech Giants & Search", "Secure, Global, Professional", "Cybersecurity, networking and enterprise IT services", "Open Sans", "Open Sans", "Source Code Pro", "#049FD9", "#1D252D", "#739900", "#FFFFFF", "#1D252D"],
  ["oracle", "Oracle", "Tech Giants & Search", "Established, Powerful, Data-driven", "Database management, cloud infrastructure and corporate sites", "Lato", "Lato", "Inconsolata", "#C74634", "#000000", "#F8F8F8", "#FFFFFF", "#333333"],
  ["sap", "SAP", "Tech Giants & Search", "Systematic, Efficient, Global", "ERP software, business analytics and corporate dashboards", "Nunito", "Nunito", "Roboto Mono", "#0FAAFF", "#151922", "#E8E8E8", "#FFFFFF", "#32363A"],

  // 2. Social Media & Networking
  ["facebook", "Facebook", "Social Media & Networking", "Connected, Familiar, Community", "Social networks, community forums and directory sites", "Helvetica Neue", "Helvetica Neue", "ui-monospace", "#1877F2", "#F0F2F5", "#42B72A", "#FFFFFF", "#050505"],
  ["youtube", "YouTube", "Social Media & Networking", "Entertaining, Bold, Content-first", "Video platforms, media galleries and creator portfolios", "Roboto", "Roboto", "Roboto Mono", "#FF0000", "#282828", "#FFFFFF", "#0F0F0F", "#FFFFFF"],
  ["instagram", "Instagram", "Social Media & Networking", "Vibrant, Visual, Trendy", "Photography portfolios, fashion and lifestyle brands", "Inter", "Inter", "ui-monospace", "#E1306C", "#833AB4", "#FCAF45", "#FFFFFF", "#262626"],
  ["x-twitter", "X (Twitter)", "Social Media & Networking", "Fast, Minimal, Conversational", "News aggregators, real-time feeds and micro-blogging", "Inter", "Inter", "SF Mono", "#000000", "#FFFFFF", "#1D9BF0", "#FFFFFF", "#0F1419"],
  ["linkedin", "LinkedIn", "Social Media & Networking", "Professional, Trustworthy, Corporate", "B2B services, professional networking and recruiting", "Source Sans Pro", "Source Sans Pro", "Source Code Pro", "#0A66C2", "#F3F2EF", "#057642", "#FFFFFF", "#000000"],
  ["reddit", "Reddit", "Social Media & Networking", "Quirky, Democratic, Text-heavy", "Discussion forums, Q&A sites and niche communities", "IBM Plex Sans", "IBM Plex Sans", "Fira Code", "#FF4500", "#1A1A1B", "#D7DADC", "#FFFFFF", "#1A1A1B"],
  ["tiktok", "TikTok", "Social Media & Networking", "Energetic, Youthful, Dynamic", "Gen-Z targeted brands, short-form video and trendy apps", "Poppins", "Poppins", "Roboto Mono", "#000000", "#FFFFFF", "#25F4EE", "#121212", "#FFFFFF"],
  ["pinterest", "Pinterest", "Social Media & Networking", "Inspirational, Organized, Aesthetic", "Mood boards, recipe sites and DIY/craft platforms", "Lato", "Lato", "ui-monospace", "#E60023", "#EFEFEF", "#111111", "#FFFFFF", "#111111"],
  ["snapchat", "Snapchat", "Social Media & Networking", "Ephemeral, Fun, Casual", "Youth-oriented apps, AR experiences and casual gaming", "Nunito", "Nunito", "ui-monospace", "#FFFC00", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["discord", "Discord", "Social Media & Networking", "Inclusive, Gamer-friendly, Modern", "Community hubs, gaming clans and real-time chat apps", "Inter", "Inter", "JetBrains Mono", "#5865F2", "#36393F", "#57F287", "#2F3136", "#FFFFFF"],

  // 3. E-Commerce & Retail
  ["amazon", "Amazon", "E-Commerce & Retail", "Vast, Efficient, Customer-obsessed", "Large-scale marketplaces and product catalogs", "Open Sans", "Open Sans", "ui-monospace", "#FF9900", "#232F3E", "#146EB4", "#FFFFFF", "#0F1111"],
  ["shopify", "Shopify", "E-Commerce & Retail", "Empowering, Clean, Entrepreneurial", "E-commerce platforms, merchant tools and startup sites", "Inter", "Inter", "Roboto Mono", "#008060", "#000000", "#F4F6F8", "#FFFFFF", "#202223"],
  ["ebay", "eBay", "E-Commerce & Retail", "Diverse, Value-driven, Eclectic", "Auction sites, second-hand marketplaces and classifieds", "Arial", "Arial", "ui-monospace", "#E53238", "#0064D2", "#F5AF02", "#FFFFFF", "#111111"],
  ["etsy", "Etsy", "E-Commerce & Retail", "Handcrafted, Warm, Artisanal", "Craft marketplaces, indie maker portfolios and vintage shops", "Merriweather", "Merriweather", "ui-monospace", "#F16521", "#222222", "#FDFDFD", "#FFFFFF", "#222222"],
  ["walmart", "Walmart", "E-Commerce & Retail", "Accessible, Value, Everyday", "Big-box retail, grocery delivery and budget-friendly services", "Roboto", "Roboto", "ui-monospace", "#0071CE", "#FFC220", "#FFFFFF", "#FFFFFF", "#2E2E2E"],
  ["target", "Target", "E-Commerce & Retail", "Cheerful, Stylish, Accessible", "Modern retail, home goods and lifestyle e-commerce", "Poppins", "Helvetica Neue", "ui-monospace", "#CC0000", "#F5F5F5", "#FFFFFF", "#FFFFFF", "#333333"],
  ["best-buy", "Best Buy", "E-Commerce & Retail", "Tech-savvy, Helpful, Bright", "Electronics retail and tech support services", "Inter", "Inter", "ui-monospace", "#003B64", "#FFF200", "#FFFFFF", "#FFFFFF", "#1D252C"],
  ["alibaba", "Alibaba", "E-Commerce & Retail", "Global, Wholesale, Dynamic", "B2B marketplaces and international trade platforms", "Noto Sans", "Noto Sans", "ui-monospace", "#FF6A00", "#F5F5F5", "#FFFFFF", "#FFFFFF", "#333333"],
  ["rakuten", "Rakuten", "E-Commerce & Retail", "Rewarding, Japanese, Vibrant", "Cashback platforms, Japanese marketplaces and travel booking", "Noto Sans JP", "Noto Sans JP", "ui-monospace", "#BF0000", "#FFFFFF", "#F5F5F5", "#FFFFFF", "#333333"],
  ["mercado-libre", "Mercado Libre", "E-Commerce & Retail", "Latin American, Fast, Vibrant", "Regional e-commerce and fintech integrations", "Inter", "Inter", "ui-monospace", "#FFE600", "#2D3277", "#FFFFFF", "#FFFFFF", "#333333"],

  // 4. Streaming & Entertainment
  ["netflix", "Netflix", "Streaming & Entertainment", "Cinematic, Immersive, Premium", "Video streaming, dark-mode portfolios and media sites", "Helvetica Neue", "Helvetica Neue", "ui-monospace", "#E50914", "#141414", "#FFFFFF", "#000000", "#FFFFFF"],
  ["spotify", "Spotify", "Streaming & Entertainment", "Energetic, Musical, Modern", "Audio platforms, music blogs and podcast directories", "Montserrat", "Montserrat", "ui-monospace", "#1DB954", "#191414", "#FFFFFF", "#121212", "#FFFFFF"],
  ["hulu", "Hulu", "Streaming & Entertainment", "Fresh, Accessible, Entertaining", "Streaming services and on-demand video platforms", "Inter", "Inter", "ui-monospace", "#1CE783", "#000000", "#FFFFFF", "#000000", "#FFFFFF"],
  ["disney-plus", "Disney+", "Streaming & Entertainment", "Magical, Family-friendly, Premium", "Family entertainment, theme parks and animation studios", "Nunito", "Nunito", "ui-monospace", "#113CCF", "#040714", "#FFFFFF", "#1A1D29", "#FFFFFF"],
  ["hbo-max", "HBO Max", "Streaming & Entertainment", "Prestige, Bold, Cinematic", "Premium content, high-end video production and drama", "Playfair Display", "Playfair Display", "ui-monospace", "#5D22CA", "#0F0F0F", "#FFFFFF", "#000000", "#FFFFFF"],
  ["twitch", "Twitch", "Streaming & Entertainment", "Interactive, Community-driven, Bold", "Live streaming, gaming communities and creator hubs", "Inter", "Inter", "JetBrains Mono", "#9146FF", "#0E0E10", "#00F593", "#18181B", "#EFEFF1"],
  ["soundcloud", "SoundCloud", "Streaming & Entertainment", "Indie, Raw, Creator-focused", "Independent music platforms and audio sharing", "Inter", "Inter", "ui-monospace", "#FF5500", "#333333", "#FFFFFF", "#F2F2F2", "#333333"],
  ["imdb", "IMDb", "Streaming & Entertainment", "Authoritative, Information-dense, Classic", "Databases, review aggregators and informational portals", "Arial", "Arial", "ui-monospace", "#F5C518", "#121212", "#FFFFFF", "#121212", "#FFFFFF"],
  ["rotten-tomatoes", "Rotten Tomatoes", "Streaming & Entertainment", "Critical, Fun, Pop-culture", "Review sites, rating systems and entertainment blogs", "Roboto", "Roboto", "ui-monospace", "#FA320A", "#59E042", "#FFFFFF", "#FFFFFF", "#2A2C30"],
  ["pandora", "Pandora", "Streaming & Entertainment", "Personalized, Calm, Musical", "Radio streaming, personalized content and audio apps", "Lato", "Lato", "ui-monospace", "#224099", "#F5F5F5", "#FFFFFF", "#FFFFFF", "#333333"],

  // 5. SaaS & Productivity Tools
  ["stripe", "Stripe", "SaaS & Productivity Tools", "Developer-friendly, Sleek, Innovative", "Fintech, developer tools and modern SaaS landing pages", "Inter", "Inter", "JetBrains Mono", "#635BFF", "#0A2540", "#F6F9FC", "#FFFFFF", "#0A2540"],
  ["notion", "Notion", "SaaS & Productivity Tools", "Organized, Minimalist, Flexible", "Productivity apps, wikis and documentation sites", "Inter", "Inter", "JetBrains Mono", "#000000", "#FFFFFF", "#E3E2E0", "#FFFFFF", "#37352F"],
  ["figma", "Figma", "SaaS & Productivity Tools", "Collaborative, Colorful, Creative", "Design tools, creative agencies and collaborative platforms", "Inter", "Inter", "Roboto Mono", "#F24E1E", "#A259FF", "#1ABCFE", "#FFFFFF", "#333333"],
  ["slack", "Slack", "SaaS & Productivity Tools", "Friendly, Productive, Colorful", "Team communication, workplace tools and HR platforms", "Inter", "Inter", "JetBrains Mono", "#4A154B", "#2EB67D", "#E01E5A", "#FFFFFF", "#1D1C1D"],
  ["zoom", "Zoom", "SaaS & Productivity Tools", "Reliable, Clear, Professional", "Video conferencing, webinar platforms and remote work tools", "Inter", "Inter", "ui-monospace", "#0B5CFF", "#FFFFFF", "#F4F4F4", "#FFFFFF", "#242424"],
  ["dropbox", "Dropbox", "SaaS & Productivity Tools", "Simple, Secure, Organized", "Cloud storage, file sharing and backup services", "Inter", "Inter", "ui-monospace", "#0061FF", "#1E1E1E", "#FFFFFF", "#FFFFFF", "#1E1E1E"],
  ["mailchimp", "Mailchimp", "SaaS & Productivity Tools", "Quirky, Approachable, Creative", "Email marketing, creative newsletters and small business tools", "Poppins", "Poppins", "ui-monospace", "#FFE01B", "#241C15", "#007C89", "#FFFFFF", "#241C15"],
  ["hubspot", "HubSpot", "SaaS & Productivity Tools", "Growth-oriented, Helpful, Professional", "CRM, marketing automation and sales enablement", "Lexend", "Inter", "ui-monospace", "#FF5C35", "#2D3E50", "#FFFFFF", "#FFFFFF", "#2D3E50"],
  ["salesforce", "Salesforce", "SaaS & Productivity Tools", "Enterprise, Trustworthy, Cloud-based", "B2B enterprise software, CRM and corporate dashboards", "Open Sans", "Open Sans", "ui-monospace", "#00A1E0", "#F4F6F9", "#FFFFFF", "#FFFFFF", "#032D60"],
  ["canva", "Canva", "SaaS & Productivity Tools", "Empowering, Vibrant, User-friendly", "Design platforms, creative tools and educational resources", "Inter", "Inter", "ui-monospace", "#00C4CC", "#7D2AE8", "#FFFFFF", "#FFFFFF", "#0D1216"],

  // 6. Finance & Fintech
  ["paypal", "PayPal", "Finance & Fintech", "Secure, Global, Trusted", "Payment gateways, financial services and checkout flows", "Inter", "Inter", "ui-monospace", "#003087", "#009CDE", "#FFFFFF", "#FFFFFF", "#2C2E2F"],
  ["visa", "Visa", "Finance & Fintech", "Universal, Reliable, Premium", "Banking, credit services and global finance", "Inter", "Inter", "ui-monospace", "#1A1F71", "#F7B600", "#FFFFFF", "#FFFFFF", "#1A1F71"],
  ["mastercard", "Mastercard", "Finance & Fintech", "Connected, Modern, Inclusive", "Payment processing, financial tech and global commerce", "Inter", "Inter", "ui-monospace", "#EB001B", "#F79E1B", "#FFFFFF", "#FFFFFF", "#000000"],
  ["coinbase", "Coinbase", "Finance & Fintech", "Cryptographic, Clean, Forward-looking", "Crypto exchanges, Web3 apps and blockchain platforms", "Inter", "Inter", "JetBrains Mono", "#0052FF", "#0A0B0D", "#FFFFFF", "#FFFFFF", "#0A0B0D"],
  ["robinhood", "Robinhood", "Finance & Fintech", "Disruptive, Simple, Accessible", "Investing apps, neo-banks and personal finance", "Inter", "Inter", "ui-monospace", "#00C805", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["chase", "Chase", "Finance & Fintech", "Established, Secure, Traditional", "Traditional banking, mortgages and financial institutions", "Open Sans", "Open Sans", "ui-monospace", "#117ACA", "#FFFFFF", "#8B959C", "#FFFFFF", "#434343"],
  ["american-express", "American Express", "Finance & Fintech", "Premium, Exclusive, Reliable", "Premium credit cards, travel rewards and high-end finance", "Lato", "Lato", "ui-monospace", "#006FCF", "#FFFFFF", "#000000", "#FFFFFF", "#000000"],
  ["bloomberg", "Bloomberg", "Finance & Fintech", "Authoritative, Data-rich, Professional", "Financial news, market data and analytics dashboards", "Roboto", "Roboto", "JetBrains Mono", "#3208F7", "#000000", "#FFFFFF", "#FFFFFF", "#111111"],
  ["intuit", "Intuit", "Finance & Fintech", "Helpful, Green, Small-business focused", "Accounting software, tax preparation and SMB tools", "Inter", "Inter", "ui-monospace", "#365EBF", "#00B04B", "#FFFFFF", "#FFFFFF", "#333333"],
  ["plaid", "Plaid", "Finance & Fintech", "Invisible, Secure, Developer-first", "API documentation, fintech infrastructure and B2B SaaS", "Inter", "Inter", "JetBrains Mono", "#000000", "#FFFFFF", "#0F172A", "#FFFFFF", "#0F172A"],

  // 7. Health, Wellness & Fitness
  ["webmd", "WebMD", "Health, Wellness & Fitness", "Informative, Trustworthy, Clinical", "Medical information, health portals and telehealth", "Inter", "Inter", "ui-monospace", "#005596", "#6CC24A", "#FFFFFF", "#FFFFFF", "#333333"],
  ["mayo-clinic", "Mayo Clinic", "Health, Wellness & Fitness", "Prestigious, Caring, Evidence-based", "Hospitals, medical research and healthcare providers", "Lato", "Lato", "ui-monospace", "#1B365D", "#F5F5F5", "#FFFFFF", "#FFFFFF", "#333333"],
  ["headspace", "Headspace", "Health, Wellness & Fitness", "Calm, Friendly, Approachable", "Mental health apps, meditation and wellness brands", "Nunito", "Nunito", "ui-monospace", "#F47D31", "#57B495", "#FFFFFF", "#FFF8F3", "#333333"],
  ["calm", "Calm", "Health, Wellness & Fitness", "Serene, Peaceful, Minimal", "Sleep apps, relaxation tools and mindfulness platforms", "Inter", "Inter", "ui-monospace", "#034D80", "#FFFFFF", "#A8D5E2", "#FFFFFF", "#034D80"],
  ["peloton", "Peloton", "Health, Wellness & Fitness", "Energetic, Premium, Motivational", "Fitness apps, gym memberships and athletic wear", "Montserrat", "Montserrat", "ui-monospace", "#181818", "#FFFFFF", "#E31837", "#FFFFFF", "#181818"],
  ["fitbit", "Fitbit", "Health, Wellness & Fitness", "Active, Data-driven, Encouraging", "Wearable tech, health tracking and fitness communities", "Inter", "Inter", "ui-monospace", "#00B0B9", "#000000", "#FFFFFF", "#FFFFFF", "#333333"],
  ["myfitnesspal", "MyFitnessPal", "Health, Wellness & Fitness", "Practical, Goal-oriented, Supportive", "Nutrition tracking, diet apps and health logging", "Inter", "Inter", "ui-monospace", "#007BFF", "#8BC34A", "#FFFFFF", "#FFFFFF", "#333333"],
  ["cvs", "CVS", "Health, Wellness & Fitness", "Accessible, Community, Reliable", "Pharmacy chains, health retail and local clinics", "Inter", "Inter", "ui-monospace", "#CC0000", "#FFFFFF", "#005EB8", "#FFFFFF", "#333333"],
  ["walgreens", "Walgreens", "Health, Wellness & Fitness", "Friendly, Neighborhood, Trusted", "Pharmacy services, health and wellness retail", "Inter", "Inter", "ui-monospace", "#E31837", "#FFFFFF", "#007A33", "#FFFFFF", "#333333"],
  ["23andme", "23andMe", "Health, Wellness & Fitness", "Scientific, Personal, Innovative", "Biotech, genetic testing and personalized health", "Inter", "Inter", "ui-monospace", "#1C4587", "#E87722", "#FFFFFF", "#FFFFFF", "#333333"],

  // 8. Food, Beverage & Hospitality
  ["starbucks", "Starbucks", "Food, Beverage & Hospitality", "Inviting, Premium, Community", "Coffee shops, cafes and premium food delivery", "Lato", "Lato", "ui-monospace", "#00704A", "#1E3932", "#FFFFFF", "#FFFFFF", "#1E3932"],
  ["mcdonalds", "McDonald's", "Food, Beverage & Hospitality", "Fun, Fast, Family-friendly", "Fast food, quick-service restaurants and family dining", "Poppins", "Poppins", "ui-monospace", "#DA291C", "#FFC72C", "#FFFFFF", "#FFFFFF", "#27251F"],
  ["coca-cola", "Coca-Cola", "Food, Beverage & Hospitality", "Classic, Refreshing, Universal", "Beverage brands, lifestyle marketing and global campaigns", "Inter", "Inter", "ui-monospace", "#F40009", "#FFFFFF", "#1E1E1E", "#FFFFFF", "#1E1E1E"],
  ["chipotle", "Chipotle", "Food, Beverage & Hospitality", "Fresh, Bold, Authentic", "Fast-casual dining, organic food brands and delivery", "Inter", "Inter", "ui-monospace", "#A81612", "#1E1E1E", "#FFFFFF", "#FFFFFF", "#1E1E1E"],
  ["whole-foods", "Whole Foods", "Food, Beverage & Hospitality", "Natural, Healthy, Premium", "Organic markets, health food and sustainable brands", "Inter", "Inter", "ui-monospace", "#007A33", "#FDB913", "#FFFFFF", "#FFFFFF", "#333333"],
  ["sweetgreen", "Sweetgreen", "Food, Beverage & Hospitality", "Modern, Earthy, Transparent", "Salad bars, sustainable food and modern dining", "Inter", "Inter", "ui-monospace", "#1A1A1A", "#98C055", "#FFFFFF", "#F9F9F9", "#1A1A1A"],
  ["marriott", "Marriott", "Food, Beverage & Hospitality", "Luxurious, Consistent, Global", "Luxury hotels, travel booking and hospitality", "Playfair Display", "Playfair Display", "ui-monospace", "#000000", "#B68D4C", "#FFFFFF", "#FFFFFF", "#000000"],
  ["hilton", "Hilton", "Food, Beverage & Hospitality", "Welcoming, Reliable, Upscale", "Hotel chains, event spaces and travel services", "Lato", "Lato", "ui-monospace", "#002244", "#FFB81C", "#FFFFFF", "#FFFFFF", "#002244"],
  ["airbnb", "Airbnb", "Food, Beverage & Hospitality", "Belonging, Unique, Warm", "Vacation rentals, travel experiences and community platforms", "Inter", "Inter", "ui-monospace", "#FF5A5F", "#00A699", "#FFFFFF", "#FFFFFF", "#484848"],
  ["uber-eats", "Uber Eats", "Food, Beverage & Hospitality", "Fast, Fresh, Convenient", "Food delivery apps and local restaurant discovery", "Inter", "Inter", "ui-monospace", "#06C167", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],

  // 9. Travel & Transportation
  ["uber", "Uber", "Travel & Transportation", "Efficient, Modern, On-demand", "Ride-sharing, logistics and on-demand services", "Inter", "Inter", "ui-monospace", "#000000", "#FFFFFF", "#F6F6F6", "#FFFFFF", "#000000"],
  ["lyft", "Lyft", "Travel & Transportation", "Friendly, Community, Vibrant", "Alternative ride-sharing, community transit and friendly apps", "Inter", "Inter", "ui-monospace", "#FF00BF", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["tesla", "Tesla", "Travel & Transportation", "Futuristic, Sleek, Innovative", "Electric vehicles, clean energy and futuristic tech", "Inter", "Inter", "ui-monospace", "#E82127", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["ford", "Ford", "Travel & Transportation", "Rugged, American, Reliable", "Automotive, manufacturing and legacy brands", "Roboto", "Roboto", "ui-monospace", "#003478", "#F5F5F5", "#FFFFFF", "#FFFFFF", "#111111"],
  ["delta", "Delta", "Travel & Transportation", "Professional, Global, Premium", "Airlines, travel booking and premium transit", "Inter", "Inter", "ui-monospace", "#003366", "#E31837", "#FFFFFF", "#FFFFFF", "#003366"],
  ["booking", "Booking.com", "Travel & Transportation", "Abundant, Trustworthy, Easy", "Hotel booking, travel aggregation and tourism", "Inter", "Inter", "ui-monospace", "#003580", "#FFB700", "#FFFFFF", "#FFFFFF", "#111111"],
  ["expedia", "Expedia", "Travel & Transportation", "Adventurous, Comprehensive, Reliable", "Flight and hotel bundling, travel planning and itineraries", "Inter", "Inter", "ui-monospace", "#00205B", "#FFC200", "#FFFFFF", "#FFFFFF", "#111111"],
  ["tripadvisor", "TripAdvisor", "Travel & Transportation", "Crowdsourced, Honest, Exploratory", "Review platforms, travel guides and local discovery", "Inter", "Inter", "ui-monospace", "#34E0A1", "#000000", "#FFFFFF", "#FFFFFF", "#333333"],
  ["gopro", "GoPro", "Travel & Transportation", "Adventurous, Rugged, Action-oriented", "Action cameras, outdoor gear and adventure sports", "Montserrat", "Montserrat", "ui-monospace", "#0080FF", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["red-bull", "Red Bull", "Travel & Transportation", "Extreme, Energetic, Bold", "Extreme sports, energy drinks and high-octane events", "Inter", "Inter", "ui-monospace", "#1E4798", "#DB0A40", "#FFCE00", "#FFFFFF", "#1E4798"],

  // 10. Apparel, Lifestyle & Industrial
  ["nike", "Nike", "Apparel, Lifestyle & Industrial", "Motivational, Athletic, Iconic", "Sportswear, fitness brands and motivational campaigns", "Inter", "Inter", "ui-monospace", "#111111", "#FFFFFF", "#FA5400", "#FFFFFF", "#111111"],
  ["adidas", "Adidas", "Apparel, Lifestyle & Industrial", "Urban, Performance, Streetwear", "Athletic apparel, streetwear and performance gear", "Inter", "Inter", "ui-monospace", "#000000", "#FFFFFF", "#007A33", "#FFFFFF", "#000000"],
  ["patagonia", "Patagonia", "Apparel, Lifestyle & Industrial", "Eco-conscious, Rugged, Authentic", "Outdoor gear, sustainable brands and environmental causes", "Inter", "Inter", "ui-monospace", "#1D1D1D", "#FFFFFF", "#4A7C59", "#F5F5F5", "#1D1D1D"],
  ["lululemon", "Lululemon", "Apparel, Lifestyle & Industrial", "Premium, Wellness, Community", "Yoga apparel, athleisure and wellness communities", "Inter", "Inter", "ui-monospace", "#D31334", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["glossier", "Glossier", "Apparel, Lifestyle & Industrial", "Millennial, Soft, Inclusive", "Beauty brands, skincare and lifestyle e-commerce", "Inter", "Inter", "ui-monospace", "#E8B4B8", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
  ["sephora", "Sephora", "Apparel, Lifestyle & Industrial", "Bold, Luxurious, Diverse", "Cosmetics, beauty retail and luxury lifestyle", "Inter", "Inter", "ui-monospace", "#000000", "#FFFFFF", "#CE0F2D", "#FFFFFF", "#000000"],
  ["ikea", "IKEA", "Apparel, Lifestyle & Industrial", "Functional, Democratic, Scandinavian", "Furniture, home goods and DIY retail", "Noto Sans", "Noto Sans", "ui-monospace", "#0058A3", "#FFDB00", "#FFFFFF", "#FFFFFF", "#111111"],
  ["lego", "Lego", "Apparel, Lifestyle & Industrial", "Playful, Creative, Timeless", "Toys, education and creative/interactive platforms", "Poppins", "Poppins", "ui-monospace", "#FFD500", "#E3000B", "#0055BF", "#FFFFFF", "#111111"],
  ["john-deere", "John Deere", "Apparel, Lifestyle & Industrial", "Agricultural, Durable, Trustworthy", "Agriculture, heavy machinery and outdoor equipment", "Roboto", "Roboto", "ui-monospace", "#367C2B", "#FFDE00", "#FFFFFF", "#FFFFFF", "#333333"],
  ["caterpillar", "Caterpillar", "Apparel, Lifestyle & Industrial", "Industrial, Tough, Reliable", "Construction, mining and heavy industrial equipment", "Roboto", "Roboto", "ui-monospace", "#FFCD11", "#000000", "#FFFFFF", "#FFFFFF", "#000000"],
];

export const TEMPLATE_CATEGORY_NOTES = {
  "Tech Giants & Search":
    "Generous white space on an 8px grid, 12–16px radii, hairline #E5E7EB borders and restrained shadows. One saturated brand colour carries the identity; keep dense tables and navigation legible with clear hierarchy.",
  "Social Media & Networking":
    "Card feeds with rounded avatars and high-contrast action icons. Accent colour only for the primary action (follow, post, send). Dark surfaces use layered greys rather than pure black, and text never drops below 14px.",
  "E-Commerce & Retail":
    "Product imagery leads. Compact 4/8px spacing, 8–12px radii, sticky price and CTA, and sale badges in the accent colour. Body text stays 16px minimum and prices use tabular numerals.",
  "Streaming & Entertainment":
    "Dark-first canvas, poster art with 12px radii and strong type contrast. Reserve the accent for play and primary CTAs, and let artwork supply the colour instead of large accent blocks.",
  "SaaS & Productivity Tools":
    "Calm interface chrome: 1px borders, subtle elevation, 8px radii and accent only for the primary CTA and focus rings. Use illustration or a short demo loop for empty states.",
  "Finance & Fintech":
    "Trust cues first: deep surfaces, tabular numerals and a restrained accent. 6–10px radii feel institutional. Never signal gains or losses with colour alone — pair with signs, icons and text.",
  "Health, Wellness & Fitness":
    "Soft surfaces, 16–20px rounded cards, 1.6 line-height and calm imagery. Accent communicates progress and encouragement rather than urgency, and forms use large touch targets.",
  "Food, Beverage & Hospitality":
    "Appetite-driven photography, warm backgrounds and chunky primary buttons with 12–18px radii. Accent for order and booking CTAs. Menus, allergens and prices must stay highly legible.",
  "Travel & Transportation":
    "Map, route and destination imagery with confident navy or blue surfaces. Accent on search and booking actions, 8px radii, sticky filters and clear fare/date typography.",
  "Apparel, Lifestyle & Industrial":
    "Editorial layouts and full-bleed product photography. Tight display type, monochrome bases so product colour leads, and accent reserved for add-to-cart or key specifications.",
};

const paletteFor = (t) => ({
  primary: t[8],
  secondary: t[9],
  accent: t[10],
  bg: t[11],
  text: t[12],
});

const knowledgeFor = (t) => {
  const p = paletteFor(t);
  return `BRAND KIT — ${t[1]}
Category: ${t[2]}

VIBE
${t[3]}

BEST FOR
${t[4]}

PALETTE (60-30-10)
- Background ${p.bg} — roughly 60% of the page.
- Primary ${p.primary} — roughly 30%: headings, links and key UI.
- Secondary ${p.secondary} — supporting surfaces and secondary actions.
- Accent ${p.accent} — roughly 10%: CTAs, highlights and badges.
- Text ${p.text} — body copy on ${p.bg}.

TYPOGRAPHY
- Heading: ${t[5]}, 700.
- Body: ${t[6]}, 400/500, 16px minimum with 1.5–1.6 line-height.
- Mono: ${t[7]} for eyebrows, prices, data and code only.
- UI stack: '${t[6]}', system-ui, -apple-system, 'Segoe UI', sans-serif.
- Mono stack: '${t[7]}', ui-monospace, SFMono-Regular, monospace.

LAYOUT & DETAIL
${TEMPLATE_CATEGORY_NOTES[t[2]]}

VOICE
Write in a ${t[3].toLowerCase()} register: short, specific sentences, concrete nouns and no filler.
Never invent claims, prices, partnerships or statistics — flag anything that needs a source.
`;
};

export const BRAND_TEMPLATES = ROWS.map((row) => {
  const palette = paletteFor(row);
  const template = {
    id: row[0],
    name: row[1],
    category: row[2],
    vibe: row[3],
    bestFor: row[4],
    fonts: { heading: row[5], body: row[6], mono: row[7] },
    palette,
    colors: [...new Set([palette.primary, palette.secondary, palette.accent, palette.bg, palette.text])],
  };
  return { ...template, layout: TEMPLATE_CATEGORY_NOTES[row[2]], knowledge: knowledgeFor(row) };
});

export const BRAND_TEMPLATE_CATEGORIES = Object.keys(TEMPLATE_CATEGORY_NOTES);
