import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { type Operation, type Action } from './operation';

export const readOperation = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data,error}=await context.supabase.from('operations').select('state,version').eq('user_id',context.userId).maybeSingle();
  if(error) throw new Error('Não foi possível carregar a operação.');
  return data ? {state:data.state as unknown as Operation,version:data.version}:null;
});
const actionSchema=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('create'),restaurant:z.string().min(1).max(100),destination:z.string().min(1).max(100),weight:z.number().positive().max(4.5),legs:z.array(z.number().positive()).length(3),externalId:z.string().min(1).max(64).optional(),source:z.string().min(1).max(60).optional(),customer:z.string().max(100).optional()}),
  z.object({kind:z.enum(['ready','advance','incident','resolve']),id:z.string()}),
  z.object({kind:z.enum(['toggle','reevaluate'])}),z.object({kind:z.literal('charge'),minutes:z.number().positive().max(60)})
]);
export const changeOperation=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({version:z.number().int().nonnegative(),action:actionSchema}).parse(input)).handler(async({context,data})=>{
   const {writeOperation}=await import('./operation-write.server');
   return writeOperation(context.userId,data.version,data.action as Action);
});