import { InferenceClient } from "@huggingface/inference";

const HF_MODEL = "sentence-transformers/all-MiniLM-L6-v2";
export const EMBEDDING_DIMENSIONS = 384;

let client: InferenceClient | null = null;

function getClient(): InferenceClient {
  if (!client) {
    const apiKey = process.env.HUGGINGFACE_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "HUGGINGFACE_API_KEY is missing. Get a free token at https://huggingface.co/settings/tokens"
      );
    }
    client = new InferenceClient(apiKey);
  }
  return client;
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const hf = getClient();

  const results: number[][] = [];

  for (const text of texts) {
    const output = await hf.featureExtraction({
      model: HF_MODEL,
      inputs: text,
    });

    // featureExtraction returns (number | number[] | number[][])[]
    // For sentence-transformers models with pooling, each call returns
    // a flat number[] (one embedding vector of 384 floats).
    const embedding = output as number[];
    results.push(embedding);
  }

  return results;
}

export async function embedText(text: string): Promise<number[]> {
  const normalized = normalizeText(text);
  if (!normalized) {
    throw new Error("Cannot embed empty text.");
  }

  const [embedding] = await getEmbeddings([normalized]);

  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Embedding dimension mismatch: expected ${EMBEDDING_DIMENSIONS}, received ${embedding.length}.`
    );
  }

  return embedding;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const normalized = texts.map(normalizeText).filter(Boolean);
  if (normalized.length === 0) {
    return [];
  }

  // Process in batches to avoid timeouts on large documents
  const BATCH_SIZE = 32;
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < normalized.length; i += BATCH_SIZE) {
    const batch = normalized.slice(i, i + BATCH_SIZE);
    const embeddings = await getEmbeddings(batch);
    allEmbeddings.push(...embeddings);
  }

  return allEmbeddings;
}
