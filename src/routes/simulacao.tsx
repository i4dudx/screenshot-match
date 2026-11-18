import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/simulacao')({head:()=>pageHead('Simulação 3D externa'),component:Page});
function Page(){return <Aerofood page="/simulacao"/>;}