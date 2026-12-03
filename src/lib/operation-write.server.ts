import { initialOperation, transition, type Operation, type Action } from './operation';
export class OperationConflictError extends Error {}
export async function writeOperation(userId: string, version: number, action: Action, audit?: string): Promise<{ state: Operation; version: number }> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const existing = await supabaseAdmin.from('operations').select('state,version').eq('user_id', userId).maybeSingle();
  if (existing.error) throw new Error('Não foi possível consultar a operação.');
  if ((existing.data?.version ?? 0) !== version) throw new OperationConflictError('A operação mudou. Atualize e confirme novamente.');
  const state = transition(existing.data ? existing.data.state as unknown as Operation : initialOperation(), action);
  if (audit) state.decisions.unshift({ id: crypto.randomUUID(), time: new Date().toISOString(), title: 'Ação administrativa confirmada no Aero AI', detail: audit, type: 'info' });
  const payload = { state: JSON.parse(JSON.stringify(state)), version: version + 1, updated_at: new Date().toISOString() };
  const result = existing.data ? await supabaseAdmin.from('operations').update(payload).eq('user_id', userId).eq('version', version).select('version').maybeSingle() : await supabaseAdmin.from('operations').insert({ ...payload, user_id: userId }).select('version').single();
  if (result.error || !result.data) throw new OperationConflictError('Outra ação alterou a operação. Atualize e tente novamente.');
  return { state, version: result.data.version };
}