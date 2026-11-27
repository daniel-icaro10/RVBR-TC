# RVBR

Painel de operações de empréstimo no cartão de crédito: simulação, cadastro de clientes, registro do cartão, repasse via PIX, tabela de taxas e comprovante.

Aplicação estática (HTML, CSS e JavaScript puro), sem etapa de build. Os dados ficam no `localStorage` do navegador.

## Estrutura

```
public/
  index.html          # landing page (/)
  admin/index.html    # sistema admin (/admin)
  assets/
    landing.css       # estilos da landing
    landing.js        # simulador e links de WhatsApp da landing
    style.css         # estilos do admin
    app.js            # lógica do admin
render.yaml           # configuração do Render (Static Site)
```

## Rodar localmente

- Landing: abra `public/index.html` no navegador.
- Admin: abra `public/admin/index.html` (e-mail `admin@rvbr.com.br`, qualquer senha).

## Ajustes da landing

No topo de `public/assets/landing.js`:
- `WHATSAPP`: número que recebe os contatos (DDI + DDD + número, só dígitos).
- `EMPRESA`: razão social e CNPJ exibidos no rodapé.
- `TAXAS` / `AJUSTE`: tabela usada no simulador (mantenha igual à do admin).

## Deploy no Render

**Opção 1 — Blueprint (usa o `render.yaml`)**
1. No Render: **New → Blueprint**.
2. Conecte este repositório e confirme. O serviço `rvbr` é criado como Static Site.

**Opção 2 — Static Site manual**
1. No Render: **New → Static Site** e conecte o repositório.
2. Build Command: deixe em branco (ou `echo ok`).
3. Publish Directory: `public`.

Ao alterar `style.css` ou `app.js`, aumente o `?v=` nas tags de `public/index.html` para forçar a atualização do cache.
