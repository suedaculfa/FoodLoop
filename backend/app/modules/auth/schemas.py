from typing import Literal

from pydantic import BaseModel, EmailStr, Field, model_validator


class RegisterRequest(BaseModel):
    organization_name: str | None = Field(default=None, max_length=200)
    organization_type: Literal["DONOR", "RECIPIENT"]
    address: str | None = Field(default=None, max_length=500)
    contact_email: EmailStr | None = None
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_by_role(self) -> "RegisterRequest":
        if self.organization_type == "DONOR":
            if not self.organization_name or len(self.organization_name.strip()) < 2:
                raise ValueError("organization_name is required for DONOR registration")
            if not self.address or len(self.address.strip()) < 2:
                raise ValueError("address is required for DONOR registration")
        return self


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