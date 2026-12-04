-- =====================================================================
-- JORNADA — página "Sua Jornada" do cliente (com chave liga/desliga)
-- Rode no Supabase (projeto "site") -> SQL Editor -> Run, DEPOIS de
-- supabase/jornada-clientes.sql. Pode rodar mais de uma vez.
--
-- ANTES:  só a equipe via a jornada (aba Estrelas → Jornada).
-- DEPOIS: o cliente ganha a página "Sua Jornada", com a jornada da
--         empresa ativa dele, na linguagem aprovada pelo Leonardo em
--         03/12/2026 (proposta visual "Sua Jornada").
--         * Nasce DESLIGADA: o cliente só vê quando o Leonardo ligar a
--           chave na aba Jornada (com justificativa, registrada).
--         * O cliente vê só a própria empresa; nunca outras empresas,
--           ranking nem a justificativa interna do responsável técnico.
--         * Grau que espera o RT aparece como "Em avaliação".
--         * A equipe pode ver a página como o cliente vê, a qualquer
--           momento, mesmo com a chave desligada.
-- MOTIVO: abrir a jornada ao cliente quando a gestão decidir.
--
-- Altera a função clientes_estrelas_pode_ver: ela passa a aceitar
-- também a leitura feita de dentro de jornada_cliente (marcação local da
-- transação 'app.jornada_interna'). Nada mais muda nela.
-- Não altera nem apaga nenhum dado existente.
-- =====================================================================


-- ---------- 0. Pré-requisito -------------------------------------------
do $$
begin
  if to_regprocedure('public.jornada_calcular(uuid)') is null then
    raise exception 'Rode antes supabase/jornada-clientes.sql.';
  end if;
end $$;


-- ---------- 1. Chave liga/desliga e registro ---------------------------
alter table public.jornada_configuracao
  add column if not exists visivel_cliente boolean not null default false;

create table if not exists public.jornada_eventos (
  id         bigserial primary key,
  tipo       text not null,
  detalhe    jsonb,
  motivo     text,
  autor_id   uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.jornada_eventos enable row level security;
drop policy if exists "Equipe ve eventos jornada" on public.jornada_eventos;
create policy "Equipe ve eventos jornada" on public.jornada_eventos
  for select to authenticated using (public.estrelas_eh_equipe());
grant select on public.jornada_eventos to authenticated;
revoke insert, update, delete on public.jornada_eventos from anon, authenticated;


-- ---------- 2. Leitura interna pela página do cliente ------------------
create or replace function public.clientes_estrelas_pode_ver()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.estrelas_eh_equipe()
      or session_user not in ('authenticator', 'anon', 'authenticated')
      or coalesce(current_setting('app.jornada_interna', true), '') = 'on';
$fn$;

revoke all on function public.clientes_estrelas_pode_ver() from public, anon;
grant execute on function public.clientes_estrelas_pode_ver() to authenticated;


-- ---------- 3. A página está disponível para quem chama? ---------------
create or replace function public.jornada_cliente_disponivel()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.estrelas_eh_equipe()
      or (coalesce((select c.visivel_cliente from public.jornada_configuracao c where c.id), false)
          and exists (select 1 from public.profiles p
                        join public.empresas e on e.id = p.empresa_id
                       where p.id = auth.uid() and p.perfil = 'cliente'
                         and coalesce(p.ativo, true) and not coalesce(e.interna, false)));
$fn$;

revoke all on function public.jornada_cliente_disponivel() from public, anon;
grant execute on function public.jornada_cliente_disponivel() to authenticated;


-- ---------- 4. A jornada na linguagem do cliente -----------------------
-- estado: conquistado | nao_se_aplica | renovar | a_conquistar | em_avaliacao
create or replace function public.jornada_cliente(p_empresa uuid default null)
returns table (
  empresa    text,
  grau       smallint,
  fase       smallint,
  fase_nome  text,
  pergunta   text,
  titulo     text,
  estado     text,
  detalhe    text,
  categoria  text
)
language plpgsql
volatile
security definer
set search_path = public
as $fn$
declare
  v_emp uuid;
begin
  if public.estrelas_eh_equipe() then
    v_emp := p_empresa;
    if v_emp is null then raise exception 'Informe a empresa.'; end if;
  else
    select p.empresa_id into v_emp
      from public.profiles p
     where p.id = auth.uid() and p.perfil = 'cliente' and coalesce(p.ativo, true);
    if v_emp is null then raise exception 'Acesso restrito.'; end if;
    if not coalesce((select c.visivel_cliente from public.jornada_configuracao c where c.id), false) then
      raise exception 'A Jornada ainda não está disponível.';
    end if;
  end if;

  if not exists (select 1 from public.empresas e where e.id = v_emp and not coalesce(e.interna, false)) then
    raise exception 'Empresa sem jornada.';
  end if;

  perform set_config('app.jornada_interna', 'on', true);

  return query
  select j.empresa, j.grau, j.fase, f.nome, f.pergunta, j.titulo,
         case
           when j.situacao = 'cumprido' then 'conquistado'
           when j.situacao = 'nao_aplicavel' then 'nao_se_aplica'
           when j.situacao = 'pendente_rt' then 'em_avaliacao'
           when j.origem = 'auto' and (
                  j.detalhe = 'Documento vencido'
               or (j.regra = 'doc_se_houver' and j.detalhe like '% de % documento(s) em dia')
               or (j.regra = 'sem_vencidos' and j.detalhe like '% documento(s) vencido(s)')
               or (j.regra = 'cert_90' and j.detalhe like '% em dia (%')
             ) then 'renovar'
           else 'a_conquistar'
         end,
         case
           when j.situacao = 'cumprido' and j.origem = 'rt' then
             'Validado pela Real Life'
             || case when j.valido_ate is not null then ' até ' || to_char(j.valido_ate, 'DD/MM/YYYY') else '' end
           when j.situacao = 'cumprido' and j.regra = 'cert_90' then j.detalhe
           when j.situacao = 'cumprido' and j.regra = 'parceria' then 'Parceria ativa pelo portal'
           when j.situacao = 'cumprido' and j.regra = 'epi' then 'Entregas registradas e CAs válidos'
           when j.situacao = 'cumprido' and j.regra = 'inspecoes' then 'Inspeções e não conformidades em dia'
           when j.situacao = 'cumprido' then 'Comprovado no portal'
           when j.situacao = 'nao_aplicavel' then 'Não se aplica à sua empresa'
           when j.situacao = 'pendente_rt' then 'A Real Life está conferindo as evidências'
           when j.origem = 'auto' and j.regra = 'cert_90' and j.detalhe like '% em dia (%' then
             j.detalhe || ' · meta de 90%'
           when j.origem = 'auto' and (j.detalhe = 'Documento vencido'
                or (j.regra = 'doc_se_houver' and j.detalhe like '% de % documento(s) em dia')
                or (j.regra = 'sem_vencidos' and j.detalhe like '% documento(s) vencido(s)')) then
             'Há documento vencido: renove para recuperar o grau'
           else 'Falta: ' || g.evidencia
         end,
         case when g.entrega ilike '%gilMed%' and g.entrega not ilike '%Real Life%'
              then 'Saúde Ocupacional' else 'Segurança do Trabalho' end
    from public.jornada_calcular(v_emp) j
    join public.jornada_graus g on g.grau = j.grau
    join public.jornada_fases f on f.fase = j.fase
   order by j.grau;

  perform set_config('app.jornada_interna', '', true);
end;
$fn$;

revoke all on function public.jornada_cliente(uuid) from public, anon;
grant execute on function public.jornada_cliente(uuid) to authenticated;


-- ---------- 5. Ligar / desligar para os clientes -----------------------
create or replace function public.jornada_definir_visibilidade(p_visivel boolean, p_motivo text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not public.clientes_estrelas_eh_decisor() then
    raise exception 'Somente o responsável técnico autorizado pode liberar a Jornada aos clientes.';
  end if;
  if p_motivo is null or char_length(btrim(p_motivo)) < 5 then
    raise exception 'Informe a justificativa (mínimo de 5 caracteres).';
  end if;
  update public.jornada_configuracao set visivel_cliente = coalesce(p_visivel, false) where id;
  insert into public.jornada_eventos (tipo, detalhe, motivo, autor_id)
  values ('visibilidade', jsonb_build_object('visivel_cliente', coalesce(p_visivel, false)),
          btrim(p_motivo), auth.uid());
end;
$fn$;

revoke all on function public.jornada_definir_visibilidade(boolean, text) from public, anon;
grant execute on function public.jornada_definir_visibilidade(boolean, text) to authenticated;


-- ---------- Conferência -------------------------------------------------
-- Deve mostrar visivel_cliente = false (a página nasce desligada).
select visivel_cliente from public.jornada_configuracao;
