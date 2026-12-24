import { z } from "zod";
import { isValidMediaObjectKey } from "@/lib/media-keys";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length > 0 ? value : null));

const runtimeMinutes = z.coerce
  .number()
  .int()
  .min(1, "Enter a runtime in minutes so this movie can be scheduled.")
  .max(2_147_483_647);

const optionalReleaseDate = z.preprocess(
  (value) => {
    if (typeof value !== "string" || value.trim() === "") {
      return null;
    }

    const date = new Date(`${value}T00:00:00.000Z`);
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      return value;
    }

    return date;
  },
  z.date().nullable(),
);

const imagePath = (category: "movie-poster" | "movie-backdrop") =>
  optionalText(500).refine(
    (value) => value === null || isValidMediaObjectKey(value, category),
    "Upload a local image.",
  );

const genres = z.string().max(2500).transform((value) =>
  value.split(",").map((genre) => genre.trim()).filter(Boolean),
).pipe(z.array(z.string().max(80)).max(30));

export const tmdbIdSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{0,9}$/, "Enter a valid TMDB movie ID.")
  .transform(Number)
  .pipe(z.number().max(2_147_483_647, "Enter a valid TMDB movie ID."));

export const movieFormSchema = z.object({
  tmdbId: z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
    tmdbIdSchema.optional(),
  ),
  title: z.string().trim().min(1, "Enter a movie title.").max(200),
  overview: z.string().trim().min(1, "Enter a movie overview.").max(10_000),
  genres,
  releaseDate: optionalReleaseDate,
  posterPath: imagePath("movie-poster"),
  backdropPath: imagePath("movie-backdrop"),
  runtimeMinutes,
  originalLanguage: optionalText(10),
});

export const movieIdSchema = z.string().uuid("Choose a valid movie.");
export const movieRecordSchema = movieFormSchema.superRefine(
  (movie, context) => {
    if (!movie.releaseDate) {
      context.addIssue({
        code: "custom",
        message: "Enter a release date.",
        path: ["releaseDate"],
      });
    }
  },
);

export const releasedMovieSchema = movieRecordSchema.superRefine(
  (movie, context) => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (movie.releaseDate && movie.releaseDate > today) {
      context.addIssue({
        code: "custom",
        message:
          "Released movies need a release date of today or earlier. Add future releases under Upcoming.",
        path: ["releaseDate"],
      });
    }
  },
);

export const upcomingMovieSchema = movieRecordSchema.superRefine(
  (movie, context) => {
    if (movie.releaseDate && movie.releaseDate <= new Date()) {
      context.addIssue({
        code: "custom",
        message: "Upcoming movies must have a future release date.",
        path: ["releaseDate"],
      });
    }
  },
);

export type MovieFormInput = z.infer<typeof movieFormSchema>;
