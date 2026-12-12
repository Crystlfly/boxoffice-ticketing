import "dotenv/config";
import bcrypt from "bcryptjs";
import { Role } from "../generated/prisma/enums.js";
import { prisma } from "../src/lib/prisma.js";

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main() {
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);
  const userPasswordHash = await bcrypt.hash("User@123", 10);

  await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      name: "Admin User",
      email: "admin@example.com",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {},
    create: {
      name: "Regular User",
      email: "user@example.com",
      passwordHash: userPasswordHash,
      role: Role.USER,
    },
  });

  const upcomingEvents = [
    {
      eventCode: "EVT-MUSIC-01",
      name: "Midnight Jazz Quartet",
      venue: "Blue Note Hall",
      category: "Music",
      dateTime: daysFromNow(7),
      ticketPrice: 45,
      totalSeats: 80,
      seatsAvailable: 80,
    },
    {
      eventCode: "EVT-TECH-01",
      name: "Full-Stack TypeScript Summit",
      venue: "Innovation Center",
      category: "Tech",
      dateTime: daysFromNow(14),
      ticketPrice: 120,
      totalSeats: 150,
      seatsAvailable: 150,
    },
    {
      eventCode: "EVT-SPORTS-01",
      name: "City Marathon Expo",
      venue: "Metro Stadium",
      category: "Sports",
      dateTime: daysFromNow(21),
      ticketPrice: 30,
      totalSeats: 200,
      seatsAvailable: 200,
    },
    {
      eventCode: "EVT-ARTS-01",
      name: "Modern Sculpture Gala",
      venue: "Grand Art Museum",
      category: "Arts",
      dateTime: daysFromNow(28),
      ticketPrice: 65,
      totalSeats: 60,
      seatsAvailable: 60,
    },
    {
      eventCode: "EVT-COMEDY-01",
      name: "Stand-Up Showcase",
      venue: "Laugh Factory",
      category: "Comedy",
      dateTime: daysFromNow(35),
      ticketPrice: 25,
      totalSeats: 100,
      seatsAvailable: 100,
    },
    {
      eventCode: "EVT-FOOD-01",
      name: "Artisan Street Food Fest",
      venue: "Riverside Park",
      category: "Food",
      dateTime: daysFromNow(42),
      ticketPrice: 15,
      totalSeats: 300,
      seatsAvailable: 300,
    },
  ];

  for (const event of upcomingEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }

  console.log("Database seeded successfully.");
}

main()
  .catch((err) => {
    console.error("Failed to seed database:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
