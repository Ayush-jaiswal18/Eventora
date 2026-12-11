import "dotenv/config";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { UserRole } from "../../generated/prisma/enums.js";
import request from "supertest";
import app from "../../app.js";
import { JWT_ISSUER } from "../../config/jwt.js";
import { prisma } from "../../config/prisma.js";

const originalJwtSecret = process.env.JWT_SECRET;
const jwtSecret = "event-tests-only-signing-secret-with-32-bytes";
const fixturePrefix = `event-test-${randomUUID()}`;
const fixtureEmails = new Set<string>();
const fixtureEventCodes = new Set<string>();
let adminToken = "";
let userToken = "";

function createEventPayload(overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  const startsAt = new Date(now + 3 * 24 * 60 * 60 * 1000);
  const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
  const eventCode = `${fixturePrefix}-${randomUUID()}`;
  fixtureEventCodes.add(eventCode);

  return {
    eventCode,
    name: `${fixturePrefix} Event`,
    venue: `${fixturePrefix} Venue`,
    category: "Music",
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    salesStartsAt: new Date(now - 60 * 60 * 1000).toISOString(),
    salesEndsAt: new Date(startsAt.getTime() - 60 * 60 * 1000).toISOString(),
    ticketPrice: 50,
    availableSeats: 20,
    ...overrides,
  };
}

function createToken(id: string, role: UserRole): string {
  return jwt.sign({ role }, jwtSecret, {
    algorithm: "HS256",
    expiresIn: "1h",
    issuer: JWT_ISSUER,
    subject: id,
  });
}

async function createAdminEvent(payload = createEventPayload()) {
  return request(app)
    .post("/api/v1/events")
    .set("Authorization", `Bearer ${adminToken}`)
    .send(payload);
}

async function createStoredEvent(
  overrides: Partial<{
    name: string;
    venue: string;
    category: string;
    startsAt: Date;
    endsAt: Date;
    ticketPrice: number;
    availableSeats: number;
  }> = {},
) {
  const startsAt =
    overrides.startsAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000);
  const eventCode = `${fixturePrefix}-${randomUUID()}`;
  fixtureEventCodes.add(eventCode);
  return prisma.event.create({
    data: {
      eventCode,
      name: overrides.name ?? `${fixturePrefix} Stored Event`,
      venue: overrides.venue ?? `${fixturePrefix} Stored Venue`,
      category: overrides.category ?? "Music",
      startsAt,
      endsAt:
        overrides.endsAt ?? new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
      salesStartsAt: new Date(startsAt.getTime() - 2 * 24 * 60 * 60 * 1000),
      salesEndsAt: new Date(startsAt.getTime() - 60 * 60 * 1000),
      ticketPrice: overrides.ticketPrice ?? 50,
      totalSeats: 10,
      availableSeats: overrides.availableSeats ?? 5,
    },
  });
}

describe("events API", () => {
  beforeAll(async () => {
    process.env.JWT_SECRET = jwtSecret;
    await prisma.$connect();

    const [admin, user] = await Promise.all([
      prisma.user.create({
        data: {
          name: "Event Test Admin",
          email: `${fixturePrefix}-admin@example.test`,
          password: await bcrypt.hash(randomUUID(), 4),
          role: UserRole.ADMIN,
        },
        select: { id: true, email: true, role: true },
      }),
      prisma.user.create({
        data: {
          name: "Event Test User",
          email: `${fixturePrefix}-user@example.test`,
          password: await bcrypt.hash(randomUUID(), 4),
          role: UserRole.USER,
        },
        select: { id: true, email: true, role: true },
      }),
    ]);

    fixtureEmails.add(admin.email);
    fixtureEmails.add(user.email);
    adminToken = createToken(admin.id, admin.role);
    userToken = createToken(user.id, user.role);
  });

  afterAll(async () => {
    try {
      if (fixtureEventCodes.size > 0) {
        await prisma.event.deleteMany({
          where: { eventCode: { in: [...fixtureEventCodes] } },
        });
      }
      if (fixtureEmails.size > 0) {
        await prisma.user.deleteMany({
          where: { email: { in: [...fixtureEmails] } },
        });
      }
    } finally {
      await prisma.$disconnect();
      if (originalJwtSecret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = originalJwtSecret;
      }
    }
  });

  it("allows only ADMIN users to create events", async () => {
    const anonymous = await request(app)
      .post("/api/v1/events")
      .send(createEventPayload());
    const regularUser = await request(app)
      .post("/api/v1/events")
      .set("Authorization", `Bearer ${userToken}`)
      .send(createEventPayload());
    const admin = await createAdminEvent();

    expect(anonymous.status).toBe(401);
    expect(regularUser.status).toBe(403);
    expect(admin.status).toBe(201);
    expect(admin.body.data.event.availableSeats).toBe(20);
  });

  it("rejects duplicate event codes", async () => {
    const payload = createEventPayload();
    const first = await createAdminEvent(payload);
    const duplicate = await createAdminEvent(payload);

    expect(first.status).toBe(201);
    expect(duplicate.status).toBe(409);
  });

  it("rejects past events and invalid available seat counts", async () => {
    const pastStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const futureEnd = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pastEvent = await createAdminEvent(
      createEventPayload({
        startsAt: pastStart.toISOString(),
        endsAt: futureEnd.toISOString(),
      }),
    );
    const invalidSeats = await createAdminEvent(
      createEventPayload({ availableSeats: -1 }),
    );

    expect(pastEvent.status).toBe(400);
    expect(invalidSeats.status).toBe(400);
  });

  it("validates sales schedules and allows only admins to update them", async () => {
    const invalidOrder = await createAdminEvent(
      createEventPayload({
        salesStartsAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        salesEndsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }),
    );
    const invalidEventStart = await createAdminEvent(
      createEventPayload({
        salesEndsAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    );
    expect(invalidOrder.status).toBe(400);
    expect(invalidEventStart.status).toBe(400);

    const created = await createAdminEvent();
    const salesStartsAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const salesEndsAt = new Date(
      new Date(created.body.data.event.startsAt).getTime() - 30 * 60 * 1000,
    ).toISOString();
    const userUpdate = await request(app)
      .patch(`/api/v1/events/${created.body.data.event.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ salesStartsAt, salesEndsAt });
    const adminUpdate = await request(app)
      .patch(`/api/v1/events/${created.body.data.event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ salesStartsAt, salesEndsAt });

    expect(userUpdate.status).toBe(403);
    expect(adminUpdate.status).toBe(200);
    expect(new Date(adminUpdate.body.data.event.salesStartsAt).toISOString())
      .toBe(salesStartsAt);
    expect(new Date(adminUpdate.body.data.event.salesEndsAt).toISOString())
      .toBe(salesEndsAt);
  });

  it("filters upcoming events and paginates results", async () => {
    const start = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const common = {
      venue: `${fixturePrefix} Hall`,
      category: "Music",
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
    };

    const first = await createAdminEvent(
      createEventPayload({
        ...common,
        name: `${fixturePrefix} Jazz Festival`,
        ticketPrice: 45,
      }),
    );
    const second = await createAdminEvent(
      createEventPayload({
        ...common,
        name: `${fixturePrefix} Jazz Night`,
        ticketPrice: 75,
      }),
    );
    const outsideFilter = await createAdminEvent(
      createEventPayload({
        ...common,
        name: `${fixturePrefix} Tech Expo`,
        category: "Technology",
        ticketPrice: 45,
      }),
    );

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(outsideFilter.status).toBe(201);

    const pastEventCode = `${fixturePrefix}-past-${randomUUID()}`;
    fixtureEventCodes.add(pastEventCode);
    const pastEvent = await prisma.event.create({
      data: {
        eventCode: pastEventCode,
        name: `${fixturePrefix} Jazz Past`,
        venue: `${fixturePrefix} Hall`,
        category: "Music",
        startsAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
        endsAt: new Date(Date.now() - 46 * 60 * 60 * 1000),
        salesStartsAt: new Date(Date.now() - 50 * 60 * 60 * 1000),
        salesEndsAt: new Date(Date.now() - 49 * 60 * 60 * 1000),
        ticketPrice: 55,
        totalSeats: 10,
        availableSeats: 10,
      },
    });

    const response = await request(app).get("/api/v1/events").query({
      name: "Jazz",
      venue: `${fixturePrefix} Hall`,
      category: "Music",
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      minPrice: "40",
      maxPrice: "80",
      page: "1",
      limit: "1",
    });

    expect(response.status).toBe(200);
    expect(response.body.data.events).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const concurrentListings = await Promise.all(
      Array.from({ length: 12 }, () =>
        request(app).get("/api/v1/events").query({
          name: "Jazz",
          venue: `${fixturePrefix} Hall`,
          category: "Music",
          eventStatus: "UPCOMING",
          minPrice: "40",
          maxPrice: "80",
          page: "1",
          limit: "1",
        }),
      ),
    );
    expect(concurrentListings.map((result) => result.status)).toEqual(
      Array(12).fill(200),
    );
    expect(
      concurrentListings.map((result) => result.body.data.pagination.total),
    ).toEqual(Array(12).fill(2));

    const upcomingOnly = await request(app)
      .get("/api/v1/events")
      .query({ name: "Jazz", venue: `${fixturePrefix} Hall` });
    const pastDetails = await request(app).get(
      `/api/v1/events/${pastEvent.id}`,
    );

    expect(upcomingOnly.body.data.pagination.total).toBe(2);
    expect(pastDetails.status).toBe(200);
  });

  it("searches all lifecycle states and exposes preserved past events", async () => {
    const now = Date.now();
    const marker = `${fixturePrefix}-lifecycle-${randomUUID()}`;
    const upcoming = await createStoredEvent({
      name: `${marker} NameNeedle`,
      venue: "Upcoming Hall",
      category: "Music",
      startsAt: new Date(now + 48 * 60 * 60 * 1000),
    });
    const ongoing = await createStoredEvent({
      name: "Ongoing Event",
      venue: `${marker} VenueNeedle`,
      category: "Theatre",
      startsAt: new Date(now - 60 * 60 * 1000),
      endsAt: new Date(now + 60 * 60 * 1000),
    });
    const past = await createStoredEvent({
      name: "Past Event",
      venue: "Past Hall",
      category: `${marker} CategoryNeedle`,
      startsAt: new Date(now - 48 * 60 * 60 * 1000),
      endsAt: new Date(now - 46 * 60 * 60 * 1000),
    });

    for (const [needle, expectedId] of [
      ["nameneedle", upcoming.id],
      ["venueneedle", ongoing.id],
      ["categoryneedle", past.id],
    ]) {
      const response = await request(app)
        .get("/api/v1/events")
        .query({ search: `  ${needle}  `, eventStatus: "ALL" });
      expect(response.status).toBe(200);
      expect(response.body.data.events.map((event: { id: string }) => event.id))
        .toContain(expectedId);
    }

    const allEvents = await request(app)
      .get("/api/v1/events")
      .query({ search: marker, eventStatus: "ALL", page: 1, limit: 1 });
    const upcomingEvents = await request(app)
      .get("/api/v1/events")
      .query({ search: marker, eventStatus: "UPCOMING" });
    const ongoingEvents = await request(app)
      .get("/api/v1/events")
      .query({ search: marker, eventStatus: "ONGOING" });
    const pastForUser = await request(app)
      .get("/api/v1/events")
      .set("Authorization", `Bearer ${userToken}`)
      .query({ search: marker, eventStatus: "PAST" });
    const pastForAdmin = await request(app)
      .get("/api/v1/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .query({ search: marker, eventStatus: "PAST" });

    expect(allEvents.body.data.pagination).toMatchObject({
      total: 3,
      totalPages: 3,
      page: 1,
      limit: 1,
    });
    expect(allEvents.body.data.events).toHaveLength(1);
    expect(upcomingEvents.body.data.events.map((event: { id: string }) => event.id))
      .toEqual([upcoming.id]);
    expect(ongoingEvents.body.data.events.map((event: { id: string }) => event.id))
      .toEqual([ongoing.id]);
    expect(pastForUser.body.data.events.map((event: { id: string }) => event.id))
      .toEqual([past.id]);
    expect(pastForAdmin.body.data.events.map((event: { id: string }) => event.id))
      .toEqual([past.id]);

    const updatePast = await request(app)
      .patch(`/api/v1/events/${past.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Past Event Retained",
        startsAt: past.startsAt.toISOString(),
      });
    const deletePast = await request(app)
      .delete(`/api/v1/events/${past.id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const pastStillExists = await request(app).get(`/api/v1/events/${past.id}`);
    expect(updatePast.status).toBe(200);
    expect(deletePast.status).toBe(409);
    expect(pastStillExists.status).toBe(200);
  });

  it("combines category, price, availability, and lifecycle filters before pagination", async () => {
    const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const category = `${fixturePrefix}-filtered-category`;
    await createStoredEvent({
      name: `${fixturePrefix} Affordable A`,
      category,
      startsAt,
      ticketPrice: 25,
      availableSeats: 4,
    });
    await createStoredEvent({
      name: `${fixturePrefix} Affordable B`,
      category,
      startsAt: new Date(startsAt.getTime() + 60_000),
      ticketPrice: 40,
      availableSeats: 2,
    });
    await createStoredEvent({
      name: `${fixturePrefix} Sold Out`,
      category,
      startsAt: new Date(startsAt.getTime() + 120_000),
      ticketPrice: 30,
      availableSeats: 0,
    });

    const response = await request(app)
      .get("/api/v1/events")
      .query({
        eventStatus: "UPCOMING",
        availability: "AVAILABLE",
        category,
        minPrice: "20",
        maxPrice: "45",
        page: "1",
        limit: "1",
      });
    const soldOutResponse = await request(app)
      .get("/api/v1/events")
      .query({
        eventStatus: "UPCOMING",
        availability: "SOLD_OUT",
        category,
      });

    expect(response.status).toBe(200);
    expect(response.body.data.events).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({
      total: 2,
      totalPages: 2,
    });
    expect(soldOutResponse.status).toBe(200);
    expect(soldOutResponse.body.data.pagination.total).toBe(1);
  });

  it("rejects contradictory event search filters", async () => {
    const startDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const endDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const response = await request(app).get("/api/v1/events").query({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      minPrice: "100",
      maxPrice: "20",
    });

    expect(response.status).toBe(400);
  });

  it("supports public event details and admin update/delete", async () => {
    const created = await createAdminEvent();
    const eventId = created.body.data.event.id;

    const details = await request(app).get(`/api/v1/events/${eventId}`);
    const updated = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: `${fixturePrefix} Updated` });
    const deleted = await request(app)
      .delete(`/api/v1/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const missing = await request(app).get(`/api/v1/events/${eventId}`);

    expect(details.status).toBe(200);
    expect(updated.status).toBe(200);
    expect(updated.body.data.event.name).toBe(`${fixturePrefix} Updated`);
    expect(deleted.status).toBe(204);
    expect(missing.status).toBe(404);
  });
});
