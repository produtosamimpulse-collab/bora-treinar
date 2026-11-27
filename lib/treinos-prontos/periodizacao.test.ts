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
  semanaDaFase,
  sugerirCarga,
  variarTreino,
  type RespostasFase,
} from './periodizacao'

const peito = buscarTreino('superiores-peito')!

describe('fases', () => {
  it('começa na adaptação, semana 1', () => {
    const estado = estadoInicial('2026-11-27')
    expect(estado.fase).toBe('adaptacao')
    expect(semanaDaFase(estado, '2026-11-27')).toBe(1)
    expect(semanaDaFase(estado, '2026-12-04')).toBe(2)
    expect(semanaDaFase(estado, '2027-02-01')).toBe(4)
  })

  it('a fase termina depois das semanas dela', () => {
    const estado = estadoInicial('2026-11-01')
    expect(faseTerminou(estado, '2026-11-28')).toBe(false)
    expect(faseTerminou(estado, '2026-11-29')).toBe(true)
  })

  it('decide pelas respostas', () => {
    expect(decidir({ dor: [], peso: 'no-ponto', dias: 'bem' })).toBe('avanca')
    expect(decidir({ dor: [], peso: 'leve', dias: 'medio' })).toBe('avanca')
    expect(decidir({ dor: [], peso: 'no-ponto', dias: 'pouco' })).toBe('segura')
    expect(decidir({ dor: ['joelho'], peso: 'no-ponto', dias: 'bem' })).toBe('volta')
    expect(decidir({ dor: [], peso: 'pesado', dias: 'bem' })).toBe('volta')
  })

  it('segue adaptação, volume, força, semana leve e volta pro volume', () => {
    const ok: RespostasFase = { dor: [], peso: 'no-ponto', dias: 'bem' }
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
    expect(estado.inicio).toBe('2026-04-08')
  })

  it('com dor volta uma fase e guarda a região', () => {
    const estado = { fase: 'forca' as const, inicio: '2026-01-01', rodada: 2, regioesDor: [] }
    const novo = proximoEstado(estado, { dor: ['ombro'], peso: 'no-ponto', dias: 'bem' }, '2026-02-01')
    expect(novo.fase).toBe('volume')
    expect(novo.regioesDor).toEqual(['ombro'])
  })

  it('na adaptação, voltar é ficar na adaptação', () => {
    const novo = proximoEstado(estadoInicial('2026-01-01'), { dor: [], peso: 'pesado', dias: 'bem' }, '2026-02-01')
    expect(novo.fase).toBe('adaptacao')
  })
})

describe('prescrição da fase', () => {
  it('muda séries, repetições, esforço e descanso dos exercícios de força', () => {
    const forca = aplicarFase(peito.itens, 'forca')
    const supino = forca.find((i) => i.exercicio === 'supino-reto-com-halteres')!
    expect(supino).toMatchObject({ series: 4, repeticoes: '8', carga: '85% de esforço', descansoSegundos: 75 })
    const adaptacao = aplicarFase(peito.itens, 'adaptacao').find((i) => i.exercicio === 'supino-reto-com-halteres')!
    expect(adaptacao).toMatchObject({ series: 3, repeticoes: '12', carga: '70% de esforço', descansoSegundos: 30 })
  })

  it('não mexe no aquecimento nem em repetição diferente de 12', () => {
    const forca = aplicarFase(peito.itens, 'forca')
    expect(forca[0]).toEqual(peito.itens[0])
    const flexao = forca.find((i) => i.exercicio === 'flexao-de-bracos-com-joelhos-apoiados')!
    expect(flexao.repeticoes).toBe('15')
  })
})

describe('variar o treino a cada fase', () => {
  it('na primeira rodada fica igual', () => {
    expect(variarTreino(peito.itens, 0)).toEqual(peito.itens)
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
