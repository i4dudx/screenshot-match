import {createFileRoute,Link} from '@tanstack/react-router';
import {useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {pageHead} from '@/components/aerofood';
export const Route=createFileRoute('/recuperar')({head:()=>pageHead('Recuperar acesso'),component:Recover});
function Recover(){const [message,setMessage]=useState('');return <main className="min-h-screen flex items-center justify-center p-6"><section className="panel p-8 w-full max-w-md"><h1>Nova senha AeroFood</h1><form className="mt-6" onSubmit={async e=>{e.preventDefault();const password=String(new FormData(e.currentTarget).get('password'));const {error}=await supabase.auth.updateUser({password});setMessage(error?error.message:'Senha atualizada. Você pode voltar à Central.');}}><label className="field">Nova senha<input type="password" name="password" minLength={8} required autoComplete="new-password"/></label><Button className="w-full mt-5">Salvar senha</Button></form><p className="mt-4 text-sm" role="status">{message}</p><Button asChild variant="link" className="mt-4"><Link to="/">Voltar à Central</Link></Button></section></main>;}