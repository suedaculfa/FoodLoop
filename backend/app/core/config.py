from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str
    jwt_secret_key: str
    app_origin: str
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 30
    cookie_secure: bool = True

    google_api_key: str | None = None
    gemini_model: str = "gemini-3.5-flash-lite"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    


settings = Settings()
