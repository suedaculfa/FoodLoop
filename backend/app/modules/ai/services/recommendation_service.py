
import json
import re

from pydantic import ValidationError

from app.modules.ai.schemas import RecommendationIntent
from app.modules.ai.services.gemini_service import get_gemini_service


class RecommendationService:
    def __init__(self):
        self.gemini = get_gemini_service()

    def analyze_request(self, query: str) -> RecommendationIntent:
        prompt = f"""
Analyze the following food search request.

Extract only information explicitly stated or clearly implied.
Do not invent missing preferences or locations.
If a field is unknown, use null.
Use English for all extracted values.

Return ONLY a valid JSON object with these exact fields:
{{
    "cuisine": string or null,
    "dish_type": string or null,
    "main_ingredient": string or null,
    "food_category": string or null,
    "location": string or null,
    "dietary_preferences": [],
    "keywords": []
}}

Rules:
- cuisine: cuisine or cooking tradition.
- dish_type: type of meal or dish.
- main_ingredient: main ingredient requested.
- food_category: only use an exact FoodLoop listing category explicitly requested by the user.
- Never use generic words such as "dish", "meal", "food", or "meat dish" as food_category.
- If no exact platform category is explicitly requested, return null.
- dish_type: describe the type of food requested, such as "meat dish", "soup", or "kebab".
- location: requested pickup area or location.
- dietary_preferences: explicitly requested dietary restrictions.
- keywords: short, relevant food-related search terms.
- Do not include explanations or Markdown.
- Do not add fields outside this structure.

User request:
{query}
"""

        response = self.gemini.generate_text(
            prompt=prompt,
            system_instruction=(
                "You extract food search criteria for FoodLoop. "
                "Return valid JSON only. Always use English."
            ),
        )

        cleaned_response = response.strip()

        # Remove Markdown code fences if the model adds them.
        cleaned_response = re.sub(
            r"^```(?:json)?\s*|\s*```$",
            "",
            cleaned_response,
            flags=re.IGNORECASE,
        ).strip()

        try:
            data = json.loads(cleaned_response)
        except json.JSONDecodeError as exc:
            raise ValueError(
                "Gemini returned invalid JSON."
            ) from exc

        try:
            return RecommendationIntent.model_validate(data)
        except ValidationError as exc:
            raise ValueError(
                "Gemini returned an invalid recommendation structure."
            ) from exc


def get_recommendation_service() -> RecommendationService:
    return RecommendationService()
