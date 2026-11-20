import { describe, it, expect } from 'vitest';
import { initialOperation, transition } from '../lib/operation';
import { prepareAIAction, operationSummary } from '../lib/aero-ai-domain';
describe('Aero AI shares coordinator safety rules', () => {
  it('prepares a pause without executing before confirmation', () => {
    const state = initialOperation();
    const proposal = prepareAIAction(state, { kind: 'pause_agent', id: null });
    expect(state.active).toBe(true);
    expect(transition(state, proposal.action).active).toBe(false);
  });
  it('rejects mission actions for an unknown order', () => {
    expect(() => prepareAIAction(initialOperation(), { kind: 'pause_mission', id: 'AF9999' })).toThrow();
  });
  it('reports available drones from the current state instead of old context', () => {
    const state = transition(initialOperation(), { kind: 'create', restaurant: 'Restaurante teste', destination: 'Destino teste', weight: 3.2, legs: [2,3,2] });
    expect(operationSummary(state).available).toBe(5);
    const dispatched = transition(state, { kind: 'ready', id: 'AF1001' });
    expect(operationSummary(dispatched).available).toBe(4);
    expect(dispatched.orders[0]?.drone).toBe('D04');
  });
  it('reevaluation cannot dispatch when coordinator is paused', () => {
    let state = transition(initialOperation(), { kind: 'toggle' });
    state = transition(state, { kind: 'create', restaurant: 'Teste', destination: 'Teste', weight: 1, legs: [1,1,1] });
    state = transition(state, { kind: 'ready', id: 'AF1001' });
    const proposal = prepareAIAction(state, { kind: 'reevaluate', id: null });
    expect(transition(state, proposal.action).orders[0]?.status).toBe('Aguardando drone');
  });
});