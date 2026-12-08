# Portfólio — Luiz Gustavo de Oliveira

Site portfólio interativo em **Vite + Vanilla JS + WebGL + Lenis**, desenvolvido com estética dark editorial (tons cobre/âmbar), diagramas isométricos em SVG e transições suaves guiadas por scroll.

## Destaques

- **Entrada interativa na caixa `LG`:** animação de mergulho em túnel isométrico/hexagonal com som ASMR sintetizado em estéreo (Web Audio API) que desbloqueia o áudio do navegador.
- **Palco WebGL procedural:** shader GLSL em tempo real simulando fibras verticais cobre/âmbar com transição suave para névoa no scroll e fallback em Canvas2D.
- **Scroll suave & paralaxe:** integração com [Lenis](https://lenis.darkroom.engineering/), linha do tempo *pinned* com régua vertical interativa (`#trajetoria`) e separação de cubos isométricos no scroll.
- **Projetos, Stack & Perfil:** cards com diagramas 3D dos projetos, hub orbital com 8 núcleos técnicos, inventário completo de habilidades (`Pleno` e `Júnior`), formação/certificações e acordeão interativo.
- **Seção final com vídeo & áudio:** suporte a vídeo de fundo animado em `#contato` com *fade-in/fade-out* de áudio, controle flutuante de volume/play e fallback gracioso em gradiente cobre.
- **Formulário de contato funcional:** modal **Falar comigo** com envio via FormSubmit (`FormData`) ou Web3Forms opcional, validação inline, *honeypot* anti-spam e atalhos diretos (WhatsApp, LinkedIn, GitHub, Instagram, Lattes e cópia de e-mail).

## Rodando localmente

```bash
npm install
npm run dev
```

Build de produção e pré-visualização:

```bash
npm run build
npm run preview
```

## Deploy na Vercel

1. Conecte este repositório em [vercel.com](https://vercel.com) (o arquivo `vercel.json` já configura `framework: vite`, cache de assets e headers de segurança).
2. *(Opcional)* Adicione as variáveis de ambiente (veja `.env.example`):
   - `VITE_BG_VIDEO_URL`: URL pública do vídeo `.mp4` de fundo (ex.: **Vercel Blob**, **Cloudflare R2** ou **Cloudinary**), caso não queira versionar um arquivo grande no Git. Alternativamente, comprima o vídeo para `< 40 MB` (*H.264 / faststart*) e salve em `public/assets/1207.mp4`.
   - `RESEND_API_KEY` *(recomendada)* ou `WEB3FORMS_KEY`: chave gratuita do [Resend](https://resend.com/) ou [Web3Forms](https://web3forms.com/) usada no servidor (`/api/contact`, zero CORS e sem expor chave no navegador). Se ambas estiverem vazias, `/api/contact` usa **FormSubmit** *server-to-server*.
3. Publique (`Deploy`). Se usar FormSubmit, faça um primeiro envio de teste no site publicado e clique em **Activate Form** no e-mail enviado para `ogusta321@gmail.com`.

## Contato

- **E-mail:** `ogusta321@gmail.com`
- **LinkedIn:** [luiz-gustavo-de-oliveira](https://www.linkedin.com/in/luiz-gustavo-de-oliveira-abab43259)
- **GitHub:** [lg-devhub](https://github.com/lg-devhub)
- **Lattes:** [CNPq](https://busca-cv-lattes.cnpq.br/curriculo/5183767995308098)
- **Instagram:** [@acc.gustavo](https://www.instagram.com/acc.gustavo)
