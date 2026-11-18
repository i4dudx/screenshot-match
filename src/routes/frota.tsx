import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/frota')({head:()=>pageHead('Frota de Drones'),component:Page});
function Page(){return <Aerofood page="/frota"/>;}