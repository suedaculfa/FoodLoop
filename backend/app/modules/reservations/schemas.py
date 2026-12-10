from datetime import datetime, timezone

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None or dt.utcoffset() is None:
        raise ValueError("Timestamp must include timezone info (e.g., Z or +00:00)")
    return dt.astimezone(timezone.utc)


class ReservationCreateRequest(BaseModel):
    listing_id: int
    reserved_portions: int = Field(gt=0)
    scheduled_pickup_at: datetime

    @field_validator("scheduled_pickup_at")
    @classmethod
    def validate_scheduled_pickup_utc(cls, value: datetime) -> datetime:
        return _ensure_utc(value)


class ReservationUpdateRequest(BaseModel):
    reserved_portions: int = Field(gt=0)
    scheduled_pickup_at: datetime | None = None

    @field_validator("scheduled_pickup_at")
    @classmethod
    def validate_scheduled_pickup_utc(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        return _ensure_utc(value)


class DisputeResolveRequest(BaseModel):
    received: bool


class ReservationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    reservation_id: int
    listing_id: int
    recipient_organization_id: int
    reserved_by_user_id: int
    reserved_portions: int
    scheduled_pickup_at: datetime | None
    status: str
    is_confirmed: bool
    confirmed_at: datetime | None
    reserved_at: datetime
    completed_at: datetime | None
    cancelled_at: datetime | None
    no_show_at: datetime | None
    dispute_status: str | None = None
    disputed_at: datetime | None = None


class PaginatedReservationsResponse(BaseModel):
    data: list[ReservationResponse]
    page: int
    page_size: int
    total_records: int