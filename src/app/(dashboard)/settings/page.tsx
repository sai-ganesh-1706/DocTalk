import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
export default async function SettingsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/login");
  }

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
  <div>
    <h1 className="text-2xl font-semibold text-[#111]">Settings</h1>
    <p className="text-sm text-[#666] mt-1">
      Manage your account and application preferences.
    </p>
  </div>

  <Link
    href="/documents"
    className="inline-flex items-center gap-2 rounded-md border border-[#e5e5e5] px-4 py-2 text-sm font-medium text-[#111] hover:bg-gray-100 transition"
  >
    ← Dashboard
  </Link>
</div>

      {/* Profile */}
      <div className="bg-white border border-[#e5e5e5] rounded-xl p-5 mb-4">
        <h2 className="text-base font-semibold text-[#111] mb-4">
          Profile
        </h2>

        <div className="space-y-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-gray-500">
              Name
            </p>
            <p className="mt-1 text-sm font-medium">
              {session.user.name ?? "Not provided"}
            </p>
          </div>

          <div className="border-t pt-4">
            <p className="text-xs uppercase tracking-wide text-gray-500">
              Email
            </p>
            <p className="mt-1 text-sm font-medium">
              {session.user.email ?? "Not provided"}
            </p>
          </div>
        </div>
      </div>

      {/* Account */}
      <div className="bg-white border border-[#e5e5e5] rounded-xl p-5 mb-4">
        <h2 className="text-base font-semibold text-[#111] mb-4">
          Account
        </h2>

        <div className="flex items-center justify-between py-3 border-b">
          <div>
            <p className="text-sm font-medium">Current Plan</p>
            <p className="text-xs text-gray-500">
              You are using the Free plan.
            </p>
          </div>

          <span className="px-3 py-1 rounded-full bg-gray-100 text-xs font-medium">
            Free
          </span>
        </div>

        <div className="flex items-center justify-between py-3">
          <div>
            <p className="text-sm font-medium">Authentication</p>
            <p className="text-xs text-gray-500">
              Signed in with GitHub
            </p>
          </div>

          <span className="text-xs text-green-600 font-medium">
            Active
          </span>
        </div>
      </div>

      {/* Preferences */}
      <div className="bg-white border border-[#e5e5e5] rounded-xl p-5 mb-4">
        <h2 className="text-base font-semibold text-[#111] mb-4">
          Preferences
        </h2>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm">Theme</span>
            <span className="text-sm text-gray-500">System</span>
          </div>

          <div className="flex justify-between items-center border-t pt-3">
            <span className="text-sm">Language</span>
            <span className="text-sm text-gray-500">English</span>
          </div>

          <div className="flex justify-between items-center border-t pt-3">
            <span className="text-sm">Email Notifications</span>
            <span className="text-sm text-gray-500">Enabled</span>
          </div>
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-white border border-red-200 rounded-xl p-5">
        <h2 className="text-base font-semibold text-red-600 mb-2">
          Danger Zone
        </h2>

        <p className="text-sm text-gray-500 mb-4">
          Sign out from your account on this device.
        </p>

        <a
          href="/api/auth/signout"
          className="inline-flex items-center rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition"
        >
          Sign Out
        </a>
      </div>
    </div>
  );
}