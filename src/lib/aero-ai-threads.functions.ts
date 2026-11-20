import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';

export const listAIThreads = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from('ai_threads').select('id,title,updated_at').eq('user_id', context.userId).order('updated_at', { ascending: false });
  if (error) throw new Error('Não foi possível carregar suas conversas.');
  return data;
});
export const createAIThread = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.from('ai_threads').insert({ user_id: context.userId }).select('id').single();
  if (error) throw new Error('Não foi possível criar a conversa.');
  return data;
});
export const readAIThread = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input)).handler(async ({ context, data }) => {
  const thread = await context.supabase.from('ai_threads').select('*').eq('id', data.id).eq('user_id', context.userId).single();
  if (thread.error) throw new Error('Conversa não encontrada nesta conta.');
  const requests = await context.supabase.from('ai_requests').select('id,impact,status,result').eq('thread_id', data.id).eq('user_id', context.userId).order('created_at');
  if (requests.error) throw new Error('Não foi possível carregar as solicitações.');
  return { ...thread.data, requests: requests.data };
});