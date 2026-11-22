import { afterEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ call: vi.fn(), from: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({
  auth: { getUser: async () => ({ data: { user: { id: 'test-user' } }, error: null }) },
  from: mocks.from,
}) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock('../lib/ai/responses', () => ({ createResponsesCall: mocks.call }));

afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it('streams a validated message without reconstructing a consumed runtime Request', async () => {
  vi.stubEnv('SUPABASE_URL', 'https://example.invalid');
  vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'test-publishable');
  vi.stubEnv('LOVABLE_API_KEY', 'test-only');
  mocks.from.mockImplementation((table: string) => {
    const result = { data: table === 'ai_threads' ? { messages: [], title: 'Nova conversa' } : null, error: null };
    const chain = { select: () => chain, eq: () => chain, update: () => chain, single: async () => result, maybeSingle: async () => result, then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve) };
    return chain;
  });
  mocks.call.mockReturnValue({ result: { toUIMessageStreamResponse: () => new Response('streamed') }, wrapResponse: async (response: Response) => response });
  const request = new Request('https://example.invalid/api/chat', { method: 'POST', headers: { authorization: 'Bearer test-token', 'content-type': 'application/json' }, body: JSON.stringify({ threadId: '54887fb2-6e85-4e14-b620-a0091f2fc3c2', messages: [{ id: 'msg-test', role: 'user', parts: [{ type: 'text', text: 'Quais drones estão disponíveis?' }] }] }) });
  const { handleAeroChat } = await import('../lib/aero-ai.server');
  const response = await handleAeroChat(request);
  expect(request.bodyUsed).toBe(true);
  expect(response.status).toBe(200);
  expect(await response.text()).toBe('streamed');
  expect(mocks.call.mock.calls[0]?.[0]).toBe(request);
});