import { createHash, timingSafeEqual } from "node:crypto";
import { sincronizarMeta } from "@/lib/meta-sync";

export const runtime = "nodejs";

function hash(valor: string) {
  return createHash("sha256").update(valor).digest();
}

export async function POST(request: Request) {
  const segredo = process.env.META_SYNC_SECRET;
  if (!segredo || segredo.length < 32) return new Response(null, { status: 404 });
  const autorizado = timingSafeEqual(
    hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${segredo}`),
  );
  if (!autorizado) return new Response(null, { status: 401 });

  const fontes = await sincronizarMeta();
  const status = Object.values(fontes);
  return Response.json({ fontes }, {
    status: status.includes("erro") ? 502 : status.includes("atualizado") ? 200
      : status.includes("em_andamento") ? 409 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
