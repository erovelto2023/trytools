# Run TryTools on Hostinger

TryTools is one app and one Hostinger **Web App**. CampaignLane and Quest Forge
are part of it. They are not separate sites, so you do not create a second app
and you do not set an address for them.

- Quest Forge is built into `public/studio` and opens at `/studio`.
- CampaignLane runs inside the site's own server at `/campaignlane`.
- ReelSignal is a normal page of the site at `/reel-signal`.

## Create the app

1. hPanel → **Websites** → **Add website** → **Node.js Web App**.
2. Connect the GitHub repository `erovelto2023/trytools`, branch `main`.
3. Set these build settings:

   | Field | Value |
   | --- | --- |
   | Framework preset | Other |
   | Root directory | `.` (the repository root) |
   | Build command | `npm run build` |
   | Start command | `npm start` |
   | Entry file | `server.mjs` |
   | Node version | 22 |

   `npm start` runs `server.mjs`. That file starts Next.js and CampaignLane in
   one process. Do not use a preset that runs `next start` directly; then
   `/campaignlane` would not answer.

4. Add the values from `trytools.env.example`.
5. Deploy.

## Set every key at once

**Option A, in hPanel (lasts).** Open the app → **Environment variables**. The
Key box accepts a pasted list, so paste the block from `trytools.env.example`
and fill in the blanks. These values survive every deploy.

**Option B, from a file.** Copy `deploy/hostinger/.env.hostinger.example` to the
project root as `.env.hostinger`, fill it in, then run:

```bash
node scripts/hostinger-env.mjs
```

It merges that file into `.env` and lists any required key that is still empty.
Values are never printed. Then restart the app.

On a Web App, the deploy folder is replaced at each deploy, so run the script
again after a deploy, or use option A. Use option A or B, not both: a value set
in hPanel wins over the same key in `.env`.

## Values you must create

**MongoDB.** Hostinger has no local MongoDB. Create a free MongoDB Atlas
cluster, create a database user, allow access from any address (`0.0.0.0/0`),
then copy the `mongodb+srv://…` address into `MONGODB_URI`.

**Secrets.** `JWT_SECRET` and `API_KEY_SECRET` are long random strings. Make
each one with:

```bash
openssl rand -base64 32
```

Keep `API_KEY_SECRET` stable. A new value makes saved user API keys unreadable.

**OpenRouter.** CampaignLane sends every AI call to OpenRouter. Create a key at
<https://openrouter.ai/keys>, keep credit on the account, and set
`OPENROUTER_API_KEY`.

**YouTube.** ReelSignal needs the official API:

1. Google Cloud Console → **APIs & Services** → **Library**.
2. Enable **YouTube Data API v3**.
3. **Credentials** → **Create credentials** → **API key**.
4. Put the key in `YOUTUBE_API_KEY`. This is a server key: do not add an HTTP
   referrer restriction. You can add the Hostinger server IP if you know it.

**CampaignLane data.** Set `CAMPAIGNLANE_DATA` to a folder outside the deploy
folder, for example `/home/u123456789/campaignlane-data`. Campaigns, books and
outputs live there, so they survive a deploy. Without it, the app writes into
the deploy folder, and the next deploy replaces it.

## Test it

After the build ends, open these pages:

1. `https://your-domain.com/` — the site.
2. `https://your-domain.com/reel-signal` — live YouTube data. A setup notice
   means the key is missing or the API is not enabled.
3. `https://your-domain.com/tools/adventure-game-studio` — Quest Forge.
4. `https://your-domain.com/tools/campaignlane` — CampaignLane. Sign in with a
   **Premium** account first; it is a Premium tool.

The app log must show `TryTools ready on` and `CampaignLane runs inside this app`.

## Problems to expect

- **The build fails.** The old deploy stays live. The build log shows why.
- **A page says "not connected yet".** The site was started with `next start`
  instead of `npm start`. Set the start command and entry file again.
- **CampaignLane shows "OPENROUTER_API_KEY is not set".** Add the key, then
  redeploy.
- **Long AI runs stop early.** Generations use server-sent events. A proxy can
  close an idle connection. Keep the tab open and run the step again.
- **Saving fails on the site.** MongoDB is not reachable. Check `MONGODB_URI`
  and the Atlas network access list.
