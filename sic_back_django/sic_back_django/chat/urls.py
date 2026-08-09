from django.urls import path

from . import views

urlpatterns = [
    # /auth  (config/AuthController.java)
    path("auth/signup", views.signup),
    path("auth/signin", views.signin),

    # /user  (controller/UserController.java)
    path("user", views.list_users),
    path("user/id/<int:user_id>", views.get_user_by_id),
    path("user/<int:user_id>/profile", views.update_profile),
    path("user/<str:username>", views.get_user_by_username),

    # /api/v1/rooms  (controller/RoomController.java)
    path("api/v1/rooms", views.list_rooms),
    path("api/v1/rooms/create", views.create_room),
    path("api/v1/rooms/<int:room_id>", views.room_detail),  # PUT (update) and DELETE
    path("api/v1/rooms/<int:room_id>/invite", views.invite_to_room),

    # /join  (controller/JoinController.java)
    path("join", views.create_or_update_join),
    path("join/<int:user_id>/<int:room_id>", views.update_join_status),

    # /message  (controller/MessageController.java)
    path("message", views.create_message),
    path("message/sse/room/<int:room_id>", views.stream_sse_mvc),
    path("message/<int:room_id>/<int:user_id>/unseenMessages", views.get_unseen_messages),
    path("message/<int:room_id>/<int:user_id>/markseen", views.mark_messages_seen),
    path("message/<int:room_id>/<int:message_id>/<int:user_id>/viewers", views.get_users_who_viewed_message),
    path("message/<int:room_id>", views.get_all_messages),

    # /presence  (room online-user counts, used by the room list sidebar)
    path("presence/rooms", views.room_presence_counts),
]