# CareerPilot accounts

Create a Supabase Free project and run [001_accounts.sql](001_accounts.sql) in its SQL Editor. The Cloudflare, Vercel, Netlify or GitHub Pages site can be served independently. Project availability is subject to the host's free-tier quotas and idle-project rules.

In Authentication → URL Configuration, set Site URL to the published site. Add the exact public app URL and its password recovery URL (the same path followed by `?cp-auth=recovery`) to the redirect allowlist. Include any deployment subdirectory. Keep signup email confirmation enabled. Test a signup and a recovery link using the same browser in which each request started. For public multi-user email signups and resets, configure a sender in Authentication → Email → SMTP Settings. The Supabase default mail service restricts recipients and rate limits.

Set `supabaseUrl` and the browser-safe publishable key in [config.mjs](../docs/config.mjs). Restrict the page CSP `connect-src` to the configured project origin or Supabase hosted project domains. The browser validates the key as publishable or legacy anon before configuring sign-in. Keep database passwords, service keys, secret keys and Google OAuth client secrets in the provider dashboard.

To enable Google sign-in, configure a Google Web OAuth client using the exact callback URL shown in Supabase Authentication → Providers → Google. Save its client ID and secret in that dashboard, enable the provider, and set `googleSignIn: true` in the public app configuration. Deploy the updated configuration.

To grant administration rights, find the owner's confirmed account in Authentication → Users and copy its UUID. In the SQL Editor, run the following statement with that UUID.

```sql
insert into public.careerpilot_admins (user_id)
values ('REPLACE_WITH_YOUR_CONFIRMED_USER_UUID'::uuid);
```

Sign back in to see **Member dashboard**. It lists the email and signup/sign-in dates for each member. The tracker summary counts saved records and records at the applied, interview, offer or rejected stage. The client has no grant to view another member's answers, drafts or workspace. Authentication credentials stay in Supabase Auth.

A guest workspace lasts for the tab's browser session. Signed-in workspaces sync as a private JSON document with optimistic revision checks. If another tab saves a newer revision, reload before editing again. Signing in does not import a guest's workspace automatically, which keeps shared-browser sessions separate.

The vendored Supabase Auth browser client is `@supabase/auth-js@2.99.3` (MIT), bundled with `tslib`. See the corresponding files in `docs/vendor/`. The official client handles PKCE, session persistence and token refresh.

## Database integration test

Use a throwaway PostgreSQL database with the Supabase Auth schema and the CareerPilot migration applied. The harness under `tests/account-db-check.mjs` can also run locally against PGlite, creating test-only roles and auth fixtures in memory. Set `CAREERPILOT_PGLITE` to the absolute path of an installed PGlite ES module before running `node tests/account-db-check.mjs`. It checks two-user isolation, anonymous access, restricted administration and stale writes.

### Welcome screen checks

For this GitHub Pages deployment, allow both paths because the branch build serves the app below /docs/ and the Actions build can serve it at the project root.

- https://mindflayer1705.github.io/CareerPilot-AI/
- https://mindflayer1705.github.io/CareerPilot-AI/?cp-auth=recovery
- https://mindflayer1705.github.io/CareerPilot-AI/docs/
- https://mindflayer1705.github.io/CareerPilot-AI/docs/?cp-auth=recovery

After enabling providers, create a test account with a display name, confirm the email in the same browser and check the first greeting. Reload to verify the greeting stays dismissed. Sign out and back in to verify the returning greeting. Repeat with Google. The app saves a greeting counter in user metadata and locally by user ID for presentation only. A guest name and greeting counter stay in the tab. Guest and signed-in application records stay separate.
