# RVBR

Painel de operações de empréstimo no cartão de crédito: simulação, cadastro de clientes, registro do cartão, repasse via PIX, tabela de taxas e comprovante.

Aplicação estática (HTML, CSS e JavaScript puro), sem etapa de build. Os dados ficam no `localStorage` do navegador.

## Estrutura

```
public/
  index.html
  assets/
    style.css
    app.js
render.yaml   # configuração do Render (Static Site)
```

## Rodar localmente

Abra `public/index.html` no navegador. Login: `admin@rvbr.com.br` (ambiente de demonstração, qualquer senha).

## Deploy no Render

**Opção 1 — Blueprint (usa o `render.yaml`)**
1. No Render: **New → Blueprint**.
2. Conecte este repositório e confirme. O serviço `rvbr` é criado como Static Site.

**Opção 2 — Static Site manual**
1. No Render: **New → Static Site** e conecte o repositório.
2. Build Command: deixe em branco (ou `echo ok`).
3. Publish Directory: `public`.

Ao alterar `style.css` ou `app.js`, aumente o `?v=` nas tags de `public/index.html` para forçar a atualização do cache.
