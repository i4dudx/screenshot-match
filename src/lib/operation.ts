export type DroneStatus = 'Disponível' | 'Indo ao restaurante' | 'Aguardando coleta' | 'Em entrega' | 'Retornando à base' | 'Carregando' | 'Indisponível';
export type OrderStatus = 'Em preparação' | 'Aguardando drone' | 'Em missão' | 'Entregue';
export interface Drone { id: string; capacity: number; battery: number; status: DroneStatus; mission: string | null }
export interface Order { id: string; restaurant: string; weight: number; legs: number[]; destination: string; status: OrderStatus; drone: string | null; stage: number; paused: boolean; externalId?: string; source?: string; customer?: string }
export interface Decision { id: string; time: string; title: string; detail: string; type: 'success' | 'info' | 'warning' }
export interface Operation { drones: Drone[]; orders: Order[]; decisions: Decision[]; active: boolean; consumption: number; test: true }
export type Action = { kind: 'create'; restaurant: string; weight: number; legs: number[]; destination: string; externalId?: string; source?: string; customer?: string } | { kind: 'ready' | 'advance' | 'incident' | 'resolve'; id: string } | { kind: 'toggle' } | { kind: 'reevaluate' } | { kind: 'charge'; minutes: number };
export function initialOperation(): Operation {
  return { drones: [2.5,2.5,2.5,4.5,4.5].map((capacity,i) => ({ id: `D0${i+1}`, capacity, battery:100, status:'Disponível', mission:null })), orders:[], decisions:[], active:true, consumption:4, test:true };
}
function log(s: Operation, title: string, detail: string, type: Decision['type'] = 'info') {
  s.decisions.unshift({ id:crypto.randomUUID(), time:new Date().toISOString(), title, detail, type });
}
export function evaluate(s: Operation, order: Order) {
  const required = order.legs.reduce((a,b)=>a+b,0)*s.consumption;
  const evaluated = s.drones.map(d=>({ drone:d, reason: d.status !== 'Disponível' ? 'Drone ocupado ou indisponível' : order.weight>d.capacity ? `Carga excede ${d.capacity} kg` : d.battery-required<20 ? 'Reserva de retorno inferior a 20%' : null }));
  const candidates = evaluated.filter(e=>!e.reason).sort((a,b)=>a.drone.capacity-b.drone.capacity || b.drone.battery-a.drone.battery || a.drone.id.localeCompare(b.drone.id));
  return { selected:candidates[0]?.drone, evaluated, required };
}
function dispatch(s: Operation) {
  if (!s.active) return;
  for (const o of s.orders.filter(o=>o.status==='Aguardando drone')) {
    const result=evaluate(s,o);
    const detail=result.evaluated.map(e=>`${e.drone.id}: ${e.reason ?? 'apto'}`).join('; ');
    if (!result.selected) {
      log(s,`${o.id} mantido na fila`,`${detail}. Nenhum drone apto para ${o.weight} kg e ${o.legs.reduce((a,b)=>a+b,0)} km completos.`, 'warning');
      continue;
    }
    const d=result.selected;
    d.status='Indo ao restaurante'; d.mission=o.id; o.drone=d.id; o.status='Em missão'; o.stage=0;
    log(s,`${d.id} selecionado para ${o.id}`,`${detail}. Escolha: menor capacidade suficiente, maior bateria e ID como desempate. Consumo previsto: ${result.required.toFixed(1)}%; reserva final: ${(d.battery-result.required).toFixed(1)}%. Percurso completo validado.`, 'success');
  }
}
export function transition(original: Operation, action: Action): Operation {
  const s=structuredClone(original);
  if(action.kind==='create') {
    if (!action.restaurant.trim() || !action.destination.trim() || !Number.isFinite(action.weight) || action.weight<=0 || action.weight>4.5 || action.legs.length!==3 || action.legs.some(n=>!Number.isFinite(n)||n<=0)) throw new Error('Informe restaurante, destino, peso entre 0 e 4,5 kg e três distâncias positivas.');
    if(action.legs.reduce((a,b)=>a+b,0)*s.consumption>80) throw new Error('Percurso excede a autonomia com reserva mínima de 20%.');
    if(action.externalId && s.orders.some(o=>o.externalId===action.externalId)) throw new Error('Pedido externo já registrado.');
    const id=`AF${String(s.orders.length+1001)}`;
    const order:Order={id, restaurant:action.restaurant, weight:action.weight, legs:action.legs, destination:action.destination, status:'Em preparação',drone:null,stage:0,paused:false};
    if(action.externalId) { order.externalId=action.externalId; order.source=action.source ?? 'Plataforma externa'; if(action.customer) order.customer=action.customer; }
    s.orders.unshift(order);
    log(s,`Pedido ${id} recebido`, order.externalId ? `${action.weight} kg · ${action.restaurant} → ${action.destination}. Recebido via ${order.source} (pedido ${order.externalId}). Aguardando confirmação de preparo.` : `${action.weight} kg · ${action.restaurant} → ${action.destination}. Aguardando confirmação de preparo. Evento de teste.`);
  } else if(action.kind==='reevaluate') {
    log(s,'Reavaliação administrativa solicitada','Fila reavaliada pelo motor determinístico; regras de segurança preservadas. Evento de teste.');
  } else if(action.kind==='toggle') {
    s.active=!s.active; log(s,s.active?'Agente retomado':'Agente pausado','Pausa impede novos despachos; missões existentes continuam recebendo eventos.');
  } else if(action.kind==='charge') {
    if(!Number.isFinite(action.minutes)||action.minutes<=0||action.minutes>60) throw new Error('Intervalo de teste deve ser entre 0 e 60 minutos.');
    for(const d of s.drones.filter(d=>d.status==='Carregando')) { d.battery=Math.min(100,d.battery+action.minutes*100/60); if(d.battery===100) d.status='Disponível'; }
    log(s,'Carregamento atualizado',`Evento de teste: ${action.minutes} minutos. Taxa: 100% em 60 minutos.`, 'success');
  } else {
    const o=s.orders.find(o=>o.id===action.id); if(!o) throw new Error('Pedido não encontrado.');
    if(action.kind==='ready') {
      if(o.status!=='Em preparação') throw new Error('Pedido já confirmado.');
      o.status='Aguardando drone'; log(s,`${o.id} pronto para coleta`,'Restaurante confirmou o preparo. Avaliando os cinco drones.');
    } else {
      const d=s.drones.find(d=>d.id===o.drone); if(!d || d.mission!==o.id) throw new Error('Pedido sem missão ativa.');
      if(action.kind==='incident') { o.paused=true; d.status='Indisponível'; log(s,`Missão ${o.id} suspensa`,'Problema técnico informado no teste. Avanço bloqueado; intervenção humana necessária. Cliente e operador: entrega impactada.', 'warning'); }
      if(action.kind==='resolve') { if(!o.paused) throw new Error('Missão não está suspensa.'); o.paused=false; d.status=(['Indo ao restaurante','Aguardando coleta','Em entrega','Retornando à base'] as DroneStatus[])[o.stage] ?? 'Indisponível'; log(s,`Ocorrência ${o.id} resolvida`,'Operador confirmou condições seguras para retomar a missão.'); }
      if(action.kind==='advance') {
        if(o.paused) throw new Error('Resolva a ocorrência antes de avançar.');
        const leg=o.stage===0?0:o.stage===2?1:o.stage===3?2:null;
        if(leg!==null) { const distance=o.legs[leg]; if(distance===undefined) throw new Error('Trecho da missão não encontrado.'); const next=d.battery-distance*s.consumption; if(next<20) throw new Error('Evento bloqueado: bateria viola reserva mínima.'); d.battery=next; }
        o.stage++;
        if(o.stage===1) {d.status='Aguardando coleta'; log(s,`${d.id} chegou ao restaurante`,`${o.id}: chegada confirmada por evento de teste. Aguardando coleta.`);}
        if(o.stage===2) {d.status='Em entrega'; log(s,`${o.id} coletado`,`${d.id} autorizado a seguir para ${o.destination}. Coleta confirmada no teste.`);}
        if(o.stage===3) {d.status='Retornando à base';o.status='Entregue'; log(s,`${o.id} entregue`,'Entrega confirmada no teste. Retorno obrigatório à base.', 'success');}
        if(o.stage===4) {d.status=d.battery<100?'Carregando':'Disponível';d.mission=null; log(s,`${d.id} retornou à base`,`${d.battery.toFixed(1)}% de bateria. Reserva preservada; carregamento automático iniciado.`, 'success');}
      }
    }
  }
  dispatch(s); return s;
}
const stageLabels=['Drone a caminho do restaurante','Drone aguardando coleta no restaurante','Pedido em voo para o ponto de entrega','Pedido entregue · drone retornando à base','Pedido entregue'];
export function orderProgress(o: Order) {
  const label = o.paused ? 'Missão suspensa por ocorrência técnica' : o.status==='Em preparação' ? 'Aguardando o restaurante confirmar o preparo' : o.status==='Aguardando drone' ? 'Na fila do agente aguardando drone disponível' : stageLabels[o.stage] ?? o.status;
  return { orderId: o.id, externalId: o.externalId ?? null, status: o.status, stage: o.stage, label, drone: o.drone, paused: o.paused };
}
