-- =====================================================================
-- Corrigir o texto de um apontamento direto no relatório da visita.
--
-- ANTES:  para corrigir uma palavra num apontamento, o gestor clicava
--         em "Corrigir esta inspeção", depois em "Corrigir os
--         apontamentos" (que reabre a visita), ia para a tela de campo,
--         achava o apontamento, corrigia e encerrava a visita de novo.
--         Cinco passos para trocar uma palavra.
-- DEPOIS: no relatório (RIC), cada apontamento ganha "Editar texto"
--         para gestor e admin. Título e descrição mudam na hora, sem
--         reabrir a visita. Continua valendo o que vale para a correção
--         do cabeçalho: motivo obrigatório, linha no histórico de
--         correções e a revisão do relatório sobe. O código RIC não
--         muda.
-- MOTIVO: pedido do Leonardo em 01/12/2026 ("preciso poder editar o
--         texto das inspeções"), escolhido como atalho no relatório.
--
-- SÓ O TEXTO. Classificação, gravidade, prazo e fotos continuam pela
-- tela de campo: mudá-los altera o tratamento da NC, não só a redação.
--
-- POR QUE SÓ GESTOR E ADMIN. Mesma regra de corrigir_visita (decisão
-- de 27/11/2026): documento já entregue ao cliente só muda por quem
-- responde por ele.
--
-- Depende de supabase/corrigir-inspecao-de-campo.sql (eh_gestao,
-- inspecao_visitas_alteracoes) e de
-- supabase/visitas-e-relatorios-emitidos.sql (revisar_relatorio).
-- Não apaga nada. Pode rodar mais de uma vez.
-- =====================================================================

-- ---------- 0. Pré-requisitos ------------------------------------------
do $$
begin
  if to_regclass('public.inspecao_visitas_alteracoes') is null
     or to_regprocedure('public.eh_gestao()') is null then
    raise exception 'Rode antes supabase/corrigir-inspecao-de-campo.sql.';
  end if;
end
$$;


-- ---------- 1. Novo tipo de linha no histórico -------------------------
alter table public.inspecao_visitas_alteracoes
  drop constraint if exists inspecao_visitas_alteracoes_acao;
alter table public.inspecao_visitas_alteracoes
  add constraint inspecao_visitas_alteracoes_acao
  check (acao in ('reabertura', 'cabecalho', 'reencerramento', 'apontamento'));


-- ---------- 2. A correção ----------------------------------------------
create or replace function public.corrigir_texto_apontamento(
  p_nc        uuid,
  p_titulo    text,
  p_descricao text,
  p_motivo    text
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_nc      public.nao_conformidades%rowtype;
  v_empresa uuid;
  v_titulo  text := nullif(btrim(coalesce(p_titulo, '')), '');
  v_desc    text := btrim(coalesce(p_descricao, ''));
  v_mudou   text[] := '{}';
  v_nome    text;
  v_rel     public.relatorios_emitidos;
  v_revisao integer;
begin
  select * into v_nc from public.nao_conformidades where id = p_nc for update;
  if not found or v_nc.visita_id is null then
    raise exception 'Apontamento não encontrado nesta visita.';
  end if;

  select empresa_id into v_empresa from public.inspecao_visitas where id = v_nc.visita_id;
  if not public.pode_gerir_inspecoes(v_empresa) then
    raise exception 'Sem permissão para esta visita.';
  end if;
  if not public.eh_gestao() then
    raise exception 'Só gestor ou admin corrige relatório de inspeção.';
  end if;
  if length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Diga o motivo da correção.';
  end if;
  if v_desc = '' then
    raise exception 'A descrição do apontamento não pode ficar vazia.';
  end if;

  if v_titulo is distinct from v_nc.titulo then
    v_mudou := array_append(v_mudou, 'título');
  end if;
  if v_desc is distinct from v_nc.descricao then
    v_mudou := array_append(v_mudou, 'descrição');
  end if;

  /* Salvou sem mudar nada: não sobe revisão nem registra correção. */
  if coalesce(array_length(v_mudou, 1), 0) = 0 then
    return;
  end if;

  update public.nao_conformidades
     set titulo = v_titulo,
         descricao = v_desc
   where id = p_nc;

  select nome into v_nome from public.profiles where id = auth.uid();

  select * into v_rel
    from public.relatorios_emitidos
   where visita_id = v_nc.visita_id
   order by emitido_em desc
   limit 1;

  if found then
    v_rel := public.revisar_relatorio(v_rel.id, null);
    v_revisao := v_rel.revisao;
  end if;

  insert into public.inspecao_visitas_alteracoes
    (visita_id, acao, motivo, campos, revisao, por, por_nome)
  values
    (v_nc.visita_id, 'apontamento', btrim(p_motivo),
     coalesce(v_nc.codigo || ': ', '') || array_to_string(v_mudou, ', '),
     v_revisao, auth.uid(), v_nome);
end;
$fn$;

revoke all on function public.corrigir_texto_apontamento(uuid, text, text, text) from public, anon;
grant execute on function public.corrigir_texto_apontamento(uuid, text, text, text) to authenticated;


-- ---------- Conferência -------------------------------------------------
-- As duas colunas têm de vir verdadeiras.
select
  to_regprocedure('public.corrigir_texto_apontamento(uuid, text, text, text)') is not null as funcao,
  (select position('apontamento' in pg_get_constraintdef(c.oid)) > 0
     from pg_constraint c
    where c.conname = 'inspecao_visitas_alteracoes_acao')                              as historico_aceita;
