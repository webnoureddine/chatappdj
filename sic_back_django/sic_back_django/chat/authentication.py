"""
Equivalent of config/JwtRequestFilter.java.

The original SecurityConfig used `authorizeHttpRequests(...).anyRequest().permitAll()`,
meaning every endpoint was reachable with or without a token - the filter only
attached the authenticated principal when a valid Bearer token was present.
We replicate that: requests without a valid token are NOT rejected, they're
just treated as anonymous. Views that need "who is calling" can read
`request.user` (a chat.models.User instance) when authenticated.
"""

from rest_framework.authentication import BaseAuthentication

from .jwt_utils import extract_username
from .models import User


class JwtAuthentication(BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.headers.get("Authorization")
        if not auth_header or not auth_header.startswith("Bearer "):
            return None

        token = auth_header[len("Bearer "):]
        username = extract_username(token)
        if not username:
            return None

        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return None

        return (user, token)
