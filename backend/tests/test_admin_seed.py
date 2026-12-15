import secrets

import pytest
from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker

import seed_admin
from app.core.security import verify_password
from app.modules.auth.models import User


@pytest.mark.parametrize("password", [None, "short"])
def test_admin_seed_rejects_missing_or_short_password(
    monkeypatch,
    password: str | None,
) -> None:
    if password is None:
        monkeypatch.delenv(seed_admin.ADMIN_PASSWORD_ENV, raising=False)
        expected_error = RuntimeError
    else:
        monkeypatch.setenv(seed_admin.ADMIN_PASSWORD_ENV, password)
        expected_error = ValueError

    with pytest.raises(expected_error, match="ADMIN_PASSWORD"):
        seed_admin.main()


def test_admin_seed_uses_secret_without_logging_it(
    database_engine: Engine,
    monkeypatch,
    capsys,
) -> None:
    password = secrets.token_urlsafe(32)
    monkeypatch.setenv(seed_admin.ADMIN_PASSWORD_ENV, password)
    test_session = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=database_engine,
    )
    monkeypatch.setattr(seed_admin, "SessionLocal", test_session)

    seed_admin.main()

    output = capsys.readouterr().out
    assert "Admin account created." in output
    assert password not in output

    rotated_password = secrets.token_urlsafe(32)
    monkeypatch.setenv(seed_admin.ADMIN_PASSWORD_ENV, rotated_password)
    seed_admin.main()
    rotation_output = capsys.readouterr().out
    assert "synchronized from the environment" in rotation_output
    assert rotated_password not in rotation_output

    with test_session() as db:
        admin = db.scalar(select(User).where(User.email == seed_admin.ADMIN_EMAIL))

    assert admin is not None
    assert admin.password_hash != rotated_password
    assert verify_password(rotated_password, admin.password_hash)
    assert not verify_password(password, admin.password_hash)
