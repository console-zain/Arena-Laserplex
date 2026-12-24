# Arena Laserplex

Arena Laserplex is a portfolio demo in testing. Open **test Admin Page** on the homepage to add a released movie and a future showtime. Use **Back to User Page** to return and book a test ticket. The demo opens admin directly and associates bookings with an anonymous browser session.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. The portfolio demo uses IndexedDB in the visitor’s browser for new movies, showtimes, and test tickets. It starts with six fictional movies, twelve sample showtimes, three news posts, and three events. Dates roll forward so sample screenings remain available. Sample data and visitor edits work without an external database.

## Deploy to Vercel

Use the default Next.js settings. Visit the deployed homepage and follow **test Admin Page** to try the full workflow. Configure `NEXT_PUBLIC_SITE_URL` for the public URL and optionally `TMDB_API_KEY` for **Fetch TMDB ID**. TMDB is called only for an import. The core demo works without either setting.

Run `node --import tsx --test scripts/browser-demo.test.ts` to check the starter data and seat booking rules.

## Run the SQLite version

Set `ARENA_SERVER_DEMO=1` before starting the dev server or building. The SQLite version requires a single Node.js instance with persistent, writable storage for `prisma/arena-demo.db`, `prisma/.demo-auth-secret`, and `.arena-media/`. With that server running locally, `node scripts/demo-smoke.mjs` checks the booking flow.
