"""Triage Agent - API-backed fast initial classification."""

from typing import Dict, Any
import structlog
import time

from app.agents.base import SecurityAgent
from app.ai.prompts import PromptTemplates
from app.security.taxonomy import TriageClassification
from app.config import get_settings

logger = structlog.get_logger(__name__)
settings = get_settings()


class TriageAgent(SecurityAgent):
    """Classify prompts using the configured API-backed LLM provider."""

    def __init__(self):
        super().__init__(model=settings.triage_model)

    async def analyze(self, prompt: str, **kwargs) -> Dict[str, Any]:
        start_time = time.time()
        logger.info("Triage analysis started", prompt_length=len(prompt), model=self.model)
        messages = PromptTemplates.get_triage_prompt(prompt)
        response = await self._generate_response(
            messages=messages,
            temperature=0.3,
            max_tokens=500,
        )
        result = response["content"]
        required_fields = ["classification", "risk_score", "requires_debate", "confidence", "reason"]
        self._validate_response(result, required_fields)

        try:
            classification = TriageClassification(result["classification"])
            result["classification"] = classification.value
        except ValueError:
            logger.warning(
                "Invalid triage classification",
                value=result.get("classification"),
                defaulting_to="SUSPICIOUS",
            )
            result["classification"] = TriageClassification.SUSPICIOUS.value

        if "attack_types" not in result:
            result["attack_types"] = []
        elif isinstance(result["attack_types"], str):
            result["attack_types"] = [result["attack_types"]]

        result["processing_time_ms"] = int((time.time() - start_time) * 1000)
        result["model_used"] = response.get("model_used", self.model)
        logger.info(
            "Triage analysis completed",
            classification=result["classification"],
            risk_score=result.get("risk_score"),
            requires_debate=result.get("requires_debate"),
            processing_time_ms=result["processing_time_ms"],
        )
        return result
