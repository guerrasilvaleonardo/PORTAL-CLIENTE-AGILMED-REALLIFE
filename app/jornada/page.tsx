'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import SeloJornada from '@/components/SeloJornada'

/*
 * "Sua Jornada" — a Jornada de Maturidade em Gestão Preventiva vista
 * pelo cliente (proposta visual aprovada pelo Leonardo em 03/12/2026).
 *
 * Tudo vem do banco (jornada_cliente, supabase/jornada-cliente.sql):
 * o cliente recebe só a própria empresa ativa, já na linguagem dele,
 * sem justificativas internas. A página só abre para o cliente quando a
 * gestão liga a chave na aba Estrelas → Jornada. A equipe pode abrir
 * /jornada?empresa=<id> para ver como o cliente vê, mesmo desligada.
 */

type Estado = 'conquistado' | 'nao_se_aplica' | 'renovar' | 'a_conquistar' | 'em_avaliacao'

type Grau = {
  empresa: string
  grau: number
  fase: number
  fase_nome: string
  pergunta: string
  titulo: string
  estado: Estado
  detalhe: string
  categoria: string
}

const TOTAL_POR_FASE: Record<number, number> = { 1: 7, 2: 7, 3: 7, 4: 7, 5: 5 }

const PILULA: Record<Estado, { texto: string; fundo: string; cor: string }> = {
  conquistado: { texto: 'Conquistado', fundo: 'var(--success-tint)', cor: 'var(--success)' },
  nao_se_aplica: { texto: 'Não se aplica', fundo: 'var(--surface-sunken)', cor: 'var(--ink-muted)' },
  renovar: { texto: 'Renovar', fundo: 'var(--danger-tint)', cor: 'var(--danger)' },
  a_conquistar: { texto: 'A conquistar', fundo: 'var(--surface-sunken)', cor: 'var(--ink)' },
  em_avaliacao: { texto: 'Em avaliação', fundo: 'var(--amber-tint)', cor: 'var(--amber)' },
}

const ativo = (g: Grau) => g.estado === 'conquistado' || g.estado === 'nao_se_aplica'

function linkChamado(g: Grau) {
  const assunto = `Jornada · Grau ${g.grau}: ${g.titulo}`.slice(0, 200)
  const descricao =
    `Quero ajuda para conquistar o grau ${g.grau} da Jornada de Gestão Preventiva.\n\n` +
    `Grau: ${g.titulo}\nSituação no portal: ${g.detalhe}`
  return (
    '/chamados/novo?categoria=' +
    encodeURIComponent(g.categoria) +
    '&assunto=' +
    encodeURIComponent(assunto) +
    '&descricao=' +
    encodeURIComponent(descricao)
  )
}

const cartao = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-l)',
  padding: 24,
  boxShadow: 'var(--shadow)',
} as const

export default function JornadaPage() {
  const [graus, setGraus] = useState<Grau[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [indisponivel, setIndisponivel] = useState(false)
  const [previa, setPrevia] = useState(false)
  const [faseVista, setFaseVista] = useState<number | null>(null)

  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const empresa = new URLSearchParams(window.location.search).get('empresa')
        const valida = empresa && /^[0-9a-f-]{36}$/i.test(empresa) ? empresa : null
        setPrevia(!!valida)
        const { data, error } = await supabase.rpc('jornada_cliente', valida ? { p_empresa: valida } : {})
        if (!vivo) return
        if (error) {
          if (/ainda não está disponível|PGRST202|42883|schema cache|Could not find/i.test(error.message || '')) {
            setIndisponivel(true)
          } else {
            setErro(error.message)
          }
          return
        }
        setGraus((data || []) as Grau[])
      } catch (e: any) {
        if (vivo) setErro(e?.message || 'Não foi possível carregar a sua jornada.')
      } finally {
        if (vivo) setCarregando(false)
      }
    })()
    return () => {
      vivo = false
    }
  }, [])

  const resumo = useMemo(() => {
    const porFase = [1, 2, 3, 4, 5].map((f) => {
      const lista = graus.filter((g) => g.fase === f)
      return {
        fase: f,
        nome: lista[0]?.fase_nome || '',
        pergunta: lista[0]?.pergunta || '',
        feitos: lista.filter(ativo).length,
        total: TOTAL_POR_FASE[f],
      }
    })
    const atual = porFase.find((f) => f.feitos < f.total)?.fase ?? 6
    const conquistados = graus.filter(ativo).length
    const daFase = graus.filter((g) => g.fase === atual)
    const proximo =
      daFase.find((g) => g.estado === 'renovar') ||
      daFase.find((g) => g.estado === 'a_conquistar') ||
      null
    const renovar = graus.filter((g) => g.estado === 'renovar')
    return { porFase, atual, conquistados, proximo, renovar }
  }, [graus])

  if (carregando) return <div className="empty-state">Carregando a sua jornada...</div>

  if (indisponivel) {
    return (
      <div style={{ maxWidth: 720, margin: '40px auto', ...cartao }}>
        <h1 style={{ margin: '0 0 8px', fontSize: 24 }}>Sua Jornada</h1>
        <p style={{ margin: 0, color: 'var(--ink-muted)', lineHeight: 1.55 }}>
          A Jornada de Maturidade em Gestão Preventiva estará disponível em breve. Ela vai mostrar, grau a grau, a
          maturidade da gestão de saúde, segurança e meio ambiente da sua empresa.
        </p>
      </div>
    )
  }

  if (erro) return <div className="banner bad" style={{ margin: 24 }}>{erro}</div>
  if (graus.length === 0) return <div className="empty-state">Nenhuma jornada encontrada para a sua empresa.</div>

  const { porFase, atual, conquistados, proximo, renovar } = resumo
  const faseInfo = porFase.find((f) => f.fase === atual)
  const vista = faseVista ?? Math.min(atual, 5)
  const vistaInfo = porFase.find((f) => f.fase === vista)!
  const faltam = faseInfo ? faseInfo.total - faseInfo.feitos : 0
  const ano = new Date().getFullYear()
  const conquistadasSelos = Math.min(atual - 1, 5)

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px clamp(14px, 3vw, 24px) 48px', display: 'flex', flexDirection: 'column', gap: 24 }}>
      {previa && (
        <div className="banner" style={{ background: 'var(--amber-tint)', color: 'var(--amber)' }}>
          Prévia da equipe: é assim que <strong>{graus[0].empresa}</strong> vê a página.
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: 1 }}>
            Jornada de Maturidade em Gestão Preventiva
          </div>
          <h1 style={{ margin: '6px 0 0', fontSize: 30, fontWeight: 800 }}>Sua Jornada</h1>
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
          {graus[0].empresa} · calculada a partir dos documentos e registros do portal
        </div>
      </div>

      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div style={{ ...cartao, flex: '999 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 14 }}>
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-muted)' }}>
              {atual >= 6 ? 'Você concluiu' : 'Você está na'}
            </span>
            <span style={{ fontSize: 26, fontWeight: 800 }}>
              {atual >= 6 ? 'toda a jornada' : `Fase ${atual} · ${faseInfo?.nome}`}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className="mono" style={{ fontSize: 52, fontWeight: 600, lineHeight: 1 }}>{conquistados}</span>
            <span style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink-muted)' }}>de 33 graus conquistados</span>
          </div>
          <div role="img" aria-label={`${conquistados} de 33 graus`} style={{ height: 12, background: 'var(--surface-sunken)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ width: `${Math.round((conquistados / 33) * 100)}%`, height: '100%', background: 'var(--accent)', borderRadius: 999 }} />
          </div>
          {faseInfo && (
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>
              A Fase {atual} pergunta: <strong>{faseInfo.pergunta}</strong>{' '}
              {faltam === 1 ? 'Falta 1 grau' : `Faltam ${faltam} graus`} para concluir esta fase
              {atual < 5 ? ` e chegar à Fase ${atual + 1} · ${porFase[atual].nome}.` : '.'}
            </p>
          )}
        </div>

        <div style={{ flex: '1 1 300px', background: 'var(--primary)', color: '#FFFFFF', borderRadius: 'var(--radius-l)', padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: 1 }}>
            Próximo passo
          </div>
          {proximo ? (
            <>
              <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1.3 }}>Grau {proximo.grau} · {proximo.titulo}</div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, opacity: 0.92 }}>{proximo.detalhe}</p>
              <Link
                href={linkChamado(proximo)}
                style={{ marginTop: 'auto', alignSelf: 'flex-start', background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 800, fontSize: 15, textDecoration: 'none', padding: '12px 18px', borderRadius: 10, minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
              >
                Pedir ajuda com este grau
              </Link>
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }}>
              {atual >= 6
                ? 'Parabéns: todos os graus estão ativos. Mantenha documentos e treinamentos em dia.'
                : 'Os graus que faltam nesta fase estão em avaliação pela Real Life. Avisaremos pelo portal.'}
            </p>
          )}
        </div>
      </section>

      <section aria-label="As 5 fases" style={cartao}>
        <h2 style={{ margin: '0 0 14px', fontSize: 18, fontWeight: 800 }}>Sua trilha</h2>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          {porFase.map((f) => {
            const concluida = f.feitos === f.total
            const aqui = f.fase === atual
            const rotulo = concluida ? 'Concluída' : aqui ? 'Você está aqui' : f.fase === atual + 1 ? 'Próxima' : 'Bloqueada'
            return (
              <li key={f.fase}>
                <button
                  type="button"
                  onClick={() => setFaseVista(f.fase)}
                  aria-pressed={vista === f.fase}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    font: 'inherit',
                    cursor: 'pointer',
                    borderRadius: 14,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    background: concluida ? 'var(--success-tint)' : aqui ? 'var(--primary-tint)' : 'var(--bg)',
                    border: vista === f.fase ? '2px solid var(--primary)' : concluida ? '2px solid var(--success)' : '1px solid var(--border)',
                    color: 'var(--ink)',
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 700, color: concluida ? 'var(--success)' : aqui ? 'var(--ink)' : 'var(--ink-muted)' }}>
                    {rotulo}
                  </span>
                  <span style={{ fontSize: 16, fontWeight: 800 }}>{f.fase} · {f.nome}</span>
                  <span className="mono" style={{ fontSize: 14 }}>{f.feitos} de {f.total} graus</span>
                </button>
              </li>
            )
          })}
        </ol>
      </section>

      {renovar.length > 0 && (
        <section role="alert" style={{ background: 'var(--danger-tint)', border: '1px solid var(--danger)', borderRadius: 14, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ color: 'var(--danger)' }}>
            {renovar.length === 1 ? 'Um grau precisa de renovação' : `${renovar.length} graus precisam de renovação`}
          </strong>
          {renovar.map((g) => (
            <div key={g.grau} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', fontSize: 14 }}>
              <span style={{ flex: '1 1 420px' }}>
                <strong>Grau {g.grau} · {g.titulo}.</strong> {g.detalhe}
              </span>
              <Link href={linkChamado(g)} className="btn btn-sm" style={{ minHeight: 40 }}>Pedir renovação</Link>
            </div>
          ))}
        </section>
      )}

      <section style={{ ...cartao, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Fase {vista} · {vistaInfo.nome}: seus graus</h2>
          <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Escolha outra fase na trilha acima</span>
        </div>
        {graus
          .filter((g) => g.fase === vista)
          .map((g) => (
            <div key={g.grau} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', padding: '14px 0', borderTop: '1px solid var(--border)' }}>
              <span className="mono" style={{ fontWeight: 600, width: 32 }}>{g.grau}</span>
              <span style={{ flex: '1 1 320px', fontSize: 15, fontWeight: 600 }}>{g.titulo}</span>
              <span style={{ background: PILULA[g.estado].fundo, color: PILULA[g.estado].cor, fontSize: 13, fontWeight: 700, padding: '5px 12px', borderRadius: 999 }}>
                {PILULA[g.estado].texto}
              </span>
              <span style={{ flex: '0 1 280px', fontSize: 13, color: 'var(--ink-muted)' }}>
                {g.detalhe}
                {(g.estado === 'a_conquistar' || g.estado === 'renovar') && (
                  <>
                    {' '}
                    <Link href={linkChamado(g)} style={{ fontWeight: 700 }}>Pedir ajuda</Link>
                  </>
                )}
              </span>
            </div>
          ))}
      </section>

      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 24 }}>
        <div style={{ ...cartao, flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>Seus selos</div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
            {conquistadasSelos === 0
              ? 'Conclua a Fase 1 para conquistar o primeiro selo. Os próximos aparecem em cinza até serem conquistados.'
              : `${conquistadasSelos === 1 ? '1 selo conquistado' : conquistadasSelos + ' selos conquistados'} em ${ano}. Os próximos aparecem em cinza até serem conquistados.`}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            {porFase.map((f) => (
              <div key={f.fase} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 112 }}>
                <SeloJornada fase={f.fase as 1 | 2 | 3 | 4 | 5} conquistado={f.fase < atual} ano={ano} tamanho={104} />
                <span style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', color: f.fase < atual ? 'var(--ink)' : 'var(--ink-muted)' }}>
                  {f.fase < atual ? f.nome : 'A conquistar'}
                </span>
              </div>
            ))}
          </div>
          <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--ink-muted)' }}>
            O selo mede a maturidade da gestão e não comprova o cumprimento das Normas Regulamentadoras. Se um grau
            vencer e a fase reabrir, o selo daquela fase volta a ficar em cinza até a renovação.
          </p>
        </div>
        <div style={{ ...cartao, flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>Como a jornada funciona</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.6 }}>
            <li>Cada grau é conquistado com evidência: documento vigente, certificado válido ou registro no portal.</li>
            <li>Documento ou certificado vencido faz o grau cair até ser renovado.</li>
            <li>Você muda de fase quando conclui todos os graus da fase atual.</li>
            <li>&quot;Em avaliação&quot; quer dizer que a Real Life está conferindo as evidências daquele grau.</li>
          </ul>
        </div>
      </section>

      <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--ink-muted)', maxWidth: 900 }}>
        A Jornada de Maturidade em Gestão Preventiva mede a maturidade da gestão de saúde, segurança e meio ambiente da
        sua empresa junto à Real Life SSMA e à ÁgilMed Ocupacional. Ela não substitui nem atesta o cumprimento das
        Normas Regulamentadoras ou da legislação ambiental.
      </p>
    </div>
  )
}
