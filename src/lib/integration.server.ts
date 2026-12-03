// Entrada de pedidos vindos da plataforma comercial (plataforma do Henrique).
// Os pedidos entram no mesmo motor determinístico usado pela Central e pelo Aero AI.
import { z } from "zod";
import { initialOperation, orderProgress, type Operation } from "./operation";

export const externalOrderSchema = z.object({
  externalId: z.string().trim().min(1).max(64),
  restaurant: z.string().trim().min(1).max(100),
  destination: z.string().trim().min(1).max(100),
  weightKg: z.number().positive(),
  legs: z.array(z.number().positive().max(20)).length(3).optional(),
  customer: z.string().trim().max(100).optional(),
  source: z.string().trim().min(1).max(60).optional(),
});
export type ExternalOrder = z.infer<typeof externalOrderSchema>;

// Distâncias usadas quando a plataforma não informa o trajeto (base → restaurante → destino → base).
export const DEFAULT_LEGS = [1, 1, 1];
const MAX_ATTEMPTS = 4;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function authorize(request: Request): Promise<{ userId: string } | Response> {
  const key = process.env["AEROFOOD_INTEGRATION_KEY"];
  const userId = process.env["AEROFOOD_INTEGRATION_USER_ID"];
  if (!key || !userId) return json({ error: "Integração não configurada no AeroFood." }, 503);
  const token = /^Bearer\s+(\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return json({ error: "Chave de integração ausente." }, 401);
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (v: string) => createHash("sha256").update(v, "utf8").digest();
  if (!timingSafeEqual(digest(token), digest(key)))
    return json({ error: "Chave de integração inválida." }, 401);
  return { userId };
}

async function loadOperation(userId: string): Promise<{ state: Operation; version: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("operations")
    .select("state,version")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Não foi possível consultar a operação.");
  return data
    ? { state: data.state as unknown as Operation, version: data.version }
    : { state: initialOperation(), version: 0 };
}

export async function handleExternalOrder(request: Request): Promise<Response> {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Corpo da requisição deve ser JSON." }, 400);
  }
  const parsed = externalOrderSchema.safeParse(body);
  if (!parsed.success)
    return json(
      {
        error: "Dados do pedido inválidos.",
        issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      },
      400,
    );
  const input = parsed.data;
  if (input.weightKg > 4.5)
    return json(
      {
        error: `Pedido de ${input.weightKg.toLocaleString("pt-BR")} kg excede a capacidade máxima dos drones (4,5 kg).`,
      },
      422,
    );

  const { writeOperation, OperationConflictError } = await import("./operation-write.server");
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const current = await loadOperation(auth.userId);
    const existing = current.state.orders.find((o) => o.externalId === input.externalId);
    if (existing) return json({ created: false, order: orderProgress(existing) });
    try {
      const result = await writeOperation(auth.userId, current.version, {
        kind: "create",
        restaurant: input.restaurant,
        destination: input.destination,
        weight: Math.round(input.weightKg * 100) / 100,
        legs: input.legs ?? DEFAULT_LEGS,
        externalId: input.externalId,
        source: input.source ?? "Plataforma comercial",
        ...(input.customer ? { customer: input.customer } : {}),
      });
      const order = result.state.orders.find((o) => o.externalId === input.externalId);
      return json({ created: true, order: order ? orderProgress(order) : null }, 201);
    } catch (e) {
      if (e instanceof OperationConflictError && attempt < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 150 * attempt));
        continue;
      }
      if (e instanceof OperationConflictError)
        return json({ error: "Operação ocupada. Tente novamente." }, 409);
      return json({ error: e instanceof Error ? e.message : "Pedido recusado pelo agente." }, 422);
    }
  }
  return json({ error: "Operação ocupada. Tente novamente." }, 409);
}

export async function handleExternalOrderStatus(
  request: Request,
  externalId: string,
): Promise<Response> {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;
  const { state } = await loadOperation(auth.userId);
  const order = state.orders.find((o) => o.externalId === externalId);
  if (!order) return json({ error: "Pedido não encontrado no agente." }, 404);
  return json({ order: orderProgress(order), agentActive: state.active });
}
