#!/usr/bin/env node
/* Ajustes nas telas do app do aluno, rodado DEPOIS do pecas-sync:

     QT_PECAS_CHAVE=qtp_... node scripts/pecas-sync.mjs
     QT_PECAS_CHAVE=qtp_... node scripts/telas-ajustes.mjs

   1. Painel do aluno montado a partir das peças (barra, perfil, grade dos 4
      cards com foto, Amigos, Treinos do dia) sobre o fundo do app — a foto
      inteira pode vir com a janela "Baixe o app" por cima.
   2. Avatar ilustrado de menina no lugar das iniciais da aluna.
   3. Desenho de um personal no lugar da logo "A" do profissional, no
      cabeçalho de todas as telas do aluno que têm esse cabeçalho.

   A chave fica só na variável de ambiente; a página usa os webp gerados. */

import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const API = "https://querotreinar.com/api/pecas";
const CHAVE = process.env.QT_PECAS_CHAVE;
if (!CHAVE) { console.error("Defina QT_PECAS_CHAVE."); process.exit(1); }

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(raiz, "public/images/app");
const AV_ALUNA = path.join(raiz, "public/images/avatar-aluna.svg");
const AV_PERSONAL = path.join(raiz, "public/images/avatar-personal.svg");

const pedir = async (url, comChave = true) => {
  const r = await fetch(url, { headers: comChave ? { "x-chave-pecas": CHAVE } : {} });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r;
};
const json = async (url) => (await pedir(url)).json();
const bytes = async (url) => Buffer.from(await (await pedir(url, false)).arrayBuffer());

/* Cabeçalho do app do aluno (1170 px de largura, dpr 3): logo do
   profissional num quadrado arredondado de 108 px em (531, 30). */
const LOGO = { left: 531, top: 30, lado: 108 };

const personal = await sharp(AV_PERSONAL, { density: 600 }).resize(LOGO.lado, LOGO.lado).png().toBuffer();

/* A logo "A" é um quadrado verde: só troca onde ele existe. */
const temLogo = async (buf) => {
  const { data } = await sharp(buf).extract({ left: LOGO.left + 20, top: LOGO.top + 10, width: 8, height: 8 }).raw().toBuffer({ resolveWithObject: true });
  let verdes = 0;
  for (let i = 0; i < data.length; i += data.length / 64 | 0) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (g > 120 && g > r * 1.5 && g > b * 1.3) verdes++;
  }
  return verdes > 0;
};

const salvar = async (buf, nome) => {
  const info = await sharp(buf).resize({ width: 600 }).webp({ quality: 80 }).toFile(path.join(destino, `${nome}.webp`));
  console.log(`tela  ${nome}.webp`.padEnd(30), `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)}k`);
};

/* ---------- 1 e 2: painel montado + avatares ---------- */
const det = await json(`${API}/paginas/${encodeURIComponent("aluno-painel@celular")}`);
const dpr = det.pagina.viewport?.dpr || 3;
const porId = Object.fromEntries(det.pecas.map((p) => [p.id, p]));
const barra = det.pecas.find((p) => p.tipo === "barra" && p.caixa && p.caixa.y === 0);
const blocos = [
  barra,
  porId["aluno-painel.perfil"],
  porId["aluno-painel.atalhos"],
  porId["aluno-painel.atalho-amigos"],
  porId["aluno-painel.card-treinos-do-dia"],
].filter(Boolean);
const camadas = [];
for (const p of blocos) {
  camadas.push({ input: await bytes(p.png), left: Math.round(p.caixa.x * dpr), top: Math.round(p.caixa.y * dpr) });
}
// Avatar da aluna (recorta o selo do lápis, que fica por cima)
const av = det.pecas.find((p) => p.tipo === "avatar" && /avatar da aluna/i.test(p.nome || "")) ||
           det.pecas.filter((p) => p.tipo === "avatar").sort((a, b) => a.largura - b.largura)[0];
if (av) {
  const lado = Math.round(av.caixa.w * dpr), x = Math.round(av.caixa.x * dpr), y = Math.round(av.caixa.y * dpr);
  const selo = { cx: 263 - x, cy: 405 - y, r: 41 };
  const mascara = Buffer.from(`<svg width="${lado}" height="${lado}"><defs><mask id="m"><circle cx="${lado / 2}" cy="${lado / 2}" r="${lado / 2}" fill="#fff"/><circle cx="${selo.cx}" cy="${selo.cy}" r="${selo.r}" fill="#000"/></mask></defs><rect width="${lado}" height="${lado}" fill="#fff" mask="url(#m)"/></svg>`);
  const aluna = await sharp(await sharp(AV_ALUNA, { density: 600 }).resize(lado, lado).png().toBuffer())
    .composite([{ input: mascara, blend: "dest-in" }]).png().toBuffer();
  camadas.push({ input: aluna, left: x, top: y });
}
camadas.push({ input: personal, left: LOGO.left, top: LOGO.top });
const fundo = await sharp(await bytes(det.pagina.fundo.png)).resize(1170, 2532, { fit: "cover", position: "top" }).png().toBuffer();
await salvar(await sharp(fundo).composite(camadas).png().toBuffer(), "a-painel");

/* ---------- 3: logo do profissional nas demais telas do aluno ---------- */
const OUTRAS = {
  "aluno-execucao@celular": "a-execucao",
  "aluno-progresso@celular": "a-progresso",
  "aluno-evolucao@celular": "a-evolucao",
  "aluno-desafio@celular": "a-desafio",
  "aluno-correcao@celular": "a-correcao",
  "aluno-cardio@celular": "a-cardio",
  "aluno-post-treino@celular": "a-post-treino",
  "aluno-cobrancas@celular": "a-cobrancas",
  "aluno-ajuda@celular": "a-ajuda",
  "aluno-enviar-treino@celular": "a-enviar-treino",
  "aluno-desafios@celular": "a-desafios",
};
const { paginas } = await json(`${API}/paginas`);
for (const p of paginas) {
  const nome = OUTRAS[p.ref];
  if (!nome) continue;
  const foto = await bytes(p.foto);
  if (!(await temLogo(foto))) { console.log(`—     ${nome} sem a logo do profissional no topo`); continue; }
  await salvar(await sharp(foto).composite([{ input: personal, left: LOGO.left, top: LOGO.top }]).png().toBuffer(), nome);
}
console.log("\nOK — telas do aluno ajustadas.");

/* ---------- 4: Post de treino — o resultado (story e vídeo do cardio) ---------- */
// Prévia 9:16 do story do treino, com o desenho do personal no lugar da logo
const post = await json(`${API}/paginas/${encodeURIComponent("aluno-post-treino@celular")}`);
const prev = post.pecas.find((p) => p.id === "aluno-post-treino.preview");
if (prev) {
  const buf = await bytes(prev.png);
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  // acha o quadrado verde da logo (metade de baixo da prévia)
  let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
  for (let y = Math.floor(info.height * 0.55); y < info.height * 0.85; y++) {
    for (let x = Math.floor(info.width * 0.3); x < info.width * 0.7; x++) {
      const i = (y * info.width + x) * info.channels;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (g > 150 && g > r * 1.6 && g > b * 1.4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  let saida = buf;
  if (x1 > x0) {
    const lado = Math.max(x1 - x0, y1 - y0) + 4;
    const av = await sharp(AV_PERSONAL, { density: 600 }).resize(lado, lado).png().toBuffer();
    saida = await sharp(buf).composite([{ input: av, left: x0 - 2, top: y0 - 2 }]).png().toBuffer();
  }
  const info2 = await sharp(saida).resize({ width: 540 }).webp({ quality: 82 }).toFile(path.join(destino, "a-post-story.webp"));
  console.log("tela  a-post-story.webp".padEnd(30), `${info2.width}x${info2.height}`);
}
// Quadros do vídeo do cardio (maquete 3D do percurso)
const maq = await json(`${API}/paginas/${encodeURIComponent("maquete-cardio@celular")}`).catch(() => null);
if (maq) {
  const QUADROS = { "maquete-cardio.largada": "a-cardio-largada", "maquete-cardio.cidade": "a-cardio-cidade", "maquete-cardio.chegada": "a-cardio-chegada" };
  for (const [quadro, nome] of Object.entries(QUADROS)) {
    const pai = maq.pecas.find((p) => p.id === quadro);
    const foto = pai && maq.pecas.find((p) => p.tipo === "foto" && (p.pai === pai.id || maq.pecas.some((c) => c.id === p.pai && c.pai === pai.id)));
    if (!foto) { console.log(`—     ${nome} não encontrado`); continue; }
    const i = await sharp(await bytes(foto.png)).resize({ width: 420 }).webp({ quality: 82 }).toFile(path.join(destino, `${nome}.webp`));
    console.log(`tela  ${nome}.webp`.padEnd(30), `${i.width}x${i.height}`);
  }
}
