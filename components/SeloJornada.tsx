/*
 * Selo de fase da Jornada de Maturidade em Gestão Preventiva.
 * Desenho aprovado pelo Leonardo em 03/12/2026 (quadro "Selos das 5
 * fases"): família circular, cor mais forte a cada fase, número e nome
 * sempre escritos (não depende só da cor), ícone por fase.
 * Selo a conquistar sai em cinza.
 *
 * O selo mede maturidade da gestão e não comprova cumprimento das NRs.
 */

type Fase = 1 | 2 | 3 | 4 | 5

const FASES: Record<Fase, {
  nome: string
  anel: string
  linha: string
  miolo: string
  textoAnel: string
  textoMiolo: string
  icone: string
}> = {
  1: { nome: 'Fundação legal', anel: '#EEF6D6', linha: '#1D255D', miolo: '#FFFFFF', textoAnel: '#1D255D', textoMiolo: '#1D255D',
       icone: 'M2 20h20M4 20v-5h16v5M7 15v-4h10v4' },
  2: { nome: 'Estruturação', anel: '#A3D123', linha: '#1D255D', miolo: '#FFFFFF', textoAnel: '#1D255D', textoMiolo: '#1D255D',
       icone: 'M3 21h18M5 21V9M12 21V9M19 21V9M2 9l10-6 10 6z' },
  3: { nome: 'Controle', anel: '#1D255D', linha: '#A3D123', miolo: '#EEF6D6', textoAnel: '#FFFFFF', textoMiolo: '#1D255D',
       icone: 'M3 16a9 9 0 0 1 18 0M12 16l5-6M2 20h20' },
  4: { nome: 'Cultura', anel: '#1D255D', linha: '#A3D123', miolo: '#A3D123', textoAnel: '#FFFFFF', textoMiolo: '#1D255D',
       icone: 'M8 8a3 3 0 1 0 0-.01M16 8a3 3 0 1 0 0-.01M2 21c0-4 3-6 6-6s6 2 6 6M10 21c0-4 3-6 6-6s6 2 6 6' },
  5: { nome: 'Excelência', anel: '#141A45', linha: '#A3D123', miolo: '#1D255D', textoAnel: '#A3D123', textoMiolo: '#FFFFFF',
       icone: 'M2 21l7-12 4 6 3-4 6 10zM15 4l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L12 6.3l2-.3z' },
}

const CINZA = { anel: '#E4E5EC', linha: '#C9CBD6', miolo: '#F0F1F5', textoAnel: '#5A5F78', textoMiolo: '#5A5F78' }

export default function SeloJornada({
  fase,
  conquistado,
  ano,
  tamanho = 120,
}: {
  fase: Fase
  conquistado: boolean
  ano: number
  tamanho?: number
}) {
  const f = FASES[fase]
  const c = conquistado ? f : { ...f, ...CINZA }
  const idTopo = `selo-topo-${fase}`
  const idBase = `selo-base-${fase}`

  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 200 200"
      role="img"
      aria-label={`Selo da Fase ${fase}, ${f.nome}, ${conquistado ? 'conquistado' : 'a conquistar'}`}
    >
      <defs>
        <path id={idTopo} d="M 30 100 A 70 70 0 0 1 170 100" />
        <path id={idBase} d="M 26 100 A 74 74 0 0 0 174 100" />
      </defs>
      <circle cx="100" cy="100" r="96" fill={c.anel} />
      <circle cx="100" cy="100" r="84" fill="none" stroke={c.linha} strokeWidth="1.5" strokeDasharray="2 4" />
      <circle cx="100" cy="100" r="62" fill={c.miolo} />
      <text fontFamily="Montserrat, sans-serif" fontSize="11" fontWeight="800" letterSpacing="2.2" fill={c.textoAnel}>
        <textPath href={`#${idTopo}`} startOffset="50%" textAnchor="middle">GESTÃO PREVENTIVA</textPath>
      </text>
      <text fontFamily="Montserrat, sans-serif" fontSize="10" fontWeight="700" letterSpacing="1.6" fill={c.textoAnel}>
        <textPath href={`#${idBase}`} startOffset="50%" textAnchor="middle">{`REAL LIFE · ÁGILMED · ${ano}`}</textPath>
      </text>
      <g transform="translate(88 52)" fill="none" stroke={c.textoMiolo} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d={f.icone} />
      </g>
      <text x="100" y="112" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="40" fontWeight="600" fill={c.textoMiolo}>
        {fase}
      </text>
      <text x="100" y="134" textAnchor="middle" fontFamily="Montserrat, sans-serif" fontSize="11.5" fontWeight="800" letterSpacing="0.6" fill={c.textoMiolo}>
        {f.nome.toUpperCase()}
      </text>
    </svg>
  )
}
