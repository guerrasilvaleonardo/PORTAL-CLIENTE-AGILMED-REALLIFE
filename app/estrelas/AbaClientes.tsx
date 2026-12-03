'use client'

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { MESES, formatarData, hojeBrasilia, limitesAno, limitesMes, percentual } from '@/lib/estrelas'

/*
 * Aba "Clientes" — Programa de Estrelas do Cliente, FASE 1 (só a equipe vê).
 *
 * As estrelas são calculadas no banco (supabase/clientes-estrelas.sql) a
 * partir do que o portal já registra. Nada aqui grava estrelas: a tela só
 * consulta, e o decisor (pode_decidir_estrelas) estorna e ajusta os pesos
 * por funções do banco, com justificativa.
 *
 * O cliente não vê nada desta aba, e o banco recusa a consulta para ele.
 */

type Resumo = {
  empresa_id: string
  empresa: string
  total: number
  estrelas_resposta: number
  estrelas_avaliacao: number
  estrelas_renovacao: number
  estrelas_certificados: number
  respostas_no_prazo: number
  periodos_aguardando: number
  cobrancas: number
  avaliacoes: number
  renovacoes_antecipadas: number
  meses_certificados_ok: number
  meses_certificados: number
}

type Evento = {
  empresa_id: string
  empresa: string
  data: string
  criterio: 'resposta' | 'avaliacao' | 'renovacao' | 'certificados' | 'cobranca'
  chave: string
  chamado_id: string | null
  referencia: string
  estrelas: number
  estrelas_regra: number
  estornado: boolean
  observacao: string
}

type Mensal = { empresa_id: string; empresa: string; mes: number; estrelas: number }

type Config = {
  data_inicio: string
  dias_resposta: number
  pts_resposta: number
  pts_avaliacao: number
  pts_renovacao: number
  dias_renovacao: number
  pts_certificados: number
  pct_certificados: number
}

type Estorno = { id: number; chave: string }

const ROTULO_CRITERIO: Record<Evento['criterio'], string> = {
  resposta: 'Resposta ao "Aguardando cliente"',
  avaliacao: 'Avaliação do chamado',
  renovacao: 'Renovação de Documento SST',
  certificados: 'Certificados em dia no mês',
  cobranca: 'Cobrança por falta de retorno',
}

function semInstalacao(e: any) {
  const texto = (e?.code || '') + ' ' + (e?.message || '')
  return /PGRST202|42883|42P01|Could not find the function|does not exist|schema cache/i.test(texto)
}

export default function AbaClientes({
  hoje,
  podeDecidir,
}: {
  hoje: ReturnType<typeof hojeBrasilia>
  podeDecidir: boolean
}) {
  const [ano, setAno] = useState(hoje.ano)
  const [mes, setMes] = useState(0) // 0 = ano inteiro
  const [resumo, setResumo] = useState<Resumo[]>([])
  const [mensal, setMensal] = useState<Mensal[]>([])
  const [cfg, setCfg] = useState<Config | null>(null)
  const [aberta, setAberta] = useState<string | null>(null)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [estornos, setEstornos] = useState<Estorno[]>([])
  const [carregando, setCarregando] = useState(true)
  const [carregandoEventos, setCarregandoEventos] = useState(false)
  const [instalado, setInstalado] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [versao, setVersao] = useState(0)

  const periodo = useMemo(() => (mes ? limitesMes(ano, mes) : limitesAno(ano)), [ano, mes])

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const [r, m, c] = await Promise.all([
        supabase.rpc('clientes_estrelas_resumo', { p_inicio: periodo.inicio, p_fim: periodo.fim }),
        supabase.rpc('clientes_estrelas_mensal', { p_ano: ano }),
        supabase.from('clientes_estrelas_config').select('*').maybeSingle(),
      ])
      if (r.error) {
        if (semInstalacao(r.error)) {
          setInstalado(false)
          return
        }
        throw r.error
      }
      if (m.error) throw m.error
      setInstalado(true)
      setResumo(((r.data || []) as any[]).map((l) => ({ ...l })) as Resumo[])
      setMensal((m.data || []) as Mensal[])
      setCfg((c.data as Config) || null)
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível carregar as estrelas dos clientes.')
    } finally {
      setCarregando(false)
    }
  }, [periodo, ano])

  useEffect(() => {
    carregar()
  }, [carregar, versao])

  const carregarEventos = useCallback(
    async (empresaId: string) => {
      setCarregandoEventos(true)
      try {
        const { data, error } = await supabase.rpc('clientes_estrelas_eventos', {
          p_inicio: periodo.inicio,
          p_fim: periodo.fim,
        })
        if (error) throw error
        setEventos(((data || []) as Evento[]).filter((e) => e.empresa_id === empresaId))
        if (podeDecidir) {
          const { data: es } = await supabase
            .from('clientes_estrelas_estornos')
            .select('id, chave')
            .eq('empresa_id', empresaId)
            .is('desfeito_em', null)
          setEstornos((es || []) as Estorno[])
        }
      } catch (e: any) {
        setErro(e?.message || 'Não foi possível carregar os detalhes da empresa.')
      } finally {
        setCarregandoEventos(false)
      }
    },
    [periodo, podeDecidir]
  )

  useEffect(() => {
    if (aberta) carregarEventos(aberta)
  }, [aberta, carregarEventos, versao])

  const totais = useMemo(() => {
    const soma = (k: keyof Resumo) => resumo.reduce((s, l) => s + Number(l[k] || 0), 0)
    return {
      estrelas: soma('total'),
      empresas: resumo.filter((l) => l.total > 0).length,
      noPrazo: soma('respostas_no_prazo'),
      periodos: soma('periodos_aguardando'),
      cobrancas: soma('cobrancas'),
    }
  }, [resumo])

  async function estornar(ev: Evento) {
    const motivo = window.prompt('Motivo do estorno (mínimo de 5 caracteres):', '')
    if (motivo === null) return
    setErro('')
    setAviso('')
    const { error } = await supabase.rpc('clientes_estrelas_estornar', {
      p_chave: ev.chave,
      p_empresa: ev.empresa_id,
      p_motivo: motivo,
    })
    if (error) return setErro(error.message)
    setAviso('Estorno registrado. Ele pode ser desfeito a qualquer momento.')
    setVersao((v) => v + 1)
  }

  async function desfazer(ev: Evento) {
    const est = estornos.find((e) => e.chave === ev.chave)
    if (!est) return
    const motivo = window.prompt('Motivo para desfazer o estorno (mínimo de 5 caracteres):', '')
    if (motivo === null) return
    setErro('')
    setAviso('')
    const { error } = await supabase.rpc('clientes_estrelas_desfazer_estorno', { p_estorno: est.id, p_motivo: motivo })
    if (error) return setErro(error.message)
    setAviso('Estorno desfeito.')
    setVersao((v) => v + 1)
  }

  if (!instalado) {
    return (
      <div className="banner bad">
        As estrelas dos clientes ainda não foram instaladas no banco de dados. Rode o arquivo
        supabase/clientes-estrelas.sql no Supabase.
      </div>
    )
  }

  const anos = Array.from({ length: Math.max(1, hoje.ano - 2026 + 1) }, (_, i) => 2026 + i)
  const empresasMensal = [...new Set(mensal.map((m) => m.empresa_id))]
  const nomeEmpresa = (id: string) => mensal.find((m) => m.empresa_id === id)?.empresa || ''
  const grade = 'minmax(180px, 1.6fr) repeat(8, minmax(84px, 1fr))'

  return (
    <>
      <div className="banner" style={{ background: 'var(--amber-tint)', color: 'var(--amber)' }}>
        <strong>Fase 1 — calibração, só a equipe vê.</strong> Os clientes não veem estas estrelas. As estrelas são
        calculadas na hora a partir do portal; ao mudar um peso, todo o período é recalculado.
      </div>

      {erro && <div className="banner bad">{erro}</div>}
      {aviso && <div className="banner good">{aviso}</div>}

      <div className="filters">
        <select value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Ano">
          {anos.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select value={mes} onChange={(e) => setMes(Number(e.target.value))} aria-label="Mês">
          <option value={0}>Ano inteiro</option>
          {MESES.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
      </div>

      <div className="stats">
        <div className="stat cartao-estrela">
          <div className="num">{totais.estrelas} ★</div>
          <div className="lbl">Estrelas no período</div>
        </div>
        <div className="stat">
          <div className="num">{totais.empresas}</div>
          <div className="lbl">Empresas com estrelas</div>
        </div>
        <div className="stat good">
          <div className="num">{percentual(totais.noPrazo, totais.periodos)}</div>
          <div className="lbl">Respostas no prazo ({totais.noPrazo} de {totais.periodos})</div>
        </div>
        <div className={'stat' + (totais.cobrancas ? ' bad' : '')}>
          <div className="num">{totais.cobrancas}</div>
          <div className="lbl">Esperas com cobrança</div>
        </div>
      </div>

      <div className="table-wrap">
        <div className="table-scroll">
          <div className="trow thead" style={{ gridTemplateColumns: grade, minWidth: 980 }}>
            <span>Empresa</span>
            <span style={{ textAlign: 'right' }}>★ Total</span>
            <span style={{ textAlign: 'right' }} title="Respondeu no prazo / esperas decididas">★ Resposta</span>
            <span style={{ textAlign: 'right' }}>★ Avaliação</span>
            <span style={{ textAlign: 'right' }} title="Renovação de Documento SST pedida com antecedência">★ Renovação</span>
            <span style={{ textAlign: 'right' }} title="Meses com certificados em dia / meses avaliados">★ Certificados</span>
            <span style={{ textAlign: 'right' }}>% no prazo</span>
            <span style={{ textAlign: 'right' }}>Cobranças</span>
            <span style={{ textAlign: 'right' }}>Detalhe</span>
          </div>

          {carregando ? (
            <div className="empty-state">Carregando...</div>
          ) : resumo.length === 0 ? (
            <div className="empty-state">Nenhum evento de cliente neste período.</div>
          ) : (
            resumo.map((l) => (
              <Fragment key={l.empresa_id}>
                <div className="trow" style={{ gridTemplateColumns: grade, minWidth: 980 }}>
                  <span className="tname">{l.empresa}</span>
                  <span className="mono estrela-ouro" style={{ textAlign: 'right', fontWeight: 800 }}>{l.total} ★</span>
                  <span className="mono" style={{ textAlign: 'right' }}>
                    {l.estrelas_resposta} <span className="tmuted">({l.respostas_no_prazo}/{l.periodos_aguardando})</span>
                  </span>
                  <span className="mono" style={{ textAlign: 'right' }}>{l.estrelas_avaliacao}</span>
                  <span className="mono" style={{ textAlign: 'right' }}>{l.estrelas_renovacao}</span>
                  <span className="mono" style={{ textAlign: 'right' }}>
                    {l.estrelas_certificados} <span className="tmuted">({l.meses_certificados_ok}/{l.meses_certificados})</span>
                  </span>
                  <span className="mono" style={{ textAlign: 'right' }}>{percentual(l.respostas_no_prazo, l.periodos_aguardando)}</span>
                  <span className="mono" style={{ textAlign: 'right' }}>
                    {l.cobrancas ? <span className="pill bad">{l.cobrancas}</span> : 0}
                  </span>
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
                  <DetalheEmpresa
                    eventos={eventos}
                    carregando={carregandoEventos}
                    podeDecidir={podeDecidir}
                    onEstornar={estornar}
                    onDesfazer={desfazer}
                  />
                )}
              </Fragment>
            ))
          )}
        </div>
      </div>

      {!carregando && empresasMensal.length > 0 && (
        <div className="panel">
          <div className="panel-head">
            <div className="section-title">Evolução mês a mês · {ano}</div>
          </div>
          <div className="panel-body" style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', fontSize: 13, minWidth: 820 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '4px 8px' }}>Empresa</th>
                  {MESES.map((m) => (
                    <th key={m} style={{ textAlign: 'right', padding: '4px 6px' }}>{m.slice(0, 3)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {empresasMensal.map((id) => (
                  <tr key={id}>
                    <td style={{ padding: '4px 8px', fontWeight: 600 }}>{nomeEmpresa(id)}</td>
                    {MESES.map((_, i) => {
                      const v = mensal.find((m) => m.empresa_id === id && m.mes === i + 1)?.estrelas
                      return (
                        <td key={i} className="mono" style={{ textAlign: 'right', padding: '4px 6px', color: v ? undefined : 'var(--ink-faint)' }}>
                          {v ?? '·'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cfg && <PainelRegras cfg={cfg} podeDecidir={podeDecidir} onSalvo={() => { setAviso('Pesos salvos. O período foi recalculado.'); setVersao((v) => v + 1) }} />}
    </>
  )
}

function DetalheEmpresa({
  eventos,
  carregando,
  podeDecidir,
  onEstornar,
  onDesfazer,
}: {
  eventos: Evento[]
  carregando: boolean
  podeDecidir: boolean
  onEstornar: (e: Evento) => void
  onDesfazer: (e: Evento) => void
}) {
  if (carregando) return <div className="empty-state">Carregando eventos...</div>
  if (eventos.length === 0) return <div className="empty-state">Nenhum evento neste período.</div>

  return (
    <div style={{ background: 'var(--surface-sunken)', padding: '8px 12px' }}>
      {eventos.map((ev) => (
        <div
          key={ev.chave}
          style={{
            display: 'grid',
            gridTemplateColumns: '92px minmax(200px, 1.3fr) minmax(140px, 1fr) minmax(200px, 2fr) 60px auto',
            gap: 10,
            alignItems: 'center',
            fontSize: 13,
            padding: '6px 0',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <span className="mono">{formatarData(ev.data)}</span>
          <span>{ROTULO_CRITERIO[ev.criterio] || ev.criterio}</span>
          <span>
            {ev.chamado_id ? <Link href={'/atendimento/' + ev.chamado_id}>{ev.referencia}</Link> : ev.referencia}
          </span>
          <span className="tmuted">{ev.observacao}</span>
          <span className="mono estrela-ouro" style={{ textAlign: 'right', fontWeight: 700 }}>
            {ev.estornado ? <s>{ev.estrelas_regra}</s> : ev.estrelas} ★
          </span>
          <span style={{ textAlign: 'right' }}>
            {podeDecidir && ev.criterio !== 'cobranca' && (
              ev.estornado ? (
                <button type="button" className="btn btn-sm" onClick={() => onDesfazer(ev)}>Desfazer estorno</button>
              ) : ev.estrelas_regra > 0 ? (
                <button type="button" className="btn btn-sm" onClick={() => onEstornar(ev)}>Estornar</button>
              ) : null
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

function PainelRegras({ cfg, podeDecidir, onSalvo }: { cfg: Config; podeDecidir: boolean; onSalvo: () => void }) {
  const [form, setForm] = useState(cfg)
  const [motivo, setMotivo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => setForm(cfg), [cfg])

  const campo = (k: keyof Config, rotulo: string, min: number, max: number) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
      {rotulo}
      <input
        type="number"
        min={min}
        max={max}
        value={Number(form[k])}
        disabled={!podeDecidir}
        onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })}
        style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px', font: 'inherit', fontWeight: 400, width: 110 }}
      />
    </label>
  )

  async function salvar() {
    setSalvando(true)
    setErro('')
    const { error } = await supabase.rpc('clientes_estrelas_salvar_config', {
      p_dias_resposta: form.dias_resposta,
      p_pts_resposta: form.pts_resposta,
      p_pts_avaliacao: form.pts_avaliacao,
      p_pts_renovacao: form.pts_renovacao,
      p_dias_renovacao: form.dias_renovacao,
      p_pts_certificados: form.pts_certificados,
      p_pct_certificados: form.pct_certificados,
      p_data_inicio: form.data_inicio,
      p_motivo: motivo,
    })
    setSalvando(false)
    if (error) return setErro(error.message)
    setMotivo('')
    onSalvo()
  }

  return (
    <details className="panel" open={podeDecidir}>
      <summary className="panel-head" style={{ cursor: 'pointer' }}>
        <span className="section-title">Regras e pesos {podeDecidir ? '(você pode ajustar)' : ''}</span>
      </summary>
      <div className="panel-body">
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--ink-muted)', lineHeight: 1.6 }}>
          <li>Respondeu em "Aguardando cliente" em até {cfg.dias_resposta} dia(s) útil(eis): +{cfg.pts_resposta}. Só conta mensagem do cliente no chamado.</li>
          <li>Avaliou o chamado, com qualquer nota: +{cfg.pts_avaliacao}. A nota nunca muda as estrelas do cliente.</li>
          <li>Pediu renovação de Documento SST mais de {cfg.dias_renovacao} dias antes do prazo: +{cfg.pts_renovacao} (uma vez por documento).</li>
          <li>Mês fechado com {Number(cfg.pct_certificados)}% ou mais dos certificados em dia: +{cfg.pts_certificados} (só empresas com Certificados ou Treinamentos; desligados e validade não informada ficam fora).</li>
          <li>Cobrança de falta de retorno: só indicador, sem estrela.</li>
          <li>Empresa interna e chamado cancelado ficam fora. Contagem desde {formatarData(cfg.data_inicio)}.</li>
        </ul>

        {podeDecidir && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {campo('dias_resposta', 'Prazo de resposta (dias úteis)', 1, 10)}
              {campo('pts_resposta', '★ Resposta', 0, 10)}
              {campo('pts_avaliacao', '★ Avaliação', 0, 10)}
              {campo('dias_renovacao', 'Antecedência da renovação (dias)', 1, 365)}
              {campo('pts_renovacao', '★ Renovação', 0, 10)}
              {campo('pct_certificados', 'Meta de certificados (%)', 1, 100)}
              {campo('pts_certificados', '★ Certificados', 0, 10)}
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
              Justificativa (obrigatória)
              <input
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex.: calibração após 1º mês de dados"
                style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', font: 'inherit', fontWeight: 400 }}
              />
            </label>
            {erro && <div className="banner bad">{erro}</div>}
            <div>
              <button type="button" className="btn btn-sm" disabled={salvando || motivo.trim().length < 5} onClick={salvar}>
                {salvando ? 'Salvando...' : 'Salvar pesos'}
              </button>
            </div>
          </>
        )}
      </div>
    </details>
  )
}
