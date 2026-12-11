# Run TryTools and CampaignLane on Hostinger

Hostinger runs each Node.js app as one **Web App**. The TryTools site and the
CampaignLane server are two separate apps, so they need two Web Apps. The site
uses your main domain. CampaignLane uses a subdomain.

The YouTube app (ReelSignal) is part of the site. It needs no second app; it
needs an API key.

Copy the two env templates in this folder into the Hostinger environment
settings. Do not upload `.env` files by hand. Files under `hbuilds/` and
`public_html` are replaced at each deploy.

## 1. The site (includes ReelSignal)

1. hPanel → **Websites** → **Add website** → **Node.js Web App**.
2. Connect the GitHub repository `erovelto2023/trytools`, branch `main`.
3. Set these build settings:

   | Field | Value |
   | --- | --- |
   | Framework preset | Next.js |
   | Root directory | `.` (the repository root) |
   | Build command | `npm run build` |
   | Start command | `npm start` |
   | Node version | 22 |

4. Add the values from `trytools.env.example`.
5. Deploy.

The site needs MongoDB. Hostinger has no local MongoDB, so use MongoDB Atlas:
create a free cluster, create a database user, allow access from any address
(`0.0.0.0/0`), then copy the `mongodb+srv://…` address into `MONGODB_URI`.

`JWT_SECRET` and `API_KEY_SECRET` are long random strings. Make each one with:

```bash
openssl rand -base64 32
```

Keep `API_KEY_SECRET` stable. A new value makes saved user API keys unreadable.

### The YouTube key

1. Open Google Cloud Console → **APIs & Services** → **Library**.
2. Enable **YouTube Data API v3**.
3. **Credentials** → **Create credentials** → **API key**.
4. Put the key in `YOUTUBE_API_KEY`. This is a server key: do not add an HTTP
   referrer restriction. You can add the Hostinger server IP if you know it.

`YOUTUBE_API_KEY` is read while the site runs, so you can change it without a new
build. `NEXT_PUBLIC_*` values are read at build time, so you must redeploy after
you change one.

Leave `NEXT_PUBLIC_STUDIO_URL` empty. The site then serves Quest Forge at
`/studio` from its own build.

## 2. CampaignLane

1. In hPanel, add a second **Node.js Web App** on a subdomain, for example
   `campaignlane.your-domain.com`.
2. Connect the same repository, branch `main`.
3. Set these build settings:

   | Field | Value |
   | --- | --- |
   | Framework preset | Other (or Express) |
   | Root directory | `apps/campaignlane` |
   | Build command | leave empty |
   | Entry file | `server/index.js` |
   | Node version | 22 |

   The app has no build step. It serves its own static files from `public/`.

4. Add the values from `campaignlane.env.example`.
5. Deploy.

Hostinger supplies `PORT`. Do not set `PORT` yourself. If Hostinger shows a
`PORT` row in the environment list, remove it. `HOST=0.0.0.0` lets the
Hostinger proxy reach the app.

Set `CAMPAIGNLANE_DATA` to a folder outside the deploy folder, for example
`/home/u123456789/campaignlane-data` (use your real home path from File
Manager). Campaigns, books, outputs and uploads live there, so they survive a
deploy. Without it, the app writes into the deploy folder, and the next deploy
replaces it.

CampaignLane needs an OpenRouter key for every AI call. Create it at
<https://openrouter.ai/keys> and keep credit on the account.

### Test it

1. Open `https://campaignlane.your-domain.com/api/health`. You want
   `"ok": true` and `"apiKeySet": true`.
2. Open `https://campaignlane.your-domain.com/#/dashboard`. The app must load.
3. Look at the app log in hPanel. It must say which port it uses and which
   OpenRouter model it uses.

## 3. Connect the two apps

1. In the site app environment, set
   `NEXT_PUBLIC_CAMPAIGNLANE_URL=https://campaignlane.your-domain.com`.
2. Redeploy the site. This value is fixed into the build.
3. Open `https://your-domain.com/tools/campaignlane`.
4. Sign in with an account on the Premium plan. CampaignLane is a Premium tool.

The CampaignLane page then shows the app in a frame. If the address is still
missing, the page shows the setup card instead.

## Problems to expect

- **The site is slow to build.** `next build` runs on the Hostinger build
  machine. A failed build keeps the old deploy live; the log shows the reason.
- **CampaignLane install is slow.** Its `package.json` lists Electron in
  `devDependencies`. Set `NODE_ENV=production` so npm skips it.
- **Long AI runs stop early.** Generations use server-sent events. A proxy can
  close an idle connection. Keep the tab open and run the step again.
- **The frame says "not connected yet".** The site was built before
  `NEXT_PUBLIC_CAMPAIGNLANE_URL` was set. Set it and redeploy.
- **`/reel-signal` shows "Connect the YouTube API".** `YOUTUBE_API_KEY` is
  empty, or the API is not enabled on that Google Cloud project.
- **Saving fails on the site.** MongoDB is not reachable. Check `MONGODB_URI`
  and the Atlas network access list.
