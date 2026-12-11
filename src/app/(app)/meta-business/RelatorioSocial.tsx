import Donut from "@/components/Donut";
import LinhaPublicacaoInstagram from "./LinhaPublicacaoInstagram";
import type { snapshotMeta } from "@/lib/meta-graph";

type Social = Exclude<ReturnType<typeof snapshotMeta.parse>, { fonte: "anuncios" }>;
export type Publicacao = Social["publicacoes"][number];

const numero = new Intl.NumberFormat("pt-BR");
const data = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeZone: "America/Sao_Paulo",
});
const mes = new Intl.DateTimeFormat("pt-BR", {
  month: "short", year: "2-digit", timeZone: "America/Sao_Paulo",
});
const painel = "rounded-2xl border border-gray-200 bg-gray-50 p-4";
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
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Seguidores" valor={dados.seguidores} />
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
                      { label: "Curtidas", valor: curtidas.total, cor: "#304299" },
                      { label: "Comentários", valor: comentarios.total, cor: "#be1528" },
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
          <details className={painel}>
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">Ver todas as publicações importadas</summary>
            <div className="max-h-96 overflow-y-auto">
              {dados.fonte === "instagram" ? <PostsInstagram posts={posts} /> : <Posts posts={posts} />}
            </div>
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
      <dd className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{valor === null ? "—" : numero.format(valor)}</dd>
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
              <span className="block h-full rounded-full bg-[#304299]" style={{ width: `${100 * valor / maior}%` }} />
            </span>
            <span className="text-right tabular-nums">{valor}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PostsInstagram({ posts }: { posts: Publicacao[] }) {
  return (
    <ol className="mt-3 space-y-2 pr-2">
      {posts.map((post) => {
        const publicadoEm = data.format(new Date(post.publicado));
        const descricao = [
          publicadoEm,
          post.curtidas === null ? null : `${numero.format(post.curtidas)} curtidas`,
          post.comentarios === null ? null : `${numero.format(post.comentarios)} comentários`,
        ].filter(Boolean).join(" · ");
        return (
          <li key={post.id}>
            <LinhaPublicacaoInstagram post={post} data={publicadoEm} descricao={descricao} />
          </li>
        );
      })}
    </ol>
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
