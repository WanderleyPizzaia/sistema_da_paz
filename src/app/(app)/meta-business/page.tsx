import { revalidatePath } from "next/cache";
import { exigir, podeOperarMarketing } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { configMeta, fontes, nomesMeta, snapshotMeta } from "@/lib/meta-graph";
import { sincronizarMeta } from "@/lib/meta-sync";
import SemAcesso from "@/components/SemAcesso";
import RelatorioSocial from "./RelatorioSocial";
import SincronizarForm from "./SincronizarForm";

async function sincronizar() {
  "use server";
  exigir(podeOperarMarketing(await requireUser()));
  const resultado = await sincronizarMeta();
  revalidatePath("/meta-business");

  const mensagens = {
    atualizado: "atualizado",
    erro: "falha na atualização",
    em_andamento: "sincronização em andamento",
    sem_configuracao: "configuração pendente",
  } as const;

  return fontes.map((fonte) => `${nomesMeta[fonte]} — ${mensagens[resultado[fonte]]}`).join(" · ");
}

const numero = new Intl.NumberFormat("pt-BR");
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});

function dataPeriodo(data: string) {
  return data.split("-").reverse().join("/");
}

export default async function MetaBusinessPage() {
  const usuario = await requireUser();
  if (!podeOperarMarketing(usuario)) return <SemAcesso />;

  const ativos = await Promise.all((["instagram", "facebook", "anuncios"] as const).map(async (fonte) => {
    const config = configMeta(fonte);
    const registro = config ? await prisma.metaSnapshot.findUnique({
      where: { fonte_ativoId: { fonte, ativoId: config.ativoId } },
    }) : null;
    const dados = snapshotMeta.safeParse(registro?.dados);
    return { fonte, configurado: Boolean(config), registro, dados: dados.success ? dados.data : null };
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-4xl">Relatório de redes sociais</h1>
            <p className="mt-2 text-sm text-gray-600">Desempenho digital da Rede Paz</p>
          </div>
          {ativos.some((ativo) => ativo.configurado) && <SincronizarForm sincronizarAction={sincronizar} />}
        </div>
        <nav aria-label="Seções do relatório" className="mt-5 flex flex-wrap gap-2 border-t border-gray-200 pt-4">
          {ativos.map(({ fonte }) => (
            <a key={fonte} href={`#${fonte}`} className="rounded-full bg-gray-100 px-4 py-2 text-sm font-medium text-gray-800 hover:underline">
              {fonte === "anuncios" ? "Mídia paga" : nomesMeta[fonte]}
            </a>
          ))}
        </nav>
      </header>
      <div className="grid gap-5">
        {ativos.map(({ fonte, configurado, registro, dados }) => (
          <section id={fonte} key={fonte} className="min-w-0 scroll-mt-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
            <h2 className="text-xl font-bold tracking-tight text-gray-900">{fonte === "anuncios" ? "Mídia paga" : nomesMeta[fonte]}</h2>
            {dados?.fonte === "anuncios" && <p className="text-sm text-gray-700">{dados.nome}</p>}
            <p className="mb-4 text-sm text-gray-500">
              {registro?.sincronizado && dados ? `Atualizado em ${dataHora.format(registro.sincronizado)}` :
                configurado ? "Aguardando a primeira importação." : "Configuração pendente no servidor."}
            </p>
            {registro?.erro && <p className="mb-4 text-sm text-red-700" role="status">{registro.erro}</p>}
            {dados?.fonte === "anuncios" && <Anuncios dados={dados} />}
            {dados && dados.fonte !== "anuncios" && <RelatorioSocial dados={dados} />}
          </section>
        ))}
      </div>
    </div>
  );
}

type Snapshot = ReturnType<typeof snapshotMeta.parse>;

function Anuncios({ dados }: { dados: Extract<Snapshot, { fonte: "anuncios" }> }) {
  const total = dados.totais ?? dados.anuncios.reduce((acc, anuncio) => ({
    impressoes: acc.impressoes + anuncio.impressoes,
    cliques: acc.cliques + anuncio.cliques,
  }), { impressoes: 0, cliques: 0 });
  const alcance = dados.totais?.alcance;
  const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const ctr = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });
  const taxaCliques = (cliques: number, impressoes: number) => impressoes ? ctr.format(cliques / impressoes) : "—";
  const indicadores = [
    ["Impressões pagas", numero.format(total.impressoes)],
    ["Cliques totais", numero.format(total.cliques)],
    ["CTR de todos os cliques", taxaCliques(total.cliques, total.impressoes)],
    ["Frequência média", alcance ? decimal.format(total.impressoes / alcance) : "—"],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-gradient-to-r from-indigo-950 via-indigo-800 to-sky-700 px-5 py-5 text-white">
        <div>
          <p className="text-sm text-white/90">Alcance pago</p>
          <p className="mt-1 text-3xl font-bold tabular-nums sm:text-4xl">{alcance == null ? "—" : numero.format(alcance)}</p>
          <p className="mt-1 text-xs text-white/90">{alcance == null ? "Aguardando o alcance da Meta" : "Contas únicas alcançadas · estimativa da Meta"}</p>
        </div>
        <p className="text-sm text-white/90">{dataPeriodo(dados.inicio)} a {dataPeriodo(dados.fim)} · Fuso da conta</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {indicadores.map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <dt className="text-xs font-medium text-gray-600">{rotulo}</dt>
            <dd className="mt-2 text-xl font-bold tabular-nums text-gray-900">{valor}</dd>
          </div>
        ))}
      </dl>
      {dados.anuncios.length === 0 ? <p className="text-sm text-gray-500">Nenhum anúncio retornado no período.</p> : (
        <details className="rounded-xl border border-gray-200 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-gray-900">
            Resultados por anúncio ({numero.format(dados.anuncios.length)})
          </summary>
          <div className="mt-3 max-h-96 overflow-auto">
            <table className="w-full text-left text-sm text-gray-800">
              <caption className="sr-only">Resultados dos anúncios no período</caption>
              <thead className="sticky top-0 bg-gray-50">
                <tr className="border-b border-gray-200">
                  {["Anúncio", "Campanha", "Alcance", "Impressões", "Cliques", "CTR"].map((coluna) => (
                    <th key={coluna} scope="col" className="whitespace-nowrap p-2">{coluna}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...dados.anuncios].sort((a, b) => (b.alcance ?? -1) - (a.alcance ?? -1) || b.impressoes - a.impressoes).map((a) => (
                  <tr key={a.id} className="border-b border-gray-100">
                    <td className="min-w-36 p-2">{a.nome}</td><td className="p-2">{a.campanha}</td>
                    <td className="p-2 tabular-nums">{a.alcance == null ? "—" : numero.format(a.alcance)}</td>
                    <td className="p-2 tabular-nums">{numero.format(a.impressoes)}</td>
                    <td className="p-2 tabular-nums">{numero.format(a.cliques)}</td>
                    <td className="p-2 tabular-nums">{taxaCliques(a.cliques, a.impressoes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}
