# Chatterbox

A React chat app (login/signup, rooms, real-time messaging) restyled with
Tailwind CSS.

## What changed

- **Styling**: all custom `.css` files replaced with Tailwind utility classes.
  New color palette (dark "ink" background + teal/amber accents), Space
  Grotesk + Inter + JetBrains Mono type system, and small polish touches
  (message bubbles, room list, modals, focus states).
- **Config**: backend host/port is no longer hardcoded across 6+ files —
  it's now read from one place.
- Fixed a couple of small bugs found along the way: `api.js` pointed at
  port `8080` while every other file was hardcoded to `8081` (inconsistent);
  and the signup link/route had a typo (`/singup`) creating a dead route.

## Changing the host / port

Edit the **`.env`** file at the project root:

```bash
# This app's own dev server
HOST=localhost
PORT=3000

# The backend API this app talks to
REACT_APP_API_PROTOCOL=http
REACT_APP_API_HOST=localhost
REACT_APP_API_PORT=8081
```

Restart `npm start` after editing — React only reads `.env` at startup.

Under the hood, every request goes through `src/config.js`, which builds
`API_BASE_URL` from those variables, and `src/component/api.js`, a single
shared Axios instance (used by every component) that attaches the URL and
your auth token automatically.

## Running it

```bash
npm install
npm start
```

The app opens at `http://localhost:3000` (or whatever you set `PORT` to)
and expects the backend at the URL configured above.

## Project structure

```
.env                   # host/port config — edit this
src/config.js          # reads .env into API_BASE_URL
src/component/api.js   # shared axios instance (adds base URL + auth token)
src/component/         # Login, Signup, Room (sidebar), ChatRoom, popup
src/index.css           # Tailwind directives + shared component classes
tailwind.config.js      # color palette, fonts, animations
```
