# RoomBook

Book meeting rooms by date, time and purpose. Admins manage rooms and users. Employees book rooms and cancel their own bookings.

## Run it locally

You need Node.js 22.13 or newer (it includes the built-in SQLite database).

```bash
npm install
npm run dev
```

Open the address shown in the terminal (usually http://localhost:5173) and sign in.

The database is a file called `data.db` in the project folder. It is created on first start and filled with sample users, rooms and bookings. Delete the file to start again from the sample data.

To set the signing key for login tokens, set `JWT_SECRET` in a `.env` file. The app works without it, but use your own value for anything beyond a prototype.

## Demo logins

| Role     | Email                 | Password       |
| -------- | --------------------- | -------------- |
| Admin    | admin@example.com     | Admin@123      |
| Employee | employee@example.com  | Employee@123   |

## What you can do

- **Calendar:** pick a day to see every room's 30-minute slots from 08:00 to 18:00. Click a free slot to book it.
- **My bookings:** see your upcoming bookings and cancel them. Admins see everyone's bookings.
- **Rooms (admins):** add rooms, edit their details, and turn them on or off.
- **Users (admins):** add users, change roles, activate or deactivate them, and delete them.

Bookings cannot overlap, cannot start in the past, and must fit the 30-minute slots within opening hours.

## Tests

```bash
npm test
```

The tests run in a browser against a separate copy of the database, so your `data.db` is not changed.

## Project layout

- `src/` the screens and components (React, Tailwind, shadcn/ui)
- `server/routes/api/` the API routes (sign-in, rooms, users, bookings)
- `server/utils/` database setup, sample data, sign-in and validation helpers
- `server/db/schema.ts` the database tables
- `e2e-tests/` Playwright tests
