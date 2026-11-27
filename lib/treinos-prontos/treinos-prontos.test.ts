import { describe, expect, it } from 'vitest'
import { opcoesDeTroca } from './trocas'
import { POSICIONAMENTO } from './posicionamento'
import { EXERCICIOS, TODOS_OS_TREINOS, agruparTreinos, buscarTreino, ehTempo, resumoDoTreino, ORDEM_LAIS, ORDEM_SEMANA } from '.'

describe('trocas de exercício', () => {
  it('oferece só o mesmo músculo e tira o que já está no treino', () => {
    const opcoes = opcoesDeTroca('supino-reto-com-halteres', ['crossover-na-polia'])
    expect(opcoes.length).toBeGreaterThan(0)
    expect(opcoes).not.toContain('supino-reto-com-halteres')
    expect(opcoes).not.toContain('crossover-na-polia')
    expect(opcoes.every((s) => EXERCICIOS[s].grupo === 'peito')).toBe(true)
  })

  it('nunca oferece outro músculo, só o mesmo', () => {
    const opcoes = opcoesDeTroca('stiff-com-halteres', ['mesa-flexora', 'cadeira-flexora'])
    expect(opcoes.length).toBeGreaterThan(0)
    expect(opcoes.every((s) => EXERCICIOS[s].grupo === 'posterior')).toBe(true)
  })

  it('quando o treino usa todos do músculo, ainda oferece do mesmo músculo', () => {
    const peito = Object.keys(EXERCICIOS).filter((s) => EXERCICIOS[s].grupo === 'peito')
    const opcoes = opcoesDeTroca(peito[0], peito)
    expect(opcoes.length).toBeGreaterThan(0)
    expect(opcoes.every((s) => EXERCICIOS[s].grupo === 'peito')).toBe(true)
    expect(opcoes).not.toContain(peito[0])
  })

  it('exercício desconhecido não tem troca', () => {
    expect(opcoesDeTroca('nao-existe', [])).toEqual([])
  })
})

describe('posicionamento', () => {
  it('todo exercício do catálogo tem posição, e só ele', () => {
    expect(Object.keys(POSICIONAMENTO).sort()).toEqual(Object.keys(EXERCICIOS).sort())
  })

  it('não usa travessão', () => {
    for (const p of Object.values(POSICIONAMENTO)) expect(p.texto).not.toMatch(/[—–]/)
  })
})

describe('treinos prontos', () => {
  it('todo exercício usado existe no catálogo', () => {
    for (const treino of TODOS_OS_TREINOS) {
      for (const item of treino.itens) {
        expect(EXERCICIOS[item.exercicio], `${treino.slug}: ${item.exercicio}`).toBeDefined()
      }
    }
  })

  it('slugs não se repetem', () => {
    const slugs = TODOS_OS_TREINOS.map((t) => t.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it('agrupa a semana e os treinos da Laís na ordem', () => {
    expect(agruparTreinos('semana', ORDEM_SEMANA).map((b) => b.grupo)).toEqual(ORDEM_SEMANA)
    expect(agruparTreinos('lais', ORDEM_LAIS).map((b) => b.grupo)).toEqual(ORDEM_LAIS)
    expect(agruparTreinos('lais', ORDEM_LAIS).flatMap((b) => b.treinos)).toHaveLength(11)
  })

  it('acha treino pelo slug', () => {
    expect(buscarTreino('c-posterior-gluteo')?.nome).toBe('C · Posterior e glúteo')
    expect(buscarTreino('nao-existe')).toBeUndefined()
  })

  it('reconhece repetição por tempo', () => {
    expect(ehTempo('30 segundos')).toBe(true)
    expect(ehTempo('10 minutos')).toBe(true)
    expect(ehTempo('12 cada perna')).toBe(false)
  })

  it('resume o treino com exercícios e minutos', () => {
    expect(resumoDoTreino(buscarTreino('c-posterior-gluteo')!)).toMatch(/^6 exercícios · ~\d+ min$/)
  })
})

describe('a semana, como ficha de personal', () => {
  const semana = TODOS_OS_TREINOS.filter((t) => t.colecao === 'semana')
  const INFERIORES = new Set(['quadriceps', 'posterior', 'gluteo', 'adutores'])
  const musculos = (t: (typeof semana)[number]) =>
    t.itens.map((i) => EXERCICIOS[i.exercicio].grupo).filter((g) => g !== 'cardio')

  it('tem um treino pra cada dia de segunda a sábado', () => {
    expect(semana.map((t) => t.dia)).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'])
  })

  it('todo treino termina com cardio e começa pelo exercício principal', () => {
    for (const t of semana) {
      expect(EXERCICIOS[t.itens.at(-1)!.exercicio].grupo, t.slug).toBe('cardio')
      expect(t.itens[0].principal, t.slug).toBe(true)
      expect(t.itens.filter((i) => EXERCICIOS[i.exercicio].grupo === 'cardio'), t.slug).toHaveLength(1)
    }
  })

  it('nenhum músculo passa de 3 exercícios no mesmo treino e não repete exercício', () => {
    for (const t of semana) {
      const contagem: Record<string, number> = {}
      for (const g of musculos(t)) contagem[g] = (contagem[g] ?? 0) + 1
      for (const [g, n] of Object.entries(contagem)) expect(n, `${t.slug}: ${g}`).toBeLessThanOrEqual(3)
      const nomes = t.itens.map((i) => i.exercicio)
      expect(new Set(nomes).size, t.slug).toBe(nomes.length)
    }
  })

  it('perna nunca em dois dias seguidos', () => {
    const ehPerna = semana.map((t) => musculos(t).filter((g) => INFERIORES.has(g)).length >= 3)
    for (let i = 1; i < ehPerna.length; i++) expect(ehPerna[i] && ehPerna[i - 1], semana[i].slug).toBe(false)
  })

  it('cada músculo grande entra pelo menos 2 vezes na semana', () => {
    for (const g of ['quadriceps', 'posterior', 'gluteo', 'costas', 'peito', 'ombro', 'biceps', 'triceps']) {
      const dias = semana.filter((t) => musculos(t).includes(g)).length
      expect(dias, g).toBeGreaterThanOrEqual(2)
    }
  })
})
