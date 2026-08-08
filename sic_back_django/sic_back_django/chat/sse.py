"""
Equivalent of services/SseEmitterService.java.

Keeps an in-memory map of room_id -> list of subscriber queues, exactly like
the original `Map<Long, List<SseEmitter>>`. Each connected client (GET
/message/sse/room/{roomId}) gets its own queue.Queue; broadcast_* functions
push JSON-serializable payloads onto every queue for that room.

Also tracks room presence (who's currently connected to a room's SSE
stream) so the frontend can show an online-users list/count. Presence is
tied 1:1 to the lifetime of the SSE connection: opening the stream marks a
user "online" in that room, the connection closing marks them "offline"
again. A user can have more than one open tab/connection to the same room
at once, so we keep a per-user connection count rather than a plain set,
and only consider them offline once every connection has closed.

Caveat (same one that applies to the "VideoStudio" SSE work): this only
works correctly with a single worker process, since state lives in memory.
For multi-process deployment (e.g. gunicorn with >1 worker), swap this for
something backed by Redis pub/sub, or run a single worker with threads.
"""

import queue
import threading
from typing import Dict, List

_lock = threading.Lock()
_emitters_by_room: Dict[int, List["queue.Queue"]] = {}

# Sent periodically so proxies/load balancers don't kill idle connections.
KEEPALIVE_INTERVAL_SECONDS = 15

_presence_lock = threading.Lock()
# room_id -> { user_id: {"username": str, "connections": int} }
_presence_by_room: Dict[int, Dict[int, dict]] = {}


def create_emitter(room_id: int) -> "queue.Queue":
    q: "queue.Queue" = queue.Queue()
    with _lock:
        _emitters_by_room.setdefault(room_id, []).append(q)
    return q


def remove_emitter(room_id: int, q: "queue.Queue") -> None:
    with _lock:
        subscribers = _emitters_by_room.get(room_id)
        if subscribers and q in subscribers:
            subscribers.remove(q)
        if subscribers is not None and not subscribers:
            _emitters_by_room.pop(room_id, None)


def broadcast_message(room_id: int, message_payload: dict) -> None:
    """Equivalent of SseEmitterService.broadcastMessage(-)."""
    with _lock:
        subscribers = list(_emitters_by_room.get(room_id, []))
    for q in subscribers:
        q.put({"type": "message", "data": message_payload})


def broadcast_message_seen(room_id: int, message_id: int, viewers_payload: list) -> None:
    """Equivalent of SseEmitterService.broadcastMessageSeen(-)."""
    with _lock:
        subscribers = list(_emitters_by_room.get(room_id, []))
    for q in subscribers:
        q.put({"type": "seen", "data": {"messageId": message_id, "viewers": viewers_payload}})


# ============================================================================
# Presence
# ============================================================================


def presence_snapshot(room_id: int) -> dict:
    """Current online users for a room, as {"users": [...], "count": N}."""
    with _presence_lock:
        room_users = _presence_by_room.get(room_id, {})
        users = [{"id": uid, "username": info["username"]} for uid, info in room_users.items()]
    return {"users": users, "count": len(users)}


def join_presence(room_id: int, user_id: int, username: str) -> None:
    """Call when an SSE connection for room_id opens with a known user."""
    with _presence_lock:
        room_users = _presence_by_room.setdefault(room_id, {})
        entry = room_users.get(user_id)
        if entry:
            entry["connections"] += 1
        else:
            room_users[user_id] = {"username": username, "connections": 1}
    broadcast_presence(room_id)


def leave_presence(room_id: int, user_id: int) -> None:
    """Call when that SSE connection closes."""
    with _presence_lock:
        room_users = _presence_by_room.get(room_id)
        if not room_users or user_id not in room_users:
            return
        room_users[user_id]["connections"] -= 1
        if room_users[user_id]["connections"] <= 0:
            del room_users[user_id]
        if not room_users:
            _presence_by_room.pop(room_id, None)
    broadcast_presence(room_id)


def broadcast_presence(room_id: int) -> None:
    payload = presence_snapshot(room_id)
    payload["presence"] = True
    with _lock:
        subscribers = list(_emitters_by_room.get(room_id, []))
    for q in subscribers:
        q.put({"type": "presence", "data": payload})


def all_room_presence_counts() -> Dict[int, int]:
    """{room_id: online_count} for every room that currently has someone online."""
    with _presence_lock:
        return {room_id: len(users) for room_id, users in _presence_by_room.items() if users}