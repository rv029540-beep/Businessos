create table if not exists public.organizations (
    id uuid primary key default gen_random_uuid(),
    name text not null unique,
    created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
    organization_id uuid not null references public.organizations (id) on delete cascade,
    user_id uuid not null references auth.users (id) on delete cascade,
    role text not null default 'member' check (role in ('admin', 'member')),
    created_at timestamptz not null default now(),
    primary key (organization_id, user_id)
);

create table if not exists public.app_data (
    organization_id uuid not null references public.organizations (id) on delete cascade,
    key text not null,
    value jsonb not null,
    updated_at timestamptz not null default now(),
    primary key (organization_id, key)
);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.app_data enable row level security;

revoke all on table public.organizations, public.organization_members, public.app_data from anon, public;
grant select on table public.organizations, public.organization_members to authenticated;
grant select, insert, update, delete on table public.app_data to authenticated;

drop policy if exists "Members can read their organizations" on public.organizations;
create policy "Members can read their organizations"
    on public.organizations
    for select
    to authenticated
    using (
        exists (
            select 1
            from public.organization_members as membership
            where membership.organization_id = organizations.id
              and membership.user_id = auth.uid()
        )
    );

drop policy if exists "Users can read their own memberships" on public.organization_members;
create policy "Users can read their own memberships"
    on public.organization_members
    for select
    to authenticated
    using (user_id = auth.uid());

drop policy if exists "Members can manage organization data" on public.app_data;
create policy "Members can manage organization data"
    on public.app_data
    for all
    to authenticated
    using (
        exists (
            select 1
            from public.organization_members as membership
            where membership.organization_id = app_data.organization_id
              and membership.user_id = auth.uid()
        )
    )
    with check (
        exists (
            select 1
            from public.organization_members as membership
            where membership.organization_id = app_data.organization_id
              and membership.user_id = auth.uid()
        )
    );
