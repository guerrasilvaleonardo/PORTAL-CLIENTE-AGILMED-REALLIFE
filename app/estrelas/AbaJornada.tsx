'use client'

import { Fragment, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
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

type Catalogo = { grau: number; fase: number; titulo: string; evidencia: string; regra: string; entrega: string }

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
  const [catalogo, setCatalogo] = useState<Catalogo[]>([])
  const [aberta, setAberta] = useState<string | null>(null)
  const [graus, setGraus] = useState<Grau[]>([])
  const [busca, setBusca] = useState('')
  /* null = visão por empresa; número = fila de validação daquele grau. */
  const [porGrau, setPorGrau] = useState<number | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [carregandoGraus, setCarregandoGraus] = useState(false)
  const [instalado, setInstalado] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [versao, setVersao] = useState(0)
  /* null = SQL da página do cliente (jornada-cliente.sql) ainda não rodou. */
  const [visivel, setVisivel] = useState<boolean | null>(null)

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
        const [r, f, c, v] = await Promise.all([
          supabase.rpc('jornada_resumo'),
          supabase.from('jornada_fases').select('fase, nome, pergunta').order('fase'),
          supabase.from('jornada_graus').select('grau, fase, titulo, evidencia, regra, entrega').order('grau'),
          supabase.from('jornada_configuracao').select('visivel_cliente').maybeSingle(),
        ])
        if (ativo) setVisivel(v.error ? null : !!(v.data as any)?.visivel_cliente)
        if (!ativo) return
        if (r.error) {
          if (semInstalacao(r.error)) return setInstalado(false)
          throw r.error
        }
        setInstalado(true)
        setResumo((r.data || []) as Resumo[])
        setFases((f.data || []) as Fase[])
        setCatalogo((c.data || []) as Catalogo[])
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

  async function decidir(
    empresaId: string,
    g: Grau,
    decisao: Grau['situacao'],
    pronto?: { justificativa: string; validoAte: string | null }
  ) {
    const rotulo = ROTULO[decisao].texto
    let justificativa: string
    let valido_ate: string | null = null
    if (pronto && pronto.justificativa.trim().length >= 5) {
      justificativa = pronto.justificativa.trim()
      valido_ate = pronto.validoAte || null
    } else {
      const j = window.prompt(`Grau ${g.grau} → "${rotulo}". Justificativa (mínimo de 5 caracteres):`, '')
      if (j === null) return
      justificativa = j
      const validade = window.prompt('Válido até (DD/MM/AAAA). Deixe em branco se não vence:', '')
      if (validade === null) return
      if (validade.trim()) {
        const m = validade.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
        if (!m) return setErro('Data inválida. Use DD/MM/AAAA.')
        valido_ate = `${m[3]}-${m[2]}-${m[1]}`
      }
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

  async function alternarVisibilidade() {
    const ligar = !visivel
    const motivo = window.prompt(
      ligar
        ? 'Liberar "Sua Jornada" para TODOS os clientes. Justificativa (mínimo de 5 caracteres):'
        : 'Esconder "Sua Jornada" dos clientes. Justificativa (mínimo de 5 caracteres):',
      ''
    )
    if (motivo === null) return
    setErro('')
    setAviso('')
    const { error } = await supabase.rpc('jornada_definir_visibilidade', { p_visivel: ligar, p_motivo: motivo })
    if (error) return setErro(error.message)
    setAviso(ligar ? 'A página "Sua Jornada" está liberada para os clientes.' : 'A página "Sua Jornada" foi escondida dos clientes.')
    setVersao((n) => n + 1)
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

  const grade = 'minmax(200px, 1.6fr) minmax(130px, 1fr) 90px repeat(5, 56px) 90px 230px'

  return (
    <>
      <div className="banner" style={{ background: 'var(--amber-tint)', color: 'var(--amber)' }}>
        <strong>Jornada de Maturidade em Gestão Preventiva.</strong> 33 graus em 5 fases
        (Real Life + ÁgilMed). Grau só com evidência; o grau não atesta conformidade com as NRs.
      </div>

      <ComoFuncionaJornada fases={fases} catalogo={catalogo} />

      {visivel !== null && (
        <div
          className={'banner' + (visivel ? ' good' : '')}
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}
        >
          <span style={{ flex: '1 1 360px' }}>
            {visivel ? (
              <><strong>Visível para os clientes.</strong> Cada cliente vê só a própria empresa em &quot;Sua Jornada&quot;.</>
            ) : (
              <><strong>Escondida dos clientes.</strong> Use &quot;Ver como o cliente&quot; em cada empresa para conferir antes de liberar.</>
            )}
          </span>
          {podeDecidir && (
            <button type="button" className="btn btn-sm" onClick={alternarVisibilidade}>
              {visivel ? 'Esconder dos clientes' : 'Liberar para os clientes'}
            </button>
          )}
        </div>
      )}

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
        <select
          value={porGrau ?? ''}
          onChange={(e) => setPorGrau(e.target.value ? Number(e.target.value) : null)}
          aria-label="Visão"
        >
          <option value="">Visão por empresa</option>
          {catalogo.map((g) => (
            <option key={g.grau} value={g.grau}>
              Validar grau {g.grau} · {g.titulo.length > 48 ? g.titulo.slice(0, 48) + '…' : g.titulo}
            </option>
          ))}
        </select>
      </div>

      {porGrau !== null ? (
        <FilaPorGrau
          grau={catalogo.find((g) => g.grau === porGrau)}
          busca={busca}
          versao={versao}
          podeDecidir={podeDecidir}
          onDecidir={decidir}
          onDesfazer={desfazer}
        />
      ) : (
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
                    {visivel !== null && (
                      <a
                        href={'/jornada?empresa=' + l.empresa_id}
                        target="_blank"
                        rel="noopener"
                        className="btn btn-sm"
                        style={{ marginRight: 6 }}
                        title="Abre a página Sua Jornada como esta empresa vê"
                      >
                        Ver como o cliente
                      </a>
                    )}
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

      )}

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

/*
 * Guia para a equipe interna. Fica no topo da aba, recolhido; abre na
 * primeira visita de cada pessoa (lembrado no navegador).
 */
const CHAVE_GUIA = 'jornada-guia-visto'

function ComoFuncionaJornada({ fases, catalogo }: { fases: Fase[]; catalogo: Catalogo[] }) {
  const [aberto, setAberto] = useState(false)

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(CHAVE_GUIA)) {
        setAberto(true)
        window.localStorage.setItem(CHAVE_GUIA, '1')
      }
    } catch {
      /* navegador sem armazenamento: fica recolhido */
    }
  }, [])

  const p: CSSProperties = { margin: '0 0 8px', fontSize: 14, lineHeight: 1.55 }
  const h: CSSProperties = { margin: '14px 0 6px', fontSize: 14, fontWeight: 800 }
  const cel: CSSProperties = { padding: '4px 8px', borderBottom: '1px solid var(--border)', verticalAlign: 'top' }

  return (
    <details
      className="panel como-funciona"
      open={aberto}
      onToggle={(e) => setAberto((e.target as HTMLDetailsElement).open)}
    >
      <summary className="panel-head" style={{ cursor: 'pointer' }}>
        <span className="section-title">Como funciona a Jornada (guia da equipe)</span>
      </summary>
      <div className="panel-body" style={{ maxWidth: 980 }}>
        <p style={p}>
          <strong>Em uma frase:</strong> cada empresa cliente percorre 33 graus de maturidade em gestão preventiva,
          em 5 fases, cobrindo o que a Real Life e a ÁgilMed entregam. O grau mede o que a empresa já tem implantado
          e comprovado, nunca o que ela comprou.
        </p>
        <p style={p}>
          A referência técnica é a Curva de Bradley (reativo → dependente → independente → interdependente) e a
          Escada de Cultura de Segurança de Hudson. O cliente vê a própria jornada na página <strong>Sua Jornada</strong>{' '}
          só quando o Leonardo liberar (chave logo abaixo deste guia). Enquanto estiver escondida, não mostre nem
          envie a jornada ao cliente. Ele nunca vê outras empresas nem as justificativas internas do responsável
          técnico; graus que esperam o RT aparecem para ele como &quot;Em avaliação&quot;.
        </p>

        <div style={h}>As 5 fases</div>
        <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
          <thead>
            <tr>
              <th style={{ ...cel, textAlign: 'left' }}>Fase</th>
              <th style={{ ...cel, textAlign: 'left' }}>Graus</th>
              <th style={{ ...cel, textAlign: 'left' }}>Pergunta que responde</th>
            </tr>
          </thead>
          <tbody>
            {fases.map((f, i) => (
              <tr key={f.fase}>
                <td style={cel}><strong>{f.fase}. {f.nome}</strong></td>
                <td style={cel}>{[1, 8, 15, 22, 29][i]} a {[7, 14, 21, 28, 33][i]}</td>
                <td style={cel}>{f.pergunta}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ ...p, marginTop: 8 }}>
          A <strong>fase atual</strong> é a primeira fase que ainda tem algum grau em aberto. Para a empresa passar de
          fase, todos os graus da fase anterior precisam estar cumpridos ou marcados como &quot;não se aplica&quot;.
        </p>

        <div style={h}>O que significa cada situação</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.6 }}>
          <li><span className="pill good">Cumprido</span> há evidência válida (no portal ou validada pelo responsável técnico).</li>
          <li><span className="pill neutro">Não se aplica</span> o responsável técnico registrou, com justificativa, que o grau não vale para a empresa (ex.: sem climatização, sem atividade licenciável).</li>
          <li><span className="pill bad">Em aberto</span> falta a evidência ou ela venceu. O detalhe ao lado diz o motivo.</li>
          <li><span className="pill warn">Aguarda RT</span> o portal não consegue medir sozinho: o responsável técnico precisa decidir.</li>
        </ul>
        <p style={{ ...p, marginTop: 8 }}>
          Documento ou certificado vencido derruba o grau na hora; ao renovar e cadastrar, o grau volta sozinho.
        </p>

        <div style={h}>Os 33 graus e como cada um conta</div>
        {fases.map((f) => (
          <div key={f.fase} style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 13, fontWeight: 700, margin: '6px 0 4px' }}>Fase {f.fase} · {f.nome}</div>
            <table style={{ borderCollapse: 'collapse', fontSize: 13, width: '100%' }}>
              <tbody>
                {catalogo
                  .filter((g) => g.fase === f.fase)
                  .map((g) => (
                    <tr key={g.grau}>
                      <td style={{ ...cel, width: 36, fontWeight: 800 }}>{g.grau}</td>
                      <td style={cel}>{g.titulo}</td>
                      <td style={{ ...cel, width: 230, color: 'var(--ink-muted)' }}>{g.evidencia}</td>
                      <td style={{ ...cel, width: 130 }}>
                        {g.regra === 'rt' ? 'Responsável técnico' : 'Automático'}
                      </td>
                      <td style={{ ...cel, width: 130, color: 'var(--ink-muted)' }}>{g.entrega}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}

        <div style={h}>O que a equipe faz no dia a dia</div>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
          <li>
            <strong>Cadastre todo documento entregue em Documentos SST</strong>, com o tipo certo e o vencimento: PGR,
            PCMSO, LTCAT e laudos, licença ou laudo do Corpo de Bombeiros, licença ambiental, AEP/AET, PCA, PPR, PMOC e
            análise da qualidade do ar (QAI). Documento fora do portal não conta.
          </li>
          <li>
            <strong>Registre certificados com tipo e validade</strong> e marque os colaboradores desligados. Isso
            alimenta os graus de CIPA, brigada e 90% dos treinamentos em dia.
          </li>
          <li>
            <strong>Use os módulos de EPI e Inspeções</strong> nas empresas que contrataram: entregas com CA válido,
            inspeções concluídas e não conformidades tratadas no prazo.
          </li>
          <li>
            <strong>Peça ao cliente que responda pelo portal</strong>, e não por WhatsApp ou telefone. Só a resposta no
            chamado conta para o grau 14 (parceria).
          </li>
          <li>
            <strong>Evidência que não cabe no portal</strong> (recibo do eSocial, OS assinadas, DDS, SIPAT, auditoria):
            anexe ao chamado da empresa e avise o Leonardo para validar o grau.
          </li>
          <li>
            <strong>Use a jornada na conversa interna sobre o cliente:</strong> o próximo grau em aberto mostra o
            próximo passo natural da empresa e o serviço que ajuda a chegar lá.
          </li>
        </ol>

        <div style={h}>Cuidados</div>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.6 }}>
          <li>O grau mede maturidade da gestão e <strong>não atesta conformidade com as NRs</strong>. Nunca diga a um cliente que &quot;está em dia com a lei&quot; por causa do grau.</li>
          <li>Grau não se vende: contratar um serviço não dá o grau; implantar e manter, sim.</li>
          <li>Não compare clientes entre si nem cite a situação de uma empresa para outra.</li>
          <li>
            Só o Leonardo (responsável técnico) registra &quot;Cumprido&quot;, &quot;Não se aplica&quot; ou &quot;Em aberto&quot; e desfaz decisões. Toda decisão exige
            justificativa e fica no histórico; nada é apagado.
          </li>
        </ul>
      </div>
    </details>
  )
}

/*
 * Fila de validação de um grau: todas as empresas numa lista, para o
 * responsável técnico decidir uma a uma sem abrir empresa por empresa.
 * Justificativa e validade podem ser preenchidas uma vez e reaproveitadas
 * em cada clique (cada empresa continua sendo uma decisão própria, com
 * registro próprio).
 */
type LinhaGrau = Grau & { empresa_id: string; empresa: string }

function FilaPorGrau({
  grau,
  busca,
  versao,
  podeDecidir,
  onDecidir,
  onDesfazer,
}: {
  grau: Catalogo | undefined
  busca: string
  versao: number
  podeDecidir: boolean
  onDecidir: (
    empresaId: string,
    g: Grau,
    d: Grau['situacao'],
    pronto?: { justificativa: string; validoAte: string | null }
  ) => Promise<void>
  onDesfazer: (g: Grau) => Promise<void>
}) {
  const [linhas, setLinhas] = useState<LinhaGrau[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [soPendentes, setSoPendentes] = useState(true)
  const [justificativa, setJustificativa] = useState('')
  const [validoAte, setValidoAte] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)

  useEffect(() => {
    if (!grau) return
    let vivo = true
    ;(async () => {
      setCarregando(true)
      /* Filtra o grau no servidor: todas as empresas x 33 graus passaria
         do limite de 1000 linhas por consulta do Supabase. */
      const { data, error } = await supabase
        .rpc('jornada_calcular', { p_empresa: null })
        .eq('grau', grau.grau)
        .order('empresa')
      if (!vivo) return
      if (error) setErro(error.message)
      else setLinhas((data || []) as LinhaGrau[])
      setCarregando(false)
    })()
    return () => {
      vivo = false
    }
  }, [grau, versao])

  if (!grau) return null

  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const q = norm(busca.trim())
  const visiveis = linhas
    .filter((l) => (soPendentes ? l.situacao === 'pendente_rt' || l.situacao === 'nao_cumprido' : true))
    .filter((l) => !q || norm(l.empresa).includes(q))
  const pendentes = linhas.filter((l) => l.situacao === 'pendente_rt').length
  const prontos = justificativa.trim().length >= 5

  async function agir(l: LinhaGrau, d: Grau['situacao'] | 'desfazer') {
    setOcupado(l.empresa_id)
    if (d === 'desfazer') await onDesfazer(l)
    else await onDecidir(l.empresa_id, l, d, prontos ? { justificativa, validoAte: validoAte || null } : undefined)
    setOcupado(null)
  }

  return (
    <div className="panel">
      <div className="panel-head" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
        <div className="section-title">Grau {grau.grau} · {grau.titulo}</div>
        <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
          Evidência: {grau.evidencia} · {grau.regra === 'rt' ? 'depende do responsável técnico' : 'automático (você pode registrar decisão por cima)'} ·{' '}
          <strong>{pendentes}</strong> empresa(s) aguardando RT
        </div>
      </div>
      <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {podeDecidir && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600, flex: '1 1 320px' }}>
              Justificativa para os próximos cliques
              <input
                type="text"
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
                placeholder="Ex.: ASOs conferidos na planilha da ÁgilMed em 04/12/2026"
                style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '8px 10px', font: 'inherit', fontWeight: 400 }}
              />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}>
              Válido até (opcional)
              <input
                type="date"
                value={validoAte}
                onChange={(e) => setValidoAte(e.target.value)}
                style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', font: 'inherit', fontWeight: 400 }}
              />
            </label>
            <span style={{ fontSize: 12, color: 'var(--ink-faint)', flex: '1 1 220px' }}>
              {prontos
                ? 'Cada clique registra uma decisão própria para aquela empresa, com esta justificativa.'
                : 'Sem justificativa aqui, o portal pergunta a cada clique.'}
            </span>
          </div>
        )}
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
          <input type="checkbox" checked={soPendentes} onChange={(e) => setSoPendentes(e.target.checked)} />
          Mostrar só as que faltam (aguarda RT ou em aberto)
        </label>
        {erro && <div className="banner bad">{erro}</div>}
        {carregando ? (
          <div className="empty-state">Carregando as empresas...</div>
        ) : visiveis.length === 0 ? (
          <div className="empty-state">Nenhuma empresa nesta lista.</div>
        ) : (
          visiveis.map((l) => (
            <div
              key={l.empresa_id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(200px, 1.4fr) 110px minmax(200px, 2fr) auto',
                gap: 10,
                alignItems: 'center',
                fontSize: 13,
                padding: '6px 0',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span className="tname">{l.empresa}</span>
              <span><span className={ROTULO[l.situacao].pill}>{ROTULO[l.situacao].texto}</span></span>
              <span className="tmuted">{l.detalhe}</span>
              <span style={{ display: 'flex', gap: 4, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                {podeDecidir &&
                  (l.origem === 'rt' ? (
                    <button type="button" className="btn btn-sm" disabled={ocupado === l.empresa_id} onClick={() => agir(l, 'desfazer')}>Desfazer</button>
                  ) : (
                    <>
                      <button type="button" className="btn btn-sm" disabled={ocupado === l.empresa_id} onClick={() => agir(l, 'cumprido')}>Cumprido</button>
                      <button type="button" className="btn btn-sm" disabled={ocupado === l.empresa_id} onClick={() => agir(l, 'nao_aplicavel')}>Não se aplica</button>
                      <button type="button" className="btn btn-sm" disabled={ocupado === l.empresa_id} onClick={() => agir(l, 'nao_cumprido')}>Em aberto</button>
                    </>
                  ))}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
