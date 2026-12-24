import type { Metadata } from "next";
import { ComingSoon } from "@/components/home/coming-soon";
import { Events } from "@/components/home/events";
import { FeaturedScreens } from "@/components/home/featured-screens";
import { Hero, type HomeHeroSlide } from "@/components/home/hero";
import { HomeSectionReveal } from "@/components/home/home-scroll-motion";
import { NowShowing } from "@/components/home/now-showing";
import { siteConfig } from "@/config/site";
import { db } from "@/lib/db";
import { toCinemaEvent } from "@/lib/public-content";
import {
  listPublishedComingSoonMovies,
  listPublishedNowShowingMovies,
} from "@/server/services/movies";
import { listPublishedEvents } from "@/server/services/events";

export const metadata: Metadata = {
  title: "Movies & Showtimes",
  description:
    "Find films currently showing, upcoming releases, and events at Arena Laserplex.",
  openGraph: {
    title: siteConfig.name,
    description:
      "Find films currently showing, upcoming releases, and events at Arena Laserplex.",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [nowPlaying, upcoming, eventRecords, screens] = await Promise.all([
    listPublishedNowShowingMovies(),
    listPublishedComingSoonMovies(4),
    listPublishedEvents(true),
    db.screen.findMany({
      where: { isActive: true },
      select: { code: true, name: true, capacity: true },
      orderBy: { code: "asc" },
    }),
  ]);
  const slides: HomeHeroSlide[] = nowPlaying.map((movie) => ({
    ...movie,
    rating: null,
    trailerUrl: null,
  }));

  const events = eventRecords.slice(0, 3).map((event) => toCinemaEvent(event));

  return (
    <main className="home-page">
      <Hero slides={slides} />
      <HomeSectionReveal>
        <NowShowing movies={slides} />
      </HomeSectionReveal>
      <HomeSectionReveal>
        <ComingSoon movies={upcoming} />
      </HomeSectionReveal>
      <FeaturedScreens screens={screens} />
      <HomeSectionReveal>
        <Events events={events} />
      </HomeSectionReveal>
    </main>
  );
}
