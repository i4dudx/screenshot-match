import { createFileRoute } from '@tanstack/react-router';
import { Aerofood, AERO_AI_ENABLED, pageHead } from '@/components/aerofood';
export const Route = createFileRoute('/aero-ai/$threadId')({ head: () => pageHead('Conversa com Aero AI'), component: Thread });
function Thread() { const { threadId } = Route.useParams(); return AERO_AI_ENABLED ? <Aerofood page="/aero-ai" threadId={threadId}/> : <Aerofood page="/"/>; }
