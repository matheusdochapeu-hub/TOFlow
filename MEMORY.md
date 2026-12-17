# Memória Persistente do Projeto — TOFlow (`TOFlow`)

Este documento registra a arquitetura, identidade visual e decisões técnicas da plataforma multi-tenant **TOFlow** para Terapeutas Ocupacionais.

---

## 📌 Identificação e Tecnologias
- **Repositório:** `https://github.com/matheusdochapeu-hub/TOFlow` (Branch: `main`)
- **Origem:** Aplicativo gêmeo do `../fisioflow`, adaptado com tema **azul clínico (`#1D6FA5`)** e terminologia de **Terapia Ocupacional (COFFITO/CREFITO)**.
- **PWA & Front-End:** SPA em HTML5/Vanilla JavaScript + CSS moderno (`tf_*` / `toflow_*` isolados no `localStorage`).
- **Back-End / API:** Google Apps Script (`Code.gs`) multi-tenant com pasta dedicada `TOFlow - Planilhas de Usuários`.
- **Service Worker:** `toflow-v3` (`sw.js`).
- **Suíte de Testes:** `node --test test/*.test.js` (140 testes, 100% aprovados).
- **Onboarding & Acesso (`v3`):**
  - Cartão **"Baixar app no celular"** (`#setupInstallBanner` / `#setupInstallBtn` / `openInstallInstructionsModal`) na tela inicial com ícone de celular + download e instruções para Android/iPhone.
  - **PIN de acesso fixado em exatamente 6 números (`/^\d{6}$/`)** no front-end e em `Code.gs`.
  - Fluxo completo **"Esqueci minha senha"** via e-mail cadastrado (`request_pin_reset` + `confirm_pin_reset` com código de 6 dígitos enviado por `MailApp.sendEmail`, validade de 15 min, cooldown de 60s, resposta anti-enumeração e uso único).

---

## 🔒 Segurança e LGPD Aplicadas
- Token `usuarioId` gerado com entropia criptográfica (`Utilities.getUuid()` no servidor e `crypto.getRandomValues` no cliente).
- Bloqueio de fallback para `masterSs` em requisições sem `usuarioId`.
- Rate limit contra força bruta de PIN (5 tentativas / 15 minutos via `CacheService`).
- Sanitização anti-Formula Injection no Google Sheets (`sanitizeSpreadsheetCell_`).
- Exclusão/desvinculação de conta LGPD (`delete_account`) com confirmação de PIN e opção de enviar a planilha para a lixeira.
- CSP (`Content-Security-Policy`) e cabeçalhos de segurança em `_headers` e `<meta>`.
