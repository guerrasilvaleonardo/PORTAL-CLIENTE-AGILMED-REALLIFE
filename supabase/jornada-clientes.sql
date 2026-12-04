-- =====================================================================
-- JORNADA DE MATURIDADE EM GESTÃO PREVENTIVA — 1ª versão (só a equipe vê)
-- Rode no Supabase ("projeto ticket" = projeto "site") -> SQL Editor -> Run.
-- Pode rodar mais de uma vez (idempotente). Depende de
-- supabase/clientes-estrelas.sql.
--
-- ANTES:  o portal só tinha as estrelas de parceria do cliente.
-- DEPOIS: cada empresa cliente tem uma jornada de 33 graus em 5 fases
--         (Fundação legal, Estruturação, Controle, Cultura, Excelência),
--         cobrindo Real Life e ÁgilMed (decisão do Leonardo, 03/12/2026).
--         * 14 graus são calculados sozinhos a partir do portal
--           (documentos SST, certificados, EPI, inspeções, estrelas).
--         * Os outros 19 dependem do responsável técnico (RT), que
--           registra "cumprido" ou "não se aplica", com justificativa.
--           O RT também pode registrar decisão sobre um grau automático
--           (ex.: documento tratado fora do portal).
--         * Grau só com evidência; documento vencido derruba o grau.
--         * A fase atual é a primeira fase com algum grau em aberto.
--         O cliente não vê nada nesta 1ª versão.
-- MOTIVO: transformar o portfólio da Real Life e da ÁgilMed numa trilha
--         de maturidade por cliente (rascunho aprovado em 03/12/2026).
--
-- Também acrescenta dois tipos de Documento SST, para os graus de
-- qualidade do ar: PMOC e Análise da Qualidade do Ar Interior (só
-- insere se ainda não existirem). Não altera nem apaga nenhum dado.
-- =====================================================================


-- ---------- 0. Pré-requisitos -----------------------------------------
do $$
begin
  if to_regprocedure('public.clientes_estrelas_eventos(date, date)') is null then
    raise exception 'Rode antes supabase/clientes-estrelas.sql.';
  end if;
  if to_regclass('public.nao_conformidades') is null or to_regclass('public.epi_entregas') is null then
    raise exception 'Rode antes os scripts de Inspeções e de EPI.';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'documentos_sst'
                    and column_name = 'desativado_em') then
    raise exception 'Rode antes supabase/documentos-sst-desativar.sql.';
  end if;
end $$;


-- ---------- 1. Tipos de documento para qualidade do ar -----------------
insert into public.documentos_sst_tipos (nome, sigla, ordem) values
  ('Plano de Manutenção, Operação e Controle (ar-condicionado)', 'PMOC', 110),
  ('Análise da Qualidade do Ar Interior', 'QAI', 120)
on conflict (nome) do nothing;


-- ---------- 2. Catálogo dos 33 graus ----------------------------------
-- regra: chave da regra automática (ver função jornada_calcular);
--        'rt' = depende do responsável técnico.
-- tipos_doc: tipos de Documento SST que comprovam o grau (regras 'doc_*').
-- O RT pode ajustar tipos_doc por SQL, sem mexer no resto.
create table if not exists public.jornada_graus (
  grau       smallint primary key check (grau between 1 and 33),
  fase       smallint not null check (fase between 1 and 5),
  titulo     text not null,
  evidencia  text not null,
  regra      text not null,
  tipos_doc  uuid[] not null default '{}',
  entrega    text not null
);

create table if not exists public.jornada_fases (
  fase   smallint primary key check (fase between 1 and 5),
  nome   text not null,
  pergunta text not null
);

insert into public.jornada_fases (fase, nome, pergunta) values
  (1, 'Fundação legal', 'Estou em dia com o mínimo que a lei exige?'),
  (2, 'Estruturação',  'Tenho pessoas, papéis e controles definidos?'),
  (3, 'Controle',      'Eu meço, inspeciono e corrijo antes de virar problema?'),
  (4, 'Cultura',       'As lideranças e as pessoas agem com prevenção sem serem cobradas?'),
  (5, 'Excelência',    'A prevenção faz parte da estratégia e da governança?')
on conflict (fase) do update set nome = excluded.nome, pergunta = excluded.pergunta;

insert into public.jornada_graus (grau, fase, titulo, evidencia, regra, entrega) values
  (1, 1, 'PGR vigente, com inventário de riscos e plano de ação', 'PGR vigente no portal', 'doc_obrigatorio', 'Real Life'),
  (2, 1, 'PCMSO vigente e coerente com o PGR', 'PCMSO vigente no portal', 'doc_obrigatorio', 'ÁgilMed'),
  (3, 1, 'Exames ocupacionais e ASOs em dia', 'Agenda de exames e ASOs da ÁgilMed', 'rt', 'ÁgilMed'),
  (4, 1, 'Eventos de SST do eSocial enviados (S-2210, S-2220, S-2240)', 'Recibos de envio', 'rt', 'Real Life'),
  (5, 1, 'LTCAT e laudos de insalubridade e periculosidade, quando aplicáveis', 'Laudos vigentes no portal', 'doc_se_houver', 'Real Life'),
  (6, 1, 'Licença do Corpo de Bombeiros vigente (AVCB ou equivalente do estado)', 'Licença ou laudo do Corpo de Bombeiros vigente no portal', 'doc_obrigatorio', 'Real Life'),
  (7, 1, 'Licença ambiental vigente (LP, LI ou LO), quando aplicável', 'Licença ambiental vigente no portal', 'doc_se_houver', 'Real Life'),
  (8, 2, 'CIPA constituída ou representante NR-05 designado e capacitado', 'Certificado de CIPA válido', 'cert_cipa', 'Real Life'),
  (9, 2, 'Treinamentos obrigatórios da atividade em dia', '90% ou mais dos certificados válidos', 'cert_90', 'Real Life'),
  (10, 2, 'Gestão de EPI: seleção justificada, entrega registrada e CA válido', 'Módulo EPI: entregas nos últimos 12 meses e nenhum CA vencido', 'epi', 'Real Life'),
  (11, 2, 'Ordens de serviço de SST e permissão de trabalho nas atividades críticas', 'OS assinadas + procedimentos e PT vigentes', 'rt', 'Real Life'),
  (12, 2, 'Prevenção de incêndio e emergências: plano de resposta e brigada treinada', 'Certificado de brigada válido', 'cert_brigada', 'Real Life'),
  (13, 2, 'Programas complementares e ergonomia (PCA, PPR, AEP, AET), quando aplicáveis', 'Documentos vigentes no portal', 'doc_se_houver', 'Real Life e ÁgilMed'),
  (14, 2, 'Parceria ativa: responde pelo portal e avalia os atendimentos', 'Estrelas de parceria dos últimos 6 meses', 'parceria', 'Portal'),
  (15, 3, 'Inspeções periódicas, com não conformidades tratadas no prazo', 'Inspeção concluída nos últimos 6 meses e nenhuma NC vencida', 'inspecoes', 'Real Life'),
  (16, 3, 'Renovações em dia: nenhum documento SST vencido', 'Nenhum documento vigente vencido', 'sem_vencidos', 'Portal'),
  (17, 3, 'Indicadores de SST acompanhados e acidentes analisados com causa raiz', 'Relatório periódico + análises', 'rt', 'Real Life e ÁgilMed'),
  (18, 3, 'Riscos das empresas contratadas gerenciados', 'Registros de integração e controle', 'rt', 'Real Life'),
  (19, 3, 'Máquinas e instalações críticas adequadas (NR-10, SPDA, NR-12, NR-13), quando aplicáveis', 'Prontuários e laudos vigentes', 'rt', 'Real Life'),
  (20, 3, 'Qualidade do ar interior controlada (PMOC e análise do ar), quando houver climatização', 'PMOC e análise vigentes no portal', 'doc_se_houver', 'Real Life'),
  (21, 3, 'Gestão ambiental: resíduos gerenciados e condicionantes da licença cumpridas', 'Registros de destinação + condicionantes', 'rt', 'Real Life'),
  (22, 4, 'Riscos psicossociais avaliados e incluídos no PGR', 'Avaliação psicossocial + PGR revisado', 'rt', 'Real Life e ÁgilMed'),
  (23, 4, 'Prevenção ao assédio ativa: regras, canal e capacitação anual', 'Programa vigente + certificados', 'rt', 'Real Life'),
  (24, 4, 'Lideranças capacitadas em gestão de SST', 'Certificados válidos dos líderes', 'rt', 'Real Life'),
  (25, 4, 'Diálogos de segurança registrados com frequência definida', 'Registros de DDS', 'rt', 'Real Life'),
  (26, 4, 'SIPAT ou campanhas de prevenção realizadas', 'Registro do evento', 'rt', 'Real Life'),
  (27, 4, 'Saúde usada na gestão: relatório analítico do PCMSO com plano de ação', 'Relatório analítico + plano', 'rt', 'ÁgilMed'),
  (28, 4, 'Trabalhadores participam: mapa de risco, percepção e sugestões', 'Registros de participação', 'rt', 'Real Life'),
  (29, 5, 'Auditoria interna de SST e meio ambiente, com plano de ação', 'Relatório de auditoria', 'rt', 'Real Life'),
  (30, 5, 'Sistema de gestão estruturado (ISO 45001; ISO 14001 quando houver)', 'Diagnóstico e evidências do sistema', 'rt', 'Real Life'),
  (31, 5, 'SST e meio ambiente na governança: indicadores à diretoria ou ao conselho', 'Atas ou relatórios de governança', 'rt', 'Real Life'),
  (32, 5, 'Resiliência operacional: emergências, crises e continuidade testadas', 'Simulado + plano de continuidade', 'rt', 'Real Life'),
  (33, 5, 'Referência: 12 meses seguidos sem perder nenhum grau', 'Histórico da jornada', 'rt', 'Portal')
on conflict (grau) do update
  set fase = excluded.fase, titulo = excluded.titulo, evidencia = excluded.evidencia,
      regra = excluded.regra, entrega = excluded.entrega;

-- Tipos de documento de cada grau (casados pelo nome/sigla já cadastrados).
-- Só preenche quando o grau ainda não tem tipos (não desfaz ajuste do RT).
update public.jornada_graus g
   set tipos_doc = coalesce((
         select array_agg(t.id order by t.nome)
           from public.documentos_sst_tipos t
          where case g.grau
                  when 1  then upper(coalesce(t.sigla, '')) = 'PGR'
                  when 2  then upper(coalesce(t.sigla, '')) = 'PCMSO'
                  when 5  then upper(coalesce(t.sigla, '')) = 'LTCAT'
                               or t.nome ilike 'Laudo de Insalubridade%'
                               or t.nome ilike 'Laudo de Periculosidade%'
                  when 6  then t.nome ilike '%CBM%' or t.nome ilike '%bombeiro%'
                               or upper(coalesce(t.sigla, '')) = 'AVCB'
                  when 7  then t.nome ilike '%licen%ambiental%'
                  when 13 then upper(coalesce(t.sigla, '')) in ('PCA', 'PPR', 'AEP', 'AET')
                  when 20 then upper(coalesce(t.sigla, '')) in ('PMOC', 'QAI')
                  else false
                end), '{}')
 where g.regra like 'doc_%'
   and g.tipos_doc = '{}';


-- ---------- 3. Decisões do responsável técnico -------------------------
create table if not exists public.jornada_validacoes (
  id              bigserial primary key,
  empresa_id      uuid not null references public.empresas (id) on delete cascade,
  grau            smallint not null references public.jornada_graus (grau),
  decisao         text not null check (decisao in ('cumprido', 'nao_aplicavel', 'nao_cumprido')),
  valido_ate      date,
  justificativa   text not null check (char_length(btrim(justificativa)) >= 5),
  validado_por    uuid references public.profiles (id) on delete set null,
  validado_em     timestamptz not null default now(),
  desfeito_em     timestamptz,
  desfeito_por    uuid references public.profiles (id) on delete set null,
  desfeito_motivo text
);

create unique index if not exists jornada_validacoes_ativa
  on public.jornada_validacoes (empresa_id, grau) where desfeito_em is null;

create table if not exists public.jornada_configuracao (
  id                  boolean primary key default true check (id),
  meta_resposta_pct   numeric(5,2) not null default 60 check (meta_resposta_pct between 1 and 100),
  minimo_esperas      smallint not null default 3 check (minimo_esperas between 1 and 50),
  meses_parceria      smallint not null default 6 check (meses_parceria between 1 and 24),
  meses_inspecao      smallint not null default 6 check (meses_inspecao between 1 and 24),
  meses_epi           smallint not null default 12 check (meses_epi between 1 and 36)
);
insert into public.jornada_configuracao (id) values (true) on conflict (id) do nothing;

alter table public.jornada_graus         enable row level security;
alter table public.jornada_fases         enable row level security;
alter table public.jornada_validacoes    enable row level security;
alter table public.jornada_configuracao  enable row level security;

drop policy if exists "Equipe ve graus" on public.jornada_graus;
create policy "Equipe ve graus" on public.jornada_graus
  for select to authenticated using (public.estrelas_eh_equipe());
drop policy if exists "Equipe ve fases" on public.jornada_fases;
create policy "Equipe ve fases" on public.jornada_fases
  for select to authenticated using (public.estrelas_eh_equipe());
drop policy if exists "Equipe ve validacoes" on public.jornada_validacoes;
create policy "Equipe ve validacoes" on public.jornada_validacoes
  for select to authenticated using (public.estrelas_eh_equipe());
drop policy if exists "Equipe ve configuracao jornada" on public.jornada_configuracao;
create policy "Equipe ve configuracao jornada" on public.jornada_configuracao
  for select to authenticated using (public.estrelas_eh_equipe());

grant select on public.jornada_graus, public.jornada_fases, public.jornada_validacoes,
                public.jornada_configuracao to authenticated;
revoke insert, update, delete on public.jornada_graus, public.jornada_fases, public.jornada_validacoes,
                public.jornada_configuracao from anon, authenticated;


-- ---------- 4. Cálculo -------------------------------------------------
-- Uma linha por empresa x grau. p_empresa nulo = todas as empresas
-- clientes (não internas). situacao: cumprido | nao_aplicavel |
-- nao_cumprido | pendente_rt. origem: auto | rt.
create or replace function public.jornada_calcular(p_empresa uuid default null)
returns table (
  empresa_id    uuid,
  empresa       text,
  grau          smallint,
  fase          smallint,
  titulo        text,
  regra         text,
  situacao      text,
  origem        text,
  detalhe       text,
  validacao_id  bigint,
  valido_ate    date
)
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  cfg   public.jornada_configuracao%rowtype;
  v_tz  constant text := 'America/Porto_Velho';
  v_hoje date := (now() at time zone v_tz)::date;
begin
  if not public.clientes_estrelas_pode_ver() then
    raise exception 'Acesso restrito à equipe.';
  end if;
  select * into cfg from public.jornada_configuracao where id;

  return query
  with
  emp as (
    select e.id, coalesce(e.nome_fantasia, e.razao_social)::text as nome,
           coalesce(e.modulo_epi, false) as m_epi
      from public.empresas e
     where not coalesce(e.interna, false)
       and (p_empresa is null or e.id = p_empresa)
  ),
  -- Documentos vigentes (não substituídos e não desativados).
  docs as (
    select d.empresa_id, d.tipo_id,
           (d.sem_vencimento or d.vencimento is null or d.vencimento >= v_hoje) as em_dia,
           d.vencimento
      from public.documentos_sst d
      join emp on emp.id = d.empresa_id
     where d.situacao = 'vigente' and d.desativado_em is null
  ),
  -- Certificado mais recente de cada pessoa por tipo, sem desligados.
  cert as (
    select distinct on (c.empresa_id, public.nome_colaborador_chave(c.colaborador), c.tipo)
           c.empresa_id, c.tipo, c.validade, coalesce(c.sem_vencimento, false) as sem_venc
      from public.certificados c
      join emp on emp.id = c.empresa_id
     where not exists (
             select 1 from public.colaboradores_desligados dl
              where dl.empresa_id = c.empresa_id
                and dl.nome_chave = public.nome_colaborador_chave(c.colaborador)
                and dl.reativado_em is null)
     order by c.empresa_id, public.nome_colaborador_chave(c.colaborador), c.tipo,
              coalesce(c.emissao, c.created_at::date) desc, c.id
  ),
  cert_emp as (
    select cert.empresa_id,
           count(*) filter (where cert.sem_venc or cert.validade is not null) as base,
           count(*) filter (where cert.sem_venc or cert.validade >= v_hoje) as em_dia,
           bool_or(cert.tipo ilike 'CIPA%' and (cert.sem_venc or cert.validade >= v_hoje)) as cipa,
           bool_or(cert.tipo ilike '%Brigada%' and (cert.sem_venc or cert.validade >= v_hoje)) as brigada
      from cert group by cert.empresa_id
  ),
  epi as (
    select emp.id as empresa_id,
           emp.m_epi,
           (select count(*) from public.epi_entregas en
             where en.empresa_id = emp.id and en.cancelada_em is null
               and en.entregue_em >= now() - make_interval(months => cfg.meses_epi)) as entregas,
           (select count(*) from public.epis ep
             where ep.empresa_id = emp.id and ep.ativo
               and ep.validade_ca is not null and ep.validade_ca < v_hoje) as ca_vencidos
      from emp
  ),
  insp as (
    select emp.id as empresa_id,
           (select count(*) from public.inspecoes i
             where i.empresa_id = emp.id and i.situacao = 'concluida'
               and i.concluida_em >= now() - make_interval(months => cfg.meses_inspecao)) as concluidas,
           (select count(*) from public.nao_conformidades n
             where n.empresa_id = emp.id
               and n.situacao in ('aberta', 'em_acao')
               and n.prazo is not null and n.prazo < v_hoje) as ncs_vencidas
      from emp
  ),
  parc as (
    select r.empresa_id, r.respostas_no_prazo, r.periodos_aguardando, r.avaliacoes
      from public.clientes_estrelas_resumo(
             (v_hoje - make_interval(months => cfg.meses_parceria))::date, v_hoje) r
  ),
  venc as (
    select docs.empresa_id, count(*) filter (where not docs.em_dia) as vencidos
      from docs group by docs.empresa_id
  ),
  base as (
    select emp.id as empresa_id, emp.nome as empresa, g.grau, g.fase, g.titulo, g.regra,
           -- Documentos do grau
           (select count(*) from docs where docs.empresa_id = emp.id and docs.tipo_id = any (g.tipos_doc)) as d_total,
           (select count(*) from docs where docs.empresa_id = emp.id and docs.tipo_id = any (g.tipos_doc) and docs.em_dia) as d_ok,
           ce.base as c_base, ce.em_dia as c_ok, ce.cipa, ce.brigada,
           epi.m_epi, epi.entregas, epi.ca_vencidos,
           insp.concluidas, insp.ncs_vencidas,
           parc.respostas_no_prazo, parc.periodos_aguardando,
           coalesce(venc.vencidos, 0) as vencidos
      from emp
      cross join public.jornada_graus g
      left join cert_emp ce on ce.empresa_id = emp.id
      left join epi  on epi.empresa_id  = emp.id
      left join insp on insp.empresa_id = emp.id
      left join parc on parc.empresa_id = emp.id
      left join venc on venc.empresa_id = emp.id
  ),
  auto as (
    select b.*,
      case b.regra
        when 'doc_obrigatorio' then
          case when b.d_ok > 0 then 'cumprido' else 'nao_cumprido' end
        when 'doc_se_houver' then
          case when b.d_total = 0 then 'pendente_rt'
               when b.d_ok = b.d_total then 'cumprido' else 'nao_cumprido' end
        when 'cert_cipa' then case when coalesce(b.cipa, false) then 'cumprido' else 'nao_cumprido' end
        when 'cert_brigada' then case when coalesce(b.brigada, false) then 'cumprido' else 'nao_cumprido' end
        when 'cert_90' then
          case when coalesce(b.c_base, 0) = 0 then 'nao_cumprido'
               when 100.0 * b.c_ok / b.c_base >= 90 then 'cumprido' else 'nao_cumprido' end
        when 'epi' then
          case when coalesce(b.m_epi, false) and b.entregas > 0 and b.ca_vencidos = 0
               then 'cumprido' else 'nao_cumprido' end
        when 'inspecoes' then
          case when b.concluidas > 0 and b.ncs_vencidas = 0 then 'cumprido' else 'nao_cumprido' end
        when 'sem_vencidos' then
          case when b.vencidos = 0 and exists (select 1 from docs where docs.empresa_id = b.empresa_id)
               then 'cumprido' else 'nao_cumprido' end
        when 'parceria' then
          case when coalesce(b.periodos_aguardando, 0) < cfg.minimo_esperas then 'cumprido'
               when 100.0 * b.respostas_no_prazo / b.periodos_aguardando >= cfg.meta_resposta_pct
               then 'cumprido' else 'nao_cumprido' end
        else 'pendente_rt'
      end as sit_auto,
      case b.regra
        when 'doc_obrigatorio' then
          case when b.d_ok > 0 then 'Documento vigente no portal'
               when b.d_total > 0 then 'Documento vencido'
               else 'Nenhum documento cadastrado' end
        when 'doc_se_houver' then
          case when b.d_total = 0 then 'Nenhum documento cadastrado: o RT diz se se aplica'
               else b.d_ok || ' de ' || b.d_total || ' documento(s) em dia' end
        when 'cert_cipa' then case when coalesce(b.cipa, false) then 'Certificado de CIPA válido' else 'Sem certificado de CIPA válido' end
        when 'cert_brigada' then case when coalesce(b.brigada, false) then 'Certificado de brigada válido' else 'Sem certificado de brigada válido' end
        when 'cert_90' then
          case when coalesce(b.c_base, 0) = 0 then 'Nenhum certificado com validade'
               else b.c_ok || ' de ' || b.c_base || ' em dia (' || round(100.0 * b.c_ok / b.c_base) || '%)' end
        when 'epi' then
          case when not coalesce(b.m_epi, false) then 'Módulo EPI não contratado'
               else b.entregas || ' entrega(s) em ' || cfg.meses_epi || ' meses · ' || b.ca_vencidos || ' CA vencido(s)' end
        when 'inspecoes' then
          b.concluidas || ' inspeção(ões) em ' || cfg.meses_inspecao || ' meses · ' || b.ncs_vencidas || ' NC vencida(s)'
        when 'sem_vencidos' then
          case when not exists (select 1 from docs where docs.empresa_id = b.empresa_id) then 'Nenhum documento cadastrado'
               else b.vencidos || ' documento(s) vencido(s)' end
        when 'parceria' then
          case when coalesce(b.periodos_aguardando, 0) < cfg.minimo_esperas
               then 'Poucas esperas no período (' || coalesce(b.periodos_aguardando, 0) || ')'
               else b.respostas_no_prazo || ' de ' || b.periodos_aguardando || ' respostas no prazo ('
                    || round(100.0 * b.respostas_no_prazo / b.periodos_aguardando) || '%)' end
        else 'Aguardando validação do RT'
      end as det_auto
    from base b
  )
  select a.empresa_id, a.empresa, a.grau, a.fase, a.titulo, a.regra,
         coalesce(v.decisao, a.sit_auto),
         case when v.id is not null then 'rt' else 'auto' end,
         case when v.id is not null
              then 'RT: ' || v.justificativa
                   || case when v.valido_ate is not null then ' (até ' || to_char(v.valido_ate, 'DD/MM/YYYY') || ')' else '' end
              else a.det_auto end,
         v.id, v.valido_ate
    from auto a
    left join public.jornada_validacoes v
           on v.empresa_id = a.empresa_id and v.grau = a.grau
          and v.desfeito_em is null
          and (v.valido_ate is null or v.valido_ate >= v_hoje)
   order by a.empresa, a.grau;
end;
$fn$;

revoke all on function public.jornada_calcular(uuid) from public, anon;
grant execute on function public.jornada_calcular(uuid) to authenticated;


-- ---------- 5. Resumo por empresa --------------------------------------
-- graus_ativos = cumpridos + não aplicáveis. fase_atual = primeira fase
-- com algum grau em aberto (6 = jornada completa).
create or replace function public.jornada_resumo()
returns table (
  empresa_id    uuid,
  empresa       text,
  graus_ativos  integer,
  fase_atual    integer,
  pendentes_rt  integer,
  nao_cumpridos integer,
  fase1 integer, fase2 integer, fase3 integer, fase4 integer, fase5 integer
)
language sql
stable
security definer
set search_path = public
as $fn$
  with j as (select * from public.jornada_calcular(null)),
  e as (
    select j.empresa_id, min(j.empresa) as empresa,
           count(*) filter (where j.situacao in ('cumprido', 'nao_aplicavel'))::integer as ativos,
           count(*) filter (where j.situacao = 'pendente_rt')::integer as pend,
           count(*) filter (where j.situacao = 'nao_cumprido')::integer as nao,
           coalesce(min(j.fase) filter (where j.situacao not in ('cumprido', 'nao_aplicavel')), 6)::integer as fase_atual,
           count(*) filter (where j.fase = 1 and j.situacao in ('cumprido', 'nao_aplicavel'))::integer as f1,
           count(*) filter (where j.fase = 2 and j.situacao in ('cumprido', 'nao_aplicavel'))::integer as f2,
           count(*) filter (where j.fase = 3 and j.situacao in ('cumprido', 'nao_aplicavel'))::integer as f3,
           count(*) filter (where j.fase = 4 and j.situacao in ('cumprido', 'nao_aplicavel'))::integer as f4,
           count(*) filter (where j.fase = 5 and j.situacao in ('cumprido', 'nao_aplicavel'))::integer as f5
      from j group by j.empresa_id
  )
  select e.empresa_id, e.empresa, e.ativos, e.fase_atual, e.pend, e.nao, e.f1, e.f2, e.f3, e.f4, e.f5
    from e
   order by e.ativos desc, e.empresa;
$fn$;

revoke all on function public.jornada_resumo() from public, anon;
grant execute on function public.jornada_resumo() to authenticated;


-- ---------- 6. Ações do responsável técnico ----------------------------
-- Mesma marcação do Programa de Estrelas (pode_decidir_estrelas): hoje,
-- só o Leonardo, que é o RT.
create or replace function public.jornada_validar(p_empresa uuid, p_grau smallint, p_decisao text,
                                                  p_justificativa text, p_valido_ate date default null)
returns bigint
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_id bigint;
  v_old public.jornada_validacoes%rowtype;
begin
  if not public.clientes_estrelas_eh_decisor() then
    raise exception 'Somente o responsável técnico autorizado pode validar graus da jornada.';
  end if;
  if p_decisao not in ('cumprido', 'nao_aplicavel', 'nao_cumprido') then
    raise exception 'Decisão inválida.';
  end if;
  if p_justificativa is null or char_length(btrim(p_justificativa)) < 5 then
    raise exception 'Informe a justificativa (mínimo de 5 caracteres).';
  end if;
  if not exists (select 1 from public.jornada_graus where grau = p_grau) then
    raise exception 'Grau inexistente.';
  end if;
  if not exists (select 1 from public.empresas where id = p_empresa and not coalesce(interna, false)) then
    raise exception 'Empresa inválida.';
  end if;

  -- A decisão anterior ativa fica no histórico como desfeita.
  update public.jornada_validacoes
     set desfeito_em = now(), desfeito_por = auth.uid(),
         desfeito_motivo = 'Substituída por nova decisão'
   where empresa_id = p_empresa and grau = p_grau and desfeito_em is null
  returning * into v_old;

  insert into public.jornada_validacoes (empresa_id, grau, decisao, valido_ate, justificativa, validado_por)
  values (p_empresa, p_grau, p_decisao, p_valido_ate, btrim(p_justificativa), auth.uid())
  returning id into v_id;
  return v_id;
end;
$fn$;

revoke all on function public.jornada_validar(uuid, smallint, text, text, date) from public, anon;
grant execute on function public.jornada_validar(uuid, smallint, text, text, date) to authenticated;

create or replace function public.jornada_desfazer(p_validacao bigint, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not public.clientes_estrelas_eh_decisor() then
    raise exception 'Somente o responsável técnico autorizado pode desfazer validações.';
  end if;
  if p_motivo is null or char_length(btrim(p_motivo)) < 5 then
    raise exception 'Informe o motivo (mínimo de 5 caracteres).';
  end if;
  update public.jornada_validacoes
     set desfeito_em = now(), desfeito_por = auth.uid(), desfeito_motivo = btrim(p_motivo)
   where id = p_validacao and desfeito_em is null;
  if not found then raise exception 'Validação não encontrada ou já desfeita.'; end if;
end;
$fn$;

revoke all on function public.jornada_desfazer(bigint, text) from public, anon;
grant execute on function public.jornada_desfazer(bigint, text) to authenticated;


-- ---------- Conferência -------------------------------------------------
-- 1) Graus automáticos e os tipos de documento ligados a cada um:
select g.grau, g.regra,
       (select string_agg(coalesce(t.sigla, t.nome), ', ') from public.documentos_sst_tipos t
         where t.id = any (g.tipos_doc)) as tipos
  from public.jornada_graus g
 where g.regra <> 'rt'
 order by g.grau;

-- 2) Prévia: empresas por fase atual e graus ativos.
select fase_atual, count(*) as empresas, round(avg(graus_ativos), 1) as media_graus
  from public.jornada_resumo()
 group by fase_atual order by fase_atual;
