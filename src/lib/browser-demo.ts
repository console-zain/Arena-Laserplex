import { slugify } from "./slug";
import type { PublicMovie } from "../types/public-movie";
import type { PublicShowtime } from "../components/movie/showtime-card";
import type { CinemaEvent } from "../types/event";
import type { NewsArticle } from "../types/news";

export type DemoMovie = Omit<PublicMovie, "releaseDate"> & { releaseDate: string };
export type DemoShowtime = Omit<PublicShowtime, "startsAt" | "endsAt"> & {
  movieId: string;
  startsAt: string;
  endsAt: string;
};
export interface DemoTicket {
  id: string;
  showtimeId: string;
  movieTitle: string;
  startsAt: string;
  screenName: string;
  seats: string[];
  totalMinor: number;
}
export interface DemoChanges {
  movies: DemoMovie[];
  showtimes: DemoShowtime[];
  tickets: DemoTicket[];
}
export interface DemoSeed {
  movies: DemoMovie[];
  showtimes: DemoShowtime[];
  news: NewsArticle[];
  events: CinemaEvent[];
}

export const demoScreens = [
  { code: "L", name: "L Screen", capacity: 48, rows: 6, columns: 8 },
  { code: "XL", name: "XL Screen", capacity: 80, rows: 8, columns: 10 },
] as const;

export const emptyDemoChanges: DemoChanges = { movies: [], showtimes: [], tickets: [] };

function offsetDate(day: string, offset: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

const exampleMovies = [
  ["After the Monsoon", "A young photographer returns to the coast and finds the letters her grandmother never sent.", "Drama", 108],
  ["Signal Nine", "A lighthouse operator picks up a distress call from a ship that vanished decades ago.", "Mystery", 101],
  ["The Last Mango Tree", "Two cousins race to save their family's orchard before the first harvest of summer.", "Family", 94],
  ["Night Market Atlas", "A lost delivery rider makes an unlikely friend in a city that only comes alive after dark.", "Adventure", 105],
  ["The Glass Horizon", "A cartographer crosses a salt desert that reflects a different sky at every stop.", "Fantasy", 117],
  ["Postcards from Tomorrow", "A station clerk starts receiving postcards written by passengers who haven't arrived yet.", "Science fiction", 110],
] as const;

export function createDemoSeed(day: string): DemoSeed {
  const movies = exampleMovies.map(([title, overview, genre, runtimeMinutes], index) => {
    const slug = slugify(title);
    return {
      id: slug, slug, title, overview, runtimeMinutes, genres: [genre],
      releaseDate: offsetDate(day, index < 4 ? -21 - index : 10 + index),
      originalLanguage: "en", screeningLanguages: ["en"], tmdbId: null,
      posterPath: null, backdropPath: null, posterUrl: null, backdropUrl: null,
    };
  });

  const showtimes = movies.flatMap((movie, index) =>
    [0, 1].map((slot) => {
      const day = offsetDate(movie.releaseDate, index < 4 ? 22 + index * 2 + slot * 5 : slot * 5);
      const startsAt = `${day}T${slot ? "14" : "12"}:30:00.000Z`;
      return {
        id: `${movie.slug}-${day}-${slot}`, movieId: movie.id, startsAt,
        endsAt: new Date(Date.parse(startsAt) + movie.runtimeMinutes * 60_000).toISOString(),
        screenName: demoScreens[(index + slot) % demoScreens.length].name,
        priceMinor: slot ? 180_000 : 150_000,
        currency: "LKR", language: "en",
      };
    }),
  );

  const news = [
    ["A new season on the big screen", "Programme", "The opening programme pairs local stories with late-night mysteries.", "Browse the six sample films and pick an upcoming screening to try the ticket flow."],
    ["Meet the L and XL screens", "Venue", "The demo includes two auditoriums with different seating layouts.", "Choose a screening and compare the available rows and accessible spaces."],
    ["Tickets are open for the weekend", "Tickets", "The weekend programme is ready to browse.", "Pick a film, choose your seats, and complete a test booking from the movie page."],
  ].map(([title, category, excerpt, body], index) => ({
    slug: slugify(title), title, category, excerpt, content: [excerpt, body],
    publishedAt: offsetDate(day, -index - 1), imageUrl: "", imageAlt: "", featured: index === 0,
  }));

  const events = [
    ["Short Films Night", "Screening", "A programme of short films followed by a conversation about making them.", "Doors open half an hour before the screening. The programme includes a short interval."],
    ["Behind the Projection Booth", "Tour", "A guided look at what happens between the ticket desk and the cinema screen.", "Meet in the foyer for a walkthrough of the screening process and the projection booth."],
    ["Family Matinee", "Family", "An early screening for families with a quieter start and a short break.", "Arrive early to choose your seats and settle in before the feature."],
  ].map(([title, category, summary, description], index) => ({
    slug: slugify(title), title, category, summary, description, date: offsetDate(day, 3 + index * 4),
    time: index === 2 ? "10:30 AM" : "6:00 PM", timeZone: "Asia/Colombo",
    location: `${demoScreens[index % demoScreens.length].name} · Arena Laserplex`,
    imageUrl: "", imageAlt: "", featured: index === 0,
  }));

  return { movies, showtimes, news, events };
}

export function getDemoSeats(screenName: string) {
  const screen = demoScreens.find((item) => item.name === screenName);
  if (!screen) return [];
  return Array.from({ length: screen.rows * screen.columns }, (_, index) =>
    String.fromCharCode(65 + Math.floor(index / screen.columns)) + (index % screen.columns + 1),
  );
}

export function createDemoTicket(
  tickets: DemoTicket[],
  showtime: DemoShowtime,
  movieTitle: string,
  selectedSeats: string[],
  id: string,
  now = Date.now(),
): DemoTicket {
  if (Date.parse(showtime.startsAt) <= now) throw new Error("This showtime has already started.");
  const seatMap = new Set(getDemoSeats(showtime.screenName));
  const existing = new Set(tickets.filter((ticket) => ticket.showtimeId === showtime.id).flatMap((ticket) => ticket.seats));
  if (!selectedSeats.length || new Set(selectedSeats).size !== selectedSeats.length ||
      selectedSeats.some((seat) => !seatMap.has(seat) || existing.has(seat))) {
    throw new Error("Select available seats for this showtime.");
  }
  return {
    id, showtimeId: showtime.id, movieTitle, startsAt: showtime.startsAt, screenName: showtime.screenName,
    seats: selectedSeats, totalMinor: showtime.priceMinor * selectedSeats.length,
  };
}
