"use client";

import { useState } from "react";
import CapaPublicacao from "./CapaPublicacao";
import type { Publicacao } from "./RelatorioSocial";

const numero = new Intl.NumberFormat("pt-BR");
const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const diaLocal = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const formatos = [
  { id: "todos", nome: "Todos" },
  { id: "post", nome: "Posts" },
  { id: "reel", nome: "Reels" },
] as const;
const metricasDetalhe = [
  { id: "curtidas", nome: "Curtidas" },
  { id: "comentarios", nome: "Comentários" },
] as const;
const metricas = [{ id: "interacoes", nome: "Interações" }, ...metricasDetalhe] as const;
type Formato = (typeof formatos)[number]["id"];
type Metrica = (typeof metricas)[number]["id"];

function formatoPublicacao(post: Publicacao) {
  if (post.formato || !post.link) return post.formato;
  const caminho = new URL(post.link).pathname;
  if (caminho.startsWith("/reel/")) return "reel";
  return caminho.startsWith("/p/") ? "post" : null;
}

function pontuacao(post: Publicacao, metrica: Metrica) {
  if (metrica !== "interacoes") return post[metrica];
  return post.curtidas === null || post.comentarios === null ? null : post.curtidas + post.comentarios;
}

function formatarNumero(valor: number | null) {
  return valor === null ? "—" : numero.format(valor);
}

export default function ConteudoInstagram({ posts, sincronizadoEm }: { posts: Publicacao[]; sincronizadoEm: string }) {
  const [formato, setFormato] = useState<Formato>("todos");
  const [metrica, setMetrica] = useState<Metrica>("interacoes");
  const [periodo, setPeriodo] = useState("todos");
  const nomeMetrica = metricas.find(({ id }) => id === metrica)?.nome.toLowerCase();
  const ate = Date.parse(diaLocal.format(new Date(sincronizadoEm)));
  const de = periodo === "todos" ? -Infinity : ate - (Number(periodo) - 1) * 86_400_000;
  const filtrados = posts.filter((post) => {
    const dia = Date.parse(diaLocal.format(new Date(post.publicado)));
    return (formato === "todos" || formatoPublicacao(post) === formato) &&
      (periodo === "todos" || (dia >= de && dia <= ate));
  });
  const ranking = filtrados.flatMap((post) => {
    const valor = pontuacao(post, metrica);
    return valor === null ? [] : [{ post, valor }];
  }).sort((a, b) => b.valor - a.valor || Date.parse(b.post.publicado) - Date.parse(a.post.publicado));

  return (
    <section id="conteudo" aria-labelledby="titulo-conteudo" className="scroll-mt-4 rounded-2xl border border-gray-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-4 sm:px-5">
        <div>
          <h2 id="titulo-conteudo" className="text-lg font-bold tracking-tight">Desempenho do conteúdo</h2>
          <p className="text-sm text-gray-600">Instagram · últimas {numero.format(posts.length)} publicações importadas</p>
        </div>
      </header>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <fieldset className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1">
            <legend className="sr-only">Formato</legend>
            {formatos.map((f) => (
              <button key={f.id} type="button" aria-pressed={formato === f.id} onClick={() => setFormato(f.id)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${formato === f.id ? "bg-[#304299] text-white" : "text-gray-700 hover:bg-white"}`}>
                {f.nome}
              </button>
            ))}
          </fieldset>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Publicado em
            <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900">
              <option value="todos">Todo o conteúdo importado</option>
              <option value="30">30 dias até a sincronização</option>
              <option value="90">90 dias até a sincronização</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-gray-600">
            Ordenar por
            <select value={metrica} onChange={(e) => setMetrica(e.target.value as Metrica)} className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900">
              {metricas.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </label>
        </div>
        <p role="status" className="text-xs text-gray-600">
          {numero.format(ranking.length)} de {numero.format(filtrados.length)} publicações com dados para o ranking.
          {metrica === "interacoes" && " Interações são a soma de curtidas e comentários."}
        </p>

        {ranking.length > 0 ? (
          <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {ranking.slice(0, 3).map(({ post }, index) => (
              <li key={post.id} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white">
                <CapaPublicacao imagem={post.imagem} data={data.format(new Date(post.publicado))} posicao={index + 1} />
                <div className="flex flex-1 flex-col p-4">
                  <p className="line-clamp-3 break-words text-sm leading-relaxed text-gray-800">{post.texto || "Publicação sem legenda"}</p>
                  <dl className="mb-4 mt-auto grid grid-cols-2 gap-2 pt-4">
                    {metricasDetalhe.map(({ id, nome }) => (
                      <div key={id} className="rounded-lg bg-gray-50 p-2.5">
                        <dt className="text-xs text-gray-600">{nome}</dt>
                        <dd className="font-bold tabular-nums text-gray-900">{formatarNumero(post[id])}</dd>
                      </div>
                    ))}
                  </dl>
                  <LinkPost link={post.link} />
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            {filtrados.length ? "A métrica selecionada não está disponível nessas publicações." : "Nenhuma publicação importada corresponde aos filtros."}
          </p>
        )}

        {ranking.length > 3 && (
          <details key={`${formato}-${metrica}-${periodo}`} className="group rounded-xl border border-gray-200 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">
              <span className="group-open:hidden">Ver ranking completo ({numero.format(ranking.length)})</span>
              <span className="hidden group-open:inline">Recolher ranking</span>
            </summary>
            <ol className="mt-3 max-h-96 list-decimal space-y-2 overflow-y-auto pl-6 text-sm text-gray-800">
              {ranking.map(({ post, valor }) => {
                const publicadoEm = data.format(new Date(post.publicado));
                const tipo = formatoPublicacao(post);
                return (
                  <li key={post.id} className="border-b border-gray-100 py-2 pr-2">
                    <div className="flex items-start gap-3">
                      <CapaPublicacao imagem={post.imagem} data={publicadoEm} />
                      <div className="min-w-0">
                        <p className="line-clamp-2 break-words font-medium">{post.texto || "Publicação sem legenda"}</p>
                        <p className="my-1 text-xs text-gray-600">
                          {tipo && `${tipo === "reel" ? "Reel" : "Post"} · `}{publicadoEm} · {numero.format(valor)} {nomeMetrica}
                        </p>
                        <LinkPost link={post.link} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </details>
        )}
      </div>
    </section>
  );
}

function LinkPost({ link }: { link: string | null }) {
  return link && (
    <a href={link} target="_blank" rel="noopener noreferrer" className="w-fit text-sm font-semibold text-gray-900 underline decoration-[#304299] underline-offset-4">
      Abrir no Instagram <span aria-hidden="true">↗</span>
    </a>
  );
}
