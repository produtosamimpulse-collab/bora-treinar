import { EXERCICIOS } from './exercicios'
import { ehTempo } from './index'
import { REGIOES, type Regiao } from './regioes'
import { opcoesDeTroca } from './trocas'
import type { ItemTreino } from './tipos'

export type Fase = 'adaptacao' | 'volume' | 'forca' | 'leve'

export type Prescricao = { series: number; repeticoes: string; esforco: string; descansoSegundos: number }

export type ConfigFase = {
  nome: string
  semanas: number
  principal: Prescricao
  complementar: Prescricao
}

// O principal (o exercício pesado do começo) segue a fase: mais repetição na
// adaptação, menos e mais pesado na força. Os complementares ficam sempre na
// faixa de 12, que é onde exercício isolado rende.
export const FASES: Record<Fase, ConfigFase> = {
  adaptacao: {
    nome: 'Adaptação',
    semanas: 4,
    principal: { series: 3, repeticoes: '12', esforco: '70% de esforço', descansoSegundos: 60 },
    complementar: { series: 3, repeticoes: '12', esforco: '70% de esforço', descansoSegundos: 40 },
  },
  volume: {
    nome: 'Volume',
    semanas: 4,
    principal: { series: 4, repeticoes: '10', esforco: '80% de esforço', descansoSegundos: 75 },
    complementar: { series: 3, repeticoes: '12', esforco: '80% de esforço', descansoSegundos: 45 },
  },
  forca: {
    nome: 'Força',
    semanas: 4,
    principal: { series: 4, repeticoes: '8', esforco: '85% de esforço', descansoSegundos: 90 },
    complementar: { series: 3, repeticoes: '10', esforco: '80% de esforço', descansoSegundos: 60 },
  },
  leve: {
    nome: 'Semana leve',
    semanas: 1,
    principal: { series: 2, repeticoes: '12', esforco: '60% de esforço', descansoSegundos: 60 },
    complementar: { series: 2, repeticoes: '12', esforco: '60% de esforço', descansoSegundos: 40 },
  },
}

export type EstadoFase = {
  fase: Fase
  inicio: string
  rodada: number
  ciclo: number
  regioesDor: Regiao[]
}

export type RespostasFase = {
  dor: Regiao[]
  peso: 'leve' | 'no-ponto' | 'pesado'
}

export type Decisao = 'avanca' | 'volta'

// Uma semana de treino é fazer os 6 treinos da ficha, leve o tempo que levar.
// Faltou um dia, continua de onde parou: a fase conta treino feito, não dia
// do calendário.
export const TREINOS_POR_SEMANA = 6

// Ficou esse tanto de dias sem treinar, volta uma fase ao retomar.
export const DIAS_DE_PAUSA = 14

const PROXIMA: Record<Fase, Fase> = { adaptacao: 'volume', volume: 'forca', forca: 'leve', leve: 'volume' }
const ANTERIOR: Record<Fase, Fase> = { adaptacao: 'adaptacao', volume: 'adaptacao', forca: 'volume', leve: 'volume' }

const GRUPOS_SEM_FASE = new Set(['cardio', 'mobilidade'])

function diasEntre(inicio: string, hoje: string): number {
  const a = Date.parse(`${inicio}T00:00:00Z`)
  const b = Date.parse(`${hoje}T00:00:00Z`)
  return Math.floor((b - a) / 86_400_000)
}

export function estadoInicial(hoje: string): EstadoFase {
  return { fase: 'adaptacao', inicio: hoje, rodada: 0, ciclo: 0, regioesDor: [] }
}

export function treinosDaFase(fase: Fase): number {
  return FASES[fase].semanas * TREINOS_POR_SEMANA
}

// feitos = treinos concluídos desde o começo da fase.
export function semanaDaFase(estado: EstadoFase, feitos: number): { semana: number; feitosNaSemana: number } {
  const total = treinosDaFase(estado.fase)
  if (feitos >= total) return { semana: FASES[estado.fase].semanas, feitosNaSemana: TREINOS_POR_SEMANA }
  return { semana: Math.floor(feitos / TREINOS_POR_SEMANA) + 1, feitosNaSemana: feitos % TREINOS_POR_SEMANA }
}

export function faseTerminou(estado: EstadoFase, feitos: number): boolean {
  return feitos >= treinosDaFase(estado.fase)
}

export function decidir(respostas: RespostasFase): Decisao {
  return respostas.dor.length > 0 || respostas.peso === 'pesado' ? 'volta' : 'avanca'
}

export function proximoEstado(estado: EstadoFase, respostas: RespostasFase, hoje: string): EstadoFase {
  const decisao = estado.fase === 'leve' ? 'avanca' : decidir(respostas)
  const fase = decisao === 'avanca' ? PROXIMA[estado.fase] : ANTERIOR[estado.fase]
  const ciclo = estado.fase === 'leve' ? estado.ciclo + 1 : estado.ciclo
  return { fase, inicio: hoje, rodada: estado.rodada + 1, ciclo, regioesDor: respostas.dor }
}

// A semana leve não tem perguntas: acabou, o próximo ciclo começa sozinho
// mantendo as dores que a pessoa já tinha contado.
export function passarSemanaLeve(estado: EstadoFase, hoje: string): EstadoFase {
  return proximoEstado(estado, { dor: estado.regioesDor, peso: 'no-ponto' }, hoje)
}

// Depois de DIAS_DE_PAUSA sem treinar (contando do último treino ou do
// começo da fase, o que for mais recente), recomeça uma fase atrás. Como a
// fase recomeça hoje, isso acontece uma vez só por pausa.
export function voltarDePausa(estado: EstadoFase, ultimoTreino: string | null, hoje: string): EstadoFase | null {
  const referencia = ultimoTreino && ultimoTreino > estado.inicio ? ultimoTreino : estado.inicio
  if (diasEntre(referencia, hoje) < DIAS_DE_PAUSA) return null
  return { ...estado, fase: ANTERIOR[estado.fase], inicio: hoje }
}

// Próximo da sequência A → F, depois do último treino da semana concluído.
export function proximoTreino(ordem: string[], ultimo: string | null): string {
  const i = ultimo ? ordem.indexOf(ultimo) : -1
  return ordem[(i + 1) % ordem.length]
}

export function usaCarga(item: ItemTreino): boolean {
  return !ehTempo(item.repeticoes) && !GRUPOS_SEM_FASE.has(EXERCICIOS[item.exercicio]?.grupo)
}

function entraNaFase(item: ItemTreino): boolean {
  return item.series > 1 && usaCarga(item)
}

// Troca só o número de repetições que segue o padrão de 12 da ficha
// ("12" ou "12 cada perna"); 15 e 20 são de propósito e ficam.
function trocarRepeticoes(repeticoes: string, nova: string): string {
  return /^12( |$)/.test(repeticoes) ? repeticoes.replace(/^12/, nova) : repeticoes
}

export function aplicarFase(itens: ItemTreino[], fase: Fase): ItemTreino[] {
  return itens.map((item) => {
    if (!entraNaFase(item)) return item
    const p = item.principal ? FASES[fase].principal : FASES[fase].complementar
    return {
      ...item,
      series: p.series,
      repeticoes: trocarRepeticoes(item.repeticoes, p.repeticoes),
      carga: p.esforco,
      descansoSegundos: p.descansoSegundos,
    }
  })
}

// A cada fase nova troca 2 exercícios complementares por outros do mesmo
// músculo. O principal fica, pra dar pra ver a carga subindo. A mesma rodada
// dá sempre o mesmo treino.
export function variarTreino(itens: ItemTreino[], rodada: number): ItemTreino[] {
  const candidatos = itens.map((item, i) => (entraNaFase(item) && !item.principal ? i : -1)).filter((i) => i >= 0)
  if (rodada <= 0 || candidatos.length === 0) return itens

  const resultado = [...itens]
  const usados = itens.map((item) => item.exercicio)
  const quantos = Math.min(2, candidatos.length)

  for (let k = 0; k < quantos; k++) {
    const indice = candidatos[(rodada * 2 + k) % candidatos.length]
    const opcoes = opcoesDeTroca(resultado[indice].exercicio, usados).filter((s) => !usados.includes(s))
    if (opcoes.length === 0) continue
    const novo = opcoes[rodada % opcoes.length]
    resultado[indice] = { ...resultado[indice], exercicio: novo }
    usados.push(novo)
  }

  return resultado
}

// Variações de cada exercício principal, na ordem em que entram. Troca uma
// vez por ciclo completo (depois de cada semana leve, umas 9 semanas), como
// o personal faz: tempo suficiente pra carga subir no mesmo movimento e
// depois um estímulo novo. Se a variação da vez já estiver no treino, pula
// pra próxima.
export const VARIACOES_PRINCIPAIS: Record<string, string[]> = {
  'agachamento-no-smith': ['agachamento-no-smith', 'agachamento-hack-na-maquina', 'agachamento-livre'],
  'leg-press-45': ['leg-press-45', 'agachamento-na-polia-baixa'],
  'puxada-frontal': ['puxada-frontal', 'puxada-na-polia', 'puxada-fechada-na-barra-reta'],
  'remada-sentada-na-polia': ['remada-sentada-na-polia', 'remada-curvada-com-halteres', 'remada-cavalinho'],
  'stiff-com-halteres': ['stiff-com-halteres', 'terra-romeno-com-barra', 'terra-romeno-unilateral-com-halter'],
  'supino-reto-com-halteres': ['supino-reto-com-halteres', 'supino-reto-com-barra', 'supino-na-polia'],
  'terra-sumo-com-barra': ['terra-sumo-com-barra', 'agachamento-sumo-com-halter'],
  'puxada-aberta-na-barra-reta': ['puxada-aberta-na-barra-reta', 'puxada-frontal', 'puxada-na-polia'],
  'supino-reto-com-barra': ['supino-reto-com-barra', 'supino-inclinado-com-halteres', 'supino-reto-com-halteres'],
}

export function variarPrincipais(itens: ItemTreino[], ciclo: number): ItemTreino[] {
  if (ciclo <= 0) return itens
  const usados = itens.map((item) => item.exercicio)
  return itens.map((item) => {
    const variacoes = VARIACOES_PRINCIPAIS[item.exercicio]
    if (!item.principal || !variacoes) return item
    for (let passo = 0; passo < variacoes.length; passo++) {
      const candidato = variacoes[(ciclo + passo) % variacoes.length]
      if (candidato === item.exercicio) return item
      if (!usados.includes(candidato)) {
        usados.push(candidato)
        return { ...item, exercicio: candidato }
      }
    }
    return item
  })
}

export function forcaRegiao(exercicio: string, regioes: Regiao[]): boolean {
  return (REGIOES[exercicio] ?? []).some((r) => regioes.includes(r))
}

// Troca o exercício que força a região com dor por outro do mesmo músculo
// que não força. Se não houver, mantém e avisa pra ir leve.
export function evitarDor(itens: ItemTreino[], regioes: Regiao[]): ItemTreino[] {
  if (regioes.length === 0) return itens
  const usados = itens.map((item) => item.exercicio)

  return itens.map((item) => {
    if (!forcaRegiao(item.exercicio, regioes)) return item
    const opcao = opcoesDeTroca(item.exercicio, usados).find((s) => !usados.includes(s) && !forcaRegiao(s, regioes))
    if (opcao) {
      usados.push(opcao)
      return { ...item, exercicio: opcao }
    }
    return { ...item, observacao: 'Vá leve e pare se doer.' }
  })
}

export function sugerirCarga(ultima: { cargaKg: number; completou: boolean } | null, fase: Fase): string | null {
  if (!ultima) return null
  const base = `Da última vez: ${formatarKg(ultima.cargaKg)} kg`
  if (fase === 'leve') return `${base}. Semana leve, use menos.`
  if (!ultima.completou) return `${base}. Repita até completar.`
  const proxima = Math.max(ultima.cargaKg + 1, Math.round(ultima.cargaKg * 1.05))
  return `${base}. Tente ${formatarKg(proxima)} kg.`
}

export function formatarKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}
