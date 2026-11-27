from typing import Literal

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    organization_name: str = Field(min_length=2, max_length=200)
    organization_type: Literal["DONOR", "RECIPIENT"]
    address: str | None = Field(default=None, max_length=500)
    contact_email: EmailStr
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserMeResponse(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: str
    is_active: bool
    organization_id: int | None
    organization_name: str | None = None
    organization_type: str | None = None
    verification_status: str | None = None