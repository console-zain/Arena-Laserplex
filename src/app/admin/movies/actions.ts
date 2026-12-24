"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminActionError, type AdminActionState } from "@/lib/admin-action-state";
import { MAX_IMAGE_SIZE_BYTES, uploadImage } from "@/server/services/media";
import { getMovieDetails, TMDBRequestError } from "@/services/movie-service";
import { requireAdmin } from "@/server/auth/guards";
import {
  createReleasedMovieRecord,
  createUpcomingMovieRecord,
  deleteMovieRecord,
  updateMovieRecord,
} from "@/server/services/movies";
import {
  movieIdSchema,
  movieRecordSchema,
  releasedMovieSchema,
  tmdbIdSchema,
  upcomingMovieSchema,
} from "@/server/validation/movies";

function refreshMoviePages() {
  revalidatePath("/");
  revalidatePath("/movies");
  revalidatePath("/movies-now-playing");
  revalidatePath("/movies-coming-soon");
  revalidatePath("/movies/[slug]", "page");
  revalidatePath("/admin/movies");
  revalidatePath("/admin/upcoming");
  revalidatePath("/admin/dashboard");
}

export async function createMovieAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const session = await requireAdmin();
  try {
    const input = releasedMovieSchema.parse(Object.fromEntries(formData));
    await createReleasedMovieRecord(input, session.user.id);
  } catch (error) {
    return getAdminActionError(error);
  }

  refreshMoviePages();
  redirect("/admin/movies");
}

export async function createUpcomingMovieAction(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const session = await requireAdmin();
  try {
    const input = upcomingMovieSchema.parse(Object.fromEntries(formData));
    await createUpcomingMovieRecord(input, session.user.id);
  } catch (error) {
    return getAdminActionError(error);
  }

  refreshMoviePages();
  redirect("/admin/upcoming");
}

export async function updateMovieAction(
  id: string,
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireAdmin();
  try {
    const movieId = movieIdSchema.parse(id);
    const input = movieRecordSchema.parse(Object.fromEntries(formData));
    await updateMovieRecord(movieId, input);
  } catch (error) {
    return getAdminActionError(error);
  }

  refreshMoviePages();
  redirect("/admin/movies");
}

async function importTmdbArtwork(
  path: string | null,
  category: "movie-poster" | "movie-backdrop",
) {
  if (!path || !/^\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(path)) return null;

  const size = category === "movie-poster" ? "w500" : "w1280";
  const response = await fetch(`https://image.tmdb.org/t/p/${size}${path}`, {
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok || !response.body) return null;

  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;

      bytes += value.byteLength;
      if (bytes > MAX_IMAGE_SIZE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }

  return uploadImage(new File(chunks, path.slice(1)), category);
}

export async function fetchTmdbMovieAction(formData: FormData) {
  await requireAdmin();
  const tmdbId = tmdbIdSchema.safeParse(formData.get("tmdbId"));
  if (!tmdbId.success) return { error: "Enter a valid TMDB movie ID." };
  if (!process.env.TMDB_API_KEY) {
    return { error: "TMDB import is unavailable until an API key is configured." };
  }

  try {
    const movie = await getMovieDetails(tmdbId.data);
    const [poster, backdrop] = await Promise.allSettled([
      formData.has("skipPoster") ? null : importTmdbArtwork(movie.poster_path, "movie-poster"),
      formData.has("skipBackdrop") ? null : importTmdbArtwork(movie.backdrop_path, "movie-backdrop"),
    ]);
    return {
      movie: {
        title: movie.title,
        overview: movie.overview,
        genres: movie.genres.map(({ name }) => name).join(", "),
        releaseDate: movie.release_date,
        runtimeMinutes: movie.runtime ? String(movie.runtime) : "",
        originalLanguage: movie.original_language,
      },
      poster: poster.status === "fulfilled" ? poster.value : null,
      backdrop: backdrop.status === "fulfilled" ? backdrop.value : null,
      artworkWarning:
        (movie.poster_path && !formData.has("skipPoster") && (poster.status !== "fulfilled" || !poster.value)) ||
        (movie.backdrop_path && !formData.has("skipBackdrop") && (backdrop.status !== "fulfilled" || !backdrop.value))
          ? "Movie details imported. Some artwork was unavailable and can be uploaded manually."
          : null,
    };
  } catch (error) {
    return {
      error: error instanceof TMDBRequestError && error.status === 404
        ? "No movie was found for that TMDB ID."
        : "TMDB could not load the movie. Try again or enter the details manually.",
    };
  }
}

export async function deleteMovieAction(
  id: string,
  _previousState: AdminActionState,
  _formData: FormData,
): Promise<AdminActionState> {
  await requireAdmin();
  try {
    await deleteMovieRecord(movieIdSchema.parse(id));
  } catch (error) {
    return getAdminActionError(error);
  }

  refreshMoviePages();
  return {};
}
