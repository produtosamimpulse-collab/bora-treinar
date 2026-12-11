'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Confetti from '@/app/components/Confetti'
import BonecasDancando from '@/app/components/BonecasDancando'
import { EXERCICIOS, type Exercicio, type ItemTreino } from '@/lib/treinos-prontos'
import { opcoesDeTroca } from '@/lib/treinos-prontos/trocas'
import {
  FASES,
  aplicarFase,
  estadoInicial,
  evitarDor,
  semanaDaFase,
  sugerirCarga,
  usaCarga,
  variarPrincipais,
  variarTreino,
  type EstadoFase,
} from '@/lib/treinos-prontos/periodizacao'
import { carregarCargas, carregarFase, hojeLocal, marcarTreinoFeito, salvarCarga, type UltimaCarga } from '@/lib/treinos-prontos/banco'
import {
  lerSeriesFeitas,
  lerTrocas,
  marcarFeito,
  marcarUltimoTreino,
  salvarSeriesFeitas,
  salvarTrocas,
  zerarDadosAntigos,
} from '../progresso-local'
import CartaoExercicio from './CartaoExercicio'

type Item = ItemTreino & Exercicio
type Descanso = { indice: number; restante: number }

type Props = { slug: string; titulo: string; colecao: 'semana' | 'lais'; base: ItemTreino[] }

// Barra preta no topo do iPhone / tela de bloqueio durante o descanso.
function atualizarMiniPlayer(info: { titulo: string; exercicio: string } | null) {
  if (!('mediaSession' in navigator)) return
  const sessao = navigator.mediaSession
  if (!info) {
    sessao.playbackState = 'none'
    sessao.metadata = null
    return
  }
  sessao.metadata = new MediaMetadata({
    title: info.titulo,
    artist: info.exercicio,
    album: 'Bora Treinar!',
    artwork: [{ src: '/icon-512.jpg', sizes: '512x512', type: 'image/jpeg' }],
  })
  sessao.playbackState = 'playing'
}

function lerKg(texto: string): number | null {
  const valor = Number(texto.replace(',', '.'))
  return texto.trim() !== '' && Number.isFinite(valor) && valor > 0 ? valor : null
}

function montarTreino(base: ItemTreino[], colecao: Props['colecao'], estado: EstadoFase): Item[] {
  const daFase =
    colecao === 'semana' ? variarTreino(variarPrincipais(aplicarFase(base, estado.fase), estado.ciclo), estado.rodada) : base
  return evitarDor(daFase, estado.regioesDor).map((item) => ({ ...item, ...EXERCICIOS[item.exercicio] }))
}

export default function ExecucaoPronta({ slug, titulo, colecao, base }: Props) {
  const [estado, setEstado] = useState<EstadoFase | null>(null)
  const [feitosNaFase, setFeitosNaFase] = useState(0)
  const [feitas, setFeitas] = useState<Record<number, number>>({})
  const [trocas, setTrocas] = useState<Record<number, string>>({})
  const [cargas, setCargas] = useState<Record<number, string>>({})
  const [anteriores, setAnteriores] = useState<Record<string, UltimaCarga>>({})
  const originais = useMemo(() => (estado ? montarTreino(base, colecao, estado) : []), [base, colecao, estado])
  const chaveTrocas = estado ? `${slug}:${estado.rodada}` : slug
  const itens: Item[] = originais.map((item, i) => {
    const troca = trocas[i]
    return troca && EXERCICIOS[troca] ? { ...item, exercicio: troca, ...EXERCICIOS[troca] } : item
  })
  const [descanso, setDescanso] = useState<Descanso | null>(null)
  const [concluido, setConcluido] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  // 'ambient' mistura o som do app com a música do celular (Spotify etc.)
  // em vez de pausar ela. Safari 16.4+; nos outros navegadores não existe.
  useEffect(() => {
    const sessao = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (sessao) sessao.type = 'ambient'
  }, [])

  useEffect(() => {
    zerarDadosAntigos()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFeitas(lerSeriesFeitas(slug))
    marcarUltimoTreino(slug, titulo)
    carregarFase()
      .catch(() => ({ estado: estadoInicial(hojeLocal()), feitos: 0 }))
      .then((lido) => {
        setEstado(lido.estado)
        setFeitosNaFase(lido.feitos)
        setTrocas(lerTrocas(`${slug}:${lido.estado.rodada}`))
      })
  }, [slug, titulo])

  const nomesExercicios = itens.map((item) => item.exercicio).join('|')
  useEffect(() => {
    if (!nomesExercicios) return
    const lista = nomesExercicios.split('|')
    carregarCargas(slug, lista)
      .then(({ anteriores: antes, hoje }) => {
        setAnteriores(antes)
        const preenchidas: Record<number, string> = {}
        lista.forEach((exercicio, i) => {
          if (hoje[exercicio] != null) preenchidas[i] = String(hoje[exercicio]).replace('.', ',')
        })
        setCargas(preenchidas)
      })
      .catch(() => {})
  }, [slug, nomesExercicios])

  function registrar(indice: number, seriesFeitas: number, texto = cargas[indice] ?? '') {
    const item = itens[indice]
    if (!item || !usaCarga(item)) return
    salvarCarga({
      slug,
      exercicio: item.exercicio,
      cargaKg: lerKg(texto),
      seriesFeitas,
      seriesPrevistas: item.series,
    }).catch(() => {})
  }

  // Encerra o descanso quando o tempo acaba sozinho: toca o alarme (troca a
  // fonte do MESMO áudio que já estava tocando o silêncio, pra o iPhone
  // deixar o som sair mesmo com o app em segundo plano) e tenta vibrar
  // (funciona no Android; o iPhone ignora, por isso o alarme é o sinal).
  function fecharDescanso(tocarAlarme: boolean) {
    setDescanso(null)
    if (tocarAlarme) {
      const a = audioRef.current
      if (a) {
        a.loop = false
        a.src = '/alarme.wav'
        a.currentTime = 0
        a.play().catch(() => {})
      }
      try {
        navigator.vibrate?.([250, 120, 250, 120, 400])
      } catch {
        // iPhone não suporta
      }
    }
  }

  // Controles do "mini player" (barra preta no topo do iPhone / tela de
  // bloqueio): apertar pausar ou parar encerra o descanso.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const parar = () => fecharDescanso(false)
    try {
      navigator.mediaSession.setActionHandler('pause', parar)
      navigator.mediaSession.setActionHandler('stop', parar)
    } catch {
      // nem todo navegador suporta
    }
    return () => {
      try {
        navigator.mediaSession.setActionHandler('pause', null)
        navigator.mediaSession.setActionHandler('stop', null)
      } catch {
        // ignora
      }
    }
  }, [])

  useEffect(() => {
    if (!descanso) {
      const a = audioRef.current
      if (a && a.src.endsWith('/silence.wav')) a.pause()
      atualizarMiniPlayer(null)
      return
    }

    const a = audioRef.current
    if (a && !a.src.endsWith('/silence.wav')) {
      a.src = '/silence.wav'
      a.loop = true
    }
    a?.play().catch(() => {})

    atualizarMiniPlayer({ titulo: `Descanso: ${descanso.restante}s`, exercicio: itens[descanso.indice]?.nome ?? '' })

    const timeout = setTimeout(() => {
      if (descanso.restante <= 1) fecharDescanso(true)
      else setDescanso({ ...descanso, restante: descanso.restante - 1 })
    }, 1000)
    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [descanso])

  const totalSeries = itens.reduce((total, item) => total + item.series, 0)
  const seriesFeitas = itens.reduce((total, item, i) => total + Math.min(feitas[i] ?? 0, item.series), 0)

  function trocar(indice: number, exercicio: string | null) {
    const proximas = { ...trocas }
    if (exercicio && exercicio !== originais[indice].exercicio) proximas[indice] = exercicio
    else delete proximas[indice]
    setTrocas(proximas)
    salvarTrocas(chaveTrocas, proximas)
    const zeradas = { ...feitas, [indice]: 0 }
    setFeitas(zeradas)
    salvarSeriesFeitas(slug, zeradas)
    setCargas({ ...cargas, [indice]: '' })
  }

  function concluir() {
    marcarFeito(slug)
    marcarTreinoFeito(slug).catch(() => {})
    setDescanso(null)
    setConcluido(true)
  }

  function alternarSerie(indice: number, serie: number) {
    const item = itens[indice]
    const atual = feitas[indice] ?? 0
    const nova = serie < atual ? serie : serie + 1
    const proximas = { ...feitas, [indice]: nova }
    setFeitas(proximas)
    salvarSeriesFeitas(slug, proximas)
    registrar(indice, Math.min(nova, item.series))

    if (nova <= atual) return
    const tudoFeito = itens.every((it, i) => (proximas[i] ?? 0) >= it.series)
    if (tudoFeito) {
      concluir()
      return
    }
    setDescanso(nova < item.series && item.descansoSegundos > 0 ? { indice, restante: item.descansoSegundos } : null)
  }

  if (!estado) {
    return (
      <main className="mx-auto min-h-dvh w-full max-w-3xl bg-background px-4 pt-6 text-foreground sm:px-8">
        <Link href="/" className="text-xs text-foreground/60 underline underline-offset-4">
          ← Treinos
        </Link>
        <h1 className="mt-2 break-words font-display text-3xl uppercase leading-tight">{titulo}</h1>
        <p className="mt-6 text-sm text-foreground/60">Carregando…</p>
      </main>
    )
  }

  if (concluido) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <Confetti />
        <BonecasDancando />
        <p className="text-xs font-medium uppercase tracking-widest text-brand text-outline">Treino concluído</p>
        <h1 className="font-display text-4xl uppercase leading-none sm:text-5xl">Parabéns!</h1>
        <p className="max-w-sm text-sm text-foreground/70">{titulo}</p>
        <Link
          href="/"
          className="mt-4 flex min-h-11 w-full max-w-xs items-center justify-center rounded-full bg-brand py-4 text-sm font-semibold uppercase tracking-wide text-black"
        >
          Voltar pros treinos
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl bg-background px-4 pb-32 pt-6 text-foreground sm:px-8">
      <audio ref={audioRef} src="/silence.wav" loop preload="auto" className="hidden" />

      <Link href="/" className="text-xs text-foreground/60 underline underline-offset-4">
        ← Treinos
      </Link>
      <h1 className="mt-2 break-words font-display text-3xl uppercase leading-tight">{titulo}</h1>
      {colecao === 'semana' && (
        <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-foreground/60">
          Fase {FASES[estado.fase].nome} · semana de treino {semanaDaFase(estado, feitosNaFase).semana} de {FASES[estado.fase].semanas}
        </p>
      )}
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-brand transition-all"
          style={{ width: `${totalSeries ? (seriesFeitas / totalSeries) * 100 : 0}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-foreground/60">
        {seriesFeitas} de {totalSeries} séries
      </p>

      <ol className="mt-6 space-y-4">
        {itens.map((item, indice) => (
          <CartaoExercicio
            key={indice}
            item={item}
            feitas={feitas[indice] ?? 0}
            parceiro={item.combinado ? itens.find((o, j) => j !== indice && o.combinado === item.combinado)?.nome : undefined}
            onSerie={(serie) => alternarSerie(indice, serie)}
            opcoes={opcoesDeTroca(item.exercicio, itens.map((o) => o.exercicio))}
            trocado={Boolean(trocas[indice])}
            onTrocar={(exercicio) => trocar(indice, exercicio)}
            usaCarga={usaCarga(item)}
            carga={cargas[indice] ?? ''}
            sugestao={sugerirCarga(anteriores[item.exercicio] ?? null, colecao === 'semana' ? estado.fase : 'volume')}
            onCarga={(texto) => setCargas({ ...cargas, [indice]: texto })}
            onCargaPronta={() => registrar(indice, Math.min(feitas[indice] ?? 0, item.series))}
          />
        ))}
      </ol>

      <button
        type="button"
        onClick={concluir}
        className="mt-8 min-h-11 w-full rounded-full border border-border-subtle py-3 text-sm font-semibold uppercase tracking-wide"
      >
        Concluir treino
      </button>

      {descanso && (
        <div className="fixed inset-x-4 bottom-4 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-foreground px-5 py-4 text-background shadow-xl">
          <div>
            <p className="text-xs uppercase tracking-widest text-background/60">Descanso</p>
            <p className="font-display text-3xl">{descanso.restante}s</p>
          </div>
          <button
            type="button"
            onClick={() => fecharDescanso(false)}
            className="min-h-11 rounded-full bg-brand px-5 text-xs font-semibold uppercase tracking-wide text-black"
          >
            Pular
          </button>
        </div>
      )}
    </main>
  )
}
