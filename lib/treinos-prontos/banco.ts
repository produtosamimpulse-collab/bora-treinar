import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { TODOS_OS_TREINOS } from './index'
import {
  estadoInicial,
  faseTerminou,
  passarSemanaLeve,
  proximoTreino,
  voltarDePausa,
  type EstadoFase,
} from './periodizacao'
import type { Regiao } from './regioes'

export function hojeLocal(): string {
  return new Date().toLocaleDateString('sv-SE')
}

type LinhaFase = { fase: EstadoFase['fase']; inicio: string; rodada: number; ciclo: number; regioes_dor: string[] }

function deLinha(linha: LinhaFase): EstadoFase {
  return { fase: linha.fase, inicio: linha.inicio, rodada: linha.rodada, ciclo: linha.ciclo ?? 0, regioesDor: linha.regioes_dor as Regiao[] }
}

async function usuarioId(): Promise<string | null> {
  const supabase = createBrowserSupabaseClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

export async function salvarFase(estado: EstadoFase): Promise<void> {
  const userId = await usuarioId()
  if (!userId) return
  const supabase = createBrowserSupabaseClient()
  const { error } = await supabase.from('bt_fase').upsert({
    user_id: userId,
    fase: estado.fase,
    inicio: estado.inicio,
    rodada: estado.rodada,
    ciclo: estado.ciclo,
    regioes_dor: estado.regioesDor,
    updated_at: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
}

export const ORDEM_DA_SEMANA = TODOS_OS_TREINOS.filter((t) => t.colecao === 'semana').map((t) => t.slug)

export type Progresso = {
  estado: EstadoFase
  feitos: number
  proximo: string
}

type LinhaTreino = { treino_slug: string; data: string; created_at: string }

// Lê a fase e os treinos feitos. Na primeira vez cria a adaptação começando
// hoje; depois de uma pausa longa recua uma fase; e quando a semana leve
// fecha os 6 treinos, passa sozinho pro próximo ciclo.
export async function carregarFase(): Promise<Progresso> {
  const hoje = hojeLocal()
  const supabase = createBrowserSupabaseClient()
  const [fase, treinos] = await Promise.all([
    supabase.from('bt_fase').select('fase, inicio, rodada, ciclo, regioes_dor').maybeSingle<LinhaFase>(),
    supabase.from('bt_treino').select('treino_slug, data, created_at').order('created_at', { ascending: false }).limit(400),
  ])
  if (fase.error) throw new Error(fase.error.message)
  if (treinos.error) throw new Error(treinos.error.message)

  const lista = (treinos.data ?? []) as LinhaTreino[]
  const daSemana = lista.filter((t) => ORDEM_DA_SEMANA.includes(t.treino_slug))
  const proximo = proximoTreino(ORDEM_DA_SEMANA, daSemana[0]?.treino_slug ?? null)

  let estado = fase.data ? deLinha(fase.data) : estadoInicial(hoje)
  let mudou = !fase.data

  const depoisDaPausa = fase.data ? voltarDePausa(estado, lista[0]?.data ?? null, hoje) : null
  if (depoisDaPausa) {
    estado = depoisDaPausa
    mudou = true
  }

  let feitos = daSemana.filter((t) => t.data >= estado.inicio).length
  if (estado.fase === 'leve' && faseTerminou(estado, feitos)) {
    estado = passarSemanaLeve(estado, hoje)
    feitos = 0
    mudou = true
  }

  if (mudou) await salvarFase(estado)
  return { estado, feitos, proximo }
}

export async function marcarTreinoFeito(slug: string): Promise<void> {
  const userId = await usuarioId()
  if (!userId) return
  const supabase = createBrowserSupabaseClient()
  const { error } = await supabase
    .from('bt_treino')
    .upsert({ user_id: userId, treino_slug: slug, data: hojeLocal() }, { onConflict: 'user_id,treino_slug,data', ignoreDuplicates: true })
  if (error) throw new Error(error.message)
}

export type UltimaCarga = { cargaKg: number; completou: boolean }

export async function carregarCargas(
  slug: string,
  exercicios: string[]
): Promise<{ anteriores: Record<string, UltimaCarga>; hoje: Record<string, number> }> {
  const supabase = createBrowserSupabaseClient()
  const { data, error } = await supabase
    .from('bt_carga')
    .select('treino_slug, exercicio, data, carga_kg, series_feitas, series_previstas')
    .in('exercicio', exercicios)
    .not('carga_kg', 'is', null)
    .order('data', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)

  const dia = hojeLocal()
  const anteriores: Record<string, UltimaCarga> = {}
  const hoje: Record<string, number> = {}
  for (const linha of data ?? []) {
    const carga = Number(linha.carga_kg)
    if (linha.data === dia) {
      if (linha.treino_slug === slug) hoje[linha.exercicio] = carga
      continue
    }
    if (!anteriores[linha.exercicio]) {
      anteriores[linha.exercicio] = { cargaKg: carga, completou: linha.series_feitas >= linha.series_previstas }
    }
  }
  return { anteriores, hoje }
}

export async function salvarCarga(registro: {
  slug: string
  exercicio: string
  cargaKg: number | null
  seriesFeitas: number
  seriesPrevistas: number
}): Promise<void> {
  const userId = await usuarioId()
  if (!userId) return
  const supabase = createBrowserSupabaseClient()
  const { error } = await supabase.from('bt_carga').upsert(
    {
      user_id: userId,
      treino_slug: registro.slug,
      exercicio: registro.exercicio,
      data: hojeLocal(),
      carga_kg: registro.cargaKg,
      series_feitas: registro.seriesFeitas,
      series_previstas: registro.seriesPrevistas,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,treino_slug,exercicio,data' }
  )
  if (error) throw new Error(error.message)
}
