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

![Playing a song on its print](docs/play.jpg)

## Features

- **Try it first**: visitors can make prints before creating an account, and keep them afterwards
- **Your four** at `/four`: pick four favourite albums and get one picture to share, with no account needed. They hang at the top of your gallery
- **Prints you can play**: press a band to hear that song's preview, and the band fills with colour and moves with the sound
- **Whole albums in your own app**: Spotify, YouTube Music, Apple Music, JioSaavn or Amazon Music, or played on the page
- **The story of every album and artist**, from Wikipedia and Wikidata, set like the notes inside a record sleeve
- **Pages in the cover's colours**: opening an album is like stepping into its sleeve
- **Galleries** at `/@name`, arranged by month, mood or colour, with five-star prints hung larger
- **One album, many prints**: every album page shows how everyone heard it
- **Sharing**: a story-size picture, and links that show the print when pasted into a chat
- **Diary**: notes for everyone or only you, listening dates and repeat listens
- **Album clubs**: up to eight friends hear one album a week. Prints stay hidden until everyone is done, then all the covers come off at once
- **Your year in one print** at `/@name/2026`: every listen is a ring, from January at the centre to December at the edge
- **Duets** at `/duet/name/name`: two people's taste in one print, with what they agree on, fight about and should play each other next
- **Following**: new prints from people you follow, on your home page
- **Likes and comments** on prints, with an activity page. Owners can delete comments on their prints, and anyone can report or block
- **Lists** of albums, in your order and with your notes, shown as records on a shelf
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

Tests use a throwaway MongoDB and stand-ins for Apple's music search and Wikipedia, so they need no accounts and no internet. To try the whole app with invented albums, run `node __tests__/support/fakeItunes.js` and `node __tests__/support/fakeWiki.js`, start the backend with the settings below, then search for "all".

```bash
ITUNES_API_URL=http://localhost:5099 WIKI_API_URL=http://localhost:5098 FEATURED_ALBUMS=1001,1003,1007 npm run dev
```

## How it is built

| Part | Made with |
| --- | --- |
| Website | React 19, TypeScript, Vite |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB |
| Print engine | Plain JavaScript and canvas, no libraries |
| Music data and previews | iTunes Search API |
| Stories and facts | Wikipedia, Wikidata and Wikimedia Commons |

```
shared/print-engine.mjs   Draws a print. Used by the website and the server.
backend/
  services/albums.js      Fetches each album once, then keeps our own copy
  services/artists.js     An artist and all their albums, one copy of each
  services/wiki.js        Asks Wikipedia and Wikidata
  services/stories.js     Reads the story of an album or artist once, then keeps it
  services/youtube.js     Finds an album's songs on YouTube, and checks each one
  services/featured.js    The records on the front page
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
  components/PlayablePrint.tsx  The print you can press to hear
  lib/player.ts               Plays previews and reads their sound wave
  lib/room.ts                 Turns a page the colours of a record
  lib/apps.ts                 Links to each music app
  pages/  lib/
```

Apple allows about 20 searches a minute for the whole server. Albums and searches are saved so most visits need none of them, and when the limit is reached, search falls back to albums already saved.

Apple lets previews play only beside a link to the music and the words "provided courtesy of iTunes", so the player always shows both, and stops when you leave the pages about that music. Wikipedia's text is shown with a link to the article and its licence, and photos with their author and licence. An album's story is matched by its Apple Music number when Wikidata knows it. If not, the name, artist and year must all fit, and if they do not, no story is shown.

A free YouTube key allows 100 searches a day, so an album is only looked up when someone presses YouTube on its page. Each song must match by name and length. YouTube lets apps keep these answers for 30 days at most, so the database deletes them after 29, and albums people still play are checked again without a search.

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
| GET | `/api/music/albums/:id/story` | | What Wikipedia says about an album, and its Spotify and YouTube ids |
| GET | `/api/music/albums/:id/youtube` | | One YouTube video for each song |
| GET | `/api/music/artists/:id` | | Artist, albums and recent prints of them |
| GET | `/api/music/artists/:id/story` | | What Wikipedia says about an artist, with a photo |
| GET | `/api/music/featured` | | The records on the front page |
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

**Vercel** (free): import this repository and add MongoDB Atlas from the project's Storage tab. That sets `MONGODB_URI`, and nothing else is needed. To find whole albums on YouTube, set `YOUTUBE_API_KEY`. To offer "Continue with Google", which also lets people back in after a forgotten password, set `GOOGLE_CLIENT_ID`. [`vercel.json`](vercel.json) holds the rest: pages come from the CDN, and `api/index.js` answers the API and shared links.

**Anywhere with Docker**: the image runs the website and the API together, so it needs one service and one MongoDB database. Set `MONGO_URI` and `PUBLIC_URL`, and `TRUST_PROXY=1` behind a proxy. See [`backend/.env.example`](backend/.env.example).

## License

[MIT](LICENSE)

The `index.html`, `index.js` and `style.css` files at the root are the original prototype.
