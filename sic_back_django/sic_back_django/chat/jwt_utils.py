"""
Equivalent of config/JwtUtil.java. Uses PyJWT with the same HS256 algorithm.

Note: the original Java code had a bug where it called
`tokenProvider.generateToken(String.valueOf(authentication))`, passing the
whole Authentication object's toString() as the subject instead of the
plain username. Here we generate the token with the actual username as the
subject, which is the clearly intended behavior. This does not affect the
frontend since the token is only ever treated as an opaque Bearer string.
"""

import datetime

import jwt
from django.conf import settings


def generate_token(username: str) -> str:
    now = datetime.datetime.utcnow()
    payload = {
        "sub": username,
        "iat": now,
        "exp": now + settings.JWT_EXPIRATION_DELTA,
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")


def decode_token(token: str) -> dict:
    """Raises jwt.PyJWTError (or a subclass) if the token is invalid/expired."""
    return jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])


def extract_username(token: str) -> str | None:
    try:
        payload = decode_token(token)
    except jwt.PyJWTError:
        return None
    return payload.get("sub")


def validate_token(token: str, username: str) -> bool:
    try:
        payload = decode_token(token)
    except jwt.PyJWTError:
        return False
    return payload.get("sub") == username
