import { describe, expect, it } from "vitest";
import { nextDemoAction, DEMO_SOURCE } from "../lib/demo";
import { initialOperation, transition } from "../lib/operation";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("demonstração ao vivo", () => {
  it("roda centenas de eventos sem violar as regras do motor", () => {
    for (const seed of [1, 7, 42, 99]) {
      const rand = seeded(seed);
      let s = initialOperation();
      let failures = 0;
      for (let i = 0; i < 400; i++) {
        const action = nextDemoAction(s, rand, i);
        if (!action) continue;
        try {
          s = transition(s, action);
        } catch {
          failures++;
        }
      }
      expect(failures).toBe(0);
      expect(s.orders.filter((o) => o.status === "Entregue").length).toBeGreaterThan(10);
      expect(s.drones.every((d) => d.battery >= 20)).toBe(true);
      expect(new Set(s.drones.filter((d) => d.mission).map((d) => d.mission)).size).toBe(
        s.drones.filter((d) => d.mission).length,
      );
      expect(s.orders.every((o) => o.source === DEMO_SOURCE)).toBe(true);
    }
  });
  it("começa criando pedidos numa operação vazia", () => {
    expect(nextDemoAction(initialOperation(), () => 0.5)?.kind).toBe("create");
  });
});
