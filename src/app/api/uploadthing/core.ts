import { getServerSession } from "next-auth";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const f = createUploadthing();

export const ourFileRouter = {
  pdfUploader: f({
    pdf: {
      maxFileSize: "32MB",
      maxFileCount: 1,
    },
  })
    .middleware(async ({ req }) => {
      const session = await getServerSession(authOptions);

      if (!session?.user?.id) {
        throw new UploadThingError("You must be signed in to upload PDFs.");
      }

      return {
        userId: session.user.id,
        origin: req.nextUrl.origin,
      };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      const document = await prisma.document.create({
        data: {
          userId: metadata.userId,
          title: file.name.replace(/\.pdf$/i, ""),
          fileName: file.name,
          fileUrl: file.ufsUrl,
          status: "PROCESSING",
        },
      });

      fetch(`${metadata.origin}/api/process-document`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId: document.id,
        }),
      }).catch((error) => {
        console.error("[uploadthing:process-document]", error);
      });

      return {
        documentId: document.id,
      };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;

