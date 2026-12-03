import { createFileRoute } from "@tanstack/react-router";
import { handleExternalOrder } from "@/lib/integration.server";
export const Route = createFileRoute("/api/integracao/pedidos")({
  server: { handlers: { POST: ({ request }) => handleExternalOrder(request) } },
});
