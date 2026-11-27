import type { ItemTreino, Treino } from './tipos'

// Divisão de segunda a sábado, montada como ficha de personal:
// perna e glúteo 3 vezes (nunca em dias seguidos), costas, peito e ombro
// 2 vezes, 2 a 3 exercícios por músculo em cada treino. O exercício
// principal vem primeiro e não troca de fase pra fase (é nele que a carga
// sobe); os complementares variam. Cardio sempre depois da musculação:
// bicicleta curta e leve no dia de perna, esteira no dia de superiores.

function principal(exercicio: string, repeticoes = '12'): ItemTreino {
  return { exercicio, series: 4, repeticoes, carga: '80% de esforço', descansoSegundos: 60, principal: true }
}

function serie(exercicio: string, repeticoes = '12'): ItemTreino {
  return { exercicio, series: 3, repeticoes, carga: '75% de esforço', descansoSegundos: 45 }
}

function aquecer(item: ItemTreino): ItemTreino {
  return { ...item, observacao: 'Antes, 1 série leve de aquecimento' }
}

const BIKE: ItemTreino = {
  exercicio: 'bicicleta-horizontal',
  series: 1,
  repeticoes: '10 minutos',
  carga: 'ritmo leve',
  descansoSegundos: 0,
  observacao: 'Cardio depois da musculação',
}

const ESTEIRA: ItemTreino = {
  exercicio: 'caminhada-na-esteira',
  series: 1,
  repeticoes: '20 minutos',
  carga: 'caminhada inclinada, ritmo moderado',
  descansoSegundos: 0,
  observacao: 'Cardio depois da musculação',
}

function treino(slug: string, nome: string, dia: string, itens: ItemTreino[]): Treino {
  return { slug, nome, colecao: 'semana', grupo: 'Sua semana', dia, itens }
}

export const TREINOS_SEMANA: Treino[] = [
  treino('a-quadriceps-gluteo', 'A · Quadríceps e glúteo', 'Segunda', [
    aquecer(principal('agachamento-no-smith')),
    principal('leg-press-45'),
    serie('cadeira-extensora'),
    serie('elevacao-pelvica-com-barra'),
    serie('abducao-de-quadril-na-maquina', '15'),
    serie('panturrilha-no-leg-press', '15'),
    BIKE,
  ]),
  treino('b-costas-biceps', 'B · Costas e bíceps', 'Terça', [
    aquecer(principal('puxada-frontal')),
    principal('remada-sentada-na-polia'),
    serie('remada-unilateral-com-halter', '12 cada braço'),
    serie('crucifixo-inverso-com-halter', '12 cada braço'),
    serie('rosca-direta-com-halteres'),
    serie('rosca-martelo-com-halteres'),
    serie('crunch-na-polia', '15'),
    ESTEIRA,
  ]),
  treino('c-posterior-gluteo', 'C · Posterior e glúteo', 'Quarta', [
    aquecer(principal('stiff-com-halteres')),
    principal('elevacao-pelvica-com-barra'),
    serie('mesa-flexora'),
    serie('cadeira-flexora'),
    serie('abducao-de-quadril-na-polia-baixa-unilateral', '12 cada perna'),
    serie('aducao-de-quadril-na-maquina', '15'),
    BIKE,
  ]),
  treino('d-peito-ombro-triceps', 'D · Peito, ombro e tríceps', 'Quinta', [
    aquecer(principal('supino-reto-com-halteres')),
    principal('desenvolvimento-no-smith'),
    serie('supino-inclinado-com-halteres'),
    serie('elevacao-lateral'),
    serie('triceps-na-polia-com-barra-w'),
    serie('triceps-coice-com-halteres', '12 cada braço'),
    serie('prancha-frontal', '30 segundos'),
    ESTEIRA,
  ]),
  treino('e-gluteo-pernas', 'E · Glúteo e pernas', 'Sexta', [
    aquecer(principal('terra-sumo-com-barra')),
    serie('subida-no-step-com-halter', '12 cada perna'),
    serie('agachamento-bulgaro-no-smith', '12 cada perna'),
    serie('cadeira-flexora-unilateral', '12 cada perna'),
    serie('abducao-em-decubito-lateral-com-elastico', '15 cada perna'),
    serie('panturrilha-no-step', '20'),
    BIKE,
  ]),
  treino('f-superiores', 'F · Superiores completo', 'Sábado', [
    aquecer(principal('puxada-aberta-na-barra-reta')),
    principal('supino-reto-com-barra'),
    serie('remada-sentada-na-maquina'),
    serie('crucifixo-com-halteres'),
    serie('elevacao-lateral'),
    serie('rosca-direta-na-polia-barra-reta'),
    serie('triceps-na-polia-com-barra-reta'),
    ESTEIRA,
  ]),
]
