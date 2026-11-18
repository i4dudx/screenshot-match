import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/historico')({head:()=>pageHead('Histórico de decisões'),component:Page});
function Page(){return <Aerofood page="/historico"/>;}