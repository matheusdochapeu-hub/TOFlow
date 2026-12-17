# Memória Persistente do Projeto — TOFlow (`TOFlow`)

Este documento registra a arquitetura, identidade visual e decisões técnicas da plataforma multi-tenant **TOFlow** para Terapeutas Ocupacionais.

---

## 📌 Identificação e Tecnologias
- **Repositório:** `https://github.com/matheusdochapeu-hub/TOFlow` (Branch: `main`)
- **Origem:** Aplicativo gêmeo do `../fisioflow`, adaptado com tema **azul clínico (`#1D6FA5`)** e terminologia de **Terapia Ocupacional (COFFITO/CREFITO)**.
- **PWA & Front-End:** SPA em HTML5/Vanilla JavaScript + CSS moderno (`tf_*` / `toflow_*` isolados no `localStorage`).
- **Back-End / API:** Google Apps Script (`Code.gs`) multi-tenant com pasta dedicada `TOFlow - Planilhas de Usuários`.
- **Service Worker:** `toflow-v1` (`sw.js`).
- **Suíte de Testes:** `node --test test/*.test.js` (137 testes, 100% aprovados).

---

## 🔒 Segurança e LGPD Aplicadas
- Token `usuarioId` gerado com entropia criptográfica (`Utilities.getUuid()` no servidor e `crypto.getRandomValues` no cliente).
- Bloqueio de fallback para `masterSs` em requisições sem `usuarioId`.
- Rate limit contra força bruta de PIN (5 tentativas / 15 minutos via `CacheService`).
- Sanitização anti-Formula Injection no Google Sheets (`sanitizeSpreadsheetCell_`).
- Exclusão/desvinculação de conta LGPD (`delete_account`) com confirmação de PIN e opção de enviar a planilha para a lixeira.
- CSP (`Content-Security-Policy`) e cabeçalhos de segurança em `_headers` e `<meta>`.
