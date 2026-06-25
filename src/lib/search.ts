import { prisma } from "@/lib/prisma";

type SearchRow = {
  content: string;
  chunkIndex: number;
  similarity: number | string;
};

export type SearchResult = {
  content: string;
  chunkIndex: number;
  similarity: number;
};

export async function searchChunks(
  documentId: string,
  queryEmbedding: number[],
  topK: number = 5
): Promise<SearchResult[]> {
  const results = await prisma.$queryRaw<SearchRow[]>`
    SELECT content,
           chunk_index AS "chunkIndex",
           1 - (embedding <=> ${JSON.stringify(queryEmbedding)}::vector) AS similarity
    FROM chunks
    WHERE document_id = ${documentId}
    ORDER BY embedding <=> ${JSON.stringify(queryEmbedding)}::vector
    LIMIT ${topK}
  `;

  console.log("===== VECTOR SEARCH =====");
console.log(results);

return results.map((result) => ({
  content: result.content,
  chunkIndex: result.chunkIndex,
  similarity: Number(result.similarity),
}));
}

