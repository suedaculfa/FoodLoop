
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db, get_db_utc_now
from app.modules.ai.schemas import (
    RecommendationRequest,
    RecommendationResponse,
)
from app.modules.ai.services.recommendation_service import (
    get_recommendation_service,
)
from app.modules.ai.services.listing_match_service import (
    match_listings,
)
from app.modules.auth.dependencies import require_approved_recipient
from app.modules.listings.router import release_overdue_reservations


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1/ai",
    tags=["AI"],
)


@router.post(
    "/recommendations",
    response_model=RecommendationResponse,
)
def get_food_recommendations(
    payload: RecommendationRequest,
    db: Session = Depends(get_db),
    _recipient=Depends(require_approved_recipient),
):
    try:
        recommendation_service = get_recommendation_service()
        intent = recommendation_service.analyze_request(payload.query)

    except ValueError:
        logger.warning(
            "AI returned an invalid recommendation structure."
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service could not interpret the food request.",
        )

    except Exception:
        logger.exception(
            "FoodLoop AI recommendation service failed."
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The AI recommendation service is temporarily unavailable.",
        )

    # Apply overdue reservation lifecycle checks.
    now_utc = get_db_utc_now(db)
    release_overdue_reservations(db, now_utc)

    # Pass both the interpreted criteria and original user query.
    recommendations = match_listings(
        db,
        intent,
        payload.query,
    )

    return RecommendationResponse(
        interpreted_criteria=intent,
        recommendations=recommendations,
    )
