import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI is not set. Run with: npm run seed (loads .env.local)");
  process.exit(1);
}

const UserSchema = new mongoose.Schema(
  {
    name: String,
    email: { type: String, unique: true, lowercase: true },
    passwordHash: String,
    role: { type: String, default: "user" },
    plan: { type: String, default: "free" },
    planStatus: { type: String, default: "active" },
    planSource: { type: String, default: "manual" },
    planRenewsAt: { type: Date, default: null },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    suspended: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
    notes: { type: String, default: "" },
    favorites: [String],
  },
  { timestamps: true }
);

const PostSchema = new mongoose.Schema(
  {
    title: String,
    slug: { type: String, unique: true },
    excerpt: String,
    content: String,
    coverImage: String,
    author: String,
    tags: [String],
    published: Boolean,
    affiliateId: { type: String, default: null },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const AffiliateSchema = new mongoose.Schema(
  {
    name: String,
    url: String,
    description: String,
    imageUrl: String,
    ctaText: String,
    placement: String,
    active: Boolean,
    priority: Number,
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", UserSchema);
const Post = mongoose.models.Post || mongoose.model("Post", PostSchema);
const Affiliate = mongoose.models.Affiliate || mongoose.model("Affiliate", AffiliateSchema);

const affiliateSamples = [
  {
    name: "PixelCrate Pro",
    url: "https://example.com/pixelcrate",
    description: "Sample offer — bulk image optimisation for teams. Replace with a real partner link.",
    ctaText: "Try PixelCrate",
    placement: "both",
    active: true,
    priority: 10,
  },
  {
    name: "FocusDesk",
    url: "https://example.com/focusdesk",
    description: "Sample offer — a distraction-free writing workspace. Replace with a real partner link.",
    ctaText: "See FocusDesk",
    placement: "floating",
    active: true,
    priority: 5,
  },
];

const posts = [
  {
    title: "How to compress images without wrecking the quality",
    slug: "compress-images-without-losing-quality",
    excerpt:
      "Most photos can lose 60–80% of their file size with no visible difference. Here is how to pick the right settings.",
    tags: ["images", "performance"],
    published: true,
    content: `A 4 MB product photo slows down a landing page, fills up an inbox and makes uploads feel broken. The good news: most of that weight is invisible to the human eye.

## Why images get so big

Cameras and design tools store far more detail than a screen can show. A modern phone photo is roughly 4000 pixels wide — perfect for print, overkill for a web page that displays it at 800 pixels.

Two things fix that:

- **Resize first.** Cropping the pixel dimensions removes data no screen will ever show.
- **Compress second.** Re-encoding at a lower quality removes detail the eye cannot distinguish.

## The settings that actually matter

For photographs, start with a quality of **70–80%** and a maximum width of **1600–1920px**. For screenshots and flat graphics, PNG keeps edges crisp, but WebP usually wins on size.

| Use case | Width | Format | Quality |
| --- | --- | --- | --- |
| Blog hero | 1600px | WebP | 75% |
| Thumbnail | 600px | WebP | 70% |
| Print asset | Original | PNG | Lossless |

## A 30-second workflow

1. Open the [image compressor](/tools/image-compressor).
2. Drop in your file — it never leaves your browser.
3. Set the maximum width and drag quality down until the preview still looks right.
4. Download and check the size drop.

Most images land between 60% and 85% smaller. The same image at 80% quality is usually indistinguishable from the original at normal viewing size.

> Rule of thumb: if you cannot tell the difference on a phone screen, neither can your visitors.`,
  },
  {
    title: "JSON formatting mistakes (and how to fix them in seconds)",
    slug: "json-formatting-mistakes",
    excerpt:
      "Trailing commas, single quotes and invisible characters cause most JSON errors. Here is a fast way to spot them.",
    tags: ["developer", "json"],
    published: true,
    content: `JSON looks simple until a stray comma breaks an entire deploy. These are the mistakes that show up again and again.

## 1. Trailing commas

JavaScript allows them; JSON does not.

\`\`\`json
{
  "name": "TryTools",
  "tools": 22,
}
\`\`\`

Remove the comma after \`22\` and the document parses.

## 2. Single quotes

JSON strings must use double quotes. If you copied an object out of a script, this is the first thing to check.

## 3. Comments

\`// notes\` and \`/* blocks */\` are not valid JSON. Strip them before parsing, or move the notes into a separate field.

## 4. Smart quotes from documents

Copying JSON out of a word processor can replace \`"\` with \`"\`. The characters look identical but fail to parse. Re-typing the quotes fixes it.

## 5. Numbers stored as strings

\`"price": "19.99"\` will not sort or sum the way you expect. Decide on the type early and stay consistent.

## The fastest fix

Paste the document into the [JSON formatter](/tools/json-formatter). It validates as you go and reports the exact position of the first error, so you are not hunting through hundreds of lines.

Then press **Minify** before shipping it to an API — smaller payloads, fewer surprises.`,
  },
  {
    title: "Seven browser tools that quietly save an hour a week",
    slug: "browser-tools-that-save-time",
    excerpt:
      "No installs, no accounts. These are the small utilities that remove friction from everyday work.",
    tags: ["productivity", "tools"],
    published: true,
    content: `The best tools are the ones you forget you are using. These seven remove a small annoyance every day — together they add up to most of an hour each week.

## 1. Word counter

Before publishing anything, check the length. The [word counter](/tools/word-counter) also shows reading time and top keywords, which is a useful gut check for headlines.

## 2. Case converter

Headlines pasted from spreadsheets arrive in SHOUTING CAPS. The [case converter](/tools/case-converter) fixes title case, sentence case and camelCase in one click.

## 3. JSON formatter

Debugging an API response without formatting is guesswork. Paste, format, read.

## 4. Password generator

Reusing passwords is the most common security mistake on the web. Generate a long random one and let your password manager store it.

## 5. Image compressor

Every screenshot you send is probably 5× larger than it needs to be. Compressing before uploading saves time on both ends of the message.

## 6. Unix timestamp converter

Logs are full of numbers like \`1767225600\`. Convert them to a readable date without opening a terminal.

## 7. QR code generator

Menus, slide decks, business cards, prototypes — a QR code takes ten seconds and saves a lot of typing.

## The common thread

None of them need an account, an install or an upload. The work happens in your browser, which is why they feel instant.

Bookmark the ones you use, or create a free account and save them to your [dashboard](/dashboard).`,
  },
];

async function main() {
  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@trytools.cloud").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe123!";

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin) {
    let changed = false;
    if (existingAdmin.role !== "admin") {
      existingAdmin.role = "admin";
      changed = true;
      console.log(`Promoted existing account ${adminEmail} to admin`);
    }
    if (existingAdmin.plan !== "premium") {
      existingAdmin.plan = "premium";
      existingAdmin.planStatus = "active";
      changed = true;
      console.log(`Gave the admin account Premium access`);
    }
    if (changed) await existingAdmin.save();
    if (!changed) console.log(`Admin account already exists: ${adminEmail}`);
  } else {
    await User.create({
      name: "TryTools Admin",
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 11),
      role: "admin",
      plan: "premium",
      planStatus: "active",
      favorites: [],
    });
    console.log(`Created admin account: ${adminEmail}`);
  }

  for (const affiliate of affiliateSamples) {
    const result = await Affiliate.updateOne(
      { name: affiliate.name },
      { $setOnInsert: affiliate },
      { upsert: true }
    );
    if (result.upsertedCount) console.log(`Created affiliate: ${affiliate.name}`);
  }

  for (const post of posts) {
    const result = await Post.updateOne(
      { slug: post.slug },
      { $setOnInsert: { ...post, author: "TryTools Team" } },
      { upsert: true }
    );
    if (result.upsertedCount) console.log(`Created post: ${post.title}`);
  }

  // Feature one sample offer inside a post so the sponsored card is visible out of the box.
  const pixelCrate = await Affiliate.findOne({ name: "PixelCrate Pro" });
  if (pixelCrate) {
    await Post.updateOne(
      { slug: "compress-images-without-losing-quality", affiliateId: null },
      { $set: { affiliateId: String(pixelCrate._id) } }
    );
  }

  const counts = {
    users: await User.countDocuments(),
    posts: await Post.countDocuments(),
    affiliates: await Affiliate.countDocuments(),
  };

  console.log(`\nSeed complete — ${counts.users} users, ${counts.posts} posts, ${counts.affiliates} affiliates.`);
  console.log(`Sign in with ${adminEmail} / ${adminPassword}`);

  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Seed failed:", error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
