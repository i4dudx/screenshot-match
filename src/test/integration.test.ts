import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialOperation, orderProgress, transition, type Operation } from "../lib/operation";

const db = vi.hoisted(() => ({
  row: null as null | { state: unknown; version: number },
  conflicts: 0,
}));
vi.mock("@/integrations/supabase/client.server", () => {
  const from = () => {
    let pending:
      | { kind: "select" }
      | { kind: "update" | "insert"; payload: { state: unknown; version: number } } = {
      kind: "select",
    };
    const finish = async () => {
      if (pending.kind === "select") return { data: db.row, error: null };
      if (db.conflicts > 0) {
        db.conflicts--;
        return { data: null, error: { message: "conflict" } };
      }
      db.row = { state: pending.payload.state, version: pending.payload.version };
      return { data: { version: db.row.version }, error: null };
    };
    const chain = {
      select: () => chain,
      eq: () => chain,
      update: (payload: { state: unknown; version: number }) => {
        pending = { kind: "update", payload };
        return chain;
      },
      insert: (payload: { state: unknown; version: number }) => {
        pending = { kind: "insert", payload };
        return chain;
      },
      maybeSingle: finish,
      single: finish,
    };
    return chain;
  };
  return { supabaseAdmin: { from } };
});

const post = (body: unknown, key = "chave-teste") =>
  new Request("https://aerofood.test/api/integracao/pedidos", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const pedido = {
  externalId: "AF-123456",
  restaurant: "Burger Lab",
  destination: "Marco Zero",
  weightKg: 1.2,
  legs: [0.4, 0.5, 0.1],
  customer: "Maria",
};

describe("motor: pedidos externos", () => {
  it("guarda origem e não aceita o mesmo pedido externo duas vezes", () => {
    const s = transition(initialOperation(), {
      kind: "create",
      restaurant: "X",
      destination: "Y",
      weight: 1,
      legs: [1, 1, 1],
      externalId: "E1",
      source: "Plataforma",
    });
    expect(s.orders[0]).toMatchObject({
      externalId: "E1",
      source: "Plataforma",
      status: "Em preparação",
    });
    expect(() =>
      transition(s, {
        kind: "create",
        restaurant: "X",
        destination: "Y",
        weight: 1,
        legs: [1, 1, 1],
        externalId: "E1",
      }),
    ).toThrow("já registrado");
  });
  it("descreve o progresso do pedido para a plataforma", () => {
    let s = transition(initialOperation(), {
      kind: "create",
      restaurant: "X",
      destination: "Y",
      weight: 1,
      legs: [1, 1, 1],
      externalId: "E1",
    });
    s = transition(s, { kind: "ready", id: "AF1001" });
    expect(orderProgress(s.orders[0]!)).toMatchObject({
      status: "Em missão",
      drone: "D01",
      label: "Drone a caminho do restaurante",
    });
  });
});

describe("endpoint de integração", () => {
  beforeEach(() => {
    db.row = null;
    db.conflicts = 0;
    vi.stubEnv("AEROFOOD_INTEGRATION_KEY", "chave-teste");
    vi.stubEnv("AEROFOOD_INTEGRATION_USER_ID", "operador");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("recusa chave inválida", async () => {
    const { handleExternalOrder } = await import("../lib/integration.server");
    expect((await handleExternalOrder(post(pedido, "errada"))).status).toBe(401);
  });
  it("cria o pedido, e um reenvio não duplica", async () => {
    const { handleExternalOrder, handleExternalOrderStatus } =
      await import("../lib/integration.server");
    const first = await handleExternalOrder(post(pedido));
    expect(first.status).toBe(201);
    expect((await first.json()).order).toMatchObject({
      orderId: "AF1001",
      externalId: "AF-123456",
    });
    const again = await handleExternalOrder(post(pedido));
    expect(again.status).toBe(200);
    expect((db.row!.state as Operation).orders).toHaveLength(1);
    const status = await handleExternalOrderStatus(
      new Request("https://aerofood.test", { headers: { authorization: "Bearer chave-teste" } }),
      "AF-123456",
    );
    expect((await status.json()).order.label).toBe("Aguardando o restaurante confirmar o preparo");
  });
  it("tenta de novo quando a operação muda ao mesmo tempo", async () => {
    db.conflicts = 2;
    const { handleExternalOrder } = await import("../lib/integration.server");
    expect((await handleExternalOrder(post(pedido))).status).toBe(201);
  });
  it("recusa peso acima da capacidade dos drones", async () => {
    const { handleExternalOrder } = await import("../lib/integration.server");
    expect((await handleExternalOrder(post({ ...pedido, weightKg: 5 }))).status).toBe(422);
  });
});
