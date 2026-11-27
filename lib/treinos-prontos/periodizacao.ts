import { EXERCICIOS } from './exercicios'
import { ehTempo } from './index'
import { REGIOES, type Regiao } from './regioes'
import { opcoesDeTroca } from './trocas'
import type { ItemTreino } from './tipos'

export type Fase = 'adaptacao' | 'volume' | 'forca' | 'leve'

export type ConfigFase = {
  nome: string
  semanas: number
  series: number
  repeticoes: string
  esforco: string
  descansoSegundos: number
}

export const FASES: Record<Fase, ConfigFase> = {
  adaptacao: { nome: 'Adaptação', semanas: 4, series: 3, repeticoes: '12', esforco: '70% de esforço', descansoSegundos: 30 },
  volume: { nome: 'Volume', semanas: 4, series: 4, repeticoes: '12', esforco: '80% de esforço', descansoSegundos: 45 },
  forca: { nome: 'Força', semanas: 4, series: 4, repeticoes: '8', esforco: '85% de esforço', descansoSegundos: 75 },
  leve: { nome: 'Semana leve', semanas: 1, series: 3, repeticoes: '12', esforco: '60% de esforço', descansoSegundos: 30 },
}

export type EstadoFase = {
  fase: Fase
  inicio: string
  rodada: number
  regioesDor: Regiao[]
}

export type RespostasFase = {
  dor: Regiao[]
  peso: 'leve' | 'no-ponto' | 'pesado'
  dias: 'pouco' | 'medio' | 'bem'
}

export type Decisao = 'avanca' | 'segura' | 'volta'

const PROXIMA: Record<Fase, Fase> = { adaptacao: 'volume', volume: 'forca', forca: 'leve', leve: 'volume' }
const ANTERIOR: Record<Fase, Fase> = { adaptacao: 'adaptacao', volume: 'adaptacao', forca: 'volume', leve: 'volume' }

const GRUPOS_SEM_FASE = new Set(['cardio', 'mobilidade'])

function diasEntre(inicio: string, hoje: string): number {
  const a = Date.parse(`${inicio}T00:00:00Z`)
  const b = Date.parse(`${hoje}T00:00:00Z`)
  return Math.floor((b - a) / 86_400_000)
}

export function estadoInicial(hoje: string): EstadoFase {
  return { fase: 'adaptacao', inicio: hoje, rodada: 0, regioesDor: [] }
}

export function semanaDaFase(estado: EstadoFase, hoje: string): number {
  const semana = Math.floor(Math.max(0, diasEntre(estado.inicio, hoje)) / 7) + 1
  return Math.min(semana, FASES[estado.fase].semanas)
}

export function faseTerminou(estado: EstadoFase, hoje: string): boolean {
  return diasEntre(estado.inicio, hoje) >= FASES[estado.fase].semanas * 7
}

export function decidir(respostas: RespostasFase): Decisao {
  if (respostas.dor.length > 0 || respostas.peso === 'pesado') return 'volta'
  if (respostas.dias === 'pouco') return 'segura'
  return 'avanca'
}

export function proximoEstado(estado: EstadoFase, respostas: RespostasFase, hoje: string): EstadoFase {
  const decisao = estado.fase === 'leve' ? 'avanca' : decidir(respostas)
  const fase = decisao === 'avanca' ? PROXIMA[estado.fase] : decisao === 'volta' ? ANTERIOR[estado.fase] : estado.fase
  return { fase, inicio: hoje, rodada: estado.rodada + 1, regioesDor: respostas.dor }
}

// A semana leve não tem perguntas: acabou, o próximo ciclo começa sozinho
// mantendo as dores que a pessoa já tinha contado.
export function passarSemanaLeve(estado: EstadoFase, hoje: string): EstadoFase {
  return proximoEstado(estado, { dor: estado.regioesDor, peso: 'no-ponto', dias: 'bem' }, hoje)
}

export function usaCarga(item: ItemTreino): boolean {
  return !ehTempo(item.repeticoes) && !GRUPOS_SEM_FASE.has(EXERCICIOS[item.exercicio]?.grupo)
}

function entraNaFase(item: ItemTreino): boolean {
  return item.series > 1 && usaCarga(item)
}

export function aplicarFase(itens: ItemTreino[], fase: Fase): ItemTreino[] {
  const config = FASES[fase]
  return itens.map((item) =>
    entraNaFase(item)
      ? {
          ...item,
          series: config.series,
          repeticoes: item.repeticoes === '12' ? config.repeticoes : item.repeticoes,
          carga: config.esforco,
          descansoSegundos: config.descansoSegundos,
        }
      : item
  )
}

// A cada fase nova troca 2 exercícios do treino por outros do mesmo músculo,
// sempre do mesmo jeito pra mesma rodada (abrir o treino duas vezes mostra
// o mesmo treino).
export function variarTreino(itens: ItemTreino[], rodada: number): ItemTreino[] {
  const candidatos = itens.map((item, i) => (entraNaFase(item) ? i : -1)).filter((i) => i >= 0)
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
