import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const baseUrl = "http://localhost:3000";
const prisma = new PrismaClient();
const title = "Smoke Test " + randomUUID();
let movieId;
let imageKey;

const entities = { "&quot;": '"', "&#x27;": "'", "&amp;": "&", "&lt;": "<", "&gt;": ">" };
function attribute(tag, name) {
  return tag.match(new RegExp('\\b' + name + '="([^"]*)"'))?.[1]
    .replace(/&(?:quot|amp|lt|gt|#x27);/g, (entity) => entities[entity]);
}

async function read(path, cookie) {
  const response = await fetch(baseUrl + path, { headers: cookie ? { cookie } : {} });
  assert.equal(response.status, 200, path);
  return response.text();
}

async function submit(path, marker, fields, cookie) {
  const markup = await read(path, cookie);
  const form = markup.match(/<form\b[^>]*>[\s\S]*?<\/form>/g)
    ?.find((item) => item.includes('name="' + marker + '"') && item.includes("$ACTION_"));
  assert.ok(form, "Missing form for " + marker + " on " + path);
  const body = new FormData();
  for (const tag of form.match(/<input\b[^>]*>/g) ?? []) {
    const name = attribute(tag, "name");
    if (name?.startsWith("$ACTION_")) body.append(name, attribute(tag, "value") ?? "");
  }
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  const response = await fetch(baseUrl + path, {
    method: "POST",
    headers: { origin: baseUrl, ...(cookie ? { cookie } : {}) },
    body,
    redirect: "manual",
  });
  assert.ok(response.status < 400, path + " returned " + response.status);
  return response;
}

try {
  const homepage = await read("/");
  assert.match(homepage, /In testing/);
  assert.match(homepage, /href="\/admin\/dashboard"[^>]*>test Admin Page/);
  assert.match(await read("/admin/dashboard"), /href="\/"[^>]*>Back to User Page/);

  const image = new FormData();
  image.set("category", "movie-poster");
  image.set("file", new Blob([
    Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X0xkAAAAASUVORK5CYII=", "base64"),
  ], { type: "image/png" }), "smoke.png");
  const uploaded = await fetch(baseUrl + "/api/admin/media", {
    method: "POST",
    headers: { origin: baseUrl },
    body: image,
  });
  assert.equal(uploaded.status, 201, "Local artwork upload");
  const upload = await uploaded.json();
  imageKey = upload.key;
  const artwork = await fetch(baseUrl + upload.url);
  assert.equal(artwork.status, 200, "Local artwork retrieval");
  assert.equal(artwork.headers.get("content-type"), "image/png");

  await submit("/admin/movies/create", "title", {
    title,
    overview: "Fictional movie for the local smoke test.",
    releaseDate: "2020-01-01",
    genres: "Drama, Adventure",
    posterPath: imageKey,
    backdropPath: "",
    runtimeMinutes: "90",
    originalLanguage: "en",
  });
  const movie = await prisma.movie.findFirstOrThrow({ where: { title } });
  movieId = movie.id;
  assert.deepEqual(movie.genres, ["Drama", "Adventure"]);
  const screen = await prisma.screen.findUniqueOrThrow({ where: { code: "L" } });
  const start = new Date(Date.now() + 30 * 86_400_000).toISOString();
  await submit("/admin/showtimes", "movieId", {
    movieId,
    screenId: screen.id,
    date: start.slice(0, 10),
    startTime: start.slice(11, 16),
    language: "en",
    price: "1500",
  });
  const showtime = await prisma.showtime.findFirstOrThrow({
    where: { movieId },
    include: { showtimeSeats: { take: 1 } },
  });
  assert.match(await read("/"), new RegExp(title));
  assert.match(await read("/movies/" + movie.slug), new RegExp("/booking/" + showtime.id));

  const hold = await submit("/booking/" + showtime.id, "seatIds", {
    showtimeId: showtime.id,
    seatIds: JSON.stringify([showtime.showtimeSeats[0].seatId]),
    idempotencyKey: randomUUID(),
  });
  const summary = hold.headers.get("location");
  assert.match(summary ?? "", /\/summary\?bookingId=/);
  const cookie = hold.headers.getSetCookie().map((line) => line.split(";")[0]).join("; ");
  assert.ok(cookie, "A guest session cookie was issued without signing in");
  const bookingId = new URL(summary, baseUrl).searchParams.get("bookingId");
  const confirmation = await submit(summary, "bookingId", { bookingId }, cookie);
  const ticket = confirmation.headers.get("location");
  assert.equal(ticket, "/booking/confirmation/" + bookingId);
  assert.match(await read(ticket, cookie), /Booking confirmed/);
  assert.doesNotMatch(await read(ticket), /Booking confirmed · Step 3/);
  assert.match(await read("/my-account", cookie), new RegExp(title));

  const seat = await prisma.showtimeSeat.findUniqueOrThrow({
    where: { id: showtime.showtimeSeats[0].id },
  });
  assert.equal(seat.status, "BOOKED");
  console.log("Passed: local artwork, admin movie and showtime, guest booking, ticket ownership.");
} finally {
  if (movieId) {
    await prisma.$transaction(async (db) => {
      const bookings = await db.booking.findMany({
        where: { showtime: { movieId } },
        select: { id: true, userId: true },
      });
      const bookingIds = bookings.map(({ id }) => id);
      const userIds = bookings.map(({ userId }) => userId);
      await db.bookingSeat.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await db.showtimeSeat.deleteMany({ where: { showtime: { movieId } } });
      await db.booking.deleteMany({ where: { id: { in: bookingIds } } });
      await db.showtime.deleteMany({ where: { movieId } });
      await db.movie.delete({ where: { id: movieId } });
      await db.user.deleteMany({
        where: { id: { in: userIds }, isAnonymous: true, bookings: { none: {} } },
      });
    });
  }
  if (imageKey) {
    await fetch(baseUrl + "/api/admin/media", {
      method: "DELETE",
      headers: { origin: baseUrl, "content-type": "application/json" },
      body: JSON.stringify({ key: imageKey, category: "movie-poster" }),
    });
  }
  await prisma.$disconnect();
}
