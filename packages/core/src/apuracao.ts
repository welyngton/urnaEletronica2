import { CARGOS_COM_2_TURNO } from "./presets";
import type { LinhaCandidato, LinhaPartido, ResultadoCargo } from "./types";

export interface EntradaApuracao {
  cargo: string;
  vagas: number;
  legendaPermitida: boolean;
  turno: number;
  candidatos: { id: number; numero: string; nome: string; vice: string | null; partidoNumero: number; partidoSigla: string }[];
  /** contagem agregada de votos nominais por número de candidato */
  nominaisPorNumero: Map<string, number>;
  legendaPorPartido: Map<number, number>;
  brancos: number;
  nulos: number;
}

const arred = (n: number, c = 2) => Math.round(n * 10 ** c) / 10 ** c;

/** Apuração de um cargo. Proporcional: quociente eleitoral/partidário + maiores médias (regra simplificada). */
export function apurarCargo(e: EntradaApuracao): ResultadoCargo {
  const nominais = [...e.nominaisPorNumero.values()].reduce((a, b) => a + b, 0);
  const legenda = [...e.legendaPorPartido.values()].reduce((a, b) => a + b, 0);
  const validos = nominais + legenda;
  const proporcional = e.legendaPermitida;

  const linhas: LinhaCandidato[] = e.candidatos.map((c) => {
    const votos = e.nominaisPorNumero.get(c.numero) ?? 0;
    return {
      candidatoId: c.id,
      numero: c.numero,
      nome: c.nome,
      vice: c.vice,
      partidoNumero: c.partidoNumero,
      partidoSigla: c.partidoSigla,
      votos,
      percentual: validos ? arred((votos / validos) * 100) : 0,
      eleito: false,
      segundoTurno: false,
    };
  });
  linhas.sort((a, b) => b.votos - a.votos || a.numero.localeCompare(b.numero));

  // partidos
  const mapaPartidos = new Map<number, LinhaPartido>();
  for (const l of linhas) {
    const p = mapaPartidos.get(l.partidoNumero) ?? { partidoNumero: l.partidoNumero, sigla: l.partidoSigla, votosNominais: 0, votosLegenda: 0, total: 0, cadeiras: 0 };
    p.votosNominais += l.votos;
    mapaPartidos.set(l.partidoNumero, p);
  }
  for (const [num, v] of e.legendaPorPartido) {
    const p = mapaPartidos.get(num) ?? { partidoNumero: num, sigla: `#${num}`, votosNominais: 0, votosLegenda: 0, total: 0, cadeiras: 0 };
    p.votosLegenda += v;
    mapaPartidos.set(num, p);
  }
  const partidos = [...mapaPartidos.values()];
  for (const p of partidos) p.total = p.votosNominais + p.votosLegenda;
  partidos.sort((a, b) => b.total - a.total);

  let quocienteEleitoral: number | null = null;
  let maioriaAbsoluta: boolean | null = null;
  let observacao: string | null = null;

  if (validos === 0) {
    observacao = "Sem votos válidos apurados.";
  } else if (proporcional) {
    quocienteEleitoral = Math.floor(validos / e.vagas) || 1;
    // um partido não pode ter mais cadeiras que candidatos votados; o excedente vai para as sobras
    const teto = (p: LinhaPartido) => linhas.filter((l) => l.partidoNumero === p.partidoNumero && l.votos > 0).length;
    let distribuidas = 0;
    for (const p of partidos) {
      p.cadeiras = Math.min(Math.floor(p.total / quocienteEleitoral), teto(p));
      distribuidas += p.cadeiras;
    }
    // sobras: maiores médias (votos / (cadeiras + 1))
    while (distribuidas < e.vagas) {
      let melhor: LinhaPartido | null = null;
      let melhorMedia = -1;
      for (const p of partidos) {
        if (p.total === 0 || p.cadeiras >= teto(p)) continue;
        const m = p.total / (p.cadeiras + 1);
        if (m > melhorMedia) {
          melhorMedia = m;
          melhor = p;
        }
      }
      if (!melhor) break;
      melhor.cadeiras++;
      distribuidas++;
    }
    for (const p of partidos) {
      const doPartido = linhas.filter((l) => l.partidoNumero === p.partidoNumero && l.votos > 0);
      doPartido.slice(0, p.cadeiras).forEach((l) => (l.eleito = true));
    }
    const eleitos = linhas.filter((l) => l.eleito).length;
    if (eleitos < e.vagas) observacao = `Apenas ${eleitos} de ${e.vagas} vagas foram preenchidas (candidatos insuficientes).`;
    else observacao = "Regra simplificada: quociente eleitoral/partidário e sobras por maiores médias (sem cláusulas de desempenho mínimo).";
  } else {
    const topo = linhas.filter((l) => l.votos > 0).slice(0, e.vagas);
    const lider = linhas[0];
    const comSegundoTurno = e.turno === 1 && CARGOS_COM_2_TURNO.has(e.cargo) && e.vagas === 1;
    if (comSegundoTurno && lider) {
      maioriaAbsoluta = lider.votos / validos > 0.5;
      if (maioriaAbsoluta) {
        lider.eleito = true;
        observacao = "Eleito no 1º turno por maioria absoluta dos votos válidos.";
      } else {
        linhas.filter((l) => l.votos > 0).slice(0, 2).forEach((l) => (l.segundoTurno = true));
        observacao = "Sem maioria absoluta: haverá 2º turno entre os dois mais votados.";
      }
    } else {
      topo.forEach((l) => (l.eleito = true));
      if (e.turno === 2 && lider && lider.votos > 0 && linhas[1] && lider.votos === linhas[1].votos) observacao = "Empate: requer desempate.";
    }
  }

  return {
    cargo: e.cargo,
    vagas: e.vagas,
    proporcional,
    votosTotais: validos + e.brancos + e.nulos,
    nominais,
    legenda,
    brancos: e.brancos,
    nulos: e.nulos,
    validos,
    candidatos: linhas,
    partidos,
    quocienteEleitoral,
    maioriaAbsoluta,
    observacao,
  };
}
