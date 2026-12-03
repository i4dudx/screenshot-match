// Modo demonstração ao vivo: escolhe o próximo evento fictício da operação.
// Todos os eventos passam pelo mesmo motor (`transition`), então regras de carga,
// bateria, fila e ocorrências continuam valendo.
import type { Action, Operation } from "./operation";

export const DEMO_SOURCE = "Plataforma AeroFood · demo";

// Restaurantes e marcos reais do Recife Antigo, os mesmos da cena 3D.
// Distâncias aproximadas a partir da base (Marco Zero), em km.
const restaurants = [
  { name: 'Venda Bom Jesus', km: 0.6 },
  { name: 'Bar Teatro Mamulengo', km: 0.9 },
  { name: 'Bodega do Véio', km: 1.1 },
  { name: 'Armazém Rio Branco', km: 0.5 },
  { name: 'Restaurante Leite', km: 1.6 },
  { name: 'São Pedro Restaurante', km: 1.3 },
];
const destinations = [
  { name: 'Marco Zero', km: 0.2 },
  { name: 'Torre Malakoff', km: 0.6 },
  { name: 'Paço do Frevo', km: 0.4 },
  { name: 'Praça do Arsenal', km: 0.5 },
];
const customers = [
  "Ana",
  "Bruno",
  "Carla",
  "Diego",
  "Eduarda",
  "Felipe",
  "Gabi",
  "Heitor",
  "Iara",
  "João",
];

type Rand = () => number;
const pick = <T>(items: T[], rand: Rand): T => items[Math.floor(rand() * items.length)] as T;
const round1 = (n: number) => Math.max(0.1, Math.round(n * 10) / 10);

export function demoOrder(rand: Rand, seq: number): Extract<Action, { kind: "create" }> {
  const r = pick(restaurants, rand);
  const d = pick(destinations, rand);
  // Maioria cabe nos drones convencionais (2,5 kg); alguns pedem alta capacidade.
  const weight = rand() < 0.75 ? round1(0.4 + rand() * 2) : round1(2.6 + rand() * 1.8);
  return {
    kind: "create",
    restaurant: r.name,
    destination: d.name,
    weight,
    legs: [round1(r.km), round1(r.km + d.km), round1(d.km)],
    externalId: `DEMO-${Date.now().toString(36).toUpperCase()}-${seq}`,
    source: DEMO_SOURCE,
    customer: pick(customers, rand),
  };
}

const MAX_OPEN_ORDERS = 6;

export function nextDemoAction(state: Operation, rand: Rand = Math.random, seq = 0): Action | null {
  const open = state.orders.filter((o) => o.stage < 4 && !(o.status === "Entregue" && !o.drone));
  const options: { weight: number; action: Action }[] = [];

  const suspended = state.orders.find((o) => o.paused);
  if (suspended) options.push({ weight: 0.7, action: { kind: "resolve", id: suspended.id } });

  for (const o of state.orders) {
    if (o.drone && o.stage < 4 && !o.paused) {
      options.push({ weight: 3, action: { kind: "advance", id: o.id } });
      if (o.stage < 3 && !suspended)
        options.push({ weight: 0.2, action: { kind: "incident", id: o.id } });
    }
  }

  const preparing = state.orders.filter((o) => o.status === "Em preparação");
  const oldest = preparing[preparing.length - 1];
  if (oldest) options.push({ weight: 2, action: { kind: "ready", id: oldest.id } });

  if (state.drones.some((d) => d.status === "Carregando"))
    options.push({ weight: 1.5, action: { kind: "charge", minutes: 10 } });

  if (open.length < MAX_OPEN_ORDERS)
    options.push({ weight: open.length < 2 ? 4 : 1.5, action: demoOrder(rand, seq) });

  if (!options.length) return null;
  const total = options.reduce((n, o) => n + o.weight, 0);
  let roll = rand() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll <= 0) return option.action;
  }
  return options[options.length - 1]!.action;
}
