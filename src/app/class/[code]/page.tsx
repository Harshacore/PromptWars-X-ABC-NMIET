import Link from "next/link";
import { TeacherDashboardClient } from "@/components/TeacherDashboardClient";
import { getTeacherPublicState } from "@/lib/session-engine";
import { SessionCodeSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

interface TeacherClassPageProps {
  params: Promise<{ code: string }>;
}

export default async function TeacherClassPage({ params }: TeacherClassPageProps) {
  const { code: rawCode } = await params;
  const parsed = SessionCodeSchema.safeParse(rawCode);
  const state = parsed.success ? getTeacherPublicState(parsed.data) : null;

  if (!state) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="glass-card rounded-3xl p-8 shadow-2xl">
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
            Class Session Not Found
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Room code <strong className="font-mono-code text-cyan-300">{rawCode}</strong> does not
            exist or has expired.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-5 text-sm font-bold text-white"
          >
            Start a New Class
          </Link>
        </div>
      </main>
    );
  }

  return <TeacherDashboardClient initialState={state} />;
}
