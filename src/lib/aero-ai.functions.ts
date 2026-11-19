import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import type { Action } from './operation';
export const decideAIRequest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(input)).handler(async ({ context, data }) => {
  const role = await context.supabase.from('user_roles').select('id').eq('user_id', context.userId).eq('role', 'operation_admin').maybeSingle();
  if (role.error || !role.data) throw new Error('Sua conta não tem permissão administrativa para alterar a operação.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const claimed = await supabaseAdmin.from('ai_requests').update({ status: data.approve ? 'executing' : 'cancelled', result: data.approve ? null : 'Cancelado pelo administrador.' }).eq('id', data.id).eq('user_id', context.userId).eq('status', 'pending').select().maybeSingle();
  if (claimed.error || !claimed.data) throw new Error('Solicitação já respondida ou não encontrada.');
  if (!data.approve) return { result: 'Cancelado pelo administrador. Nenhuma alteração executada.' };
  const row = claimed.data;
  try {
    const { writeOperation } = await import('./operation-write.server');
    const changed = await writeOperation(context.userId, row.operation_version, row.action as Action, `Solicitação ${row.id} · conversa ${row.thread_id} · ${row.impact}`);
    const result = `Ação executada na operação de teste, versão ${changed.version}. ${row.impact}`;
    const saved = await supabaseAdmin.from('ai_requests').update({ status: 'executed', result }).eq('id', row.id).eq('user_id', context.userId);
    if (saved.error) throw new Error('Ação executada e registrada na operação, mas o recibo não pôde ser atualizado. Não repita a ação.');
    return { result };
  } catch (error) {
    const result = error instanceof Error ? error.message : 'Não foi possível executar a ação.';
    const saved = await supabaseAdmin.from('ai_requests').update({ status: 'failed', result }).eq('id', row.id).eq('user_id', context.userId);
    if (saved.error) throw new Error('Falha ao registrar o resultado; consulte o histórico operacional antes de tentar novamente.');
    throw new Error(result);
  }
});