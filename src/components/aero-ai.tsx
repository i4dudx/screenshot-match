import { assetUrl } from '@/lib/asset-url';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, isToolUIPart, type UIMessage } from 'ai';
import { Check, Maximize2, MessageSquare, Plus, Send, ShieldCheck, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { listAIThreads, createAIThread, readAIThread } from '@/lib/aero-ai-threads.functions';
import { decideAIRequest } from '@/lib/aero-ai.functions';
import { Button } from '@/components/ui/button';
import { Conversation, ConversationContent, ConversationScrollButton } from '@/components/ai-elements/conversation';
import { Message, MessageContent, MessageResponse } from '@/components/ai-elements/message';
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from '@/components/ai-elements/prompt-input';
import { Tool, ToolHeader, ToolContent, ToolInput, ToolOutput } from '@/components/ai-elements/tool';
import { Shimmer } from '@/components/ai-elements/shimmer';
import identity from '@/assets/aerofood-symbol.png.asset.json';
import brandLogo from '@/assets/aerofood-logo.png.asset.json';

const suggestions = ['Como está a operação neste momento?', 'Quais drones estão disponíveis?', 'Existem pedidos aguardando despacho?', 'Explique a última decisão do agente.', 'Quais problemas foram identificados hoje?', 'Analise o desempenho da frota'];
type ThreadData = Awaited<ReturnType<typeof readAIThread>>;

export function AeroAI({ userId, threadId, compact = false, onSignIn, onClose }: { userId: string | undefined; threadId?: string; compact?: boolean; onSignIn: () => void; onClose?: () => void }) {
  const list = useServerFn(listAIThreads);
  const create = useServerFn(createAIThread);
  const read = useServerFn(readAIThread);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [failure, setFailure] = useState('');
  const threads = useQuery({ queryKey: ['ai-threads', userId], queryFn: () => list(), enabled: !!userId });
  const thread = useQuery({ queryKey: ['ai-thread', userId, threadId], queryFn: () => { if (!threadId) throw new Error('Selecione uma conversa.'); return read({ data: { id: threadId } }); }, enabled: !!userId && !!threadId });
  async function select(id: string) {
    if (compact) await navigate({ to: '/', search: { ai: id } });
    else await navigate({ to: '/aero-ai/$threadId', params: { threadId: id } });
  }
  async function newThread() {
    if (!userId) { onSignIn(); return; }
    setCreating(true); setFailure('');
    try { const created = await create(); await qc.invalidateQueries({ queryKey: ['ai-threads', userId] }); await select(created.id); }
    catch (e) { setFailure(e instanceof Error ? e.message : 'Não foi possível criar a conversa.'); }
    finally { setCreating(false); }
  }
  return <section className={`aero-ai ${compact ? 'aero-ai-drawer' : ''}`} aria-label="Aero AI">
    <header className="ai-header"><img src={assetUrl(identity)} alt="" className="ai-identity"/><div className="flex-1"><h2>Aero AI</h2><p>Coordenador AeroFood · teste manual</p></div>{compact && threadId && <Button asChild variant="ghost" size="icon" title="Abrir página Aero AI"><Link to="/aero-ai/$threadId" params={{ threadId }}><Maximize2/></Link></Button>}{onClose && <Button variant="ghost" size="icon" aria-label="Fechar Aero AI" onClick={onClose}><X/></Button>}</header>
    <div className="ai-layout"><aside className="ai-threads"><div className="flex items-center justify-between gap-2 mb-3"><span className="text-xs text-muted-foreground">Conversas</span><Button variant="outline" size="icon" aria-label="Nova conversa" title="Nova conversa" disabled={creating} onClick={newThread}><Plus/></Button></div>{threads.data?.map(t => <Button key={t.id} variant={t.id === threadId ? 'secondary' : 'ghost'} className={`ai-thread ${t.id === threadId ? 'ai-thread-active' : ''}`} onClick={() => select(t.id)}><MessageSquare className="size-4 shrink-0"/><span className="truncate">{t.title}</span></Button>)}{threads.isLoading && <p className="text-xs text-muted-foreground">Carregando conversas…</p>}{threads.error && <p role="alert" className="error-message">{threads.error.message}</p>}</aside>
    <div className="ai-main">{failure && <p className="error-message" role="alert">{failure}</p>}{!userId ? <div className="ai-welcome"><img src={assetUrl(brandLogo)} alt="AeroFood" className="ai-brand-lockup"/><h3>Aero AI</h3><Button onClick={onSignIn}>Entrar para conversar</Button></div> : threadId ? thread.data ? <ChatWindow key={`${userId}:${threadId}`} data={thread.data} userId={userId}/> : <div className="ai-welcome"><p role={thread.error ? 'alert' : 'status'}>{thread.error?.message ?? 'Carregando conversa…'}</p></div> : <div className="ai-welcome"><img src={assetUrl(brandLogo)} alt="AeroFood" className="ai-brand-lockup"/><h3>Operação em foco.</h3><p className="text-muted-foreground text-sm">Frota, pedidos e decisões do coordenador.</p><Button onClick={newThread} disabled={creating}><Plus/>Nova conversa</Button></div>}</div></div>
  </section>;
}

function ChatWindow({ data, userId }: { data: ThreadData; userId: string }) {
  const qc = useQueryClient();
  const decide = useServerFn(decideAIRequest);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState('');
  const [draft, setDraft] = useState('');
  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/chat', body: { threadId: data.id }, headers: async () => {
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) throw new Error('Entre novamente para conversar.');
    return { Authorization: `Bearer ${session.session.access_token}` };
  } }), [data.id]);
  const { messages, sendMessage, status, error, stop } = useChat({ id: data.id, messages: data.messages as unknown as UIMessage[], transport, onFinish: () => {
    void qc.invalidateQueries({ queryKey: ['ai-threads', userId] });
    void qc.invalidateQueries({ queryKey: ['ai-thread', userId, data.id] });
  } });
  const busy = status === 'submitted' || status === 'streaming';
  useEffect(() => { if (!busy && (!document.activeElement || document.activeElement === document.body || document.activeElement.closest('.aero-ai'))) textarea.current?.focus(); }, [busy]);
  async function send(text: string) { if (busy || !text.trim()) return; setDraft(''); await sendMessage({ text: text.trim() }); textarea.current?.focus(); }
  async function confirm(id: string, approve: boolean) {
    setDecisionBusy(id); setDecisionError('');
    try { await decide({ data: { id, approve } }); }
    catch (e) { setDecisionError(e instanceof Error ? e.message : 'Não foi possível responder à solicitação.'); }
    finally { await qc.invalidateQueries({ queryKey: ['ai-thread', userId, data.id] }); await qc.invalidateQueries({ queryKey: ['operation', userId] }); setDecisionBusy(null); }
  }
  return <>
    <Conversation className="ai-transcript"><ConversationContent className="gap-6 p-5">
      {!messages.length && <div className="ai-suggestions">{suggestions.map(text => <Button key={text} variant="outline" className="whitespace-normal h-auto justify-start text-left py-3" onClick={() => send(text)}>{text}</Button>)}</div>}
      {messages.map(message => <Message from={message.role} key={message.id}><MessageContent className={message.role === 'user' ? 'group-[.is-user]:bg-secondary group-[.is-user]:text-secondary-foreground' : 'w-full'}>{message.role === 'assistant' && <span className="text-xs font-semibold text-cyan">Aero AI</span>}{message.parts.map((part, index) => {
        if (part.type === 'text') return <MessageResponse key={index}>{part.text}</MessageResponse>;
        if (part.type === 'reasoning') return <Tool key={index} defaultOpen={false}><ToolHeader type="tool-reasoning" state={busy ? 'input-available' : 'output-available'} title="Análise"/><ToolContent><MessageResponse>{part.text}</MessageResponse></ToolContent></Tool>;
        if (isToolUIPart(part)) return <Tool key={part.toolCallId} defaultOpen={false}><ToolHeader {...(part.type === 'dynamic-tool' ? { type: part.type, toolName: part.toolName } : { type: part.type })} state={part.state} title={part.type.includes('solicitar_acao') ? 'Solicitação administrativa' : 'Consulta operacional'}/><ToolContent><ToolInput input={part.input}/><ToolOutput output={part.output} errorText={part.errorText}/></ToolContent></Tool>;
        return null;
      })}</MessageContent></Message>)}
      {busy && <div role="status" className="text-sm text-muted-foreground"><Shimmer>Consultando o coordenador…</Shimmer></div>}
      {data.requests.map(r => <article key={r.id} className="ai-request"><div className="flex gap-2 items-center font-semibold text-sm"><ShieldCheck className="size-4 text-amber"/>{r.status === 'pending' ? 'Confirmação administrativa' : r.status === 'executed' ? 'Ação confirmada' : r.status === 'cancelled' ? 'Solicitação cancelada' : r.status === 'failed' ? 'Ação não concluída' : 'Ação em andamento'}</div><p>{r.impact}</p>{r.result && <p role="status">{r.result}</p>}{r.status === 'pending' && <div className="flex gap-2 mt-3"><Button size="sm" disabled={!!decisionBusy || busy} onClick={() => confirm(r.id, true)}><Check/>Confirmar</Button><Button variant="outline" size="sm" disabled={!!decisionBusy || busy} onClick={() => confirm(r.id, false)}><X/>Cancelar</Button></div>}</article>)}
    </ConversationContent><ConversationScrollButton/></Conversation>
    <div className="ai-composer">{(error || decisionError) && <p className="error-message" role="alert">{error?.message || decisionError}</p>}<PromptInput onSubmit={({ text }) => send(text)}><PromptInputTextarea ref={textarea} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Pergunte sobre sua operação…" aria-label="Mensagem para Aero AI" maxLength={6000}/><PromptInputFooter className="justify-between"><span className="text-[10px] text-muted-foreground">Telemetria real desconectada</span><PromptInputSubmit status={status} onStop={stop} disabled={!busy && !draft.trim()} aria-label={busy ? 'Parar resposta' : 'Enviar mensagem'} title={busy ? 'Parar resposta' : 'Enviar mensagem'}>{!busy && <Send className="size-4"/>}</PromptInputSubmit></PromptInputFooter></PromptInput></div>
  </>;
}