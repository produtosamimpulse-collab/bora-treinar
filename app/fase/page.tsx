'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { carregarFase, hojeLocal, salvarFase } from '@/lib/treinos-prontos/banco'
import { FASES, decidir, proximoEstado, type EstadoFase, type RespostasFase } from '@/lib/treinos-prontos/periodizacao'
import { NOMES_REGIOES, type Regiao } from '@/lib/treinos-prontos/regioes'

const PESOS: Array<{ id: RespostasFase['peso']; rotulo: string }> = [
  { id: 'leve', rotulo: 'Leve' },
  { id: 'no-ponto', rotulo: 'No ponto' },
  { id: 'pesado', rotulo: 'Pesado demais' },
]

const DIAS: Array<{ id: RespostasFase['dias']; rotulo: string }> = [
  { id: 'pouco', rotulo: '0 a 1' },
  { id: 'medio', rotulo: '2 a 3' },
  { id: 'bem', rotulo: '4 ou mais' },
]

const REGIOES = Object.keys(NOMES_REGIOES) as Regiao[]

function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
        ativo ? 'border-black bg-brand text-black' : 'border-border-subtle bg-surface text-foreground/70'
      }`}
    >
      {children}
    </button>
  )
}

export default function FasePage() {
  const router = useRouter()
  const [estado, setEstado] = useState<EstadoFase | null>(null)
  const [comDor, setComDor] = useState<boolean | null>(null)
  const [dor, setDor] = useState<Regiao[]>([])
  const [peso, setPeso] = useState<RespostasFase['peso'] | null>(null)
  const [dias, setDias] = useState<RespostasFase['dias'] | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    carregarFase()
      .then((lido) => {
        setEstado(lido)
        if (lido.regioesDor.length > 0) setDor(lido.regioesDor)
      })
      .catch(() => setErro('Não deu pra carregar sua fase. Tente de novo.'))
  }, [])

  const respostas: RespostasFase | null =
    comDor !== null && peso && dias && (!comDor || dor.length > 0) ? { dor: comDor ? dor : [], peso, dias } : null

  async function confirmar() {
    if (!estado || !respostas) return
    setSalvando(true)
    setErro(null)
    try {
      await salvarFase(proximoEstado(estado, respostas, hojeLocal()))
      router.push('/')
    } catch {
      setErro('Não deu pra salvar. Tente de novo.')
      setSalvando(false)
    }
  }

  const proxima = estado && respostas ? FASES[proximoEstado(estado, respostas, hojeLocal()).fase].nome : null
  const decisao = respostas ? decidir(respostas) : null

  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl bg-background px-4 pb-12 pt-6 text-foreground sm:px-8">
      <Link href="/" className="text-xs text-foreground/60 underline underline-offset-4">
        ← Treinos
      </Link>
      <h1 className="mt-2 font-display text-3xl uppercase leading-tight">
        Fim da fase {estado ? FASES[estado.fase].nome : ''}
      </h1>

      <section className="mt-8">
        <h2 className="text-sm font-semibold">Sentiu dor em algum lugar?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Opcao ativo={comDor === false} onClick={() => setComDor(false)}>
            Não
          </Opcao>
          <Opcao ativo={comDor === true} onClick={() => setComDor(true)}>
            Sim
          </Opcao>
        </div>
        {comDor && (
          <div className="mt-3 flex flex-wrap gap-2">
            {REGIOES.map((r) => (
              <Opcao
                key={r}
                ativo={dor.includes(r)}
                onClick={() => setDor(dor.includes(r) ? dor.filter((x) => x !== r) : [...dor, r])}
              >
                {NOMES_REGIOES[r]}
              </Opcao>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold">Como foi o peso?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {PESOS.map((p) => (
            <Opcao key={p.id} ativo={peso === p.id} onClick={() => setPeso(p.id)}>
              {p.rotulo}
            </Opcao>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold">Quantos dias por semana você treinou?</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {DIAS.map((d) => (
            <Opcao key={d.id} ativo={dias === d.id} onClick={() => setDias(d.id)}>
              {d.rotulo}
            </Opcao>
          ))}
        </div>
      </section>

      {proxima && decisao && (
        <p className="mt-8 text-sm">
          Próxima fase: <span className="font-semibold">{proxima}</span>
          {decisao === 'segura' && ' (repete pra firmar)'}
          {decisao === 'volta' && ' (um passo atrás pra recuperar)'}
        </p>
      )}
      {erro && <p className="mt-4 text-sm font-medium text-red-600">{erro}</p>}

      <button
        type="button"
        onClick={confirmar}
        disabled={!respostas || salvando}
        className="mt-6 min-h-11 w-full rounded-full bg-brand py-4 text-sm font-semibold uppercase tracking-wide text-black disabled:opacity-40"
      >
        {salvando ? 'Salvando…' : 'Começar a próxima fase'}
      </button>
    </main>
  )
}
