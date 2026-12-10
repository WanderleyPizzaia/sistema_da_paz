"use client";

import { useActionState } from "react";

export default function SincronizarForm({
  sincronizarAction,
}: {
  sincronizarAction: (estado: string) => Promise<string>;
}) {
  const [mensagem, action, pendente] = useActionState(sincronizarAction, "");
  return (
    <form action={action} className="max-w-sm space-y-1">
      <button disabled={pendente} className="rounded-xl bg-[#304299] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#253477] disabled:opacity-60">
        {pendente ? "Sincronizando…" : "Sincronizar agora"}
      </button>
      <p role="status" className="text-sm text-gray-600">{mensagem}</p>
    </form>
  );
}
