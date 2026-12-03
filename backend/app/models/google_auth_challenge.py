from datetime import datetime, timezone

from app.extensions import db


class GoogleAuthChallenge(db.Model):
    __tablename__ = "google_auth_challenges"

    id = db.Column(db.Integer, primary_key=True)

    nonce_hash = db.Column(
        db.String(64),
        unique=True,
        nullable=False
    )

    role = db.Column(
        db.String(20),
        nullable=False
    )

    purpose = db.Column(
        db.String(20),
        nullable=False
    )

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    expires_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        index=True
    )

    used_at = db.Column(
        db.DateTime(timezone=True),
        nullable=True
    )

    __table_args__ = (
        db.CheckConstraint(
            "role IN ('customer', 'provider')",
            name="ck_google_challenge_role"
        ),
        db.CheckConstraint(
            "purpose IN ('authenticate', 'link', 'close_account')",
            name="ck_google_challenge_purpose"
        ),
        db.CheckConstraint(
            "(purpose = 'authenticate' AND user_id IS NULL) OR "
            "(purpose IN ('link', 'close_account') AND user_id IS NOT NULL)",
            name="ck_google_challenge_user"
        ),
    )
