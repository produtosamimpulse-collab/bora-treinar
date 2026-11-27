import Link from 'next/link'
import { FASES, faseTerminou, semanaDaFase, TREINOS_POR_SEMANA } from '@/lib/treinos-prontos/periodizacao'
import type { Progresso } from '@/lib/treinos-prontos/banco'
import { NOMES_REGIOES } from '@/lib/treinos-prontos/regioes'

export default function PainelFase({ progresso, nomeDoProximo }: { progresso: Progresso | null; nomeDoProximo?: string }) {
  if (!progresso) return <div className="mb-6 min-h-20" />

  const { estado, feitos, proximo } = progresso
  const config = FASES[estado.fase]
  const terminou = estado.fase !== 'leve' && faseTerminou(estado, feitos)
  const { semana, feitosNaSemana } = semanaDaFase(estado, feitos)

  return (
    <section className="mb-6 space-y-3">
      <div className="rounded-2xl border border-border-subtle bg-surface p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-foreground/60">Ciclo {estado.ciclo + 1} · fase atual</p>
        <p className="mt-1 font-display text-2xl uppercase leading-none">{config.nome}</p>
        <p className="mt-1 text-xs text-foreground/70">
          Semana de treino {semana} de {config.semanas} · {feitosNaSemana} de {TREINOS_POR_SEMANA} treinos feitos
        </p>
        <div className="mt-3 flex gap-1">
          {Array.from({ length: TREINOS_POR_SEMANA }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < feitosNaSemana ? 'bg-brand' : 'bg-background'}`} />
          ))}
        </div>
        <p className="mt-2 text-xs text-foreground/60">
          Principal {config.principal.series} x {config.principal.repeticoes} · {config.principal.esforco}
        </p>
        {estado.regioesDor.length > 0 && (
          <p className="mt-2 text-xs font-medium">
            Poupando: {estado.regioesDor.map((r) => NOMES_REGIOES[r].toLowerCase()).join(', ')}
          </p>
        )}
      </div>

      {terminou ? (
        <Link
          href="/fase"
          prefetch={false}
          className="flex min-h-11 items-center justify-between rounded-2xl border border-black bg-brand px-4 py-4 text-sm font-semibold text-black"
        >
          Fase concluída! Responda 2 perguntas
          <span aria-hidden>→</span>
        </Link>
      ) : (
        nomeDoProximo && (
          <Link
            href={`/treinos/${proximo}`}
            prefetch={false}
            className="flex min-h-11 items-center justify-between rounded-2xl border border-black bg-brand px-4 py-4 text-sm text-black"
          >
            <span>
              <span>Próximo: </span>
              <span className="font-semibold">{nomeDoProximo}</span>
            </span>
            <span aria-hidden>→</span>
          </Link>
        )
      )}
    </section>
  )
}
