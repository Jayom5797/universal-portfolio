-- Prism AI: résumés are a new upload kind, and each portfolio keeps its own conversation.
alter table public.assets drop constraint if exists assets_kind_check;
alter table public.assets add constraint assets_kind_check check (kind in ('model', 'document', 'image', 'resume'));

create table public.ai_conversations (
  portfolio_id uuid primary key references public.portfolios (id) on delete cascade,
  owner_id text not null default auth.uid(),
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create index ai_conversations_owner_id_idx on public.ai_conversations (owner_id);
alter table public.ai_conversations enable row level security;
create policy "ai_conv_own_select" on public.ai_conversations for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "ai_conv_own_insert" on public.ai_conversations for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.portfolios p where p.id = portfolio_id and p.owner_id = (select auth.uid()))
  );
create policy "ai_conv_own_update" on public.ai_conversations for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "ai_conv_own_delete" on public.ai_conversations for delete to authenticated
  using ((select auth.uid()) = owner_id);
grant select, insert, update, delete on public.ai_conversations to authenticated;
