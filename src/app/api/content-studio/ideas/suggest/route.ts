import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/auth/require-auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await requireAdminUser();
  } catch {
    return NextResponse.json({ success: false, error: "Acesso não autorizado" }, { status: 401 });
  }

  return NextResponse.json(
    {
      success: false,
      error: "Rota legada desativada. Utilize POST /api/headlines/brainstorm.",
      successor: "/api/headlines/brainstorm",
    },
    { status: 410 },
  );
}
