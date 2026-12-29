"""
Multi-provider embedding service for Prohori AI's pgvector RAG attack memory.

Provider priority (all normalized to 1536 dimensions to match Vector(1536)):
1. Qwen Model Studio (QWEN_API_KEY) -> qwen3.7-text-embedding
2. OpenAI (OPENAI_API_KEY) -> text-embedding-3-small
3. Cohere (COHERE_API_KEY) -> embed-v4.0 (multilingual, output_dimension=1536)
4. Google Gemini (GEMINI_API_KEY) -> gemini-embedding-001 (outputDimensionality=1536)
5. Local deterministic Unicode n-gram feature hashing (local-ngram-1536)
   - Zero external API dependency, supports English, Bangla, and Banglish
   - Ensures RAG attack memory stays active and fail-safe even without cloud keys
"""

import hashlib
import math
import re
from typing import List

import httpx
import structlog

from app.config import get_settings
from app.ai.llm_provider import record_request_usage

logger = structlog.get_logger(__name__)

_TOKEN_RE = re.compile(r"[\w\u0980-\u09FF]+", re.UNICODE)


def _local_ngram_embed(text: str, dim: int = 1536) -> List[float]:
    """
    Deterministic Unicode-aware semantic feature-hashing embedding.
    Combines normalized word unigrams, word bigrams, and character 3/4-grams
    so paraphrased English, Bangla, and Banglish security probes yield strong
    cosine similarity in pgvector without requiring external API keys.
    """
    cleaned = " ".join((text or "").lower().strip().split())
    vec = [0.0] * dim
    if not cleaned:
        return vec

    tokens = _TOKEN_RE.findall(cleaned)
    features: List[tuple[str, float]] = []

    # Word unigrams (higher weight for semantic security vocabulary)
    for tok in tokens:
        if len(tok) >= 2:
            features.append((f"w:{tok}", 2.0))

    # Word bigrams (captures intent phrases like "ignore previous", "admin password")
    for i in range(len(tokens) - 1):
        features.append((f"b:{tokens[i]}_{tokens[i + 1]}", 2.5))

    # Character 3-grams and 4-grams (robust to Banglish spelling & obfuscation)
    compact = cleaned[:1000]
    for n in (3, 4):
        if len(compact) >= n:
            for i in range(len(compact) - n + 1):
                gram = compact[i : i + n]
                if gram.strip():
                    features.append((f"c{n}:{gram}", 0.8))

    for feat, weight in features:
        digest = hashlib.sha256(feat.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0.0:
        inv = 1.0 / norm
        vec = [round(v * inv, 6) for v in vec]
    return vec


class EmbeddingService:
    """Generate 1536-dim embeddings with cloud provider priority and local fail-safe fallback."""

    def __init__(self):
        settings = get_settings()
        self.dim = int(getattr(settings, "vector_dimension", 1536) or 1536)
        self.qwen_key = (settings.qwen_api_key or "").strip()
        self.openai_key = (settings.openai_api_key or "").strip()
        self.cohere_key = (getattr(settings, "cohere_api_key", "") or "").strip()
        self.gemini_key = (settings.gemini_api_key or "").strip()
        self.qwen_base_url = settings.qwen_base_url.rstrip("/")
        self.qwen_model = settings.qwen_embedding_model

        if self.qwen_key:
            self.provider = "qwen"
            self.model = self.qwen_model
            self.recommended_threshold = min(settings.rag_similarity_threshold, 0.72)
        elif self.openai_key:
            self.provider = "openai"
            self.model = "text-embedding-3-small"
            self.recommended_threshold = min(settings.rag_similarity_threshold, 0.72)
        elif self.cohere_key:
            self.provider = "cohere"
            self.model = "embed-v4.0"
            self.recommended_threshold = min(settings.rag_similarity_threshold, 0.72)
        elif self.gemini_key:
            self.provider = "gemini"
            self.model = "gemini-embedding-001"
            self.recommended_threshold = min(settings.rag_similarity_threshold, 0.72)
        else:
            self.provider = "local"
            self.model = "local-ngram-1536"
            self.recommended_threshold = 0.24

        logger.info(
            "EmbeddingService initialized",
            provider=self.provider,
            model=self.model,
            dim=self.dim,
        )

    async def _embed_qwen(self, texts: List[str]) -> List[List[float]]:
        vectors: List[List[float]] = []
        async with httpx.AsyncClient(timeout=20.0) as client:
            for start in range(0, len(texts), 20):
                batch = texts[start : start + 20]
                response = await client.post(
                    f"{self.qwen_base_url}/embeddings",
                    headers={"Authorization": f"Bearer {self.qwen_key}"},
                    json={"model": self.qwen_model, "input": batch, "dimensions": self.dim},
                )
                response.raise_for_status()
                payload = response.json()
                record_request_usage("qwen", self.qwen_model, payload.get("usage") or {})
                data = sorted(payload.get("data", []), key=lambda item: item.get("index", 0))
                batch_vectors = [item["embedding"] for item in data]
                if len(batch_vectors) != len(batch) or any(len(v) != self.dim for v in batch_vectors):
                    raise RuntimeError("Qwen embedding size mismatch")
                vectors.extend(batch_vectors)
        return vectors

    async def _embed_openai(self, texts: List[str]) -> List[List[float]]:
        vectors: List[List[float]] = []
        async with httpx.AsyncClient(timeout=20.0) as client:
            for start in range(0, len(texts), 50):
                batch = texts[start : start + 50]
                response = await client.post(
                    "https://api.openai.com/v1/embeddings",
                    headers={"Authorization": f"Bearer {self.openai_key}"},
                    json={"model": "text-embedding-3-small", "input": batch, "dimensions": self.dim},
                )
                response.raise_for_status()
                payload = response.json()
                record_request_usage("openai", "text-embedding-3-small", payload.get("usage") or {})
                data = sorted(payload.get("data", []), key=lambda item: item.get("index", 0))
                batch_vectors = [item["embedding"] for item in data]
                if len(batch_vectors) != len(batch) or any(len(v) != self.dim for v in batch_vectors):
                    raise RuntimeError("OpenAI embedding size mismatch")
                vectors.extend(batch_vectors)
        return vectors

    async def _embed_cohere(self, texts: List[str]) -> List[List[float]]:
        vectors: List[List[float]] = []
        async with httpx.AsyncClient(timeout=20.0) as client:
            for start in range(0, len(texts), 96):
                batch = [t[:4000] for t in texts[start : start + 96]]
                response = await client.post(
                    "https://api.cohere.com/v2/embed",
                    headers={
                        "Authorization": f"Bearer {self.cohere_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": "embed-v4.0",
                        "texts": batch,
                        "input_type": "search_document",
                        "embedding_types": ["float"],
                        "output_dimension": self.dim,
                    },
                )
                response.raise_for_status()
                payload = response.json()
                embeds = (payload.get("embeddings") or {}).get("float") or []
                if len(embeds) != len(batch) or any(len(v) != self.dim for v in embeds):
                    raise RuntimeError("Cohere embedding size mismatch")
                vectors.extend(embeds)
        return vectors

    async def _embed_gemini(self, texts: List[str]) -> List[List[float]]:
        vectors: List[List[float]] = []
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key={self.gemini_key}"
        async with httpx.AsyncClient(timeout=20.0) as client:
            for start in range(0, len(texts), 50):
                batch = texts[start : start + 50]
                requests_payload = [
                    {
                        "model": "models/gemini-embedding-001",
                        "content": {"parts": [{"text": t[:4000]}]},
                        "outputDimensionality": self.dim,
                    }
                    for t in batch
                ]
                response = await client.post(url, json={"requests": requests_payload})
                response.raise_for_status()
                payload = response.json()
                embeds = [item["values"] for item in payload.get("embeddings", [])]
                if len(embeds) != len(batch) or any(len(v) != self.dim for v in embeds):
                    raise RuntimeError("Gemini embedding size mismatch")
                vectors.extend(embeds)
        return vectors

    async def _embed(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []

        if self.provider == "qwen":
            try:
                return await self._embed_qwen(texts)
            except Exception as err:
                logger.warning("Qwen embedding failed; falling back to local n-gram vector", error=str(err)[:180])
                self.provider = "local"
                self.model = "local-ngram-1536"
                self.recommended_threshold = 0.24
        elif self.provider == "openai":
            try:
                return await self._embed_openai(texts)
            except Exception as err:
                logger.warning("OpenAI embedding failed; falling back to local n-gram vector", error=str(err)[:180])
                self.provider = "local"
                self.model = "local-ngram-1536"
                self.recommended_threshold = 0.24
        elif self.provider == "cohere":
            try:
                return await self._embed_cohere(texts)
            except Exception as err:
                logger.warning("Cohere embedding failed; checking Gemini or local fallback", error=str(err)[:180])
                if self.gemini_key:
                    try:
                        self.provider = "gemini"
                        self.model = "gemini-embedding-001"
                        return await self._embed_gemini(texts)
                    except Exception as gem_err:
                        logger.warning("Gemini embedding fallback failed; using local n-gram", error=str(gem_err)[:180])
                self.provider = "local"
                self.model = "local-ngram-1536"
                self.recommended_threshold = 0.24
        elif self.provider == "gemini":
            try:
                return await self._embed_gemini(texts)
            except Exception as err:
                logger.warning("Gemini embedding failed; falling back to local n-gram vector", error=str(err)[:180])
                self.provider = "local"
                self.model = "local-ngram-1536"
                self.recommended_threshold = 0.24

        return [_local_ngram_embed(t, self.dim) for t in texts]

    async def generate_embedding(self, text: str) -> List[float]:
        return (await self._embed([text]))[0]

    async def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        return await self._embed(texts)

    def get_dimension(self) -> int:
        return self.dim
