"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DashboardLayout } from "@/components/admin/dashboard-layout";
import { Button } from "@/components/common/button";
import { useDemoStore } from "@/components/demo/demo-store-provider";
import { demoScreens, type DemoMovie, type DemoSeed, type DemoShowtime, type DemoTicket } from "@/lib/browser-demo";
import { slugify } from "@/lib/slug";

const panel = "admin-form-card rounded-xl border p-5";
const input = "min-h-11 w-full rounded-md border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white";
const link = "font-semibold underline underline-offset-4";
const formatTime = (value: string) => new Date(value).toLocaleString("en", {
  dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid content-start gap-1.5 text-sm font-medium">{label}{children}</label>;
}

const blankMovie = {
  title: "", overview: "", genres: "", releaseDate: "", runtimeMinutes: "", originalLanguage: "en",
};
type MovieImport = {
  title: string;
  overview: string;
  genres: string;
  releaseDate: string;
  runtimeMinutes: string | number;
  originalLanguage: string;
  posterPath: string | null;
  backdropPath: string | null;
};

async function readArtwork(file: Blob) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error("Choose JPEG, PNG, or WebP artwork under 2 MB.");
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function importArtwork(path: string | null, size: "w500" | "w1280") {
  if (!path || !/^\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(path)) return null;
  const response = await fetch(`https://image.tmdb.org/t/p/${size}${path}`, { signal: AbortSignal.timeout(6000) });
  return response.ok ? readArtwork(await response.blob()) : null;
}

function MovieForm({ day, upcoming }: { day: string; upcoming: boolean }) {
  const { save, ready } = useDemoStore();
  const router = useRouter();
  const [details, setDetails] = useState({ ...blankMovie, releaseDate: upcoming ? "" : day });
  const [tmdbId, setTmdbId] = useState("");
  const [artwork, setArtwork] = useState<{ poster: string | null; backdrop: string | null }>({ poster: null, backdrop: null });
  const [pending, setPending] = useState<"save" | "import" | null>(null);
  const [message, setMessage] = useState("");

  async function fetchMovie() {
    if (!/^[1-9]\d{0,9}$/.test(tmdbId.trim())) {
      setMessage("Enter a valid TMDB movie ID.");
      return;
    }
    setPending("import");
    setMessage("");
    try {
      const response = await fetch(`/api/demo/tmdb/${tmdbId.trim()}`);
      const data = await response.json() as MovieImport & { error?: string };
      if (!response.ok) throw new Error(data.error || "TMDB import is unavailable.");
      setDetails({
        title: data.title, overview: data.overview, genres: data.genres,
        releaseDate: data.releaseDate, runtimeMinutes: String(data.runtimeMinutes),
        originalLanguage: data.originalLanguage,
      });
      const [poster, backdrop] = await Promise.allSettled([
        artwork.poster ? null : importArtwork(data.posterPath, "w500"),
        artwork.backdrop ? null : importArtwork(data.backdropPath, "w1280"),
      ]);
      setArtwork({
        poster: artwork.poster ?? (poster.status === "fulfilled" ? poster.value : null),
        backdrop: artwork.backdrop ?? (backdrop.status === "fulfilled" ? backdrop.value : null),
      });
      setMessage("Movie details imported. Review them before saving.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "TMDB import is unavailable.");
    } finally {
      setPending(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = new FormData(event.currentTarget);
    const title = details.title.trim();
    const overview = details.overview.trim();
    const runtime = Number(details.runtimeMinutes);
    const release = details.releaseDate;
    if (!title || !overview || !Number.isInteger(runtime) || runtime < 1 || runtime > 600 ||
        !release || (upcoming ? release <= day : release > day)) {
      setMessage(upcoming
        ? "Enter a title, overview, runtime, and a future release date."
        : "Enter a title, overview, runtime, and a release date of today or earlier.");
      return;
    }

    setPending("save");
    try {
      const localPoster = form.get("poster");
      const poster = localPoster instanceof File && localPoster.size
        ? await readArtwork(localPoster) : artwork.poster;
      const id = crypto.randomUUID();
      const movie: DemoMovie = {
        id, slug: `${slugify(title)}-${id.slice(0, 8)}`, title, overview,
        runtimeMinutes: runtime, releaseDate: release,
        genres: details.genres.split(",").map((genre) => genre.trim()).filter(Boolean).slice(0, 30),
        tmdbId: /^[1-9]\d{0,9}$/.test(tmdbId.trim()) ? Number(tmdbId) : null,
        originalLanguage: details.originalLanguage.trim() || "en", screeningLanguages: [],
        posterPath: null, backdropPath: null, posterUrl: poster, backdropUrl: artwork.backdrop,
      };
      await save((changes) => ({ ...changes, movies: [movie, ...changes.movies] }));
      router.push(upcoming ? "/admin/upcoming" : "/admin/showtimes");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save the movie in this browser.");
    } finally {
      setPending(null);
    }
  }

  function update(name: keyof typeof blankMovie, value: string) {
    setDetails((current) => ({ ...current, [name]: value }));
  }

  return (
    <form className={`${panel} max-w-3xl space-y-5`} onSubmit={submit}>
      <h2 className="m-0 text-xl font-semibold">{upcoming ? "Add upcoming movie" : "Create a movie"}</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="TMDB ID (optional)">
          <input className={input} inputMode="numeric" maxLength={10} value={tmdbId}
            disabled={Boolean(pending)} onChange={(event) => setTmdbId(event.target.value)} />
        </Field>
        <Button type="button" variant="outline" disabled={Boolean(pending) || !tmdbId.trim()} onClick={fetchMovie}>
          {pending === "import" ? "Fetching…" : "Fetch TMDB ID"}
        </Button>
      </div>
      <Field label="Title"><input className={input} required maxLength={200} value={details.title} onChange={(event) => update("title", event.target.value)} /></Field>
      <Field label="Overview"><textarea className={input} required maxLength={10000} rows={4} value={details.overview} onChange={(event) => update("overview", event.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Release date"><input className={input} required type="date" max={upcoming ? undefined : day} value={details.releaseDate} onChange={(event) => update("releaseDate", event.target.value)} /></Field>
        <Field label="Runtime (minutes)"><input className={input} required type="number" min={1} max={600} value={details.runtimeMinutes} onChange={(event) => update("runtimeMinutes", event.target.value)} /></Field>
        <Field label="Genres (comma-separated)"><input className={input} maxLength={300} value={details.genres} onChange={(event) => update("genres", event.target.value)} /></Field>
        <Field label="Original language"><input className={input} maxLength={10} value={details.originalLanguage} onChange={(event) => update("originalLanguage", event.target.value)} /></Field>
      </div>
      <Field label="Poster image (optional)"><input className={input} name="poster" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
      {artwork.poster ? <p className="m-0 text-sm">TMDB poster imported. Choose a file to replace it.</p> : null}
      {message ? <p className="m-0 text-sm" role="status">{message}</p> : null}
      <Button disabled={!ready || Boolean(pending)} type="submit">
        {pending === "save" ? "Saving…" : upcoming ? "Save upcoming movie" : "Save movie and schedule a showtime"}
      </Button>
    </form>
  );
}

function ShowtimeForm({ day, seed, movies }: { day: string; seed: DemoSeed; movies: DemoMovie[] }) {
  const { ready, save } = useDemoStore();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState<DemoMovie | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setAdded(null);
    const movie = movies.find((item) => item.id === form.get("movieId"));
    const screen = demoScreens.find((item) => item.name === form.get("screen"));
    const start = new Date(String(form.get("startsAt")));
    const price = Number(form.get("price"));
    if (!movie?.runtimeMinutes || !screen || !Number.isFinite(start.getTime()) ||
        start.getTime() <= Date.now() || !Number.isFinite(price) || price < 1 || price > 100000) {
      setError("Choose a movie, screen, future start time, and valid ticket price.");
      return;
    }

    const showtime: DemoShowtime = {
      id: crypto.randomUUID(), movieId: movie.id, screenName: screen.name,
      priceMinor: Math.round(price * 100), currency: "LKR", language: movie.originalLanguage || "en",
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + movie.runtimeMinutes * 60_000).toISOString(),
    };
    setPending(true);
    try {
      await save((changes) => {
        if ([...seed.showtimes, ...changes.showtimes].some((existing) =>
          existing.screenName === showtime.screenName && existing.startsAt < showtime.endsAt &&
          existing.endsAt > showtime.startsAt)) {
          throw new Error("This screen already has a showtime during that period.");
        }
        return { ...changes, showtimes: [...changes.showtimes, showtime] };
      });
      setAdded(movie);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save the showtime in this browser.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className={`${panel} space-y-5`} onSubmit={submit}>
      <h2 className="m-0 text-xl font-semibold">Create a showtime</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Movie">
          <select className={input} name="movieId" required defaultValue={movies.find((movie) => movie.releaseDate <= day)?.id}>
            {movies.filter((movie) => movie.releaseDate <= day).map((movie) => <option key={movie.id} value={movie.id}>{movie.title}</option>)}
          </select>
        </Field>
        <Field label="Screen">
          <select className={input} name="screen" required>
            {demoScreens.map((screen) => <option key={screen.code}>{screen.name}</option>)}
          </select>
        </Field>
        <Field label="Start time (your local time)"><input className={input} name="startsAt" type="datetime-local" required /></Field>
        <Field label="Ticket price (LKR)"><input className={input} name="price" type="number" min={1} max={100000} step="0.01" defaultValue="1500" required /></Field>
      </div>
      {error ? <p className="m-0 text-sm text-rose-300" role="alert">{error}</p> : null}
      {added ? <p className="m-0 text-sm" role="status">Showtime saved. <Link className={link} href={`/movies/${added.slug}#movie-showtimes`}>Open the movie to book it</Link>.</p> : null}
      <Button disabled={!ready || pending} type="submit">{pending ? "Saving…" : "Create showtime"}</Button>
    </form>
  );
}

interface DemoAdminProps {
  route: string[];
  day: string;
  seed: DemoSeed;
  movies: DemoMovie[];
  showtimes: DemoShowtime[];
  tickets: DemoTicket[];
}

export function DemoAdmin({ route, day, seed, movies, showtimes, tickets }: DemoAdminProps) {
  const section = route[1] || "dashboard";
  const action = route[2];
  const { storageError } = useDemoStore();
  const moviesInSection = movies.filter((movie) => section === "upcoming" ? movie.releaseDate > day : movie.releaseDate <= day);
  let content: React.ReactNode;

  if (section === "dashboard" || section === "login") {
    content = <>
      <section className={panel} aria-labelledby="demo-guide-heading">
        <h2 className="m-0 text-xl font-semibold" id="demo-guide-heading">Try the demo</h2>
        <ol className="mb-0 mt-4 list-decimal space-y-2 pl-5 text-sm">
          <li><Link className={link} href="/admin/movies/create">Create a movie</Link> with a release date of today or earlier.</li>
          <li><Link className={link} href="/admin/showtimes">Create a showtime</Link> at a future time to make it bookable.</li>
          <li><Link className={link} href="/">Back to User Page</Link>. Open the movie and book a test ticket.</li>
        </ol>
      </section>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[
          ["Movies", movies.length], ["Showtimes", showtimes.length], ["Test bookings", tickets.length],
          ["Events", seed.events.length], ["News posts", seed.news.length], ["Screens", demoScreens.length],
        ].map(([label, count]) => (
          <div className={panel} key={label}>
            <dt className="text-sm text-slate-300">{label}</dt>
            <dd className="mb-0 mt-1 text-2xl font-semibold">{count}</dd>
          </div>
        ))}
      </dl>
    </>;
  } else if (section === "movies" || section === "upcoming") {
    content = action === "create" ? <MovieForm key={section} day={day} upcoming={section === "upcoming"} /> : (
      <section className={panel}>
        <Button asChild><Link href={`/admin/${section}/create`}>{section === "upcoming" ? "Add upcoming movie" : "Create movie"}</Link></Button>
        <ul className="mt-4 divide-y divide-slate-700">
          {moviesInSection.map((movie) => (
            <li key={movie.id} className="py-3">
              <Link className={link} href={`/movies/${movie.slug}`}>{movie.title}</Link>
              <p className="m-0 text-sm text-slate-300">{movie.releaseDate} · {movie.runtimeMinutes} min</p>
            </li>
          ))}
        </ul>
      </section>
    );
  } else if (section === "showtimes") {
    content = <>
      <ShowtimeForm day={day} seed={seed} movies={movies} />
      <section className={panel}>
        <h2 className="m-0 text-xl font-semibold">Upcoming showtimes</h2>
        <ul className="mt-4 divide-y divide-slate-700">
          {showtimes.filter((showtime) => showtime.startsAt.slice(0, 10) >= day).map((showtime) => (
            <li key={showtime.id} className="py-3">
              <Link className={link} href={`/booking/${showtime.id}`}>{movies.find((movie) => movie.id === showtime.movieId)?.title}</Link>
              <p className="m-0 text-sm text-slate-300">{formatTime(showtime.startsAt)} UTC · {showtime.screenName}</p>
            </li>
          ))}
        </ul>
      </section>
    </>;
  } else if (section === "news" || section === "events") {
    const items = section === "news" ? seed.news : seed.events;
    content = <ul className={`${panel} divide-y divide-slate-700`}>
      {items.map((item) => <li key={item.slug} className="py-3"><Link className={link} href={`/${section === "news" ? "news" : "event"}/${item.slug}`}>{item.title}</Link></li>)}
    </ul>;
  } else if (section === "screens") {
    content = <ul className={panel}>{demoScreens.map((screen) => <li key={screen.code}>{screen.name} · {screen.capacity} seats</li>)}</ul>;
  } else if (section === "bookings") {
    content = <section className={panel}>
      {tickets.length ? <ul className="divide-y divide-slate-700">{tickets.map((ticket) => (
        <li key={ticket.id} className="py-3"><Link className={link} href={`/booking/confirmation/${ticket.id}`}>{ticket.movieTitle}</Link> · {ticket.seats.join(", ")}</li>
      ))}</ul> : <p className="m-0">Test bookings from this browser will appear here.</p>}
    </section>;
  } else {
    content = <p className={panel}>You are viewing the portfolio demo as a Demo Admin.</p>;
  }

  return (
    <DashboardLayout adminName="Demo Admin" adminEmail="" demoPath={`/${route.join("/")}`}>
      <div className="space-y-6">
        {storageError ? <p className="text-rose-300" role="alert">Enable browser storage to create movies, showtimes, and test tickets.</p> : null}
        {content}
      </div>
    </DashboardLayout>
  );
}
