import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/atendimento')({head:()=>pageHead('Atendimento e ocorrências'),component:Page});
function Page(){return <Aerofood page="/atendimento"/>;}