# TOFlow 💙

> **Aplicativo PWA completo de gestão clínica, prontuários COFFITO/CREFITO, agenda e controle financeiro para Terapeutas Ocupacionais.**

[![Licença MIT](https://img.shields.io/badge/licença-MIT-blue.svg)](LICENSE)
[![PWA Ready](https://img.shields.io/badge/PWA-Instalável%20%26%20Offline-0D9488.svg)](https://developer.mozilla.org/pt-BR/docs/Web/Progressive_web_apps)
[![Google Apps Script](https://img.shields.io/badge/Backend-Google%20Apps%20Script-1D6FA5.svg)](https://developers.google.com/apps-script)
[![Testes Automatizados](https://img.shields.io/badge/Testes-100%25%20Aprovados-success.svg)](test/)

---

## 💡 Sobre o TOFlow

O **TOFlow** é um aplicativo gêmeo do **FisioFlow**, desenvolvido especialmente com identidade visual **azul** e terminologia clínica adaptada para **Terapeutas Ocupacionais** (atendimento domiciliar, clínico e escolar).

Todos os dados ficam armazenados de forma **gratuita, isolada e privada** na própria planilha do Google Sheets de cada profissional via Google Apps Script (`Code.gs`), seguindo princípios de **Privacy by Design** e conformidade com a **LGPD (Lei nº 13.709/2018)** e o **Código de Ética (COFFITO/CREFITO)**.

---

## 🔒 Segurança e LGPD

- **Isolamento Multi-Tenant:** Cada terapeuta ocupacional recebe sua própria planilha na pasta `TOFlow - Planilhas de Usuários`, acessada exclusivamente pelo token opaco criptográfico `usuarioId` (`Utilities.getUuid()` / `crypto.getRandomValues`) + **PIN de acesso** (hash SHA-256).
- **Proteção contra Brute Force & IDOR:** Bloqueio automático temporário após 5 tentativas incorretas de PIN (`CacheService`), bloqueio estrito de leitura sem token (`masterSs` nunca é exposto) e proteção contra injeção de fórmulas (`=`, `@`, `+func`) no Google Sheets.
- **Cabeçalhos e CSP:** `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` e `Referrer-Policy: strict-origin-when-cross-origin`.
- **Direitos do Titular (LGPD Art. 18):** Aceite explícito no cadastro, exportação completa em JSON/CSV, botão de limpeza local de dispositivo compartilhado e exclusão/desvinculação de conta (`delete_account`).

---

## 🚀 Como Implantar o Backend Próprio (`Code.gs`)

1. Crie uma planilha mestre no Google Sheets (ex.: `TOFlow MASTER`) e abra **Extensões > Apps Script**.
2. Cole o conteúdo de [`Code.gs`](Code.gs), salve e clique em **Implantar > Nova implantação > App da Web** (`Executar como: Eu`, `Quem pode acessar: Qualquer pessoa`).
3. Copie a URL `/exec` gerada e defina em `DEFAULT_CENTRAL_SCRIPT_URL` no [`atendimentos.html`](atendimentos.html) (ou informe em **Configurações avançadas** na tela inicial).

---

## 💻 Testes Locais

```powershell
node --test test/*.test.js
```
