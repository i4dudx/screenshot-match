import { createFileRoute } from '@tanstack/react-router';
import { Aerofood, pageHead } from '@/components/aerofood';
export const Route = createFileRoute('/aero-ai/')({ head: () => pageHead('Aero AI'), component: () => <Aerofood page="/aero-ai"/> });
