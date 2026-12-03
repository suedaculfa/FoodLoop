from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None or dt.utcoffset() is None:
        raise ValueError("Timestamp must include timezone info (e.g., Z or +00:00)")
    return dt.astimezone(timezone.utc)


class ListingCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    description: str | None = None
    food_category: str = Field(min_length=2, max_length=100)
    portion_count: int = Field(gt=0)
    pickup_location: str = Field(min_length=2, max_length=500)
    pickup_deadline: datetime

    @field_validator("pickup_deadline")
    @classmethod
    def validate_pickup_deadline_utc(cls, value: datetime) -> datetime:
        return _ensure_utc(value)


class ListingUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    food_category: str | None = Field(default=None, min_length=2, max_length=100)
    portion_count: int | None = Field(default=None, gt=0)
    pickup_location: str | None = Field(default=None, min_length=2, max_length=500)
    pickup_deadline: datetime | None = None

    @field_validator("pickup_deadline")
    @classmethod
    def validate_pickup_deadline_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        return _ensure_utc(value)


class ActiveReservationSummary(BaseModel):
    reservation_id: int
    recipient_organization_id: int
    reserved_portions: int
    scheduled_pickup_at: datetime | None
    is_confirmed: bool = False
    confirmed_at: datetime | None = None
    reserved_at: datetime


class ListingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    listing_id: int
    donor_organization_id: int
    created_by_user_id: int
    title: str
    description: str | None
    food_category: str
    portion_count: int
    available_portions: int = 0
    reserved_portions: int = 0
    completed_portions: int = 0
    pickup_location: str
    pickup_deadline: datetime
    status: str
    created_at: datetime
    updated_at: datetime
    active_reservations: list[ActiveReservationSummary] = Field(default_factory=list)


class PaginatedListingsResponse(BaseModel):
    data: list[ListingResponse]
    page: int
    page_size: int
    total_records: int