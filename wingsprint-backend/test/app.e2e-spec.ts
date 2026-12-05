import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import {
  Hotel,
  HotelAmenity,
  HotelRoom,
} from '../src/hotel/entities/hotel.entity';
import { User, UserRole } from '../src/user/entities/user.entity';

/**
 * End-to-end tests against the real migrated schema in the *_test database
 * (reset by test/global-setup.ts). Covers the M0 security fixes.
 */
describe('WingSprint API (e2e)', () => {
  let app: INestApplication<App>;
  let db: DataSource;

  const password = 'Str0ng!Pass';
  let userToken: string;
  let otherToken: string;
  let adminToken: string;
  let hotels: Record<'cheap' | 'mid' | 'pricey', Hotel>;
  let cheapRoom: HotelRoom;

  const api = (path: string) => `/api/v1${path}`;
  const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
  const server = () => request(app.getHttpServer());

  async function register(username: string, email: string) {
    const res = await server().post(api('/auth/register')).send({
      name: 'Test User',
      username,
      email,
      mobile: '9876543210',
      age: 30,
      gender: 'female',
      password,
    });
    expect(res.status).toBe(201);
    return res.body as { user: { id: number; email: string } };
  }

  async function login(email: string) {
    const res = await server()
      .post(api('/auth/login'))
      .send({ email, password });
    expect(res.status).toBe(200);
    return (res.body as { accessToken: string }).accessToken;
  }

  async function seedHotel(
    name: string,
    city: string,
    price: number,
    amenities: string[],
  ) {
    const hotel = await db.getRepository(Hotel).save({
      name,
      address: '1 Test Street',
      city,
      country: 'Testland',
      starRating: 4,
      rating: 4.2,
    });
    const room = await db.getRepository(HotelRoom).save({
      hotelId: hotel.id,
      name: 'Standard',
      beds: '1 King',
      basePrice: price,
      totalRooms: 5,
      availableRooms: 5,
    });
    await db
      .getRepository(HotelAmenity)
      .save(amenities.map((a) => ({ hotelId: hotel.id, name: a })));
    return { hotel, room };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);

    await register('alice', 'Alice@Example.com');
    await register('bob', 'bob@example.com');
    const admin = await register('admin', 'admin@example.com');
    await db
      .getRepository(User)
      .update(admin.user.id, { role: UserRole.ADMIN });

    userToken = await login('alice@example.com');
    otherToken = await login('bob@example.com');
    adminToken = await login('admin@example.com');

    const cheap = await seedHotel('Budget Inn', 'Goa', 50, ['Free WiFi']);
    const mid = await seedHotel('Comfort Stay', 'Goa', 120, [
      'Free WiFi',
      'Free Breakfast',
    ]);
    const pricey = await seedHotel('Palace Grand', 'Goa', 400, [
      'Free Parking',
    ]);
    hotels = { cheap: cheap.hotel, mid: mid.hotel, pricey: pricey.hotel };
    cheapRoom = cheap.room;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('health & headers', () => {
    it('GET /health reports the database is up', async () => {
      const res = await server().get(api('/health'));
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok', database: 'up' });
    });

    it('sets security headers and a request id', async () => {
      const res = await server().get(api('/health'));
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-request-id']).toBeTruthy();
    });

    it('returns the standard error envelope', async () => {
      const res = await server()
        .get(api('/user/me'))
        .set('X-Request-Id', 'trace-123');
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        requestId: 'trace-123',
      });
    });
  });

  describe('auth', () => {
    it('login is case-insensitive on email', async () => {
      const res = await server()
        .post(api('/auth/login'))
        .send({ email: 'ALICE@example.com', password });
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toEqual(expect.any(String));
    });

    it('wrong password -> 401 INVALID_CREDENTIALS', async () => {
      const res = await server()
        .post(api('/auth/login'))
        .send({ email: 'alice@example.com', password: 'Wr0ng!Pass' });
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_CREDENTIALS');
    });

    it('duplicate email (different case) -> 409', async () => {
      const res = await server().post(api('/auth/register')).send({
        name: 'Dup',
        username: 'alice2',
        email: 'ALICE@EXAMPLE.COM',
        mobile: '9876543210',
        age: 30,
        gender: 'female',
        password,
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('EMAIL_TAKEN');
    });

    it('duplicate username -> 409', async () => {
      const res = await server().post(api('/auth/register')).send({
        name: 'Dup',
        username: 'ALICE',
        email: 'other@example.com',
        mobile: '9876543210',
        age: 30,
        gender: 'female',
        password,
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('USERNAME_TAKEN');
    });

    it('unknown fields are rejected (no mass assignment of role)', async () => {
      const res = await server().post(api('/auth/register')).send({
        name: 'Mallory',
        username: 'mallory',
        email: 'mallory@example.com',
        mobile: '9876543210',
        age: 30,
        gender: 'female',
        password,
        role: 'ADMIN',
      });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(res.body.details).toContain('property role should not exist');
    });

    it('a tampered token is rejected', async () => {
      const res = await server()
        .get(api('/user/me'))
        .set(bearer(userToken.slice(0, -2) + 'xx'));
      expect(res.status).toBe(401);
    });
  });

  describe('users (regression: S2 password exposure, S6 open admin routes)', () => {
    it('GET /user/me returns the caller without any password field', async () => {
      const res = await server().get(api('/user/me')).set(bearer(userToken));
      expect(res.status).toBe(200);
      expect(res.body.email).toBe('alice@example.com');
      expect(res.body).not.toHaveProperty('password');
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
    });

    it('unauthenticated DELETE /user/:id -> 401', async () => {
      const res = await server().delete(api('/user/1'));
      expect(res.status).toBe(401);
    });

    it('non-admin GET /user -> 403', async () => {
      const res = await server().get(api('/user')).set(bearer(userToken));
      expect(res.status).toBe(403);
    });

    it('admin GET /user lists users without password hashes', async () => {
      const res = await server().get(api('/user')).set(bearer(adminToken));
      expect(res.status).toBe(200);
      expect(res.body.length).toBeGreaterThanOrEqual(3);
      expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
    });

    it('the old public POST /user/create no longer exists', async () => {
      const res = await server().post(api('/user/create')).send({});
      expect([401, 404]).toContain(res.status);
    });

    it('seed endpoints require admin', async () => {
      const anon = await server().post(api('/hotel/seed'));
      expect(anon.status).toBe(401);
      const user = await server()
        .post(api('/hotel/seed'))
        .set(bearer(userToken));
      expect(user.status).toBe(403);
    });
  });

  describe('airports (regression: S1 SQL injection)', () => {
    it('an injection payload is treated as plain text', async () => {
      const res = await server()
        .get(api('/airports/search'))
        .query({ q: "x' THEN 0 END; DROP TABLE users; --" });
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
      const users: { n: number }[] = await db.query(
        'SELECT count(*)::int AS n FROM users',
      );
      expect(users[0].n).toBeGreaterThanOrEqual(3);
    });

    it('a quote in the search does not cause a server error', async () => {
      const res = await server()
        .get(api('/airports/search'))
        .query({ q: "o'hare" });
      expect(res.status).toBe(200);
    });
  });

  describe('hotel search filters & sorting', () => {
    const names = (body: { hotels: Hotel[] }) => body.hotels.map((h) => h.name);

    it('sorts by lowest room price ascending and descending', async () => {
      const asc = await server()
        .get(api('/hotel/search'))
        .query({ city: 'goa', sortBy: 'price_low' });
      expect(asc.status).toBe(200);
      expect(names(asc.body)).toEqual([
        'Budget Inn',
        'Comfort Stay',
        'Palace Grand',
      ]);

      const desc = await server()
        .get(api('/hotel/search'))
        .query({ city: 'goa', sortBy: 'price_high' });
      expect(names(desc.body)).toEqual([
        'Palace Grand',
        'Comfort Stay',
        'Budget Inn',
      ]);
    });

    it('filters by price range (query strings converted to numbers)', async () => {
      const res = await server()
        .get(api('/hotel/search'))
        .query({ city: 'goa', minPrice: '100', maxPrice: '200' });
      expect(names(res.body)).toEqual(['Comfort Stay']);
    });

    it('filters by amenity flags', async () => {
      const wifi = await server()
        .get(api('/hotel/search'))
        .query({ city: 'goa', freeWifi: 'true', sortBy: 'price_low' });
      expect(names(wifi.body)).toEqual(['Budget Inn', 'Comfort Stay']);

      const parking = await server()
        .get(api('/hotel/search'))
        .query({ city: 'goa', freeParking: 'true' });
      expect(names(parking.body)).toEqual(['Palace Grand']);

      const off = await server()
        .get(api('/hotel/search'))
        .query({ city: 'goa', freeParking: 'false' });
      expect(off.body.total).toBe(3);
    });

    it('rejects an unknown sort option', async () => {
      const res = await server()
        .get(api('/hotel/search'))
        .query({ sortBy: 'price;DROP' });
      expect(res.status).toBe(400);
    });
  });

  describe('hotel bookings (regression: S7 IDOR)', () => {
    let bookingId: string;
    const dates = (fromDays: number, nights: number) => {
      const d = (n: number) =>
        new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
      return { checkIn: d(fromDays), checkOut: d(fromDays + nights) };
    };

    it('requires authentication', async () => {
      const res = await server()
        .post(api('/hotel/booking'))
        .send({
          hotelId: hotels.cheap.id,
          roomId: cheapRoom.id,
          ...dates(10, 2),
        });
      expect(res.status).toBe(401);
    });

    it('rejects a client-supplied userId', async () => {
      const res = await server()
        .post(api('/hotel/booking'))
        .set(bearer(userToken))
        .send({
          hotelId: hotels.cheap.id,
          roomId: cheapRoom.id,
          userId: 999,
          ...dates(10, 2),
        });
      expect(res.status).toBe(400);
    });

    it('check-out before check-in -> 400', async () => {
      const { checkIn, checkOut } = dates(10, 2);
      const res = await server()
        .post(api('/hotel/booking'))
        .set(bearer(userToken))
        .send({
          hotelId: hotels.cheap.id,
          roomId: cheapRoom.id,
          checkIn: checkOut,
          checkOut: checkIn,
        });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('INVALID_DATE_RANGE');
    });

    it('a room from a different hotel -> 404', async () => {
      const res = await server()
        .post(api('/hotel/booking'))
        .set(bearer(userToken))
        .send({
          hotelId: hotels.pricey.id,
          roomId: cheapRoom.id,
          ...dates(10, 2),
        });
      expect(res.status).toBe(404);
    });

    it('creates a pending booking owned by the caller with server-side pricing', async () => {
      const res = await server()
        .post(api('/hotel/booking'))
        .set(bearer(userToken))
        .send({
          hotelId: hotels.cheap.id,
          roomId: cheapRoom.id,
          ...dates(10, 2),
        });
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('pending');
      expect(Number(res.body.basePrice)).toBe(100); // 50 x 2 nights
      expect(Number(res.body.totalPrice)).toBe(117); // + 12% tax + 5% fee
      bookingId = res.body.id;
    });

    it('the owner can read it; another user gets 404', async () => {
      const own = await server()
        .get(api(`/hotel/booking/${bookingId}`))
        .set(bearer(userToken));
      expect(own.status).toBe(200);

      const other = await server()
        .get(api(`/hotel/booking/${bookingId}`))
        .set(bearer(otherToken));
      expect(other.status).toBe(404);
    });

    it('GET /hotel/bookings/me only returns the caller’s bookings', async () => {
      const mine = await server()
        .get(api('/hotel/bookings/me'))
        .set(bearer(userToken));
      expect(mine.body).toHaveLength(1);
      const theirs = await server()
        .get(api('/hotel/bookings/me'))
        .set(bearer(otherToken));
      expect(theirs.body).toHaveLength(0);
    });
  });

  describe('favourites (owner-scoped)', () => {
    it('add, list and remove use the caller identity', async () => {
      const add = await server()
        .post(api('/hotel/favourite'))
        .set(bearer(userToken))
        .send({ itemType: 'hotel', itemId: hotels.mid.id });
      expect(add.status).toBe(201);

      const mine = await server()
        .get(api('/hotel/favourites'))
        .set(bearer(userToken));
      expect(mine.body.hotels.map((h: Hotel) => h.id)).toEqual([hotels.mid.id]);

      const theirs = await server()
        .get(api('/hotel/favourites'))
        .set(bearer(otherToken));
      expect(theirs.body.hotels).toEqual([]);

      const del = await server()
        .delete(api(`/hotel/favourite/hotel/${hotels.mid.id}`))
        .set(bearer(userToken));
      expect(del.status).toBe(204);
    });
  });

  describe('flights', () => {
    it('validates the search body', async () => {
      const res = await server().post(api('/flight/filterFlight')).send({
        origin: 'New York',
        destination: 'LAX',
        departureDate: 'soon',
      });
      expect(res.status).toBe(400);
    });

    it('placeholder update returns 501 instead of a fake success', async () => {
      const res = await server()
        .patch(api('/flight/00000000-0000-4000-8000-000000000000'))
        .set(bearer(adminToken));
      expect(res.status).toBe(501);
    });
  });
});
