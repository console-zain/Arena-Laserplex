import { PrismaClient, type Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";

const prisma = new PrismaClient();

const screenLayouts = [
  { code: "L", name: "L Screen", capacity: 120, rows: 8, seatsPerRow: 15 },
  { code: "XL", name: "XL Screen", capacity: 240, rows: 12, seatsPerRow: 20 },
] as const;

const rowLabels = "ABCDEFGHJKLMNPQRSTUVWXYZ";

async function seedScreen(layout: (typeof screenLayouts)[number]) {
  const screen = await prisma.screen.upsert({
    where: { code: layout.code },
    update: {
      name: layout.name,
      capacity: layout.capacity,
      isActive: true,
    },
    create: {
      code: layout.code,
      name: layout.name,
      capacity: layout.capacity,
    },
  });

  const seats: Prisma.SeatCreateManyInput[] = [];

  for (let rowIndex = 0; rowIndex < layout.rows; rowIndex += 1) {
    const rowLabel = rowLabels[rowIndex];

    if (!rowLabel) {
      throw new Error(`Missing row label for ${layout.name}.`);
    }

    for (let seatNumber = 1; seatNumber <= layout.seatsPerRow; seatNumber += 1) {
      seats.push({
        screenId: screen.id,
        rowLabel,
        seatNumber,
        type:
          rowIndex === layout.rows - 1 && seatNumber <= 2
            ? "ACCESSIBLE"
            : "STANDARD",
      });
    }
  }

  const existing = await prisma.seat.findMany({
    where: { screenId: screen.id },
    select: { rowLabel: true, seatNumber: true },
  });
  const existingLabels = new Set(existing.map((seat) => `${seat.rowLabel}-${seat.seatNumber}`));
  await prisma.seat.createMany({
    data: seats.filter((seat) => !existingLabels.has(`${seat.rowLabel}-${seat.seatNumber}`)),
  });

  const activeSeatCount = await prisma.seat.count({
    where: { screenId: screen.id, isActive: true },
  });

  if (activeSeatCount !== layout.capacity) {
    throw new Error(
      `${layout.name} has ${activeSeatCount} active seats; expected ${layout.capacity}.`,
    );
  }
}

async function main() {
  await writeFile("prisma/.demo-auth-secret", randomBytes(32).toString("hex"), {
    flag: "wx",
    mode: 0o600,
  }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "EEXIST") throw error;
  });

  await prisma.user.upsert({
    where: { email: "admin@arena-demo.invalid" },
    update: {},
    create: { name: "Demo Admin", email: "admin@arena-demo.invalid", role: "ADMIN" },
  });

  for (const layout of screenLayouts) {
    await seedScreen(layout);
  }
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
