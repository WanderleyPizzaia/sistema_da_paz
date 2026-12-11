import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";

const id = z.string().regex(/^\d+$/);
const contagem = z.number().int().nonnegative();
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const instante = z.string().refine((valor) => Number.isFinite(Date.parse(valor)));
const numeroMeta = z.string().regex(/^\d+$/).transform(Number).pipe(contagem);

export const fontes = ["facebook", "instagram", "anuncios"] as const;
export type Fonte = (typeof fontes)[number];

export const nomesMeta = {
  facebook: "Facebook",
  instagram: "Instagram",
  anuncios: "Anúncios",
} satisfies Record<Fonte, string>;

export function configMeta(fonte: Fonte) {
  const credenciais = {
    facebook: [process.env.META_PAGE_ID, process.env.META_PAGE_ACCESS_TOKEN],
    instagram: [process.env.META_INSTAGRAM_ID, process.env.META_INSTAGRAM_ACCESS_TOKEN],
    anuncios: [process.env.META_AD_ACCOUNT_ID?.replace(/^act_/, ""), process.env.META_ADS_ACCESS_TOKEN],
  };
  const [ativoId, token] = credenciais[fonte];
  const segredo = process.env.META_APP_SECRET;
  const versao = process.env.META_GRAPH_VERSION ?? "v25.0";
  if (!ativoId || !id.safeParse(ativoId).success || !token || !segredo || !/^v\d+\.\d+$/.test(versao)) {
    return null;
  }
  return { ativoId, token, segredo, versao };
}

type Config = NonNullable<ReturnType<typeof configMeta>>;

export class ErroMeta extends Error {}

function mensagemMeta(status: number, codigo?: number) {
  if (codigo === 190 || status === 401) return "A Meta recusou a credencial. Verifique a validade do token.";
  if (codigo === 10 || codigo === 200 || status === 403) return "Verifique as permissões do aplicativo e do ativo na Meta.";
  if ([4, 17, 32, 613].includes(codigo ?? 0) || status === 429) return "Limite de consultas da Meta atingido. Tente mais tarde.";
  return `A Meta recusou a consulta (HTTP ${status}${codigo ? `, código ${codigo}` : ""}).`;
}

function clienteMeta(config: Config, signal: AbortSignal) {
  const prova = createHmac("sha256", config.segredo).update(config.token).digest("hex");
  return async (caminho: string, parametros: Record<string, string>): Promise<unknown> => {
    const url = new URL(`https://graph.facebook.com/${config.versao}/${caminho}`);
    url.search = new URLSearchParams({ ...parametros, appsecret_proof: prova }).toString();
    const resposta = await fetch(url, {
      headers: { Authorization: `Bearer ${config.token}` },
      cache: "no-store",
      redirect: "error",
      signal,
    });
    const corpo: unknown = await resposta.json().catch(() => null);
    const falha = z.object({ error: z.object({ code: z.number().optional() }) }).safeParse(corpo);
    if (!resposta.ok || falha.success) {
      throw new ErroMeta(mensagemMeta(resposta.status, falha.success ? falha.data.error.code : undefined));
    }
    return corpo;
  };
}

type Cliente = ReturnType<typeof clienteMeta>;

async function listar<T>(
  consultar: Cliente, caminho: string, parametros: Record<string, string>,
  item: z.ZodType<T>, maxItens?: number,
) {
  const pagina = z.object({
    data: z.array(item),
    paging: z.object({
      next: z.string().optional(),
      cursors: z.object({ after: z.string().optional() }).optional(),
    }).optional(),
  });
  const itens: T[] = [];
  const cursores = new Set<string>();
  let after: string | undefined;
  for (let tentativa = 0; tentativa < 20; tentativa++) {
    const resultado = pagina.parse(await consultar(caminho, after ? { ...parametros, after } : parametros));
    itens.push(...resultado.data);
    if (maxItens && itens.length >= maxItens) return itens.slice(0, maxItens);
    if (!resultado.paging?.next) return itens;
    after = resultado.paging.cursors?.after;
    if (!after || cursores.has(after)) throw new ErroMeta("A Meta forneceu um cursor de paginação inválido.");
    cursores.add(after);
  }
  throw new ErroMeta("A consulta ultrapassou o limite de páginas da sincronização.");
}

function urlInstagram(valor: string | null | undefined, tipo: "imagem" | "publicacao") {
  if (!valor) return null;
  try {
    const url = new URL(valor);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const dominios = tipo === "imagem" ? ["cdninstagram.com", "fbcdn.net"] : ["instagram.com"];
    if (!dominios.some((dominio) => url.hostname === dominio || url.hostname.endsWith(`.${dominio}`))) return null;
    if (tipo === "publicacao" && !/^\/(p|reel|tv)\/[^/]+\/?$/.test(url.pathname)) return null;
    if (tipo === "publicacao") url.search = "";
    return url.href;
  } catch {
    return null;
  }
}

const publicacao = z.object({
  id: z.string(),
  texto: z.string(),
  publicado: instante,
  curtidas: contagem.nullable(),
  comentarios: contagem.nullable(),
  formato: z.enum(["post", "reel"]).nullish(),
  imagem: z.string().nullish().transform((valor) => urlInstagram(valor, "imagem")),
  link: z.string().nullish().transform((valor) => urlInstagram(valor, "publicacao")),
});

const social = z.object({
  nome: z.string(),
  seguidores: contagem.nullable(),
  publicacoes: z.array(publicacao),
});

const anuncio = z.object({
  id,
  nome: z.string(),
  campanha: z.string(),
  alcance: contagem.nullish(),
  impressoes: z.number().int().nonnegative(),
  cliques: z.number().int().nonnegative(),
});

export const snapshotMeta = z.discriminatedUnion("fonte", [
  social.extend({ fonte: z.literal("facebook") }),
  social.extend({ fonte: z.literal("instagram") }),
  z.object({
    fonte: z.literal("anuncios"),
    nome: z.string(),
    totais: z.object({ alcance: contagem.nullish(), impressoes: contagem, cliques: contagem }).nullish(),
    inicio: data,
    fim: data,
    anuncios: z.array(anuncio),
  }),
]);

export async function coletarMeta(fonte: Fonte, config: Config) {
  const consultar = clienteMeta(config, AbortSignal.timeout(55_000));
  const ativo = config.ativoId;
  if (fonte === "facebook") {
    const perfil = z.object({ name: z.string(), followers_count: contagem.optional() });
    const post = z.object({ id: z.string(), message: z.string().optional(), created_time: instante });
    const [pagina, publicacoes] = await Promise.all([
      consultar(ativo, { fields: "name,followers_count" }).then(perfil.parse),
      listar(consultar, `${ativo}/published_posts`, { fields: "id,message,created_time", limit: "50" }, post, 50),
    ]);
    return snapshotMeta.parse({
      fonte, nome: pagina.name, seguidores: pagina.followers_count ?? null,
      publicacoes: publicacoes.map((p) => ({
        id: p.id, texto: (p.message ?? "").slice(0, 1000), publicado: p.created_time,
        curtidas: null, comentarios: null,
      })),
    });
  }
  if (fonte === "instagram") {
    const perfil = z.object({ username: z.string(), followers_count: contagem.optional() });
    const midia = z.object({
      id, caption: z.string().optional(), timestamp: instante,
      like_count: contagem.optional(), comments_count: contagem.optional(),
      media_type: z.string().optional(),
      media_product_type: z.string().optional(),
      media_url: z.string().nullish(),
      thumbnail_url: z.string().nullish(),
      permalink: z.string().nullish(),
    });
    const [conta, publicacoes] = await Promise.all([
      consultar(ativo, { fields: "username,followers_count" }).then(perfil.parse),
      listar(consultar, `${ativo}/media`, {
        fields: "id,caption,timestamp,like_count,comments_count,media_type,media_product_type,media_url,thumbnail_url,permalink", limit: "50",
      }, midia, 50),
    ]);
    return snapshotMeta.parse({
      fonte, nome: `@${conta.username}`, seguidores: conta.followers_count ?? null,
      publicacoes: publicacoes.map((p) => ({
        id: p.id, texto: (p.caption ?? "").slice(0, 1000), publicado: p.timestamp,
        curtidas: p.like_count ?? null, comentarios: p.comments_count ?? null,
        formato: p.media_product_type === "REELS" ? "reel" : p.media_type ? "post" : null,
        imagem: p.media_type === "VIDEO" ? p.thumbnail_url : p.media_url,
        link: p.permalink,
      })),
    });
  }

  const contaId = `act_${ativo}`;
  const perfil = z.object({
    name: z.string(), timezone_name: z.string(),
  });
  const conta = perfil.parse(await consultar(contaId, { fields: "name,timezone_name" }));
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: conta.timezone_name, dateStyle: "short" }).format(new Date());
  const dia = 86_400_000;
  const meiaNoite = Date.parse(hoje);
  const inicio = new Date(meiaNoite - 30 * dia).toISOString().slice(0, 10);
  const fim = new Date(meiaNoite - dia).toISOString().slice(0, 10);
  const metricas = z.object({
    reach: numeroMeta.optional(), impressions: numeroMeta, clicks: numeroMeta,
  });
  const insight = metricas.extend({
    ad_id: id, ad_name: z.string(), campaign_name: z.string(),
  });
  const caminho = `${contaId}/insights`;
  const time_range = JSON.stringify({ since: inicio, until: fim });
  const [totais, resultados] = await Promise.all([
    listar(consultar, caminho, {
      level: "account", fields: "reach,impressions,clicks", time_range,
    }, metricas, 1),
    listar(consultar, caminho, {
      level: "ad", fields: "ad_id,ad_name,campaign_name,reach,impressions,clicks",
      time_range, limit: "100",
    }, insight),
  ]);
  const contaTotal = totais[0];
  return snapshotMeta.parse({
    fonte, nome: conta.name, inicio, fim,
    totais: contaTotal ? {
      alcance: contaTotal.reach ?? null, impressoes: contaTotal.impressions, cliques: contaTotal.clicks,
    } : null,
    anuncios: resultados.map((a) => ({
      id: a.ad_id, nome: a.ad_name, campanha: a.campaign_name,
      alcance: a.reach ?? null, impressoes: a.impressions, cliques: a.clicks,
    })),
  });
}
