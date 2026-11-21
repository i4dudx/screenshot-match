import { createFileRoute } from "@tanstack/react-router";
import { Aerofood, pageHead } from '@/components/aerofood';
export const Route = createFileRoute('/')({ validateSearch: (search: Record<string, unknown>): { ai?: string } => typeof search['ai'] === 'string' ? { ai: search['ai'] } : {}, head:()=>pageHead('Central de Operação Inteligente'), component:Index });
function Index(){const { ai } = Route.useSearch(); return <Aerofood {...(ai ? { threadId: ai } : {})}/>;}
