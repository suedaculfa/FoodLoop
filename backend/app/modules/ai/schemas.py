from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class RecommendationRequest(BaseModel):
    query: str = Field(min_length=3, max_length=500)


class RecommendationIntent(BaseModel):
    cuisine: str | None = Field(default=None, max_length=80)
    dish_type: str | None = Field(default=None, max_length=80)
    main_ingredient: str | None = Field(default=None, max_length=80)
    food_category: str | None = Field(default=None, max_length=100)
    location: str | None = Field(default=None, max_length=150)

    dietary_preferences: list[str] = Field(
        default_factory=list,
        max_length=10,
    )

    keywords: list[str] = Field(
        default_factory=list,
        max_length=12,
    )


class RecommendedListing(BaseModel):
    listing_id: int
    title: str
    description: str | None = None
    food_category: str
    available_portions: int
    pickup_location: str
    pickup_deadline: datetime


class RecommendationResponse(BaseModel):
    interpreted_criteria: RecommendationIntent
    recommendations: list[RecommendedListing] = Field(
        default_factory=list
    )


class ListingDraftRequest(BaseModel):
    text: str = Field(min_length=5, max_length=1000)


class ListingDraftResponse(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    food_category: str | None = None
    portion_count: int | None = Field(default=None, gt=0)
    pickup_location: str | None = None
    pickup_deadline: datetime | None = None

    missing_fields: list[
        Literal[
            "food_category",
            "portion_count",
            "pickup_location",
            "pickup_deadline",
        ]
    ] = Field(default_factory=list)

    @field_validator("pickup_deadline")
    @classmethod
    def validate_pickup_deadline(
        cls,
        value: datetime | None,
    ) -> datetime | None:
        if value is None:
            return None

        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Pickup deadline must include timezone info.")

        return value.astimezone(timezone.utc)