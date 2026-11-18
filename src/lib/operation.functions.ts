import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { initialOperation, transition, type Operation, type Action } from './operation';

export const readOperation = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data,error}=await context.supabase.from('operations').select('state,version').eq('user_id',context.userId).maybeSingle();
  if(error) throw new Error('Não foi possível carregar a operação.');
  return data ? {state:data.state as unknown as Operation,version:data.version}:null;
});
const actionSchema=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('create'),restaurant:z.string().min(1).max(100),destination:z.string().min(1).max(100),weight:z.number().positive().max(4.5),legs:z.array(z.number().positive()).length(3)}),
  z.object({kind:z.enum(['ready','advance','incident','resolve']),id:z.string()}),
  z.object({kind:z.literal('toggle')}),z.object({kind:z.literal('charge'),minutes:z.number().positive().max(60)})
]);
export const changeOperation=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({version:z.number().int().nonnegative(),action:actionSchema}).parse(input)).handler(async({context,data})=>{
  // Privileged write is necessary because direct browser writes are revoked. Identity is middleware-verified and every read/write is scoped to it.
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const existing=await supabaseAdmin.from('operations').select('state,version').eq('user_id',context.userId).maybeSingle();
  if(existing.error) throw new Error('Não foi possível consultar a operação.');
  if(existing.data && existing.data.version!==data.version) throw new Error('A operação mudou. Atualize e tente novamente.');
  const state=transition(existing.data ? existing.data.state as unknown as Operation:initialOperation(),data.action as Action);
  const result=existing.data ? await supabaseAdmin.from('operations').update({state:JSON.parse(JSON.stringify(state)),version:data.version+1,updated_at:new Date().toISOString()}).eq('user_id',context.userId).eq('version',data.version).select('version').maybeSingle() : await supabaseAdmin.from('operations').insert({user_id:context.userId,state:JSON.parse(JSON.stringify(state)),version:1}).select('version').single();
  if(result.error||!result.data) throw new Error('Outra ação alterou a operação. Atualize e tente novamente.');
  return {state,version:result.data.version};
});