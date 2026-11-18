import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/configuracoes')({head:()=>pageHead('Configurações operacionais'),component:Page});
function Page(){return <Aerofood page="/configuracoes"/>;}