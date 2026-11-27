'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { carregarFase, hojeLocal } from '@/lib/treinos-prontos/banco'
import { FASES, faseTerminou, semanaDaFase, type EstadoFase } from '@/lib/treinos-prontos/periodizacao'
import { NOMES_REGIOES } from '@/lib/treinos-prontos/regioes'
import { lerUltimoTreino, zerarDadosAntigos } from '@/app/treinos/progresso-local'

export default function PainelFase() {
  const [estado, setEstado] = useState<EstadoFase | null>(null)
  const [ultimo, setUltimo] = useState<{ slug: string; titulo: string } | null>(null)

  useEffect(() => {
    zerarDadosAntigos()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUltimo(lerUltimoTreino())
    carregarFase().then(setEstado).catch(() => {})
  }, [])

  if (!estado) return <div className="mb-6 min-h-20" />

  const hoje = hojeLocal()
  const config = FASES[estado.fase]
  const terminou = estado.fase !== 'leve' && faseTerminou(estado, hoje)
  const semana = semanaDaFase(estado, hoje)

  return (
    <section className="mb-6 space-y-3">
      <div className="rounded-2xl border border-border-subtle bg-surface p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-foreground/60">Ciclo {estado.ciclo + 1} · fase atual</p>
        <p className="mt-1 font-display text-2xl uppercase leading-none">{config.nome}</p>
        <p className="mt-1 text-xs text-foreground/70">
          Semana {semana} de {config.semanas} · principal {config.principal.series} x {config.principal.repeticoes} ·{' '}
          {config.principal.esforco}
        </p>
        <div className="mt-3 flex gap-1">
          {Array.from({ length: config.semanas }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < semana ? 'bg-brand' : 'bg-background'}`} />
          ))}
        </div>
        {estado.regioesDor.length > 0 && (
          <p className="mt-3 text-xs font-medium">
            Poupando: {estado.regioesDor.map((r) => NOMES_REGIOES[r].toLowerCase()).join(', ')}
          </p>
        )}
      </div>

      {terminou && (
        <Link
          href="/fase"
          prefetch={false}
          className="flex min-h-11 items-center justify-between rounded-2xl border border-black bg-brand px-4 py-4 text-sm font-semibold text-black"
        >
          Fase concluída! Responda 3 perguntas
          <span aria-hidden>→</span>
        </Link>
      )}

      {ultimo && (
        <Link
          href={`/treinos/${ultimo.slug}`}
          prefetch={false}
          className="flex min-h-11 items-center justify-between rounded-2xl border border-border-subtle px-4 py-3 text-sm"
        >
          <span>
            <span className="text-foreground/60">Continuar: </span>
            <span className="font-semibold">{ultimo.titulo}</span>
          </span>
          <span aria-hidden>→</span>
        </Link>
      )}
    </section>
  )
}
