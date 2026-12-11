"use client";

import { useState } from "react";

export default function CapaPublicacao({ imagem, data, posicao }: {
  imagem: string | null;
  data: string;
  posicao?: number;
}) {
  const [imagemIndisponivel, setImagemIndisponivel] = useState<string | null>(null);
  const mostrarImagem = imagem && imagem !== imagemIndisponivel;
  const compacta = posicao === undefined;

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-[#1e2962] to-[#30439b] ${compacta ? "size-16 shrink-0 rounded-lg sm:size-20" : "aspect-[4/3]"}`}>
      {mostrarImagem ? (
        // eslint-disable-next-line @next/next/no-img-element -- URLs temporárias da Meta são carregadas diretamente pelo navegador.
        <img
          src={imagem}
          alt={`Capa da publicação de ${data}`}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImagemIndisponivel(imagem)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <p className={`absolute inset-0 grid place-content-center p-1 text-center font-medium text-white ${compacta ? "text-[10px]" : "text-sm"}`}>
          {compacta ? "Sem imagem" : "Imagem indisponível"}
        </p>
      )}
      {!compacta && (
        <>
          <p className="absolute left-3 top-3 rounded-full bg-black/75 px-3 py-1 text-xs font-semibold text-white">{posicao}º lugar</p>
          <p className="absolute bottom-3 left-3 rounded-full bg-black/75 px-3 py-1 text-xs text-white">{data}</p>
        </>
      )}
    </div>
  );
}
