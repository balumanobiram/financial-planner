"""Catch up (behind login): set many balances to their real figures in one go."""

import uuid

from fastapi import APIRouter, status

from app.api.deps import DbSession, Now
from app.schemas.catch_up import CatchUpRequest, CatchUpResponse
from app.services import catch_up as service

router = APIRouter(tags=["catch-up"])


@router.post("/catch-up")
def catch_up(body: CatchUpRequest, db: DbSession, now: Now) -> CatchUpResponse:
    """Type what your bank app / card app / friend says; each gap becomes one entry.
    All lines are saved together — if one fails (e.g. an archived card), none are."""
    results = service.apply_catch_up(db, body.items, now)
    db.commit()
    return CatchUpResponse(results=results, changed=sum(r.recorded_as != "none" for r in results))


@router.delete("/people/adjustments/{adjustment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_person_adjustment(adjustment_id: uuid.UUID, db: DbSession) -> None:
    """Undo a "set what they owe" correction."""
    service.delete_person_adjustment(db, adjustment_id)
    db.commit()
