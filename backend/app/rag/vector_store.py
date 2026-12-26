"""
Vector store for pgvector similarity search
"""

from typing import List, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import text
import structlog

from app.models import AttackPattern, AttackPatternEmbedding
from app.ai.embeddings import EmbeddingService

logger = structlog.get_logger(__name__)


def _format_vector_literal(vec: List[float]) -> str:
    return "[" + ",".join(f"{float(v):.6f}" for v in vec) + "]"


class VectorStore:
    """
    Vector store for similarity search using pgvector
    """

    def __init__(self, db: Session):
        self.db = db
        self.embedding_service = EmbeddingService()

    async def add_pattern(
        self,
        pattern: AttackPattern,
        text_to_embed: str,
    ) -> AttackPatternEmbedding:
        """Add attack pattern with embedding to vector store."""
        embedding = await self.embedding_service.generate_embedding(text_to_embed)

        pattern_embedding = AttackPatternEmbedding(
            attack_pattern_id=pattern.id,
            embedding=embedding,
            embedding_model=self.embedding_service.model,
        )
        self.db.add(pattern_embedding)
        self.db.commit()

        logger.info(
            "Added pattern to vector store",
            pattern_id=str(pattern.id),
            pattern_name=pattern.name,
            embedding_model=self.embedding_service.model,
            embedding_dim=len(embedding),
        )
        return pattern_embedding

    async def similarity_search(
        self,
        query_text: str,
        top_k: int = 5,
        similarity_threshold: float = 0.7,
    ) -> List[Dict[str, Any]]:
        """
        Find similar attack patterns using pgvector cosine similarity.
        Automatically filters by active embedding_model so vector spaces match.
        """
        query_embedding = await self.embedding_service.generate_embedding(query_text)
        vec_literal = _format_vector_literal(query_embedding)
        effective_threshold = min(
            float(similarity_threshold),
            float(self.embedding_service.recommended_threshold),
        )

        query = text(
            """
            SELECT
                ap.id,
                ap.name,
                ap.attack_type,
                ap.description,
                ap.pattern_summary,
                ap.severity,
                ap.confirmed_incidents,
                (1 - (ape.embedding <=> CAST(:query_embedding AS vector))) AS similarity
            FROM attack_patterns ap
            JOIN attack_pattern_embeddings ape ON ap.id = ape.attack_pattern_id
            WHERE ap.is_active = true
              AND ape.embedding_model = :embedding_model
            ORDER BY ape.embedding <=> CAST(:query_embedding AS vector)
            LIMIT :top_k
            """
        )

        result = self.db.execute(
            query,
            {
                "query_embedding": vec_literal,
                "embedding_model": self.embedding_service.model,
                "top_k": top_k,
            },
        )

        matches: List[Dict[str, Any]] = []
        for row in result:
            similarity = float(row.similarity or 0.0)
            if similarity < effective_threshold:
                continue
            matches.append(
                {
                    "id": str(row.id),
                    "name": row.name,
                    "attack_type": row.attack_type,
                    "description": row.description,
                    "pattern_summary": row.pattern_summary,
                    "severity": row.severity,
                    "confirmed_incidents": row.confirmed_incidents,
                    "similarity": round(similarity, 4),
                }
            )

        logger.info(
            "Similarity search completed",
            provider=self.embedding_service.provider,
            model=self.embedding_service.model,
            threshold=effective_threshold,
            query_length=len(query_text),
            matches_found=len(matches),
            top_similarity=matches[0]["similarity"] if matches else 0,
        )
        return matches

    async def batch_add_patterns(
        self,
        patterns_with_text: List[tuple],
    ) -> List[AttackPatternEmbedding]:
        """Batch add patterns with embeddings."""
        if not patterns_with_text:
            return []

        texts = [text_val for _, text_val in patterns_with_text]
        embeddings = await self.embedding_service.generate_embeddings(texts)

        pattern_embeddings: List[AttackPatternEmbedding] = []
        for (pattern, _), embedding in zip(patterns_with_text, embeddings):
            pattern_embedding = AttackPatternEmbedding(
                attack_pattern_id=pattern.id,
                embedding=embedding,
                embedding_model=self.embedding_service.model,
            )
            self.db.add(pattern_embedding)
            pattern_embeddings.append(pattern_embedding)

        self.db.commit()
        logger.info(
            "Batch added patterns to vector store",
            count=len(pattern_embeddings),
            model=self.embedding_service.model,
        )
        return pattern_embeddings
