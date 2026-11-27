import { describe, expect, it } from 'vitest'
import { EXERCICIOS, TODOS_OS_TREINOS, buscarTreino } from '.'
import { REGIOES } from './regioes'
import {
  aplicarFase,
  decidir,
  estadoInicial,
  evitarDor,
  faseTerminou,
  forcaRegiao,
  passarSemanaLeve,
  proximoEstado,
  proximoTreino,
  semanaDaFase,
  sugerirCarga,
  variarPrincipais,
  variarTreino,
  voltarDePausa,
  VARIACOES_PRINCIPAIS,
  type RespostasFase,
} from './periodizacao'

const peito = buscarTreino('d-peito-ombro-triceps')!

describe('fases', () => {
  it('a semana de treino é fazer os 6 treinos, não 7 dias do calendário', () => {
    const estado = estadoInicial('2026-11-27')
    expect(semanaDaFase(estado, 0)).toEqual({ semana: 1, feitosNaSemana: 0 })
    expect(semanaDaFase(estado, 5)).toEqual({ semana: 1, feitosNaSemana: 5 })
    expect(semanaDaFase(estado, 6)).toEqual({ semana: 2, feitosNaSemana: 0 })
    expect(semanaDaFase(estado, 23)).toEqual({ semana: 4, feitosNaSemana: 5 })
    expect(semanaDaFase(estado, 30)).toEqual({ semana: 4, feitosNaSemana: 6 })
  })

  it('a fase só termina com os 24 treinos feitos (6 na semana leve)', () => {
    const estado = estadoInicial('2026-11-01')
    expect(faseTerminou(estado, 23)).toBe(false)
    expect(faseTerminou(estado, 24)).toBe(true)
    expect(faseTerminou({ ...estado, fase: 'leve' }, 5)).toBe(false)
    expect(faseTerminou({ ...estado, fase: 'leve' }, 6)).toBe(true)
  })

  it('decide pela dor e pelo peso', () => {
    expect(decidir({ dor: [], peso: 'no-ponto' })).toBe('avanca')
    expect(decidir({ dor: [], peso: 'leve' })).toBe('avanca')
    expect(decidir({ dor: ['joelho'], peso: 'no-ponto' })).toBe('volta')
    expect(decidir({ dor: [], peso: 'pesado' })).toBe('volta')
  })

  it('segue adaptação, volume, força, semana leve e volta pro volume', () => {
    const ok: RespostasFase = { dor: [], peso: 'no-ponto' }
    let estado = estadoInicial('2026-01-01')
    estado = proximoEstado(estado, ok, '2026-02-01')
    expect(estado.fase).toBe('volume')
    estado = proximoEstado(estado, ok, '2026-03-01')
    expect(estado.fase).toBe('forca')
    estado = proximoEstado(estado, ok, '2026-04-01')
    expect(estado.fase).toBe('leve')
    estado = passarSemanaLeve(estado, '2026-04-08')
    expect(estado.fase).toBe('volume')
    expect(estado.rodada).toBe(4)
    expect(estado.ciclo).toBe(1)
    expect(estado.inicio).toBe('2026-04-08')
  })

  it('com dor volta uma fase e guarda a região', () => {
    const estado = { fase: 'forca' as const, inicio: '2026-01-01', rodada: 2, ciclo: 0, regioesDor: [] }
    const novo = proximoEstado(estado, { dor: ['ombro'], peso: 'no-ponto' }, '2026-02-01')
    expect(novo.fase).toBe('volume')
    expect(novo.regioesDor).toEqual(['ombro'])
  })

  it('na adaptação, voltar é ficar na adaptação', () => {
    const novo = proximoEstado(estadoInicial('2026-01-01'), { dor: [], peso: 'pesado' }, '2026-02-01')
    expect(novo.fase).toBe('adaptacao')
  })
})

describe('pausa longa', () => {
  const forca = { fase: 'forca' as const, inicio: '2026-03-01', rodada: 2, ciclo: 0, regioesDor: [] }

  it('menos de 14 dias parada não muda nada', () => {
    expect(voltarDePausa(forca, '2026-03-10', '2026-03-23')).toBeNull()
  })

  it('14 dias ou mais sem treinar recomeça uma fase atrás, a partir de hoje', () => {
    expect(voltarDePausa(forca, '2026-03-10', '2026-03-24')).toEqual({ ...forca, fase: 'volume', inicio: '2026-03-24' })
  })

  it('conta do começo da fase se o último treino foi antes dela', () => {
    expect(voltarDePausa(forca, '2026-02-01', '2026-03-10')).toBeNull()
    expect(voltarDePausa(forca, null, '2026-03-15')?.fase).toBe('volume')
  })

  it('acontece uma vez só: depois de voltar, a fase começa hoje', () => {
    const voltou = voltarDePausa(forca, '2026-03-10', '2026-03-24')!
    expect(voltarDePausa(voltou, '2026-03-10', '2026-03-24')).toBeNull()
  })
})

describe('próximo treino', () => {
  const ordem = ['a', 'b', 'c', 'd', 'e', 'f']

  it('sem nenhum treino começa pelo A', () => {
    expect(proximoTreino(ordem, null)).toBe('a')
  })

  it('segue a sequência e depois do F volta pro A', () => {
    expect(proximoTreino(ordem, 'a')).toBe('b')
    expect(proximoTreino(ordem, 'f')).toBe('a')
  })
})

describe('prescrição da fase', () => {
  it('o principal segue a fase', () => {
    const forca = aplicarFase(peito.itens, 'forca')[0]
    expect(forca).toMatchObject({ series: 4, repeticoes: '8', carga: '85% de esforço', descansoSegundos: 90 })
    const adaptacao = aplicarFase(peito.itens, 'adaptacao')[0]
    expect(adaptacao).toMatchObject({ series: 3, repeticoes: '12', carga: '70% de esforço' })
  })

  it('o complementar fica perto de 12 e mantém o "cada braço"', () => {
    const forca = aplicarFase(peito.itens, 'forca')
    const coice = forca.find((i) => i.exercicio === 'triceps-coice-com-halteres')!
    expect(coice).toMatchObject({ series: 3, repeticoes: '10 cada braço', descansoSegundos: 60 })
  })

  it('não mexe no cardio, na prancha por tempo nem em 15 e 20 repetições', () => {
    const forca = aplicarFase(peito.itens, 'forca')
    expect(forca.at(-1)).toEqual(peito.itens.at(-1))
    expect(forca.find((i) => i.exercicio === 'prancha-frontal')!.repeticoes).toBe('30 segundos')
    const a = aplicarFase(buscarTreino('a-quadriceps-gluteo')!.itens, 'forca')
    expect(a.find((i) => i.exercicio === 'panturrilha-no-leg-press')!.repeticoes).toBe('15')
  })
})

describe('variar o treino a cada fase', () => {
  it('na primeira rodada fica igual', () => {
    expect(variarTreino(peito.itens, 0)).toEqual(peito.itens)
  })

  it('nunca troca o exercício principal', () => {
    for (let rodada = 1; rodada <= 6; rodada++) {
      const variado = variarTreino(peito.itens, rodada)
      peito.itens.forEach((item, i) => item.principal && expect(variado[i].exercicio).toBe(item.exercicio))
    }
  })

  it('troca até 2 exercícios, do mesmo músculo, sem repetir no treino', () => {
    for (let rodada = 1; rodada <= 6; rodada++) {
      const variado = variarTreino(peito.itens, rodada)
      const trocados = variado.filter((item, i) => item.exercicio !== peito.itens[i].exercicio)
      expect(trocados.length).toBeGreaterThan(0)
      expect(trocados.length).toBeLessThanOrEqual(2)
      variado.forEach((item, i) => expect(EXERCICIOS[item.exercicio].grupo).toBe(EXERCICIOS[peito.itens[i].exercicio].grupo))
      const nomes = variado.map((i) => i.exercicio)
      expect(new Set(nomes).size).toBe(nomes.length)
    }
  })

  it('a mesma rodada dá sempre o mesmo treino', () => {
    expect(variarTreino(peito.itens, 3)).toEqual(variarTreino(peito.itens, 3))
  })
})

describe('dor', () => {
  it('todo exercício do catálogo tem região definida, e só ele', () => {
    expect(Object.keys(REGIOES).sort()).toEqual(Object.keys(EXERCICIOS).sort())
  })

  it('troca o que força o joelho por outro do mesmo músculo que não força, ou avisa', () => {
    for (const treino of TODOS_OS_TREINOS) {
      const ajustado = evitarDor(treino.itens, ['joelho'])
      ajustado.forEach((item, i) => {
        expect(EXERCICIOS[item.exercicio].grupo).toBe(EXERCICIOS[treino.itens[i].exercicio].grupo)
        if (forcaRegiao(item.exercicio, ['joelho'])) expect(item.observacao).toBe('Vá leve e pare se doer.')
      })
    }
  })

  it('sem dor não muda nada', () => {
    expect(evitarDor(peito.itens, [])).toBe(peito.itens)
  })
})

describe('sugestão de carga', () => {
  it('sem histórico não sugere', () => {
    expect(sugerirCarga(null, 'volume')).toBeNull()
  })

  it('completou: sobe pelo menos 1 kg', () => {
    expect(sugerirCarga({ cargaKg: 10, completou: true }, 'volume')).toBe('Da última vez: 10 kg. Tente 11 kg.')
    expect(sugerirCarga({ cargaKg: 60, completou: true }, 'forca')).toBe('Da última vez: 60 kg. Tente 63 kg.')
  })

  it('não completou: repete', () => {
    expect(sugerirCarga({ cargaKg: 7.5, completou: false }, 'volume')).toBe('Da última vez: 7,5 kg. Repita até completar.')
  })

  it('semana leve: usa menos', () => {
    expect(sugerirCarga({ cargaKg: 20, completou: true }, 'leve')).toBe('Da última vez: 20 kg. Semana leve, use menos.')
  })
})

describe('troca do exercício principal a cada ciclo', () => {
  const semana = TODOS_OS_TREINOS.filter((t) => t.colecao === 'semana')

  it('no primeiro ciclo fica o original', () => {
    for (const t of semana) expect(variarPrincipais(t.itens, 0)).toBe(t.itens)
  })

  it('a cada ciclo o principal vira outra variação do mesmo músculo, sem repetir no treino', () => {
    const a = buscarTreino('a-quadriceps-gluteo')!
    expect(variarPrincipais(a.itens, 1)[0].exercicio).toBe('agachamento-hack-na-maquina')
    expect(variarPrincipais(a.itens, 2)[0].exercicio).toBe('agachamento-livre')
    expect(variarPrincipais(a.itens, 3)[0].exercicio).toBe('agachamento-no-smith')
    for (const t of semana) {
      for (let ciclo = 1; ciclo <= 6; ciclo++) {
        const variado = variarPrincipais(t.itens, ciclo)
        const nomes = variado.map((i) => i.exercicio)
        expect(new Set(nomes).size, `${t.slug} ciclo ${ciclo}`).toBe(nomes.length)
        variado.forEach((item, i) => {
          expect(EXERCICIOS[item.exercicio].grupo === EXERCICIOS[t.itens[i].exercicio].grupo || item.exercicio === 'agachamento-sumo-com-halter').toBe(true)
          if (!t.itens[i].principal) expect(item).toBe(t.itens[i])
        })
      }
    }
  })

  it('pula a variação que já está no treino', () => {
    const d = buscarTreino('d-peito-ombro-triceps')!
    const nomes = variarPrincipais(d.itens, 2).map((i) => i.exercicio)
    expect(nomes.filter((n) => n === 'supino-inclinado-com-halteres')).toHaveLength(1)
  })

  it('toda variação existe no catálogo', () => {
    for (const lista of Object.values(VARIACOES_PRINCIPAIS)) for (const s of lista) expect(EXERCICIOS[s], s).toBeDefined()
  })
})
