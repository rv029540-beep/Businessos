drop policy if exists "Members can manage organization data" on public.app_data;
drop policy if exists "Members can read organization data" on public.app_data;
drop policy if exists "Admins can manage organization data" on public.app_data;

create policy "Members can read organization data"
    on public.app_data
    for select
    to authenticated
    using (
        exists (
            select 1
            from public.organization_members as membership
            where membership.organization_id = app_data.organization_id
              and membership.user_id = auth.uid()
        )
    );

create policy "Admins can manage organization data"
    on public.app_data
    for all
    to authenticated
    using (
        exists (
            select 1
            from public.organization_members as membership
            where membership.organization_id = app_data.organization_id
              and membership.user_id = auth.uid()
              and membership.role = 'admin'
        )
    )
    with check (
        exists (
            select 1
            from public.organization_members as membership
            where membership.organization_id = app_data.organization_id
              and membership.user_id = auth.uid()
              and membership.role = 'admin'
        )
    );
