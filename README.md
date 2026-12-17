# MusicART

A social platform and digital diary for your music. Search any album, read and write reviews, save favourites, and keep a dated listening diary with your mood for each record.

## Features

- **Album search** backed by the iTunes Search API, with full track lists per album
- **Accounts**: register and log in with JWT authentication (passwords hashed with bcrypt)
- **Reviews and ratings**: rate albums and read what other listeners wrote
- **Saved albums**: keep favourites on your profile
- **Music diary**: log when you listened to an album and how it made you feel

## Tech stack

| Layer | Stack |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB |
| Auth | JSON Web Tokens, bcryptjs |
| Music data | iTunes Search API |

## Architecture

```
frontend/ (React + Vite)  ──HTTP──▶  backend/ (Express)  ──▶  MongoDB
                                         │
                                         └──▶ iTunes Search API
```

```
backend/
  app.js           Express app and routes
  server.js        MongoDB connection and startup
  __tests__/       API tests (Jest + Supertest)
  routes/          auth, music, reviews, favorites, diary
  controllers/     request handlers
  models/          User, Review, Favorite, DiaryEntry
  middleware/      JWT auth guard
frontend/src/
  pages/           Home, AlbumDetails, Profile, Login, Register
  components/      NavBar, AlbumCard, Footer
  services/        API clients (base URL in services/config.ts)
```

The `index.html` / `index.js` files at the repo root are the original static prototype.

## Getting started

### Prerequisites

- Node.js 20+
- A MongoDB database (local or Atlas)

### Backend setup

```bash
cd backend
cp .env.example .env   # then fill in MONGO_URI and JWT_SECRET
npm install
npm run dev            # http://localhost:5050
npm test               # Jest + Supertest API tests
```

### Frontend setup

```bash
cd frontend
cp .env.example .env   # VITE_API_URL points at the backend
npm install
npm run dev            # http://localhost:5173
```

## API

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | | Create an account |
| POST | `/api/auth/login` | | Log in, returns a JWT |
| GET | `/api/auth/me` | ✓ | Current user |
| GET | `/api/music/search?q=` | | Search albums |
| GET | `/api/music/albums/:id/tracks` | | Album track list |
| POST | `/api/reviews` | ✓ | Review an album |
| GET | `/api/reviews/album/:albumId` | | Reviews for an album |
| GET | `/api/reviews/me` | ✓ | My reviews |
| DELETE | `/api/reviews/:id` | ✓ | Delete my review |
| POST | `/api/favorites` | ✓ | Save an album |
| GET | `/api/favorites/me` | ✓ | My saved albums |
| DELETE | `/api/favorites/:albumId` | ✓ | Remove a saved album |
| POST | `/api/diary` | ✓ | Add a diary entry |
| GET | `/api/diary/me` | ✓ | My diary |
| DELETE | `/api/diary/:id` | ✓ | Delete a diary entry |

Authenticated routes expect `Authorization: Bearer <token>`.

## License

[MIT](LICENSE)
