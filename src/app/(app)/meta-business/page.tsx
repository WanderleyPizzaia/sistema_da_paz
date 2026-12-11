import { revalidatePath } from "next/cache";
import { exigir, podeOperarMarketing } from "@/lib/authz";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { configMeta, fontes, nomesMeta, snapshotMeta } from "@/lib/meta-graph";
import { sincronizarMeta } from "@/lib/meta-sync";
import SemAcesso from "@/components/SemAcesso";
import ConteudoInstagram from "./ConteudoInstagram";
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

const coresCanal = {
  instagram: "bg-gradient-to-br from-fuchsia-800 to-rose-700",
  facebook: "bg-gradient-to-br from-blue-800 to-blue-700",
  anuncios: "bg-gradient-to-br from-emerald-800 to-teal-700",
} satisfies Record<(typeof fontes)[number], string>;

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

  const instagram = ativos.find((ativo) => ativo.dados?.fonte === "instagram");
  const dadosInstagram = instagram?.dados?.fonte === "instagram" ? instagram.dados : null;
  const sincronizadoEm = instagram?.registro?.sincronizado?.toISOString();

  return (
    <div className="min-h-screen bg-[#f4f5fa] text-gray-900">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 bg-white px-5 py-4 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Redes Sociais</h1>
          <p className="text-sm text-gray-600">Desempenho digital da Rede Paz</p>
        </div>
        {ativos.some((ativo) => ativo.configurado) && <SincronizarForm sincronizarAction={sincronizar} />}
      </header>

      <div className="max-w-[1240px] space-y-6 p-5 lg:px-8 lg:py-7">
        <section aria-labelledby="resumo-canais" className="relative isolate overflow-hidden rounded-[20px] bg-gradient-to-br from-[#30439b] to-[#1e2962] p-5 text-white shadow-[0_14px_32px_#293d8d40] lg:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-24 -z-10 size-80 rounded-full bg-white/5" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="resumo-canais" className="text-2xl font-semibold tracking-tight">Visão geral dos canais</h2>
            {dadosInstagram && (
              <a href="#conteudo" className="rounded-lg border border-white/25 px-3 py-2 text-sm font-semibold !text-white hover:bg-white/15">
                Ver desempenho do conteúdo <span aria-hidden="true">↓</span>
              </a>
            )}
          </div>
          <nav aria-label="Canais do relatório" className="mt-4 grid gap-3 sm:grid-cols-3">
            {ativos.map(({ fonte, dados, configurado }) => {
              const valor = dados?.fonte === "anuncios" ? dados.totais?.alcance : dados?.seguidores;
              const unidade = fonte === "anuncios" ? "Alcance pago" : "Seguidores";
              return (
                <a key={fonte} href={`#${fonte}`} className={`rounded-2xl border border-white/25 p-4 !text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${coresCanal[fonte]}`}>
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                    {rotuloCanal(fonte)} <span aria-hidden="true">↓</span>
                  </span>
                  <strong className="mt-2 block text-3xl font-semibold tabular-nums">{valor == null ? "—" : numero.format(valor)}</strong>
                  <span className="mt-1 block text-xs text-white/90">
                    {!configurado ? "Configuração pendente" : dados?.fonte === "anuncios"
                      ? `${unidade} · ${dataPeriodo(dados.inicio)} a ${dataPeriodo(dados.fim)}`
                      : unidade}
                  </span>
                </a>
              );
            })}
          </nav>
        </section>

        {dadosInstagram && sincronizadoEm && (
          <ConteudoInstagram posts={dadosInstagram.publicacoes} sincronizadoEm={sincronizadoEm} />
        )}

        {ativos.map(({ fonte, configurado, registro, dados }) => (
          <section id={fonte} key={fonte} aria-labelledby={`titulo-${fonte}`} className="min-w-0 scroll-mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-4 sm:px-5">
              <div>
                <h2 id={`titulo-${fonte}`} className="text-lg font-bold tracking-tight">{rotuloCanal(fonte)}</h2>
                {dados && <p className="text-sm text-gray-600">{dados.nome}</p>}
              </div>
              <p className="text-xs text-gray-600">
                {registro?.sincronizado && dados ? `Atualizado em ${dataHora.format(registro.sincronizado)}` :
                  configurado ? "Aguardando a primeira importação." : "Configuração pendente no servidor."}
              </p>
            </header>
            {(dados || registro?.erro) && (
              <div className="space-y-4 p-4 sm:p-5">
                {registro?.erro && <p className="rounded-xl border border-red-200 p-3 text-sm text-red-700" role="status">{registro.erro}</p>}
                {dados?.fonte === "anuncios" && <Anuncios dados={dados} />}
                {dados && dados.fonte !== "anuncios" && <RelatorioSocial dados={dados} />}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}

function rotuloCanal(fonte: (typeof fontes)[number]) {
  return fonte === "anuncios" ? "Mídia paga" : nomesMeta[fonte];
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
    ["Alcance pago", alcance == null ? "—" : numero.format(alcance)],
    ["Impressões pagas", numero.format(total.impressoes)],
    ["Cliques totais", numero.format(total.cliques)],
    ["CTR de todos os cliques", taxaCliques(total.cliques, total.impressoes)],
    ["Frequência média", alcance ? decimal.format(total.impressoes / alcance) : "—"],
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        {dataPeriodo(dados.inicio)} a {dataPeriodo(dados.fim)} · Fuso da conta
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {indicadores.map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
            <dt className="text-xs font-medium text-gray-600">{rotulo}</dt>
            <dd className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">{valor}</dd>
            {rotulo === "Alcance pago" && alcance != null && <dd className="mt-1 text-xs text-gray-600">Contas únicas · estimativa da Meta</dd>}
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
