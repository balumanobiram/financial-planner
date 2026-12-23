"""Route registry. Anything under `protected_router` requires a valid Bearer token.

Add new feature routers to `protected_router` — they are secured automatically.
"""

from fastapi import APIRouter, Depends

from app.api import accounts, auth, cards, catch_up, categories, dashboard, health, imports, inbox, ingest, people, plan, reports, transactions
from app.api.deps import require_user

public_router = APIRouter()
public_router.include_router(health.router)
public_router.include_router(auth.public_router)
public_router.include_router(ingest.router)  # create-only, see app/api/ingest.py

protected_router = APIRouter(dependencies=[Depends(require_user)])
protected_router.include_router(auth.router)
protected_router.include_router(accounts.router)
protected_router.include_router(cards.router)
protected_router.include_router(people.router)
protected_router.include_router(categories.router)
protected_router.include_router(transactions.router)
protected_router.include_router(imports.router)
protected_router.include_router(dashboard.router)
protected_router.include_router(reports.router)
protected_router.include_router(inbox.router)
protected_router.include_router(plan.router)
protected_router.include_router(catch_up.router)
