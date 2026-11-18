import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/restaurantes')({head:()=>pageHead('Restaurantes'),component:Page});
function Page(){return <Aerofood page="/restaurantes"/>;}