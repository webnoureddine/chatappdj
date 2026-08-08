from django.contrib import admin

from .models import ChatRoom, Join, Message, Resive, User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("id", "username")
    search_fields = ("username",)


@admin.register(ChatRoom)
class ChatRoomAdmin(admin.ModelAdmin):
    list_display = ("id", "label", "created_by", "is_private")
    search_fields = ("label",)


@admin.register(Join)
class JoinAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "room", "is_active")


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("id", "room", "user", "date")
    search_fields = ("message",)


@admin.register(Resive)
class ResiveAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "message")
