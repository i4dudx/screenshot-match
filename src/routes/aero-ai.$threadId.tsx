import { createFileRoute } from '@tanstack/react-router';
import { Aerofood, pageHead } from '@/components/aerofood';
export const Route = createFileRoute('/aero-ai/$threadId')({ head: () => pageHead('Conversa com Aero AI'), component: Thread });
function Thread() { const { threadId } = Route.useParams(); return <Aerofood page="/aero-ai" threadId={threadId}/>; }
