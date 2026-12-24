"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/common/button";
import { Card } from "@/components/common/card";
import { useDemoStore } from "@/components/demo/demo-store-provider";
import { createDemoTicket, demoScreens, getDemoSeats, type DemoShowtime, type DemoTicket } from "@/lib/browser-demo";

const formatPrice = (minor: number) => new Intl.NumberFormat("en", { style: "currency", currency: "LKR" }).format(minor / 100);
const formatTime = (date: string) => new Date(date).toLocaleString("en", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" });

export function DemoBooking({ showtime, movieTitle }: { showtime: DemoShowtime; movieTitle: string }) {
  const { changes, ready, save, storageError } = useDemoStore();
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const seats = getDemoSeats(showtime.screenName);
  const columns = demoScreens.find((screen) => screen.name === showtime.screenName)?.columns ?? 8;
  const booked = new Set(changes.tickets.filter((ticket) => ticket.showtimeId === showtime.id).flatMap((ticket) => ticket.seats));

  async function confirm() {
    setPending(true);
    setError("");
    const id = crypto.randomUUID();
    try {
      await save((data) => ({
        ...data,
        tickets: [...data.tickets, createDemoTicket(data.tickets, showtime, movieTitle, selected, id)],
      }));
      router.push(`/booking/confirmation/${id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save this test booking.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <p className="m-0 text-sm">{formatTime(showtime.startsAt)} UTC · {showtime.screenName}</p>
      <Card className="p-4 sm:p-6">
        <div className="mx-auto mb-6 max-w-lg rounded-t-xl border-t-4 border-[var(--v3-accent-primary)] py-2 text-center text-sm">Screen</div>
        <div role="group" aria-label="Choose seats" className="mx-auto grid max-w-lg gap-1 sm:gap-2"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {seats.map((seat) => {
            const unavailable = booked.has(seat);
            const chosen = selected.includes(seat);
            return (
              <button key={seat} type="button" aria-label={unavailable ? `Seat ${seat}, booked` : `Seat ${seat}`}
                aria-pressed={chosen} disabled={!ready || unavailable || pending}
                className={`min-h-9 rounded border text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--v3-focus-ring)] sm:min-h-11 ${chosen
                  ? "border-[var(--v3-accent-primary)] bg-[var(--v3-cta-primary-bg)] text-[var(--v3-cta-primary-text)]"
                  : "border-[var(--v3-border)] bg-[var(--v3-surface)] disabled:opacity-40"}`}
                onClick={() => setSelected((current) => chosen ? current.filter((item) => item !== seat) : [...current, seat])}>
                {seat}
              </button>
            );
          })}
        </div>
      </Card>
      <p aria-live="polite" className="m-0 text-sm">
        {selected.length ? `Seats ${selected.join(", ")} · ${formatPrice(showtime.priceMinor * selected.length)}` : "Select your seats to continue."}
      </p>
      {error || storageError ? <p role="alert" className="m-0 text-sm">{error || "Enable browser storage to save your test ticket."}</p> : null}
      <Button type="button" disabled={!ready || !selected.length || pending} onClick={confirm}>
        {pending ? "Confirming…" : "Confirm test booking"}
      </Button>
    </div>
  );
}

export function DemoTicketDetails({ ticket }: { ticket: DemoTicket }) {
  return (
    <Card className="space-y-4 p-6">
      <p className="m-0 text-xl font-semibold">{ticket.movieTitle}</p>
      <p className="m-0">{formatTime(ticket.startsAt)} UTC · {ticket.screenName}</p>
      <p className="m-0">Seats {ticket.seats.join(", ")} · {formatPrice(ticket.totalMinor)}</p>
      <p className="m-0 text-sm">Reference {ticket.id.slice(0, 8).toUpperCase()} · Test ticket · No payment collected</p>
      <Button asChild variant="outline"><Link href="/my-account">View my tickets</Link></Button>
    </Card>
  );
}
