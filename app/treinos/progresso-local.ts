function hoje(): string {
  return new Date().toLocaleDateString('sv-SE')
}

function chaveSeries(slug: string): string {
  return `bt:series:${slug}:${hoje()}`
}

export function lerSeriesFeitas(slug: string): Record<number, number> {
  try {
    return JSON.parse(localStorage.getItem(chaveSeries(slug)) ?? '{}')
  } catch {
    return {}
  }
}

export function salvarSeriesFeitas(slug: string, feitas: Record<number, number>): void {
  try {
    localStorage.setItem(chaveSeries(slug), JSON.stringify(feitas))
  } catch {}
}

export function marcarFeito(slug: string): void {
  try {
    localStorage.setItem(`bt:feito:${slug}`, hoje())
  } catch {}
}

export function lerUltimoFeito(slug: string): string | null {
  try {
    const data = localStorage.getItem(`bt:feito:${slug}`)
    if (!data) return null
    const [, mes, dia] = data.split('-')
    return `${dia}/${mes}`
  } catch {
    return null
  }
}

export function lerTrocas(chave: string): Record<number, string> {
  try {
    return JSON.parse(localStorage.getItem(`bt:trocas:${chave}`) ?? '{}')
  } catch {
    return {}
  }
}

export function salvarTrocas(chave: string, trocas: Record<number, string>): void {
  try {
    localStorage.setItem(`bt:trocas:${chave}`, JSON.stringify(trocas))
  } catch {}
}

export function marcarUltimoTreino(slug: string, titulo: string): void {
  try {
    localStorage.setItem('bt:ultimo', JSON.stringify({ slug, titulo }))
  } catch {}
}

export function lerUltimoTreino(): { slug: string; titulo: string } | null {
  try {
    return JSON.parse(localStorage.getItem('bt:ultimo') ?? 'null')
  } catch {
    return null
  }
}

// Começo do zero com as fases (27/11): apaga uma vez tudo que o app tinha
// guardado no aparelho antes delas.
const VERSAO_LOCAL = 'fases-1'

export function zerarDadosAntigos(): void {
  try {
    if (localStorage.getItem('bt:versao') === VERSAO_LOCAL) return
    Object.keys(localStorage)
      .filter((chave) => chave.startsWith('bt:'))
      .forEach((chave) => localStorage.removeItem(chave))
    localStorage.setItem('bt:versao', VERSAO_LOCAL)
  } catch {}
}
