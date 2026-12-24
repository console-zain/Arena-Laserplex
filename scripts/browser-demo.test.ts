import assert from "node:assert/strict";
import test from "node:test";
import { createDemoSeed, createDemoTicket, getDemoSeats } from "../src/lib/browser-demo";

const today = "2026-12-24";
const sample = createDemoSeed(today);

test("provides six films, twelve showtimes, three events, and three news posts", () => {
  assert.equal(sample.movies.length, 6);
  assert.equal(sample.showtimes.length, 12);
  assert.equal(sample.events.length, 3);
  assert.equal(sample.news.length, 3);
  assert.equal(sample.movies.filter((movie) => movie.releaseDate <= today).length, 4);
  for (const showtime of sample.showtimes) {
    const movie = sample.movies.find((entry) => entry.id === showtime.movieId);
    assert.ok(movie && showtime.startsAt.slice(0, 10) >= movie.releaseDate);
    assert.ok(showtime.startsAt.slice(0, 10) > today);
  }
});

test("books a target showtime once per valid seat and preserves ticket details", () => {
  const showtime = sample.showtimes[0];
  const now = Date.parse(today);
  const seat = getDemoSeats(showtime.screenName)[0];
  const ticket = createDemoTicket([], showtime, sample.movies[0].title, [seat], "test-ticket", now);
  assert.equal(ticket.movieTitle, sample.movies[0].title);
  assert.equal(ticket.totalMinor, showtime.priceMinor);
  assert.throws(() => createDemoTicket([ticket], showtime, ticket.movieTitle, [seat], "duplicate", now), /available seats/);
  assert.throws(() => createDemoTicket([], showtime, ticket.movieTitle, ["ZZ99"], "invalid", now), /available seats/);
  assert.throws(() => createDemoTicket([], showtime, ticket.movieTitle, [seat], "expired", Date.parse(showtime.startsAt)), /already started/);
});
