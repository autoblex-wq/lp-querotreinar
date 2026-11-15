# Deploy: lp.querotreinar.com

A landing page roda no **Coolify**, instalado no VPS da Hostinger. O deploy é
**automático**: todo push na branch `main` do GitHub gera uma versão nova do site.

## Como publicar uma mudança

```bash
git add <arquivos>
git commit -m "Descrição da mudança"
git push origin HEAD:main
```

Pronto. O Coolify percebe o push, faz o build e troca o container. Leva **uns 7
minutos** até a versão nova entrar no ar.

> A branch local deste projeto se chama `quero-treinar` e acompanha a `origin/main`,
> por isso o push é `HEAD:main`.

### Conferir se entrou no ar
- Abra https://lp.querotreinar.com (recarregue sem cache se ainda mostrar a versão anterior).
- Ou acompanhe pelo painel do Coolify (porta `8000` do VPS): em **Deployments**
  aparece o commit sendo publicado e o log do build.

### Arquivos estáticos (vídeos, imagens, CSS)
O navegador guarda em cache o que está em `public/`. Ao **trocar o conteúdo** de
um arquivo mantendo o mesmo nome, mude o `?v=` na referência, em `public/lp.html`
por exemplo:

```html
<link rel="stylesheet" href="assets/lp.css?v=34"/>
clip: "assets/world/hero.mp4?v=2"
```

Sem isso, quem já visitou o site continua vendo a versão antiga.

## Como está montado

| Peça | O que faz |
|------|-----------|
| **GitHub** (`autoblex-wq/lp-querotreinar`, branch `main`) | Fonte do deploy |
| **Coolify** | Faz o build com **Nixpacks** (Node 22) e roda o app na porta `3000` |
| **Traefik** (`coolify-proxy`) | Recebe `lp.querotreinar.com`, cuida do HTTPS e repassa para o app |
| **Next.js** | Serve `public/`. A raiz `/` é reescrita para `public/lp.html` (ver `next.config.ts`) |

A página que o visitante vê é o HTML estático **`public/lp.html`**, junto com
`public/aluno.html` e o que está em `public/assets/` e `public/videos/`. Os
componentes React em `src/` não aparecem na raiz.

### DNS
Registro **A** `lp` → IP do VPS, no hPanel da Hostinger (Domínios → querotreinar.com → DNS).
O certificado HTTPS é emitido e renovado sozinho pelo Coolify/Traefik.

## Se o deploy não rodar sozinho
1. No painel do Coolify, abra a aplicação da LP e clique em **Redeploy**.
2. Se falhar, veja o log do build na aba **Deployments**.
3. Confira em **Configuration → Git Source** se a branch ainda é `main` e se o
   auto-deploy (webhook do GitHub) está ligado.

## Método antigo (não usar)
Antes do Coolify o site rodava com **PM2 + Nginx** na pasta `/var/www/lp-querotreinar`.
Esse caminho está **desativado**: o Nginx do VPS fica parado (o Traefik ocupa as
portas 80/443) e aquela pasta está parada num commit antigo. Rodar `git pull` ou
`pm2` lá **não atualiza o site**.

Os arquivos daquela época continuam no repositório e o Coolify não usa nenhum deles:
`ecosystem.config.js`, `deploy/nginx-lp.conf`, `Dockerfile` e o script `build:standalone`.

## Dicas
- **Vídeos pesados:** os vídeos somam dezenas de MB. Se o carregamento ficar lento,
  dá para mover para um CDN ou serviço de vídeo (Cloudflare Stream, Bunny etc.).
- **Vídeo de entrada (rolagem):** `public/assets/world/hero.mp4` (desktop, 1920×1080)
  e `hero-mobile.mp4` (celular, 720×1280). Eles avançam com a rolagem, então precisam
  de quadro-chave curto para não travar. Ao trocar, exporte assim:
  ```bash
  ffmpeg -i ORIGINAL.mp4 -an -vf "scale=1920:1080,fps=24,format=yuv420p" \
    -c:v libx264 -preset slow -crf 23 -g 6 -keyint_min 6 -sc_threshold 0 \
    -movflags +faststart public/assets/world/hero.mp4
  ```
  (Para o celular, use `scale=720:1280`.) Depois suba o `?v=` em `lp.html`.
