import {useEffect,useState,FormEvent,ReactNode} from 'react';
import {createClient,Session} from '@supabase/supabase-js';
import Papa from 'papaparse';
import {validate,mergeLines,Line} from './engine';
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db=url&&key?createClient(url,key,{auth:{flowType:'pkce'}}):null;
type Item={id:string;name:string};

export function Gate({children}:{children:(lines:Line[],store:string)=>ReactNode}){
 const [session,setSession]=useState<Session|null>(),[error,setError]=useState(new URLSearchParams(location.search).get('error_description')??'');
 useEffect(()=>{if(!db)return;const {data}=db.auth.onAuthStateChange((_,s)=>setSession(s));return()=>data.subscription.unsubscribe();},[]);
 if(!db)return <p role="alert">Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env, then restart the app.</p>;
 if(session===undefined)return <p>Loading…</p>;
 if(!session)return <>{error&&<p role="alert">{error}</p>}<button onClick={async()=>{const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)setError(error.message);}}>Sign in with Google</button></>;
 return <><p>{session.user.email} <button onClick={async()=>{const {error}=await db.auth.signOut();if(error)alert(error.message);}}>Sign out</button></p><Workspaces key={session.user.id}>{children}</Workspaces></>;
}

function Picker({label,table,filter,value,onPick}:{label:string;table:'workspaces'|'stores';filter?:string;value:string;onPick:(id:string,name:string)=>void}){
 const [items,setItems]=useState<Item[]>([]),[name,setName]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const refresh=async(pick?:string)=>{
  let q=db!.from(table).select('id,name').order('name');
  if(filter)q=q.eq('workspace_id',filter);
  const {data,error}=await q;
  if(error)return setError(error.message);
  setError('');setItems(data);
  const s=data.find(i=>i.id===pick)??data[0];onPick(s?.id??'',s?.name??'');
 };
 useEffect(()=>{refresh();},[]);
 const add=async(e:FormEvent)=>{e.preventDefault();if(!name.trim())return;setBusy(true);
  const {data,error}=await db!.from(table).insert({name:name.trim(),...(filter&&{workspace_id:filter})}).select('id').single();
  setBusy(false);if(error)return setError(error.message);setName('');refresh(data.id);};
 const rename=async()=>{const next=prompt(`New ${label} name`)?.trim();if(!next)return;
  const {error}=await db!.from(table).update({name:next}).eq('id',value);
  if(error)return setError(error.message);refresh(value);};
 const remove=async()=>{if(!confirm(`Delete this ${label} and all its data?`))return;
  const {error}=await db!.from(table).delete().eq('id',value);
  if(error)return setError(error.message);refresh();};
 return <form onSubmit={add}>
  <label>{label} <select value={value} onChange={e=>onPick(e.target.value,items.find(i=>i.id===e.target.value)!.name)}>{items.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>{' '}
  <input aria-label={`New ${label} name`} placeholder={`New ${label} name`} value={name} onChange={e=>setName(e.target.value)}/>{' '}
  <button disabled={busy}>Add {label}</button>{' '}{value&&<button type="button" onClick={rename}>Rename {label}</button>}{' '}{value&&<button type="button" onClick={remove}>Delete {label}</button>}
  {error&&<p role="alert">{error}</p>}
 </form>;
}

function Workspaces({children}:{children:(lines:Line[],store:string)=>ReactNode}){
 const [ws,setWs]=useState(''),[store,setStore]=useState({id:'',name:''});
 return <><Picker label="workspace" table="workspaces" value={ws} onPick={id=>{if(id!==ws){setWs(id);setStore({id:'',name:''});}}}/>
  {ws&&<Picker key={ws} label="store" table="stores" filter={ws} value={store.id} onPick={(id,name)=>setStore({id,name})}/>}
  {store.id?<Orders key={store.id} ws={ws} store={store.id}>{l=>children(l,store.name)}</Orders>:<p>Add a workspace and a store to start.</p>}</>;
}

async function fetchLines(store:string){
 const all:Line[]=[];
 for(let from=0;;){
  const {data,error}=await db!.from('order_lines').select('*').eq('store_id',store).order('id').range(from,from+999);
  if(error)throw error;
  if(!data.length)return all;
  all.push(...data.map(r=>({orderId:r.external_order_id,customerId:r.customer_ref,date:r.order_date,product:r.product,qty:Number(r.quantity),price:Number(r.unit_price),cost:r.unit_cost===null?null:Number(r.unit_cost)})));
  from+=data.length;
 }
}

function Orders({ws,store,children}:{ws:string;store:string;children:(l:Line[])=>ReactNode}){
 const [lines,setLines]=useState<Line[]|null>(null),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
 const load=()=>fetchLines(store).then(setLines,e=>setNote(e.message));
 useEffect(()=>{load();},[]);
 const save=(f:File)=>{setBusy(true);setNote('');
  Papa.parse<Record<string,string>>(f,{header:true,skipEmptyLines:true,complete:async r=>{
   const v=validate(r.data),rows=mergeLines(v.lines).map(l=>({workspace_id:ws,store_id:store,external_order_id:l.orderId,customer_ref:l.customerId,order_date:l.date,product:l.product,quantity:l.qty,unit_price:l.price,unit_cost:l.cost}));
   let done=0,failed='';
   while(done<rows.length&&!failed){const part=rows.slice(done,done+500);
    const {error}=await db!.from('order_lines').upsert(part,{onConflict:'store_id,external_order_id,product'});
    if(error)failed=error.message;else done+=part.length;}
   setNote(`${done} of ${rows.length} rows saved. ${v.errors.length} invalid rows skipped. ${v.errors[0]??''} ${failed}`);
   await load();setBusy(false);
  }});};
 return <><label>Import orders (CSV) <input type="file" accept=".csv" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)save(f);e.target.value='';}}/></label>
  {(busy||note)&&<p role="status">{busy?'Saving…':note}</p>}
  {lines===null?<p>Loading orders…</p>:children(lines)}</>;
}
