import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

function futureIso(daysAhead = 7): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo = 2): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

async function registerUser(
  name: string,
  email: string,
  role: "USER" | "ADMIN" = "USER",
): Promise<{ token: string; userId: number }> {
  const res = await request(app).post("/api/auth/register").send({
    name,
    email,
    password: "password123",
    role,
  });
  return { token: res.body.token as string, userId: res.body.user.id as number };
}

describe("Events and Bookings API integration tests", () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const admin = await registerUser("Admin", "admin@test.com", "ADMIN");
    const user = await registerUser("Alice", "alice@test.com", "USER");
    const otherUser = await registerUser("Bob", "bob@test.com", "USER");

    adminToken = admin.token;
    userToken = user.token;
    otherUserToken = otherUser.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe("POST /api/events", () => {
    it("creates an event as ADMIN", async () => {
      const res = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          eventCode: "EVT-001",
          name: "Rock Concert",
          venue: "Madison Square Garden",
          category: "Music",
          dateTime: futureIso(10),
          ticketPrice: 99.5,
          totalSeats: 100,
          seatsAvailable: 100,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: "EVT-001",
        name: "Rock Concert",
        venue: "Madison Square Garden",
        category: "Music",
        ticketPrice: 99.5,
        totalSeats: 100,
        seatsAvailable: 100,
      });
    });

    it("returns 401 when unauthenticated and 403 for USER", async () => {
      const payload = {
        eventCode: "EVT-002",
        name: "Tech Conf",
        venue: "Convention Center",
        category: "Tech",
        dateTime: futureIso(5),
        ticketPrice: 50,
        totalSeats: 20,
        seatsAvailable: 20,
      };

      const unauth = await request(app).post("/api/events").send(payload);
      expect(unauth.status).toBe(401);

      const forbidden = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${userToken}`)
        .send(payload);
      expect(forbidden.status).toBe(403);
    });

    it("rejects duplicate eventCode with 409", async () => {
      const payload = {
        eventCode: "EVT-DUP",
        name: "First Event",
        venue: "Hall A",
        category: "Music",
        dateTime: futureIso(5),
        ticketPrice: 25,
        totalSeats: 10,
        seatsAvailable: 10,
      };

      await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send(payload);

      const dup = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ ...payload, name: "Second Event" });

      expect(dup.status).toBe(409);
    });

    it("validates ticketPrice >= 0, seatsAvailable >= 1, and future dateTime", async () => {
      const invalidPayloads = [
        {
          eventCode: "EVT-NEG-PRICE",
          name: "Bad Price",
          venue: "Hall A",
          category: "Music",
          dateTime: futureIso(5),
          ticketPrice: -1,
          totalSeats: 10,
          seatsAvailable: 10,
        },
        {
          eventCode: "EVT-ZERO-SEATS",
          name: "No Seats",
          venue: "Hall A",
          category: "Music",
          dateTime: futureIso(5),
          ticketPrice: 10,
          totalSeats: 10,
          seatsAvailable: 0,
        },
        {
          eventCode: "EVT-PAST",
          name: "Past Event",
          venue: "Hall A",
          category: "Music",
          dateTime: pastIso(1),
          ticketPrice: 10,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post("/api/events")
          .set("Authorization", `Bearer ${adminToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }
    });
  });

  describe("GET /api/events", () => {
    it("returns only upcoming events for authenticated users", async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: "EVT-PAST-1",
            name: "Past Show",
            venue: "Old Hall",
            category: "Music",
            dateTime: new Date(pastIso(3)),
            ticketPrice: 20,
            totalSeats: 10,
            seatsAvailable: 10,
          },
          {
            eventCode: "EVT-UP-1",
            name: "Future Show",
            venue: "New Hall",
            category: "Music",
            dateTime: new Date(futureIso(4)),
            ticketPrice: 30,
            totalSeats: 50,
            seatsAvailable: 50,
          },
        ],
      });

      const unauth = await request(app).get("/api/events");
      expect(unauth.status).toBe(401);

      const res = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe("EVT-UP-1");
    });
  });

  describe("GET /api/events/search", () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: "S-1",
            name: "Jazz Night",
            venue: "Blue Note",
            category: "Music",
            dateTime: new Date(futureIso(5)),
            ticketPrice: 40,
            totalSeats: 20,
            seatsAvailable: 20,
          },
          {
            eventCode: "S-2",
            name: "TypeScript Summit",
            venue: "Tech Hub",
            category: "Tech",
            dateTime: new Date(futureIso(15)),
            ticketPrice: 150,
            totalSeats: 100,
            seatsAvailable: 100,
          },
          {
            eventCode: "S-3",
            name: "Indie Rock",
            venue: "Blue Note",
            category: "Music",
            dateTime: new Date(futureIso(25)),
            ticketPrice: 75,
            totalSeats: 50,
            seatsAvailable: 50,
          },
        ],
      });
    });

    it("filters by name, venue, category, date range, and price range", async () => {
      const byName = await request(app)
        .get("/api/events/search?name=Jazz")
        .set("Authorization", `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events).toHaveLength(1);
      expect(byName.body.events[0].eventCode).toBe("S-1");

      const byVenueAndCategory = await request(app)
        .get("/api/events/search?venue=Blue%20Note&category=Music")
        .set("Authorization", `Bearer ${userToken}`);
      expect(byVenueAndCategory.status).toBe(200);
      expect(byVenueAndCategory.body.events).toHaveLength(2);

      const byPrice = await request(app)
        .get("/api/events/search?minPrice=50&maxPrice=100")
        .set("Authorization", `Bearer ${userToken}`);
      expect(byPrice.status).toBe(200);
      expect(byPrice.body.events).toHaveLength(1);
      expect(byPrice.body.events[0].eventCode).toBe("S-3");

      const byDate = await request(app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureIso(10))}&endDate=${encodeURIComponent(futureIso(20))}`,
        )
        .set("Authorization", `Bearer ${userToken}`);
      expect(byDate.status).toBe(200);
      expect(byDate.body.events).toHaveLength(1);
      expect(byDate.body.events[0].eventCode).toBe("S-2");
    });
  });

  describe("PUT /api/events/:id & DELETE /api/events/:id", () => {
    it("updates and deletes an event as ADMIN and rejects duplicate eventCode with 409", async () => {
      const evt1 = await prisma.event.create({
        data: {
          eventCode: "UPD-1",
          name: "Event One",
          venue: "Venue 1",
          category: "Music",
          dateTime: new Date(futureIso(6)),
          ticketPrice: 20,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });
      await prisma.event.create({
        data: {
          eventCode: "UPD-2",
          name: "Event Two",
          venue: "Venue 2",
          category: "Tech",
          dateTime: new Date(futureIso(8)),
          ticketPrice: 30,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const forbiddenPut = await request(app)
        .put(`/api/events/${evt1.id}`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ name: "Hacked" });
      expect(forbiddenPut.status).toBe(403);

      const dupPut = await request(app)
        .put(`/api/events/${evt1.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ eventCode: "UPD-2" });
      expect(dupPut.status).toBe(409);

      const okPut = await request(app)
        .put(`/api/events/${evt1.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "Updated Event One", ticketPrice: 25 });
      expect(okPut.status).toBe(200);
      expect(okPut.body.event.name).toBe("Updated Event One");
      expect(okPut.body.event.ticketPrice).toBe(25);

      const forbiddenDel = await request(app)
        .delete(`/api/events/${evt1.id}`)
        .set("Authorization", `Bearer ${userToken}`);
      expect(forbiddenDel.status).toBe(403);

      const okDel = await request(app)
        .delete(`/api/events/${evt1.id}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(okDel.status).toBe(200);
    });
  });

  describe("POST /api/events/:id/book & POST /api/events/:id/add-seats", () => {
    it("atomically books tickets, rejects invalid/excess/past bookings, and allows admin to add seats", async () => {
      const upcoming = await prisma.event.create({
        data: {
          eventCode: "BOOK-1",
          name: "Bookable Event",
          venue: "Arena",
          category: "Sports",
          dateTime: new Date(futureIso(5)),
          ticketPrice: 45,
          totalSeats: 5,
          seatsAvailable: 5,
        },
      });
      const past = await prisma.event.create({
        data: {
          eventCode: "BOOK-PAST",
          name: "Past Event",
          venue: "Arena",
          category: "Sports",
          dateTime: new Date(pastIso(1)),
          ticketPrice: 45,
          totalSeats: 5,
          seatsAvailable: 5,
        },
      });

      for (const badBody of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: 6 }]) {
        const res = await request(app)
          .post(`/api/events/${upcoming.id}/book`)
          .set("Authorization", `Bearer ${userToken}`)
          .send(badBody);
        expect(res.status).toBe(400);
      }

      const pastRes = await request(app)
        .post(`/api/events/${past.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(pastRes.status).toBe(400);

      const unchanged = await prisma.event.findUnique({ where: { id: upcoming.id } });
      expect(unchanged?.seatsAvailable).toBe(5);

      const bookRes = await request(app)
        .post(`/api/events/${upcoming.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        eventId: upcoming.id,
        tickets: 3,
        totalPrice: 135,
        status: "CONFIRMED",
      });

      const afterBook = await prisma.event.findUnique({ where: { id: upcoming.id } });
      expect(afterBook?.seatsAvailable).toBe(2);

      const forbiddenSeats = await request(app)
        .post(`/api/events/${upcoming.id}/add-seats`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(forbiddenSeats.status).toBe(403);

      const addSeats = await request(app)
        .post(`/api/events/${upcoming.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(addSeats.status).toBe(200);
      expect(addSeats.body.event.seatsAvailable).toBe(12);
    });
  });

  describe("GET /api/bookings/me & POST /api/bookings/:id/cancel", () => {
    it("returns only the logged-in user's bookings and handles cancellation rules", async () => {
      const futureEvent = await prisma.event.create({
        data: {
          eventCode: "ME-1",
          name: "Future Gala",
          venue: "Grand Hall",
          category: "Arts",
          dateTime: new Date(futureIso(5)),
          ticketPrice: 60,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const pastEvent = await prisma.event.create({
        data: {
          eventCode: "ME-PAST",
          name: "Started Gala",
          venue: "Grand Hall",
          category: "Arts",
          dateTime: new Date(pastIso(1)),
          ticketPrice: 60,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const aliceBook = await request(app)
        .post(`/api/events/${futureEvent.id}/book`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const aliceBookingId = aliceBook.body.booking.id as number;

      await request(app)
        .post(`/api/events/${futureEvent.id}/book`)
        .set("Authorization", `Bearer ${otherUserToken}`)
        .send({ tickets: 1 });

      const myBookings = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${userToken}`);
      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings).toHaveLength(1);
      expect(myBookings.body.bookings[0].event.eventCode).toBe("ME-1");

      const otherCancel = await request(app)
        .post(`/api/bookings/${aliceBookingId}/cancel`)
        .set("Authorization", `Bearer ${otherUserToken}`);
      expect(otherCancel.status).toBe(403);

      const okCancel = await request(app)
        .post(`/api/bookings/${aliceBookingId}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);
      expect(okCancel.status).toBe(200);
      expect(okCancel.body.booking.status).toBe("CANCELLED");

      const eventAfterCancel = await prisma.event.findUnique({ where: { id: futureEvent.id } });
      expect(eventAfterCancel?.seatsAvailable).toBe(9);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${aliceBookingId}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);
      expect(doubleCancel.status).toBe(400);

      const pastBooking = await prisma.booking.create({
        data: {
          userId: aliceBook.body.booking.userId as number,
          eventId: pastEvent.id,
          tickets: 1,
          totalPrice: 60,
          status: "CONFIRMED",
        },
      });
      const pastCancel = await request(app)
        .post(`/api/bookings/${pastBooking.id}/cancel`)
        .set("Authorization", `Bearer ${userToken}`);
      expect(pastCancel.status).toBe(400);
    });

    it("prevents overselling when two users concurrently book the last remaining seats", async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: "EVT-CONCURRENT",
          name: "Limited Capacity Show",
          venue: "Small Hall",
          category: "Music",
          dateTime: new Date(futureIso(5)),
          ticketPrice: 40,
          totalSeats: 3,
          seatsAvailable: 3,
        },
      });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({ tickets: 2 }),
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set("Authorization", `Bearer ${otherUserToken}`)
          .send({ tickets: 2 }),
      ]);

      expect([res1.status, res2.status].sort((a, b) => a - b)).toEqual([201, 400]);

      const updated = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updated?.seatsAvailable).toBe(1);
    });
  });
});