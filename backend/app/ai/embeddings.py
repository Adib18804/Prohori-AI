"""Qwen API-backed embeddings used by the pgvector attack-memory layer."""

from typing import List

import httpx
import structlog

from app.config import get_settings
from app.ai.llm_provider import record_request_usage

logger = structlog.get_logger(__name__)
settings = get_settings()


class EmbeddingService:
    """Generate vectors through Alibaba Cloud Model Studio's API."""

    def __init__(self):
        self.model = settings.qwen_embedding_model
        self.api_key = settings.qwen_api_key
        self.base_url = settings.qwen_base_url.rstrip("/")
        self.dim = settings.qwen_embedding_dimensions
        logger.info("EmbeddingService initialized", provider="qwen", model=self.model, dim=self.dim)

    async def _embed(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        if not self.api_key:
            raise RuntimeError("QWEN_API_KEY is required for RAG embeddings")

        vectors: List[List[float]] = []
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Model Studio's synchronous embedding endpoint accepts at most 20
            # inputs per request for this model.
            for start in range(0, len(texts), 20):
                batch = texts[start:start + 20]
                try:
                    response = await client.post(
                        f"{self.base_url}/embeddings",
                        headers={"Authorization": f"Bearer {self.api_key}"},
                        json={"model": self.model, "input": batch, "dimensions": self.dim},
                    )
                    response.raise_for_status()
                    payload = response.json()
                except Exception:
                    record_request_usage("qwen", self.model, {})
                    raise
                record_request_usage("qwen", self.model, payload.get("usage") or {})
                data = payload.get("data", [])
                data.sort(key=lambda item: item.get("index", 0))
                batch_vectors = [item["embedding"] for item in data]
                if len(batch_vectors) != len(batch):
                    raise RuntimeError("Qwen returned an unexpected number of embeddings")
                if any(len(vector) != self.dim for vector in batch_vectors):
                    raise RuntimeError(
                        f"Qwen embedding dimension does not match database dimension {self.dim}"
                    )
                vectors.extend(batch_vectors)
        return vectors

    async def generate_embedding(self, text: str) -> List[float]:
        return (await self._embed([text]))[0]

    async def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        return await self._embed(texts)

    def get_dimension(self) -> int:
        return self.dim
