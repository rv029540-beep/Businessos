# Supabase setup

1. Configure the Email provider and create or invite each app user in Supabase Auth.
2. Apply all migrations in order, including `migrations/20261222181000_app_data_admin_write.sql`.
3. Create the three organization rows in `public.organizations`.
4. Add each Auth user ID to `public.organization_members`, assigning `admin` to users who may modify organization data and `member` to read-only users. A user can belong to more than one organization.
5. Copy `.env.example` to `.env` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
6. Build and serve the app. Sign in with a Supabase Auth account; the app reports connected only after it can load the user's organization membership and that organization's `app_data` rows.

Row-level security allows organization members to read organization data, while only `admin` members can create, update, or delete it. Organization creation and membership assignment are intentionally admin-managed in the Supabase SQL Editor; users cannot add themselves to an organization. The publishable key is visible in the browser by design and is not a secret; never use a service-role/secret key in a client build or in the public environment variables.
