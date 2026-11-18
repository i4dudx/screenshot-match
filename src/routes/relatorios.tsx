import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/relatorios')({head:()=>pageHead('Relatórios operacionais'),component:Page});
function Page(){return <Aerofood page="/relatorios"/>;}