from fastapi import APIRouter

router = APIRouter(prefix="/organizations", tags=["Organizations"])


@router.get("/health")
def health_check():
    return {"status": "ok"}