-- =====================================================================
-- Cancelar e excluir inspeção (a visita inteira, com os checklists).
--
-- ANTES:  inspeção aberta por engano ou de teste ficava na lista para
--         sempre. O banco proíbe apagar (revoke delete em
--         supabase/inspecoes.sql) e a tela não tinha como cancelar.
-- DEPOIS: a equipe interna (atendimento, gestor e admin) tem, na lista
--         de Inspeções, os mesmos dois caminhos das não conformidades,
--         os dois com motivo obrigatório:
--         1. CANCELAR — a visita e todos os checklists dela ficam como
--            "Cancelada", com motivo, quem e quando. As NCs que ela
--            gerou são canceladas junto (as encerradas não são tocadas).
--         2. EXCLUIR DEFINITIVO — a visita, os checklists, as respostas
--            e as NCs geradas saem do banco. Antes, uma cópia completa
--            vai para inspecao_exclusoes (e cada NC para nc_exclusoes).
-- MOTIVO: pedido do Leonardo em 01/12/2026 ("preciso poder apagar
--         inspeções também"), no mesmo modelo decidido para as NCs.
--
-- POR QUE AS NCs ACOMPANHAM. Apagar só a inspeção deixaria as NCs dela
-- vivas, sem origem, aparecendo como "Avulsa" (a chave é on delete set
-- null). NC sem a inspeção que a justifica é pior que NC nenhuma.
--
-- RELATÓRIO EMITIDO NÃO SE EXCLUI. Visita com RIC emitido é documento
-- entregue ao cliente (ISO 7.5.3). Excluir deixaria o cliente com uma
-- folha cujo código não existe mais no portal. Para essa, só Cancelar.
--
-- AS FOTOS NO ARMAZENAMENTO não são apagadas: ficam sem vínculo, mas
-- recuperáveis junto com a cópia do registro.
--
-- Depende de supabase/nc-cancelar-e-excluir.sql (nc_cancelar,
-- nc_excluir) e de supabase/visitas-e-relatorios-emitidos.sql.
-- Não apaga nada ao rodar. Pode rodar mais de uma vez.
-- =====================================================================

-- ---------- 0. Pré-requisitos ------------------------------------------
do $$
begin
  if to_regprocedure('public.nc_excluir(uuid, text)') is null then
    raise exception 'Rode antes supabase/nc-cancelar-e-excluir.sql.';
  end if;
  if to_regclass('public.inspecao_visitas') is null
     or to_regclass('public.relatorios_emitidos') is null then
    raise exception 'Rode antes supabase/visitas-e-relatorios-emitidos.sql.';
  end if;
end
$$;


-- ---------- 1. Quem cancelou, quando e por quê -------------------------
alter table public.inspecoes
  add column if not exists cancelada_em     timestamptz,
  add column if not exists cancelada_por    uuid references public.profiles (id) on delete set null,
  add column if not exists cancelada_motivo text;

alter table public.inspecao_visitas
  add column if not exists cancelada_em     timestamptz,
  add column if not exists cancelada_por    uuid references public.profiles (id) on delete set null,
  add column if not exists cancelada_motivo text;


-- ---------- 2. Registro das exclusões ----------------------------------
create table if not exists public.inspecao_exclusoes (
  id                uuid primary key default gen_random_uuid(),
  empresa_id        uuid not null references public.empresas (id) on delete cascade,
  visita_id         uuid,
  inspecao_ids      uuid[] not null,
  motivo            text not null,
  -- Tudo como estava no momento: a visita, os checklists e as respostas.
  visita            jsonb,
  inspecoes         jsonb not null,
  respostas         jsonb not null default '[]'::jsonb,
  -- Os códigos das NCs que saíram junto (a cópia delas está em
  -- nc_exclusoes).
  ncs_excluidas     text[] not null default '{}',
  excluida_por      uuid references public.profiles (id) on delete set null,
  excluida_por_nome text,
  excluida_em       timestamptz not null default now()
);

create index if not exists inspecao_exclusoes_empresa
  on public.inspecao_exclusoes (empresa_id, excluida_em desc);

alter table public.inspecao_exclusoes enable row level security;

drop policy if exists inspecao_exclusoes_leitura on public.inspecao_exclusoes;
create policy inspecao_exclusoes_leitura
  on public.inspecao_exclusoes for select to authenticated
  using (public.eh_equipe());

revoke all on public.inspecao_exclusoes from anon, authenticated;
grant select on public.inspecao_exclusoes to authenticated;


-- ---------- 3. Quais checklists formam a linha da tela -----------------
-- A lista mostra a VISITA (vários checklists). Inspeção antiga, sem
-- visita, é uma linha sozinha. Recebe um dos dois e devolve os ids.
create or replace function public.inspecao_alvo(p_visita uuid, p_inspecao uuid)
returns uuid[]
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(array_agg(i.id), '{}')
    from public.inspecoes i
   where (p_visita is not null and i.visita_id = p_visita)
      or (p_visita is null and i.id = p_inspecao);
$fn$;

revoke all on function public.inspecao_alvo(uuid, uuid) from public, anon, authenticated;


-- ---------- 4. Cancelar -------------------------------------------------
create or replace function public.inspecao_cancelar(p_visita uuid, p_inspecao uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_motivo text := btrim(coalesce(p_motivo, ''));
  v_ids    uuid[];
  r        record;
begin
  if not public.eh_equipe() then
    raise exception 'Só a equipe interna cancela inspeção.';
  end if;

  if length(v_motivo) < 5 then
    raise exception 'Escreva o motivo do cancelamento.';
  end if;

  v_ids := public.inspecao_alvo(p_visita, p_inspecao);

  if p_visita is not null then
    perform 1 from public.inspecao_visitas where id = p_visita for update;
    if not found then
      raise exception 'Visita não encontrada.';
    end if;
  elsif coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'Inspeção não encontrada.';
  end if;

  update public.inspecoes
     set situacao         = 'cancelada',
         cancelada_em     = now(),
         cancelada_por    = auth.uid(),
         cancelada_motivo = v_motivo
   where id = any(v_ids)
     and situacao <> 'cancelada';

  if p_visita is not null then
    update public.inspecao_visitas
       set situacao         = 'cancelada',
           cancelada_em     = now(),
           cancelada_por    = auth.uid(),
           cancelada_motivo = v_motivo
     where id = p_visita;
  end if;

  -- As NCs geradas acompanham. Encerrada já foi tratada: fica.
  for r in
    select n.id
      from public.nao_conformidades n
     where (n.inspecao_id = any(v_ids) or (p_visita is not null and n.visita_id = p_visita))
       and n.situacao not in ('encerrada', 'cancelada')
  loop
    perform public.nc_cancelar(r.id, 'Inspeção cancelada: ' || v_motivo);
  end loop;
end;
$fn$;

revoke all on function public.inspecao_cancelar(uuid, uuid, text) from public, anon;
grant execute on function public.inspecao_cancelar(uuid, uuid, text) to authenticated;


-- ---------- 5. Excluir definitivo --------------------------------------
create or replace function public.inspecao_excluir(p_visita uuid, p_inspecao uuid, p_motivo text)
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_motivo  text := btrim(coalesce(p_motivo, ''));
  v_ids     uuid[];
  v_empresa uuid;
  v_visita  jsonb;
  v_insp    jsonb;
  v_resp    jsonb;
  v_codigo  text;
  v_ncs     text[] := '{}';
  v_nome    text;
  r         record;
begin
  if not public.eh_equipe() then
    raise exception 'Só a equipe interna exclui inspeção.';
  end if;

  if length(v_motivo) < 5 then
    raise exception 'Escreva o motivo da exclusão.';
  end if;

  v_ids := public.inspecao_alvo(p_visita, p_inspecao);

  if p_visita is not null then
    select to_jsonb(v), v.empresa_id into v_visita, v_empresa
      from public.inspecao_visitas v
     where v.id = p_visita
     for update;
    if not found then
      raise exception 'Visita não encontrada.';
    end if;
  else
    if coalesce(array_length(v_ids, 1), 0) = 0 then
      raise exception 'Inspeção não encontrada.';
    end if;
    select empresa_id into v_empresa from public.inspecoes where id = v_ids[1];
  end if;

  -- Documento entregue ao cliente não some.
  select e.codigo into v_codigo
    from public.relatorios_emitidos e
   where (p_visita is not null and e.visita_id = p_visita)
      or e.inspecao_id = any(v_ids)
   limit 1;

  if v_codigo is not null then
    raise exception 'Esta inspeção já tem relatório emitido (%). Documento entregue ao cliente não se exclui: use Cancelar.', v_codigo;
  end if;

  select coalesce(jsonb_agg(to_jsonb(i)), '[]'::jsonb) into v_insp
    from public.inspecoes i where i.id = any(v_ids);

  select coalesce(jsonb_agg(to_jsonb(x) order by x.inspecao_id, x.ordem), '[]'::jsonb) into v_resp
    from public.inspecao_respostas x where x.inspecao_id = any(v_ids);

  select coalesce(p.nome, p.email) into v_nome
    from public.profiles p where p.id = auth.uid();

  -- As NCs geradas saem antes, cada uma com a sua cópia em nc_exclusoes
  -- e o número reservado.
  for r in
    select n.id
      from public.nao_conformidades n
     where n.inspecao_id = any(v_ids)
        or (p_visita is not null and n.visita_id = p_visita)
  loop
    v_ncs := v_ncs || public.nc_excluir(r.id, 'Inspeção excluída: ' || v_motivo);
  end loop;

  insert into public.inspecao_exclusoes (
    empresa_id, visita_id, inspecao_ids, motivo, visita, inspecoes, respostas,
    ncs_excluidas, excluida_por, excluida_por_nome
  ) values (
    v_empresa, p_visita, v_ids, v_motivo, v_visita, v_insp, v_resp,
    array_remove(v_ncs, null), auth.uid(), v_nome
  );

  -- Respostas, histórico de reabertura e conversas saem em cascata.
  delete from public.inspecoes where id = any(v_ids);

  if p_visita is not null then
    delete from public.inspecao_visitas where id = p_visita;
  end if;

  return coalesce(array_length(v_ids, 1), 0);
end;
$fn$;

revoke all on function public.inspecao_excluir(uuid, uuid, text) from public, anon;
grant execute on function public.inspecao_excluir(uuid, uuid, text) to authenticated;


-- ---------- Conferência -------------------------------------------------
-- Todas as colunas têm de vir verdadeiras.
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name in ('inspecoes', 'inspecao_visitas')
      and column_name in ('cancelada_em', 'cancelada_por', 'cancelada_motivo')) = 6 as colunas_cancelamento,
  to_regclass('public.inspecao_exclusoes') is not null                            as registro_exclusoes,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('inspecao_cancelar', 'inspecao_excluir', 'inspecao_alvo')) = 3 as funcoes,
  not has_table_privilege('authenticated', 'public.inspecoes', 'DELETE')          as delete_direto_continua_bloqueado;
