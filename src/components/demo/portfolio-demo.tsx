"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/common/button";
import { Card } from "@/components/common/card";
import { Container } from "@/components/common/container";
import { PageHeader } from "@/components/common/page-header";
import { DemoAdmin } from "@/components/demo/demo-admin";
import { DemoBooking, DemoTicketDetails } from "@/components/demo/demo-booking";
import { useDemoStore } from "@/components/demo/demo-store-provider";
import { EventList } from "@/components/event/event-list";
import { ComingSoon } from "@/components/home/coming-soon";
import { Events } from "@/components/home/events";
import { FeaturedScreens } from "@/components/home/featured-screens";
import { Hero } from "@/components/home/hero";
import { HomeSectionReveal } from "@/components/home/home-scroll-motion";
import { NowShowing } from "@/components/home/now-showing";
import { PublicShell } from "@/components/layout/public-shell";
import { MovieCategoryNav } from "@/components/movie/movie-catalog-page";
import { MovieDetails } from "@/components/movie/movie-details";
import { MovieGrid } from "@/components/movie/movie-grid";
import { NewsList } from "@/components/news/news-list";
import { createDemoSeed, demoScreens } from "@/lib/browser-demo";

function DemoPage({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <main>
      <Container className="space-y-6 pb-16 pt-8 sm:pt-12">
        <PageHeader title={title} description={description} />
        {children}
      </Container>
    </main>
  );
}

export function PortfolioDemo({ route, day }: { route: string[]; day: string }) {
  const { changes, ready, storageError } = useDemoStore();
  const seed = createDemoSeed(day);
  const [section, slug, ticketId] = route;
  const path = `/${route.join("/")}`;
  const movies = [...changes.movies, ...seed.movies];
  const showtimes = [...changes.showtimes, ...seed.showtimes]
    .sort((left, right) => left.startsAt.localeCompare(right.startsAt));
  const upcomingShowtimes = showtimes.filter((showtime) => showtime.startsAt.slice(0, 10) >= day);
  const catalogue = movies.map((movie) => ({
    ...movie,
    releaseDate: new Date(`${movie.releaseDate}T00:00:00Z`),
    screeningLanguages: [...new Set(upcomingShowtimes
      .filter((showtime) => showtime.movieId === movie.id).map((showtime) => showtime.language))],
  }));
  const activeMovies = catalogue.filter((movie) => movie.releaseDate.toISOString().slice(0, 10) <= day);
  const upcomingMovies = catalogue.filter((movie) => movie.releaseDate.toISOString().slice(0, 10) > day);

  if (section === "admin") {
    return <DemoAdmin day={day} route={route} seed={seed} movies={movies} showtimes={showtimes} tickets={changes.tickets} />;
  }

  let content: ReactNode;
  const missing = <DemoPage title={!ready && !storageError ? "Loading this browser’s demo…" : "This item is unavailable"}>
    <Button asChild variant="outline"><Link href="/movies">Browse movies</Link></Button>
  </DemoPage>;

  if (!section) {
    content = <main className="home-page">
      <Hero slides={activeMovies.map((movie) => ({
        ...movie, backdropUrl: movie.backdropUrl ?? movie.posterUrl ?? "/images/screens/xl-screen.jpg",
        rating: null, trailerUrl: null,
      }))} />
      <HomeSectionReveal><NowShowing movies={activeMovies} /></HomeSectionReveal>
      <HomeSectionReveal><ComingSoon movies={upcomingMovies} /></HomeSectionReveal>
      <FeaturedScreens screens={demoScreens} />
      <HomeSectionReveal><Events events={seed.events} /></HomeSectionReveal>
      <HomeSectionReveal><NewsList articles={seed.news} /></HomeSectionReveal>
    </main>;
  } else if (section === "movies" && slug) {
    const movie = catalogue.find((entry) => entry.slug === slug);
    content = movie ? <MovieDetails movie={movie} youtubeKey={null} showtimes={upcomingShowtimes
      .filter((showtime) => showtime.movieId === movie.id && Date.parse(showtime.startsAt) > Date.now())
      .map((showtime) => ({ ...showtime, startsAt: new Date(showtime.startsAt), endsAt: new Date(showtime.endsAt) }))} /> : missing;
  } else if (section === "movies" || section === "movies-now-playing" || section === "movies-coming-soon") {
    const category = section === "movies" ? "all" : section === "movies-now-playing" ? "now" : "coming";
    content = <DemoPage title={category === "all" ? "Movies" : category === "now" ? "Now Showing" : "Coming Soon"}>
      <MovieCategoryNav active={category} />
      <MovieGrid movies={category === "all" ? catalogue : category === "now" ? activeMovies : upcomingMovies} />
    </DemoPage>;
  } else if (section === "news" || section === "event") {
    if (slug) {
      const article = seed.news.find((item) => item.slug === slug);
      const event = seed.events.find((item) => item.slug === slug);
      if (section === "news" && article) {
        content = <DemoPage title={article.title} description={article.category}>
          {article.content.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </DemoPage>;
      } else if (section === "event" && event) {
        content = <DemoPage title={event.title} description={event.summary}>
          <p>{event.date} · {event.time} · {event.location}</p>
          <p>{event.description}</p>
        </DemoPage>;
      } else {
        content = missing;
      }
    } else {
      content = section === "news" ? <NewsList articles={seed.news} /> : <EventList events={seed.events} />;
    }
  } else if (section === "booking" && slug === "confirmation") {
    const ticket = changes.tickets.find((item) => item.id === ticketId);
    content = ticket ? <DemoPage title="Booking confirmed" description="Your test ticket is saved in this browser.">
      <DemoTicketDetails ticket={ticket} />
    </DemoPage> : missing;
  } else if (section === "booking") {
    const showtime = upcomingShowtimes.find((item) => item.id === slug && Date.parse(item.startsAt) > Date.now());
    const movie = movies.find((item) => item.id === showtime?.movieId);
    content = showtime && movie ? <DemoPage title={movie.title} description="Choose seats for a test booking.">
      <DemoBooking key={showtime.id} showtime={showtime} movieTitle={movie.title} />
    </DemoPage> : missing;
  } else if (["my-account", "my-account-2", "login", "register"].includes(section)) {
    content = <DemoPage title="My tickets" description="Test tickets are kept in this browser.">
      {changes.tickets.length ? <ul className="grid max-w-2xl gap-3">
        {changes.tickets.map((ticket) => <li key={ticket.id}>
          <Card className="p-4">
            <Link className="font-medium underline underline-offset-4" href={`/booking/confirmation/${ticket.id}`}>{ticket.movieTitle}</Link>
            <p className="mb-0 mt-2 text-sm">{ticket.screenName} · Seats {ticket.seats.join(", ")}</p>
          </Card>
        </li>)}
      </ul> : <p>{!ready && !storageError ? "Loading your tickets…" : "You don’t have any test tickets yet."}</p>}
      <Button asChild variant="outline"><Link href="/movies">Browse movies</Link></Button>
    </DemoPage>;
  } else if (section === "contact") {
    content = <DemoPage title="Contact Arena Laserplex" description="This cinema website is a portfolio project in testing.">
      <Button asChild variant="outline"><Link href="/about">About the project</Link></Button>
    </DemoPage>;
  } else {
    content = missing;
  }

  return <PublicShell path={section === "login" || section === "register" ? "/my-account" : path}>{content}</PublicShell>;
}
