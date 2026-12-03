"""Add Google account closure challenge.

Revision ID: c9f3a8217d40
Revises: e6c6bba4f216
"""

from alembic import op


revision = "c9f3a8217d40"
down_revision = "e6c6bba4f216"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table(
        "google_auth_challenges"
    ) as batch_op:

        batch_op.drop_constraint(
            "ck_google_challenge_purpose",
            type_="check"
        )

        batch_op.drop_constraint(
            "ck_google_challenge_user",
            type_="check"
        )

        batch_op.create_check_constraint(
            "ck_google_challenge_purpose",
            "purpose IN "
            "('authenticate', 'link', 'close_account')"
        )

        batch_op.create_check_constraint(
            "ck_google_challenge_user",
            "(purpose = 'authenticate' AND user_id IS NULL) OR "
            "(purpose IN ('link', 'close_account') "
            "AND user_id IS NOT NULL)"
        )


def downgrade():
    op.execute(
        "DELETE FROM google_auth_challenges "
        "WHERE purpose = 'close_account'"
    )

    with op.batch_alter_table(
        "google_auth_challenges"
    ) as batch_op:

        batch_op.drop_constraint(
            "ck_google_challenge_purpose",
            type_="check"
        )

        batch_op.drop_constraint(
            "ck_google_challenge_user",
            type_="check"
        )

        batch_op.create_check_constraint(
            "ck_google_challenge_purpose",
            "purpose IN ('authenticate', 'link')"
        )

        batch_op.create_check_constraint(
            "ck_google_challenge_user",
            "(purpose = 'authenticate' AND user_id IS NULL) OR "
            "(purpose = 'link' AND user_id IS NOT NULL)"
        )
