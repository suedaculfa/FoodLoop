from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.modules.auth.dependencies import ACCESS_COOKIE_NAME, get_current_user
from app.modules.auth.models import User
from app.modules.auth.schemas import LoginRequest, RegisterRequest, UserMeResponse
from app.modules.organizations.models import Organization

router = APIRouter(prefix="/api/v1", tags=["Authentication"])


@router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()

    existing_user = db.scalar(select(User).where(User.email == normalized_email))
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered",
        )

    org_name = (
        payload.organization_name.strip()
        if payload.organization_name and payload.organization_name.strip()
        else payload.full_name.strip()
    )
    contact_mail = (
        payload.contact_email.strip().lower()
        if payload.contact_email
        else normalized_email
    )
    org_address = (
        payload.address.strip()
        if payload.address and payload.address.strip()
        else None
    )

    organization = Organization(
        name=org_name,
        organization_type=payload.organization_type,
        verification_status="PENDING",
        address=org_address,
        contact_email=contact_mail,
    )
    db.add(organization)
    db.flush()

    user = User(
        organization_id=organization.organization_id,
        full_name=payload.full_name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role=payload.organization_type,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(organization)
    db.refresh(user)

    return {
        "organization_id": organization.organization_id,
        "verification_status": organization.verification_status,
        "user_id": user.user_id,
        "role": user.role,
    }


@router.post("/auth/login")
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == normalized_email))

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is blocked",
        )

    token = create_access_token(user_id=user.user_id, role=user.role)
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )

    return {"message": "Login successful", "role": user.role}


@router.post("/auth/logout")
def logout(response: Response, current_user: User = Depends(get_current_user)):
    response.delete_cookie(
        key=ACCESS_COOKIE_NAME,
        path="/",
        samesite="lax",
        secure=settings.cookie_secure,
    )
    return {"message": "Logged out successfully"}


@router.get("/users/me", response_model=UserMeResponse)
def read_current_user(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    organization = (
        db.get(Organization, current_user.organization_id)
        if current_user.organization_id is not None
        else None
    )
    return UserMeResponse(
        user_id=current_user.user_id,
        full_name=current_user.full_name,
        email=current_user.email,
        role=current_user.role,
        is_active=bool(current_user.is_active),
        organization_id=current_user.organization_id,
        organization_name=organization.name if organization else None,
        organization_type=organization.organization_type if organization else None,
        verification_status=organization.verification_status if organization else None,
    )