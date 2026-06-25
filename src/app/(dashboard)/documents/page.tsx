import Image from "next/image";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { DocumentStatus } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DocumentUploader } from "@/components/document-uploader";

type DocumentCard = {
  id: string;
  fileName: string;
  pageCount: number | null;
  status: DocumentStatus;
  createdAt: Date;
};

function formatRelativeDate(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "uploaded today";
  if (diffDays === 1) return "uploaded yesterday";
  if (diffDays < 30) return `uploaded ${diffDays} days ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return "uploaded 1 month ago";
  return `uploaded ${diffMonths} months ago`;
}

function StatusBadge({ status }: { status: DocumentStatus }) {
  const styles = {
    PROCESSING: "bg-[#fffbeb] text-[#92400e]",
    READY: "bg-[#f0fdf4] text-[#166534]",
    ERROR: "bg-[#fef2f2] text-[#991b1b]",
  } satisfies Record<DocumentStatus, string>;

  const label = {
    PROCESSING: "Processing",
    READY: "Ready",
    ERROR: "Error",
  } satisfies Record<DocumentStatus, string>;

  return (
    <span
      className={`shrink-0 rounded-[999px] px-2 py-1 text-[12px] font-medium ${styles[status]}`}
    >
      {label[status]}
    </span>
  );
}

function Sidebar({
  user,
}: {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}) {
  const initial = (user.name ?? user.email ?? "U").slice(0, 1).toUpperCase();

  return (
    <aside className="fixed inset-y-0 left-0 flex w-[180px] flex-col border-r border-[#e5e5e3] bg-[#fff]">
      <div className="flex h-16 items-center gap-2 px-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#e5e5e3]">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-4 w-4 text-[#111]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M7 3.75h6.5L18 8.25v12H7z" />
            <path d="M13.5 3.75v4.5H18" />
            <path d="M9.5 12h5M9.5 15h5" />
          </svg>
        </span>
        <span className="text-[15px] font-semibold text-[#111]">DocTalk</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 px-3 py-2">
        <Link
          href="/documents"
          className="rounded-[8px] bg-[#f5f5f4] px-3 py-2 text-[14px] font-medium text-[#111] transition-colors duration-150 hover:bg-[#f5f5f4]"
        >
          Documents
        </Link>
        <Link
          href="/settings"
          className="rounded-[8px] px-3 py-2 text-[14px] font-medium text-[#555] transition-colors duration-150 hover:bg-[#f5f5f4]"
        >
          Settings
        </Link>
      </nav>

      <div className="border-t border-[#e5e5e3] p-3">
        <div className="flex items-center gap-2">
          {user.image ? (
            <Image
              src={user.image}
              alt=""
              width={28}
              height={28}
              className="rounded-[999px]"
            />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-[999px] bg-[#111] text-[12px] font-semibold text-white">
              {initial}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[12px] font-medium text-[#111]">
              {user.name ?? "Signed in"}
            </p>
            <p className="truncate text-[11px] text-[#888]">{user.email}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function DocumentGrid({ documents }: { documents: DocumentCard[] }) {
  if (documents.length === 0) {
    return (
      <div className="flex min-h-[220px] items-center justify-center border border-[#e5e5e3] bg-[#fff] text-center text-[14px] text-[#555]">
        Upload your first PDF to get started
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {documents.map((document) => (
        <Link
          key={document.id}
          href={`/documents/${document.id}`}
          className="rounded-[8px] border border-[#e5e5e3] bg-[#fff] p-4 transition-colors duration-150 hover:bg-[#f5f5f4]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-semibold text-[#111]">
                {document.fileName}
              </h2>
              <p className="mt-2 text-[12px] text-[#888]">
                {document.pageCount ?? 0} pages ·{" "}
                {formatRelativeDate(document.createdAt)}
              </p>
            </div>
            <StatusBadge status={document.status} />
          </div>
        </Link>
      ))}
    </div>
  );
}

export default async function DocumentsPage() {
  const session = await getServerSession(authOptions);

  const documents = await prisma.document.findMany({
    where: {
      userId: session?.user.id,
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      fileName: true,
      pageCount: true,
      status: true,
      createdAt: true,
    },
  });

  const hasProcessing = documents.some(
    (document) => document.status === "PROCESSING"
  );

  return (
    <div className="min-h-screen bg-[#f5f5f4] text-[#111]">
      <Sidebar user={session?.user ?? {}} />

      <main className="ml-[180px] min-h-screen px-8 py-7">
        <DocumentUploader hasProcessing={hasProcessing} />
        <DocumentGrid documents={documents} />
      </main>
    </div>
  );
}
