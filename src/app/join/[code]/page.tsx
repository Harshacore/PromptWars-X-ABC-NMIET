import Link from "next/link";
import { StudentRoomClient } from "@/components/StudentRoomClient";
import { getStudentPublicState } from "@/lib/session-engine";
import { SessionCodeSchema } from "@/lib/validators";

export const dynamic = "force-dynamic";

interface StudentJoinPageProps {
  params: Promise<{ code: string }>;
}

export default async function StudentJoinPage({ params }: StudentJoinPageProps) {
  const { code: rawCode } = await params;
  const parsed = SessionCodeSchema.safeParse(rawCode);
  const state = parsed.success ? getStudentPublicState(parsed.data, null) : null;

  if (!state) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="glass-card rounded-3xl p-8 shadow-2xl">
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)]">
            Room Not Found
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            We couldn&apos;t find an active classroom with code{" "}
            <strong className="font-mono-code text-cyan-300">{rawCode}</strong>. Check the code on
            the projector or ask your instructor for the latest QR link.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-5 text-sm font-bold text-white"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  return <StudentRoomClient initialState={state} />;
}
