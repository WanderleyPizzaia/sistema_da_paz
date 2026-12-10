"use client";

import { useActionState } from "react";

export default function SincronizarForm({
  sincronizarAction,
}: {
  sincronizarAction: (estado: string) => Promise<string>;
}) {
  const [mensagem, action, pendente] = useActionState(sincronizarAction, "");
  return (
    <form action={action} className="space-y-2">
      <button disabled={pendente} className="rounded-md bg-[var(--paz-red)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {pendente ? "Sincronizando…" : "Sincronizar agora"}
      </button>
      <p role="status" className="text-sm text-gray-600">{mensagem}</p>
    </form>
  );
}
