'use client'

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'

/*
 * Aba "Jornada" — Jornada de Maturidade em Gestão Preventiva (1ª versão,
 * só a equipe vê). 33 graus em 5 fases, Real Life + ÁgilMed.
 *
 * Todo cálculo está no banco (supabase/jornada-clientes.sql). Os graus
 * automáticos saem do portal; os demais esperam o responsável técnico,
 * que registra "Cumprido", "Não se aplica" ou "Não cumprido" com
 * justificativa (marcação pode_decidir_estrelas). Nada é apagado: cada
 * decisão substituída ou desfeita fica no histórico.
 */

type Resumo = {
  empresa_id: string
  empresa: string
  graus_ativos: number
  fase_atual: number
  pendentes_rt: number
  nao_cumpridos: number
  fase1: number
  fase2: number
  fase3: number
  fase4: number
  fase5: number
}

type Grau = {
  grau: number
  fase: number
  titulo: string
  regra: string
  situacao: 'cumprido' | 'nao_aplicavel' | 'nao_cumprido' | 'pendente_rt'
  origem: 'auto' | 'rt'
  detalhe: string
  validacao_id: number | null
  valido_ate: string | null
}

type Fase = { fase: number; nome: string; pergunta: string }

const GRAUS_POR_FASE = [7, 7, 7, 7, 5]

const ROTULO: Record<Grau['situacao'], { texto: string; pill: string }> = {
  cumprido: { texto: 'Cumprido', pill: 'pill good' },
  nao_aplicavel: { texto: 'Não se aplica', pill: 'pill neutro' },
  nao_cumprido: { texto: 'Em aberto', pill: 'pill bad' },
  pendente_rt: { texto: 'Aguarda RT', pill: 'pill warn' },
}

function semInstalacao(e: any) {
  const texto = (e?.code || '') + ' ' + (e?.message || '')
  return /PGRST202|42883|42P01|Could not find the function|does not exist|schema cache/i.test(texto)
}

export default function AbaJornada({ podeDecidir }: { podeDecidir: boolean }) {
  const [resumo, setResumo] = useState<Resumo[]>([])
  const [fases, setFases] = useState<Fase[]>([])
  const [aberta, setAberta] = useState<string | null>(null)
  const [graus, setGraus] = useState<Grau[]>([])
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [carregandoGraus, setCarregandoGraus] = useState(false)
  const [instalado, setInstalado] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [versao, setVersao] = useState(0)

  const nomeFase = useCallback(
    (n: number) => (n >= 6 ? 'Jornada completa' : fases.find((f) => f.fase === n)?.nome || 'Fase ' + n),
    [fases]
  )

  useEffect(() => {
    let ativo = true
    ;(async () => {
      setCarregando(true)
      setErro('')
      try {
        const [r, f] = await Promise.all([
          supabase.rpc('jornada_resumo'),
          supabase.from('jornada_fases').select('fase, nome, pergunta').order('fase'),
        ])
        if (!ativo) return
        if (r.error) {
          if (semInstalacao(r.error)) return setInstalado(false)
          throw r.error
        }
        setInstalado(true)
        setResumo((r.data || []) as Resumo[])
        setFases((f.data || []) as Fase[])
      } catch (e: any) {
        if (ativo) setErro(e?.message || 'Não foi possível carregar a jornada.')
      } finally {
        if (ativo) setCarregando(false)
      }
    })()
    return () => {
      ativo = false
    }
  }, [versao])

  useEffect(() => {
    if (!aberta) return
    let ativo = true
    ;(async () => {
      setCarregandoGraus(true)
      const { data, error } = await supabase.rpc('jornada_calcular', { p_empresa: aberta })
      if (!ativo) return
      if (error) setErro(error.message)
      else setGraus((data || []) as Grau[])
      setCarregandoGraus(false)
    })()
    return () => {
      ativo = false
    }
  }, [aberta, versao])

  const filtrado = useMemo(() => {
    const q = busca
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim()
    if (!q) return resumo
    return resumo.filter((l) =>
      l.empresa
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .includes(q)
    )
  }, [resumo, busca])

  const porFase = useMemo(() => {
    const c = [0, 0, 0, 0, 0, 0]
    for (const l of resumo) c[Math.min(l.fase_atual, 6) - 1]++
    return c
  }, [resumo])

  async function decidir(empresaId: string, g: Grau, decisao: Grau['situacao']) {
    const rotulo = ROTULO[decisao].texto
    const justificativa = window.prompt(`Grau ${g.grau} → "${rotulo}". Justificativa (mínimo de 5 caracteres):`, '')
    if (justificativa === null) return
    const validade = window.prompt('Válido até (DD/MM/AAAA). Deixe em branco se não vence:', '')
    if (validade === null) return
    let valido_ate: string | null = null
    if (validade.trim()) {
      const m = validade.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
      if (!m) return setErro('Data inválida. Use DD/MM/AAAA.')
      valido_ate = `${m[3]}-${m[2]}-${m[1]}`
    }
    setErro('')
    setAviso('')
    const { error } = await supabase.rpc('jornada_validar', {
      p_empresa: empresaId,
      p_grau: g.grau,
      p_decisao: decisao,
      p_justificativa: justificativa,
      p_valido_ate: valido_ate,
    })
    if (error) return setErro(error.message)
    setAviso(`Grau ${g.grau} registrado como "${rotulo}".`)
    setVersao((v) => v + 1)
  }

  async function desfazer(g: Grau) {
    if (!g.validacao_id) return
    const motivo = window.prompt(`Desfazer a decisão do grau ${g.grau}. Motivo (mínimo de 5 caracteres):`, '')
    if (motivo === null) return
    setErro('')
    setAviso('')
    const { error } = await supabase.rpc('jornada_desfazer', { p_validacao: g.validacao_id, p_motivo: motivo })
    if (error) return setErro(error.message)
    setAviso(`Decisão do grau ${g.grau} desfeita. Vale de novo o cálculo automático.`)
    setVersao((v) => v + 1)
  }

  if (!instalado) {
    return (
      <div className="banner bad">
        A jornada ainda não foi instalada no banco de dados. Rode o arquivo supabase/jornada-clientes.sql no
        Supabase.
      </div>
    )
  }

  const grade = 'minmax(200px, 1.6fr) minmax(130px, 1fr) 90px repeat(5, 56px) 90px 90px'

  return (
    <>
      <div className="banner" style={{ background: 'var(--amber-tint)', color: 'var(--amber)' }}>
        <strong>Jornada de Maturidade em Gestão Preventiva — 1ª versão, só a equipe vê.</strong> 33 graus em 5 fases
        (Real Life + ÁgilMed). Grau só com evidência; o grau não atesta conformidade com as NRs.
      </div>

      {erro && <div className="banner bad">{erro}</div>}
      {aviso && <div className="banner good">{aviso}</div>}

      <div className="stats">
        {[1, 2, 3, 4, 5].map((n) => (
          <div className="stat" key={n}>
            <div className="num">{porFase[n - 1]}</div>
            <div className="lbl">Na fase {n} · {nomeFase(n)}</div>
          </div>
        ))}
      </div>

      <div className="filters">
        <input
          type="search"
          placeholder="Buscar empresa"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar empresa"
        />
      </div>

      <div className="table-wrap">
        <div className="table-scroll">
          <div className="trow thead" style={{ gridTemplateColumns: grade, minWidth: 980 }}>
            <span>Empresa</span>
            <span>Fase atual</span>
            <span style={{ textAlign: 'right' }}>Graus</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} style={{ textAlign: 'right' }} title={nomeFase(n)}>F{n}</span>
            ))}
            <span style={{ textAlign: 'right' }} title="Graus que esperam a decisão do responsável técnico">Aguarda RT</span>
            <span style={{ textAlign: 'right' }}>Detalhe</span>
          </div>

          {carregando ? (
            <div className="empty-state">Calculando a jornada das empresas...</div>
          ) : filtrado.length === 0 ? (
            <div className="empty-state">Nenhuma empresa encontrada.</div>
          ) : (
            filtrado.map((l) => (
              <Fragment key={l.empresa_id}>
                <div className="trow" style={{ gridTemplateColumns: grade, minWidth: 980 }}>
                  <span className="tname">{l.empresa}</span>
                  <span>{l.fase_atual >= 6 ? 'Completa' : `${l.fase_atual} · ${nomeFase(l.fase_atual)}`}</span>
                  <span className="mono" style={{ textAlign: 'right', fontWeight: 800 }}>{l.graus_ativos}/33</span>
                  {[l.fase1, l.fase2, l.fase3, l.fase4, l.fase5].map((v, i) => (
                    <span
                      key={i}
                      className="mono"
                      style={{ textAlign: 'right', color: v === GRAUS_POR_FASE[i] ? 'var(--green, #15803d)' : undefined }}
                    >
                      {v}/{GRAUS_POR_FASE[i]}
                    </span>
                  ))}
                  <span className="mono" style={{ textAlign: 'right' }}>{l.pendentes_rt}</span>
                  <span style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-expanded={aberta === l.empresa_id}
                      onClick={() => setAberta(aberta === l.empresa_id ? null : l.empresa_id)}
                    >
                      {aberta === l.empresa_id ? 'Fechar' : 'Ver'}
                    </button>
                  </span>
                </div>
                {aberta === l.empresa_id && (
                  <DetalheJornada
                    graus={graus}
                    fases={fases}
                    carregando={carregandoGraus}
                    podeDecidir={podeDecidir}
                    onDecidir={(g, d) => decidir(l.empresa_id, g, d)}
                    onDesfazer={desfazer}
                  />
                )}
              </Fragment>
            ))
          )}
        </div>
      </div>

      <p style={{ fontSize: 13, color: 'var(--ink-faint)' }}>
        A fase atual é a primeira fase com algum grau em aberto. Graus automáticos: documentos SST vigentes,
        certificados, EPI, inspeções e estrelas de parceria. Documento vencido derruba o grau na hora.
        {podeDecidir ? ' Você pode registrar a decisão de RT em qualquer grau.' : ' Só o responsável técnico registra decisões.'}
      </p>
    </>
  )
}

function DetalheJornada({
  graus,
  fases,
  carregando,
  podeDecidir,
  onDecidir,
  onDesfazer,
}: {
  graus: Grau[]
  fases: Fase[]
  carregando: boolean
  podeDecidir: boolean
  onDecidir: (g: Grau, d: Grau['situacao']) => void
  onDesfazer: (g: Grau) => void
}) {
  if (carregando) return <div className="empty-state">Carregando os graus...</div>
  if (graus.length === 0) return <div className="empty-state">Sem graus para esta empresa.</div>

  return (
    <div style={{ background: 'var(--surface-sunken)', padding: '8px 12px' }}>
      {fases.map((f) => (
        <div key={f.fase} style={{ marginBottom: 10 }}>
          <div style={{ fontWeight: 800, fontSize: 13, margin: '8px 0 4px' }}>
            Fase {f.fase} · {f.nome} <span className="tmuted" style={{ fontWeight: 400 }}>— {f.pergunta}</span>
          </div>
          {graus
            .filter((g) => g.fase === f.fase)
            .map((g) => (
              <div
                key={g.grau}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '40px minmax(220px, 2fr) 110px minmax(200px, 2fr) auto',
                  gap: 10,
                  alignItems: 'center',
                  fontSize: 13,
                  padding: '5px 0',
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <span className="mono" style={{ fontWeight: 800 }}>{g.grau}</span>
                <span>{g.titulo}</span>
                <span>
                  <span className={ROTULO[g.situacao].pill}>{ROTULO[g.situacao].texto}</span>
                </span>
                <span className="tmuted">{g.detalhe}</span>
                <span style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  {podeDecidir &&
                    (g.origem === 'rt' ? (
                      <button type="button" className="btn btn-sm" onClick={() => onDesfazer(g)}>Desfazer</button>
                    ) : (
                      <>
                        <button type="button" className="btn btn-sm" onClick={() => onDecidir(g, 'cumprido')}>Cumprido</button>
                        <button type="button" className="btn btn-sm" onClick={() => onDecidir(g, 'nao_aplicavel')}>Não se aplica</button>
                        {g.situacao === 'cumprido' && (
                          <button type="button" className="btn btn-sm" onClick={() => onDecidir(g, 'nao_cumprido')}>Em aberto</button>
                        )}
                      </>
                    ))}
                </span>
              </div>
            ))}
        </div>
      ))}
    </div>
  )
}
