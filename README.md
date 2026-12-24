# Arena Laserplex

Arena Laserplex is a portfolio demo in testing. Open **test Admin Page** on the homepage to add a released movie and a future showtime. Use **Back to User Page** to return and book a test ticket. The demo opens admin directly and associates bookings with an anonymous browser session.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. Startup creates and seeds the SQLite file at `prisma/arena-demo.db`. Uploaded artwork is stored in `.arena-media/`. The demo uses a local session secret at `prisma/.demo-auth-secret`. To enable **Fetch TMDB ID**, set `TMDB_API_KEY` in `.env.local`. The import contacts TMDB on demand and stores imported artwork locally.

With the dev server running, use `node scripts/demo-smoke.mjs` to check artwork uploads and the full booking flow.

For a hosted demo, run on a single Node.js instance with a persistent writable filesystem. Set `NEXT_PUBLIC_SITE_URL` to its public URL and retain the database, session secret, and artwork directory between deploys. Admin changes and seat availability are shared by visitors on that instance. Use fictional data and test tickets only.
