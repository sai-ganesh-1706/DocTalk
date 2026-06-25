import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { embedText } from "@/lib/embeddings";
type Message = {
  role: "user" | "assistant";
  content: string;
};
import { prisma } from "@/lib/prisma";
import { searchChunks } from "@/lib/search";
import {
  GROQ_CHAT_URL,
  GROQ_MODEL,
  getGroqApiKey,
  type GrokMessage,
} from "@/lib/grok";

export const runtime = "nodejs";

type RequestBody = {
  documentId?: string;
  question?: string;
  history?: Array<{
    role?: string;
    content?: string;
  }>;
};

function normalizeHistory(history: RequestBody["history"]): Message[] {
  if (!Array.isArray(history)) return [];

  return history
    .filter(
      (message): message is Message =>
        (message.role === "user" || message.role === "assistant") &&
        typeof message.content === "string" &&
        message.content.trim().length > 0
    )
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));
}

function encodeSseData(content: string): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(content)}\n\n`);
}

function createDeltaTransform(
  onComplete: (answer: string) => Promise<void> | void
): TransformStream<Uint8Array, Uint8Array> {
  const decoder = new TextDecoder();
  let bufferedText = "";
  let answer = "";

  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bufferedText += decoder.decode(chunk, {
        stream: true,
      });

      const lines = bufferedText.split("\n");
      bufferedText = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();

        if (!line.startsWith("data:")) continue;

        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;

        try {
          const payload = JSON.parse(data) as {
            choices?: Array<{
              delta?: {
                content?: string;
              };
            }>;
          };
          const delta = payload.choices?.[0]?.delta?.content;

          if (delta) {
            answer += delta;
            controller.enqueue(encodeSseData(delta));
          }
        } catch {
          continue;
        }
      }
    },
    async flush(controller) {
      const remaining = decoder.decode();
      if (remaining) {
        bufferedText += remaining;
      }

      await onComplete(answer);
      controller.enqueue(new TextEncoder().encode("event: done\ndata: [DONE]\n\n"));
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        }
      );
    }

    const { documentId, question, history } =
      (await request.json()) as RequestBody;

    if (!documentId || !question) {
      return NextResponse.json(
        {
          error: "documentId and question are required",
        },
        {
          status: 400,
        }
      );
    }

    const document = await prisma.document.findUnique({
      where: {
        id: documentId,
      },
      select: {
        userId: true,
        status: true,
      },
    });

    if (!document) {
      return NextResponse.json(
        {
          error: "Document not found",
        },
        {
          status: 404,
        }
      );
    }

    if (document.userId !== session.user.id) {
      return NextResponse.json(
        {
          error: "Forbidden",
        },
        {
          status: 403,
        }
      );
    }

    if (document.status !== "READY") {
      return NextResponse.json(
        {
          error: "Document is not ready yet",
        },
        {
          status: 409,
        }
      );
    }
    await prisma.chatMessage.create({
  data: {
    documentId,
    role: "USER",
    content: question,
  },
});
    const userId = session.user.id;
    const questionEmbedding = await embedText(question);
    const chunks = await searchChunks(documentId, questionEmbedding, 10);

    if (chunks.length === 0) {
  const fallback = "I couldn't find that in the document.";

  await prisma.chatMessage.create({
    data: {
      documentId,
      role: "ASSISTANT",
      content: fallback,
    },
  });

  return new Response(
    `data: ${JSON.stringify(fallback)}\n\nevent: done\ndata: [DONE]\n\n`,
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      },
    }
  );
}

    const context = chunks
  .map((chunk) => `[Chunk ${chunk.chunkIndex + 1}]:\n${chunk.content}`)
  .join("\n\n");

  const system = `You are a helpful assistant that answers questions about documents.
Answer ONLY using the provided context.
If the answer is not in the context, say "I couldn't find that in the document."

Each context section is labeled with its ORIGINAL document chunk number.
When citing, always use the exact chunk label provided (for example, "According to Chunk 1...").
Do not renumber chunks or invent chunk numbers.

Document context:
${context}`;

    const dbHistory = await prisma.chatMessage.findMany({
  where: {
    documentId,
  },
  orderBy: {
    createdAt: "asc",
  },
});

const recentHistory: GrokMessage[] = dbHistory
  .slice(-6)
  .map((message) => ({
    role: message.role === "USER" ? "user" : "assistant",
    content: message.content,
  }));

    const messages: GrokMessage[] = [
  {
    role: "system",
    content: system,
  },
  ...recentHistory,
];

    const response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getGroqApiKey()}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages,
        stream: true,
        max_tokens: 1000,
      }),
    });

    if (!response.ok || !response.body) {
      const detail = await response.text();
      return NextResponse.json(
        {
          error: "Grok request failed",
          details: detail,
        },
        {
          status: 502,
        }
      );
    }

    const stream = response.body.pipeThrough(
  createDeltaTransform(async (answer) => {
    await prisma.chatMessage.create({
      data: {
        documentId,
        role: "ASSISTANT",
        content: answer,
      },
    });
  })
);

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      },
    });
  } catch (error) {
    console.error("[chat]", error);

    return NextResponse.json(
      {
        error: "Chat failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      {
        status: 500,
      }
    );
  }
}
