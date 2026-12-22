import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import Papa from 'papaparse';
import {BarChart,Bar,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts';
import {kpis,monthly,forecast,rfm,recommend,products,pairs,toRows,Line} from './engine';
import {Gate} from './cloud';
import './style.css';
const n=(x:number|null)=>x===null?'Not available':x.toLocaleString(undefined,{maximumFractionDigits:2});
const pc=(x:number|null)=>x===null?'Not available':n(x*100)+'%';
function Table({head,rows}:{head:string[];rows:(string|number)[][]}){
 return <div className="scroll"><table><thead><tr>{head.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((c,j)=><td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;
}
const save=(name:string,data:BlobPart,type:string)=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
const csv=(name:string,rows:object[])=>save(name,Papa.unparse(rows,{escapeFormulae:true}),'text/csv');
async function excel(store:string,lines:Line[]){
 const {default:ExcelJS}=await import('exceljs');
 const book=new ExcelJS.Workbook();
 for(const [name,rows] of Object.entries({Orders:toRows(lines),Products:products(lines),Customers:rfm(lines),Monthly:monthly(lines)})){
  if(!rows.length)continue;
  const s=book.addWorksheet(name);
  s.columns=Object.keys(rows[0]).map(k=>({header:k,key:k,width:18}));
  s.addRows(rows);s.getRow(1).font={bold:true};
 }
 save(`${store}-report.xlsx`,await book.xlsx.writeBuffer(),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
const pages=['Overview','Products','Customers','Reports'];
function Dashboard({lines,store}:{lines:Line[];store:string}){
 const [hash,setHash]=useState(location.hash.slice(1)),[search,setSearch]=useState(''),[error,setError]=useState('');
 useEffect(()=>{const f=()=>setHash(location.hash.slice(1));addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f);},[]);
 const page=pages.includes(hash)?hash:'Overview';
 const k=kpis(lines),mo=monthly(lines),fc=forecast(mo.map(m=>m.revenue)),adv=recommend(lines);
 const body=()=>{
  if(!lines.length)return <p>No orders yet. Import a CSV with columns order_id, customer_id, date (YYYY-MM-DD), product, quantity, unit_price and optional unit_cost.</p>;
  if(page==='Products'){const bought=pairs(lines);return <>
   <input type="search" aria-label="Search products" placeholder="Search products" value={search} onChange={e=>setSearch(e.target.value)}/>
   <Table head={['Product','Units','Revenue','Share','Gross profit','Margin','Last 30 days','30 days before']} rows={products(lines).filter(p=>p.name.toLowerCase().includes(search.toLowerCase())).map(p=>[p.name,p.units,n(p.revenue),pc(p.share),n(p.profit),pc(p.margin),n(p.recent),n(p.previous)])}/>
   <h3>Bought together</h3>{bought.length?<Table head={['Products','Orders']} rows={bought}/>:<p>No order contains two different products yet.</p>}</>;}
  if(page==='Customers')return <Table head={['Customer','Days since order','Orders','Spend','Segment']} rows={rfm(lines).map(c=>[c.id,c.days,c.freq,n(c.money),c.segment])}/>;
  if(page==='Reports')return <div className="actions">
   <button onClick={()=>excel(store,lines).catch(e=>setError(e.message))}>Download Excel report</button>
   <button onClick={()=>csv(`${store}-orders.csv`,toRows(lines))}>Export orders CSV</button>
   <button onClick={()=>csv(`${store}-segments.csv`,rfm(lines))}>Export segments CSV</button>
   <button onClick={()=>print()}>Print or save as PDF</button>{error&&<p role="alert">{error}</p>}</div>;
  return <>
   <dl>{([['Revenue',n(k.revenue)],['Orders',n(k.orders)],['Customers',n(k.customers)],['Average order',n(k.aov)],['Gross profit',n(k.grossProfit)],['Repeat rate',pc(k.repeatRate)]]).map(([t,v])=><div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
   <h3>Monthly revenue</h3>
   {mo.length?<div className="card"><ResponsiveContainer width="100%" height={260}><BarChart data={mo}><XAxis dataKey="month"/><YAxis width={70}/><Tooltip/><Bar dataKey="revenue" fill="#1d4ed8" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></div>:<p>The chart needs one complete month.</p>}
   <h3>Forecast</h3>
   {fc?<><Table head={['Month ahead','Revenue']} rows={fc.map((v,i)=>[i+1,n(v)])}/><p>Straight-line trend; ignores seasonality and is not a guarantee.</p></>:<p>Forecasting needs at least 3 complete months.</p>}
   <h3>Recommendations</h3>
   {adv.length?adv.map(a=><article key={a.issue}><h4>{a.issue} ({a.priority} priority)</h4><p>{a.evidence}</p><p>Rule: {a.rule}</p><p><b>{a.action}</b></p><small>Limitation: {a.limit}</small></article>):<p>No rule was triggered by this data.</p>}
  </>;
 };
 return <div className="shell"><nav aria-label="Sections">{pages.map(p=><a key={p} href={'#'+p} aria-current={p===page?'page':undefined}>{p}</a>)}</nav><section><h2>{page}</h2>{body()}</section></div>;
}
createRoot(document.getElementById('root')!).render(<><header>MarketMind 360</header><main><Gate>{(lines,store)=><Dashboard lines={lines} store={store}/>}</Gate></main></>);
