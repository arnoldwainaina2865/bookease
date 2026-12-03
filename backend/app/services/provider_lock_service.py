"""Serialize provider operations that affect booking availability."""

from sqlalchemy import update, select

from app.extensions import db
from app.models import Provider


def lock_provider(provider_id):
    """
    Acquire a provider write lock for the current transaction.

    The calling route must commit or roll back the transaction.
    """

    result = db.session.execute(
        update(Provider)
        .where(Provider.id == provider_id)
        .values(updated_at=Provider.updated_at)
        .execution_options(synchronize_session=False)
    )

    if result.rowcount != 1:
        return None

    return db.session.execute(
        select(Provider)
        .where(Provider.id == provider_id)
        .execution_options(populate_existing=True)
    ).scalar_one_or_none()
