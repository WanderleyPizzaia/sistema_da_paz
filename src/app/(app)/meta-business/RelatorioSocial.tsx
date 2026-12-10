import CapaPublicacao from "./CapaPublicacao";
import Donut from "@/components/Donut";
import type { snapshotMeta } from "@/lib/meta-graph";

type Social = Exclude<ReturnType<typeof snapshotMeta.parse>, { fonte: "anuncios" }>;
type Publicacao = Social["publicacoes"][number];

const numero = new Intl.NumberFormat("pt-BR");
const data = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeZone: "America/Sao_Paulo",
});
const mes = new Intl.DateTimeFormat("pt-BR", {
  month: "short", year: "2-digit", timeZone: "America/Sao_Paulo",
});
const painel = "rounded-xl border border-gray-200 bg-gray-50 p-4";
const titulo = "mb-3 text-sm font-semibold text-gray-900";

function totalDisponivel(publicacoes: Publicacao[], campo: "curtidas" | "comentarios") {
  const valores = publicacoes.flatMap((post) => post[campo] === null ? [] : [post[campo]]);
  return {
    total: valores.reduce((soma, valor) => soma + valor, 0),
    cobertura: valores.length,
  };
}

export default function RelatorioSocial({ dados }: { dados: Social }) {
  const posts = [...dados.publicacoes].sort((a, b) => Date.parse(b.publicado) - Date.parse(a.publicado));
  const curtidas = totalDisponivel(posts, "curtidas");
  const comentarios = totalDisponivel(posts, "comentarios");
  const comInteracoes = posts.filter((post) => post.curtidas !== null && post.comentarios !== null);
  const porInteracoes = [...comInteracoes].sort((a, b) =>
    ((b.curtidas ?? 0) + (b.comentarios ?? 0)) - ((a.curtidas ?? 0) + (a.comentarios ?? 0)),
  );
  const isInstagram = dados.fonte === "instagram";

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-end justify-between gap-3 rounded-xl bg-gradient-to-r px-5 py-5 text-white ${isInstagram ? "from-violet-900 via-fuchsia-800 to-pink-700" : "from-blue-950 to-blue-700"}`}>
        <div>
          <p className="text-sm font-medium text-white/90">Total de seguidores</p>
          <p className="mt-1 text-3xl font-bold tabular-nums sm:text-4xl">
            {dados.seguidores === null ? "Indisponível" : numero.format(dados.seguidores)}
          </p>
        </div>
        <p className="text-sm text-white/90">{dados.nome}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Publicações importadas" valor={posts.length} />
        <Indicador rotulo="Curtidas registradas" valor={curtidas.cobertura ? curtidas.total : null}
          detalhe={curtidas.cobertura ? `Em ${curtidas.cobertura} de ${posts.length} publicações` : undefined} />
        <Indicador rotulo="Comentários registrados" valor={comentarios.cobertura ? comentarios.total : null}
          detalhe={comentarios.cobertura ? `Em ${comentarios.cobertura} de ${posts.length} publicações` : undefined} />
      </dl>
      {posts.length === 0 && <p className="text-sm text-gray-500">Nenhuma publicação retornada.</p>}
      {posts.length > 0 && (
        <>
          <p className="text-sm text-gray-600">
            Publicações importadas de {data.format(new Date(posts[posts.length - 1].publicado))} a {data.format(new Date(posts[0].publicado))}.
          </p>
          <div className="grid items-start gap-3 xl:grid-cols-2">
            <PublicacoesPorMes posts={posts} />
            <section className={painel}>
              <h3 className={titulo}>Interações nas publicações</h3>
              {curtidas.cobertura || comentarios.cobertura ? (
                <div className="flex flex-wrap items-center gap-3">
                  <div aria-hidden="true">
                    <Donut centro={numero.format(curtidas.total + comentarios.total)} rotulo="Interações" fatias={[
                      { label: "Curtidas", valor: curtidas.total, cor: "#a21caf" },
                      { label: "Comentários", valor: comentarios.total, cor: "#e11d48" },
                    ]} />
                  </div>
                  <dl className="space-y-2 text-sm text-gray-700">
                    <div>
                      <dt className="inline">Curtidas </dt>
                      <dd className="inline font-semibold">{curtidas.cobertura ? numero.format(curtidas.total) : "—"}</dd>
                    </div>
                    <div>
                      <dt className="inline">Comentários </dt>
                      <dd className="inline font-semibold">{comentarios.cobertura ? numero.format(comentarios.total) : "—"}</dd>
                    </div>
                  </dl>
                </div>
              ) : <p className="text-sm text-gray-500">Curtidas e comentários indisponíveis nesta importação.</p>}
            </section>
          </div>
          {porInteracoes.length > 0 && (
            <section className="rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:p-6">
              <h3 className="text-xl font-bold tracking-tight text-gray-900">Publicações com mais interações</h3>
              <p className="mt-1 text-sm text-gray-600">Curtidas e comentários somados em {comInteracoes.length} publicações com ambas as métricas.</p>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {porInteracoes.slice(0, 3).map((post, index) => (
                  <li key={post.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
                    <CapaPublicacao imagem={post.imagem} data={data.format(new Date(post.publicado))} posicao={index + 1} />
                    <div className="flex flex-1 flex-col p-4">
                      <p className="line-clamp-3 break-words text-sm leading-relaxed text-gray-800">{post.texto || "Publicação sem legenda"}</p>
                      <dl className="mb-4 mt-auto grid grid-cols-2 gap-2 pt-4">
                        <div className="rounded-lg bg-gray-50 p-2.5">
                          <dt className="text-xs text-gray-600">Curtidas</dt>
                          <dd className="font-bold tabular-nums text-gray-900">{numero.format(post.curtidas ?? 0)}</dd>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5">
                          <dt className="text-xs text-gray-600">Comentários</dt>
                          <dd className="font-bold tabular-nums text-gray-900">{numero.format(post.comentarios ?? 0)}</dd>
                        </div>
                      </dl>
                      {post.link && (
                        <a href={post.link} target="_blank" rel="noopener noreferrer" className="w-fit text-sm font-semibold text-gray-900 underline decoration-fuchsia-600 underline-offset-4">
                          Abrir no Instagram <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <details className={painel}>
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">Ver todas as publicações importadas</summary>
            <div className="max-h-96 overflow-y-auto"><Posts posts={posts} /></div>
          </details>
        </>
      )}
    </div>
  );
}

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: number | null; detalhe?: string }) {
  return (
    <div className={painel}>
      <dt className="text-xs font-medium text-gray-600">{rotulo}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-gray-900">{valor === null ? "—" : numero.format(valor)}</dd>
      {detalhe && <dd className="mt-1 text-xs text-gray-500">{detalhe}</dd>}
    </div>
  );
}

function PublicacoesPorMes({ posts }: { posts: Publicacao[] }) {
  const contagem = new Map<string, number>();
  for (const post of [...posts].reverse()) {
    const chave = mes.format(new Date(post.publicado));
    contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
  }
  const maior = Math.max(...contagem.values());

  return (
    <section className={painel}>
      <h3 className={titulo}>Publicações importadas por mês</h3>
      <ul className="space-y-2 text-sm text-gray-700">
        {[...contagem].map(([chave, valor]) => (
          <li key={chave} className="grid grid-cols-[4rem_1fr_2rem] items-center gap-2">
            <span>{chave}</span>
            <span aria-hidden="true" className="h-2 rounded-full bg-gray-100">
              <span className="block h-full rounded-full bg-fuchsia-700" style={{ width: `${100 * valor / maior}%` }} />
            </span>
            <span className="text-right tabular-nums">{valor}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Posts({ posts }: { posts: Publicacao[] }) {
  return (
    <ol className="mt-2 divide-y divide-gray-100">
      {posts.map((post) => (
        <li key={post.id} className="py-2">
          <p className="whitespace-pre-line break-words text-sm text-gray-900">{post.texto || "Publicação sem texto"}</p>
          <p className="mt-1 text-xs text-gray-600">
            {data.format(new Date(post.publicado))}
            {post.curtidas !== null && ` · ${numero.format(post.curtidas)} curtidas`}
            {post.comentarios !== null && ` · ${numero.format(post.comentarios)} comentários`}
          </p>
        </li>
      ))}
    </ol>
  );
}
