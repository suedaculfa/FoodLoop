import asyncio
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware

from fastapi import Depends, FastAPI
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.scheduler import periodic_lifecycle_worker, run_lifecycle_sweep
from app.modules.admin.router import router as admin_router
from app.modules.auth.dependencies import require_admin
from app.modules.auth.router import router as auth_router
from app.modules.listings.router import router as listings_router
from app.modules.reservations.router import router as reservations_router
from app.modules.listings.router import release_overdue_reservations
from app.modules.ai.router import router as ai_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    stop_event = asyncio.Event()
    worker_task = asyncio.create_task(periodic_lifecycle_worker(stop_event))
    try:
        yield
    finally:
        stop_event.set()
        await worker_task


app = FastAPI(
    title="FoodLoop API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(listings_router)
app.include_router(reservations_router)
app.include_router(ai_router)

@app.get("/health/live", tags=["Health"])
def health_live():
    return {"status": "ok"}


@app.post("/api/v1/admin/maintenance/sweep", tags=["Admin"])
def trigger_manual_sweep(
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    return run_lifecycle_sweep(db)