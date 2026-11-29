# Guia de Missões — Fase 1: DevSecOps & Segurança no Código (AppSec)

Este repositório na branch `main` começa **propositalmente vulnerável** em 5 frentes clássicas de **Application Security & DevSecOps** em ambientes corporativos.

> **Dinâmica recomendada:** Em vez de corrigir tudo em um único commit direto na `main`, abra uma branch por missão e envie **Pull Requests individuais**. Assim, a aba **Actions** documenta tanto a detecção inicial (checks vermelhos) quanto cada remediação validada (checks verdes).

---

## Pré-requisito Rápido: Rodando os Scanners Localmente

Você pode validar tudo no **GitHub Actions** a cada `git push` ou rodar os scanners localmente via **Docker** (sem instalar nada na máquina) ou **Homebrew**:

```bash
# Opção A — Usando Docker:
# 1. SAST (Semgrep: regras públicas + regra customizada para node:sqlite)
docker run --rm -v "${PWD}:/src" semgrep/semgrep \
  semgrep scan --config=p/typescript --config=p/nodejs --config=p/secrets --config=.semgrep.yml --error

# 2. Secret Scanning no histórico Git inteiro (TruffleHog)
docker run --rm -v "${PWD}:/pwd" trufflesecurity/trufflehog:latest \
  git file:///pwd --results=verified,unknown --fail

# 3. Container & IaC Scanning (Trivy)
docker run --rm -v "${PWD}:/repo" -w /repo aquasec/trivy:latest config .

# Opção B — Instalação nativa no macOS via Homebrew:
# brew install semgrep trufflehog trivy
```

Para validar que os contratos de negócio continuam íntegros após cada refatoração:
```bash
pnpm typecheck && pnpm test
```

---

## Missão 1 — Construir a Esteira DevSecOps Blindada (`PR #1`)

- **Branch sugerida:** `chore/ci-security-pipeline`
- **Título do PR:** `chore(ci): add hardened ci-security workflow with SHA-pinned actions`

### O Cenário Real
O arquivo `.github/workflows/ci.yml` atual usa `actions/checkout@v4` (tag mutável vulnerável a **Ataque de Supply Chain**), não restringe permissões do `GITHUB_TOKEN`, mantém credenciais salvas no disco após o checkout e **não executa verificações de segurança**.

### O Que Implementar
1. **Obtenha o Hash SHA completo (40 caracteres)** das actions utilizadas:
   ```bash
   gh api repos/actions/checkout/commits/v4 --jq '.sha'
   gh api repos/pnpm/action-setup/commits/v4 --jq '.sha'
   gh api repos/actions/setup-node/commits/v4 --jq '.sha'
   gh api repos/trufflesecurity/trufflehog/commits/main --jq '.sha'
   ```
2. **Endureça o `.github/workflows/ci.yml` existente:**
   - Adicione `permissions: contents: read` no topo do workflow.
   - Substitua `@v4` pelo hash SHA completo com comentário da versão (`# v4`) e adicione `persist-credentials: false` no `actions/checkout` (mantenha `pnpm/action-setup` sem `with: version:` para respeitar o `packageManager` do `package.json`).
3. **Crie `.github/workflows/ci-security.yml`** disparando em `pull_request` (para `main`) e `workflow_dispatch`, com `permissions: contents: read` e **3 jobs paralelos**:
   - **`dependencies` (SCA):** Checkout seguro, setup de pnpm/Node e dois passos:
     1. `pnpm audit --audit-level critical` *(bloqueante)*
     2. `pnpm audit --audit-level high` com `continue-on-error: true` *(Quality Gate progressivo: visibilidade imediata sobre o passivo High sem paralisar entregas no Dia 1).*
   - **`secrets` (TruffleHog):** Checkout com `fetch-depth: 0` (para trazer todo o histórico Git, não apenas o commit raso). **Atenção:** na action `trufflesecurity/trufflehog`, passe `base: ""` e `head: ${{ github.head_ref || github.ref_name }}` com `extra_args: --results=verified,unknown` (ou rode o container `trufflesecurity/trufflehog` com `trufflehog git file://. --results=verified,unknown --fail`), pois em eventos `pull_request` o padrão sem `base: ""` analisa apenas os commits novos da PR e ignoraria vazamentos herdados na `main`!
   - **`sast` (Semgrep):** Container `semgrep/semgrep` executando `semgrep scan --config=p/typescript --config=p/nodejs --config=p/secrets --config=.semgrep.yml --error`.

### Critério de Aceite da Missão 1
Abra o **PR #1** no GitHub. Nesta etapa inicial, **o esperado é que os 3 jobs de `Security Scan` falhem (vermelho)**, comprovando a detecção de:
- A CVE `critical` no `pnpm audit`;
- A string de conexão `Postgres` escondida no histórico Git pelo `TruffleHog`;
- As falhas de código em `auth.ts` e `users.ts` pelo `Semgrep`.

Após confirmar a detecção nos logs do GitHub Actions, realize o merge do PR #1 para iniciar as remediações.

---

## Missão 2 — Corrigir Falhas de Código / SAST sem Quebrar a API (`PR #2`)

- **Branch sugerida:** `fix/sast-sqli-and-jwt-secret`
- **Título do PR:** `fix(appsec): parameterize user search SQL and externalize JWT secret`

### O Cenário Real
O `Semgrep` aponta duas vulnerabilidades bloqueantes em `src/routes/users.ts` e `src/routes/auth.ts`:
1. **SQL Injection (`OWASP A03`):** O parâmetro `?search=` é concatenado diretamente na query SQL.
2. **Hardcoded Secret (`OWASP A02 / A07`):** A chave de assinatura do JWT está fixa no código-fonte.

### O Que Implementar
1. Em `src/routes/users.ts`, substitua a concatenação de string por **Prepared Statement parametrizado** (`WHERE email LIKE ?`), passando `` `%${search}%` `` como parâmetro no `.all(...)`.
2. Em `src/routes/auth.ts`, remova a constante fixa e leia `process.env.JWT_SECRET` (garantindo falha segura caso a variável esteja ausente ou vazia, sem jamais assinar tokens com segredo padrão fraco).
3. Atualize `test/api.test.ts` e `.github/workflows/ci.yml` para injetar um `JWT_SECRET` exclusivo de ambiente de teste e adicione um caso de teste enviando `' OR '1'='1` em `?search=` para comprovar a mitigação de SQL Injection.

### Critério de Aceite da Missão 2
- `pnpm typecheck && pnpm test` passando integralmente.
- No **PR #2**, o job **`SAST (Semgrep)` fica VERDE**.

---

## Missão 3 — Remediação de CVEs Diretas, `pnpm.overrides` e Aperto do Quality Gate (`PR #3`)

- **Branch sugerida:** `fix/sca-dependencies-and-overrides`
- **Título do PR:** `fix(deps): remediate critical/high CVEs and enforce blocking high gate`

### O Cenário Real
Executando `pnpm audit`, aparecem duas classes de vulnerabilidades:
- Pacotes **diretos** declarados em `package.json` (`minimist`, `jsonwebtoken`, `tar-fs`);
- **Sub-dependências transitivas** trazidas por pacotes pais (como `.>express>path-to-regexp` ou `.>express>body-parser`).

### O Que Implementar
1. Atualize (ou remova dependências não utilizadas) os pacotes diretos vulneráveis no `package.json` (atualizando `@types/jsonwebtoken` conforme necessário).
2. Para sub-dependências transitivas que continuarem vulneráveis dentro da árvore de pacotes, adicione `"pnpm": { "overrides": { "<pacote>": ">=versao-segura" } }` no `package.json` e regenere o `pnpm-lock.yaml` com `pnpm install`.
3. Valide com `pnpm audit --audit-level high` até zerar todas as severidades `critical` e `high`.
4. **Evolua o Quality Gate:** Remova o `continue-on-error: true` do passo `pnpm audit --audit-level high` em `.github/workflows/ci-security.yml`, tornando falhas `high` bloqueantes daqui em diante.

### Critério de Aceite da Missão 3
- `pnpm audit --audit-level high` retorna `0` vulnerabilidades altas ou críticas.
- `pnpm test` segue verde.
- No **PR #3**, o job **`Dependency audit` fica VERDE** em modo bloqueante estrito.

---

## Missão 4 — Vazamento no Histórico Git + Guarda no Pré-Commit (`PR #4`)

- **Branch sugerida:** `chore/secret-history-and-precommit`
- **Título do PR:** `chore(sec): remediate historical secret leak and enforce pre-commit check`

### O Cenário Real
O arquivo `src/config/legacy-webhook.ts` não existe na árvore atual de arquivos, mas o `TruffleHog` continua reprovando a pipeline. Ao inspecionar `git log -p -n 4`, vê-se que uma string de conexão `Postgres` com credenciais foi comitada no passado e apenas removida com `git rm` no commit seguinte.

### O Que Implementar
1. **Registro de Resposta a Incidente (na descrição do PR #4):**
   - Documente o procedimento operacional padrão: **1)** tratar a credencial exposta no histórico como comprometida, **2)** revogar/rotacionar imediatamente a senha/chave no serviço de destino e **3)** auditar logs de acesso.
2. **Tratamento na Pipeline:**
   - Escolha e justifique uma das duas abordagens reais de engenharia:
     - **Exclusão documentada de artefato legado revogado (padrão corporativo sem reescrever `main`):** após rotação da credencial, adicionar `--exclude-globs=src/config/legacy-webhook.ts` na configuração do TruffleHog com comentário explícito citando o hash do commit histórico e mantendo todos os detectores ativos para o restante do repositório; **ou**
     - **Expurgo de histórico Git:** reescrita de histórico removendo o blob antigo (avaliando o impacto de `push --force-with-lease` em branches compartilhadas).
3. **Prevenção *Shift-Left* local:**
   - Configure `husky` (ou `.githooks/pre-commit`) executando validação rápida antes de novos commits.

### Critério de Aceite da Missão 4
- No **PR #4**, todos os **3 jobs do `ci-security.yml` (`dependencies`, `secrets` e `sast`) ficam 100% VERDES**.

---

## Missão 5 — Hardening de Container Docker (`PR #5`)

- **Branch sugerida:** `chore/docker-hardening`
- **Título do PR:** `chore(docker): harden Dockerfile with node alpine, .dockerignore and non-root user`

### O Cenário Real
O `Dockerfile` inicial apresenta falhas clássicas de segurança de containers:
1. Imagem base defasada (`node:20.10.0`) com superfície ampla de CVEs;
2. `COPY . .` sem `.dockerignore` (copiando `.git` inteiro e artefatos locais para dentro da imagem);
3. Instalação de `devDependencies` na imagem final e execução como **`root` (`uid=0`)**.

### O Que Implementar
1. Crie `.dockerignore` excluindo `.git`, `node_modules`, `test`, `labs`, `.github`, `*.md` e `.env`.
2. Refatore o `Dockerfile` adotando imagem Node LTS Alpine enxuta e atualizada, apenas dependências de produção (`pnpm install --prod --frozen-lockfile`) ou *multi-stage build*, e diretiva `USER node` antes do `CMD`.
3. Valide localmente:
   ```bash
   docker build -t appsec-lab:hardened .
   docker run --rm appsec-lab:hardened id -u
   # Esperado: 1000 (usuário 'node', não-root)

   docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
     aquasec/trivy:latest image --severity CRITICAL,HIGH --ignore-unfixed appsec-lab:hardened
   ```
   *(Opcional: adicione um job `container-scan` em `ci-security.yml` executando `aquasecurity/trivy-action` pinado por SHA contra a imagem construída no PR.)*

### Critério de Aceite da Missão 5
- Imagem construída sem pasta `.git` interna, respondendo em `/health`, executando com UID não-root (`1000`) e tabela de status do `README.md` atualizada com os links dos 5 PRs concluídos.

---

## Perguntas de Revisão Conceitual

Ao concluir os 5 PRs, valide seu domínio respondendo com suas próprias palavras:
1. *Por que `fetch-depth: 0` e `base: ""` fazem diferença na varredura de segredos em Pull Requests?*
2. *Qual risco concreto de Supply Chain a pinagem de GitHub Actions por hash SHA de 40 caracteres mitiga?*
3. *Como introduzir SCA em um repositório legado com dezenas de alertas `High` sem paralisar entregas críticas no primeiro dia?*
4. *Como o `pnpm.overrides` atua sobre vulnerabilidades em dependências transitivas?*
5. *Qual o impacto real de segurança de esquecer `.dockerignore` e `USER node` em imagens de produção?*
