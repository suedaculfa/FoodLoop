
from functools import lru_cache

from google import genai

from app.core.config import settings


class GeminiService:
    def __init__(self):
        if not settings.google_api_key:
            raise RuntimeError(
                "GOOGLE_API_KEY is not configured."
            )

        self.client = genai.Client(
            api_key=settings.google_api_key
        )

        self.model = settings.gemini_model

    def generate_text(
        self,
        prompt: str,
        system_instruction: str | None = None,
        max_output_tokens: int = 500,
    ) -> str:
        interaction = self.client.interactions.create(
            model=self.model,
            input=prompt,
            system_instruction=(
                system_instruction
                or "You are an AI assistant for FoodLoop. "
                   "Always respond in English."
            ),
            generation_config={
                "temperature": 0.2,
                "max_output_tokens": max_output_tokens,
            },
        )

        result = interaction.output_text

        if not result or not result.strip():
            raise RuntimeError(
                "Gemini returned an empty response."
            )

        return result.strip()


@lru_cache(maxsize=1)
def get_gemini_service() -> GeminiService:
    return GeminiService()
