export type Exercicio = {
  nome: string
  grupo: string
  midia: string | null
}

export type ItemTreino = {
  exercicio: string
  series: number
  repeticoes: string
  carga: string
  descansoSegundos: number
  observacao?: string
  combinado?: number
  principal?: boolean
}

export type Treino = {
  slug: string
  nome: string
  colecao: 'semana' | 'lais'
  grupo: string
  dia?: string
  itens: ItemTreino[]
}
