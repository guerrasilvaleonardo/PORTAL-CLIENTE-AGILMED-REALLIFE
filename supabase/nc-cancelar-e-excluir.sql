-- =====================================================================
-- Cancelar e excluir não conformidade (inspeção e auditoria).
--
-- ANTES:  ninguém conseguia tirar uma NC da lista. O banco proíbe
--         apagar (revoke delete em supabase/inspecoes.sql) e a tela não
--         tinha como cancelar. NC lançada por engano, duplicada ou de
--         teste ficava aberta para sempre, contando nos indicadores e
--         cobrando prazo.
-- DEPOIS: a equipe interna (atendimento, gestor e admin) tem dois
--         caminhos, os dois com motivo obrigatório:
--         1. CANCELAR — a NC continua no banco, com situação
--            "Cancelada", motivo, quem e quando. Sai dos indicadores e
--            da lista "Só as que faltam tratar". As ações abertas dela
--            são canceladas junto.
--         2. EXCLUIR DEFINITIVO — a NC e as ações dela saem do banco.
--            Antes de apagar, uma cópia completa vai para
--            nc_exclusoes, com motivo, quem e quando.
-- MOTIVO: pedido do Leonardo em 01/12/2026 ("preciso poder excluir
--         NCs"), decidido assim: cancelar para NC real lançada por
--         engano; excluir só para teste ou duplicada.
--
-- POR QUE SÓ POR FUNÇÃO. O "revoke delete" continua de pé: ninguém
-- apaga NC direto pela API. O único caminho é nc_excluir(), que
-- confere o perfil, exige motivo e guarda a cópia. Cliente não exclui
-- nem cancela.
--
-- A NC NÃO VOLTA SOZINHA. O gatilho inspecoes_ajustes recria a NC de
-- todo item reprovado toda vez que a inspeção é salva. Sem a trava do
-- item 4, a NC excluída (ou cancelada à mão) reapareceria na próxima
-- gravação da inspeção. A trava vale só para o mesmo item da mesma
-- inspeção; nova inspeção gera NC normalmente.
--
-- O NÚMERO NÃO SE REPETE. A numeração é "maior número + 1". Sem o
-- item 3, excluir a última NC faria a próxima herdar o mesmo código
-- (ex.: duas NC-2026-0010 na história). Agora o número excluído fica
-- reservado; o buraco na sequência é explicado pelo registro.
--
-- Não apaga nada ao rodar. Pode rodar mais de uma vez.
-- Ordem: rode este SQL ANTES de usar os botões (a tela funciona sem
-- ele, só avisa que falta o SQL).
-- =====================================================================

-- ---------- 0. Pré-requisitos ------------------------------------------
do $$
begin
  if to_regclass('public.nc_acoes') is null then
    raise exception 'Rode antes supabase/planos-de-acao.sql.';
  end if;
end
$$;


-- ---------- 1. Quem cancelou, quando e por quê -------------------------
alter table public.nao_conformidades
  add column if not exists cancelada_em     timestamptz,
  add column if not exists cancelada_por    uuid references public.profiles (id) on delete set null,
  add column if not exists cancelada_motivo text;


-- ---------- 2. Registro das exclusões ----------------------------------
-- Sem chave estrangeira para a NC: ela deixa de existir, o registro não.
create table if not exists public.nc_exclusoes (
  id               uuid primary key default gen_random_uuid(),
  nc_id            uuid not null,
  empresa_id       uuid not null references public.empresas (id) on delete cascade,
  tipo             text,
  ano              integer,
  numero           integer,
  codigo           text,
  inspecao_id      uuid,
  resposta_id      uuid,
  motivo           text not null,
  -- A linha inteira da NC e as ações, como estavam no momento.
  dados            jsonb not null,
  acoes            jsonb not null default '[]'::jsonb,
  excluida_por     uuid references public.profiles (id) on delete set null,
  excluida_por_nome text,
  excluida_em      timestamptz not null default now()
);

create index if not exists nc_exclusoes_empresa  on public.nc_exclusoes (empresa_id, excluida_em desc);
create index if not exists nc_exclusoes_resposta on public.nc_exclusoes (resposta_id) where resposta_id is not null;
create index if not exists nc_exclusoes_numero   on public.nc_exclusoes (empresa_id, tipo, ano);

alter table public.nc_exclusoes enable row level security;

drop policy if exists nc_exclusoes_leitura on public.nc_exclusoes;
create policy nc_exclusoes_leitura
  on public.nc_exclusoes for select to authenticated
  using (public.eh_equipe());

-- Ninguém grava, altera ou apaga o registro direto. Só a função.
revoke all on public.nc_exclusoes from anon, authenticated;
grant select on public.nc_exclusoes to authenticated;


-- ---------- 3. Numeração: o número excluído fica reservado -------------
-- Igual a supabase/planos-de-acao.sql, mais as exclusões no máximo.
create or replace function public.nc_numerar()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_ano     integer;
  v_prefixo text;
  v_seq     integer;
begin
  if new.codigo is not null then
    return new;
  end if;

  v_ano := extract(year from coalesce(new.created_at, now()))::integer;
  v_prefixo := case when coalesce(new.tipo, 'inspecao') = 'auditoria' then 'CA' else 'NC' end;

  perform pg_advisory_xact_lock(hashtext(new.empresa_id::text || v_prefixo || v_ano::text));

  select coalesce(max(m), 0) + 1
    into v_seq
    from (
      select max(numero) as m
        from public.nao_conformidades
       where empresa_id = new.empresa_id
         and coalesce(tipo, 'inspecao') = coalesce(new.tipo, 'inspecao')
         and ano = v_ano
      union all
      select max(numero)
        from public.nc_exclusoes
       where empresa_id = new.empresa_id
         and coalesce(tipo, 'inspecao') = coalesce(new.tipo, 'inspecao')
         and ano = v_ano
    ) x;

  new.ano := v_ano;
  new.numero := v_seq;
  new.codigo := v_prefixo || '-' || v_ano::text || '-' || lpad(v_seq::text, 4, '0');

  return new;
end;
$fn$;


-- ---------- 4. Trava: NC excluída ou cancelada à mão não volta ---------
-- O nome começa com "a0" de propósito: gatilhos BEFORE rodam em ordem
-- alfabética, e este precisa rodar antes da numeração para não
-- consumir número de uma NC que não vai existir.
create or replace function public.nc_nao_recriar()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.resposta_id is null then
    return new;
  end if;

  if exists (select 1 from public.nc_exclusoes e where e.resposta_id = new.resposta_id)
     or exists (
       select 1 from public.nao_conformidades n
        where n.resposta_id = new.resposta_id
          and n.situacao = 'cancelada'
          and n.cancelada_motivo is not null
     ) then
    -- Sem erro: a inspeção continua salvando normalmente; só esta NC
    -- não é recriada.
    return null;
  end if;

  return new;
end;
$fn$;

drop trigger if exists a0_nc_nao_recriar on public.nao_conformidades;
create trigger a0_nc_nao_recriar
  before insert on public.nao_conformidades
  for each row execute function public.nc_nao_recriar();


-- ---------- 5. Cancelar -------------------------------------------------
create or replace function public.nc_cancelar(p_nc uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_sit    text;
begin
  if not public.eh_equipe() then
    raise exception 'Só a equipe interna cancela não conformidade.';
  end if;

  if length(v_motivo) < 5 then
    raise exception 'Escreva o motivo do cancelamento.';
  end if;

  select situacao into v_sit
    from public.nao_conformidades
   where id = p_nc
   for update;

  if not found then
    raise exception 'Não conformidade não encontrada.';
  end if;

  if v_sit = 'cancelada' then
    raise exception 'Esta não conformidade já está cancelada.';
  end if;

  -- Encerrada passou pelo ciclo inteiro e foi verificada. Cancelar
  -- depois reescreveria o histórico; se foi teste, o caminho é excluir.
  if v_sit = 'encerrada' then
    raise exception 'Não conformidade encerrada não se cancela. Se foi lançada por engano, use Excluir.';
  end if;

  update public.nao_conformidades
     set situacao         = 'cancelada',
         cancelada_em     = now(),
         cancelada_por    = auth.uid(),
         cancelada_motivo = v_motivo
   where id = p_nc;

  -- Ação de NC cancelada não pode continuar cobrando prazo em Planos
  -- de ação.
  update public.nc_acoes
     set situacao = 'cancelada'
   where nc_id = p_nc
     and situacao not in ('encerrada', 'cancelada');
end;
$fn$;

revoke all on function public.nc_cancelar(uuid, text) from public, anon;
grant execute on function public.nc_cancelar(uuid, text) to authenticated;


-- ---------- 6. Excluir definitivo --------------------------------------
create or replace function public.nc_excluir(p_nc uuid, p_motivo text)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_nc     public.nao_conformidades%rowtype;
  v_acoes  jsonb;
  v_nome   text;
begin
  if not public.eh_equipe() then
    raise exception 'Só a equipe interna exclui não conformidade.';
  end if;

  if length(v_motivo) < 5 then
    raise exception 'Escreva o motivo da exclusão.';
  end if;

  select * into v_nc
    from public.nao_conformidades
   where id = p_nc
   for update;

  if not found then
    raise exception 'Não conformidade não encontrada.';
  end if;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.ordem), '[]'::jsonb)
    into v_acoes
    from public.nc_acoes a
   where a.nc_id = p_nc;

  select coalesce(p.nome, p.email) into v_nome
    from public.profiles p
   where p.id = auth.uid();

  insert into public.nc_exclusoes (
    nc_id, empresa_id, tipo, ano, numero, codigo, inspecao_id, resposta_id,
    motivo, dados, acoes, excluida_por, excluida_por_nome
  ) values (
    v_nc.id, v_nc.empresa_id, coalesce(v_nc.tipo, 'inspecao'), v_nc.ano, v_nc.numero,
    v_nc.codigo, v_nc.inspecao_id, v_nc.resposta_id,
    v_motivo, to_jsonb(v_nc), v_acoes, auth.uid(), v_nome
  );

  -- As ações saem junto (on delete cascade em nc_acoes); a cópia delas
  -- já está no registro.
  delete from public.nao_conformidades where id = p_nc;

  return v_nc.codigo;
end;
$fn$;

revoke all on function public.nc_excluir(uuid, text) from public, anon;
grant execute on function public.nc_excluir(uuid, text) to authenticated;


-- ---------- Conferência -------------------------------------------------
-- Todas as colunas têm de vir verdadeiras.
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'nao_conformidades'
      and column_name in ('cancelada_em', 'cancelada_por', 'cancelada_motivo')) = 3 as colunas_cancelamento,
  to_regclass('public.nc_exclusoes') is not null                                   as registro_exclusoes,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('nc_cancelar', 'nc_excluir')) = 2  as funcoes,
  (select count(*) from pg_trigger
    where tgname = 'a0_nc_nao_recriar' and not tgisinternal) = 1                     as trava_recriar,
  (select position('nc_exclusoes' in p.prosrc) > 0
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'nc_numerar')                         as numero_reservado,
  not has_table_privilege('authenticated', 'public.nao_conformidades', 'DELETE')   as delete_direto_continua_bloqueado;
