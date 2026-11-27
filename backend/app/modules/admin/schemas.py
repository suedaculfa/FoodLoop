from datetime import datetime

from pydantic import BaseModel, ConfigDict


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    organization_id: int
    name: str
    organization_type: str
    verification_status: str
    address: str | None
    contact_email: str
    reviewed_by_user_id: int | None
    reviewed_at: datetime | None
    created_at: datetime


class UserStatusResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    organization_id: int | None
    full_name: str
    email: str
    role: str
    is_active: bool