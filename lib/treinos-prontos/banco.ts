import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { estadoInicial, passarSemanaLeve, faseTerminou, type EstadoFase } from './periodizacao'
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

// Lê a fase da pessoa. Na primeira vez cria a adaptação começando hoje, e se
// a semana leve já acabou, passa sozinho pro próximo ciclo.
export async function carregarFase(): Promise<EstadoFase> {
  const hoje = hojeLocal()
  const supabase = createBrowserSupabaseClient()
  const { data, error } = await supabase
    .from('bt_fase')
    .select('fase, inicio, rodada, ciclo, regioes_dor')
    .maybeSingle<LinhaFase>()
  if (error) throw new Error(error.message)

  if (!data) {
    const inicial = estadoInicial(hoje)
    await salvarFase(inicial)
    return inicial
  }

  const estado = deLinha(data)
  if (estado.fase === 'leve' && faseTerminou(estado, hoje)) {
    const proximo = passarSemanaLeve(estado, hoje)
    await salvarFase(proximo)
    return proximo
  }
  return estado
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
