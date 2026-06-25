import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { LoginButton } from "@/components/login-button";

export default async function LoginPage() {
  const session = await getServerSession(authOptions);

  if (session?.user?.id) {
    redirect("/documents");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-950">DocTalk</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Sign in with GitHub to upload PDFs and chat with your documents.
        </p>
        <div className="mt-6">
          <LoginButton />
        </div>
      </div>
    </main>
  );
}

