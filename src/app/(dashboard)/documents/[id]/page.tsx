import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ChatPanel } from "@/components/chat-panel";

export default async function DocumentPage({
  params,
}: {
  params: {
    id: string;
  };
}) {
  const session = await getServerSession(authOptions);

  const document = await prisma.document.findFirst({
    where: {
      id: params.id,
      userId: session?.user.id,
    },
    include: {
      chunks: {
  orderBy: {
    chunkIndex: "asc",
  },
  select: {
    id: true,
    chunkIndex: true,
    content: true,
  },
},
      messages: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          id: true,
          role: true,
          content: true,
        },
      },
    },
  });

  if (!document) {
    notFound();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
      <section>
        <Link href="/documents" className="text-sm font-medium text-zinc-600 hover:text-zinc-950">
          Back to documents
        </Link>

        <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-semibold text-zinc-950">
                {document.title}
              </h1>
              <a
                href={document.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 block truncate text-sm text-zinc-600 hover:text-zinc-950"
              >
                {document.fileName}
              </a>
            </div>
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700">
              {document.status}
            </span>
          </div>

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-zinc-500">Pages</dt>
              <dd className="mt-1 font-medium text-zinc-950">
                {document.pageCount ?? "Pending"}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Chunks</dt>
              <dd className="mt-1 font-medium text-zinc-950">
                {document.chunks.length} chunks
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500">Uploaded</dt>
              <dd className="mt-1 font-medium text-zinc-950">
                {document.createdAt.toLocaleDateString()}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-zinc-950">
            Preview chunks
          </h2>
          {document.chunks.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
              Chunks will appear here when processing finishes.
            </div>
          ) : (
            <div className="grid gap-3">
              {document.chunks.map((chunk) => (
                <article
                  key={chunk.id}
                  className="rounded-lg border border-zinc-200 bg-white p-4"
                >
                  <p className="mb-2 text-xs font-medium text-zinc-500">
                    Chunk {chunk.chunkIndex + 1}
                  </p>
                  <p className="line-clamp-4 text-sm leading-6 text-zinc-700">
                    {chunk.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <ChatPanel documentId={document.id} initialMessages={document.messages} />
    </div>
  );
}

