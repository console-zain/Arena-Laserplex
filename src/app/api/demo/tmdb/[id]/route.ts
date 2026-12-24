import { getMovieDetails, TMDBRequestError } from "@/services/movie-service";
import { tmdbIdSchema } from "@/server/validation/movies";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = tmdbIdSchema.safeParse((await params).id);
  if (!id.success) return Response.json({ error: "Enter a valid TMDB movie ID." }, { status: 400 });
  if (!process.env.TMDB_API_KEY) {
    return Response.json({ error: "TMDB import is unavailable. You can enter the movie details manually." }, { status: 503 });
  }

  try {
    const movie = await getMovieDetails(id.data);
    return Response.json({
      title: movie.title,
      overview: movie.overview,
      genres: movie.genres.map(({ name }) => name).join(", "),
      releaseDate: movie.release_date,
      runtimeMinutes: movie.runtime || "",
      originalLanguage: movie.original_language,
      posterPath: movie.poster_path,
      backdropPath: movie.backdrop_path,
    });
  } catch (error) {
    if (error instanceof TMDBRequestError && error.status === 404) {
      return Response.json({ error: "No movie was found for that TMDB ID." }, { status: 404 });
    }
    return Response.json({ error: "TMDB could not load this movie. Try again or enter it manually." }, { status: 502 });
  }
}
