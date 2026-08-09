"""
These are plain functions rather than DRF ModelSerializers, because the
priority here is byte-for-byte matching the JSON shape Jackson produced on
the Spring Boot side (including its slightly unusual boolean naming:
`isPrivate` -> "private", `isActive` -> "active"), so the existing frontend
keeps working unmodified.
"""

from .models import ChatRoom, Join, Message, User


def serialize_user(user: User | None, include_password: bool = True) -> dict | None:
    if user is None:
        return None
    data = {
        "id": user.id,
        "username": user.username,
        "displayName": user.display_name or user.username,
        "bio": user.bio,
        "avatar": user.avatar,
    }
    if include_password:
        # NOTE: the original Java User entity had no @JsonIgnore on password,
        # so GET /user and GET /user/{username} leaked the bcrypt hash in the
        # response. We reproduce that here for exact API compatibility, but
        # this is a real security issue worth fixing - see README.md.
        data["password"] = user.password
    return data


def serialize_room(room: ChatRoom) -> dict:
    return {
        "id": room.id,
        "label": room.label,
        "createdBy": serialize_user(room.created_by) if room.created_by_id else None,
        "private": room.is_private,
    }


def serialize_join(join: Join) -> dict:
    return {
        "id": {"userId": join.user_id, "roomId": join.room_id},
        "user": serialize_user(join.user),
        "room": serialize_room(join.room),
        "active": join.is_active,
    }


def serialize_message(message: Message) -> dict:
    return {
        "id": message.id,
        "message": message.message,
        "user": serialize_user(message.user),
        "room": serialize_room(message.room),
        "date": message.date,
    }