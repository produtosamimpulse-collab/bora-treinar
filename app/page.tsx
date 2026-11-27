import { ORDEM_LAIS, ORDEM_POR_PARTE, agruparTreinos, resumoDoTreino } from '@/lib/treinos-prontos'
import ListaTreinos from './ListaTreinos'
import PainelFase from './PainelFase'

function blocos(colecao: 'parte' | 'lais', ordem: string[]) {
  return agruparTreinos(colecao, ordem).map((bloco) => ({
    grupo: bloco.grupo,
    treinos: bloco.treinos.map((t) => ({ slug: t.slug, nome: t.nome, resumo: resumoDoTreino(t) })),
  }))
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 bg-background px-4 pb-12 pt-8 text-foreground sm:px-8">
      <header className="mb-6">
        <h1 className="font-display text-4xl uppercase leading-[0.95] tracking-tight sm:text-6xl">
          Bora <span className="text-brand text-outline">Treinar!</span>
        </h1>
      </header>

      <PainelFase />
      <ListaTreinos porParte={blocos('parte', ORDEM_POR_PARTE)} lais={blocos('lais', ORDEM_LAIS)} />
    </main>
  )
}
