import {createFileRoute} from '@tanstack/react-router';
import {Aerofood,pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/missoes')({head:()=>pageHead('Missões'),component:Page});
function Page(){return <Aerofood page="/missoes"/>;}