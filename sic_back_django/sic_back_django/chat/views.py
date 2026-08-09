import datetime
import json
import time

from django.http import StreamingHttpResponse
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from . import sse
from .jwt_utils import extract_username, generate_token
from .models import ChatRoom, Join, Message, Resive, User
from .serializers import serialize_join, serialize_message, serialize_room, serialize_user

# ============================================================================
# /auth  -- equivalent of config/AuthController.java
# ============================================================================


@api_view(["POST"])
def signup(request):
    username = (request.data.get("username") or "").strip()
    password = request.data.get("password") or ""

    if not username:
        return Response({"message": "Username cannot be empty"}, status=status.HTTP_400_BAD_REQUEST)
    if not password.strip():
        return Response({"message": "Password cannot be empty"}, status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(username=username).exists():
        return Response({"message": "User already exists"}, status=status.HTTP_409_CONFLICT)

    user = User(username=username)
    user.set_password(password)
    user.save()

    token = generate_token(user.username)
    return Response(
        {"id": user.id, "username": user.username, "token": token},
        status=status.HTTP_202_ACCEPTED,
    )


@api_view(["POST"])
def signin(request):
    username = request.data.get("username") or ""
    password = request.data.get("password") or ""

    try:
        user = User.objects.get(username=username)
    except User.DoesNotExist:
        return Response({"message": "invalid password or username"}, status=status.HTTP_401_UNAUTHORIZED)

    if not user.check_password(password):
        return Response({"message": "invalid password or username"}, status=status.HTTP_401_UNAUTHORIZED)

    token = generate_token(user.username)
    return Response(
        {"id": user.id, "username": user.username, "token": token},
        status=status.HTTP_202_ACCEPTED,
    )


# ============================================================================
# /user  -- equivalent of controller/UserController.java
# ============================================================================


@api_view(["GET"])
def list_users(request):
    users = User.objects.all()
    return Response([serialize_user(u) for u in users])


@api_view(["GET"])
def get_user_by_username(request, username):
    try:
        user = User.objects.get(username=username)
    except User.DoesNotExist:
        return Response(
            {"message": f"User not found with username: {username}"},
            status=status.HTTP_404_NOT_FOUND,
        )
    return Response(serialize_user(user))


@api_view(["GET"])
def get_user_by_id(request, user_id):
    """GET /user/id/{id} - used by the frontend to look up a profile from a
    user id (messages/rooms/joins only carry ids, not usernames)."""
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"message": f"User not found with id: {user_id}"}, status=status.HTTP_404_NOT_FOUND)
    return Response(serialize_user(user, include_password=False))


# Generous but bounded - a 256x256 JPEG the frontend produces is normally a
# few tens of KB; this just stops someone stuffing an enormous file in.
MAX_AVATAR_DATA_URL_LENGTH = 400_000


@api_view(["PUT"])
def update_profile(request, user_id):
    """PUT /user/{id}/profile  body: {"displayName": ..., "bio": ..., "avatar": ...}

    Same trust model as the rest of this API (create_room, join, etc. all
    trust a body/path-provided id rather than requiring the caller to be
    that user) - EXCEPT here, where identity spoofing is more sensitive, we
    additionally reject the request if a *valid* token is present but
    belongs to someone else. No token still goes through (matches the
    "permitAll" policy everywhere else).
    """
    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"message": f"User not found with id: {user_id}"}, status=status.HTTP_404_NOT_FOUND)

    requester = request.user if isinstance(request.user, User) else None
    if requester is not None and requester.id != user.id:
        return Response({"message": "You can only edit your own profile"}, status=status.HTTP_403_FORBIDDEN)

    body = request.data

    if "displayName" in body:
        user.display_name = (body.get("displayName") or "").strip()[:150]

    if "bio" in body:
        user.bio = (body.get("bio") or "").strip()[:500]

    if "avatar" in body:
        avatar = body.get("avatar") or ""
        if avatar:
            if not avatar.startswith("data:image/"):
                return Response(
                    {"message": "avatar must be a data:image/... URL"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if len(avatar) > MAX_AVATAR_DATA_URL_LENGTH:
                return Response({"message": "Image is too large"}, status=status.HTTP_400_BAD_REQUEST)
        user.avatar = avatar

    user.save()
    return Response(serialize_user(user, include_password=False))


# ============================================================================
# /api/v1/rooms  -- equivalent of controller/RoomController.java
# ============================================================================


@api_view(["GET"])
def list_rooms(request):
    """GET /api/v1/rooms?userId=<id>

    Public rooms are always included. Private rooms are only included for
    the room's creator, or someone who already has a Join record (they were
    invited, or joined back when the room was still public). Pass
    ?userId=<id> so the response can be filtered for that caller - without
    it (or for an unrecognized id), only public rooms come back.
    """
    rooms = ChatRoom.objects.select_related("created_by").all()

    user_id = request.query_params.get("userId")
    try:
        user_id = int(user_id) if user_id is not None else None
    except (TypeError, ValueError):
        user_id = None

    member_room_ids = set()
    if user_id is not None:
        member_room_ids = set(Join.objects.filter(user_id=user_id).values_list("room_id", flat=True))

    visible = [
        room
        for room in rooms
        if not room.is_private
        or (user_id is not None and (room.created_by_id == user_id or room.id in member_room_ids))
    ]
    return Response([serialize_room(r) for r in visible])


@api_view(["POST"])
def create_room(request):
    body = request.data
    created_by_id = (body.get("createdBy") or {}).get("id")
    created_by = None
    if created_by_id is not None:
        try:
            created_by = User.objects.get(id=created_by_id)
        except User.DoesNotExist:
            return Response({"message": f"User not found with id: {created_by_id}"}, status=status.HTTP_404_NOT_FOUND)

    room = ChatRoom.objects.create(
        label=body.get("label"),
        created_by=created_by,
        is_private=body.get("private", True),
    )
    return Response(serialize_room(room), status=status.HTTP_201_CREATED)


@api_view(["PUT", "DELETE"])
def room_detail(request, room_id):
    """Handles both PUT (update) and DELETE for /api/v1/rooms/{id}, since
    both share the same URL and Django needs one view per path."""
    try:
        room = ChatRoom.objects.get(id=room_id)
    except ChatRoom.DoesNotExist:
        return Response({"message": f"Room not found with id: {room_id}"}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "DELETE":
        Join.objects.filter(room_id=room.id).delete()
        room.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    # PUT
    body = request.data
    if "label" in body:
        room.label = body.get("label")
    if "private" in body:
        room.is_private = body.get("private")
    room.save()
    return Response(serialize_room(room))


# ============================================================================
# /join  -- equivalent of controller/JoinController.java
# ============================================================================


@api_view(["POST"])
def create_or_update_join(request):
    body = request.data
    user_id = body.get("userId")
    room_id = body.get("roomId")

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"message": "User not found"}, status=status.HTTP_404_NOT_FOUND)
    try:
        room = ChatRoom.objects.get(id=room_id)
    except ChatRoom.DoesNotExist:
        return Response({"message": "Room not found"}, status=status.HTTP_404_NOT_FOUND)

    already_member = Join.objects.filter(user=user, room=room).exists()
    if room.is_private and room.created_by_id != user.id and not already_member:
        return Response(
            {"message": "This room is private. Ask the room owner to invite you."},
            status=status.HTTP_403_FORBIDDEN,
        )

    join, _created = Join.objects.get_or_create(user=user, room=room, defaults={"is_active": True})
    join.is_active = True
    join.save()

    return Response(serialize_join(join))


@api_view(["POST"])
def invite_to_room(request, room_id):
    """POST /api/v1/rooms/{room_id}/invite  body: {"inviterId": ..., "userId": ...}

    Only the room's creator can invite. Creates (or reactivates visibility
    of) a Join record for the invitee, which is what list_rooms and
    create_or_update_join use to decide someone belongs in a private room.
    This doesn't mark them active/online - it just makes the room visible
    to them and lets them subsequently call /join themselves.
    """
    body = request.data
    inviter_id = body.get("inviterId")
    invitee_id = body.get("userId")

    try:
        room = ChatRoom.objects.get(id=room_id)
    except ChatRoom.DoesNotExist:
        return Response({"message": f"Room not found with id: {room_id}"}, status=status.HTTP_404_NOT_FOUND)

    if room.created_by_id != inviter_id:
        return Response({"message": "Only the room owner can invite people"}, status=status.HTTP_403_FORBIDDEN)

    try:
        invitee = User.objects.get(id=invitee_id)
    except User.DoesNotExist:
        return Response({"message": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    join, _created = Join.objects.get_or_create(user=invitee, room=room, defaults={"is_active": False})
    return Response(serialize_join(join), status=status.HTTP_201_CREATED)


@api_view(["PUT"])
def update_join_status(request, user_id, room_id):
    try:
        join = Join.objects.get(user_id=user_id, room_id=room_id)
    except Join.DoesNotExist:
        return Response({"message": "Join record not found"}, status=status.HTTP_404_NOT_FOUND)

    join.is_active = False
    join.save()
    return Response(serialize_join(join))


# ============================================================================
# /message  -- equivalent of controller/MessageController.java
# ============================================================================


@api_view(["GET"])
def get_all_messages(request, room_id):
    messages = Message.objects.select_related("user", "room").filter(room_id=room_id).order_by("id")
    return Response([serialize_message(m) for m in messages])


@api_view(["GET"])
def get_unseen_messages(request, room_id, user_id):
    all_messages = Message.objects.select_related("user", "room").filter(room_id=room_id).order_by("id")
    seen_message_ids = set(
        Resive.objects.filter(user_id=user_id, message__room_id=room_id).values_list("message_id", flat=True)
    )
    unseen = [m for m in all_messages if m.id not in seen_message_ids]
    return Response([serialize_message(m) for m in unseen])


@api_view(["POST"])
def mark_messages_seen(request, room_id, user_id):
    message_ids = request.data if isinstance(request.data, list) else request.data.get("messageIds", [])

    try:
        user = User.objects.get(id=user_id)
    except User.DoesNotExist:
        return Response({"message": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    for message_id in message_ids:
        try:
            message = Message.objects.get(id=message_id)
        except Message.DoesNotExist:
            continue
        Resive.objects.get_or_create(user=user, message=message)

        viewers = User.objects.filter(
            resives__message_id=message_id,
            resives__message__room_id=room_id,
        ).exclude(id=message.user_id).distinct()
        viewers_payload = [serialize_user(v, include_password=False) for v in viewers]
        sse.broadcast_message_seen(room_id=int(room_id), message_id=message_id, viewers_payload=viewers_payload)

    return Response(status=status.HTTP_200_OK)


@api_view(["POST"])
def create_message(request):
    body = request.data
    content = body.get("message")
    room_data = body.get("room") or {}
    user_data = body.get("user") or {}

    if not content or not room_data.get("id"):
        return Response(
            {"message": "Message content and room cannot be null"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        room = ChatRoom.objects.get(id=room_data["id"])
    except ChatRoom.DoesNotExist:
        return Response({"message": "Room not found"}, status=status.HTTP_404_NOT_FOUND)
    try:
        user = User.objects.get(id=user_data.get("id"))
    except User.DoesNotExist:
        return Response({"message": "User not found"}, status=status.HTTP_404_NOT_FOUND)

    message = Message.objects.create(
        message=content,
        user=user,
        room=room,
        date=datetime.datetime.now().isoformat(),
    )

    payload = serialize_message(message)
    sse.broadcast_message(room_id=room.id, message_payload=payload)
    return Response(payload)


def stream_sse_mvc(request, room_id):
    """Equivalent of MessageController.streamSseMvc(-) / GET /message/sse/room/{roomId}.

    This is a plain Django view (not a DRF @api_view), so JwtAuthentication
    never runs for it - and browsers' native EventSource can't send a custom
    Authorization header anyway. So identity for this endpoint comes from a
    `?token=` query param instead. No token, or an invalid one, still works
    (matches the "permitAll" policy everywhere else) - it just means that
    connection isn't tracked in room presence.
    """
    room_id = int(room_id)

    token = request.GET.get("token") or ""
    user = None
    username = extract_username(token) if token else None
    if username:
        user = User.objects.filter(username=username).first()

    q = sse.create_emitter(room_id)
    if user:
        sse.join_presence(room_id, user.id, user.username)

    def event_stream():
        try:
            # Every connected client - including this brand new one, since its
            # queue was already registered above - gets the current presence
            # list as the very first event, so late joiners see who's online
            # without waiting for the next join/leave.
            initial_presence = sse.presence_snapshot(room_id)
            initial_presence["presence"] = True
            yield f"data: {json.dumps(initial_presence)}\n\n"

            while True:
                try:
                    item = q.get(timeout=sse.KEEPALIVE_INTERVAL_SECONDS)
                except Exception:
                    # keepalive comment line, prevents proxies from closing the connection
                    yield ": keepalive\n\n"
                    continue

                yield f"data: {json.dumps(item['data'])}\n\n"
        except GeneratorExit:
            sse.remove_emitter(room_id, q)
            if user:
                sse.leave_presence(room_id, user.id)
            raise

    response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"  # disable nginx buffering, matches proxy configs used elsewhere
    return response


@api_view(["GET"])
def room_presence_counts(request):
    """GET /presence/rooms -> [{"roomId": 1, "count": 3}, ...] for every room
    that currently has at least one person online. Lets the room list show a
    live online-count badge without opening an SSE connection per room."""
    counts = sse.all_room_presence_counts()
    return Response([{"roomId": room_id, "count": count} for room_id, count in counts.items()])


@api_view(["GET"])
def get_users_who_viewed_message(request, room_id, message_id, user_id):
    try:
        message = Message.objects.get(id=message_id, room_id=room_id)
    except Message.DoesNotExist:
        return Response([])

    viewers = User.objects.filter(
        resives__message_id=message_id,
        resives__message__room_id=room_id,
    ).exclude(id=message.user_id).distinct()

    return Response([serialize_user(v, include_password=False) for v in viewers])