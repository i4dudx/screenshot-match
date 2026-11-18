import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/pedidos')({head:()=>pageHead('Pedidos'),component:Page});
function Page(){return <Aerofood page="/pedidos"/>;}