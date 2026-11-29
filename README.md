# Identity & Config SecOps Lab (`appsec-devsecops-lab`)

Laboratório prático de **Application Security (AppSec), DevSecOps e Engenharia de IAM** em **TypeScript + Node.js**, projetado para exercitar controles reais de segurança no código, em dependências, em containers e em esteiras de **CI/CD (GitHub Actions)** através de Pull Requests auditáveis.

---

## Arquitetura do Projeto

Serviço HTTP enxuto simulando um backend corporativo de **Identidades e Configurações Administrativas**, construído com dependências mínimas para execução rápida local e em CI:

- **Runtime & Linguagem:** Node.js (`>= 22.18` / Node 24 LTS) com suporte nativo a TypeScript e `node:sqlite`
- **API HTTP:** Express (`POST /auth/login`, `GET /users`, `GET/PATCH /config/smtp`, `GET /health`)
- **Testes Funcionais:** Runner nativo `node:test` em banco em memória (`:memory:`) garantindo que nenhuma mitigação de segurança quebre contratos de negócio

```text
├── .github/workflows/     # Pipelines de CI e Security Quality Gates (SAST, SCA, Secrets, Container)
├── labs/                  # Roteiros práticos guiados por missão
│   └── aula-01-missoes.md # Fase 1: 5 missões reais de DevSecOps & AppSec
├── src/
│   ├── db.ts              # Schema e seed SQLite isolado
│   ├── app.ts             # Instância Express + tratamento padronizado de erros sem leak de stack
│   ├── server.ts          # Bootstrap HTTP
│   └── routes/            # Domínios: auth (/auth), users (/users) e config (/config/smtp)
├── test/
│   └── api.test.ts        # Suíte automatizada cobrindo fluxos funcionais e validações de entrada
└── Dockerfile             # Empacotamento de container para hardening e scan de imagem
```

---

## Roadmap Evolutivo do Laboratório (4 Fases)

| Fase | Foco Técnico | Principais Controles Praticados | Status |
| :---: | :--- | :--- | :---: |
| **Fase 1** | **DevSecOps & CI/CD Hardening** | Pinagem de Actions por SHA (anti-Supply Chain), **SAST (`Semgrep`)**, **Secret Scanning (`TruffleHog` com `fetch-depth: 0`)**, **SCA (`pnpm audit` em fases + `overrides`)**, hooks pré-commit e hardening de `Dockerfile` (`non-root`) | Em andamento |
| **Fase 2** | **Autenticação Segura & RBAC** | Migração de JWT exposto para sessão **BFF com cookies `httpOnly` + `Secure` + `SameSite`** (mitigação XSS/CSRF) e Guards granulares de menor privilégio (`OWASP A01`) em `/config/smtp` | Planejada |
| **Fase 3** | **Provisionamento IAM (`SCIM 2.0`)** | Endpoints padronizados `/scim/v2/Users`, ciclo de vida JML (*Joiner, Mover, Leaver*), *read-back verification* e detecção de alterações externas não autorizadas | Planejada |
| **Fase 4** | **Gestão Dinâmica de Segredos** | Integração com **HashiCorp Vault** (eliminação de segredos estáticos em `.env`, políticas de leitura mínima e trilha de auditoria) | Planejada |

---

## Trilha de Pull Requests — Fase 1 (DevSecOps & AppSec)

Consulte o guia completo em [`labs/aula-01-missoes.md`](./labs/aula-01-missoes.md) e acompanhe as execuções reais nas abas **Pull Requests** e **Actions**:

1. **Missão 1 (`ci-security.yml` & Supply Chain Hardening):** Criação da esteira de segurança com permissões mínimas (`contents: read`), actions pinadas por hash SHA completo e Quality Gate progressivo.
2. **Missão 2 (Remediação SAST — `Semgrep`):** Eliminação de *SQL Injection* via *prepared statements* parametrizados em `/users` e remoção de segredo de assinatura JWT hardcoded em `/auth/login`.
3. **Missão 3 (Remediação SCA — `pnpm audit` & `overrides`):** Atualização de pacotes com CVEs *Critical/High*, aplicação de `pnpm.overrides` em sub-dependências transitivas e promoção do gate *High* para bloqueante.
4. **Missão 4 (Resposta a Vazamento no Histórico Git — `TruffleHog`):** Tratamento de credencial sintética persistida no `git log` e automação de guarda pré-commit.
5. **Missão 5 (Container Hardening — `Docker` & `Trivy`):** Isolamento com `.dockerignore`, imagem enxuta Node LTS Alpine e execução como usuário não-privilegiado (`USER node`).

---

## Execução Local

```bash
# Instalar dependências
pnpm install

# Checagem estrita de tipos + suíte de testes funcionais
pnpm typecheck && pnpm test

# Subir servidor local (http://localhost:3000/health)
pnpm start
```
