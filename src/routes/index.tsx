import { createFileRoute } from "@tanstack/react-router";
import { Aerofood, pageHead } from '@/components/aerofood';
export const Route = createFileRoute('/')({ head:()=>pageHead('Central de Operação Inteligente'), component:Index });
function Index(){return <Aerofood/>;}
