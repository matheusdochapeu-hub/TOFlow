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

## [2026-12-28 12:20] - Revisão e Correção Automática (/autofix)

### 🔍 Problemas Identificados & Causa Raiz
- **XSS armazenado em anexos**: upload aceitava image/* (incluindo SVG), guardava o MIME e abria blob na origem do app.
- **XSS por IDs em handlers inline**: IDs de agenda/paciente/entrada entravam em onclick/onchange sem escape de string JS.
- **PIN fraco**: hash SHA-256 simples de PIN de 6 dígitos; sem migração automática.
- **PII/erros**: e-mails pessoais em DEV_AUTHORIZED_EMAILS; erros internos devolvidos ao cliente.
- **Sem teste de migração**: contas com PinHash legado não tinham cobertura de login.

### 🛠️ Correções Implementadas
- Anexos: somente PDF/PNG/JPEG/WebP, validação de MIME + magic bytes no upload e antes de abrir/baixar; limite de 30 MB; aceitos restritos.
- IDs: helper escapeJsAttr e uso nos handlers inline de agenda, paciente, anexos, evoluções e financeiro.
- PIN: PBKDF2-HMAC-SHA256 com 12.000 iterações (configurável por FISIOFLOW_PIN_KDF_ITERATIONS), formato versionado e migração automática do SHA-256 legado no login.
- Removidos e-mails pessoais; painel dev continua protegido por hash privado.
- Erros internos agora são logados e o cliente recebe mensagem genérica; códigos de PIN continuam orientando o usuário.
- Service worker atualizado para toflow-v30; testes novos de segurança e migração.

### 🧪 Validação
- node --test test/*.test.js: **182 testes, 0 falhas**.
- Cobertura nova: anexos (PNG/PDF aceitos; SVG/HTML rejeitados), IDs escapados e migração de PinHash.

### 🧠 Regras & Decisões Aprendidas
- Nunca abrir anexo na mesma origem sem whitelist de tipo e magic bytes; nunca aceitar image/* em documentos clínicos.
- Novos PINs usam PBKDF2; manter verificação do hash legado até todos migrarem.
- Não devolver err.toString() ao cliente; logs privados com mensagem genérica.
- Pendências desta rodada: 2FA/TOTP, migração de dados do Drive do desenvolvedor e logging de segurança dedicado.


## [2026-12-28 14:35] - Logging de seguranca do PIN

- recordPinFailure_ registra ARGOS_PIN_FAIL com a chave hash do escopo e a contagem.
- assertPinNotLocked_ registra ARGOS_PIN_LOCKED quando o limite e atingido.
- Logs sao enviados ao console/Stackdriver do Apps Script sem e-mail nem PIN em texto claro.
- Alertas podem ser configurados no Google Cloud Logging filtrando por ARGOS_PIN_FAIL/ARGOS_PIN_LOCKED.
