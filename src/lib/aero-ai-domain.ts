import { initialOperation, transition, type Operation, type Action } from './operation';
export type AllowedAIAction = { kind: 'pause_agent' | 'resume_agent' | 'pause_mission' | 'resolve_mission' | 'ready_order' | 'reevaluate'; id: string | null };
export function prepareAIAction(state: Operation, input: AllowedAIAction): { action: Action; impact: string } {
  if (input.kind === 'pause_agent' || input.kind === 'resume_agent') {
    const desired = input.kind === 'resume_agent';
    if (state.active === desired) throw new Error(desired ? 'Agente já está ativo.' : 'Agente já está pausado.');
    return { action: { kind: 'toggle' }, impact: desired ? 'Retoma a avaliação da fila e pode despachar pedidos prontos.' : 'Impede novos despachos. Missões em curso não são interrompidas.' };
  }
  if (input.kind === 'reevaluate') return { action: { kind: 'reevaluate' }, impact: 'Reavalia a fila pelas mesmas regras de carga, bateria e disponibilidade; pode iniciar missões de teste.' };
  const id = input.id?.replace(/^#/, '').toUpperCase();
  const order = state.orders.find(o => o.id === id);
  if (!order) throw new Error('Pedido não encontrado nesta operação.');
  const kind = input.kind === 'pause_mission' ? 'incident' : input.kind === 'resolve_mission' ? 'resolve' : 'ready';
  const action: Action = { kind, id: order.id };
  transition(state, action);
  return { action, impact: kind === 'incident' ? `Suspende ${order.id}; bloqueia avanço e mantém o drone reservado. Intervenção humana necessária.` : kind === 'resolve' ? `Retoma ${order.id} após sua confirmação de condições seguras.` : `Confirma preparo de ${order.id}; pode despachar um drone apto.` };
}
export function operationSummary(state: Operation = initialOperation()) {
  return { source: 'Operação de teste manual; sem telemetria externa', available: state.drones.filter(d => d.status === 'Disponível').length, activeMissions: state.drones.filter(d => d.mission).length, waiting: state.orders.filter(o => o.status === 'Aguardando drone').length, completed: state.orders.filter(o => o.status === 'Entregue').length, incidents: state.orders.filter(o => o.paused).length, averageBattery: state.drones.reduce((n,d) => n+d.battery,0)/state.drones.length, unavailableMetrics: ['Duração real de entrega', 'Desempenho real por drone', 'Causas reais de atraso', 'Demanda real por horário'] };
}