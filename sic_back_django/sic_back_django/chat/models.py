from django.contrib.auth.hashers import check_password, make_password
from django.db import models


class User(models.Model):
    """Equivalent of model/User.java (table t_users)."""

    username = models.CharField(max_length=150, unique=True)
    password = models.CharField(max_length=255)  # stored hashed, like BCryptPasswordEncoder did

    # Profile fields - not part of the original Java model. `username` stays
    # the login identifier (and the JWT subject) and is never renamed via
    # the profile endpoint; `display_name` is the editable "shown" name.
    display_name = models.CharField(max_length=150, blank=True, default="")
    bio = models.TextField(max_length=500, blank=True, default="")
    # Stored as a data: URL (base64) rather than a file, so this doesn't need
    # MEDIA_ROOT/media serving set up. The frontend downsizes the image to a
    # small JPEG client-side before upload to keep this from getting huge -
    # see CHANGES.md for the size cap enforced server-side too.
    avatar = models.TextField(blank=True, default="")

    class Meta:
        db_table = "t_users"

    def set_password(self, raw_password: str) -> None:
        self.password = make_password(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password(raw_password, self.password)

    def __str__(self) -> str:
        return self.username


class ChatRoom(models.Model):
    """Equivalent of model/ChatRoom.java (table T_ChatRoom)."""

    label = models.CharField(max_length=255, null=True, blank=True)
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="rooms", db_column="user_id",
    )
    # Java field "isPrivate" -> Lombok getter isPrivate()/setPrivate() -> Jackson JSON key "private"
    is_private = models.BooleanField(default=True, db_column="is_private")

    class Meta:
        db_table = "T_ChatRoom"

    def __str__(self) -> str:
        return self.label or f"Room {self.id}"


class Join(models.Model):
    """Equivalent of model/Join.java + model/JoinId.java (table R_Join).

    The Java side uses a composite primary key (user_id, room_id) via
    @EmbeddedId. Django doesn't support composite PKs cleanly, so we keep a
    normal auto id and enforce the same uniqueness with unique_together;
    the API layer still exposes "id": {"userId":..,"roomId":..} to match
    the original JSON shape exactly.
    """

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="joins", db_column="user_id")
    room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name="joins", db_column="room_id")
    # Java field "isActive" -> Lombok isActive()/setActive() -> Jackson JSON key "active"
    is_active = models.BooleanField(default=True, db_column="is_active")

    class Meta:
        db_table = "R_Join"
        unique_together = ("user", "room")

    def __str__(self) -> str:
        return f"Join(user={self.user_id}, room={self.room_id}, active={self.is_active})"


class Message(models.Model):
    """Equivalent of model/Message.java (table T_Message)."""

    message = models.TextField()
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="messages", db_column="user_id")
    room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name="messages", db_column="room_id")
    # kept as a plain string, same as the Java side (String.valueOf(LocalDateTime.now()))
    date = models.CharField(max_length=64)

    class Meta:
        db_table = "T_Message"

    def __str__(self) -> str:
        return f"Message({self.id})"


class Resive(models.Model):
    """Equivalent of model/Resive.java + model/ResiveId.java (table R_resive).

    Tracks which users have "seen" which messages (read receipts).
    """

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="resives", db_column="user_id")
    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="resives", db_column="message_id")

    class Meta:
        db_table = "R_resive"
        unique_together = ("user", "message")