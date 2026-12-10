import "server-only";
import { prisma } from "@/lib/prisma";
import { coletarMeta, configMeta, ErroMeta, fontes, type Fonte } from "@/lib/meta-graph";

async function sincronizarFonte(fonte: Fonte) {
  const config = configMeta(fonte);
  if (!config) return "sem_configuracao";

  const chave = { fonte, ativoId: config.ativoId };
  await prisma.metaSnapshot.createMany({ data: [chave], skipDuplicates: true });
  const agora = new Date();
  const bloqueadoAte = new Date(agora.getTime() + 90_000);
  const reserva = await prisma.metaSnapshot.updateMany({
    where: { ...chave, OR: [{ bloqueadoAte: null }, { bloqueadoAte: { lte: agora } }] },
    data: { bloqueadoAte },
  });
  if (!reserva.count) return "em_andamento";

  let dados;
  try {
    dados = await coletarMeta(fonte, config);
  } catch (falha) {
    // Nunca persistir o erro original de rede, de validação ou da Meta.
    const erro = falha instanceof ErroMeta ? falha.message
      : falha instanceof Error && falha.name === "TimeoutError"
        ? "A Meta não respondeu dentro do prazo."
        : "Não foi possível obter dados válidos da Meta.";
    await prisma.metaSnapshot.updateMany({
      where: { ...chave, bloqueadoAte },
      data: { erro, bloqueadoAte: null },
    });
    return "erro";
  }

  const gravado = await prisma.metaSnapshot.updateMany({
    where: { ...chave, bloqueadoAte },
    data: { dados, sincronizado: new Date(), erro: null, bloqueadoAte: null },
  });
  return gravado.count ? "atualizado" : "em_andamento";
}

export async function sincronizarMeta() {
  const resultados = await Promise.allSettled(fontes.map(sincronizarFonte));
  return Object.fromEntries(resultados.map((r, i) => [
    fontes[i], r.status === "fulfilled" ? r.value : "erro",
  ]));
}
