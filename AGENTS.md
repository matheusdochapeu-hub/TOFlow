# AGENTS.md — TOFlow

> Contexto para agentes de IA. Escopo: **esta pasta**.

## O que é

PWA de gestão clínica para **Terapeutas Ocupacionais** (gêmeo do `../fisioflow`, com identidade visual **azul** e terminologia de Terapia Ocupacional / COFFITO-CREFITO): pacientes, prontuários, agenda/check-in, evoluções com sinais vitais, financeiro com recibos e PDFs.

**Este é um produto multi-tenant para Terapeutas Ocupacionais.** Ele **não** é a versão privada da Scarlet (`../matheus-app-fisioterapia`), que deve permanecer totalmente isolada.

## Stack

- PWA em HTML/CSS/vanilla JS (SPA), mobile-first, tema azul clínico (`#1D6FA5`).
- Backend: Google Apps Script (`Code.gs`) + Google Sheets, **multi-tenant**.
- Sem frameworks e sem build.

## Rodar localmente

```powershell
python -m http.server 8000   # e abrir http://localhost:8000
```

## Testes

```powershell
node --test test/*.test.js   # suíte completa (helpers, pós-ações, provisionamento e segurança)
```

## Deploy

- Repositório oficial: <https://github.com/matheusdochapeu-hub/TOFlow>
- GitHub Pages a partir da `main`: <https://matheusdochapeu-hub.github.io/TOFlow/>
- CI em `.github/workflows/ci.yml`: roda a suíte de testes em todo push/PR.

## Arquivos-chave

| Arquivo | Papel |
|---|---|
| `atendimentos.html` | SPA completa do aplicativo (4 abas: Agenda, Pacientes, Evoluções e Financeiro) |
| `index.html` | Página de entrada/redirecionamento PWA para `atendimentos.html` |
| `Code.gs` | Backend Apps Script multi-tenant (provisionamento, pasta dedicada `TOFlow - Planilhas de Usuários`, anti-IDOR, PIN com rate-limit, sanitização e exclusão LGPD) |
| `sw.js` | Service Worker (`toflow-vN`) |
| `MEMORY.md` | Histórico e decisões do projeto |

## Regras críticas

1. **Nunca apontar o TOFlow para a planilha da Scarlet (`../matheus-app-fisioterapia`) ou do FisioFlow (`../fisioflow`).**
2. **Isolamento multi-tenant, anti-IDOR e PIN:** leituras (`doGet` / `calendar_feed`) e escritas normais aceitam apenas o token opaco `usuarioId` (nunca consulta por e-mail e nunca faz fallback para `masterSs`).
3. **Regra do check-in:** ao confirmar um atendimento, o agendamento é marcado como realizado e lançado no financeiro sem duplicidade.
4. **Sinais vitais (SpO2) e observações nunca podem ser sobrescritos** por uma resposta da planilha com campos vazios (`tf_evo_vitals_cache`).
5. Ao subir assets, **incrementar `CACHE_VERSION`** no `sw.js`.
6. Dados de pacientes são dados sensíveis de saúde (LGPD Art. 11): nunca usar dados reais em testes, fixtures ou screenshots.

## Vizinhança (ecossistema)

- `../fisioflow` — aplicativo gêmeo para fisioterapeutas (tema terracota).
- `../matheus-app-fisioterapia` — versão privada da Scarlet (isolada).
