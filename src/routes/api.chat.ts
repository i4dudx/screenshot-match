import { createFileRoute } from '@tanstack/react-router';
import { handleAeroChat } from '@/lib/aero-ai.server';
export const Route = createFileRoute('/api/chat')({server:{handlers:{POST:({request})=>handleAeroChat(request)}}});
