-- =====================================================================
-- PROGRAMA DE ESTRELAS DO CLIENTE — FASE 1 (só a equipe vê)
-- Rode no Supabase ("projeto ticket") -> SQL Editor -> cole tudo -> Run.
-- Pode rodar mais de uma vez (idempotente).
--
-- ANTES:  o portal só tinha estrelas para a equipe (atendentes).
-- DEPOIS: a equipe vê, por EMPRESA cliente, as estrelas que o cliente
--         ganharia pelo comportamento de parceria. O cliente não vê nada.
--         Critérios e pesos iniciais (decisão de 03/12/2026):
--           * responde em "Aguardando cliente" em até 2 dias úteis ... +1
--           * avalia o chamado resolvido (qualquer nota) ............. +1
--           * pede renovação de Documento SST antes do chamado
--             automático dos 60 dias ................................. +2
--           * mês fechado com >= 90% dos certificados em dia
--             (só empresa com Certificados ou Treinamentos) .......... +2
--           * cobrança de 7 dias sem retorno: aparece como indicador
--             (0 estrela); quem foi cobrado já perdeu o +1 da resposta.
-- MOTIVO: calibrar os pesos com dados reais antes de abrir o programa
--         ao cliente (Fase 2, com níveis e benefícios).
--
-- Como funciona:
--   * As estrelas são CALCULADAS na hora a partir do que já existe no
--     portal (chamados, mensagens, avaliações, documentos, certificados).
--     Nada é gravado por chamado. Por isso a prévia retroativa desde
--     01/01/2026 sai pronta, e mudar um peso recalcula tudo — o que é o
--     desejado na calibração. Na Fase 2 os lançamentos serão congelados.
--   * Não cria gatilho em chamados: não mexe no SLA nem nas estrelas da
--     equipe.
--   * Configurar e estornar: só quem tem a marcação pode_decidir_estrelas
--     (hoje, só o Leonardo — mesma regra do programa da equipe).
--     Estorno nunca apaga: fica registrado com motivo e pode ser desfeito.
--   * Empresa interna fica fora. Chamado cancelado fica fora.
--
-- Cria: clientes_estrelas_config, clientes_estrelas_estornos,
--       clientes_estrelas_auditoria e as funções clientes_estrelas_*.
-- Não altera nem apaga nenhum dado existente.
-- =====================================================================


-- ---------- 0. Pré-requisitos (scripts anteriores) --------------------
do $$
begin
  if to_regprocedure('public.horas_uteis_entre(timestamptz, timestamptz)') is null then
    raise exception 'Falta a função horas_uteis_entre (script do SLA em horas úteis).';
  end if;
  if to_regprocedure('public.estrelas_eh_equipe()') is null then
    raise exception 'Rode antes supabase/programa-estrelas.sql.';
  end if;
  if to_regclass('public.chamado_avaliacoes') is null then
    raise exception 'Rode antes supabase/programa-estrelas.sql (falta chamado_avaliacoes).';
  end if;
  if to_regclass('public.documentos_sst') is null then
    raise exception 'Rode antes supabase/documentos-sst.sql.';
  end if;
  if to_regclass('public.chamado_cobrancas') is null then
    raise exception 'Rode antes supabase/chamados-cobranca-e-suspensao.sql.';
  end if;
  if to_regclass('public.colaboradores_desligados') is null
     or to_regprocedure('public.nome_colaborador_chave(text)') is null then
    raise exception 'Rode antes supabase/colaboradores-desligados.sql.';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'certificados'
                    and column_name = 'sem_vencimento') then
    raise exception 'Rode antes supabase/certificados-sem-vencimento.sql.';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'profiles'
                    and column_name = 'pode_decidir_estrelas') then
    raise exception 'Rode antes supabase/estrelas-decisao-so-autorizado.sql.';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'empresas'
                    and column_name = 'modulo_certificados') then
    raise exception 'Rode antes supabase/modulos-cliente.sql.';
  end if;
end $$;


-- ---------- 1. Configuração (uma linha só) ----------------------------
create table if not exists public.clientes_estrelas_config (
  id                 boolean primary key default true check (id),
  data_inicio        date     not null default date '2026-01-01',
  dias_resposta      smallint not null default 2  check (dias_resposta between 1 and 10),
  pts_resposta       smallint not null default 1  check (pts_resposta between 0 and 10),
  pts_avaliacao      smallint not null default 1  check (pts_avaliacao between 0 and 10),
  pts_renovacao      smallint not null default 2  check (pts_renovacao between 0 and 10),
  dias_renovacao     smallint not null default 60 check (dias_renovacao between 1 and 365),
  pts_certificados   smallint not null default 2  check (pts_certificados between 0 and 10),
  pct_certificados   numeric(5,2) not null default 90 check (pct_certificados between 1 and 100),
  atualizado_em      timestamptz not null default now(),
  atualizado_por     uuid references public.profiles (id) on delete set null
);

insert into public.clientes_estrelas_config (id) values (true)
on conflict (id) do nothing;


-- ---------- 2. Estornos e auditoria -----------------------------------
create table if not exists public.clientes_estrelas_estornos (
  id             bigserial primary key,
  chave          text not null,      -- identifica o evento (ver função de eventos)
  empresa_id     uuid not null references public.empresas (id) on delete cascade,
  motivo         text not null check (char_length(btrim(motivo)) >= 5),
  estornado_por  uuid references public.profiles (id) on delete set null,
  estornado_em   timestamptz not null default now(),
  desfeito_em    timestamptz,
  desfeito_por   uuid references public.profiles (id) on delete set null,
  desfeito_motivo text
);

create unique index if not exists clientes_estrelas_estornos_ativo
  on public.clientes_estrelas_estornos (chave) where desfeito_em is null;

create table if not exists public.clientes_estrelas_auditoria (
  id          bigserial primary key,
  tipo        text not null check (tipo in ('config', 'estorno', 'estorno_desfeito')),
  antes       jsonb,
  depois      jsonb,
  motivo      text,
  autor_id    uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.clientes_estrelas_config    enable row level security;
alter table public.clientes_estrelas_estornos  enable row level security;
alter table public.clientes_estrelas_auditoria enable row level security;

drop policy if exists "Equipe ve config estrelas clientes" on public.clientes_estrelas_config;
create policy "Equipe ve config estrelas clientes" on public.clientes_estrelas_config
  for select to authenticated using (public.estrelas_eh_equipe());

drop policy if exists "Equipe ve estornos estrelas clientes" on public.clientes_estrelas_estornos;
create policy "Equipe ve estornos estrelas clientes" on public.clientes_estrelas_estornos
  for select to authenticated using (public.estrelas_eh_equipe());

drop policy if exists "Equipe ve auditoria estrelas clientes" on public.clientes_estrelas_auditoria;
create policy "Equipe ve auditoria estrelas clientes" on public.clientes_estrelas_auditoria
  for select to authenticated using (public.estrelas_eh_equipe());

grant select on public.clientes_estrelas_config, public.clientes_estrelas_estornos,
                public.clientes_estrelas_auditoria to authenticated;
revoke insert, update, delete on public.clientes_estrelas_config, public.clientes_estrelas_estornos,
                public.clientes_estrelas_auditoria from anon, authenticated;


-- ---------- 3. Quem decide --------------------------------------------
-- Mesma marcação do programa da equipe (pode_decidir_estrelas), que só
-- muda por SQL. Hoje: só o Leonardo.
create or replace function public.clientes_estrelas_eh_decisor()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (select 1 from public.profiles p
                  where p.id = auth.uid()
                    and p.pode_decidir_estrelas = true
                    and coalesce(p.ativo, true))
     and public.estrelas_eh_equipe();
$fn$;

revoke all on function public.clientes_estrelas_eh_decisor() from public, anon;
grant execute on function public.clientes_estrelas_eh_decisor() to authenticated;

-- Quem pode consultar: equipe logada no portal, ou o SQL Editor do
-- Supabase (sessão direta do dono do banco, para a prévia antes da tela
-- existir). Pelo portal a sessão é sempre "authenticator", então cliente
-- nenhum passa por aqui.
create or replace function public.clientes_estrelas_pode_ver()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.estrelas_eh_equipe()
      or session_user not in ('authenticator', 'anon', 'authenticated');
$fn$;

revoke all on function public.clientes_estrelas_pode_ver() from public, anon;
grant execute on function public.clientes_estrelas_pode_ver() to authenticated;


-- ---------- 4. Eventos (cálculo, sem gravar) --------------------------
-- Uma linha por evento. "chave" é única por evento e é o que o estorno
-- usa. Datas no horário de Porto Velho. Eventos com 0 estrela também
-- aparecem (resposta fora do prazo, cobrança, mês abaixo da meta), para
-- servirem de índice de saúde da conta.
create or replace function public.clientes_estrelas_eventos(p_inicio date, p_fim date)
returns table (
  empresa_id   uuid,
  empresa      text,
  data         date,
  criterio     text,      -- resposta | avaliacao | renovacao | certificados | cobranca
  chave        text,
  chamado_id   uuid,
  referencia   text,      -- texto curto para a tela (ex.: chamado #123)
  estrelas     integer,   -- já com estorno aplicado
  estrelas_regra integer, -- o que a regra daria sem estorno
  estornado    boolean,
  observacao   text
)
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  cfg   public.clientes_estrelas_config%rowtype;
  v_ini date;
  v_fim date;
  v_tz  constant text := 'America/Porto_Velho';
begin
  if not public.clientes_estrelas_pode_ver() then
    raise exception 'Acesso restrito à equipe.';
  end if;

  select * into cfg from public.clientes_estrelas_config where id;
  if not found then raise exception 'Programa de estrelas do cliente não instalado.'; end if;

  v_ini := greatest(coalesce(p_inicio, cfg.data_inicio), cfg.data_inicio);
  v_fim := least(coalesce(p_fim, (now() at time zone v_tz)::date),
                 (now() at time zone v_tz)::date);
  if v_fim < v_ini then return; end if;

  return query
  with
  emp as (
    select e.id, coalesce(e.nome_fantasia, e.razao_social)::text as nome,
           (e.modulo_certificados or e.modulo_treinamentos) as tem_cert
      from public.empresas e
     where not coalesce(e.interna, false)
  ),
  ch as (
    select c.id, c.numero, c.empresa_id, c.criado_por, c.documento_sst_id, c.created_at
      from public.chamados c
      join emp on emp.id = c.empresa_id
     where c.status is distinct from 'cancelado'
  ),

  -- (a) Respostas em "Aguardando cliente" ------------------------------
  per as (
    select ev.chamado_id, ev.created_at as inicio,
           lead(ev.created_at) over (partition by ev.chamado_id order by ev.created_at, ev.id) as prox
      from public.chamado_eventos ev
      join ch on ch.id = ev.chamado_id
     where ev.para = 'aguardando_cliente'
       and ev.de is distinct from 'aguardando_cliente'
  ),
  per_resp as (
    select per.chamado_id, per.inicio,
           (select min(m.created_at)
              from public.chamado_mensagens m
              join public.profiles pf on pf.id = m.autor_id
             where m.chamado_id = per.chamado_id
               and not coalesce(m.automatica, false)
               and pf.perfil = 'cliente'
               and m.created_at > per.inicio
               and (per.prox is null or m.created_at < per.prox)) as resposta,
           (select count(*)
              from public.chamado_cobrancas cb
             where cb.chamado_id = per.chamado_id
               and cb.enviada_em > per.inicio
               and (per.prox is null or cb.enviada_em < per.prox))::integer as cobrancas
      from per
     where (per.inicio at time zone v_tz)::date between v_ini and v_fim
  ),
  resp as (
    select pr.*,
           public.horas_uteis_entre(pr.inicio, coalesce(pr.resposta, now())) as horas
      from per_resp pr
  ),
  ev_resposta as (
    select ch.empresa_id, (r.inicio at time zone v_tz)::date as data, 'resposta'::text as criterio,
           'resposta:' || r.chamado_id || ':' || extract(epoch from r.inicio)::bigint as chave,
           r.chamado_id, ('Chamado #' || ch.numero)::text as referencia,
           case when r.resposta is not null and r.horas <= cfg.dias_resposta * 8
                then cfg.pts_resposta::integer else 0 end as pts,
           case when r.resposta is null then 'Sem resposta do cliente até agora'
                when r.horas <= cfg.dias_resposta * 8
                  then 'Respondeu em ' || round(r.horas, 1) || ' h úteis'
                else 'Respondeu fora do prazo (' || round(r.horas, 1) || ' h úteis)' end as obs
      from resp r
      join ch on ch.id = r.chamado_id
     -- Período ainda dentro do prazo e sem resposta: ainda não decidido.
     where r.resposta is not null or r.horas > cfg.dias_resposta * 8
  ),
  ev_cobranca as (
    select ch.empresa_id, (r.inicio at time zone v_tz)::date, 'cobranca'::text,
           'cobranca:' || r.chamado_id || ':' || extract(epoch from r.inicio)::bigint,
           r.chamado_id, ('Chamado #' || ch.numero)::text, 0,
           r.cobrancas || case when r.cobrancas = 1 then ' cobrança enviada' else ' cobranças enviadas' end
      from resp r
      join ch on ch.id = r.chamado_id
     where r.cobrancas > 0
  ),

  -- (b) Avaliação do chamado (qualquer nota) ---------------------------
  ev_avaliacao as (
    select ch.empresa_id, (a.created_at at time zone v_tz)::date, 'avaliacao'::text,
           'avaliacao:' || a.chamado_id,
           a.chamado_id, ('Chamado #' || ch.numero)::text,
           cfg.pts_avaliacao::integer,
           'Avaliou o atendimento'::text
      from public.chamado_avaliacoes a
      join ch on ch.id = a.chamado_id
     where (a.created_at at time zone v_tz)::date between v_ini and v_fim
  ),

  -- (c) Renovação de Documento SST pedida pelo cliente com antecedência -
  -- Conta uma vez por documento: o primeiro pedido feito pelo cliente.
  ren as (
    select distinct on (d.id)
           ch.empresa_id, ch.id as chamado_id, ch.numero, ch.created_at, d.id as doc_id,
           coalesce(d.vencimento, d.proxima_revisao) as prazo,
           coalesce(t.sigla, t.nome, 'Documento') as doc_nome
      from ch
      join public.profiles pf on pf.id = ch.criado_por and pf.perfil = 'cliente'
      join public.documentos_sst d on d.id = ch.documento_sst_id and d.empresa_id = ch.empresa_id
      left join public.documentos_sst_tipos t on t.id = d.tipo_id
     where ch.documento_sst_id is not null
     order by d.id, ch.created_at
  ),
  ev_renovacao as (
    select r.empresa_id, (r.created_at at time zone v_tz)::date, 'renovacao'::text,
           'renovacao:' || r.doc_id,
           r.chamado_id, (r.doc_nome || ' · chamado #' || r.numero)::text,
           case when r.prazo is not null
                 and (r.created_at at time zone v_tz)::date < r.prazo - cfg.dias_renovacao
                then cfg.pts_renovacao::integer else 0 end,
           case when r.prazo is null then 'Documento sem data de vencimento ou revisão'
                when (r.created_at at time zone v_tz)::date < r.prazo - cfg.dias_renovacao
                  then 'Pedido ' || (r.prazo - (r.created_at at time zone v_tz)::date) || ' dias antes do prazo'
                else 'Pedido com menos de ' || cfg.dias_renovacao || ' dias do prazo' end
      from ren r
     where (r.created_at at time zone v_tz)::date between v_ini and v_fim
  ),

  -- (d) Certificados em dia no fim de cada mês FECHADO ------------------
  -- Base: o certificado mais recente de cada colaborador por tipo,
  -- emitido até o fim do mês, sem desligados. Validade não informada
  -- (pendência de cadastro da equipe) fica fora da conta.
  meses as (
    select (date_trunc('month', g) + interval '1 month - 1 day')::date as fim_mes
      from generate_series(date_trunc('month', v_ini), date_trunc('month', v_fim), interval '1 month') g
     where (date_trunc('month', g) + interval '1 month - 1 day')::date < (now() at time zone v_tz)::date
       and (date_trunc('month', g) + interval '1 month - 1 day')::date <= v_fim
  ),
  cert_base as (
    select distinct on (ms.fim_mes, c.empresa_id, public.nome_colaborador_chave(c.colaborador), c.tipo)
           ms.fim_mes, c.empresa_id, c.validade, coalesce(c.sem_vencimento, false) as sem_venc
      from meses ms
      join public.certificados c
        on coalesce(c.emissao, (c.created_at at time zone v_tz)::date) <= ms.fim_mes
      join emp on emp.id = c.empresa_id and emp.tem_cert
     where not exists (
             select 1 from public.colaboradores_desligados dl
              where dl.empresa_id = c.empresa_id
                and dl.nome_chave = public.nome_colaborador_chave(c.colaborador)
                and dl.desligado_em <= ms.fim_mes
                and (dl.reativado_em is null or (dl.reativado_em at time zone v_tz)::date > ms.fim_mes))
     order by ms.fim_mes, c.empresa_id, public.nome_colaborador_chave(c.colaborador), c.tipo,
              coalesce(c.emissao, (c.created_at at time zone v_tz)::date) desc, c.id
  ),
  cert_mes as (
    select cb.fim_mes, cb.empresa_id,
           count(*) filter (where cb.sem_venc or cb.validade is not null)::integer as base,
           count(*) filter (where cb.sem_venc or cb.validade >= cb.fim_mes)::integer as em_dia
      from cert_base cb
     group by cb.fim_mes, cb.empresa_id
  ),
  ev_certificados as (
    select cm.empresa_id, cm.fim_mes, 'certificados'::text,
           'certificados:' || cm.empresa_id || ':' || to_char(cm.fim_mes, 'YYYY-MM'),
           null::uuid, ('Mês ' || to_char(cm.fim_mes, 'MM/YYYY'))::text,
           case when 100.0 * cm.em_dia / cm.base >= cfg.pct_certificados
                then cfg.pts_certificados::integer else 0 end,
           cm.em_dia || ' de ' || cm.base || ' em dia (' || round(100.0 * cm.em_dia / cm.base) || '%)'
      from cert_mes cm
     where cm.base > 0
  ),

  todos as (
    select * from ev_resposta
    union all select * from ev_cobranca
    union all select * from ev_avaliacao
    union all select * from ev_renovacao
    union all select * from ev_certificados
  )
  select t.empresa_id, emp.nome, t.data, t.criterio, t.chave, t.chamado_id, t.referencia,
         case when es.id is null then t.pts else 0 end,
         t.pts,
         es.id is not null,
         case when es.id is null then t.obs else t.obs || ' · ESTORNADO: ' || es.motivo end
    from todos t
    join emp on emp.id = t.empresa_id
    left join public.clientes_estrelas_estornos es
           on es.chave = t.chave and es.desfeito_em is null
   order by t.data desc, emp.nome, t.criterio;
end;
$fn$;

revoke all on function public.clientes_estrelas_eventos(date, date) from public, anon;
grant execute on function public.clientes_estrelas_eventos(date, date) to authenticated;


-- ---------- 5. Resumo por empresa (tela principal) --------------------
create or replace function public.clientes_estrelas_resumo(p_inicio date, p_fim date)
returns table (
  empresa_id            uuid,
  empresa               text,
  total                 integer,
  estrelas_resposta     integer,
  estrelas_avaliacao    integer,
  estrelas_renovacao    integer,
  estrelas_certificados integer,
  respostas_no_prazo    integer,
  periodos_aguardando   integer,
  cobrancas             integer,
  avaliacoes            integer,
  renovacoes_antecipadas integer,
  meses_certificados_ok integer,
  meses_certificados    integer
)
language sql
stable
security definer
set search_path = public
as $fn$
  select ev.empresa_id, min(ev.empresa),
         sum(ev.estrelas)::integer,
         coalesce(sum(ev.estrelas) filter (where ev.criterio = 'resposta'), 0)::integer,
         coalesce(sum(ev.estrelas) filter (where ev.criterio = 'avaliacao'), 0)::integer,
         coalesce(sum(ev.estrelas) filter (where ev.criterio = 'renovacao'), 0)::integer,
         coalesce(sum(ev.estrelas) filter (where ev.criterio = 'certificados'), 0)::integer,
         count(*) filter (where ev.criterio = 'resposta' and ev.estrelas_regra > 0)::integer,
         count(*) filter (where ev.criterio = 'resposta')::integer,
         count(*) filter (where ev.criterio = 'cobranca')::integer,
         count(*) filter (where ev.criterio = 'avaliacao')::integer,
         count(*) filter (where ev.criterio = 'renovacao' and ev.estrelas_regra > 0)::integer,
         count(*) filter (where ev.criterio = 'certificados' and ev.estrelas_regra > 0)::integer,
         count(*) filter (where ev.criterio = 'certificados')::integer
    from public.clientes_estrelas_eventos(p_inicio, p_fim) ev
   group by ev.empresa_id
   order by 3 desc, 2;
$fn$;

revoke all on function public.clientes_estrelas_resumo(date, date) from public, anon;
grant execute on function public.clientes_estrelas_resumo(date, date) to authenticated;


-- ---------- 6. Evolução mês a mês -------------------------------------
create or replace function public.clientes_estrelas_mensal(p_ano integer)
returns table (empresa_id uuid, empresa text, mes integer, estrelas integer)
language sql
stable
security definer
set search_path = public
as $fn$
  select ev.empresa_id, min(ev.empresa), extract(month from ev.data)::integer,
         sum(ev.estrelas)::integer
    from public.clientes_estrelas_eventos(make_date(p_ano, 1, 1), make_date(p_ano, 12, 31)) ev
   group by ev.empresa_id, extract(month from ev.data)
   order by 2, 3;
$fn$;

revoke all on function public.clientes_estrelas_mensal(integer) from public, anon;
grant execute on function public.clientes_estrelas_mensal(integer) to authenticated;


-- ---------- 7. Ações do decisor ---------------------------------------
create or replace function public.clientes_estrelas_exigir_decisor()
returns void
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not public.clientes_estrelas_eh_decisor() then
    raise exception 'Somente o Leonardo (autorizado) pode decidir no Programa de Estrelas.';
  end if;
end;
$fn$;

revoke all on function public.clientes_estrelas_exigir_decisor() from public, anon, authenticated;

create or replace function public.clientes_estrelas_salvar_config(
  p_dias_resposta smallint, p_pts_resposta smallint, p_pts_avaliacao smallint,
  p_pts_renovacao smallint, p_dias_renovacao smallint, p_pts_certificados smallint,
  p_pct_certificados numeric, p_data_inicio date, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  antes  public.clientes_estrelas_config%rowtype;
  depois public.clientes_estrelas_config%rowtype;
begin
  perform public.clientes_estrelas_exigir_decisor();
  if p_motivo is null or char_length(btrim(p_motivo)) < 5 then
    raise exception 'Informe a justificativa (mínimo de 5 caracteres).';
  end if;

  select * into antes from public.clientes_estrelas_config where id for update;

  update public.clientes_estrelas_config
     set dias_resposta    = coalesce(p_dias_resposta, dias_resposta),
         pts_resposta     = coalesce(p_pts_resposta, pts_resposta),
         pts_avaliacao    = coalesce(p_pts_avaliacao, pts_avaliacao),
         pts_renovacao    = coalesce(p_pts_renovacao, pts_renovacao),
         dias_renovacao   = coalesce(p_dias_renovacao, dias_renovacao),
         pts_certificados = coalesce(p_pts_certificados, pts_certificados),
         pct_certificados = coalesce(p_pct_certificados, pct_certificados),
         data_inicio      = coalesce(p_data_inicio, data_inicio),
         atualizado_em    = now(),
         atualizado_por   = auth.uid()
   where id
  returning * into depois;

  insert into public.clientes_estrelas_auditoria (tipo, antes, depois, motivo, autor_id)
  values ('config', to_jsonb(antes), to_jsonb(depois), btrim(p_motivo), auth.uid());
end;
$fn$;

revoke all on function public.clientes_estrelas_salvar_config(smallint, smallint, smallint, smallint,
  smallint, smallint, numeric, date, text) from public, anon;
grant execute on function public.clientes_estrelas_salvar_config(smallint, smallint, smallint, smallint,
  smallint, smallint, numeric, date, text) to authenticated;

create or replace function public.clientes_estrelas_estornar(p_chave text, p_empresa uuid, p_motivo text)
returns bigint
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_id bigint;
begin
  perform public.clientes_estrelas_exigir_decisor();
  if p_motivo is null or char_length(btrim(p_motivo)) < 5 then
    raise exception 'Informe a justificativa (mínimo de 5 caracteres).';
  end if;
  if p_chave !~ '^(resposta|avaliacao|renovacao|certificados|cobranca):' then
    raise exception 'Evento inválido.';
  end if;
  if exists (select 1 from public.clientes_estrelas_estornos
              where chave = p_chave and desfeito_em is null) then
    raise exception 'Este evento já está estornado.';
  end if;

  insert into public.clientes_estrelas_estornos (chave, empresa_id, motivo, estornado_por)
  values (p_chave, p_empresa, btrim(p_motivo), auth.uid())
  returning id into v_id;

  insert into public.clientes_estrelas_auditoria (tipo, depois, motivo, autor_id)
  values ('estorno', jsonb_build_object('chave', p_chave, 'empresa_id', p_empresa, 'estorno_id', v_id),
          btrim(p_motivo), auth.uid());
  return v_id;
end;
$fn$;

revoke all on function public.clientes_estrelas_estornar(text, uuid, text) from public, anon;
grant execute on function public.clientes_estrelas_estornar(text, uuid, text) to authenticated;

create or replace function public.clientes_estrelas_desfazer_estorno(p_estorno bigint, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  e public.clientes_estrelas_estornos%rowtype;
begin
  perform public.clientes_estrelas_exigir_decisor();
  if p_motivo is null or char_length(btrim(p_motivo)) < 5 then
    raise exception 'Informe a justificativa (mínimo de 5 caracteres).';
  end if;

  update public.clientes_estrelas_estornos
     set desfeito_em = now(), desfeito_por = auth.uid(), desfeito_motivo = btrim(p_motivo)
   where id = p_estorno and desfeito_em is null
  returning * into e;
  if not found then raise exception 'Estorno não encontrado ou já desfeito.'; end if;

  insert into public.clientes_estrelas_auditoria (tipo, antes, motivo, autor_id)
  values ('estorno_desfeito', to_jsonb(e), btrim(p_motivo), auth.uid());
end;
$fn$;

revoke all on function public.clientes_estrelas_desfazer_estorno(bigint, text) from public, anon;
grant execute on function public.clientes_estrelas_desfazer_estorno(bigint, text) to authenticated;


-- ---------- Conferência -------------------------------------------------
-- 1) Pesos em vigor e quem decide (deve listar só o Leonardo):
select c.dias_resposta, c.pts_resposta, c.pts_avaliacao, c.pts_renovacao,
       c.dias_renovacao, c.pts_certificados, c.pct_certificados, c.data_inicio,
       (select string_agg(p.nome, ', ') from public.profiles p
         where p.pode_decidir_estrelas and coalesce(p.ativo, true)) as quem_decide
  from public.clientes_estrelas_config c;

-- 2) Prévia retroativa por empresa, desde 01/01/2026:
select * from public.clientes_estrelas_resumo('2026-01-01', current_date);

-- 3) Quantos eventos de cada critério foram encontrados (se algum vier
--    zerado sem motivo, me avise: pode ser dado que o portal não registra):
select criterio, count(*) as eventos, sum(estrelas) as estrelas
  from public.clientes_estrelas_eventos('2026-01-01', current_date)
 group by criterio order by criterio;
