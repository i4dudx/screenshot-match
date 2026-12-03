<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application architecture
- Keep deterministic operation transitions in a pure domain engine called only by authenticated server functions for writes; this separates safety logic from presentation and permits concrete tests.
- Store each account's isolated test operation with version-checked atomic writes and an event/decision history; this avoids conflicting fleet assignments and private-data leakage.
- The 3D simulation (aerofood.vercel.app) is embedded read-only on /simulacaoas a demonstration only — the user confirmed it will never have an API, so do not plan data sync; drone events are manual inputs, except the opt-in "Demonstração ao vivo" mode (`src/lib/demo.ts`), which generates fictitious events client-side while the Central is open. Signed-in users write through the authenticated `changeOperation` engine; visitors without login run the same pure `transition` engine in browser memory only (nothing is persisted), so the demo works on any host.
- Orders from the commercial ordering platform (henriqueechb/screenshot-perfect) enter only through the bearer-protected server routes `/api/integracao/pedidos` (create, idempotent by `externalId`) and `/api/integracao/pedidos/:externalId` (status), and go through the same `transition` engine with conflict retries; see INTEGRACAO.md.
- Aero AI is hidden in the UI (`AERO_AI_ENABLED = false` in src/components/aerofood.tsx) because the presentation runs on Vercel, where Lovable's AI gateway is unavailable; /aero-ai routes fall back to the Central. Flip the flag to restore it.
- Login UI is hidden (`LOGIN_ENABLED = false`) for the Vercel presentation, so the Central always runs in visitor demo mode; flip the flag to restore the Entrar button and account sign-in.
- Compose Aero AI with AI Elements and authenticated per-account threads; dedicated thread URLs restore history, while the Central drawer derives its thread from route search to preserve the dashboard.
- Resolve brand asset pointers through the shared assetUrl helper using the verified public Lovable asset origin; relative infrastructure paths return 404 on external hosts such as Vercel.
