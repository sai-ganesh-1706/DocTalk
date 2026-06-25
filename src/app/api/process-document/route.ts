import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { chunkText } from "@/lib/chunker";
import { embedBatch } from "@/lib/embeddings";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 300;

type PdfTextItem = {
  R?: Array<{
    T?: string;
  }>;
};

type PdfPage = {
  Texts?: PdfTextItem[];
};

type PdfData = {
  Pages?: PdfPage[];
};

async function parsePdf(buffer: Buffer): Promise<{
  text: string;
  pageCount: number;
}> {
  const { default: PDFParser } = await import("pdf2json");

  function decodePdfText(value: string): string {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return new Promise((resolve, reject) => {
    const parser = new PDFParser(null, true);

    parser.on("pdfParser_dataError", (error) => {
      parser.destroy();

      reject(
        error instanceof Error
          ? error
          : error.parserError ?? new Error("Failed to parse PDF")
      );
    });

    parser.on("pdfParser_dataReady", (pdfData: PdfData) => {
      try {
        const pages = pdfData.Pages ?? [];
        const text = pages
          .map((page) =>
            (page.Texts ?? [])
              .map((textItem) =>
                (textItem.R ?? [])
                  .map((run) => (run.T ? decodePdfText(run.T) : ""))
                  .join("")
              )
              .join(" ")
              .replace(/\s+/g, " ")
              .trim()
          )
          .filter(Boolean)
          .join("\n\n");

        resolve({
          text,
          pageCount: pages.length,
        });
      } catch (error) {
        reject(error);
      } finally {
        parser.destroy();
      }
    });

    parser.parseBuffer(buffer);
  });
}

export async function POST(request: NextRequest) {
  let documentId: string | undefined;

  try {
    const body = await request.json();
    documentId = body.documentId;

    if (!documentId) {
      return NextResponse.json(
        { error: "documentId is required" },
        { status: 400 }
      );
    }

    const document = await prisma.document.findUnique({
      where: {
        id: documentId,
      },
    });

    if (!document) {
      return NextResponse.json(
        { error: "Document not found" },
        { status: 404 }
      );
    }

    const response = await fetch(document.fileUrl);

    if (!response.ok) {
      throw new Error("Failed to download PDF");
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    const { text, pageCount } = await parsePdf(buffer);

    if (!text.trim()) {
      throw new Error("No text extracted from PDF");
    }

    const chunks = chunkText(text);
console.log("Chunks:", chunks.length);
    if (chunks.length === 0) {
      throw new Error("No chunks generated");
    }

    const embeddings = await embedBatch(chunks);
console.log("Embeddings:", embeddings.length);
    await prisma.$transaction(
  async (tx) => {
    await tx.chunk.deleteMany({
      where: {
        documentId,
      },
    });

    for (let index = 0; index < chunks.length; index += 1) {
      await tx.$executeRaw`
        INSERT INTO chunks (id, document_id, content, chunk_index, embedding)
        VALUES (
          ${randomUUID()},
          ${documentId},
          ${chunks[index]},
          ${index},
          ${JSON.stringify(embeddings[index])}::vector
        )
      `;
    }

    await tx.document.update({
      where: {
        id: documentId,
      },
      data: {
        status: "READY",
        pageCount,
      },
    });
  },
  {
    timeout: 120000,
  }
);

    return NextResponse.json({
      success: true,
      documentId,
      pageCount,
      chunksCreated: chunks.length,
    });
  } catch (error) {
    console.error(error);

    if (documentId) {
      await prisma.document.update({
        where: {
          id: documentId,
        },
        data: {
          status: "ERROR",
        },
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        error: "Failed to process document",
        details:
          error instanceof Error
            ? error.message
            : "Unknown error",
      },
      {
        status: 500,
      }
    );
  }
}
