# MusicART

**Every album you hear, drawn.** Log an album and MusicART turns it into a print: a piece of art made from its songs, its cover colours and how it felt to you. Your prints hang in a gallery you can share.

![A gallery of prints, arranged by month](docs/gallery.jpg)

## How a print is made

| What goes in | What it changes |
| --- | --- |
| Album cover | The five colours |
| Songs and their lengths | One band per song; longer songs make wider bands |
| Mood, set by dragging across the print | The form: ring, tide, bloom or storm |
| Rating | How much of the drawing is finished |
| Favourite song | The one band in the accent colour |
| Who logged it, and when | Small variations, so no two match |

![Making a print](docs/compose.jpg)

## Features

- **Try it first**: visitors can make prints before creating an account, and keep them afterwards
- **Galleries** at `/@name`, arranged by month, mood or colour, with five-star prints hung larger
- **One album, many prints**: every album page shows how everyone heard it
- **Sharing**: a story-size picture, and links that show the print when pasted into a chat
- **Diary**: notes for everyone or only you, listening dates and repeat listens
- **Album clubs**: up to eight friends hear one album a week. Prints stay hidden until everyone is done, then all the covers come off at once
- **Your year in one print** at `/@name/2026`: every listen is a ring, from January at the centre to December at the edge
- **Duets** at `/duet/name/name`: two people's taste in one print, with what they agree on, fight about and should play each other next
- **Following**: new prints from people you follow, on your home page
- **Saved albums** to hear later
- **Your data is yours**: download all of it, or delete your account and everything in it
- **On your phone**: add it to the home screen and it opens like an app

## Run it

The quickest way, with Docker:

```bash
docker compose up --build      # http://localhost:5050
```

For development, with Node.js 22 and a MongoDB database:

```bash
cd backend
cp .env.example .env           # fill in MONGO_URI
npm install
npm run dev                    # http://localhost:5050

cd ../frontend                 # in a second terminal
npm install
npm run dev                    # http://localhost:5173
```

**Coming from the first version?** Run `npm run migrate` in `backend` once. It turns old reviews and diary entries into prints and gives each account a gallery address. Diary notes stay private, and the old data is left in place.

## Tests

```bash
cd backend && npm test                             # API, print engine and migration
cd frontend && npm run lint && npm run build
```

Tests use a throwaway MongoDB and a stand-in for Apple's music search, so they need no accounts. To try the whole app with invented albums, run `node __tests__/support/fakeItunes.js` and start the backend with `ITUNES_API_URL=http://localhost:5099`, then search for "all".

## How it is built

| Part | Made with |
| --- | --- |
| Website | React 19, TypeScript, Vite |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB |
| Print engine | Plain JavaScript and canvas, no libraries |
| Music data | iTunes Search API |

```
shared/print-engine.mjs   Draws a print. Used by the website and the server.
backend/
  services/albums.js      Fetches each album once, then keeps our own copy
  services/palette.js     Takes five colours from a cover
  services/previewImage.js  Draws the picture shown for shared links
  services/clubs.js       Decides when a club's prints are revealed
  services/people.js      Who follows whom
  services/year.js        A year of listening as rings, and what stands out
  services/duet.js        Where two people agree and disagree
  controllers/ models/ routes/ middleware/
  scripts/migrate-to-prints.js
frontend/src/
  components/PrintCanvas.tsx  One print on the page
  components/MoodPrint.tsx    The print you can drag to set the mood
  pages/  lib/
```

Apple allows about 20 searches a minute for the whole server. Albums and searches are saved so most visits need none of them, and when the limit is reached, search falls back to albums already saved.

## API

| Method | Route | Signed in | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register`, `/api/auth/login` | | Get an account or a token |
| POST | `/api/auth/google` | | Sign in, sign up or recover an account with Google |
| GET, PATCH | `/api/auth/me` | ✓ | Your details; change your bio |
| GET | `/api/auth/me/data` | ✓ | Everything saved about you |
| POST | `/api/auth/me/password`, `/api/auth/me/google`, `/api/auth/me/delete` | ✓ | Change your password; connect Google; delete your account |
| GET | `/api/music/search?q=` | | Search albums |
| GET | `/api/music/albums/:id` | | Album, songs, colours, average rating |
| GET | `/api/music/albums/:id/prints` | | Everyone's prints of an album |
| POST | `/api/prints` | ✓ | Log an album |
| GET | `/api/prints/recent` | | Newest prints |
| GET | `/api/prints/following` | ✓ | Newest prints by people you follow |
| GET | `/api/prints/:id` | | One print |
| PUT, DELETE | `/api/prints/:id` | ✓ | Change or delete your print |
| GET | `/api/galleries/:handle` | | Someone's gallery |
| GET | `/api/people?q=` | | Find people by name |
| GET | `/api/people/suggested` | ✓ | Who to follow next |
| GET | `/api/people/:handle/followers`, `/following` | | Lists of people |
| PUT, DELETE | `/api/people/:handle/follow` | ✓ | Follow or unfollow |
| GET | `/api/galleries/:handle/years/:year` | | Someone's year as one drawing, with facts |
| GET | `/api/duets/:left/:right` | | Two people's taste in one drawing |
| GET, POST | `/api/clubs` | ✓ | Your clubs; start one |
| GET | `/api/clubs/:id` | ✓ | One of your clubs, its open week and past albums |
| GET, POST | `/api/clubs/join/:code` | POST only | See an invite; accept it |
| POST | `/api/clubs/:id/rounds` | ✓ | Pick the next album |
| DELETE | `/api/clubs/:id/rounds/current` | ✓ | Undo a pick before anyone has made a print |
| DELETE | `/api/clubs/:id/members/:userId` | ✓ | Leave (`me`), or remove someone from a club you started |
| POST | `/api/favorites` | ✓ | Save an album for later |
| GET | `/api/favorites/me` | ✓ | Your saved albums |
| DELETE | `/api/favorites/:albumId` | ✓ | Remove a saved album |

Prints, galleries, albums, years and duets also have a `/preview.png`. Signed-in routes expect `Authorization: Bearer <token>`.

## Hosting

**Vercel** (free): import this repository and add MongoDB Atlas from the project's Storage tab. That sets `MONGODB_URI`, and nothing else is needed. To offer "Continue with Google", which also lets people back in after a forgotten password, set `GOOGLE_CLIENT_ID`. [`vercel.json`](vercel.json) holds the rest: pages come from the CDN, and `api/index.js` answers the API and shared links.

**Anywhere with Docker**: the image runs the website and the API together, so it needs one service and one MongoDB database. Set `MONGO_URI` and `PUBLIC_URL`, and `TRUST_PROXY=1` behind a proxy. See [`backend/.env.example`](backend/.env.example).

## License

[MIT](LICENSE)

The `index.html`, `index.js` and `style.css` files at the root are the original prototype.
