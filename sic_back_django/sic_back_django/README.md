# sic_back_django

Django + Django REST Framework replacement for the original Spring Boot
backend (`sic_back`). Same routes, same JSON field names, same JWT-based
auth flow, same SSE-based real-time chat — so your existing frontend should
keep working without changes. Database moved from MySQL to PostgreSQL.

## Setup

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# edit .env: set POSTGRES_* to a real database, and change JWT_SECRET / DJANGO_SECRET_KEY

# create the "sic" database in Postgres first, e.g.:
#   createdb sic

python manage.py migrate
python manage.py runserver 0.0.0.0:8081   # 8081 matches server.port in the old application.properties
```

Optional: `python manage.py createsuperuser` won't work out of the box since
this project uses its own lightweight `chat.models.User` (not Django's
built-in auth user) — the Django admin at `/admin/` will still work for
Django's own `auth`/session models, and the `chat` models are registered
there too, but you manage app users only through `/auth/signup`.

## Endpoint mapping (unchanged from the Java version)

| Method | Path | Java source |
|---|---|---|
| POST | `/auth/signup` | `AuthController.createUserHandler` |
| POST | `/auth/signin` | `AuthController.loginHandler` |
| GET | `/user` | `UserController.getAllUsers` |
| GET | `/user/{username}` | `UserController.getUserByUsername` |
| GET | `/api/v1/rooms` | `RoomController.getAllRooms` |
| POST | `/api/v1/rooms/create` | `RoomController.createRoom` |
| PUT | `/api/v1/rooms/{id}` | `RoomController.updateRoom` |
| DELETE | `/api/v1/rooms/{id}` | `RoomController.deleteRoom` |
| POST | `/join` | `JoinController.createOrUpdateJoin` |
| PUT | `/join/{userId}/{roomId}` | `JoinController.updateJoinStatus` |
| GET | `/message/{roomId}` | `MessageController.getAllMessages` |
| GET | `/message/{roomId}/{userId}/unseenMessages` | `MessageController.getUnseenMessages` |
| POST | `/message/{roomId}/{userId}/markseen` | `MessageController.markMessagesSeen` |
| POST | `/message` | `MessageController.createMessage` |
| GET | `/message/sse/room/{roomId}` | `MessageController.streamSseMvc` |
| GET | `/message/{roomId}/{messageId}/{userId}/viewers` | `MessageController.getUsersWhoViewedMessage` |

## Things worth knowing

- **JSON field names were kept intentionally "as-is" from Jackson's default
  output**, including the slightly unusual `"private"` (not `"isPrivate"`)
  on rooms and `"active"` (not `"isActive"`) on joins — this is exactly what
  Lombok + Jackson produced on the Java side, so it's preserved for
  frontend compatibility.
- **The `password` hash is included in `User` JSON responses** (`GET /user`,
  `GET /user/{username}`, and anywhere a user is nested, e.g.
  `room.createdBy`), because the original Java `User` entity had no
  `@JsonIgnore` on it and leaked the bcrypt hash the same way. This is
  reproduced for exact compatibility but it's a real security hole — I'd
  recommend dropping `password` from those responses once you've confirmed
  the frontend doesn't rely on it being there (it shouldn't). One-line fix:
  in `chat/serializers.py`, change `serialize_user`'s default in the few
  call sites that pass `include_password=True`.
- **Password hashing** uses Django's built-in PBKDF2 hasher instead of
  BCrypt. Existing password hashes from the old MySQL database won't
  validate against this — expected, since you're also moving databases.
  Users will need to re-register (or you migrate/re-hash offline).
- **JWT**: token payload now correctly uses the username as `sub`. (The
  original Java code accidentally passed the whole `Authentication` object's
  `toString()` as the subject instead of the plain username — a bug. Since
  the frontend only ever treats the token as an opaque Bearer string, fixing
  this doesn't change frontend behavior.)
- **Auth is not enforced on any endpoint**, matching the original
  `SecurityConfig` which had `anyRequest().permitAll()`. The JWT is parsed
  when present (via `chat/authentication.py`) but nothing is rejected for
  missing/invalid tokens, same as before.
- **SSE** (`chat/sse.py`) is implemented with a simple in-memory queue per
  room, same single-process/in-memory pub-sub approach as the original
  `SseEmitterService`. This only works correctly with **one worker
  process**. In production, run gunicorn with `--workers 1 --threads N`
  (same caveat that applies to your other SSE-based Flask apps) — if you
  need multiple worker processes, swap this for a Redis-backed pub/sub or
  move to Django Channels.
- **Signin failure**: returns `401` with a JSON message. The original Java
  code actually let `BadCredentialsException` bubble up uncaught, resulting
  in a raw Spring Boot `500` error page — that was clearly a bug, not
  intended behavior, so it's fixed here rather than reproduced.
- **Error responses**: the old Java code returned some errors (400/409) as
  a plain text string body; here they're small JSON objects
  (`{"message": "..."}`) instead, since that's what basically every modern
  frontend expects. If your frontend specifically does `response.text()`
  and string-matches the body, you'll want to adjust it (or tell me and
  I'll change these back to plain text).

## What I tested locally

Ran the whole flow end-to-end against a real Django dev server
(SQLite standing in for Postgres just for the smoke test): signup, signup
conflict, signin (success/failure), list/get users, create/list/update/
delete rooms, join/leave a room, send a message, list messages, unseen
messages, mark-as-seen + viewers, and a live SSE connection that received a
broadcasted message in real time. All of it worked as expected.
