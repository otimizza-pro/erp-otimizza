import { requireAdminUser } from "@/lib/auth/require-auth";
import { NextResponse } from "next/server";
import { StrategyService } from "@/modules/strategy/service";
import { deleteClientStrategyBlock, parseClientBlockId } from "@/modules/strategy/client-blocks";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try { await requireAdminUser(); } catch { return Response.json({error: "Acesso não autorizado."},{status:401}); }

  try {
    const { id } = await params;
    if (parseClientBlockId(id)) {
      await deleteClientStrategyBlock(id);
      return NextResponse.json({ success: true });
    }
    await StrategyService.deleteBlock(id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return NextResponse.json({ error: (error instanceof Error ? error.message : null) || "Erro ao excluir bloco." }, { status: 500 });
  }
}

