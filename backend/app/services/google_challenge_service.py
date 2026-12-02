"""Single-use Google authentication challenges."""

import hashlib
import secrets

from datetime import datetime, timedelta, timezone
from sqlalchemy import update, delete

from app.extensions import db
from app.models import GoogleAuthChallenge


def hash_nonce(nonce):
    return hashlib.sha256(
        nonce.encode("utf-8")
    ).hexdigest()


def create_google_challenge(
    role,
    purpose="authenticate",
    user_id=None
):
    now = datetime.now(timezone.utc)
    nonce = secrets.token_urlsafe(32)

    # Remove expired challenges.
    db.session.execute(
        delete(GoogleAuthChallenge).where(
            GoogleAuthChallenge.expires_at <= now
        )
    )

    challenge = GoogleAuthChallenge(
        nonce_hash=hash_nonce(nonce),
        role=role,
        purpose=purpose,
        user_id=user_id,
        created_at=now,
        expires_at=now + timedelta(minutes=5)
    )

    db.session.add(challenge)
    db.session.commit()

    return nonce


def consume_google_challenge(
    nonce,
    role,
    purpose="authenticate",
    user_id=None
):
    if not isinstance(nonce, str) or len(nonce) != 43:
        return False

    now = datetime.now(timezone.utc)

    statement = (
        update(GoogleAuthChallenge)
        .where(
            GoogleAuthChallenge.nonce_hash == hash_nonce(nonce),
            GoogleAuthChallenge.role == role,
            GoogleAuthChallenge.purpose == purpose,
            GoogleAuthChallenge.user_id == user_id,
            GoogleAuthChallenge.used_at.is_(None),
            GoogleAuthChallenge.expires_at > now
        )
        .values(used_at=now)
    )

    try:
        result = db.session.execute(statement)

        if result.rowcount != 1:
            db.session.rollback()
            return False

        db.session.commit()
        return True

    except Exception:
        db.session.rollback()
        raise
