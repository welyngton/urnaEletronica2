import type { SqlDb } from "./db";

export const SCHEMA_VERSAO = 1;

const DDL = `
CREATE TABLE IF NOT EXISTS meta (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usuario (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  login      TEXT NOT NULL UNIQUE,
  nome       TEXT NOT NULL,
  perfil     TEXT NOT NULL CHECK (perfil IN ('admin','mesario')),
  senha_hash TEXT NOT NULL,
  ativo      INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS coligacao (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS partido (
  numero       INTEGER PRIMARY KEY CHECK (numero BETWEEN 10 AND 99),
  sigla        TEXT NOT NULL,
  nome         TEXT NOT NULL,
  coligacao_id INTEGER REFERENCES coligacao(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS secao (
  zona   INTEGER NOT NULL,
  numero INTEGER NOT NULL,
  local  TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (zona, numero)
);

CREATE TABLE IF NOT EXISTS eleitor (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo     TEXT NOT NULL UNIQUE,
  nome       TEXT NOT NULL,
  nascimento TEXT,
  cep        TEXT,
  logradouro TEXT,
  bairro     TEXT,
  cidade     TEXT,
  uf         TEXT,
  zona       INTEGER NOT NULL,
  secao      INTEGER NOT NULL,
  ativo      INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (zona, secao) REFERENCES secao(zona, numero)
);
CREATE INDEX IF NOT EXISTS ix_eleitor_secao ON eleitor(zona, secao);

CREATE TABLE IF NOT EXISTS biometria (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  eleitor_id INTEGER NOT NULL REFERENCES eleitor(id) ON DELETE CASCADE,
  dedo      TEXT NOT NULL,
  template  TEXT NOT NULL,
  criado_em TEXT NOT NULL,
  UNIQUE (eleitor_id, dedo)
);

CREATE TABLE IF NOT EXISTS eleicao (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  nome         TEXT NOT NULL,
  tipo         TEXT NOT NULL DEFAULT 'PERSONALIZADA',
  turno        INTEGER NOT NULL DEFAULT 1 CHECK (turno IN (1,2)),
  status       TEXT NOT NULL DEFAULT 'RASCUNHO' CHECK (status IN ('RASCUNHO','ATIVA','ENCERRADA')),
  criada_em    TEXT NOT NULL,
  iniciada_em  TEXT,
  encerrada_em TEXT
);
-- no máximo uma eleição ativa por vez
CREATE UNIQUE INDEX IF NOT EXISTS ux_eleicao_ativa ON eleicao(status) WHERE status = 'ATIVA';

CREATE TABLE IF NOT EXISTS eleicao_cargo (
  eleicao_id INTEGER NOT NULL REFERENCES eleicao(id) ON DELETE CASCADE,
  ordem      INTEGER NOT NULL,
  cargo      TEXT NOT NULL,
  digitos    INTEGER NOT NULL CHECK (digitos BETWEEN 2 AND 5),
  vagas      INTEGER NOT NULL DEFAULT 1 CHECK (vagas >= 1),
  legenda    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (eleicao_id, cargo)
);

CREATE TABLE IF NOT EXISTS candidato (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  eleicao_id     INTEGER NOT NULL,
  cargo          TEXT NOT NULL,
  numero         TEXT NOT NULL,
  nome           TEXT NOT NULL,
  vice           TEXT,
  partido_numero INTEGER NOT NULL REFERENCES partido(numero),
  foto           TEXT,
  UNIQUE (eleicao_id, cargo, numero),
  FOREIGN KEY (eleicao_id, cargo) REFERENCES eleicao_cargo(eleicao_id, cargo) ON DELETE CASCADE
);

-- liberação do eleitor pelo mesário para a urna da seção
CREATE TABLE IF NOT EXISTS liberacao (
  id            TEXT PRIMARY KEY,
  eleicao_id    INTEGER NOT NULL REFERENCES eleicao(id),
  eleitor_id    INTEGER NOT NULL REFERENCES eleitor(id),
  zona          INTEGER NOT NULL,
  secao         INTEGER NOT NULL,
  metodo        TEXT NOT NULL CHECK (metodo IN ('BIOMETRIA','MANUAL')),
  justificativa TEXT,
  status        TEXT NOT NULL CHECK (status IN ('LIBERADA','CONCLUIDA','CANCELADA')),
  criada_em     TEXT NOT NULL,
  concluida_em  TEXT
);
-- uma única liberação em aberto por urna (zona/seção)
CREATE UNIQUE INDEX IF NOT EXISTS ux_liberacao_aberta ON liberacao(zona, secao) WHERE status = 'LIBERADA';

-- quem compareceu (NÃO contém o voto)
CREATE TABLE IF NOT EXISTS comparecimento (
  eleicao_id INTEGER NOT NULL REFERENCES eleicao(id),
  eleitor_id INTEGER NOT NULL REFERENCES eleitor(id),
  zona       INTEGER NOT NULL,
  secao      INTEGER NOT NULL,
  metodo     TEXT NOT NULL,
  data       TEXT NOT NULL,
  PRIMARY KEY (eleicao_id, eleitor_id)
);

-- o voto é anônimo: sem eleitor, sem data e com chave aleatória (WITHOUT ROWID => ordem física embaralhada)
CREATE TABLE IF NOT EXISTS voto (
  id             TEXT PRIMARY KEY,
  eleicao_id     INTEGER NOT NULL REFERENCES eleicao(id),
  zona           INTEGER NOT NULL,
  secao          INTEGER NOT NULL,
  cargo          TEXT NOT NULL,
  tipo           TEXT NOT NULL CHECK (tipo IN ('CANDIDATO','LEGENDA','BRANCO','NULO')),
  numero         TEXT,
  partido_numero INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ix_voto_apuracao ON voto(eleicao_id, cargo, zona, secao);

CREATE TABLE IF NOT EXISTS ocorrencia (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  eleicao_id INTEGER,
  zona       INTEGER,
  secao      INTEGER,
  tipo       TEXT NOT NULL,
  detalhe    TEXT,
  data       TEXT NOT NULL
);
`;

export function migrar(db: SqlDb): void {
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(DDL);
  db.run("INSERT OR IGNORE INTO meta (chave, valor) VALUES ('schema_versao', ?)", [String(SCHEMA_VERSAO)]);
}

/** Apaga todas as tabelas (usado em "restaurar banco"). */
export function destruir(db: SqlDb): void {
  db.exec("PRAGMA foreign_keys = OFF");
  const tabelas = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  for (const t of tabelas) db.exec(`DROP TABLE IF EXISTS "${t.name}"`);
  db.exec("PRAGMA foreign_keys = ON");
}
