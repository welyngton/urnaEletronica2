import { describe, expect, it } from "vitest";
import { criarServico, type Motor } from "./helpers";
import { ErroNegocio } from "../src/erros";
import { apurarCargo } from "../src/apuracao";
import { tituloValido, gerarTitulo } from "../src/titulo";
import { compararAmostra, gerarTemplate, simularAmostra } from "../src/biometria";

describe.each<Motor>(["node:sqlite", "sql.js"])("fluxo completo (%s)", (motor) => {
  it("vota ponta a ponta: identifica, biometria, libera, vota, apura", async () => {
    const { svc, eventos } = await criarServico(motor);
    const e = svc.listarEleicoes()[0];
    expect(e.status).toBe("ATIVA");

    const eleitor = svc.listarEleitores({ zona: 1, secao: 1 })[0];
    const id = svc.identificarEleitor(1, 1, eleitor.titulo);
    expect(id.ok).toBe(true);

    // digital de outra pessoa é recusada; a correta é aceita
    const errada = svc.verificarBiometria(1, 1, eleitor.id, svc.amostraAleatoria());
    expect(errada.ok).toBe(false);
    const ruim = svc.verificarBiometria(1, 1, eleitor.id, svc.amostraSimulada(eleitor.id, "D1", "ruim"));
    expect(ruim.ok).toBe(false);
    const boa = svc.verificarBiometria(1, 1, eleitor.id, svc.amostraSimulada(eleitor.id, "D2", "boa"));
    expect(boa.ok).toBe(true);

    const { id: lib } = svc.liberarEleitor(1, 1, eleitor.id, "BIOMETRIA");
    expect(svc.estadoUrna(1, 1).liberacao?.id).toBe(lib);
    expect(svc.identificarEleitor(1, 1, svc.listarEleitores({ zona: 1, secao: 1 })[1].titulo).ok).toBe(false); // urna ocupada

    // consultar números
    const pref = svc.consultarNumero(e.id, "Prefeito", "11");
    expect(pref.candidato?.nome).toContain("Marcos");
    expect(svc.consultarNumero(e.id, "Vereador", "11999").candidato).toBeNull();
    expect(svc.consultarNumero(e.id, "Vereador", "11999").partido?.sigla).toBe("PAC");
    const lista = svc.candidatosDoCargo(e.id, "Prefeito");
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.map((c) => c.numero)).toContain("11");

    svc.registrarVoto(lib, [
      { cargo: "Vereador", tipo: "CANDIDATO", numero: "11111" },
      { cargo: "Prefeito", tipo: "CANDIDATO", numero: "11" },
    ]);
    expect(() => svc.registrarVoto(lib, [])).toThrow(ErroNegocio); // não reutiliza liberação
    expect(svc.identificarEleitor(1, 1, eleitor.titulo)).toMatchObject({ ok: false, motivo: "JA_VOTOU" });
    expect(eventos.some((x) => x.tipo === "voto")).toBe(true);

    const ap = svc.apurar(e.id);
    expect(ap.compareceram).toBe(1);
    const prefeito = ap.resultados.find((r) => r.cargo === "Prefeito")!;
    expect(prefeito.candidatos[0]).toMatchObject({ numero: "11", votos: 1, eleito: true });
    expect(svc.boletim(e.id, 1, 1).porBiometria).toBe(1);
  });

  it("voto é anônimo: tabela voto não referencia o eleitor", async () => {
    const { svc, db } = await criarServico(motor);
    const cols = db.all<{ name: string }>("PRAGMA table_info(voto)").map((c) => c.name);
    expect(cols).not.toContain("eleitor_id");
    expect(cols).not.toContain("data");
    expect(svc.listarEleicoes().length).toBe(1);
  });

  it("liberação manual exige justificativa e vira ocorrência", async () => {
    const { svc } = await criarServico(motor);
    const semBio = svc.listarEleitores({ zona: 1, secao: 3 }).find((e) => e.dedos.length === 0)!;
    expect(() => svc.liberarEleitor(1, 3, semBio.id, "MANUAL", "")).toThrow(ErroNegocio);
    svc.liberarEleitor(1, 3, semBio.id, "MANUAL", "Digital não reconhecida; documento com foto conferido");
    svc.cancelarLiberacao(svc.estadoMesario(1, 3).liberacao!.id);
    const b = svc.boletim(svc.listarEleicoes()[0].id, 1, 3);
    expect(b.ocorrencias.map((o) => o.tipo)).toEqual(["LIBERACAO_MANUAL", "LIBERACAO_CANCELADA"]);
  });

  it("eleitor de outra seção é recusado", async () => {
    const { svc } = await criarServico(motor);
    const e = svc.listarEleitores({ zona: 1, secao: 2 })[0];
    expect(svc.identificarEleitor(1, 1, e.titulo)).toMatchObject({ ok: false, motivo: "OUTRA_SECAO" });
    expect(() => svc.liberarEleitor(1, 1, e.id, "BIOMETRIA")).toThrow(ErroNegocio);
  });

  it("valida regras de candidato e ciclo de vida da eleição", async () => {
    const { svc } = await criarServico(motor, false);
    svc.salvarPartido({ numero: 13, sigla: "TST", nome: "Partido Teste", coligacaoId: null, novo: true });
    expect(() => svc.salvarPartido({ numero: 13, sigla: "X", nome: "Y", coligacaoId: null, novo: true })).toThrow(/Já existe/);
    const el = svc.criarEleicaoDePreset("MUNICIPAL");
    expect(() => svc.ativarEleicao(el.id)).toThrow(/ao menos um candidato/);
    expect(() => svc.salvarCandidato({ eleicaoId: el.id, cargo: "Vereador", numero: "13", nome: "A", vice: null, partidoNumero: 13, foto: null })).toThrow(/5 dígitos/);
    expect(() => svc.salvarCandidato({ eleicaoId: el.id, cargo: "Vereador", numero: "14123", nome: "A", vice: null, partidoNumero: 13, foto: null })).toThrow(/começar/);
    svc.salvarCandidato({ eleicaoId: el.id, cargo: "Vereador", numero: "13123", nome: "Fulano", vice: null, partidoNumero: 13, foto: null });
    expect(() => svc.salvarCandidato({ eleicaoId: el.id, cargo: "Vereador", numero: "13123", nome: "Outro", vice: null, partidoNumero: 13, foto: null })).toThrow(/Já existe/);
    svc.ativarEleicao(el.id);
    expect(() => svc.criarEleicaoDePreset("GERAL") && svc.ativarEleicao(svc.listarEleicoes()[0].id)).toThrow();
    expect(() => svc.excluirEleicao(el.id)).toThrow(/Encerre/);
    svc.encerrarEleicao(el.id);
    svc.excluirEleicao(el.id);
  });

  it("autentica usuários padrão e protege o último admin", async () => {
    const { svc } = await criarServico(motor, false);
    expect((await svc.autenticar("admin", "admin")).perfil).toBe("admin");
    await expect(svc.autenticar("admin", "errada")).rejects.toThrow(/incorretos/);
    const admin = svc.listarUsuarios().find((u) => u.login === "admin")!;
    expect(() => svc.excluirUsuario(admin.id)).toThrow(/ao menos um administrador/);
  });
});

describe("apuração", () => {
  it("proporcional: quociente eleitoral e maiores médias", () => {
    const r = apurarCargo({
      cargo: "Vereador", vagas: 5, legendaPermitida: true, turno: 1,
      candidatos: [
        { id: 1, numero: "11111", nome: "A1", vice: null, partidoNumero: 11, partidoSigla: "AA" },
        { id: 2, numero: "11222", nome: "A2", vice: null, partidoNumero: 11, partidoSigla: "AA" },
        { id: 6, numero: "11333", nome: "A3", vice: null, partidoNumero: 11, partidoSigla: "AA" },
        { id: 3, numero: "22111", nome: "B1", vice: null, partidoNumero: 22, partidoSigla: "BB" },
        { id: 4, numero: "22222", nome: "B2", vice: null, partidoNumero: 22, partidoSigla: "BB" },
        { id: 5, numero: "33111", nome: "C1", vice: null, partidoNumero: 33, partidoSigla: "CC" },
      ],
      nominaisPorNumero: new Map([["11111", 38], ["11222", 20], ["11333", 2], ["22111", 25], ["22222", 5], ["33111", 8]]),
      legendaPorPartido: new Map([[11, 2]]),
      brancos: 3, nulos: 4,
    });
    expect(r.validos).toBe(100);
    expect(r.quocienteEleitoral).toBe(20);
    const cad = Object.fromEntries(r.partidos.map((p) => [p.sigla, p.cadeiras]));
    expect(cad).toEqual({ AA: 3, BB: 2, CC: 0 });
    expect(r.partidos.reduce((a, p) => a + p.cadeiras, 0)).toBe(5);
    expect(r.candidatos.filter((c) => c.eleito).length).toBe(5);
    expect(r.votosTotais).toBe(107);
  });

  it("majoritário: 2º turno quando ninguém passa de 50%", () => {
    const base = {
      cargo: "Prefeito", vagas: 1, legendaPermitida: false, turno: 1,
      candidatos: [
        { id: 1, numero: "11", nome: "A", vice: null, partidoNumero: 11, partidoSigla: "AA" },
        { id: 2, numero: "22", nome: "B", vice: null, partidoNumero: 22, partidoSigla: "BB" },
        { id: 3, numero: "33", nome: "C", vice: null, partidoNumero: 33, partidoSigla: "CC" },
      ],
      legendaPorPartido: new Map<number, number>(), brancos: 0, nulos: 0,
    };
    const r1 = apurarCargo({ ...base, nominaisPorNumero: new Map([["11", 45], ["22", 40], ["33", 15]]) });
    expect(r1.maioriaAbsoluta).toBe(false);
    expect(r1.candidatos.filter((c) => c.segundoTurno).map((c) => c.numero)).toEqual(["11", "22"]);
    const r2 = apurarCargo({ ...base, nominaisPorNumero: new Map([["11", 60], ["22", 30], ["33", 10]]) });
    expect(r2.candidatos[0].eleito).toBe(true);
  });
});

describe("título e biometria", () => {
  it("títulos gerados são válidos e adulterados não", () => {
    const t = gerarTitulo(12345);
    expect(tituloValido(t)).toBe(true);
    expect(tituloValido(t.slice(0, 11) + ((Number(t[11]) + 1) % 10))).toBe(false);
  });
  it("amostra boa casa, ruim e alheia não", () => {
    const t = gerarTemplate();
    expect(compararAmostra(t, simularAmostra(t, "boa")).ok).toBe(true);
    expect(compararAmostra(t, simularAmostra(t, "ruim")).ok).toBe(false);
    expect(compararAmostra(t, gerarTemplate()).ok).toBe(false);
  });
});
