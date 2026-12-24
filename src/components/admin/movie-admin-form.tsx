"use client";

import { useActionState, useState, useTransition } from "react";
import { fetchTmdbMovieAction } from "@/app/admin/movies/actions";
import type { AdminActionState } from "@/lib/admin-action-state";
import { MediaImageField } from "@/components/admin/media-image-field";
import { getMovieImageUrl } from "@/lib/movie-images";

type MovieAction = (
  state: AdminActionState,
  formData: FormData,
) => Promise<AdminActionState>;

interface MovieAdminFormProps {
  action: MovieAction;
  initialValues?: Partial<MovieFormValues>;
  initialPreviewUrls?: {
    poster: string | null;
    backdrop: string | null;
  };
  submitLabel?: string;
}

interface MovieFormValues {
  tmdbId: string;
  title: string;
  overview: string;
  genres: string;
  releaseDate: string;
  posterPath: string;
  backdropPath: string;
  runtimeMinutes: string;
  originalLanguage: string;
}

const initialFormValues: MovieFormValues = {
  tmdbId: "",
  title: "",
  overview: "",
  genres: "",
  releaseDate: "",
  posterPath: "",
  backdropPath: "",
  runtimeMinutes: "",
  originalLanguage: "",
};

const inputClassName =
  "mt-1.5 min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500";

export function MovieAdminForm({
  action,
  initialValues,
  initialPreviewUrls,
  submitLabel = "Save movie",
}: MovieAdminFormProps) {
  const [values, setValues] = useState({
    ...initialFormValues,
    ...initialValues,
  });
  const [state, formAction, isSaving] = useActionState<AdminActionState, FormData>(
    action,
    {},
  );
  const [imagePreviews, setImagePreviews] = useState({
    poster:
      initialPreviewUrls?.poster ??
      getMovieImageUrl(initialValues?.posterPath ?? null),
    backdrop:
      initialPreviewUrls?.backdrop ??
      getMovieImageUrl(initialValues?.backdropPath ?? null),
  });
  const [uploadingFields, setUploadingFields] = useState<string[]>([]);
  const [isImporting, startImport] = useTransition();
  const [importMessage, setImportMessage] = useState("");

  function importMovie() {
    const data = new FormData();
    data.set("tmdbId", values.tmdbId);
    if (values.posterPath) data.set("skipPoster", "1");
    if (values.backdropPath) data.set("skipBackdrop", "1");
    setImportMessage("");

    startImport(async () => {
      try {
        const result = await fetchTmdbMovieAction(data);
        if (!result.movie) {
          setImportMessage(result.error);
          return;
        }

        setValues((current) => ({
          ...current,
          ...result.movie,
          posterPath: current.posterPath || result.poster?.key || "",
          backdropPath: current.backdropPath || result.backdrop?.key || "",
        }));
        setImagePreviews((current) => ({
          poster: current.poster ?? result.poster?.url ?? null,
          backdrop: current.backdrop ?? result.backdrop?.url ?? null,
        }));
        setImportMessage(result.artworkWarning ?? "Movie details imported. Review them before saving.");
      } catch {
        setImportMessage("Unable to import from TMDB. Try again or enter the details manually.");
      }
    });
  }

  function updateValue(name: keyof MovieFormValues, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function updateUploadingField(name: string, uploading: boolean) {
    setUploadingFields((current) =>
      uploading
        ? current.includes(name)
          ? current
          : [...current, name]
        : current.filter((fieldName) => fieldName !== name),
    );
  }

  function renderFieldError(name: keyof MovieFormValues) {
    const message = state.fieldErrors?.[name];
    return message ? (
      <p
        className="mb-0 mt-1.5 text-sm text-rose-600 dark:text-rose-400"
        id={`movie-${name}-error`}
      >
        {message}
      </p>
    ) : null;
  }

  return (
    <form
      action={formAction}
      className="admin-form-card rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="m-0 text-base font-semibold text-slate-900 dark:text-slate-100">
            Movie details
          </h2>
          <p className="mb-0 mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Import from TMDB or enter details manually.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="movie-tmdbId">
            TMDB ID
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <input
              aria-describedby={state.fieldErrors?.tmdbId ? "movie-tmdbId-error" : undefined}
              aria-invalid={Boolean(state.fieldErrors?.tmdbId)}
              className={`${inputClassName} mt-0 min-w-0 flex-1`}
              disabled={isImporting}
              id="movie-tmdbId"
              inputMode="numeric"
              maxLength={10}
              name="tmdbId"
              onChange={(event) => updateValue("tmdbId", event.target.value)}
              value={values.tmdbId}
            />
            <button
              className="admin-icon-button min-h-10 rounded-md border px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-60"
              disabled={isSaving || isImporting || uploadingFields.length > 0 || !values.tmdbId.trim()}
              onClick={importMovie}
              type="button"
            >
              {isImporting ? "Fetching…" : "Fetch TMDB ID"}
            </button>
          </div>
          {renderFieldError("tmdbId")}
          <p className="mb-0 mt-1.5 text-sm" role="status">{importMessage}</p>
        </div>
        <div>
          <label
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
            htmlFor="movie-title"
          >
            Title
          </label>
          <input
            aria-describedby={
              state.fieldErrors?.title ? "movie-title-error" : undefined
            }
            aria-invalid={Boolean(state.fieldErrors?.title)}
            className={inputClassName}
            id="movie-title"
            maxLength={200}
            name="title"
            onChange={(event) => updateValue("title", event.target.value)}
            required
            value={values.title}
          />
          {renderFieldError("title")}
        </div>

        <div className="sm:col-span-2">
          <label
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
            htmlFor="movie-overview"
          >
            Overview
          </label>
          <textarea
            aria-describedby={
              state.fieldErrors?.overview ? "movie-overview-error" : undefined
            }
            aria-invalid={Boolean(state.fieldErrors?.overview)}
            className={`${inputClassName} min-h-32 resize-y`}
            id="movie-overview"
            maxLength={10000}
            name="overview"
            onChange={(event) => updateValue("overview", event.target.value)}
            required
            rows={5}
            value={values.overview}
          />
          {renderFieldError("overview")}
        </div>

        <div className="sm:col-span-2">
          <label className="text-sm font-medium" htmlFor="movie-genres">
            Genres (comma-separated)
          </label>
          <input
            aria-describedby={state.fieldErrors?.genres ? "movie-genres-error" : undefined}
            aria-invalid={Boolean(state.fieldErrors?.genres)}
            className={inputClassName}
            id="movie-genres"
            maxLength={2500}
            name="genres"
            onChange={(event) => updateValue("genres", event.target.value)}
            value={values.genres}
          />
          {renderFieldError("genres")}
        </div>

        <div>
          <label
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
            htmlFor="movie-release-date"
          >
            Release date
          </label>
          <input
            aria-describedby={
              state.fieldErrors?.releaseDate
                ? "movie-releaseDate-error"
                : undefined
            }
            aria-invalid={Boolean(state.fieldErrors?.releaseDate)}
            className={inputClassName}
            id="movie-release-date"
            name="releaseDate"
            onChange={(event) => updateValue("releaseDate", event.target.value)}
            required
            type="date"
            value={values.releaseDate}
          />
          {renderFieldError("releaseDate")}
        </div>
        <div>
          <label
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
            htmlFor="movie-runtime"
          >
            Runtime (minutes)
          </label>
          <input
            aria-describedby={
              state.fieldErrors?.runtimeMinutes
                ? "movie-runtimeMinutes-error"
                : undefined
            }
            aria-invalid={Boolean(state.fieldErrors?.runtimeMinutes)}
            className={inputClassName}
            id="movie-runtime"
            min="1"
            name="runtimeMinutes"
            onChange={(event) => updateValue("runtimeMinutes", event.target.value)}
            required
            type="number"
            value={values.runtimeMinutes}
          />
          {renderFieldError("runtimeMinutes")}
        </div>
        <div>
          <label
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
            htmlFor="movie-language"
          >
            Original language
          </label>
          <input
            aria-describedby={
              state.fieldErrors?.originalLanguage
                ? "movie-originalLanguage-error"
                : undefined
            }
            aria-invalid={Boolean(state.fieldErrors?.originalLanguage)}
            className={inputClassName}
            id="movie-language"
            maxLength={10}
            name="originalLanguage"
            onChange={(event) =>
              updateValue("originalLanguage", event.target.value)
            }
            placeholder="e.g. en"
            value={values.originalLanguage}
          />
          {renderFieldError("originalLanguage")}
        </div>
        <MediaImageField
          category="movie-poster"
          label="Poster image"
          name="posterPath"
          onUploadingChange={updateUploadingField}
          onValueChange={(key, previewUrl) => {
            updateValue("posterPath", key);
            setImagePreviews((current) => ({ ...current, poster: previewUrl }));
          }}
          previewUrl={imagePreviews.poster}
          value={values.posterPath}
        />
        {renderFieldError("posterPath")}
        <MediaImageField
          category="movie-backdrop"
          label="Backdrop image"
          name="backdropPath"
          onUploadingChange={updateUploadingField}
          onValueChange={(key, previewUrl) => {
            updateValue("backdropPath", key);
            setImagePreviews((current) => ({ ...current, backdrop: previewUrl }));
          }}
          previewUrl={imagePreviews.backdrop}
          value={values.backdropPath}
        />
        {renderFieldError("backdropPath")}
      </div>

      {state.error ? (
        <p
          aria-live="polite"
          className="mb-0 mt-4 text-sm text-rose-600 dark:text-rose-400"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}
      <div className="mt-5">
        <button
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSaving || isImporting || uploadingFields.length > 0}
          type="submit"
        >
          {isSaving ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
