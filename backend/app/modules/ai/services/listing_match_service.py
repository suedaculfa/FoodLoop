
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db_utc_now
from app.modules.ai.schemas import (
    RecommendationIntent,
    RecommendedListing,
)
from app.modules.ai.services.ranking_service import rank_listings
from app.modules.listings.models import FoodListing
from app.modules.reservations.models import Reservation


MAX_CANDIDATES = 40
MAX_RECOMMENDATIONS = 10


def normalize_text(value: str | None) -> str:
    if not value:
        return ""

    replacements = str.maketrans({
        "ı": "i",
        "İ": "i",
        "ş": "s",
        "Ş": "s",
        "ğ": "g",
        "Ğ": "g",
        "ü": "u",
        "Ü": "u",
        "ö": "o",
        "Ö": "o",
        "ç": "c",
        "Ç": "c",
    })

    normalized = value.translate(replacements).casefold()
    return " ".join(normalized.replace("_", " ").split())


def normalize_category(value: str | None) -> str:
    return normalize_text(value)


def build_ranking_query(intent: RecommendationIntent) -> str:
    """Build a fallback query when the original user query is unavailable."""

    parts = [
        intent.cuisine,
        intent.dish_type,
        intent.main_ingredient,
        *intent.dietary_preferences,
        *intent.keywords,
        intent.location,
    ]

    return " ".join(
        str(part).strip()
        for part in parts
        if part and str(part).strip()
    )


def match_listings(
    db: Session,
    intent: RecommendationIntent,
    query: str | None = None,
) -> list[RecommendedListing]:

    now_utc = get_db_utc_now(db)

    # Retrieve only OPEN listings whose pickup deadlines have not passed.
    stmt = select(FoodListing).where(
        FoodListing.status == "OPEN",
        FoodListing.pickup_deadline > now_utc,
    )

    # Apply location filtering before sending candidates to Gemini.
    if intent.location:
        stmt = stmt.where(
            FoodListing.pickup_location.ilike(
                f"%{intent.location.strip()}%"
            )
        )

    stmt = (
        stmt
        .order_by(
            FoodListing.pickup_deadline.asc(),
            FoodListing.listing_id.desc(),
        )
        .limit(MAX_CANDIDATES)
    )

    candidates = list(db.scalars(stmt).all())

    if not candidates:
        return []

    # Apply a category filter only when it matches an actual
    # category available in the candidate listings.
    normalized_category = normalize_category(
        intent.food_category
    )

    available_categories = {
        normalize_category(item.food_category)
        for item in candidates
    }

    if (
        normalized_category
        and normalized_category in available_categories
    ):
        candidates = [
            item
            for item in candidates
            if normalize_category(item.food_category)
            == normalized_category
        ]

    if not candidates:
        return []

    listing_ids = [
        item.listing_id
        for item in candidates
    ]

    # Calculate reserved and completed portions.
    reservation_stmt = (
        select(
            Reservation.listing_id,
            func.sum(Reservation.reserved_portions),
        )
        .where(
            Reservation.listing_id.in_(listing_ids),
            Reservation.status.in_(["RESERVED", "COMPLETED"]),
        )
        .group_by(Reservation.listing_id)
    )

    reservation_rows = db.execute(reservation_stmt).all()

    committed_portions = {
        listing_id: int(total or 0)
        for listing_id, total in reservation_rows
    }

    # Exclude listings that have no available portions.
    eligible_candidates = []

    available_portions_by_id = {}

    for listing in candidates:
        committed = committed_portions.get(
            listing.listing_id,
            0,
        )

        available = max(
            0,
            listing.portion_count - committed,
        )

        if available <= 0:
            continue

        eligible_candidates.append(listing)
        available_portions_by_id[listing.listing_id] = available

    if not eligible_candidates:
        return []

    # Use the original request whenever the router provides it.
    ranking_query = (
        query.strip()
        if query and query.strip()
        else build_ranking_query(intent)
    )

    # Ask Gemini to select and rank semantically relevant listings.
    ranked_ids = rank_listings(
        query=ranking_query,
        intent=intent,
        candidates=eligible_candidates,
    )

    if not ranked_ids:
        return []

    # Return only listings that actually belong to the database
    # candidate set. Keep Gemini's ranking order.
    listings_by_id = {
        item.listing_id: item
        for item in eligible_candidates
    }

    recommendations = []

    for listing_id in ranked_ids:
        listing = listings_by_id.get(listing_id)

        if listing is None:
            continue

        recommendations.append(
            RecommendedListing(
                listing_id=listing.listing_id,
                title=listing.title,
                description=listing.description,
                food_category=listing.food_category,
                available_portions=available_portions_by_id[
                    listing.listing_id
                ],
                pickup_location=listing.pickup_location,
                pickup_deadline=listing.pickup_deadline,
            )
        )

        if len(recommendations) >= MAX_RECOMMENDATIONS:
            break

    return recommendations
