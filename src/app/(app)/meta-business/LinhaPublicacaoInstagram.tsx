import CapaPublicacao from "./CapaPublicacao";
import type { Publicacao } from "./RelatorioSocial";

const numero = new Intl.NumberFormat("pt-BR");

export function LinkPostInstagram({ link }: { link: string | null }) {
  return link && (
    <a href={link} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-gray-900 underline decoration-[#304299] underline-offset-4">
      Abrir no Instagram <span aria-hidden="true">↗</span>
    </a>
  );
}

export default function LinhaPublicacaoInstagram({ post, data, descricao, resumir = false }: {
  post: Publicacao;
  data: string;
  descricao: string;
  resumir?: boolean;
}) {
  const interacoes = post.curtidas === null || post.comentarios === null ? null : post.curtidas + post.comentarios;
  const metricas = [
    { nome: "Curtidas", valor: post.curtidas },
    { nome: "Comentários", valor: post.comentarios },
    { nome: "Interações", valor: interacoes },
  ];

  return (
    <div className="flex min-w-0 items-start gap-3">
      <CapaPublicacao imagem={post.imagem} data={data} />
      <div className="flex min-w-0 flex-1 flex-wrap items-start gap-2">
        <div className="min-h-16 min-w-0 flex-[1_1_16rem] space-y-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2.5 sm:min-h-20">
          <p className={`whitespace-pre-line break-words text-sm font-medium leading-relaxed text-gray-900 ${resumir ? "line-clamp-3" : ""}`}>
            {post.texto || "Publicação sem legenda"}
          </p>
          <p className="text-xs text-gray-600">{descricao}</p>
          <LinkPostInstagram link={post.link} />
        </div>
        <dl className="flex flex-wrap gap-1.5">
          {metricas.map(({ nome, valor }) => (
            <div key={nome} className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5">
              <dt className="text-[11px] font-medium text-gray-600">{nome}</dt>
              <dd className="text-sm font-bold tabular-nums text-gray-900">
                {valor === null ? <span aria-label="Indisponível">—</span> : numero.format(valor)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
