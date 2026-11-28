#!/usr/bin/env node
/* Baixa telas e figurinhas reais do app Quero Treinar (conta de demonstração)
   pela API de peças e salva em public/images/app/ como webp leve.

   Uso:
     QT_PECAS_CHAVE=qtp_... node scripts/pecas-sync.mjs

   A chave é só de leitura e NUNCA vai para o navegador nem para o git: este
   script roda na sua máquina, e a página usa apenas os arquivos gerados.
   Rode de novo sempre que as telas do app mudarem e faça commit das imagens. */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const API = "https://querotreinar.com/api/pecas";
const CHAVE = process.env.QT_PECAS_CHAVE;
if (!CHAVE) {
  console.error("Defina QT_PECAS_CHAVE com a chave de leitura das peças.");
  process.exit(1);
}

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(raiz, "public/images/app");

/* Telas inteiras. largura = largura final do webp. */
const TELAS = [
  // Painel do profissional (computador, 2880x1800)
  { ref: "personal-painel@computador", nome: "p-inicio", largura: 1600 },
  { ref: "personal-alunos@computador", nome: "p-alunos", largura: 1600 },
  { ref: "personal-aluno@computador", nome: "p-aluno", largura: 1600 },
  { ref: "personal-montador@computador", nome: "p-montador", largura: 1600 },
  { ref: "personal-treinos@computador", nome: "p-treinos", largura: 1600 },
  { ref: "personal-financeiro@computador", nome: "p-financeiro", largura: 1600 },
  { ref: "personal-marca@computador", nome: "p-marca", largura: 1600 },
  { ref: "personal-agenda@computador", nome: "p-agenda", largura: 1600 },
  { ref: "personal-ajuda@computador", nome: "p-ajuda", largura: 1600 },
  // App do aluno (celular, 1170x2532)
  { ref: "aluno-painel@celular", nome: "a-painel", largura: 600 },
  { ref: "aluno-execucao@celular", nome: "a-execucao", largura: 600 },
  { ref: "aluno-progresso@celular", nome: "a-progresso", largura: 600 },
  { ref: "aluno-evolucao@celular", nome: "a-evolucao", largura: 600 },
  { ref: "aluno-desafio@celular", nome: "a-desafio", largura: 600 },
  { ref: "aluno-correcao@celular", nome: "a-correcao", largura: 600 },
  { ref: "aluno-cardio@celular", nome: "a-cardio", largura: 600 },
  { ref: "aluno-post-treino@celular", nome: "a-post-treino", largura: 600 },
  { ref: "aluno-cobrancas@celular", nome: "a-cobrancas", largura: 600 },
  { ref: "aluno-ajuda@celular", nome: "a-ajuda", largura: 600 },
  { ref: "aluno-enviar-treino@celular", nome: "a-enviar-treino", largura: 600 },
  { ref: "aluno-desafios@celular", nome: "a-desafios", largura: 600 },
];

/* Figurinhas 3D (fundo transparente), pelo nome da peça na página. */
const FIGURINHAS = {
  "aluno-painel@celular": {
    "Selo Treinos do Dia": "f-treinos-do-dia",
    "Selo Correção": "f-correcao",
    "Selo Post de Treino": "f-post-de-treino",
    "Selo Desafios": "f-desafios",
    "Selo Cobranças": "f-cobrancas",
    "Selo Biblioteca": "f-biblioteca",
    "Selo Suporte": "f-suporte",
    "Selo Profissionais": "f-profissionais",
    "Figurinha de agendar Aula": "f-agenda",
  },
  "aluno-ajuda@celular": { "Figurinha ilustrativa de ajuda": "f-ajuda" },
};

const pedir = async (url, comChave = true) => {
  const r = await fetch(url, { headers: comChave ? { "x-chave-pecas": CHAVE } : {} });
  if (!r.ok) throw new Error(`${r.status} em ${url.replace(CHAVE, "***")}`);
  return r;
};
const json = async (url) => (await pedir(url)).json();
const bytes = async (url) => Buffer.from(await (await pedir(url, false)).arrayBuffer());

await mkdir(destino, { recursive: true });
const { paginas } = await json(`${API}/paginas`);
const porRef = Object.fromEntries(paginas.map((p) => [p.ref, p]));
const manifesto = { geradoEm: new Date().toISOString(), telas: {}, figurinhas: {} };

for (const t of TELAS) {
  const p = porRef[t.ref];
  if (!p) { console.warn(`! página não encontrada: ${t.ref}`); continue; }
  const arq = `${t.nome}.webp`;
  const info = await sharp(await bytes(p.foto))
    .resize({ width: t.largura, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(path.join(destino, arq));
  manifesto.telas[t.nome] = { ref: t.ref, titulo: p.titulo, atualizadaEm: p.atualizadaEm, arquivo: arq, largura: info.width, altura: info.height };
  console.log(`tela  ${arq.padEnd(22)} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)}k`);
}

for (const [ref, nomes] of Object.entries(FIGURINHAS)) {
  const { pecas } = await json(`${API}/paginas/${encodeURIComponent(ref)}?tipos=figurinha`);
  for (const [nomePeca, nome] of Object.entries(nomes)) {
    const peca = pecas.find((x) => (x.nome || "").trim() === nomePeca);
    if (!peca) { console.warn(`! figurinha não encontrada: ${nomePeca} (${ref})`); continue; }
    const arq = `${nome}.webp`;
    const info = await sharp(await bytes(peca.png))
      .resize({ width: 240, withoutEnlargement: true })
      .webp({ quality: 85, alphaQuality: 90 })
      .toFile(path.join(destino, arq));
    manifesto.figurinhas[nome] = { ref, peca: nomePeca, arquivo: arq };
    console.log(`fig   ${arq.padEnd(22)} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)}k`);
  }
}

/* App do relógio (categoria "relogio"): a tela pura de cada modelo, sem a
   moldura — a moldura é desenhada no CSS da página, igual nos três modelos.
   Peças estáveis: relogio-<modelo>.<inicio|serie|descanso|lista|cardio>.
   Quando o modelo não traz a peça "Tela…" separada (Xiaomi), recorta o
   círculo da tela de dentro do relógio inteiro. */
const RELOGIOS = ["apple", "android", "xiaomi"];
const TELAS_RELOGIO = { inicio: "inicio", serie: "serie", descanso: "descanso", lista: "exercicios", cardio: "cardio" };
manifesto.relogio = {};

const recortarTelaRedonda = async (buf) => {
  const img = sharp(buf);
  const { data, info } = await img.clone().raw().ensureAlpha().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  const opaco = (x, y) => data[(y * W + x) * C + 3] > 250;
  const cx = Math.floor(W / 2) - 20;
  let topo = -1, base = -1;
  for (let y = 0; y < H; y++) if (opaco(cx, y)) { if (topo < 0) topo = y; base = y; }
  const cy = Math.round((topo + base) / 2);
  let esq = 0;
  while (esq < W && !opaco(esq, cy)) esq++;
  const borda = Math.round((base - topo + 1) * 0.034); // aro do relógio (21 px a 3x)
  const lado = base - topo + 1 - borda * 2;
  const mascara = Buffer.from(`<svg width="${lado}" height="${lado}"><circle cx="${lado / 2}" cy="${lado / 2}" r="${lado / 2}"/></svg>`);
  return sharp(await img.extract({ left: esq + borda, top: topo + borda, width: lado, height: lado }).png().toBuffer())
    .composite([{ input: mascara, blend: "dest-in" }])
    .png()
    .toBuffer();
};

for (const modelo of RELOGIOS) {
  const ref = `relogio-${modelo}@celular`;
  if (!porRef[ref]) { console.warn(`! página não encontrada: ${ref}`); continue; }
  const { pecas } = await json(`${API}/paginas/${encodeURIComponent(ref)}`);
  const porId = Object.fromEntries(pecas.map((x) => [x.id, x]));
  const desce = (x, raiz) => { for (let p = x; p; p = porId[p.pai]) if (p.pai === raiz) return true; return false; };
  manifesto.relogio[modelo] = {};
  /* A tela pura nem sempre vem separada em todos os estados. Quando vem em
     algum, guarda onde ela fica dentro do relógio (a moldura é a mesma nos
     cinco estados) para recortar os outros no mesmo lugar. Usa a mais
     interna (a menor), que é a tela sem aro. */
  const telaDe = (rel) => pecas.filter((x) => /^Tela/.test(x.nome || "") && desce(x, rel.id))
    .sort((a, b) => a.largura - b.largura)[0];
  let molde = null;
  for (const chave of Object.keys(TELAS_RELOGIO)) {
    const rel = porId[`relogio-${modelo}.${chave}`];
    const t = rel && telaDe(rel);
    if (t && t.caixa && rel.caixa) {
      const k = rel.largura / rel.caixa.w; // px por px CSS na peça
      molde = {
        left: Math.round((t.caixa.x - rel.caixa.x) * k), top: Math.round((t.caixa.y - rel.caixa.y) * k),
        width: t.largura, height: t.altura, redondo: Math.abs(t.largura - t.altura) < 4,
      };
      break;
    }
  }
  for (const [chave, nome] of Object.entries(TELAS_RELOGIO)) {
    const relogio = porId[`relogio-${modelo}.${chave}`];
    if (!relogio) { console.warn(`! peça não encontrada: relogio-${modelo}.${chave}`); continue; }
    const tela = telaDe(relogio);
    let buf = await bytes((tela || relogio).png);
    if (!tela && molde) {
      const meta = await sharp(buf).metadata();
      const w = Math.min(molde.width, meta.width - molde.left), h = Math.min(molde.height, meta.height - molde.top);
      buf = await sharp(buf).extract({ left: molde.left, top: molde.top, width: w, height: h }).png().toBuffer();
      if (molde.redondo) {
        const m = Buffer.from(`<svg width="${w}" height="${h}"><circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) / 2}"/></svg>`);
        buf = await sharp(buf).composite([{ input: m, blend: "dest-in" }]).png().toBuffer();
      }
    } else if (!tela) buf = await recortarTelaRedonda(buf);
    const arq = `w-${modelo}-${nome}.webp`;
    const info = await sharp(buf)
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 86, alphaQuality: 90 })
      .toFile(path.join(destino, arq));
    manifesto.relogio[modelo][nome] = { peca: relogio.id, arquivo: arq, largura: info.width, altura: info.height, recortada: !tela };
    console.log(`relog ${arq.padEnd(22)} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)}k${tela ? "" : " (recortada)"}`);
  }
}

await writeFile(path.join(destino, "manifesto.json"), JSON.stringify(manifesto, null, 2) + "\n");
console.log(`\nOK — ${Object.keys(manifesto.telas).length} telas, ${Object.keys(manifesto.figurinhas).length} figurinhas e ${Object.values(manifesto.relogio).reduce((n, m) => n + Object.keys(m).length, 0)} telas de relógio em public/images/app/`);
