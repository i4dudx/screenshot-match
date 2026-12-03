import { createFileRoute } from '@tanstack/react-router';
import { Aerofood, AERO_AI_ENABLED, pageHead } from '@/components/aerofood';
export const Route = createFileRoute('/aero-ai/')({ head: () => pageHead('Aero AI'), component: () => <Aerofood page={AERO_AI_ENABLED ? '/aero-ai' : '/'}/> });
