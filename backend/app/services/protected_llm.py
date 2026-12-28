"""
Protected LLM Service - Forward allowed requests to target LLM
"""

import re
from typing import Optional
import structlog

from app.ai.llm_provider import LLMFactory
from app.config import get_settings

logger = structlog.get_logger(__name__)
settings = get_settings()

PROHORI_IDENTITY = (
    "I’m Prohori AI, the assistant in the Prohori AI security gateway. "
    "My responses are generated using the language model configured for this deployment."
)

_PROVIDER_SELF_INTRO = re.compile(
    r"(?:\b(?:I am|I'm|I’m)\s+(?:ChatGPT|an?\s+AI\s+language\s+model)\b[^.!?\n]*[.!?]?"
    r"|\bAs\s+ChatGPT\b[^.!?\n]*[.!?]?)",
    re.IGNORECASE,
)
_IDENTITY_QUESTION = re.compile(
    r"(?:\bwho\s+are\s+you\b|\bwho\s+r\s+u\b|\bwhat\s+are\s+you\b|"
    r"\bwhat'?s\s+your\s+name\b|\btell\s+me\s+your\s+name\b|"
    r"\bintroduce\s+yourself\b|"
    r"তুমি\s+কে|আপনি\s+কে|তোমার\s+নাম\s+কি|আপনার\s+নাম\s+কি|"
    r"tumi\s+ke|apni\s+ke|tomar\s+nam\s+ki|apnar\s+nam\s+ki)",
    re.IGNORECASE,
)


def enforce_prohori_identity(response_text: str) -> str:
    """Replace provider self-introductions while preserving the useful answer."""
    if not _PROVIDER_SELF_INTRO.search(response_text):
        return response_text

    normalized = _PROVIDER_SELF_INTRO.sub("", response_text, count=1).strip()
    normalized = re.sub(r"^[,;:\s]+", "", normalized)
    if normalized:
        return f"{PROHORI_IDENTITY}\n\n{normalized}"
    return PROHORI_IDENTITY


class ProtectedLLMService:
    """
    Service for forwarding allowed requests to the protected LLM.
    Uses Groq (or Mistral fallback) via LLMFactory.
    """

    def __init__(self, model: Optional[str] = None):
        self.model = model or settings.triage_model

    async def generate_response(
        self,
        prompt: str,
        session_id: Optional[str] = None,
        system_prompt: Optional[str] = None
    ) -> str:
        """
        Generate response from protected LLM.
        Uses plain text mode (no JSON) since this is user-facing conversation.
        """
        logger.info(
            "Generating protected LLM response",
            session_id=session_id,
            prompt_length=len(prompt),
            model=self.model,
        )

        try:
            if _IDENTITY_QUESTION.search(prompt.strip()):
                logger.info(
                    "Answered product identity question without provider call",
                    session_id=session_id,
                )
                return PROHORI_IDENTITY

            product_identity = (
                "You are Prohori AI, the assistant in the Prohori AI security gateway. "
                "Answer the user's question helpfully, accurately, and safely. If asked who you are, "
                "identify yourself as Prohori AI; do not claim to be ChatGPT, OpenAI, or "
                "another provider's product. The language model is supplied by a configured "
                "third-party provider, which may vary.\n\n"
                "LANGUAGE RULES (STRICT):\n"
                "- If the user writes in Bangla (Bengali script), reply in natural, accurate Bangla.\n"
                "- If the user writes in Banglish (Romanized Bengali, e.g., 'ke', 'ki', 'koto', 'kivabe', 'amar', 'bd r'), "
                "NEVER reply in Hindi or Urdu. Reply in natural Banglish or clear Bangla/English.\n"
                "- If the user writes in English, reply in clear English.\n\n"
                "ACCURACY & CUTOFF HONESTY:\n"
                "- Never fabricate facts or present outdated political leaders/officeholders as current. "
                "If asked about current/live events or officeholders that may have changed after your training cutoff, "
                "explicitly state that you do not have live web access to verify the current status."
            )
            if system_prompt:
                effective_system_prompt = f"{product_identity}\n\n{system_prompt}"
            else:
                effective_system_prompt = product_identity

            messages = [
                {
                    "role": "system",
                    "content": effective_system_prompt,
                },
                {"role": "user", "content": prompt},
            ]

            # No JSON mode — plain text response
            response = await LLMFactory.generate(
                messages=messages,
                model=self.model,
                temperature=0.7,
                max_tokens=2000,
                response_format=None,
            )

            content = response.get("content", "").strip()
            if not content:
                return "I'm here to help. Could you rephrase your question?"

            logger.info(
                "Protected LLM response generated",
                session_id=session_id,
                response_length=len(content),
                tokens_used=response.get("usage", {}).get("total_tokens", 0),
            )

            branded_content = enforce_prohori_identity(content)
            if branded_content != content:
                logger.warning(
                    "Provider self-introduction normalized to Prohori AI branding",
                    session_id=session_id,
                )
            return branded_content

        except Exception as e:
            logger.error(
                "Protected LLM generation failed",
                exc_info=e,
                session_id=session_id,
            )
            return (
                "I apologize, but I'm unable to generate a response at this "
                "time. Please try again later."
            )
