import CapaPublicacao from "./CapaPublicacao";
import type { Publicacao } from "./RelatorioSocial";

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
  return (
    <div className="flex min-w-0 items-start gap-3">
      <CapaPublicacao imagem={post.imagem} data={data} />
      <div className="min-h-16 min-w-0 flex-1 space-y-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2.5 sm:min-h-20">
        <p className={`whitespace-pre-line break-words text-sm font-medium leading-relaxed text-gray-900 ${resumir ? "line-clamp-3" : ""}`}>
          {post.texto || "Publicação sem legenda"}
        </p>
        <p className="text-xs text-gray-600">{descricao}</p>
        <LinkPostInstagram link={post.link} />
      </div>
    </div>
  );
}
