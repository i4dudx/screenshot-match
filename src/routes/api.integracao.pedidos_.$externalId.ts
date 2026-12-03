import { createFileRoute } from "@tanstack/react-router";
import { handleExternalOrderStatus } from "@/lib/integration.server";
export const Route = createFileRoute("/api/integracao/pedidos_/$externalId")({
  server: {
    handlers: {
      GET: ({ request, params }) => handleExternalOrderStatus(request, params.externalId),
    },
  },
});
