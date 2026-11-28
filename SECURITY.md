# Security

- **Reporting:** open a private security advisory on the repository, or email the maintainers. Do not file public issues for vulnerabilities.
- **Keys:** the browser only ever holds the Supabase *anon* key. AI provider keys live in server environment variables read by `api/ai.ts`; never prefix them with `VITE_`. The Supabase service-role key is not used by this app.
- **AI output is untrusted:** `api/_lib/ai.ts` parses replies as JSON, validates every field, and rejects any reply containing a rupee amount that is not in the farmer's own quote data. Prices are computed by arithmetic from the vendor's rate card, never by a model.
- **Data access:** workspace tables are protected by Row Level Security (`is_member`, `is_provider`). A farmer's request token is the only credential for that request and is not readable by providers.
- **Known gaps:** see `AUDIT.md` (file uploads, document storage, payment webhooks, inspector role and admin role are not implemented yet).
