# Deploying the demo for free

Three pieces, each on a free tier:

| Piece | Host | What it runs |
|---|---|---|
| Database | Supabase | Postgres |
| API | Render | `server/` as a Node web service |
| Web client | Vercel or Netlify | `app/` exported as a static site |

No LLM API key is needed. Without one the API uses the built-in, hand-written life story (`server/src/llm/demoLifeStory.ts`), which costs nothing.

Deploy in this order: database, then API, then web client. You need the repository pushed to GitHub.

## 1. Database on Supabase

1. Create a project at supabase.com and choose a database password.
2. Open **Connect** and copy the **Session pooler** connection string (port 5432). It looks like:
   `postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`
   Use the pooler, not the direct connection: the direct host is IPv6-only and Render cannot reach it.
3. Put your password into the string. If it contains special characters, URL-encode them.

There is no schema step. The API creates its tables on first start.

## 2. API on Render

1. **New > Web Service**, and connect the repository.
2. Settings:

   | Setting | Value |
   |---|---|
   | Root directory | *(leave empty)* |
   | Runtime | Node |
   | Build command | `npm install && npm run build:server` |
   | Start command | `npm run start:server` |
   | Health check path | `/health` |
   | Instance type | Free |

3. Environment variables:

   | Name | Value | Notes |
   |---|---|---|
   | `DATABASE_URL` | the Supabase string from step 1 | |
   | `DEMO_MODE` | `true` | turns on ready-made lives and the time-skip bar |
   | `NODE_ENV` | `production` | |
   | `NODE_VERSION` | `22` | |
   | `CORS_ORIGIN` | your web client URL | add after step 3; comma-separate several |

4. Deploy, then open `https://<your-service>.onrender.com/health`. Expect:
   `{"ok":true,"db":"postgres","llm":"mock","demoMode":true,"timeTravel":true}`

Things to know:
- **TLS.** For any non-local database host the API encrypts the connection but does not verify the server certificate (`DATABASE_SSL=require`, the default). For strict verification set `DATABASE_SSL=verify` and put Supabase's CA certificate (PEM text) in `DATABASE_CA_CERT`.
- **Sleep.** A free Render service sleeps after about 15 minutes without requests and takes up to a minute to wake. Nothing is lost: the simulation is computed from timestamps when someone next opens the app.
- **`PORT`** is set by Render; do not set it yourself.

## 3. Web client on Vercel or Netlify

The API address is baked in at build time from `EXPO_PUBLIC_API_URL`, so set it before building. Use the Render URL with no trailing slash.

**Vercel:** import the repository, then:

| Setting | Value |
|---|---|
| Framework preset | Other |
| Root directory | *(repository root)* |
| Build command | `npm run build:web` |
| Output directory | `app/dist` |
| Environment variable | `EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com` |

**Netlify:** add a site from the repository, then:

| Setting | Value |
|---|---|
| Base directory | *(repository root)* |
| Build command | `npm run build:web` |
| Publish directory | `app/dist` |
| Environment variable | `EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com` |

After the first deploy, copy the site URL into `CORS_ORIGIN` on Render and redeploy the API. If you change `EXPO_PUBLIC_API_URL`, rebuild the site.

## 4. Try it on a phone

1. Open the site URL. The first load may wait up to a minute while the API wakes.
2. Tap a **Quick start** life (age 22, 40, 60 or 70), or build your own character.
3. Use the bar at the bottom to skip time (+1 hr, +1 day, +1 week, +1 year), or leave it running: one real minute is one game hour, and a whole life takes about three to four real weeks.
4. **Lives** in the bottom bar swaps to another ready-made life. It replaces the current one.

Each browser gets its own character, identified by a random id kept in that browser's storage. Clearing site data, or using a private window, starts a new one. This is a convenience for testers, not a login: do not put anything private in it.

## Checking a build locally

```bash
npm run build:server && DEMO_MODE=true npm run start:server   # API on http://localhost:3000
EXPO_PUBLIC_API_URL=http://localhost:3000 npm run build:web   # static site in app/dist
npx serve app/dist                                            # any static file server works
```

## Using a real model later

Set `ANTHROPIC_API_KEY` on Render (and optionally `LLM_MODEL`). The API then generates stories with the model instead of the built-in one, and the per-user daily call caps apply.

## Before sharing more widely

This setup is for one or two testers. It has no real accounts, the time-skip and preset endpoints are open to anyone with the URL while `DEMO_MODE=true`, and the free tiers have small limits. Turn `DEMO_MODE` off, add authentication, and set `CORS_ORIGIN` before going further.
