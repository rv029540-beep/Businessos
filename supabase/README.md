# Supabase setup

1. Configure the Email provider and create or invite each app user in Supabase Auth.
2. Apply `migrations/20261218000000_app_data.sql` in the Supabase SQL Editor or with the Supabase CLI.
3. Create the three organization rows in `public.organizations`.
4. Add each of the five Auth user IDs to `public.organization_members`, assigning the intended organization ID and role. A user can belong to more than one organization.
5. Copy `.env.example` to `.env` and set the project's URL and publishable key locally.
6. Build and serve the app. Sign in with a Supabase Auth account; the app reports connected only after it can load the user's organization membership and that organization's `app_data` rows.

The migration restricts organization data to members with row-level security. Organization creation and membership assignment are intentionally admin-managed in the Supabase SQL Editor; users cannot add themselves to an organization. Do not put a Supabase secret/service-role key in the browser or in `.env` used for a client build.
