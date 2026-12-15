import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.middleware.base import RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.core.database import get_db
from app.core.config import settings
from app.core.scheduler import periodic_lifecycle_worker, run_lifecycle_sweep
from app.modules.admin.router import router as admin_router
from app.modules.auth.dependencies import require_admin
from app.modules.auth.router import router as auth_router
from app.modules.listings.router import router as listings_router
from app.modules.reservations.router import router as reservations_router
from app.modules.listings.router import release_overdue_reservations
from app.modules.ai.router import router as ai_router

FRONTEND_DIST_DIR = Path(__file__).resolve().parents[1] / "public"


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
    allow_origins=[settings.app_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def validate_request_origin(
    request: Request,
    call_next: RequestResponseEndpoint,
) -> Response:
    origin = request.headers.get("origin")
    state_changing_method = request.method in {"POST", "PUT", "PATCH", "DELETE"}
    if origin != settings.app_origin and (
        origin is not None or state_changing_method
    ):
        return JSONResponse(
            status_code=403,
            content={"detail": "Untrusted request origin"},
        )
    return await call_next(request)


app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(listings_router)
app.include_router(reservations_router)
app.include_router(ai_router)

@app.get("/health/live", tags=["Health"])
def health_live():
    return {"status": "ok"}


@app.get("/health/ready", tags=["Health"])
def health_ready(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable"},
        )
    return {"status": "ok"}


@app.post("/api/v1/admin/maintenance/sweep", tags=["Admin"])
def trigger_manual_sweep(
    db: Session = Depends(get_db),
    _admin=Depends(require_admin),
):
    return run_lifecycle_sweep(db)


def _serve_frontend(path: str) -> FileResponse:
    if path == "api" or path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")

    frontend_root = FRONTEND_DIST_DIR.resolve()
    requested_file = (frontend_root / path).resolve()
    try:
        requested_file.relative_to(frontend_root)
    except ValueError:
        raise HTTPException(status_code=404, detail="Not Found")

    if requested_file.is_file():
        return FileResponse(requested_file)

    index_file = frontend_root / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)

    raise HTTPException(status_code=404, detail="Frontend build not found")


@app.get("/", include_in_schema=False)
def serve_frontend_root():
    return _serve_frontend("index.html")


@app.get("/{path:path}", include_in_schema=False)
def serve_frontend_path(path: str):
    return _serve_frontend(path)
