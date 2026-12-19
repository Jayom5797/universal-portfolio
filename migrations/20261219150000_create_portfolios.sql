-- Portfolios: owner-only drafts. Published snapshots live in a separate table
-- so the draft column is never readable by anyone but the owner.
create table public.portfolios (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  title text not null default '' check (char_length(title) <= 120),
  draft jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index portfolios_owner_id_idx on public.portfolios (owner_id);
alter table public.portfolios enable row level security;
create policy "portfolios_own_select" on public.portfolios for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "portfolios_own_insert" on public.portfolios for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "portfolios_own_update" on public.portfolios for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "portfolios_own_delete" on public.portfolios for delete to authenticated
  using ((select auth.uid()) = owner_id);
grant select, insert, update, delete on public.portfolios to authenticated;

-- Published snapshots: an explicit copy made by the owner on publish.
-- Anyone may read them; only the owner may create, replace or remove them.
create table public.published_portfolios (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  portfolio_id uuid not null unique references public.portfolios (id) on delete cascade,
  owner_id text not null default auth.uid(),
  snapshot jsonb not null,
  published_at timestamptz not null default now()
);
create index published_portfolios_owner_id_idx on public.published_portfolios (owner_id);
alter table public.published_portfolios enable row level security;
create policy "published_public_select" on public.published_portfolios for select to anon, authenticated
  using (true);
create policy "published_own_insert" on public.published_portfolios for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.portfolios p
      where p.id = portfolio_id and p.slug = published_portfolios.slug and p.owner_id = (select auth.uid())
    )
  );
create policy "published_own_update" on public.published_portfolios for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "published_own_delete" on public.published_portfolios for delete to authenticated
  using ((select auth.uid()) = owner_id);
grant select on public.published_portfolios to anon;
grant select, insert, update, delete on public.published_portfolios to authenticated;

-- Assets: metadata for files the server validated and stored in S3.
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default auth.uid(),
  s3_key text not null unique,
  kind text not null check (kind in ('model', 'document', 'image')),
  mime text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  file_name text not null check (char_length(file_name) <= 200),
  created_at timestamptz not null default now()
);
create index assets_owner_id_idx on public.assets (owner_id);
alter table public.assets enable row level security;
create policy "assets_own_select" on public.assets for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "assets_own_insert" on public.assets for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "assets_own_delete" on public.assets for delete to authenticated
  using ((select auth.uid()) = owner_id);
grant select, insert, delete on public.assets to authenticated;
