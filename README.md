# Urna Eletrônica 2

Simulador de urna eletrônica, reescrito a partir do projeto PHP original ([urnaEletronica](https://github.com/welyngton/urnaEletronica)) com tecnologia atual:
**React + TypeScript** no frontend, **Node (Fastify) + SQLite** no backend e um **modo simulação** que roda 100% no navegador (SQLite em WebAssembly + IndexedDB), publicável no **GitHub Pages**.

> Projeto educacional. Não possui validade eleitoral e **não lê digitais reais** (a biometria é simulada).

## Telas

| Rota | O que é |
|------|---------|
| `#/admin` | Painel administrativo: eleições (com modelos dos tipos originais), candidatos (com foto), partidos e coligações, eleitores (CEP via ViaCEP e coleta simulada de digital), zonas/seções, usuários, apuração em tempo real, boletim de urna e backup do banco |
| `#/mesario` | Terminal do mesário: digita o título, o sistema mostra o eleitor, confere a **digital** no leitor (SVG) e libera a urna. Após 3 falhas (ou eleitor sem digital), liberação manual com justificativa registrada no boletim. Emite comprovante |
| `#/urna` | Urna em SVG (sem imagens): aguarda liberação, coleta os votos por cargo, branco/nulo/legenda, sons e atalhos de teclado |
| `#/demo` | Mesário e urna lado a lado |

Logins de demonstração: `admin / admin` e `mesario / mesario`.

## Como rodar

Requer Node ≥ 22.13.

```bash
npm install

# Modo simulação (somente navegador, sem backend)
npm run dev:sim            # http://localhost:5173

# Modo servidor (React + Fastify + SQLite em data/urna.sqlite)
npm run dev                # web em :5173, API em :3333

# Produção em modo servidor
npm run build:server-mode && npm start   # serve API + frontend em :3333

npm test                   # testes do núcleo (node:sqlite e sql.js) e da API
```

Variáveis do servidor: `PORT`, `URNA_DB`, `URNA_DEMO=0` (não semear dados), `URNA_SIMULACAO=0` (desabilita auxiliares de digital simulada), `CORS_ORIGIN`.

## Arquitetura

```
packages/core   regras de negócio (UrnaService), schema SQLite, apuração, biometria simulada
apps/server     Fastify: login JWT, RPC /api/rpc/:metodo com perfis, eventos SSE, arquivos estáticos
apps/web        Vite + React: admin, mesário, urna; dois transportes para a MESMA API:
                  • http.ts   → servidor Node
                  • local.ts  → UrnaService sobre sql.js, persistido no IndexedDB
```

- **Um único serviço de domínio** roda no Node (`node:sqlite`) e no navegador (`sql.js`); a interface `SqlDb` isola o motor.
- **Modo simulação multi-aba:** cada operação toma um Web Lock, recarrega o banco do IndexedDB se outra aba o alterou e persiste ao final; eventos (liberação, voto) viajam por `BroadcastChannel`. No servidor, por SSE.
- **Voto secreto:** a tabela `voto` não tem eleitor nem data e usa chave aleatória (`WITHOUT ROWID`); o comparecimento fica em tabela separada. (No PHP original o voto ficava ligado ao eleitor via ticket.)
- **Eleição configurável:** lista ordenada de cargos (dígitos, vagas, voto de legenda); presets reproduzem os 6 tipos originais. Candidatos só mudam com a eleição em rascunho; no máximo uma eleição ativa.
- **Apuração:** majoritária (maioria absoluta/2º turno) e proporcional (quociente eleitoral/partidário e maiores médias, regra simplificada, sem cláusulas de desempenho).
- **Segurança:** senhas com PBKDF2-SHA256, JWT, permissões por método, limite de tentativas de login, consultas parametrizadas (o original era vulnerável a SQL injection e usava `mysql_*`/MD5).

## GitHub Pages

O workflow `.github/workflows/pages.yml` testa, compila em modo simulação e publica a cada push em `main`.
Habilite uma vez em **Settings → Pages → Build and deployment → Source: GitHub Actions**.
O build usa base relativa e `HashRouter`, então funciona em `https://<usuario>.github.io/urnaEletronica2/`.

## Licença

MIT.
