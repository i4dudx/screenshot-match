import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type ModelMessage, type ToolSet, type StopCondition } from "ai";

import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./run-id.ts";

export function createResponsesCall(
  request: Request,
  config: { baseURL: string; apiKey: string; model: string },
  messages: ModelMessage[],
  instructions?: string,
  extra: { tools?: ToolSet; stopWhen?: StopCondition<ToolSet>; maxRetries?: number } = {},
) {
  const runIdFetch = createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  let firstResponse: Response | undefined;
  let release: () => void = () => {};
  const headersReady = new Promise<void>(resolve => { release = resolve; });
  const provider = createOpenAI({
    baseURL: `${config.baseURL.replace(/\/+$/, "").replace(/\/v1$/, "")}/v1`,
    apiKey: config.apiKey,
    headers: { "Lovable-API-Key": config.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: async (input, init) => {
      try {
        const response = await runIdFetch.fetch(input, init);
        firstResponse ??= response;
        release();
        return response;
      } catch (error) { release(); throw error; }
    },
  });
  const reasoning = config.model !== "openai/chat-latest";
  const result = streamText({
    model: provider.responses(config.model),
    // AI SDK 6 lacks `instructions`: rename this key to `system` there.
    ...(instructions ? { instructions } : {}),
    messages,
    abortSignal: request.signal,
    ...extra,
    providerOptions: {
      openai: {
        store: false,
        ...(reasoning
          ? {
              forceReasoning: true,
              reasoningEffort: "medium",
              reasoningSummary: "auto",
              include: ["reasoning.encrypted_content"],
            }
          : {}),
      },
    },
  });
  return {
    result,
    wrapResponse: async (response: Response, onFailure: (status: number, reason: string) => Promise<void>) => {
      await headersReady;
      if (firstResponse && !firstResponse.ok) {
        const raw = await firstResponse.clone().text();
        let reason = 'Não foi possível concluir a consulta.';
        try { const body = JSON.parse(raw); reason = body.message ?? body.error?.message ?? reason; } catch { /* Do not expose raw upstream internals. */ }
        await onFailure(firstResponse.status, reason);
        void response.body?.cancel();
        return new Response(reason, { status: firstResponse.status });
      }
      return withLovableAiGatewayRunIdHeader(response, runIdFetch, undefined, { waitForUpstreamHeaders: false });
    },
    response: () =>
      withLovableAiGatewayRunIdHeader(result.toUIMessageStreamResponse({ sendReasoning: true }), runIdFetch),
  };
}
