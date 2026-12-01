import { apurarCargo } from "./apuracao";
import { hashSenha, verificarSenha } from "./auth";
import { avatarDataUri } from "./avatar";
import { compararAmostra, gerarTemplate, simularAmostra, type QualidadeLeitura } from "./biometria";
import { destruir, migrar } from "./schema";
import type { SqlDb } from "./db";
import { erro } from "./erros";
import { presetPorChave } from "./presets";
import { gerarTitulo, normalizarTitulo, tituloComFormato } from "./titulo";
import type {
  Apuracao, Boletim, Candidato, CandidatoInput, CandidatoUrna, Coligacao, ConsultaNumero, Eleicao, EleicaoCargo, EleicaoInput, Eleitor,
  EleitorInput, EstadoMesario, EstadoUrna, EventoSistema, FiltroCandidato, FiltroEleitor, Partido, ResultadoCargo,
  ResultadoIdentificacao, ResumoGeral, Secao, UsuarioInput, UsuarioPublico, VotoEntrada,
} from "./types";

export interface OpcoesServico {
  emitir?: (e: EventoSistema) => void;
  /** habilita métodos auxiliares da simulação (amostra de digital) */
  permitirSimulacao?: boolean;
}

const agora = () => new Date().toISOString();
const bool = (v: unknown) => v === 1 || v === true;
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nulavel = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

export class UrnaService {
  constructor(
    private db: SqlDb,
    private opts: OpcoesServico = {},
  ) {}

  private emitir(e: EventoSistema) {
    this.opts.emitir?.(e);
  }

  // =============================================================== inicialização
  async inicializar(opcoes: { demo?: boolean } = {}): Promise<void> {
    migrar(this.db);
    const n = this.db.get<{ n: number }>("SELECT COUNT(*) n FROM usuario")!.n;
    if (n === 0) await this.criarUsuariosPadrao();
    const jaSemeado = this.db.get("SELECT 1 FROM meta WHERE chave='demo_carregado'");
    if (!jaSemeado) {
      if (opcoes.demo) this.popularDemo();
      this.db.run("INSERT OR REPLACE INTO meta (chave, valor) VALUES ('demo_carregado', ?)", [opcoes.demo ? "1" : "0"]);
    }
  }

  private async criarUsuariosPadrao() {
    const h1 = await hashSenha("admin");
    const h2 = await hashSenha("mesario");
    this.db.run("INSERT INTO usuario (login, nome, perfil, senha_hash) VALUES ('admin','Administrador','admin',?)", [h1]);
    this.db.run("INSERT INTO usuario (login, nome, perfil, senha_hash) VALUES ('mesario','Mesário(a) de demonstração','mesario',?)", [h2]);
  }

  async resetarDados(modo: "demo" | "vazio"): Promise<void> {
    destruir(this.db);
    await this.inicializar({ demo: modo === "demo" });
    this.emitir({ tipo: "dados" });
  }

  // =============================================================== autenticação
  async autenticar(login: string, senha: string): Promise<UsuarioPublico> {
    const u = this.db.get<any>("SELECT * FROM usuario WHERE login = ? AND ativo = 1", [txt(login).toLowerCase()]);
    // verifica mesmo sem usuário para tempo de resposta semelhante
    const ok = await verificarSenha(senha ?? "", u?.senha_hash ?? "pbkdf2$1$00$00");
    if (!u || !ok) return erro("Usuário ou senha incorretos.", "AUTH");
    return this.usuarioPublico(u);
  }

  private usuarioPublico(u: any): UsuarioPublico {
    return { id: u.id, login: u.login, nome: u.nome, perfil: u.perfil, ativo: bool(u.ativo) };
  }

  listarUsuarios(): UsuarioPublico[] {
    return this.db.all("SELECT * FROM usuario ORDER BY perfil, login").map((u) => this.usuarioPublico(u));
  }

  async salvarUsuario(i: UsuarioInput): Promise<UsuarioPublico> {
    const login = txt(i.login).toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(login)) return erro("Login deve ter de 3 a 30 caracteres (letras minúsculas, números, . _ -).");
    if (!txt(i.nome)) return erro("Informe o nome.");
    if (i.perfil !== "admin" && i.perfil !== "mesario") return erro("Perfil inválido.");
    const dup = this.db.get<{ id: number }>("SELECT id FROM usuario WHERE login = ? AND id <> ?", [login, i.id ?? -1]);
    if (dup) return erro("Já existe um usuário com este login.");
    if (i.id) {
      const atual = this.db.get<any>("SELECT * FROM usuario WHERE id = ?", [i.id]);
      if (!atual) return erro("Usuário não encontrado.");
      if (atual.perfil === "admin" && (i.perfil !== "admin" || !i.ativo)) this.garantirOutroAdmin(i.id);
      let hash = atual.senha_hash;
      if (i.senha) {
        if (i.senha.length < 4) return erro("A senha deve ter ao menos 4 caracteres.");
        hash = await hashSenha(i.senha);
      }
      this.db.run("UPDATE usuario SET login=?, nome=?, perfil=?, ativo=?, senha_hash=? WHERE id=?", [login, txt(i.nome), i.perfil, i.ativo ? 1 : 0, hash, i.id]);
      return this.usuarioPublico(this.db.get("SELECT * FROM usuario WHERE id = ?", [i.id]));
    }
    if (!i.senha || i.senha.length < 4) return erro("A senha deve ter ao menos 4 caracteres.");
    const r = this.db.run("INSERT INTO usuario (login, nome, perfil, senha_hash, ativo) VALUES (?,?,?,?,?)", [login, txt(i.nome), i.perfil, await hashSenha(i.senha), i.ativo ? 1 : 0]);
    return this.usuarioPublico(this.db.get("SELECT * FROM usuario WHERE id = ?", [r.lastId]));
  }

  private garantirOutroAdmin(idIgnorar: number) {
    const outros = this.db.get<{ n: number }>("SELECT COUNT(*) n FROM usuario WHERE perfil='admin' AND ativo=1 AND id <> ?", [idIgnorar])!.n;
    if (outros === 0) erro("Deve existir ao menos um administrador ativo.");
  }

  excluirUsuario(id: number): void {
    const u = this.db.get<any>("SELECT * FROM usuario WHERE id = ?", [id]);
    if (!u) return;
    if (u.perfil === "admin") this.garantirOutroAdmin(id);
    this.db.run("DELETE FROM usuario WHERE id = ?", [id]);
  }

  // =============================================================== coligações e partidos
  listarColigacoes(): Coligacao[] {
    return this.db.all("SELECT id, nome FROM coligacao ORDER BY nome");
  }

  salvarColigacao(i: { id?: number; nome: string }): Coligacao {
    const nome = txt(i.nome);
    if (!nome) return erro("Informe o nome da coligação.");
    const dup = this.db.get("SELECT 1 FROM coligacao WHERE lower(nome) = lower(?) AND id <> ?", [nome, i.id ?? -1]);
    if (dup) return erro("Já existe uma coligação com este nome.");
    if (i.id) {
      this.db.run("UPDATE coligacao SET nome = ? WHERE id = ?", [nome, i.id]);
      return { id: i.id, nome };
    }
    const r = this.db.run("INSERT INTO coligacao (nome) VALUES (?)", [nome]);
    return { id: r.lastId, nome };
  }

  excluirColigacao(id: number): void {
    this.db.run("DELETE FROM coligacao WHERE id = ?", [id]); // partidos ficam sem coligação (ON DELETE SET NULL)
  }

  listarPartidos(): Partido[] {
    return this.db
      .all<any>("SELECT p.numero, p.sigla, p.nome, p.coligacao_id, c.nome coligacao_nome FROM partido p LEFT JOIN coligacao c ON c.id = p.coligacao_id ORDER BY p.numero")
      .map((p) => ({ numero: p.numero, sigla: p.sigla, nome: p.nome, coligacaoId: p.coligacao_id, coligacaoNome: p.coligacao_nome }));
  }

  salvarPartido(i: Partido & { novo?: boolean }): Partido {
    const numero = Number(i.numero);
    if (!Number.isInteger(numero) || numero < 10 || numero > 99) return erro("O número do partido deve ter 2 dígitos (10 a 99).");
    const sigla = txt(i.sigla).toUpperCase();
    const nome = txt(i.nome);
    if (!sigla || sigla.length > 12) return erro("Informe a sigla (até 12 caracteres).");
    if (!nome) return erro("Informe o nome do partido.");
    const existe = this.db.get("SELECT 1 FROM partido WHERE numero = ?", [numero]);
    if (i.novo && existe) return erro(`Já existe um partido com o número ${numero}.`);
    this.db.run(
      "INSERT INTO partido (numero, sigla, nome, coligacao_id) VALUES (?,?,?,?) ON CONFLICT(numero) DO UPDATE SET sigla=excluded.sigla, nome=excluded.nome, coligacao_id=excluded.coligacao_id",
      [numero, sigla, nome, i.coligacaoId ?? null],
    );
    return { numero, sigla, nome, coligacaoId: i.coligacaoId ?? null };
  }

  excluirPartido(numero: number): void {
    const usado = this.db.get("SELECT 1 FROM candidato WHERE partido_numero = ?", [numero]);
    if (usado) return erro("Não é possível excluir: há candidatos vinculados a este partido.");
    this.db.run("DELETE FROM partido WHERE numero = ?", [numero]);
  }

  // =============================================================== seções
  listarSecoes(): Secao[] {
    return this.db.all("SELECT zona, numero, local FROM secao ORDER BY zona, numero");
  }

  salvarSecao(i: Secao): Secao {
    const zona = Number(i.zona);
    const numero = Number(i.numero);
    if (!Number.isInteger(zona) || zona < 1 || !Number.isInteger(numero) || numero < 1) return erro("Zona e seção devem ser números positivos.");
    this.db.run("INSERT INTO secao (zona, numero, local) VALUES (?,?,?) ON CONFLICT(zona, numero) DO UPDATE SET local = excluded.local", [zona, numero, txt(i.local)]);
    return { zona, numero, local: txt(i.local) };
  }

  excluirSecao(zona: number, numero: number): void {
    const usada = this.db.get("SELECT 1 FROM eleitor WHERE zona = ? AND secao = ?", [zona, numero]);
    if (usada) return erro("Não é possível excluir: há eleitores nesta seção.");
    this.db.run("DELETE FROM secao WHERE zona = ? AND numero = ?", [zona, numero]);
  }

  // =============================================================== eleitores
  private mapEleitor(r: any): Eleitor {
    return {
      id: r.id, titulo: r.titulo, nome: r.nome, nascimento: r.nascimento, cep: r.cep, logradouro: r.logradouro, bairro: r.bairro,
      cidade: r.cidade, uf: r.uf, zona: r.zona, secao: r.secao, ativo: bool(r.ativo),
      dedos: r.dedos ? String(r.dedos).split(",") : [],
    };
  }
  private readonly SQL_ELEITOR = `SELECT e.*, (SELECT group_concat(dedo) FROM biometria b WHERE b.eleitor_id = e.id) dedos FROM eleitor e`;

  listarEleitores(f: FiltroEleitor = {}): Eleitor[] {
    const w: string[] = [];
    const p: (string | number)[] = [];
    if (f.zona) { w.push("e.zona = ?"); p.push(f.zona); }
    if (f.secao) { w.push("e.secao = ?"); p.push(f.secao); }
    if (txt(f.texto)) {
      w.push("(e.nome LIKE ? OR e.titulo LIKE ?)");
      p.push(`%${txt(f.texto)}%`, `%${normalizarTitulo(f.texto!)}%`);
    }
    const sql = `${this.SQL_ELEITOR} ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY e.nome LIMIT ?`;
    return this.db.all(sql, [...p, f.limite ?? 500]).map((r) => this.mapEleitor(r));
  }

  obterEleitor(id: number): Eleitor | null {
    const r = this.db.get(`${this.SQL_ELEITOR} WHERE e.id = ?`, [id]);
    return r ? this.mapEleitor(r) : null;
  }

  salvarEleitor(i: EleitorInput): Eleitor {
    const titulo = normalizarTitulo(i.titulo ?? "");
    if (!tituloComFormato(titulo)) return erro("O título de eleitor deve ter 12 dígitos.");
    const nome = txt(i.nome);
    if (!nome) return erro("Informe o nome do eleitor.");
    const zona = Number(i.zona);
    const secao = Number(i.secao);
    if (!Number.isInteger(zona) || zona < 1 || !Number.isInteger(secao) || secao < 1) return erro("Informe zona e seção válidas.");
    const dup = this.db.get("SELECT 1 FROM eleitor WHERE titulo = ? AND id <> ?", [titulo, i.id ?? -1]);
    if (dup) return erro("Já existe um eleitor com este título.");
    const cep = (i.cep ?? "").replace(/\D/g, "");
    if (cep && cep.length !== 8) return erro("CEP deve ter 8 dígitos.");

    return this.db.transaction(() => {
      this.db.run("INSERT OR IGNORE INTO secao (zona, numero, local) VALUES (?,?, '')", [zona, secao]);
      let id = i.id;
      const valores = [titulo, nome, nulavel(i.nascimento), cep || null, nulavel(i.logradouro), nulavel(i.bairro), nulavel(i.cidade), nulavel(i.uf?.toUpperCase()), zona, secao, i.ativo === false ? 0 : 1];
      if (id) {
        if (!this.db.get("SELECT 1 FROM eleitor WHERE id = ?", [id])) return erro("Eleitor não encontrado.");
        this.db.run("UPDATE eleitor SET titulo=?, nome=?, nascimento=?, cep=?, logradouro=?, bairro=?, cidade=?, uf=?, zona=?, secao=?, ativo=? WHERE id=?", [...valores, id]);
      } else {
        id = this.db.run("INSERT INTO eleitor (titulo, nome, nascimento, cep, logradouro, bairro, cidade, uf, zona, secao, ativo) VALUES (?,?,?,?,?,?,?,?,?,?,?)", valores).lastId;
      }
      // biometrias
      const manter = new Set((i.biometrias ?? []).map((b) => b.dedo));
      for (const row of this.db.all<{ dedo: string }>("SELECT dedo FROM biometria WHERE eleitor_id = ?", [id])) {
        if (!manter.has(row.dedo)) this.db.run("DELETE FROM biometria WHERE eleitor_id = ? AND dedo = ?", [id, row.dedo]);
      }
      for (const b of i.biometrias ?? []) {
        if (!b.template) continue;
        if (!/^[0-9a-f]{64}$/.test(b.template)) return erro("Modelo biométrico inválido.");
        this.db.run(
          "INSERT INTO biometria (eleitor_id, dedo, template, criado_em) VALUES (?,?,?,?) ON CONFLICT(eleitor_id, dedo) DO UPDATE SET template=excluded.template, criado_em=excluded.criado_em",
          [id, b.dedo, b.template, agora()],
        );
      }
      return this.obterEleitor(id)!;
    });
  }

  excluirEleitor(id: number): void {
    const votou = this.db.get("SELECT 1 FROM comparecimento WHERE eleitor_id = ?", [id]);
    if (votou) return erro("Não é possível excluir: o eleitor possui comparecimento registrado. Desative-o em vez de excluir.");
    this.db.run("DELETE FROM liberacao WHERE eleitor_id = ?", [id]);
    this.db.run("DELETE FROM eleitor WHERE id = ?", [id]);
  }

  // =============================================================== eleições
  private cargosDe(eleicaoId: number): EleicaoCargo[] {
    return this.db
      .all<any>("SELECT ordem, cargo, digitos, vagas, legenda FROM eleicao_cargo WHERE eleicao_id = ? ORDER BY ordem", [eleicaoId])
      .map((c) => ({ ordem: c.ordem, cargo: c.cargo, digitos: c.digitos, vagas: c.vagas, legenda: bool(c.legenda) }));
  }
  private mapEleicao(r: any): Eleicao {
    return { id: r.id, nome: r.nome, tipo: r.tipo, turno: r.turno, status: r.status, criadaEm: r.criada_em, iniciadaEm: r.iniciada_em, encerradaEm: r.encerrada_em, cargos: this.cargosDe(r.id) };
  }

  listarEleicoes(): Eleicao[] {
    return this.db.all("SELECT * FROM eleicao ORDER BY id DESC").map((r) => this.mapEleicao(r));
  }
  obterEleicao(id: number): Eleicao | null {
    const r = this.db.get("SELECT * FROM eleicao WHERE id = ?", [id]);
    return r ? this.mapEleicao(r) : null;
  }
  private eleicaoAtiva(): Eleicao | null {
    const r = this.db.get("SELECT * FROM eleicao WHERE status = 'ATIVA'");
    return r ? this.mapEleicao(r) : null;
  }

  salvarEleicao(i: EleicaoInput): Eleicao {
    const nome = txt(i.nome);
    if (!nome) return erro("Informe o nome da eleição.");
    if (!i.cargos?.length) return erro("A eleição precisa de ao menos um cargo.");
    const nomes = new Set<string>();
    for (const c of i.cargos) {
      const cargo = txt(c.cargo);
      if (!cargo) return erro("Todos os cargos precisam de nome.");
      if (nomes.has(cargo.toLowerCase())) return erro(`Cargo repetido: ${cargo}.`);
      nomes.add(cargo.toLowerCase());
      if (!Number.isInteger(c.digitos) || c.digitos < 2 || c.digitos > 5) return erro(`Cargo ${cargo}: dígitos devem estar entre 2 e 5.`);
      if (!Number.isInteger(c.vagas) || c.vagas < 1) return erro(`Cargo ${cargo}: vagas deve ser ao menos 1.`);
    }
    return this.db.transaction(() => {
      let id = i.id;
      if (id) {
        const atual = this.db.get<any>("SELECT status FROM eleicao WHERE id = ?", [id]);
        if (!atual) return erro("Eleição não encontrada.");
        if (atual.status !== "RASCUNHO") return erro("Somente eleições em rascunho podem ser editadas.");
        this.db.run("UPDATE eleicao SET nome=?, tipo=?, turno=? WHERE id=?", [nome, i.tipo || "PERSONALIZADA", i.turno, id]);
        const novos = new Set(i.cargos.map((c) => txt(c.cargo)));
        for (const c of this.cargosDe(id)) {
          if (novos.has(c.cargo)) continue;
          if (this.db.get("SELECT 1 FROM candidato WHERE eleicao_id=? AND cargo=?", [id, c.cargo])) return erro(`Não é possível remover o cargo ${c.cargo}: há candidatos cadastrados.`);
          this.db.run("DELETE FROM eleicao_cargo WHERE eleicao_id=? AND cargo=?", [id, c.cargo]);
        }
      } else {
        id = this.db.run("INSERT INTO eleicao (nome, tipo, turno, status, criada_em) VALUES (?,?,?, 'RASCUNHO', ?)", [nome, i.tipo || "PERSONALIZADA", i.turno, agora()]).lastId;
      }
      i.cargos.forEach((c, idx) => {
        const cargo = txt(c.cargo);
        const comCandidato = this.db.get("SELECT 1 FROM candidato WHERE eleicao_id=? AND cargo=?", [id, cargo]);
        const existente = this.db.get<any>("SELECT digitos FROM eleicao_cargo WHERE eleicao_id=? AND cargo=?", [id, cargo]);
        if (comCandidato && existente && existente.digitos !== c.digitos) erro(`Cargo ${cargo}: não é possível alterar os dígitos com candidatos cadastrados.`);
        this.db.run(
          "INSERT INTO eleicao_cargo (eleicao_id, ordem, cargo, digitos, vagas, legenda) VALUES (?,?,?,?,?,?) ON CONFLICT(eleicao_id, cargo) DO UPDATE SET ordem=excluded.ordem, digitos=excluded.digitos, vagas=excluded.vagas, legenda=excluded.legenda",
          [id, idx + 1, cargo, c.digitos, c.vagas, c.legenda ? 1 : 0],
        );
      });
      this.emitir({ tipo: "eleicao" });
      return this.obterEleicao(id!)!;
    });
  }

  criarEleicaoDePreset(chave: string, nome?: string): Eleicao {
    const p = presetPorChave(chave);
    if (!p) return erro("Modelo de eleição desconhecido.");
    return this.salvarEleicao({ nome: nome || p.nome, tipo: p.chave, turno: p.turno, cargos: p.cargos });
  }

  ativarEleicao(id: number): Eleicao {
    const e = this.obterEleicao(id);
    if (!e) return erro("Eleição não encontrada.");
    if (e.status !== "RASCUNHO") return erro("Somente eleições em rascunho podem ser iniciadas.");
    if (this.eleicaoAtiva()) return erro("Já existe uma eleição ativa. Encerre-a antes de iniciar outra.");
    if (!e.cargos.length) return erro("A eleição não possui cargos.");
    const total = this.db.get<{ n: number }>("SELECT COUNT(*) n FROM candidato WHERE eleicao_id = ?", [id])!.n;
    if (total === 0) return erro("Cadastre ao menos um candidato antes de iniciar a eleição.");
    this.db.run("UPDATE eleicao SET status='ATIVA', iniciada_em=? WHERE id=?", [agora(), id]);
    this.emitir({ tipo: "eleicao" });
    return this.obterEleicao(id)!;
  }

  encerrarEleicao(id: number): Eleicao {
    const e = this.obterEleicao(id);
    if (!e) return erro("Eleição não encontrada.");
    if (e.status !== "ATIVA") return erro("A eleição não está ativa.");
    this.db.transaction(() => {
      this.db.run("UPDATE liberacao SET status='CANCELADA', concluida_em=? WHERE eleicao_id=? AND status='LIBERADA'", [agora(), id]);
      this.db.run("UPDATE eleicao SET status='ENCERRADA', encerrada_em=? WHERE id=?", [agora(), id]);
    });
    this.emitir({ tipo: "eleicao" });
    return this.obterEleicao(id)!;
  }

  excluirEleicao(id: number): void {
    const e = this.obterEleicao(id);
    if (!e) return;
    if (e.status === "ATIVA") return erro("Encerre a eleição antes de excluí-la.");
    this.db.transaction(() => {
      for (const t of ["voto", "comparecimento", "liberacao", "ocorrencia"]) this.db.run(`DELETE FROM ${t} WHERE eleicao_id = ?`, [id]);
      this.db.run("DELETE FROM eleicao WHERE id = ?", [id]);
    });
    this.emitir({ tipo: "eleicao" });
  }

  // =============================================================== candidatos
  private mapCandidato(r: any): Candidato {
    return { id: r.id, eleicaoId: r.eleicao_id, cargo: r.cargo, numero: r.numero, nome: r.nome, vice: r.vice, partidoNumero: r.partido_numero, partidoSigla: r.sigla, foto: r.foto };
  }

  listarCandidatos(eleicaoId: number, f: FiltroCandidato = {}): Candidato[] {
    const w = ["c.eleicao_id = ?"];
    const p: (string | number)[] = [eleicaoId];
    if (f.cargo) { w.push("c.cargo = ?"); p.push(f.cargo); }
    if (f.partidoNumero) { w.push("c.partido_numero = ?"); p.push(f.partidoNumero); }
    if (txt(f.texto)) { w.push("(c.nome LIKE ? OR c.numero LIKE ?)"); p.push(`%${txt(f.texto)}%`, `${txt(f.texto)}%`); }
    const ordem = "(SELECT ordem FROM eleicao_cargo ec WHERE ec.eleicao_id = c.eleicao_id AND ec.cargo = c.cargo), c.numero";
    return this.db
      .all(`SELECT c.*, p.sigla FROM candidato c JOIN partido p ON p.numero = c.partido_numero WHERE ${w.join(" AND ")} ORDER BY ${ordem}`, p)
      .map((r) => this.mapCandidato(r));
  }

  salvarCandidato(i: CandidatoInput): Candidato {
    const e = this.obterEleicao(i.eleicaoId);
    if (!e) return erro("Eleição não encontrada.");
    if (e.status !== "RASCUNHO") return erro("Candidatos só podem ser alterados em eleições em rascunho.");
    const cargo = e.cargos.find((c) => c.cargo === i.cargo);
    if (!cargo) return erro("Cargo não pertence a esta eleição.");
    const numero = (i.numero ?? "").replace(/\D/g, "");
    if (numero.length !== cargo.digitos) return erro(`O número do candidato a ${cargo.cargo} deve ter ${cargo.digitos} dígitos.`);
    const partido = this.db.get<any>("SELECT numero FROM partido WHERE numero = ?", [i.partidoNumero]);
    if (!partido) return erro("Selecione um partido válido.");
    if (!numero.startsWith(String(i.partidoNumero))) return erro(`O número do candidato deve começar com o número do partido (${i.partidoNumero}).`);
    const nome = txt(i.nome);
    if (!nome) return erro("Informe o nome do candidato.");
    if (i.foto && i.foto.length > 600_000) return erro("A foto é muito grande (máx. ~400 KB).");
    const dup = this.db.get("SELECT 1 FROM candidato WHERE eleicao_id=? AND cargo=? AND numero=? AND id <> ?", [i.eleicaoId, i.cargo, numero, i.id ?? -1]);
    if (dup) return erro(`Já existe candidato a ${i.cargo} com o número ${numero}.`);
    let id = i.id;
    if (id) {
      this.db.run("UPDATE candidato SET cargo=?, numero=?, nome=?, vice=?, partido_numero=?, foto=? WHERE id=? AND eleicao_id=?", [i.cargo, numero, nome, nulavel(i.vice), i.partidoNumero, i.foto ?? null, id, i.eleicaoId]);
    } else {
      id = this.db.run("INSERT INTO candidato (eleicao_id, cargo, numero, nome, vice, partido_numero, foto) VALUES (?,?,?,?,?,?,?)", [i.eleicaoId, i.cargo, numero, nome, nulavel(i.vice), i.partidoNumero, i.foto ?? null]).lastId;
    }
    return this.mapCandidato(this.db.get("SELECT c.*, p.sigla FROM candidato c JOIN partido p ON p.numero = c.partido_numero WHERE c.id = ?", [id]));
  }

  excluirCandidato(id: number): void {
    const c = this.db.get<any>("SELECT c.eleicao_id, e.status FROM candidato c JOIN eleicao e ON e.id = c.eleicao_id WHERE c.id = ?", [id]);
    if (!c) return;
    if (c.status !== "RASCUNHO") return erro("Candidatos só podem ser excluídos em eleições em rascunho.");
    this.db.run("DELETE FROM candidato WHERE id = ?", [id]);
  }

  // =============================================================== mesário
  estadoMesario(zona: number, secao: number): EstadoMesario {
    const e = this.eleicaoAtiva();
    const s = this.db.get<Secao>("SELECT zona, numero, local FROM secao WHERE zona=? AND numero=?", [zona, secao]) ?? null;
    const aptos = this.db.get<{ n: number }>("SELECT COUNT(*) n FROM eleitor WHERE zona=? AND secao=? AND ativo=1", [zona, secao])!.n;
    let compareceram = 0;
    let ultimos: EstadoMesario["ultimos"] = [];
    let liberacao: EstadoMesario["liberacao"] = null;
    if (e) {
      compareceram = this.db.get<{ n: number }>("SELECT COUNT(*) n FROM comparecimento WHERE eleicao_id=? AND zona=? AND secao=?", [e.id, zona, secao])!.n;
      ultimos = this.db
        .all<any>("SELECT el.nome, c.metodo, c.data FROM comparecimento c JOIN eleitor el ON el.id = c.eleitor_id WHERE c.eleicao_id=? AND c.zona=? AND c.secao=? ORDER BY c.data DESC LIMIT 6", [e.id, zona, secao])
        .map((r) => ({ eleitorNome: r.nome, metodo: r.metodo, data: r.data }));
      const l = this.db.get<any>("SELECT l.*, el.nome FROM liberacao l JOIN eleitor el ON el.id = l.eleitor_id WHERE l.zona=? AND l.secao=? AND l.status='LIBERADA'", [zona, secao]);
      if (l) liberacao = { id: l.id, eleitorId: l.eleitor_id, eleitorNome: l.nome, metodo: l.metodo, criadaEm: l.criada_em };
    }
    return { eleicao: e ? { id: e.id, nome: e.nome, turno: e.turno } : null, liberacao, secao: s, eleitoresNaSecao: aptos, compareceram, ultimos };
  }

  identificarEleitor(zona: number, secao: number, titulo: string): ResultadoIdentificacao {
    const e = this.eleicaoAtiva();
    if (!e) return { ok: false, motivo: "SEM_ELEICAO", mensagem: "Não há eleição ativa." };
    const t = normalizarTitulo(titulo ?? "");
    const el = this.db.get<any>(`${this.SQL_ELEITOR} WHERE e.titulo = ?`, [t]);
    if (!el) return { ok: false, motivo: "NAO_ENCONTRADO", mensagem: "Título de eleitor não encontrado." };
    if (!bool(el.ativo)) return { ok: false, motivo: "INATIVO", mensagem: "Inscrição do eleitor inativa.", eleitorNome: el.nome };
    if (el.zona !== zona || el.secao !== secao) {
      return { ok: false, motivo: "OUTRA_SECAO", mensagem: `Eleitor pertence à zona ${el.zona}, seção ${el.secao}.`, eleitorNome: el.nome, zonaSecao: { zona: el.zona, secao: el.secao } };
    }
    if (this.db.get("SELECT 1 FROM comparecimento WHERE eleicao_id=? AND eleitor_id=?", [e.id, el.id])) {
      return { ok: false, motivo: "JA_VOTOU", mensagem: "Eleitor já votou nesta eleição.", eleitorNome: el.nome };
    }
    if (this.db.get("SELECT 1 FROM liberacao WHERE zona=? AND secao=? AND status='LIBERADA'", [zona, secao])) {
      return { ok: false, motivo: "URNA_OCUPADA", mensagem: "Há um eleitor votando nesta urna. Aguarde." };
    }
    const dedos = el.dedos ? String(el.dedos).split(",") : [];
    return { ok: true, eleitor: { id: el.id, nome: el.nome, titulo: el.titulo, zona: el.zona, secao: el.secao, temBiometria: dedos.length > 0, dedos } };
  }

  verificarBiometria(zona: number, secao: number, eleitorId: number, amostra: string): { ok: boolean; distancia: number } {
    const templates = this.db.all<{ template: string }>("SELECT template FROM biometria WHERE eleitor_id = ?", [eleitorId]);
    if (!templates.length) return erro("Eleitor sem biometria cadastrada.");
    if (!/^[0-9a-f]{64}$/.test(amostra ?? "")) return erro("Leitura inválida.");
    const melhor = templates.map((t) => compararAmostra(t.template, amostra)).sort((a, b) => a.distancia - b.distancia)[0];
    if (!melhor.ok) {
      const e = this.eleicaoAtiva();
      this.db.run("INSERT INTO ocorrencia (eleicao_id, zona, secao, tipo, detalhe, data) VALUES (?,?,?,?,?,?)", [e?.id ?? null, zona, secao, "BIOMETRIA_NAO_RECONHECIDA", `eleitor ${eleitorId}`, agora()]);
    }
    return melhor;
  }

  /** Auxiliar da simulação: lista os eleitores da seção (para a "fila" do painel de simulação). */
  eleitoresDaSecao(zona: number, secao: number): { id: number; nome: string; titulo: string; dedos: string[]; votou: boolean }[] {
    if (!this.opts.permitirSimulacao) return erro("A simulação está desabilitada neste servidor.");
    const e = this.eleicaoAtiva();
    return this.db
      .all<any>(
        `SELECT e.id, e.nome, e.titulo, (SELECT group_concat(dedo) FROM biometria b WHERE b.eleitor_id = e.id) dedos,
                ${e ? "EXISTS(SELECT 1 FROM comparecimento c WHERE c.eleicao_id = ? AND c.eleitor_id = e.id)" : "0"} votou
         FROM eleitor e WHERE e.zona = ? AND e.secao = ? AND e.ativo = 1 ORDER BY e.nome`,
        e ? [e.id, zona, secao] : [zona, secao],
      )
      .map((r) => ({ id: r.id, nome: r.nome, titulo: r.titulo, dedos: r.dedos ? String(r.dedos).split(",") : [], votou: !!r.votou }));
  }

  /** Auxiliar da simulação: devolve a leitura que o sensor obteria do dedo informado. */
  amostraSimulada(eleitorId: number, dedo: string, qualidade: QualidadeLeitura = "boa"): string {
    if (!this.opts.permitirSimulacao) return erro("A simulação de digitais está desabilitada neste servidor.");
    const t = this.db.get<{ template: string }>("SELECT template FROM biometria WHERE eleitor_id=? AND dedo=?", [eleitorId, dedo]);
    if (!t) return erro("Este dedo não está cadastrado para o eleitor.");
    return simularAmostra(t.template, qualidade);
  }

  /** Auxiliar da simulação: leitura de uma pessoa "qualquer" (não cadastrada). */
  amostraAleatoria(): string {
    if (!this.opts.permitirSimulacao) return erro("A simulação de digitais está desabilitada neste servidor.");
    return gerarTemplate();
  }

  liberarEleitor(zona: number, secao: number, eleitorId: number, metodo: "BIOMETRIA" | "MANUAL", justificativa?: string): { id: string } {
    const e = this.eleicaoAtiva();
    if (!e) return erro("Não há eleição ativa.");
    const el = this.db.get<any>("SELECT * FROM eleitor WHERE id = ?", [eleitorId]);
    if (!el || !bool(el.ativo)) return erro("Eleitor inválido.");
    if (el.zona !== zona || el.secao !== secao) return erro("O eleitor não pertence a esta seção.");
    if (this.db.get("SELECT 1 FROM comparecimento WHERE eleicao_id=? AND eleitor_id=?", [e.id, eleitorId])) return erro("Eleitor já votou nesta eleição.");
    if (metodo === "MANUAL" && txt(justificativa).length < 5) return erro("Informe a justificativa da liberação manual (mín. 5 caracteres).");
    const id = crypto.randomUUID();
    try {
      this.db.transaction(() => {
        this.db.run("INSERT INTO liberacao (id, eleicao_id, eleitor_id, zona, secao, metodo, justificativa, status, criada_em) VALUES (?,?,?,?,?,?,?, 'LIBERADA', ?)", [id, e.id, eleitorId, zona, secao, metodo, nulavel(justificativa), agora()]);
        if (metodo === "MANUAL") this.db.run("INSERT INTO ocorrencia (eleicao_id, zona, secao, tipo, detalhe, data) VALUES (?,?,?,?,?,?)", [e.id, zona, secao, "LIBERACAO_MANUAL", txt(justificativa), agora()]);
      });
    } catch (err: any) {
      if (/UNIQUE/i.test(String(err?.message))) return erro("Já há um eleitor votando nesta urna.");
      throw err;
    }
    this.emitir({ tipo: "liberacao", zona, secao });
    return { id };
  }

  cancelarLiberacao(liberacaoId: string): void {
    const l = this.db.get<any>("SELECT * FROM liberacao WHERE id = ? AND status = 'LIBERADA'", [liberacaoId]);
    if (!l) return;
    this.db.run("UPDATE liberacao SET status='CANCELADA', concluida_em=? WHERE id=?", [agora(), liberacaoId]);
    this.db.run("INSERT INTO ocorrencia (eleicao_id, zona, secao, tipo, detalhe, data) VALUES (?,?,?,?,?,?)", [l.eleicao_id, l.zona, l.secao, "LIBERACAO_CANCELADA", null, agora()]);
    this.emitir({ tipo: "cancelada", zona: l.zona, secao: l.secao });
  }

  obterComprovante(eleitorId: number): { eleitorNome: string; titulo: string; zona: number; secao: number; eleicao: string; data: string; protocolo: string } | null {
    const r = this.db.get<any>(
      "SELECT c.*, el.nome, el.titulo, e.nome eleicao FROM comparecimento c JOIN eleitor el ON el.id=c.eleitor_id JOIN eleicao e ON e.id=c.eleicao_id WHERE c.eleitor_id=? ORDER BY c.data DESC LIMIT 1",
      [eleitorId],
    );
    if (!r) return null;
    const protocolo = `${r.eleicao_id}${String(r.eleitor_id).padStart(5, "0")}${r.data.replace(/\D/g, "").slice(-6)}`;
    return { eleitorNome: r.nome, titulo: r.titulo, zona: r.zona, secao: r.secao, eleicao: r.eleicao, data: r.data, protocolo };
  }

  // =============================================================== urna
  estadoUrna(zona: number, secao: number): EstadoUrna {
    const e = this.eleicaoAtiva();
    const s = this.db.get<Secao>("SELECT zona, numero, local FROM secao WHERE zona=? AND numero=?", [zona, secao]) ?? null;
    const l = e ? this.db.get<any>("SELECT id FROM liberacao WHERE zona=? AND secao=? AND status='LIBERADA'", [zona, secao]) : undefined;
    return { eleicao: e ? { id: e.id, nome: e.nome, turno: e.turno, cargos: e.cargos } : null, liberacao: l ? { id: l.id } : null, secao: s };
  }

  consultarNumero(eleicaoId: number, cargo: string, numero: string): ConsultaNumero {
    const n = (numero ?? "").replace(/\D/g, "");
    const cfg = this.db.get<any>("SELECT digitos FROM eleicao_cargo WHERE eleicao_id=? AND cargo=?", [eleicaoId, cargo]);
    if (!cfg) return { candidato: null, partido: null };
    const partido = n.length >= 2 ? this.db.get<any>("SELECT sigla, nome FROM partido WHERE numero = ?", [Number(n.slice(0, 2))]) : undefined;
    let candidato: ConsultaNumero["candidato"] = null;
    if (n.length === cfg.digitos) {
      const c = this.db.get<any>("SELECT c.nome, c.vice, c.foto, p.sigla, p.nome partido FROM candidato c JOIN partido p ON p.numero = c.partido_numero WHERE c.eleicao_id=? AND c.cargo=? AND c.numero=?", [eleicaoId, cargo, n]);
      if (c) candidato = { nome: c.nome, vice: c.vice, partidoSigla: c.sigla, partidoNome: c.partido, foto: c.foto };
    }
    return { candidato, partido: partido ? { sigla: partido.sigla, nome: partido.nome } : null };
  }

  /** Lista (pública) dos candidatos de um cargo em eleição ATIVA, para a tela de apoio ao eleitor. */
  candidatosDoCargo(eleicaoId: number, cargo: string): CandidatoUrna[] {
    const e = this.db.get<any>("SELECT status FROM eleicao WHERE id = ?", [eleicaoId]);
    if (!e || e.status !== "ATIVA") return [];
    return this.db
      .all("SELECT c.numero, c.nome, c.vice, c.foto, p.sigla, p.nome partido FROM candidato c JOIN partido p ON p.numero = c.partido_numero WHERE c.eleicao_id=? AND c.cargo=? ORDER BY c.numero", [eleicaoId, cargo])
      .map((c: any) => ({ numero: c.numero, nome: c.nome, vice: c.vice, foto: c.foto, partidoSigla: c.sigla, partidoNome: c.partido }));
  }

  registrarVoto(liberacaoId: string, votos: VotoEntrada[]): { ok: true } {
    const l = this.db.get<any>("SELECT * FROM liberacao WHERE id = ? AND status = 'LIBERADA'", [liberacaoId]);
    if (!l) return erro("Liberação inválida ou já utilizada.", "LIBERACAO");
    const e = this.obterEleicao(l.eleicao_id);
    if (!e || e.status !== "ATIVA") return erro("A eleição não está ativa.");
    const esperados = e.cargos.map((c) => c.cargo);
    const recebidos = (votos ?? []).map((v) => v.cargo);
    if (esperados.length !== recebidos.length || !esperados.every((c) => recebidos.includes(c))) return erro("O voto deve conter todos os cargos da eleição.");

    this.db.transaction(() => {
      for (const v of votos) {
        const cfg = e.cargos.find((c) => c.cargo === v.cargo)!;
        let numero: string | null = null;
        let partido: number | null = null;
        let tipo = v.tipo;
        if (tipo === "CANDIDATO") {
          const c = this.db.get<any>("SELECT partido_numero FROM candidato WHERE eleicao_id=? AND cargo=? AND numero=?", [e.id, v.cargo, v.numero ?? ""]);
          if (!c) return erro(`Candidato inexistente para ${v.cargo}.`);
          numero = v.numero!;
          partido = c.partido_numero;
        } else if (tipo === "LEGENDA") {
          if (!cfg.legenda) return erro(`${v.cargo} não admite voto de legenda.`);
          partido = Number((v.numero ?? "").slice(0, 2));
          if (!this.db.get("SELECT 1 FROM partido WHERE numero = ?", [partido])) tipo = "NULO", (partido = null);
        } else if (tipo !== "BRANCO" && tipo !== "NULO") {
          return erro("Tipo de voto inválido.");
        }
        this.db.run("INSERT INTO voto (id, eleicao_id, zona, secao, cargo, tipo, numero, partido_numero) VALUES (?,?,?,?,?,?,?,?)", [crypto.randomUUID(), e.id, l.zona, l.secao, v.cargo, tipo, numero, partido]);
      }
      this.db.run("INSERT INTO comparecimento (eleicao_id, eleitor_id, zona, secao, metodo, data) VALUES (?,?,?,?,?,?)", [e.id, l.eleitor_id, l.zona, l.secao, l.metodo, agora()]);
      this.db.run("UPDATE liberacao SET status='CONCLUIDA', concluida_em=? WHERE id=?", [agora(), liberacaoId]);
    });
    this.emitir({ tipo: "voto", zona: l.zona, secao: l.secao });
    return { ok: true };
  }

  // =============================================================== apuração / relatórios
  private resultados(eleicaoId: number, zona?: number, secao?: number): ResultadoCargo[] {
    const e = this.obterEleicao(eleicaoId)!;
    const filtro = (extra: string[] = []) => {
      const w = ["eleicao_id = ?", ...extra];
      const p: number[] = [eleicaoId];
      if (zona) { w.push("zona = ?"); p.push(zona); }
      if (secao) { w.push("secao = ?"); p.push(secao); }
      return { where: w.join(" AND "), p };
    };
    return e.cargos.map((cfg) => {
      const candidatos = this.db
        .all<any>("SELECT c.id, c.numero, c.nome, c.vice, c.partido_numero, p.sigla FROM candidato c JOIN partido p ON p.numero = c.partido_numero WHERE c.eleicao_id=? AND c.cargo=?", [eleicaoId, cfg.cargo])
        .map((c) => ({ id: c.id, numero: c.numero, nome: c.nome, vice: c.vice, partidoNumero: c.partido_numero, partidoSigla: c.sigla }));
      const f1 = filtro(["cargo = ?", "tipo = 'CANDIDATO'"]);
      const nominais = new Map<string, number>();
      for (const r of this.db.all<any>(`SELECT numero, COUNT(*) n FROM voto WHERE ${f1.where} GROUP BY numero`, [...f1.p.slice(0, 1), cfg.cargo, ...f1.p.slice(1)])) nominais.set(r.numero, r.n);
      const f2 = filtro(["cargo = ?", "tipo = 'LEGENDA'"]);
      const legenda = new Map<number, number>();
      for (const r of this.db.all<any>(`SELECT partido_numero, COUNT(*) n FROM voto WHERE ${f2.where} GROUP BY partido_numero`, [...f2.p.slice(0, 1), cfg.cargo, ...f2.p.slice(1)])) legenda.set(r.partido_numero, r.n);
      const conta = (tipo: string) => {
        const f = filtro(["cargo = ?", "tipo = ?"]);
        return this.db.get<{ n: number }>(`SELECT COUNT(*) n FROM voto WHERE ${f.where}`, [...f.p.slice(0, 1), cfg.cargo, tipo, ...f.p.slice(1)])!.n;
      };
      return apurarCargo({ cargo: cfg.cargo, vagas: cfg.vagas, legendaPermitida: cfg.legenda, turno: e.turno, candidatos, nominaisPorNumero: nominais, legendaPorPartido: legenda, brancos: conta("BRANCO"), nulos: conta("NULO") });
    });
  }

  private contagens(eleicaoId: number, zona?: number, secao?: number) {
    const w = ["ativo = 1"];
    const p: number[] = [];
    const wc = ["eleicao_id = ?"];
    const pc: number[] = [eleicaoId];
    if (zona) { w.push("zona = ?"); p.push(zona); wc.push("zona = ?"); pc.push(zona); }
    if (secao) { w.push("secao = ?"); p.push(secao); wc.push("secao = ?"); pc.push(secao); }
    const aptos = this.db.get<{ n: number }>(`SELECT COUNT(*) n FROM eleitor WHERE ${w.join(" AND ")}`, p)!.n;
    const compareceram = this.db.get<{ n: number }>(`SELECT COUNT(*) n FROM comparecimento WHERE ${wc.join(" AND ")}`, pc)!.n;
    const porBio = this.db.get<{ n: number }>(`SELECT COUNT(*) n FROM comparecimento WHERE ${wc.join(" AND ")} AND metodo='BIOMETRIA'`, pc)!.n;
    return { aptos, compareceram, porBiometria: porBio, manuais: compareceram - porBio };
  }

  apurar(eleicaoId: number, filtro: { zona?: number; secao?: number } = {}): Apuracao {
    const e = this.obterEleicao(eleicaoId);
    if (!e) return erro("Eleição não encontrada.");
    const c = this.contagens(eleicaoId, filtro.zona, filtro.secao);
    return {
      eleicao: { id: e.id, nome: e.nome, turno: e.turno, status: e.status },
      filtro,
      eleitoresAptos: c.aptos,
      compareceram: c.compareceram,
      abstencoes: Math.max(0, c.aptos - c.compareceram),
      resultados: this.resultados(eleicaoId, filtro.zona, filtro.secao),
    };
  }

  boletim(eleicaoId: number, zona: number, secao: number): Boletim {
    const e = this.obterEleicao(eleicaoId);
    if (!e) return erro("Eleição não encontrada.");
    const s = this.db.get<Secao>("SELECT zona, numero, local FROM secao WHERE zona=? AND numero=?", [zona, secao]);
    if (!s) return erro("Seção não encontrada.");
    const c = this.contagens(eleicaoId, zona, secao);
    const oc = this.db.all<any>("SELECT tipo, detalhe, data FROM ocorrencia WHERE eleicao_id=? AND zona=? AND secao=? ORDER BY data", [eleicaoId, zona, secao]);
    return {
      eleicao: { id: e.id, nome: e.nome, turno: e.turno, status: e.status },
      secao: s,
      eleitoresAptos: c.aptos,
      compareceram: c.compareceram,
      porBiometria: c.porBiometria,
      liberadosManualmente: c.manuais,
      resultados: this.resultados(eleicaoId, zona, secao),
      ocorrencias: oc,
      geradoEm: agora(),
    };
  }

  resumoGeral(): ResumoGeral {
    const n = (t: string) => this.db.get<{ n: number }>(`SELECT COUNT(*) n FROM ${t}`)!.n;
    const a = this.eleicaoAtiva();
    return {
      partidos: n("partido"), coligacoes: n("coligacao"), eleitores: n("eleitor"), secoes: n("secao"), candidatos: n("candidato"), eleicoes: n("eleicao"),
      eleicaoAtiva: a
        ? {
            id: a.id, nome: a.nome, turno: a.turno, iniciadaEm: a.iniciadaEm,
            compareceram: this.db.get<{ n: number }>("SELECT COUNT(*) n FROM comparecimento WHERE eleicao_id=?", [a.id])!.n,
            aptos: this.db.get<{ n: number }>("SELECT COUNT(*) n FROM eleitor WHERE ativo=1")!.n,
          }
        : null,
    };
  }

  // =============================================================== dados de demonstração
  private popularDemo(): void {
    const db = this.db;
    db.transaction(() => {
      const col1 = db.run("INSERT INTO coligacao (nome) VALUES ('Frente Planalto Viva')").lastId;
      const col2 = db.run("INSERT INTO coligacao (nome) VALUES ('União Cidadã por Brasília')").lastId;
      const partidos: [number, string, string, number | null][] = [
        [11, "PAC", "Partido da Ação Cidadã", col1],
        [22, "PDS", "Partido Democrático Social", col1],
        [33, "PRN", "Partido Renovação Nacional", col2],
        [44, "PUB", "Partido União Brasileira", col2],
        [55, "PIN", "Partido da Inovação", null],
        [77, "PEC", "Partido Ecológico Cidadão", null],
      ];
      for (const p of partidos) db.run("INSERT INTO partido (numero, sigla, nome, coligacao_id) VALUES (?,?,?,?)", p);

      db.run("INSERT INTO secao (zona, numero, local) VALUES (1,1,'Escola Classe Exemplo — Sala 1')");
      db.run("INSERT INTO secao (zona, numero, local) VALUES (1,2,'Escola Classe Exemplo — Sala 2')");
      db.run("INSERT INTO secao (zona, numero, local) VALUES (1,3,'Centro de Ensino Modelo — Sala 1')");

      const nomes = [
        "Ana Beatriz Moreira Lima", "Carlos Eduardo Pacheco", "Daniela Ferreira Souza", "Eduardo Nogueira Santos", "Fernanda Castro Ribeiro",
        "Gustavo Henrique Almeida", "Helena Cristina Duarte", "Igor Martins Carvalho", "Juliana Rocha Teixeira", "Lucas Andrade Barros",
        "Mariana Oliveira Campos", "Natália Pires Cardoso", "Otávio Ramos Monteiro", "Patrícia Gomes Farias", "Rafael Siqueira Dias",
        "Sabrina Freitas Antunes", "Thiago Bastos Medeiros", "Vanessa Cunha Lacerda",
      ];
      nomes.forEach((nome, idx) => {
        const secao = (idx % 3) + 1;
        const titulo = gerarTitulo(30211 + idx * 137);
        const ano = 1960 + ((idx * 7) % 40);
        const id = db.run(
          "INSERT INTO eleitor (titulo, nome, nascimento, cep, logradouro, bairro, cidade, uf, zona, secao, ativo) VALUES (?,?,?,?,?,?,?,?,?,?,1)",
          [titulo, nome, `${ano}-${String((idx % 12) + 1).padStart(2, "0")}-${String((idx % 27) + 1).padStart(2, "0")}`, "70040902", "Praça dos Três Poderes", "Zona Cívico-Administrativa", "Brasília", "DF", 1, secao],
        ).lastId;
        // o último eleitor fica sem biometria (para demonstrar a liberação manual)
        if (idx < nomes.length - 1) {
          db.run("INSERT INTO biometria (eleitor_id, dedo, template, criado_em) VALUES (?,?,?,?)", [id, "D1", gerarTemplate(), agora()]);
          db.run("INSERT INTO biometria (eleitor_id, dedo, template, criado_em) VALUES (?,?,?,?)", [id, "D2", gerarTemplate(), agora()]);
        }
      });

      const eleicao = db.run("INSERT INTO eleicao (nome, tipo, turno, status, criada_em, iniciada_em) VALUES (?,?,?,?,?,?)", ["Eleição Municipal Simulada", "MUNICIPAL", 1, "ATIVA", agora(), agora()]).lastId;
      const preset = presetPorChave("MUNICIPAL")!;
      preset.cargos.forEach((c, i) => db.run("INSERT INTO eleicao_cargo (eleicao_id, ordem, cargo, digitos, vagas, legenda) VALUES (?,?,?,?,?,?)", [eleicao, i + 1, c.cargo, c.digitos, c.cargo === "Vereador" ? 3 : c.vagas, c.legenda ? 1 : 0]));

      const prefeitos: [number, string, string][] = [
        [11, "Marcos Vinícius Tavares", "Helga Prado"], [22, "Luciana Andrade Brito", "Sérgio Matos"], [33, "Roberto Carvalho Neto", "Cláudia Reis"],
        [44, "Simone Aguiar Peixoto", "Walter Lins"], [55, "Davi Nascimento Cruz", "Isabel Furtado"],
      ];
      for (const [pn, nome, vice] of prefeitos) db.run("INSERT INTO candidato (eleicao_id, cargo, numero, nome, vice, partido_numero, foto) VALUES (?,?,?,?,?,?,?)", [eleicao, "Prefeito", String(pn), nome, vice, pn, avatarDataUri(nome)]);

      const vereadores: [number, string, string][] = [
        [11, "111", "Beto do Bairro"], [11, "222", "Dra. Cíntia Vale"], [11, "333", "Prof. Anselmo"],
        [22, "123", "Joana da Feira"], [22, "456", "Marcelo Pinheiro"], [22, "789", "Rita Albuquerque"],
        [33, "101", "Cabo Fagner"], [33, "202", "Sandra Moura"], [33, "303", "Valdir Ramos"],
        [44, "014", "Tânia Bezerra"], [44, "028", "Paulo Sampaio"], [44, "035", "Eliane Corrêa"],
        [55, "555", "Gabriel Tech"], [55, "100", "Léa Fontes"], [55, "200", "Nelson Brandão"],
        [77, "770", "Clara Verde"], [77, "771", "Zeca da Horta"],
      ];
      for (const [pn, suf, nome] of vereadores) db.run("INSERT INTO candidato (eleicao_id, cargo, numero, nome, vice, partido_numero, foto) VALUES (?,?,?,?,?,?,?)", [eleicao, "Vereador", `${pn}${suf}`, nome, null, pn, avatarDataUri(nome)]);
    });
  }
}
