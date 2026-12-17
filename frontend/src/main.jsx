import React,{useEffect,useMemo,useState,useRef} from 'react';
import{createRoot}from'react-dom/client';
import{createPortal}from'react-dom';
import{ArrowLeft,Plus,Wallet,MapPin,CheckCircle,RefreshCcw,Trash2,CalendarDays,LogOut,Settings,Globe2}from'lucide-react';
import{MapContainer,TileLayer,Marker,Popup,useMap}from'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';


// P101: Planner is isolated from live trips; shared through Neon, no local-only drafts.
const PLANNER_CATEGORIES_P101=['Нощувки/Хотел','Транспорт','Храна и напитки','Развлечения','Други'];
function PlannerP101({req,onClose,onApproved}){
 const [ideas,setIdeas]=useState([]),[selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [draft,setDraft]=useState(null),[item,setItem]=useState({title:'',category:'Нощувки/Хотел',amount:'',note:''});
 const [addingCategory,setAddingCategory]=useState(false),[newCategory,setNewCategory]=useState('');
 const [editingItem,setEditingItem]=useState(null),[swipedItem,setSwipedItem]=useState(null);
 const [expandedPlannerCats,setExpandedPlannerCats]=useState([]);
 const [approveOpen,setApproveOpen]=useState(false),[approveCar,setApproveCar]=useState(true),[approveKm,setApproveKm]=useState(''),[approvedMessage,setApprovedMessage]=useState('');
 const empty=()=>({title:'',start_date:'',end_date:'',notes:'',items:[],custom_categories:[]});
 const refresh=async()=>{const r=await req('/safe/planner');setIdeas(r.ideas||[]);return r.ideas||[]};
 useEffect(()=>{let alive=true;req('/safe/planner').then(r=>{if(alive)setIdeas(r.ideas||[])}).catch(e=>{if(alive)setError(String(e.message||e))});return()=>{alive=false}},[]);
 const edit=(idea)=>{setApproveOpen(false);setApprovedMessage('');setSelected(idea?.id||null);setDraft(idea?{...idea,items:[...(idea.items||[])]}:empty());setError('');setAddingCategory(false);setNewCategory('');setEditingItem(null);setSwipedItem(null);setExpandedPlannerCats([])};
 const save=async()=>{if(!draft?.title.trim())return setError('Въведи име на почивката.');setBusy(true);setError('');try{const result=await req('/safe/planner','POST',{...draft,id:selected||null});const rows=await refresh();const saved=rows.find(x=>x.id===result.id);if(saved){setSelected(saved.id);setDraft({...saved,items:[...(saved.items||[])]})}}catch(e){setError(String(e.message||e))}finally{setBusy(false)}};
 const approve=async()=>{if(!selected||busy)return;setBusy(true);setError('');try{const result=await req('/safe/planner/'+encodeURIComponent(selected)+'/approve','POST',{car_trip:approveCar,start_km:approveCar&&approveKm.trim()?Number(approveKm):null});await refresh();setDraft(null);setSelected(null);setApproveOpen(false);setApprovedMessage('✅ Създадено предстоящо пътуване: '+result.trip_id);await onApproved?.()}catch(e){setError(String(e.message||e))}finally{setBusy(false)}};
 const remove=async()=>{if(!selected||!window.confirm('Да изтрия ли тази идея от Планера?'))return;setBusy(true);try{await req('/safe/planner/'+encodeURIComponent(selected),'DELETE');await refresh();setDraft(null);setSelected(null);setError('')}catch(e){setError(String(e.message||e))}finally{setBusy(false)}};
 const startEditItem=(x,i)=>{setEditingItem(i);setItem({title:x.title||'',category:x.category||'Други',amount:String(x.amount??'').replace('.',','),note:x.note||''});setSwipedItem(null);setError('');};
 const cancelEditItem=()=>{setEditingItem(null);setItem({title:'',category:'Нощувки/Хотел',amount:'',note:''});setError('')};
 const addItem=()=>{const amount=Number(String(item.amount).replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));if(!item.title.trim()||!Number.isFinite(amount)||amount<0)return setError('Въведи описание и валидна сума.');setDraft(d=>({...d,items:editingItem===null?[...d.items,{...item,id:crypto.randomUUID(),amount,title:item.title.trim()}]:d.items.map((x,i)=>i===editingItem?{...x,...item,amount,title:item.title.trim()}:x)}));setEditingItem(null);setItem({title:'',category:'Нощувки/Хотел',amount:'',note:''});setError('')};
 const allCategories=[...new Set([...PLANNER_CATEGORIES_P101,...(draft?.custom_categories||[]),...(draft?.items||[]).map(x=>x.category).filter(Boolean)])];
 const addCategory=()=>{const name=newCategory.trim().replace(/\s+/g,' ');if(!name)return setError('Въведи име на категорията.');if(name.length>50)return setError('Името на категорията трябва да е до 50 символа.');const existing=allCategories.find(c=>c.toLocaleLowerCase('bg-BG')===name.toLocaleLowerCase('bg-BG'));if(existing){setItem(v=>({...v,category:existing}));setAddingCategory(false);setNewCategory('');setError('');return;}setDraft(d=>({...d,custom_categories:[...new Set([...(d.custom_categories||[]),name])]}));setItem(v=>({...v,category:name}));setAddingCategory(false);setNewCategory('');setError('')};
 const total=(draft?.items||[]).reduce((sum,x)=>sum+Number(x.amount||0),0);
 const moneyP=(n)=>new Intl.NumberFormat('bg-BG',{style:'currency',currency:'EUR'}).format(n);
 const byCategoryP=Object.entries((draft?.items||[]).reduce((acc,x)=>{const cat=x.category||'Други';acc[cat]=(acc[cat]||0)+Number(x.amount||0);return acc},{})).sort((a,b)=>b[1]-a[1]);
 return <div className="overlay" onClick={onClose}><section className="dialog p101-planner" role="dialog" aria-modal="true" aria-label="Планер" onClick={e=>e.stopPropagation()}>
 <div className="dialoghead"><h3>🗓️ Планер</h3><button type="button" className="ghost" onClick={onClose}>✕</button></div>
 {!draft?<><button type="button" onClick={()=>edit(null)}>＋ Нова идея</button><div className="p101-list">{ideas.filter(idea=>!idea.approved_trip_id).map(idea=><button type="button" key={idea.id} onClick={()=>edit(idea)}><span><b>{idea.title}{idea.approved_trip_id?' · ✓ Одобрено':''}</b><small>{idea.start_date||'Без дати'} · {(idea.items||[]).length} разхода</small></span><strong>{moneyP((idea.items||[]).reduce((n,x)=>n+Number(x.amount||0),0))}</strong></button>)}</div>{!ideas.some(idea=>!idea.approved_trip_id)&&<p className="muted">Още няма идеи. Започни с хотелска оферта.</p>}</>:
 <><button type="button" className="ghost" onClick={()=>{setDraft(null);setSelected(null);setError('')}}>← Всички идеи</button>
 <label>Име на почивката<input maxLength={100} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))} placeholder="Например Австрия 2027"/></label>
 <div className="p101-dates"><label>От<input type="date" value={draft.start_date||''} onChange={e=>setDraft(d=>({...d,start_date:e.target.value}))}/></label><label>До<input type="date" value={draft.end_date||''} onChange={e=>setDraft(d=>({...d,end_date:e.target.value}))}/></label></div>
 <label>Бележки<textarea rows={2} maxLength={2000} value={draft.notes||''} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))} placeholder="Хотел, линк към оферта, идеи…"/></label>
 <div className="p101-total"><small>ОЧАКВАН БЮДЖЕТ</small><strong>{moneyP(total)}</strong><small>{draft.items.length} планирани разхода</small></div>
 <div className="p101-category-summary"><h4>📊 Разходи по категории</h4>{byCategoryP.length?byCategoryP.map(([name,value],i)=>{const ratio=total>0?Math.max(0,Math.min(100,value/total*100)):0;return <div className="visual-category" key={name}><div className="visual-category-head"><span><i className={'visual-category-dot visual-palette-'+i%5}/>{name}</span><strong>{moneyP(value)}</strong></div><div className="visual-category-bar"><span className={'visual-palette-bg-'+i%5} style={{width:ratio+'%'}}/></div><small>{ratio.toFixed(1)}% от общия бюджет</small></div>}):<p className="muted">Добави разход, за да видиш разбивката по категории.</p>}</div>
 <h4>Разходи и оферти</h4>
 <div className="p101-grouped-expenses">{byCategoryP.map(([category,sum])=>{const entries=draft.items.map((expense,index)=>({expense,index})).filter(({expense})=>(expense.category||'Други')===category);const expanded=expandedPlannerCats.includes(category);return <div className="p101-group" key={category}>
 <button type="button" className="p101-group-head" aria-expanded={expanded} onClick={()=>setExpandedPlannerCats(old=>old.includes(category)?old.filter(c=>c!==category):[...old,category])}>
 <span className="p101-group-icon">{category.includes('Хотел')||category.includes('Нощув')?'🏨':category.includes('Транспорт')?'🚗':category.includes('Храна')?'🍔':category.includes('Развлеч')?'🎟️':'🧾'}</span>
 <span className="p101-group-name"><b>{category}</b><small>{entries.length} {entries.length===1?'разход':'разхода'}</small></span><strong>{moneyP(sum)}</strong><span className="p101-group-chevron">{expanded?'⌃':'⌄'}</span></button>
 {expanded&&<div className="p101-group-entries">{entries.map(({expense:x,index:i})=><div className="p101-group-entry" key={x.id||i}><div className="p101-group-entry-main"><b>{x.title}</b>{x.note&&<small>{x.note}</small>}</div><div className="p101-group-entry-right"><strong>{moneyP(x.amount)}</strong><div className="p101-group-entry-actions"><button type="button" aria-label="Редактирай разход" onClick={()=>startEditItem(x,i)}>✎</button><button type="button" aria-label="Изтрий разход" onClick={()=>{setDraft(d=>({...d,items:d.items.filter((_,j)=>j!==i)}));if(editingItem===i)cancelEditItem()}}>×</button></div></div></div>)}</div>}
 </div>})}</div>
 <div className="p101-add">{editingItem!==null&&<div className="p101-edit-head"><b>Редакция на разход</b><button type="button" className="ghost" onClick={cancelEditItem}>Отказ</button></div>}<label>Разход / оферта<input value={item.title} onChange={e=>setItem(v=>({...v,title:e.target.value}))} placeholder="Хотел, гориво, винетка…"/></label><div className="p101-dates"><label>Категория<select value={item.category} onChange={e=>{if(e.target.value==='__add_category__'){setAddingCategory(true);return;}setItem(v=>({...v,category:e.target.value}));setAddingCategory(false)}}>{allCategories.map(c=><option key={c} value={c}>{c}</option>)}<option value="__add_category__">＋ Добави категория</option></select></label><label>Сума (€)<input type="text" inputMode="decimal" value={item.amount} onChange={e=>setItem(v=>({...v,amount:e.target.value}))} placeholder="0,00"/></label></div>{addingCategory&&<div className="p101-new-category"><label>Нова категория<input maxLength={50} autoFocus value={newCategory} onChange={e=>setNewCategory(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addCategory()}}} placeholder="Например Ски карти"/></label><div className="p101-category-buttons"><button type="button" onClick={addCategory}>＋ Добави</button><button type="button" className="ghost" onClick={()=>{setAddingCategory(false);setNewCategory('')}}>Отказ</button></div></div>}<label>Бележка / линк<input value={item.note} onChange={e=>setItem(v=>({...v,note:e.target.value}))}/></label><button type="button" className="outline" onClick={addItem}>{editingItem===null?"＋ Добави към плана":"✓ Запази промяната"}</button></div>
 <div className="p101-actions">{!draft.approved_trip_id&&selected&&<button type="button" className="outline" disabled={busy} onClick={()=>{setApproveOpen(true);setError('')}}>✓ Одобри и създай пътуване</button>}{draft.approved_trip_id&&<p className="muted">✓ Одобрено · Пътуване: {draft.approved_trip_id}</p>}{!draft.approved_trip_id&&<button type="button" disabled={busy} onClick={save}>{busy?'Записвам…':'💾 Запази плана'}</button>}{selected&&!draft.approved_trip_id&&<button type="button" className="ghost" disabled={busy} onClick={remove}>Изтрий идея</button>}</div></>}
 {approveOpen&&<div className="p101-approve" style={{border:'1px solid var(--border)',borderRadius:12,padding:12,marginTop:12}}><h4>Одобряване на пътуването</h4><p>{draft.title} · {draft.start_date} – {draft.end_date} · {moneyP(total)}</p><label>Пътуване<select value={approveCar?'yes':'no'} onChange={e=>setApproveCar(e.target.value==='yes')}><option value="yes">С автомобил</option><option value="no">Без автомобил</option></select></label>{approveCar&&<label>Начален километраж (може и по-късно)<input type="number" min="0" step="1" value={approveKm} onChange={e=>setApproveKm(e.target.value)} placeholder="По желание"/></label>}<p className="muted">Бюджетът ще се прехвърли по категории. Реални разходи няма да се създават.</p><div className="p101-actions"><button type="button" disabled={busy||!draft.start_date||!draft.end_date||!!(approveCar&&approveKm.trim()&&(!Number.isInteger(Number(approveKm))||Number(approveKm)<0))} onClick={approve}>{busy?'Създавам…':'Потвърди и създай'}</button><button type="button" className="ghost" disabled={busy} onClick={()=>setApproveOpen(false)}>Отказ</button></div></div>}{approvedMessage&&<p role="status">{approvedMessage}</p>}
 {error&&<p className="error" role="alert">{error}</p>}</section></div>
}

const apiBase=import.meta.env.VITE_API_URL||'http://localhost:8000';

// P99.21: Do not leave the login screen waiting indefinitely for an external service.
async function authFetch(url, options={}, timeoutMs=18000){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{return await fetch(url,{...options,signal:controller.signal})}
 catch(error){if(error?.name==='AbortError')throw Error('Сървърът не отговори навреме. Входът не е потвърден. Опитай отново след проверка на Render и Google Drive.');throw error}
 finally{clearTimeout(timer)}
}


// Patch 56: encrypted, device-local snapshot. No Google token or API key is saved in the cache.
// A cached snapshot is for display ONLY; network validation is required before any real write.
const FAST_CACHE_KEY='pixelapp_home_snapshot_v56';
const FAST_CACHE_MAX_AGE=7*24*60*60*1000;
async function fastCacheCryptoKey(secret){
 const bytes=new TextEncoder().encode(`${apiBase}\n${secret}`);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return crypto.subtle.importKey('raw',digest,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
async function readFastCache(secret){
 try{
  if(!secret||!globalThis.crypto?.subtle)return null;
  const raw=localStorage.getItem(FAST_CACHE_KEY);if(!raw)return null;
  const record=JSON.parse(raw);
  if(!record||record.v!==56||!Number.isFinite(record.at)||Date.now()-record.at>FAST_CACHE_MAX_AGE||record.at>Date.now()+60000)return null;
  const bytes=Uint8Array.from(atob(record.data),c=>c.charCodeAt(0));
  const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:Uint8Array.from(record.iv)},await fastCacheCryptoKey(secret),bytes);
  const snapshot=JSON.parse(new TextDecoder().decode(decrypted));
  return Array.isArray(snapshot.trips)?{...snapshot,at:record.at}:null;
 }catch(_){return null}
}
async function writeFastCache(secret,snapshot){
 try{
  if(!secret||!globalThis.crypto?.subtle||!Array.isArray(snapshot.trips))return;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},await fastCacheCryptoKey(secret),new TextEncoder().encode(JSON.stringify(snapshot)));
  const data=Array.from(new Uint8Array(ciphertext),b=>String.fromCharCode(b)).join('');
  localStorage.setItem(FAST_CACHE_KEY,JSON.stringify({v:56,at:Date.now(),iv:Array.from(iv),data:btoa(data)}));
 }catch(_){/* Storage limits/privacy mode: app continues normally without a cache. */}
}

const categories=['Храна и напитки','Транспорт','Куче','Други','Нощувки/Хотел','Депозит/Резервация'];
const money=n=>new Intl.NumberFormat('bg-BG',{style:'currency',currency:'EUR'}).format(Number(n||0));
const paymentCategory=r=>String(r?.type||'')==='deposit'&&(!r?.category||r.category==='Депозит/Резервация')?'Нощувки/Хотел':(r?.category||'Други');

const asDate=s=>{if(!s||String(s).toLowerCase()==='nan')return null;const m=String(s).match(/^(\d{2})\.(\d{2})\.(\d{4})$/);if(!m)return null;const d=new Date(Number(m[3]),Number(m[2])-1,Number(m[1]));return Number.isNaN(d.getTime())?null:d};
const isoDay=d=>{const x=new Date(d);x.setHours(0,0,0,0);return x};
function tripState(t){const s=t.settings||{},today=isoDay(new Date()),start=asDate(s.start_date),end=asDate(s.end_date),car=s.car_trip==='Да',finished=car?Number(s.end_km||0)>0:String(s.trip_finished||'').trim().toLowerCase()==='да';if(finished||(end&&today>end))return 'finished';if(start&&start>today)return 'upcoming';return 'active'}
const statusText={active:'Активно',upcoming:'Предстоящо',finished:'Приключено'};
const statusDot={active:'🟢',upcoming:'🟡',finished:'🔴'};

// SVG-free markers: Leaflet's default marker assets need bundler configuration.
const homePin=L.divIcon({className:'pixel-pin',html:'<span aria-hidden="true">📍</span>',iconSize:[30,36],iconAnchor:[15,32],popupAnchor:[0,-27]});
function FitPlaces({points}){
 const map=useMap();
 useEffect(()=>{
   if(!points.length)return;
   const bounds=L.latLngBounds(points.map(p=>[p.lat,p.lon]));
   if(bounds.isValid()){
     if(points.length===1)map.setView(bounds.getCenter(),9);
     else map.fitBounds(bounds,{padding:[25,25],maxZoom:10});
   }
 },[map,points]);
 return null;
}
function FocusRoutePoint({target}){
 const map=useMap();
 useEffect(()=>{if(target && Number.isFinite(target.lat) && Number.isFinite(target.lon)){
  map.flyTo([target.lat,target.lon],Math.max(map.getZoom(),10),{duration:0.65});
 }},[map,target]);
 return null;
}
function HomePlaces({points}){
 const safe=points.filter(p=>Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))&&Math.abs(Number(p.lat))<=90&&Math.abs(Number(p.lon))<=180).map(p=>({...p,lat:Number(p.lat),lon:Number(p.lon)}));
 return <section className="home-places"><div className="home-places-head"><b>🌍 МОИТЕ МЕСТА</b><span>{safe.length} места</span></div>
 {safe.length ? <MapContainer center={[safe[0].lat,safe[0].lon]} zoom={6} scrollWheelZoom={false} className="home-places-map"><TileLayer attribution='&copy; OpenStreetMap contributors' url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'/><FitPlaces points={safe}/>{safe.map((p,i)=><Marker key={`${p.trip_id}-${i}`} position={[p.lat,p.lon]} icon={homePin}><Popup><strong>{p.title||'Място'}</strong><div>{p.trip_name||p.trip_id}</div></Popup></Marker>)}</MapContainer> : <p className="muted">Няма записани места за показване.</p>}
 </section>;
}



function ExpenseHistory({rows,onExpenseAction,onAddExpense,addExpenseDisabled=false,budgetTotal=0}) {
 // P91.8: Lightweight row controls; no backend changes or new write paths.

 const [search,setSearch]=useState('');
 const [category,setCategory]=useState('all');
 const [kind,setKind]=useState('all');
 const [view,setView]=useState('categories');
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [expanded,setExpanded]=useState({});
 const amount=r=>{const n=Number(r.amount);return Number.isFinite(n)?n:0};
 const isPayment=r=>['expense','deposit'].includes(String(r.type||'').toLowerCase());
 const categoryName=paymentCategory;
 const all=rows.filter(isPayment);
 const canChange=r=>onExpenseAction&&((r._neonRowId&&Number(r._neonVersion)>0&&['expense','deposit'].includes(String(r.type))&&!/\[(?:ПРОПУСНАТО\s+ГОРИВО|ГОРИВО\s+БЕЗ\s+СТОЙНОСТ)\]/i.test(String(r.description||'')))||(!r._neonRowId&&r._original!==false&&!r._temporary&&!r._temporaryEdited&&String(r.type)==='expense'&&String(r.description||'').startsWith('[P62] ')&&['0','0.0','0.00',''].includes(String(r.liters??''))&&['0','0.0','0.00',''].includes(String(r.current_km??''))));
 const options=Array.from(new Set(all.map(categoryName))).sort((a,b)=>a.localeCompare(b,'bg'));
 const visible=all.filter(r=>{
  if(category!=='all'&&categoryName(r)!==category)return false;
  if(kind!=='all'&&String(r.type)!==kind)return false;
  const q=search.trim().toLocaleLowerCase('bg');
  return !q||[r.date,r.description,r.category,categoryName(r),r.amount].join(' ').toLocaleLowerCase('bg').includes(q);
 });
 const total=visible.reduce((sum,r)=>sum+amount(r),0);
 const groups=options.map(name=>({name,items:visible.filter(r=>categoryName(r)===name)})).filter(g=>g.items.length).sort((a,b)=>b.items.reduce((n,r)=>n+amount(r),0)-a.items.reduce((n,r)=>n+amount(r),0));
 const categoryIcon=name=>name==='Транспорт'?'🚗':name==='Храна и напитки'?'🍔':name==='Нощувки/Хотел'?'🏨':name==='Депозит/Резервация'?'💳':name==='Куче'?'🐾':'☀️';
 const colors=['#65c9ed','#e6b768','#b49cff','#7fd4ad','#e698b0','#9caebd'];
 const renderItem=(r,i)=>{
  const raw=String(r.description||'Без описание');
  const manual=/\[(?:ПРОПУСНАТО\s+ГОРИВО|ГОРИВО\s+БЕЗ\s+СТОЙНОСТ)\]/i.test(raw);
  const fuel=/\[(?:ПЪЛНО|ПЪЛЕН|ЧАСТИЧНО)\s+ЗАРЕЖДАНЕ\]/i.test(raw);
  const full=/\[(?:ПЪЛНО|ПЪЛЕН)\s+ЗАРЕЖДАНЕ\]/i.test(raw);
  const stage=raw.match(/(?:Реален разход:|Разход:)\s*([0-9.,]+)\s*л\s*\/\s*100/i);
  // P90.5.8: presentation only. Keep the original description and its P72 link intact in Drive.
  const clean=raw.replace(/\[P72:[^\]]*\]/gi,'')
    .replace(/\[(?:ПЪЛНО|ПЪЛЕН|ЧАСТИЧНО)\s+ЗАРЕЖДАНЕ\]/gi,'')
    .replace(/\[(?:ПРОПУСНАТО\s+ГОРИВО|ГОРИВО\s+БЕЗ\s+СТОЙНОСТ)\]/gi,'')
    .replace(/\(Етап:.*?\)/gi,'').trim();
  const litersFromDescription=manual?raw.match(/Добавени\s*([0-9]+(?:[.,][0-9]+)?)\s*литра/i):null;
  const liters=Number(r.liters)>0?Number(r.liters):litersFromDescription?Number(litersFromDescription[1].replace(',','.')):0;
  const title=manual?(/ПРОПУСНАТО\s+ГОРИВО/i.test(raw)?'Пропуснато гориво':'Гориво без стойност'):(clean||'Гориво');
  const date=String(r.date||'Без дата');
  const details=[liters>0?`${liters.toLocaleString('bg-BG',{maximumFractionDigits:2})} л`:null,Number(r.current_km)>0?`${Number(r.current_km).toLocaleString('bg-BG')} км`:null,stage?`${stage[1]} л/100 км`:null].filter(Boolean).join(' · ');
  return <div key={`${r._key||r.date||'row'}-${i}`} className="p29-expense-item">
    <div className="p29-expense-info"><strong>{(fuel||manual)?'⛽ ':''}{title}</strong><small>{date}{r._original===false?' · Временно':''}</small>
      {fuel&&<span className={'p29-fuel-tag '+(full?'full':'partial')}>{full?'Пълно зареждане':'Частично зареждане'}</span>}
      {manual&&<span className="p29-fuel-tag manual">{Number(r.amount)>0?'Ръчно добавено':'Без стойност'}</span>}
      {details&&<small className="p29-expense-extra">{details}</small>}
    </div><div className="p918-amount-actions"><b>{money(amount(r))}</b>{canChange(r)&&<div className="p918-compact-actions"><button type="button" title="Редактирай разход" aria-label="Редактирай разход" onClick={()=>onExpenseAction('edit',r)}>✎</button><button type="button" title="Изтрий разход" aria-label="Изтрий разход" className="p918-delete" onClick={()=>onExpenseAction('delete',r)}>×</button></div>}</div>
  </div>;
 };
 return <div className="travel-card p29-expense-history">
  <style>{`.p918-amount-actions{display:flex;align-items:flex-end;flex-direction:column;gap:4px;flex-shrink:0;min-width:0}.p918-compact-actions{display:flex;align-items:center;gap:6px;justify-content:flex-end}.p918-compact-actions button{width:34px;height:34px;min-height:34px;min-width:34px;display:grid;place-items:center;padding:0;border-radius:10px;border:1px solid rgba(145,170,190,.32);background:rgba(110,145,175,.09);color:inherit;font-size:19px;line-height:1;box-shadow:none}.p918-compact-actions .p918-delete{color:#e99a9a;font-size:24px}.p918-compact-actions button:focus-visible{outline:2px solid currentColor;outline-offset:2px}.p29-expense-item{overflow:visible}.p9184-focused-dialog{width:min(440px,calc(100vw - 28px));max-height:85dvh;overflow-y:auto}.p9184-focused-dialog .quick-demo-form{padding-top:2px}`}</style>
  <div className="p29-expense-heading p9912-expense-heading"><h3 className="p997-section-title">💳 Моите разходи</h3>{onAddExpense&&<button type="button" className="p9912-add-expense" title="Добави разход" aria-label="Добави разход" disabled={addExpenseDisabled} onClick={onAddExpense}><Plus size={20} strokeWidth={2.5} aria-hidden="true"/></button>}</div>
  <div className="p9980-summary" aria-label="Обобщение на разходите">
   <div className="p9980-summary-top"><small>{category==='all'&&kind==='all'&&!search.trim()?'ОБЩО ПОХАРЧЕНО':'ПО ИЗБРАНИТЕ ФИЛТРИ'}</small>{budgetTotal>0&&<span className="p9980-budget-pill">{(total/budgetTotal*100).toLocaleString('bg-BG',{maximumFractionDigits:1})}% от бюджета</span>}</div>
   <strong className="p9980-summary-value">{money(total)}</strong>
   <div className="p9980-summary-bottom"><span>{visible.length}{visible.length!==all.length?` от ${all.length}`:''} {visible.length===1?'плащане':'плащания'}</span>{(category!=='all'||kind!=='all'||search.trim())&&<button type="button" className="p9980-reset" onClick={()=>{setCategory('all');setKind('all');setSearch('')}}>Изчисти филтрите</button>}</div>
   {budgetTotal>0&&<div className="p9980-budget-track" role="progressbar" aria-label="Показани разходи като част от бюджета" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.max(0,Math.round(total/budgetTotal*100)))}><span style={{width:Math.min(100,Math.max(0,total/budgetTotal*100))+'%'}}/></div>}
  </div>
  <div className="p9980-filter-area">
   <div className="p9980-search-bar"><input type="search" aria-label="Търси разход" placeholder="Търси разход…" value={search} onChange={e=>setSearch(e.target.value)}/><button type="button" className={'p9980-filter-toggle'+(filtersOpen?' is-open':'')} aria-expanded={filtersOpen} aria-controls="p9980-filter-details" onClick={()=>setFiltersOpen(v=>!v)}>☷ Филтри{(category!=='all'||kind!=='all')?' •':''}</button></div>
   {filtersOpen&&<div id="p9980-filter-details" className="p9980-filter-details"><label>Категория<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Всички категории</option>{options.map(c=><option value={c} key={c}>{c}</option>)}</select></label><label>Вид<select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">Всички плащания</option><option value="expense">Разходи</option><option value="deposit">Депозити</option></select></label></div>}
  </div>
  <div className="p29-view-tabs"><button type="button" className={view==='categories'?'selected':''} onClick={()=>setView('categories')}>◫ По категории</button><button type="button" className={view==='timeline'?'selected':''} onClick={()=>setView('timeline')}>☷ Хронология</button></div>
  {visible.length?view==='categories'?<div className="p29-category-stack">{groups.map((g,i)=>{
   const opened=expanded[g.name]??false;
   const subtotal=g.items.reduce((n,r)=>n+amount(r),0);
   return <section className="p29-category-card" key={g.name}>
    <button type="button" className="p29-category-head" onClick={()=>setExpanded(prev=>({...prev,[g.name]:!(prev[g.name]??false)}))} aria-expanded={opened}>
     <span className="p29-category-icon" style={{background:colors[options.indexOf(g.name)%colors.length]+'22'}}>{categoryIcon(g.name)}</span>
     <span className="p29-category-title"><strong>{g.name}</strong><small>{g.items.length} {g.items.length===1?'разход':'разхода'}</small></span>
     <span className="p29-category-value"><b>{money(subtotal)}</b><small>{opened?'⌃':'⌄'}</small></span>
    </button>
    {opened&&<div className="p29-category-entries">{[...g.items].reverse().map(renderItem)}</div>}
   </section>;
  })}</div>:<div className="p29-timeline">{[...visible].reverse().map(renderItem)}</div>:<p className="muted">Няма разходи за избраните филтри.</p>}
 </div>;
}

// Fuel history mirrors the original Streamlit comparison: amount/liters versus the immediately previous record.
function FuelHistory({rows,expensiveFuelPrice=1.8}) {
 const [selected,setSelected]=useState(0);
 const num=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:0};
 const manualPattern=/\[(?:ПРОПУСНАТО\s+ГОРИВО|ГОРИВО\s+БЕЗ\s+СТОЙНОСТ)\]/i;
 const all=rows.filter(r=>String(r.category)==='Транспорт'&&String(r.type)==='expense').map((r,i)=>{
  const desc=String(r.description||'');let l=num(r.liters);let manual=manualPattern.test(desc);
  if(manual){const m=desc.match(/Добавени\s*([0-9]+(?:[.,][0-9]+)?)\s*литра/i);if(m)l=num(m[1]);}
  return {...r,_index:i,_liters:l,_manual:manual,_price:l>0&&num(r.amount)>0?num(r.amount)/l:0};
 }).filter(r=>r._liters>0).reverse();
 const normalCount=all.filter(r=>!r._manual).length;
 const manualCount=all.length-normalCount;
 const fmt=n=>num(n).toLocaleString('bg-BG',{minimumFractionDigits:2,maximumFractionDigits:2});
 return <div className="travel-card fuel-history-card"><style>{`.fuel-history-card .fuel-analysis-grid b.p998-price-high{color:#fb7185!important;-webkit-text-fill-color:#fb7185!important}.fuel-history-card .fuel-analysis-grid b.p998-price-ok{color:#34d399!important;-webkit-text-fill-color:#34d399!important}.fuel-history-card .fuel-analysis-grid b.p998-price-unknown{color:inherit!important}`}</style><h3 className="p35-history-heading">🧾 История на горивото</h3><div className="p35-history-counters"><span>⛽ Зареждания: <b>{normalCount}</b></span><span>✍️ Ръчно: <b>{manualCount}</b></span></div>
 {all.length?<>{all.slice(selected,selected+1).map((r,offset)=>{
  const i=selected+offset;
  const prev=all[i+1],prevPrice=prev?prev._price:0,delta=r._price-prevPrice;
  const label=r._manual?'РЪЧНО ДОБАВЕНО ГОРИВО':/\[ПЪЛНО\s+ЗАРЕЖДАНЕ\]/i.test(String(r.description||''))?'ПЪЛНО ЗАРЕЖДАНЕ':/\[ЧАСТИЧНО\s+ЗАРЕЖДАНЕ\]/i.test(String(r.description||''))?'ЧАСТИЧНО ЗАРЕЖДАНЕ':'ЗАРЕЖДАНЕ';
  const clean=String(r.description||'').replace(/^\[(?:ПЪЛНО\s+ЗАРЕЖДАНЕ|ЧАСТИЧНО\s+ЗАРЕЖДАНЕ)\]\s*/i,'').trim();
  const opened=true;
  let comparison='Няма предишно зареждане за сравнение.';
  let tone='neutral';
  if(prev){if(r._price<=0){comparison='Няма цена за сравнение — въведени са само литрите.';}
   else if(prevPrice>0){tone=delta<0?'cheaper':delta>0?'dearer':'neutral';comparison=delta<0?`€${fmt(Math.abs(delta))}/л по-евтино · предишно €${fmt(prevPrice)}/л → сега €${fmt(r._price)}/л`:delta>0?`€${fmt(delta)}/л по-скъпо · предишно €${fmt(prevPrice)}/л → сега €${fmt(r._price)}/л`:`Същата цена · €${fmt(r._price)}/л`;}}
  const real=String(r.description||'').match(/(?:Реален разход:|Разход:)\s*([0-9]+(?:[.,][0-9]+)?)/i);
  if(r._manual){
   return <div className="p33-manual-card" key={`${r._index}-${r.date}`}>
    <div className="p33-manual-head"><span>✍️ Пропуснато гориво</span><span className="p33-manual-tag">Ръчно</span></div>
    <div className="p33-manual-amount">{fmt(r._liters)} <small>л</small></div>
    <div className="p33-manual-footer"><span>{r.date||'Без дата'}</span><strong>{num(r.amount)>0?money(r.amount):'Без известна сума'}</strong></div>
   </div>;
  }
  return <div className={'fuel-history-item'+(opened?' is-open':'')} key={`${r._index}-${r.date}`}>
    <div className="fuel-history-summary">
     <span className="fuel-history-left"><span className={'fuel-history-kind'+(label==='ПЪЛНО ЗАРЕЖДАНЕ'?' is-full':'')}>{label}</span><strong>{clean||'Гориво'}</strong><small>{r.date||'Без дата'}{!r._manual&&num(r.current_km)>0?' · '+num(r.current_km).toLocaleString('bg-BG')+' км':''}</small></span>
     <span className="fuel-history-right"><b>{fmt(r._liters)} л</b><strong>{num(r.amount)>0?money(r.amount):'—'}</strong></span>
    </div>
    {opened&&<div className="fuel-history-analysis"><div className="fuel-analysis-grid">
     <div><small>Литри</small><b className="fuel-blue">{fmt(r._liters)} <em>л</em></b></div>
     <div><small>Стойност</small><b className="fuel-gold">{num(r.amount)>0?money(r.amount):'—'}</b></div>
     <div><small>Цена / л</small><b className={r._price>0?(r._price>Number(expensiveFuelPrice)?'p998-price-high':'p998-price-ok'):'p998-price-unknown'}>{r._price>0?`€${fmt(r._price)}`:'—'}</b></div>
     <div><small>Километраж</small><b>{!r._manual&&num(r.current_km)>0?num(r.current_km).toLocaleString('bg-BG')+' км':'—'}</b></div>
    </div>
    {real&&<p className="fuel-analysis-stage">🚗 Реален разход за етапа: {real[1].replace(',','.')} л/100 км</p>}
    <div className={'fuel-analysis-compare '+tone}>{comparison}</div>
    {r._manual&&<small className="fuel-analysis-hint">Ръчно добавено гориво — не е записана стойност или километраж.</small>}
    </div>}
   </div>;
 })}<nav className="fuel-history-pager" aria-label="Преглед на зареждания"><button type="button" aria-label="Предишно зареждане" disabled={selected===0} onClick={()=>setSelected(i=>Math.max(0,i-1))}>‹</button><span><strong>{Math.min(selected+1,all.length)} / {all.length}</strong><small>Запис за гориво</small></span><button type="button" aria-label="Следващо зареждане" disabled={selected>=all.length-1} onClick={()=>setSelected(i=>Math.min(all.length-1,i+1))}>›</button></nav></>:<p className="muted">Няма записани зареждания с литри.</p>}
 </div>;
}

// Patch 71: confirmed full-to-full consumption, independently derived from stored fuel rows.
// First full tank is a reference point, not a measured stage. Partial refills between
// two full tanks are included in the second full tank's measured fuel.
function confirmedFuelStage(rows,startKm){
 const number=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:0};
 const readings=(rows||[]).filter(r=>String(r.type)==='expense'&&String(r.category)==='Транспорт'&&number(r.liters)>0&&number(r.current_km)>0)
  .map(r=>({km:number(r.current_km),liters:number(r.liters),desc:String(r.description||'')}))
  .sort((a,b)=>a.km-b.km);
 let lastFull=null,partial=0,latest=null;
 for(const r of readings){
  if(r.km<number(startKm))continue; // Initial full refill at starting odometer is a valid reference point.
  const full=/\[ПЪЛН(?:О|ЕН)\s+ЗАРЕЖДАНЕ\]/i.test(r.desc);
  const part=/\[ЧАСТИЧНО\s+ЗАРЕЖДАНЕ\]/i.test(r.desc);
  if(!full&&!part)continue;
  if(full){
   if(lastFull&&r.km>lastFull.km){
    const distance=r.km-lastFull.km;
    const usedLiters=partial+r.liters;
    latest={distance,liters:usedLiters,consumption:usedLiters/distance*100,fromKm:lastFull.km,toKm:r.km};
   }
   lastFull=r;partial=0;
  }else if(lastFull){partial+=r.liters}
 }
 return latest;
}

// Пач 27: обща временна памет за пробните разходи; никога не изпраща POST към Drive.
const blankExpenseDraft=()=>({newRows:[],edits:{},deleted:[],baseRows:[]});
const paymentRow=r=>['expense','deposit'].includes(String(r.type||'').toLowerCase());
// Temporary fuel edits are recalculated in odometer order so a later full tank
// never displays an obsolete real-consumption value after deleting/editing a refill.
function recalculateFuelStages(rows){
 const number=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
 const fuel=rows.map((r,i)=>({...r,_position:i})).filter(r=>r.type==='expense'&&r.category==='Транспорт'&&number(r.liters)>0&&number(r.current_km)>0).sort((a,b)=>number(a.current_km)-number(b.current_km));
 const replacements=new Map();let priorFull=null;let partialLiters=0;
 for(const r of fuel){
  const raw=String(r.description||'');
  const isFull=/\[ПЪЛН(?:О|ЕН)\s+ЗАРЕЖДАНЕ\]/i.test(raw);
  const isPartial=/\[ЧАСТИЧНО\s+ЗАРЕЖДАНЕ\]/i.test(raw);
  if(!isFull&&!isPartial)continue;
  if(isFull){
   const clean=raw.replace(/\s*\(Етап:\s*[^)]*?Реален разход:\s*[^)]*\)/gi,'').trim();
   let next=clean;
   if(priorFull){const dist=number(r.current_km)-number(priorFull.current_km);const liters=partialLiters+number(r.liters);
    if(dist>0&&liters>0)next+=` (Етап: ${Math.round(dist)}км, Реален разход: ${(liters/dist*100).toFixed(1)}л/100км)`;
   }
   replacements.set(r._position,{...rows[r._position],description:next});priorFull=r;partialLiters=0;
  }else if(priorFull){partialLiters+=number(r.liters)}
 }
 return rows.map((r,i)=>replacements.get(i)||r);
}
function applyExpenseDraft(rows,draft){
 if(!draft)return rows||[];
 let paymentIndex=0;
 const output=[];
 for(const row of rows||[]){
  if(!paymentRow(row)){output.push(row);continue;}
  const id=`old-${paymentIndex++}`;
  if((draft.deleted||[]).includes(id))continue;
  const change=(draft.edits||{})[id]||{};
  output.push({...row,...change,_temporaryEdited:Object.keys(change).length>0});
 }
 const merged=output.concat((draft.newRows||[]).map(r=>({...r,_temporary:true})));
 const originalPayments=(rows||[]).filter(paymentRow);
 const fuelTouched=(draft.newRows||[]).some(r=>Number(r.liters)>0) ||
  (draft.deleted||[]).some(key=>{const i=Number(String(key).replace('old-',''));return Number(originalPayments[i]?.liters)>0;}) ||
  Object.keys(draft.edits||{}).some(key=>{const i=Number(String(key).replace('old-',''));return Number(originalPayments[i]?.liters)>0||Number(draft.edits[key]?.liters)>0;});
 return fuelTouched?recalculateFuelStages(merged):merged;
}
function expenseDraftDelta(draft){
 if(!draft)return 0;
 const original=(draft.baseRows||[]).filter(paymentRow);
 const before=original.reduce((sum,r)=>sum+Number(r.amount||0),0);
 const after=applyExpenseDraft(original,draft).filter(paymentRow).reduce((sum,r)=>sum+Number(r.amount||0),0);
 return after-before;
}
function hasExpenseChanges(draft){return !!draft&&((draft.newRows||[]).length>0||(draft.deleted||[]).length>0||Object.keys(draft.edits||{}).length>0)}

// Budget insight panel: follows Streamlit's daily-pace exclusions and calendar logic.
function BudgetInsights({rows,settings,budgetTotal,globalBudget,budgetEntries,budgetScopedCosts,allCosts,byCat,onEdit}) {
 const validDate=value=>{const m=String(value||'').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/);if(m){const d=new Date(+m[3],+m[2]-1,+m[1]);return d.getFullYear()===+m[3]&&d.getMonth()===+m[2]-1?d:null}const iso=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(iso){const d=new Date(+iso[1],+iso[2]-1,+iso[3]);return d.getFullYear()===+iso[1]&&d.getMonth()===+iso[2]-1?d:null}return null};
 const start=validDate(settings.start_date),end=validDate(settings.end_date);
 const today=new Date();today.setHours(0,0,0,0);
 const calendarOk=!!(start&&end&&end>=start);
 const totalDays=calendarOk?Math.max(1,Math.round((end-start)/86400000)+1):1;
 const elapsedDays=calendarOk?Math.max(1,Math.min(totalDays,Math.floor((today-start)/86400000)+1)):1;
 const remainingDays=calendarOk?Math.max(0,totalDays-elapsedDays):null;
 const hasBudget=budgetTotal>0;
 const spent=budgetScopedCosts,remaining=budgetTotal-spent,pct=hasBudget?spent/budgetTotal*100:0;
 const spendRows=rows.filter(r=>['expense','deposit'].includes(String(r.type||'').toLowerCase()));
 // Streamlit: daily spending is on-site spending excluding hotel payments;
 // deposits are not part of on-site spending.
 const dailySpent=Math.max(0,spendRows.filter(r=>r.type==='expense'&&r.category!=='Нощувки/Хотел').reduce((sum,r)=>sum+Number(r.amount||0),0));
 const hotelSpend=spendRows.filter(r=>r.type==='expense'&&r.category==='Нощувки/Хотел').reduce((sum,r)=>sum+Number(r.amount||0),0);
 const deposits=spendRows.filter(r=>r.type==='deposit').reduce((sum,r)=>sum+Number(r.amount||0),0);
 const hotelBudget=budgetEntries.find(b=>b.category==='Нощувки/Хотел');
 const nonHotelDeposits=spendRows.filter(r=>r.type==='deposit'&&paymentCategory(r)!=='Нощувки/Хотел'&&(globalBudget>0||budgetEntries.some(b=>b.category===paymentCategory(r)))).reduce((sum,r)=>sum+Number(r.amount||0),0);
 const dailyPool=globalBudget>0?Math.max(0,budgetTotal-hotelSpend-deposits):Math.max(0,budgetTotal-Number(hotelBudget?.budget||0)-nonHotelDeposits);
 const upcoming=calendarOk&&today<start;
 const dailyTarget=dailyPool/totalDays,actualDaily=dailySpent/elapsedDays,forecast=actualDaily*totalDays,diff=actualDaily-dailyTarget;
 const paceRatio=dailyTarget>0?actualDaily/dailyTarget:0;
 const mood=paceRatio<=.8?'🟢 БЮДЖЕТЪТ ВЪРВИ ДОБРЕ':paceRatio<=1?'🟡 ХАРЧИШ БЛИЗО ДО ПЛАНА':'🔴 ХАРЧИШ ПРЕКАЛЕНО БЪРЗО';
 const dayTotals=new Map();spendRows.forEach(r=>{const d=validDate(r.date);if(!d)return;const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;dayTotals.set(key,(dayTotals.get(key)||0)+Number(r.amount||0))});
 const days=[...dayTotals.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-7).map(([day,amount])=>({day,amount}));
 const maxDay=Math.max(1,...days.map(d=>d.amount));
 const cats=Object.entries(byCat).filter(([,amount])=>amount>0).sort((a,b)=>b[1]-a[1]).slice(0,6);
 const catTotal=Object.values(byCat).reduce((a,b)=>a+Number(b||0),0);
 return <section className="travel-card p36-budget" aria-label="Финансово табло">
  <div className="p36-budget-head p9043-budget-head"><h3 className="p997-section-title">📊 Финансово табло</h3>{onEdit&&<button type="button" className="p9042-edit-link" onClick={onEdit} aria-label="Редактирай бюджета">✎ Редактирай</button>}</div><div className="p9043-budget-mode">{globalBudget>0?'Общ бюджет':'Бюджети по категории'}</div>
  {!hasBudget&&<p className="p36-budget-note">Няма зададен бюджет. Разходите по дни и категории остават достъпни, но дневният план изисква бюджет.</p>}
  <div className="p36-kpis">
   <div><small>ОБЩ БЮДЖЕТ</small><strong className="p36-green">{hasBudget?money(budgetTotal):'—'}</strong><span>{globalBudget>0?'Общ бюджет':'По категории'}</span></div>
   <div><small>ПОХАРЧЕНО</small><strong className="p36-blue">{money(hasBudget?spent:allCosts)}</strong><span>{hasBudget?`${pct.toFixed(1)}% от бюджета`:'Всички разходи'}</span></div>
   <div><small>ОСТАВАЩО</small><strong className={remaining<0?'p36-red':'p36-blue'}>{hasBudget?money(remaining):'—'}</strong><span>{hasBudget?(remaining>=0?'В бюджета':'Над бюджета'):'Няма бюджет'}</span></div>
   <div><small>ОСТАВАЩИ ДНИ</small><strong className="p36-orange">{remainingDays===null?'—':remainingDays}</strong><span>{calendarOk?`от ${totalDays} дни`:'Не са зададени дати'}</span></div>
  </div>
  {hasBudget&&<div className="p36-progress"><div><span>БЮДЖЕТЕН ПРОГРЕС</span><b>{pct.toFixed(1)}%</b></div><div className="p36-progress-track"><span className={remaining<0?'p36-over':''} style={{width:Math.min(100,Math.max(0,pct))+'%'}}/></div></div>}
  <div className="p36-panels">
   <section className="p36-panel"><h4>📈 РАЗХОДИ ПО ДНИ</h4>{days.length?<div className="p36-bars">{days.map(({day,amount})=><div key={day} className="p36-bar-column"><span>{Math.round(amount)} €</span><div className="p36-bar-space"><i style={{height:Math.max(7,amount/maxDay*100)+'%'}}/></div><small>{day.slice(8,10)}.{day.slice(5,7)}</small></div>)}</div>:<p className="muted">Няма достатъчно данни за дневна графика.</p>}<small className="p36-panel-note">Последните до 7 дни със записани разходи</small></section>
   <section className="p36-panel"><h4>📊 ПО КАТЕГОРИЯ</h4>{cats.length?cats.map(([name,value],i)=><div className="p36-category" key={name}><div><span>{name}</span><b>{money(value)}</b></div><div className="p36-cat-track"><i style={{width:(catTotal>0?value/catTotal*100:0)+'%',background:['#36ce83','#4eb6ef','#9f71ff','#ed955a','#f3c962','#67d6ba'][i%6]}}/></div></div>):<p className="muted">Няма разходи по категории.</p>}</section>
   <section className="p36-panel p36-pace"><h4>📅 ДНЕВЕН ТЕМП</h4>{hasBudget&&calendarOk?<><strong>{money(dailyTarget)}</strong><small>планирано на ден</small><div className="p36-pace-details">{upcoming?<div>⏳ Предстоящо пътуване</div>:<><div>Реално: <b>{money(actualDaily)}/ден</b></div><div>Прогноза: <b>{money(forecast)}</b></div></>}<div>Ежедневни разходи: <b>{money(dailySpent)}</b></div><div>Хотел: <b>{money(hotelSpend+spendRows.filter(r=>r.type==='deposit'&&paymentCategory(r)==='Нощувки/Хотел').reduce((sum,r)=>sum+Number(r.amount||0),0))}</b></div><div>Депозити: <b>{money(deposits)}</b></div></div>{upcoming?<div className="p36-pace-state"><b>⏳ ПЪТУВАНЕТО ПРЕДСТОИ</b><span>Дневният темп и прогнозата ще се включат от началната дата.</span><span>Остават за дневни разходи: {money(dailyPool-dailySpent)}</span></div>:<div className="p36-pace-state"><b>{mood}</b><span>{diff<0?`Под плана си с ${money(-diff)}/ден`:diff>0?`Над плана си с ${money(diff)}/ден`:'Точно по плана си'}</span><span>Остават: {money(dailyPool-dailySpent)}</span></div>}<small className="p36-panel-note">Хотелите и депозитите се отчитат в общия бюджет, но са извън дневния темп.</small></>:<p className="muted">За дневен план са нужни бюджет и начална/крайна дата.</p>}</section>
  </div>
 </section>;
}


// P100.02: session-memory cover cache; avoid repeated Google Drive fetch on every card mount.
const p100CoverCache=new Map();
const p100CoverPending=new Map();
const p100CoverGeneration=new Map();
const p100CoverCropCache=new Map();
function p100CoverInvalidate(tripId){
 p100CoverCropCache.delete(String(tripId));
 const prefix=String(tripId)+'|';
 for(const key of [...p100CoverCache.keys(),...p100CoverPending.keys()]){
  if(!key.startsWith(prefix))continue;
  p100CoverGeneration.set(key,(p100CoverGeneration.get(key)||0)+1);
  const old=p100CoverCache.get(key);
  if(old){URL.revokeObjectURL(old);p100CoverCache.delete(key)}
  p100CoverPending.delete(key);
 }
}
// P100.09: one image geometry implementation for editor and displayed covers.
function p100CoverImageStyle(crop,placement){
 const prefix=placement==='hero'?'hero_':'';
 const x=Math.max(0,Math.min(100,Number(crop?.[prefix+'x']??50)));
 const y=Math.max(0,Math.min(100,Number(crop?.[prefix+'y']??50)));
 const zoom=Math.max(1,Math.min(3,Number(crop?.[prefix+'zoom']??1)));
 return {objectPosition:`${x}% ${y}%`,transform:`scale(${zoom})`,transformOrigin:`${x}% ${y}%`};
}
function TripCover({tripId,authHeaders,revision=0,emoji='🏔️',placement='card'}){
 const auth=authHeaders?.Authorization||authHeaders?.['X-API-Key']||'';
 const cacheKey=String(tripId)+'|'+auth;
 const [url,setUrl]=useState(()=>p100CoverCache.get(cacheKey)||'');
 const [crop,setCrop]=useState(()=>p100CoverCropCache.get(String(tripId))||{x:50,y:50,zoom:1,hero_x:50,hero_y:50,hero_zoom:1});
 useEffect(()=>{
  let active=true;
  // Always refresh crop geometry from Neon when a cover mounts or changes.
  // The memory cache is only an immediate placeholder, never the source of truth.
  const existingCrop=p100CoverCropCache.get(String(tripId));
  if(existingCrop)setCrop(existingCrop);
  fetch(`${apiBase}/safe/trip-cover/${encodeURIComponent(tripId)}`,{headers:authHeaders,cache:'no-store'})
   .then(r=>r.ok?r.json():null)
   .then(data=>{if(data&&active){const next={x:data.x??50,y:data.y??50,zoom:data.zoom??1,hero_x:data.hero_x??50,hero_y:data.hero_y??50,hero_zoom:data.hero_zoom??1};p100CoverCropCache.set(String(tripId),next);setCrop(next)}})
   .catch(()=>{});
  const cached=p100CoverCache.get(cacheKey);
  setUrl(cached||'');
  if(cached)return()=>{active=false};
  if(!p100CoverPending.has(cacheKey)){
   const generation=p100CoverGeneration.get(cacheKey)||0;
   const pending=fetch(`${apiBase}/safe/trip-cover/${encodeURIComponent(tripId)}/image`,{headers:authHeaders,cache:'no-store'})
    .then(async r=>{
     if(!r.ok)return '';
     const blob=await r.blob();
     if((p100CoverGeneration.get(cacheKey)||0)!==generation)return '';
     const objectUrl=URL.createObjectURL(blob);
     p100CoverCache.set(cacheKey,objectUrl);
     return objectUrl;
    }).catch(()=>'').finally(()=>{if(p100CoverPending.get(cacheKey)===pending)p100CoverPending.delete(cacheKey)});
   p100CoverPending.set(cacheKey,pending);
  }
  p100CoverPending.get(cacheKey).then(u=>{if(active)setUrl(u)});
  return()=>{active=false};
 },[cacheKey,revision]);
 return <span className="p9999-art" aria-hidden="true">{url?<img className="p100-cover-image" src={url} alt="" style={p100CoverImageStyle(crop,placement)}/>:emoji}</span>;
}

// Reduce large phone photos before upload; originals on the device remain unchanged.
async function p100PreparePhoto(file){
 if(file.size<=7*1024*1024)return file;
 const image=await createImageBitmap(file);
 try{
  let maxEdge=2400,quality=.84;
  for(let attempt=0;attempt<5;attempt++){
   const scale=Math.min(1,maxEdge/Math.max(image.width,image.height));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.width*scale));
   canvas.height=Math.max(1,Math.round(image.height*scale));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   canvas.width=0;canvas.height=0;
   if(!blob)throw Error('Неуспешна обработка на снимката.');
   if(blob.size<=7*1024*1024)return new File([blob],file.name.replace(/\\.[^.]+$/, '')+'.jpg',{type:'image/jpeg'});
   maxEdge=Math.round(maxEdge*.8);quality=Math.max(.65,quality-.07);
  }
  throw Error('Снимката не можа да се намали под допустимия размер.');
 }finally{image.close?.()}
}

// P91: Gallery is loaded only when its tab opens. Images are never cached in app state/storage.
function TripGallery({tripId,authHeaders,onCoverChanged}){
 const [photos,setPhotos]=useState([]),[urls,setUrls]=useState({}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[selected,setSelected]=useState(null),[visibleCount,setVisibleCount]=useState(18),[coverId,setCoverId]=useState('');
 const [cropEditor,setCropEditor]=useState(false),[cropPlacement,setCropPlacement]=useState('card'),[crop,setCrop]=useState({x:50,y:50,zoom:1,hero_x:50,hero_y:50,hero_zoom:1});
 const [heroRatio,setHeroRatio]=useState(2.2);
 const cropDrag=useRef(null);
 const urlsRef=useRef({});
 const selectedIndex=selected?photos.findIndex(p=>p.id===selected.id):-1;
 const showAt=(index)=>{if(index<0||index>=photos.length)return;setSelected(photos[index]);if(index>=visibleCount)setVisibleCount(n=>Math.max(n,index+1));};
 const base=`${apiBase}/gallery/${encodeURIComponent(tripId)}`;
 const load=async()=>{
  setError('');setBusy(true);
  try{
   const r=await fetch(base,{headers:authHeaders,cache:'no-store'});
   if(!r.ok)throw Error(`Не може да се зареди галерията (${r.status}).`);
   const data=await r.json();setPhotos(data.photos||[]);try{const cr=await fetch(`${apiBase}/safe/trip-cover/${encodeURIComponent(tripId)}`,{headers:authHeaders});if(cr.ok){const info=await cr.json();setCoverId(info.photo_id||'');if(info.photo_id){const savedCrop={x:info.x??50,y:info.y??50,zoom:info.zoom??1,hero_x:info.hero_x??50,hero_y:info.hero_y??50,hero_zoom:info.hero_zoom??1};p100CoverCropCache.set(String(tripId),savedCrop);setCrop(savedCrop)}}}catch(_){}
  }catch(e){setError(String(e.message||e))}finally{setBusy(false)}
 };
 useEffect(()=>{setPhotos([]);setVisibleCount(18);setSelected(null);setCropEditor(false);load();return()=>{Object.values(urlsRef.current).forEach(u=>URL.revokeObjectURL(u));urlsRef.current={}}},[tripId]);
 useEffect(()=>{let active=true;
  const stale=Object.keys(urlsRef.current).filter(id=>!photos.some(p=>p.id===id));
  stale.forEach(id=>{URL.revokeObjectURL(urlsRef.current[id]);delete urlsRef.current[id]});
  setUrls({...urlsRef.current});
  (async()=>{
   // Limit concurrent downloads; images load only on the Gallery tab.
   for(const photo of photos.slice(0,visibleCount)){
    if(!active)break;
    if(urlsRef.current[photo.id])continue;
    try{
     const r=await fetch(`${base}/${encodeURIComponent(photo.id)}`,{headers:authHeaders});
     if(!r.ok)continue;
     const blob=await r.blob();if(!active)break;
     urlsRef.current[photo.id]=URL.createObjectURL(blob);
     setUrls({...urlsRef.current});
    }catch(_){/* A failed thumbnail should not block the gallery. */}
   }
  })();
  return()=>{active=false};
 },[photos,tripId,visibleCount]);
 async function addPhotos(event){
  const files=Array.from(event.target.files||[]);event.target.value='';
  if(!files.length)return;
  setBusy(true);setError('');
  try{
   for(const file of files){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Избери JPEG, PNG или WebP снимка.');
    const uploadFile=await p100PreparePhoto(file);
    const r=await fetch(`${base}?filename=${encodeURIComponent(uploadFile.name)}`,{method:'POST',headers:{...authHeaders,'Content-Type':uploadFile.type},body:uploadFile});
    if(!r.ok)throw Error(`Снимката не е записана (${r.status}): ${await r.text()}`);
   }
   await load();
  }catch(e){setError(String(e.message||e));setBusy(false)}
 }
 async function removePhoto(photo){
  if(!window.confirm(`Да преместя „${photo.name}“ в кошчето на Google Drive?`))return;
  setBusy(true);setError('');
  try{
   const r=await fetch(`${base}/${encodeURIComponent(photo.id)}`,{method:'DELETE',headers:authHeaders});
   if(!r.ok)throw Error(`Неуспешно изтриване (${r.status}).`);
   setSelected(null);await load();
  }catch(e){setError(String(e.message||e));setBusy(false)}
 }
 return <section className="travel-card gallery-p91">
   <div className="gallery-p91-head"><div><h3 className="p997-section-title">📸 Галерия</h3></div><label className={'gallery-p91-add'+(busy?' disabled':'')}>
      ＋ Добави<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={addPhotos}/></label></div>
   {error&&<p role="alert" className="error">⚠️ {error}</p>}
   {busy&&<p role="status" className="muted">Обработвам снимките…</p>}
   {!busy&&!photos.length&&<div className="gallery-p91-empty">🖼️ Тук ще се появят снимките от пътуването.</div>}
   <div className="gallery-p91-grid">{photos.slice(0,visibleCount).map((photo,i)=><button type="button" className="gallery-p91-tile" key={photo.id} onClick={()=>setSelected(photo)} aria-label={`Отвори снимка ${i+1}`}><span className="gallery-p91-tile-mark" aria-hidden="true">↗</span>
    {urls[photo.id]?<img src={urls[photo.id]} loading="lazy" alt={photo.name}/>:<span>📷</span>}
   </button>)}</div>
   {photos.length>visibleCount&&<button type="button" className="gallery-p91-more" onClick={()=>setVisibleCount(n=>n+18)}>Покажи още снимки ({photos.length-visibleCount})</button>}
   {selected&&<div className="gallery-p91-viewer" role="dialog" aria-modal="true" aria-label="Преглед на снимка" onClick={()=>setSelected(null)} onKeyDown={e=>{if(e.key==='Escape')setSelected(null);if(e.key==='ArrowLeft')showAt(selectedIndex-1);if(e.key==='ArrowRight')showAt(selectedIndex+1);}}>
    <div className="gallery-p91-viewer-inner" onClick={e=>e.stopPropagation()}>
     <header className="gallery-p91-viewer-top"><div className="gallery-p91-viewer-titles"><strong>📸 Галерия</strong><span>Снимка {selectedIndex+1} от {photos.length}</span></div><button type="button" className="gallery-p91-close" onClick={()=>setSelected(null)} aria-label="Затвори прегледа">✕</button></header>
     <div className="gallery-p91-viewer-photo" onTouchStart={e=>{e.currentTarget.dataset.touchX=String(e.touches[0]?.clientX??0)}} onTouchEnd={e=>{const distance=(e.changedTouches[0]?.clientX??0)-Number(e.currentTarget.dataset.touchX||0);if(Math.abs(distance)>65)showAt(selectedIndex+(distance<0?1:-1));}}>
      {urls[selected.id]?<img src={urls[selected.id]} alt={`Снимка ${selectedIndex+1}`}/>:<p>Зареждам снимката…</p>}
     </div>
     <nav className="gallery-p91-viewer-nav" aria-label="Смяна на снимка"><button type="button" disabled={selectedIndex<=0} onClick={()=>showAt(selectedIndex-1)} aria-label="Предишна снимка">‹</button><span>{selectedIndex+1} / {photos.length}</span><button type="button" disabled={selectedIndex>=photos.length-1} onClick={()=>showAt(selectedIndex+1)} aria-label="Следваща снимка">›</button></nav>
     <div className="p100-cover-actions" onClick={e=>e.stopPropagation()}><button type="button" disabled={busy} onClick={()=>{const existing=coverId===selected.id?p100CoverCropCache.get(String(tripId)):null;setCrop(existing||{x:50,y:50,zoom:1,hero_x:50,hero_y:50,hero_zoom:1});setCropPlacement('card');const heroElement=document.querySelector('.p1004-hero-cover');const bounds=heroElement?.getBoundingClientRect();setHeroRatio(bounds?.width&&bounds?.height?bounds.width/bounds.height:(window.innerWidth>650?4.3:2.2));setCropEditor(true)}}>{coverId===selected.id?'✂️ Нагласи корицата':'🖼️ Използвай за корица'}</button>{coverId===selected.id&&<button type="button" disabled={busy} onClick={async()=>{setBusy(true);try{const r=await fetch(`${apiBase}/safe/trip-cover/${encodeURIComponent(tripId)}`,{method:'DELETE',headers:authHeaders});if(!r.ok)throw Error('Неуспешно премахване');setCoverId('');p100CoverInvalidate(tripId);onCoverChanged?.()}catch(e){setError(String(e.message||e))}finally{setBusy(false)}}}>Премахни корицата</button>}</div>
     {cropEditor&&<div className="p1005-editor" role="dialog" aria-modal="true" aria-label="Нагласи корицата" onClick={e=>e.stopPropagation()}>
      <div className="p1005-editor-panel">
       <div className="p1005-editor-head"><strong>Нагласи корицата</strong><button type="button" onClick={()=>setCropEditor(false)}>✕</button></div>
       <p>Нагласи снимката поотделно за двата изгледа.</p><div className="p1007-crop-tabs"><button type="button" className={cropPlacement==='card'?'active':''} onClick={()=>setCropPlacement('card')}>Начална карта</button><button type="button" className={cropPlacement==='hero'?'active':''} onClick={()=>setCropPlacement('hero')}>Отворено пътуване</button></div>
       <div className={`p1005-crop-frame ${cropPlacement==='hero'?'p1007-hero-preview':'p1007-card-preview'}`} style={cropPlacement==='hero'?{aspectRatio:String(heroRatio)}:undefined} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);cropDrag.current={x:e.clientX,y:e.clientY,startX:cropPlacement==='hero'?crop.hero_x:crop.x,startY:cropPlacement==='hero'?crop.hero_y:crop.y}}} onPointerMove={e=>{if(!cropDrag.current)return;const rect=e.currentTarget.getBoundingClientRect();const d=cropDrag.current;setCrop(v=>{const prefix=cropPlacement==='hero'?'hero_':'';const zoom=v[prefix+'zoom'];return {...v,[prefix+'x']:Math.max(0,Math.min(100,d.startX-(e.clientX-d.x)/rect.width*100/zoom)),[prefix+'y']:Math.max(0,Math.min(100,d.startY-(e.clientY-d.y)/rect.height*100/zoom))}})}} onPointerUp={()=>{cropDrag.current=null}} onPointerCancel={()=>{cropDrag.current=null}}>
        {urls[selected.id]&&<img draggable="false" src={urls[selected.id]} alt="Преглед на корицата" style={p100CoverImageStyle(crop,cropPlacement)}/>}
       </div>
       <label className="p1005-zoom">Увеличение <input type="range" min="1" max="3" step=".05" value={cropPlacement==='hero'?crop.hero_zoom:crop.zoom} onChange={e=>setCrop(v=>({...v,[cropPlacement==='hero'?'hero_zoom':'zoom']:Number(e.target.value)}))}/><span>{(cropPlacement==='hero'?crop.hero_zoom:crop.zoom).toFixed(2)}×</span></label>
       <div className="p1005-editor-buttons"><button type="button" onClick={()=>setCrop(v=>cropPlacement==='hero'?{...v,hero_x:50,hero_y:50,hero_zoom:1}:{...v,x:50,y:50,zoom:1})}>Нулирай</button><button type="button" onClick={()=>setCropEditor(false)}>Отказ</button><button type="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{const r=await fetch(`${apiBase}/safe/trip-cover/${encodeURIComponent(tripId)}`,{method:'POST',headers:{...authHeaders,'Content-Type':'application/json'},body:JSON.stringify({photo_id:selected.id,...crop})});if(!r.ok)throw Error('Неуспешно запазване на корицата');setCoverId(selected.id);p100CoverInvalidate(tripId);p100CoverCropCache.set(String(tripId),crop);onCoverChanged?.();setCropEditor(false)}catch(e){setError(String(e.message||e))}finally{setBusy(false)}}}>Запази</button></div>
       {error&&<p role="alert" className="error">{error}</p>}
      </div>
     </div>}
 <div className="gallery-p91-viewer-bottom"><span>Снимки от пътуването</span><button type="button" className="gallery-p91-delete" disabled={busy} onClick={()=>removePhoto(selected)}>🗑 Изтрий снимката</button></div>
    </div>
   </div>}
  </section>;
}

// P91.9.5: isolated Neon mode inside the real trip tasks screen.
// It never writes the canonical Google Drive tasks or the staged migration snapshot.
function NeonTripTaskLab({tripId,request}){
 const [enabled,setEnabled]=useState(true);
 const [items,setItems]=useState([]);
 const [newTitle,setNewTitle]=useState('');
 const [editing,setEditing]=useState('');
 const [editTitle,setEditTitle]=useState('');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const [lastMs,setLastMs]=useState(null);
 const [importResult,setImportResult]=useState('');
 const eligible=/(тест|test)/i.test(String(tripId||''));
 const path='/safe/neon-task-sandbox/'+encodeURIComponent(tripId);
 const read=async()=>{
  setBusy(true);setNotice('');
  const start=performance.now();
  try{const r=await request(path);setItems(r.tasks||[]);setLastMs(Math.round(performance.now()-start));setNotice('✅ Прочетено от Neon');}
  catch(e){setNotice('⚠️ '+String(e.message||e));}
  finally{setBusy(false)}
 };
 useEffect(()=>{setEnabled(true);setItems([]);setNotice('');setEditing('');void read()},[tripId]);
 const act=async(operation,t=null,title='')=>{
  if(busy)return;
  setBusy(true);setNotice('');
  const start=performance.now();
  try{
   const r=await request('/safe/neon-task-sandbox','POST',{
    trip_id:tripId,operation,item_id:t?.item_id||'',expected_version:t?.version??null,title
   });
   setItems(old=>operation==='add'?[...old,r.task]:operation==='delete'?old.filter(x=>x.item_id!==t.item_id):old.map(x=>x.item_id===t.item_id?r.task:x));
   setNewTitle('');setEditing('');setLastMs(Math.round(performance.now()-start));
   setNotice('✅ '+({add:'Добавено',toggle:'Отметнато',edit:'Редактирано',delete:'Изтрито'}[operation]||'Записано')+' само в Neon');
  }catch(e){setNotice('⚠️ '+String(e.message||e)+' — натисни „Обнови Neon“, ако задачата е променена от другия профил.');}
  finally{setBusy(false)}
 };
 if(!eligible)return null;
 return <div className="travel-card task-preview-panel" style={{marginTop:12}}>
  <h3>📋 Списък със задачи <small style={{fontSize:12,fontWeight:500,opacity:.7}}>⚡ Neon</small></h3>
  
  <div className="task-progress-head"><div><small>ИЗПЪЛНЕНИ ЗАДАЧИ</small><strong>{items.filter(t=>t.done).length} <em>/ {items.length}</em></strong></div><span>{items.length?Math.round(items.filter(t=>t.done).length/items.length*100):0}%</span></div><div className="task-progress-track"><span style={{width:(items.length?items.filter(t=>t.done).length/items.length*100:0)+'%'}}/></div>
  {!enabled?<button type="button" onClick={()=>{setEnabled(true);void read()}}>Отвори Neon тест</button>:<>
   <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:12}}>
    <button type="button" className="ghost" disabled={busy} onClick={()=>void read()}>↻ Обнови</button>
    <button type="button" className="ghost" disabled={busy} onClick={async()=>{
      if(!window.confirm('Копирай оригиналните задачи от Drive само в тестовия Neon списък? Съществуващите Neon задачи ще останат.'))return;
      setBusy(true);setImportResult('');
      try{const r=await request('/safe/neon-task-sandbox/import/'+encodeURIComponent(tripId),'POST',{});
        setImportResult('✅ Копирани '+r.imported+' задачи · проверени '+r.checked+' · Drive без промени · '+r.elapsed_ms+' ms');
        await read();
      }catch(e){setImportResult('⚠️ '+String(e.message||e));}
      finally{setBusy(false)}
    }}>📥 Импортирай от Drive</button>
    {lastMs!==null&&<small className="muted">{lastMs} ms</small>}
   </div>
   <form className="task-preview-form" onSubmit={e=>{e.preventDefault();if(newTitle.trim())void act('add',null,newTitle.trim())}}>
    <input aria-label="Нова тестова Neon задача" maxLength={200} disabled={busy} value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Нова задача…"/>
    <button type="submit" disabled={busy||!newTitle.trim()}>➕ Добави</button>
   </form>
   {items.length===0&&<p className="muted">Няма задачи в Neon.</p>}
   {items.map(t=><div key={t.item_id} className={'task-visual-item task-preview-item'+(t.done?' task-visual-done':'')}>
    <button type="button" className="task-preview-check" disabled={busy} onClick={()=>void act('toggle',t)} aria-label={t.done?'Махни отметката':'Отметни тестовата задача'}>{t.done?'✓':'○'}</button>
    {editing===t.item_id?<form className="task-preview-edit" onSubmit={e=>{e.preventDefault();if(editTitle.trim())void act('edit',t,editTitle.trim())}}>
     <input aria-label="Редакция на тестова задача" maxLength={200} disabled={busy} value={editTitle} onChange={e=>setEditTitle(e.target.value)}/>
     <button type="submit" disabled={busy||!editTitle.trim()}>Запази</button>
     <button type="button" className="ghost" onClick={()=>setEditing('')}>Отказ</button>
    </form>:<><span className="task-preview-name">{t.title}</span>
     <button type="button" className="task-preview-action" disabled={busy} onClick={()=>{setEditing(t.item_id);setEditTitle(t.title)}} aria-label="Редактирай тестова задача">✎</button>
     <button type="button" className="task-preview-action" disabled={busy} onClick={()=>{if(window.confirm('Изтрий само тестовата задача от Neon?'))void act('delete',t)}} aria-label="Изтрий тестова задача">✕</button></>}
   </div>)}
   {importResult&&<p className="muted" role="status">{importResult}</p>}
   {busy&&<p className="muted">Записвам в Neon…</p>}
   {notice&&<p role="status" className="muted">{notice}</p>}
  </>}
 </div>;
}


// P95.0: normal budget and per-trip category controls, on the existing Neon workspace.
// The budget endpoint replaces all budget rows in one revision-checked transaction.
function NeonTripBudgetEditor({tripId,workspace,request,onReload,open,setOpen}){
 const [mode,setMode]=useState('global');
 const [total,setTotal]=useState('0');
 const [limits,setLimits]=useState({});
 const [newCategory,setNewCategory]=useState('');
 const [categoriesOpen,setCategoriesOpen]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const budgetRows=workspace?.records?.budgets||[];
 const customRows=workspace?.records?.categories||[];
 const customNames=customRows.map(r=>r.data?.category).filter(Boolean);
 const allNames=[...new Set([...categories.filter(c=>c!=='Депозит/Резервация'),...customNames,...budgetRows.filter(r=>r.data?.category!=='__GLOBAL__').map(r=>r.data.category)])];
 useEffect(()=>{
  const global=budgetRows.find(r=>r.data?.category==='__GLOBAL__');
  setMode(global?'global':budgetRows.some(r=>Number(r.data?.budget)>0)?'category':'global');
  setTotal(global?.data?.budget||'0');
  setLimits(Object.fromEntries(budgetRows.filter(r=>r.data?.category!=='__GLOBAL__').map(r=>[r.data.category,String(r.data.budget??'0')])));
 },[workspace?.revision]);
 const validMoney=(val)=>/^\d+(?:[.,]\d{1,2})?$/.test(String(val).trim())&&Number(String(val).replace(',','.'))<=10000000;
 const normalized=(val)=>String(Number(String(val).replace(',','.')));
 async function save(e){
  e.preventDefault();if(busy||!workspace||!editable)return;
  if(mode==='global'&&!validMoney(total)){setMessage('⚠️ Въведи валидна обща сума.');return;}
  if(mode==='category'&&allNames.some(c=>!validMoney(limits[c]??'0'))){setMessage('⚠️ Провери сумите по категории.');return;}
  setBusy(true);setMessage('');
  try{
   await request('/safe/p938-test-budget','POST',{trip_id:tripId,expected_revision:workspace.revision,
    mode,amount:mode==='global'?normalized(total):'0',
    categories:mode==='category'?Object.fromEntries(allNames.map(c=>[c,normalized(limits[c]??'0')])):{}});
   await onReload();setOpen(false);setMessage('✅ Бюджетът е запазен.');
  }catch(e){await onReload();setMessage('⚠️ '+String(e.message||e)+' Обнових данните; провери преди повторен запис.');}
  finally{setBusy(false)}
 }
 async function addCategory(e){
  e.preventDefault();const name=newCategory.trim();
  if(!editable||busy||!name||name.length>50||name==='__GLOBAL__'||allNames.some(c=>c.toLocaleLowerCase('bg-BG')===name.toLocaleLowerCase('bg-BG'))){setMessage('⚠️ Невалидно или вече съществуващо име.');return;}
  setBusy(true);setMessage('');
  try{
   await request('/safe/neon/collection','POST',{trip_id:tripId,dataset:'categories',operation:'add',row:{trip_id:tripId,category:name}});
   setNewCategory('');await onReload();setMessage('✅ Категорията е добавена само към това пътуване.');
  }catch(e){await onReload();setMessage('⚠️ '+String(e.message||e));}finally{setBusy(false)}
 }
 const setting=workspace?.records?.settings?.[0]?.data||{};
 const editable=!!workspace&&(setting.temporary_unlocked===true||(String(setting.trip_finished||'').toLowerCase()!=='да'&&!(Number(setting.end_km)>0)));
 if(!open)return null;
 return createPortal(<><div className="p9913-overlay p9915-budget-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setOpen(false)}}>
 <div className="p9913-dialog p9915-budget-dialog" role="dialog" aria-modal="true" aria-labelledby="p9915-budget-title">
 <div className="p9915-budget-head"><h3 id="p9915-budget-title">🎯 Настройки на бюджета</h3><button type="button" className="p9913-close" aria-label="Затвори" title="Затвори" disabled={busy} onClick={()=>setOpen(false)}>×</button></div>
 <div className="p9915-budget-body">
  {open&&editable&&<><form onSubmit={save} style={{display:'grid',gap:10}}><label>Режим на бюджет<select value={mode} onChange={e=>setMode(e.target.value)} disabled={busy}><option value="global">Общ</option><option value="category">По категории</option></select></label>
  {mode==='global'?<label>Общ бюджет (€)<input inputMode="decimal" value={total} onChange={e=>setTotal(e.target.value)} disabled={busy}/></label>:<div style={{display:'grid',gap:8}}>{allNames.map(c=><label key={c}>{c} (€)<input inputMode="decimal" value={limits[c]??'0'} onChange={e=>setLimits(v=>({...v,[c]:e.target.value}))} disabled={busy}/></label>)}</div>}
  <div className="p9043-expense-actions"><button type="submit" disabled={busy||!editable}>{busy?'Записвам…':'💾 Запази бюджета'}</button><button type="button" className="ghost" onClick={()=>setOpen(false)}>Отказ</button></div></form>
  <div className="p9043-expense-actions"><button type="button" className="ghost" onClick={()=>setCategoriesOpen(v=>!v)}>{categoriesOpen?'Скрий индивидуалните категории':'🏷️ Индивидуални категории'}</button></div>
  {categoriesOpen&&<form onSubmit={addCategory} style={{display:'grid',gap:8}}><strong>🏷️ Категории на това пътуване</strong><p className="muted">Основните категории остават. Новите важат само за това пътуване и могат да се използват при разходи и бюджет.</p>
  {customNames.length>0&&<p className="muted">Добавени: {customNames.join(' · ')}</p>}
  <label>Нова категория<input maxLength={50} value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Например Ски карти" disabled={busy}/></label>
  <button type="submit" disabled={busy||!editable||!newCategory.trim()}>＋ Добави категория</button></form>}</>}
  {message&&<p role="status" className="muted">{message}</p>}
  {!editable&&<p role="alert" className="error">Пътуването е приключено или данните не са заредени — редакциите са недостъпни.</p>}
 </div></div></div> <style>{`.p9915-budget-overlay{position:fixed!important;inset:0!important;z-index:10020!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:12px!important;box-sizing:border-box!important;background:rgba(3,9,18,.78)!important;overscroll-behavior:contain}.p9915-budget-dialog{display:block!important;position:relative!important;width:min(480px,100%)!important;max-height:calc(100dvh - 24px)!important;min-height:0!important;overflow-y:auto!important;overscroll-behavior:contain;box-sizing:border-box!important;border:1px solid rgba(117,167,197,.45)!important;border-radius:20px!important;background:var(--card,#152532)!important;color:var(--text,#f1f6fc)!important;box-shadow:0 24px 75px rgba(0,0,0,.55)!important}.p9915-budget-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px 10px;border-bottom:1px solid rgba(144,176,201,.2)}.p9915-budget-head h3{margin:0;font-size:18px;font-weight:750}.p9915-budget-body{display:grid;gap:16px;padding:16px 20px 20px}.p9915-budget-body label{display:grid;gap:6px}.p9915-budget-body input,.p9915-budget-body select{width:100%;box-sizing:border-box}.p9915-budget-body .p9043-expense-actions{display:flex;gap:10px;flex-wrap:wrap}.p9915-budget-body .p9043-expense-actions button{flex:1;min-height:42px}@media(max-width:550px){.p9915-budget-head{padding:14px 16px 10px}.p9915-budget-body{padding:14px 16px 18px}}`}</style>
</>,document.body);
}

// P92.5: Isolated Neon expense workspace inside the normal expenses tab.
// No live data is switched; working-copy writes never touch Drive.
function NeonExpenseWorkspace({tripId,request,onWorkspaceChange,compact=false,p932=false}){
 const [workspace,setWorkspace]=useState(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const [editing,setEditing]=useState(null);
 const [archiveBusy,setArchiveBusy]=useState(false);
 const [archiveNotice,setArchiveNotice]=useState('');
 const [p932Backup,setP932Backup]=useState(null);
 const [editorOpen,setEditorOpen]=useState(false);
 const [testMode,setTestMode]=useState('expense');
 const [fuelKind,setFuelKind]=useState('full');
 const [budgetKind,setBudgetKind]=useState('global');
 const [budgetValue,setBudgetValue]=useState('');
 const [budgetPerCat,setBudgetPerCat]=useState({});
 const [p939Liters,setP939Liters]=useState('');
 const [p939Amount,setP939Amount]=useState('0');
 const [p939EndKm,setP939EndKm]=useState('');
 const [draft,setDraft]=useState({date:'',amount:'',category:'Други',description:'',type:'expense',liters:'',current_km:''});
 const load=async()=>{
  setBusy(true);setNotice('');
  try{const next=await request((p932?'/safe/p932-workspace/':'/safe/p924-workspace/')+encodeURIComponent(tripId));setWorkspace(next);onWorkspaceChange?.(next)}
  catch(e){setWorkspace(null);onWorkspaceChange?.(null);setNotice('⚠️ '+String(e.message||e))}
  finally{setBusy(false)}
 };
 useEffect(()=>{setWorkspace(null);setEditing(null);setNotice('');void load()},[tripId]);
 // Refresh the shared test copy when either account returns to the app.
 useEffect(()=>{const update=()=>{if(document.visibilityState==='visible')void load()};window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);return()=>{window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update)}},[tripId]);
 const prepare=async()=>{
  if(!window.confirm('Да се създаде отделно Neon работно копие само за това ТЕСТ пътуване? Drive няма да се променя.'))return;
  setBusy(true);setNotice('');
  try{await request((p932?'/safe/p932-workspace/':'/safe/p924-workspace/')+encodeURIComponent(tripId),'POST');const next=await request((p932?'/safe/p932-workspace/':'/safe/p924-workspace/')+encodeURIComponent(tripId));setWorkspace(next);onWorkspaceChange?.(next);setNotice('✅ Neon копието е подготвено.')}
  catch(e){setNotice('⚠️ '+String(e.message||e))}finally{setBusy(false)}
 };
 const expenses=workspace?.records?.expenses||[];
 const allowed=expenses.filter(x=>['expense','deposit'].includes(x.data?.type));
 const startEdit=(item)=>{
  setTestMode('expense');setEditing(item);setEditorOpen(true);
  setDraft(item?{...item.data}:{date:new Date().toLocaleDateString('bg-BG'),amount:'',category:'Други',description:'',type:'expense',liters:'',current_km:''});
 };
 const startFuel=()=>{setEditing(null);setTestMode('fuel');setFuelKind('full');setEditorOpen(true);setDraft({date:new Date().toLocaleDateString('bg-BG'),amount:'',category:'Транспорт',description:'',type:'expense',liters:'',current_km:''})};
 const startBudget=()=>{const existing=workspace?.records?.budgets||[];const global=existing.find(x=>x.data.category==='__GLOBAL__');setBudgetKind(global?'global':'category');setBudgetValue(global?.data.budget||'0');setBudgetPerCat(Object.fromEntries(existing.filter(x=>x.data.category!=='__GLOBAL__').map(x=>[x.data.category,x.data.budget])));setEditorOpen(false);setTestMode('budget')};
 const saveBudget=async()=>{setBusy(true);setNotice('');try{
  const categories=Object.fromEntries(Object.entries(budgetPerCat).filter(([k])=>k.trim()));
  await request('/safe/p938-test-budget','POST',{trip_id:tripId,expected_revision:workspace.revision,mode:budgetKind,amount:budgetValue,categories});
  const next=await request('/safe/p932-workspace/'+encodeURIComponent(tripId));setWorkspace(next);onWorkspaceChange?.(next);setTestMode('expense');setP932Backup(await request('/safe/p932-backup-status/'+encodeURIComponent(tripId)));setNotice('✅ Тестовият бюджет е записан в Neon, архивът е заявен.');
 }catch(e){setNotice('⚠️ '+String(e.message||e))}finally{setBusy(false)}};
 const p939Save=async(operation)=>{
  if(!workspace||busy)return;
  if(operation==='finish'&&!window.confirm('Да приключим САМО отделното тестово Neon пътуване? След това то ще е заключено за нови промени.'))return;
  setBusy(true);setNotice('');
  try{
   await request('/safe/p939-car-test','POST',{trip_id:tripId,expected_revision:workspace.revision,operation,
    liters:p939Liters,amount:p939Amount,end_km:p939EndKm});
   const next=await request('/safe/p932-workspace/'+encodeURIComponent(tripId));
   setWorkspace(next);onWorkspaceChange?.(next);
   setP932Backup(await request('/safe/p932-backup-status/'+encodeURIComponent(tripId)));
   setNotice('✅ P93.9: Записано само в тестовия Neon. Архивът е заявен.');
  }catch(e){setNotice('⚠️ '+String(e.message||e)+' · Обнови Neon преди нов опит.')}
  finally{setBusy(false)}
 };
 const perform=async(operation,item)=>{
  if(busy)return;
  if(operation==='delete'&&!window.confirm('Изтриване само от Neon тестовото копие?'))return;
  let row;
  if(operation!=='delete'){
   if(!draft.amount.trim()||!Number.isFinite(Number(draft.amount.replace(',','.')))||Number(draft.amount.replace(',','.'))<0){setNotice('⚠️ Въведи валидна сума.');return}
   if(!draft.date.trim()){setNotice('⚠️ Датата е задължителна.');return}
   if(testMode==='fuel'){
    const liters=Number(String(draft.liters).replace(',','.')),km=Number(draft.current_km);
    if(!Number.isFinite(liters)||liters<=0||liters>200||!Number.isSafeInteger(km)||km<=0){setNotice('⚠️ Провери литрите и километража.');setBusy(false);return}
    const existing=(workspace?.records?.expenses||[]).filter(x=>Number(x.data?.liters)>0&&Number(x.data?.current_km)>0);
    if(existing.some(x=>Number(x.data.current_km)>=km)){setNotice('⚠️ Километражът трябва да е над последното зареждане.');setBusy(false);return}
   }
   const marker=testMode==='fuel'?(fuelKind==='full'?'[ПЪЛНО ЗАРЕЖДАНЕ] ':'[ЧАСТИЧНО ЗАРЕЖДАНЕ] '):'';
   row={trip_id:tripId,date:String(draft.date),amount:String(draft.amount.replace(',','.')),category:testMode==='fuel'?'Транспорт':String(draft.category),description:marker+String(draft.description),type:String(draft.type),liters:testMode==='fuel'?String(draft.liters).replace(',','.'):String(draft.liters),current_km:String(draft.current_km)};
  }
  setBusy(true);setNotice('');
  try{
   await request(p932?'/safe/p932-record':'/safe/p924-record','POST',{trip_id:tripId,dataset:'expenses',operation,row_id:item?.row_id||'',expected_version:item?.version??null,row:row??null});
   const next=await request((p932?'/safe/p932-workspace/':'/safe/p924-workspace/')+encodeURIComponent(tripId));setWorkspace(next);onWorkspaceChange?.(next);if(p932)setP932Backup(await request('/safe/p932-backup-status/'+encodeURIComponent(tripId)));
   setEditing(null);setEditorOpen(false);setNotice('✅ '+(operation==='add'?'Добавено':operation==='edit'?'Редактирано':'Изтрито')+' в Neon. Google Drive не е променен.');
  }catch(e){setNotice('⚠️ '+String(e.message||e)+' · Обнови списъка преди следващ опит.');setEditing(null);setEditorOpen(false)}
  finally{setBusy(false)}
 };
 return <div className="travel-card visual-section" style={{marginTop:12}}>
  <h3>⚡ {p932?'P93.2 · Отделно миграционно копие':`Neon · ${compact?'Редактиране на разходи':'тестово работно копие'}`}</h3>
  {!compact&&<p className="muted">Тук се тестват реални записи в отделна Neon таблица. Drive остава непроменен.</p>}
  {!workspace?<button type="button" disabled={busy} onClick={prepare}>{busy?'Зареждам…':'Подготви Neon копие'}</button>:<>
   <div className="p9043-expense-actions"><button type="button" disabled={busy} onClick={()=>startEdit(null)}>＋ Разход в Neon</button>{p932&&<><button type="button" disabled={busy} onClick={startFuel}>⛽ Тестово зареждане</button><button type="button" disabled={busy} onClick={startBudget}>💰 Тестов бюджет</button></>}<button type="button" className="ghost" disabled={busy} onClick={load}>↻ Обнови от Neon</button></div>
   {!p932&&<div className="p9043-expense-actions" style={{flexWrap:'wrap'}}>
    <button type="button" className="ghost" disabled={busy||archiveBusy} onClick={async()=>{setArchiveBusy(true);setArchiveNotice('');try{const r=await request('/safe/p927-workspace-backup/'+encodeURIComponent(tripId),'POST');setArchiveNotice(r.verified?(r.still_current?'✅ Проверен архив в Drive · версия ':'⚠️ Архивът е проверен, но има по-нови промени · архивирана версия ')+r.revision+' · '+r.filename:'⚠️ Няма потвърден архив.')}catch(e){setArchiveNotice('⚠️ '+String(e.message||e))}finally{setArchiveBusy(false)}}}>{archiveBusy?'Проверявам…':'☁️ Архивирай Neon в Drive'}</button>
    <button type="button" className="ghost" disabled={busy||archiveBusy} onClick={async()=>{setArchiveBusy(true);setArchiveNotice('');try{const r=await request('/safe/p927-workspace-archive-check/'+encodeURIComponent(tripId),'POST');setArchiveNotice(r.matches_current_workspace?'✅ Архивът съвпада с текущия Neon · v'+r.revision:'⚠️ Архивът е четим, но Neon има нови промени. Архивирай отново.')}catch(e){setArchiveNotice('⚠️ '+String(e.message||e))}finally{setArchiveBusy(false)}}}>✓ Провери архива</button>
   </div>}
   {!p932&&<p className="muted">P92.7 · Ръчен проверен архив на тестовото Neon копие (разходи, бюджети и други тестови записи). Не архивира автоматично след всяка промяна и не включва реалните пътувания.</p>}
   {!p932&&archiveNotice&&<p className="muted" role="status">{archiveNotice}</p>}
   {p932&&<div><p className="muted">Отделно P93.2 копие; Drive CSV и P93.0 не се променят. Архивът се изпраща във фон и може да изостава.</p><p role="status" className="muted">{p932Backup?(p932Backup.up_to_date?'✅ Проверен Drive архив · v'+p932Backup.archived_revision:'⚠️ Архивът изостава · Neon v'+p932Backup.revision+' / архив v'+p932Backup.archived_revision+(p932Backup.last_error?' · '+p932Backup.last_error:'')):'Архивният статус се зарежда…'}</p><div className="p9043-expense-actions"><button type="button" className="ghost" onClick={async()=>{try{setP932Backup(await request('/safe/p932-backup-status/'+encodeURIComponent(tripId)))}catch(e){setNotice(String(e.message||e))}}}>✓ Провери архива</button><button type="button" className="ghost" onClick={async()=>{try{await request('/safe/p932-backup-retry/'+encodeURIComponent(tripId),'POST');setNotice('Архивът е заявен. Провери отново след приключване.')}catch(e){setNotice(String(e.message||e))}}}>↻ Повтори архивирането</button></div></div>}
   <p className="muted">{allowed.length} плащания · {money(allowed.reduce((sum,x)=>sum+(Number(x.data?.amount)||0),0))} · версия на копието {workspace.revision}</p>
   {allowed.map(item=><div key={item.row_id} style={{borderBottom:'1px solid var(--border,#7774)',padding:'10px 0',display:'flex',justifyContent:'space-between',gap:10,alignItems:'center',flexWrap:'wrap'}}>
    <div><strong>{compact?'✎ ':''}{item.data.description||item.data.category||'Разход'}</strong><div className="muted">{item.data.date} · {item.data.category} · {money(item.data.amount)} · v{item.version}</div></div>
    <div style={{display:'flex',gap:8}}><button type="button" className="ghost" disabled={busy} onClick={()=>startEdit(item)}>✎</button><button type="button" className="ghost" disabled={busy} onClick={()=>perform('delete',item)}>🗑</button></div>
   </div>)}
   {p932&&workspace?.records?.settings?.length===1&&<section className="p21-section" style={{display:'grid',gap:9,marginTop:12}}>
    <strong>🚗 Автомобил · тестово Neon копие</strong>
    <small>Оригиналният Drive остава непроменен. Не е необходимо да знаеш началните литри в резервоара. След приключване тестовото копие се заключва.</small>
    <p className="muted">Краен километраж: {workspace.records.settings[0].data.end_km||'не е въведен'}</p>
    <label>Литри<input inputMode="decimal" value={p939Liters} onChange={e=>setP939Liters(e.target.value)} placeholder="Напр. 15.5"/></label>
    <label>Платена сума за пропуснатото (€; 0 ако няма)<input inputMode="decimal" value={p939Amount} onChange={e=>setP939Amount(e.target.value)}/></label>
    <div className="actions"><button type="button" disabled={busy} onClick={()=>void p939Save('missed_fuel')}>Добави пропуснати литри</button></div>
    <label>Краен километраж<input type="number" step="1" value={p939EndKm} onChange={e=>setP939EndKm(e.target.value)}/></label>
    <button type="button" disabled={busy} onClick={()=>void p939Save('finish')}>Приключи само Neon тестовото пътуване</button>
    <small>Приключването заключва само тестовото Neon копие. Не натискай, докато правиш останалите проверки.</small>
   </section>}
   {p932&&testMode==='budget'&&<div className="p21-section" style={{display:'grid',gap:9,marginTop:12}}><strong>💰 P93.8 · Само тестов Neon бюджет</strong><label>Режим<select value={budgetKind} onChange={e=>setBudgetKind(e.target.value)}><option value="global">Общ</option><option value="category">По категории</option></select></label>{budgetKind==='global'?<label>Общо (€)<input inputMode="decimal" value={budgetValue} onChange={e=>setBudgetValue(e.target.value)}/></label>:<><p className="muted">Редактирай сумите по категории. За нова категория първо я създай в настройките на пътуването в Drive.</p>{[...new Set(['Храна и напитки','Транспорт','Други','Нощувки/Хотел',...Object.keys(budgetPerCat),...(workspace?.records?.categories||[]).map(x=>x.data.category)])].map(cat=><label key={cat}>{cat}<input inputMode="decimal" value={budgetPerCat[cat]??'0'} onChange={e=>setBudgetPerCat(p=>({...p,[cat]:e.target.value}))}/></label>)}</>}<div className="actions"><button type="button" disabled={busy} onClick={()=>void saveBudget()}>Запази тестовия бюджет</button><button type="button" className="ghost" onClick={()=>setTestMode('expense')}>Отказ</button></div></div>}
   {editorOpen&&<form onSubmit={e=>{e.preventDefault();void perform(editing?'edit':'add',editing)}} style={{display:'grid',gap:9,marginTop:12}}>
    <label>Дата<input value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})} required/></label>
    <label>Сума (€)<input inputMode="decimal" value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value})} required/></label>
    {testMode==='fuel'&&<><p className="muted">⛽ Тестово зареждане — само Neon копие. Пълно/частично се използва за измерването на реалния разход.</p><label>Зареждане<select value={fuelKind} onChange={e=>setFuelKind(e.target.value)}><option value="full">Пълно</option><option value="partial">Частично</option></select></label><label>Литри<input inputMode="decimal" value={draft.liters} onChange={e=>setDraft({...draft,liters:e.target.value})} required/></label><label>Километраж<input type="number" min="1" value={draft.current_km} onChange={e=>setDraft({...draft,current_km:e.target.value})} required/></label></>}
    <label>Категория<input value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})} required/></label>
    <label>Описание<input value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
    <label>Вид<select value={draft.type} onChange={e=>setDraft({...draft,type:e.target.value})}><option value="expense">Разход</option><option value="deposit">Депозит</option></select></label>
    <div style={{display:'flex',gap:8}}><button type="submit" disabled={busy}>{busy?'Записвам…':'Запази в Neon'}</button><button type="button" className="ghost" onClick={()=>{setEditorOpen(false);setEditing(null)}}>Отказ</button></div>
   </form>}
  </>}
  {notice&&<p role="status" className="muted">{notice}</p>}
 </div>;
}


// P95.2: regular car settings for the already-enabled test trip.
function NeonCarSettings({tripId,workspace,request,onReload,onTripFinished,onClose}){
 const settings=workspace?.records?.settings?.[0]?.data||{};
 const [track,setTrack]=useState(String(settings.track_fuel||'Да'));
 const [startKmDraft,setStartKmDraft]=useState(String(settings.start_km??'0'));
 useEffect(()=>setStartKmDraft(String(settings.start_km??'0')),[settings.start_km]);
 const [liters,setLiters]=useState('');const [amount,setAmount]=useState('');
 const [paid,setPaid]=useState(false);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');
  const [endKm,setEndKm]=useState('');
 const [safetyBusy,setSafetyBusy]=useState(false);
 const [safetyReport,setSafetyReport]=useState(null);
 const [safetyError,setSafetyError]=useState('');
 const [migrationBusy,setMigrationBusy]=useState(false);
 const [migrationReport,setMigrationReport]=useState(null);
 const [migrationError,setMigrationError]=useState('');
 const [fullAuditBusy,setFullAuditBusy]=useState(false);
 const [fullAudit,setFullAudit]=useState(null);
 const [fullAuditError,setFullAuditError]=useState('');
 const [practicalBusy,setPracticalBusy]=useState(false);
 const [practicalReport,setPracticalReport]=useState(null);
 const [practicalError,setPracticalError]=useState('');
 const completed=String(settings.trip_finished).toLowerCase()==='да'||Number(settings.end_km)>0;
 const locked=!workspace||(completed&&settings.temporary_unlocked!==true);
 async function save(operation,e){e.preventDefault();if(locked||busy)return;
  setBusy(true);setNotice('');
  try{
   const payload={trip_id:tripId,operation,expected_revision:workspace.revision};
   if(operation==='track_fuel')payload.track_fuel=track;
   else {payload.liters=String(liters).replace(',','.');payload.amount=paid?String(amount).replace(',','.'):'0';}
   await request('/safe/neon/car-action','POST',payload);
   await onReload();setLiters('');setAmount('');setPaid(false);
   setNotice('✅ Запазено в Neon. Резервното копие в Drive е заявено.');
  }catch(err){await onReload();setNotice('⚠️ '+String(err.message||err)+' Провери данните преди повторен запис.')}
  finally{setBusy(false)}
 }
  const startKm=Number(settings.start_km||0);
  const canEditStartKm=!completed && !locked && !(workspace?.records?.expenses||[]).some(r=>Number(r.data?.current_km||0)>0 || Number(r.data?.liters||0)>0);
  const startKmValid=/^\d{1,7}$/.test(startKmDraft) && Number.isSafeInteger(Number(startKmDraft));
  async function saveStartKm(e){
   e.preventDefault();if(!canEditStartKm||!startKmValid||busy||Number(startKmDraft)===startKm)return;
   if(!window.confirm(`Промяна на началния километраж на ${Number(startKmDraft).toLocaleString('bg-BG')} км?`))return;
   setBusy(true);setNotice('');
   try{
    await request('/safe/neon/car-action','POST',{
     trip_id:tripId,operation:'start_km',start_km:String(Number(startKmDraft)),
     expected_revision:workspace.revision,confirmation:'ПОТВЪРДИ НАЧАЛНИТЕ КИЛОМЕТРИ'
    });
    await onReload();setNotice('Началният километраж е записан.');
   }catch(err){await onReload();setNotice('⚠️ '+String(err.message||err));}
   finally{setBusy(false)}
  }
  const latestKm=Math.max(startKm,...(workspace?.records?.expenses||[]).map(r=>Number(r.data?.current_km)||0));
  const desiredKm=Number(endKm);
  const validEnd=/^\d+$/.test(endKm)&&Number.isSafeInteger(desiredKm)&&desiredKm>startKm&&desiredKm>=latestKm;
  async function inspectSafety(){
  if(busy||safetyBusy)return;
  setSafetyBusy(true);setSafetyError('');setSafetyReport(null);
  try{
   const result=await request('/safe/neon/finish-safety/'+encodeURIComponent(tripId));
   if(!result?.readonly||result.records_changed!==false)throw Error('Невалиден отговор за проверката.');
   setSafetyReport(result);
  }catch(err){setSafetyError(String(err.message||err));}
  finally{setSafetyBusy(false)}
 }
 async function checkMigrationReadiness(){
  if(migrationBusy||busy)return;
  setMigrationBusy(true);setMigrationError('');setMigrationReport(null);
  try{
   const report=await request('/safe/neon/migration-readiness');
   if(report?.ok!==true||report?.read_only!==true||report?.production_switched!==false||!Array.isArray(report.trips))
    throw Error('Отчетът не потвърждава безопасна проверка само за четене.');
   if(report.trips.length!==9)throw Error('Очакват се точно девет пътувания. Няма промяна.');
   if(report.trips.some(t=>typeof t.trip_id!=='string'||typeof t.stage_matches_live_drive!=='boolean'||typeof t.backup_current!=='boolean'))
    throw Error('Непълен отговор от Neon.');
   setMigrationReport(report);
  }catch(err){setMigrationError(String(err.message||err));}
  finally{setMigrationBusy(false)}
 }
 // P96.0: read-only composite of existing authenticated APIs. Never POST, never switch storage.
 async function runFullAudit(){
  if(fullAuditBusy||busy)return;
  setFullAuditBusy(true);setFullAudit(null);setFullAuditError('');
  const checks=[];
  const add=(title,status,details)=>checks.push({title,status,details});
  const numeric=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:null};
  try{
   // Run independently, so a failed optional gallery read cannot hide Neon/Drive results.
   const paths=[
    '/safe/neon/migration-readiness',
    '/safe/neon/workspace/'+encodeURIComponent(tripId),
    '/safe/neon/finish-safety/'+encodeURIComponent(tripId),
    '/gallery/'+encodeURIComponent(tripId)
   ];
   const results=await Promise.allSettled(paths.map(path=>request(path)));
   const outcome=i=>results[i].status==='fulfilled'?results[i].value:null;
   const error=i=>results[i].status==='rejected'?String(results[i].reason?.message||results[i].reason):'Непълен отговор';
   const migration=outcome(0), neon=outcome(1), safety=outcome(2), gallery=outcome(3);
   const readOnly=!!(migration?.read_only===true&&migration?.production_switched===false&&migration?.ok===true);
   const trips=Array.isArray(migration?.trips)?migration.trips:[];
   const stagesOk=readOnly&&trips.length===9&&trips.every(t=>t.stage_matches_live_drive===true&&t.staged_copy_exists===true);
   add('Копия в Drive и Neon',stagesOk?'pass':'fail',stagesOk?'9/9 проверени първоначални копия, съвпадащи с текущия Drive.':`Неуспешна сверка на източниците: ${migration?'поне едно копие не съвпада':error(0)}`);
   const workspacesOk=readOnly&&trips.length===9&&trips.every(t=>t.workspace_exists===true);
   const backupsOk=workspacesOk&&trips.every(t=>t.backup_current===true);
   add('Работни копия и Drive архиви',backupsOk?'pass':'warn',backupsOk?'9/9 работни копия имат актуален регистриран архив. Не е изпълнявано възстановяване.':`Актуалните архиви са ${trips.filter(t=>t.backup_current).length}/9. ${!migration?error(0):'Провери изоставащите версии.'}`);
   const records=neon?.records;
   const shapeOk=neon?.ok===true&&Number.isInteger(neon.revision)&&neon.revision>0&&records&&['expenses','budgets','categories','tasks','points','settings'].every(k=>Array.isArray(records[k]));
   const expenses=shapeOk?records.expenses.map(r=>r.data):[];
   const budgets=shapeOk?records.budgets.map(r=>r.data):[];
   const cats=shapeOk?records.categories.map(r=>r.data):[];
   const tasks=shapeOk?records.tasks.map(r=>r.data):[];
   const points=shapeOk?records.points.map(r=>r.data):[];
   const config=shapeOk?records.settings[0]?.data:null;
   const expenseValid=shapeOk&&expenses.every(r=>r&&typeof r.type==='string'&&(!['expense','deposit'].includes(r.type)||(numeric(r.amount)!==null&&numeric(r.amount)>=0)));
   add('Разходи и бърз разход',expenseValid?'pass':'fail',expenseValid?`${expenses.length} Neon записа са прочетени; сумите са валидни. Бързият запис и изтриването изискват практическо потвърждение.`:neon?'Некоректен набор разходи в Neon.':error(1));
   const categoryNames=cats.map(x=>x?.category).filter(Boolean);
   const budgetValid=shapeOk&&budgets.every(r=>r&&typeof r.category==='string'&&numeric(r.budget)!==null&&numeric(r.budget)>=0)&&categoryNames.every(n=>typeof n==='string');
   add('Бюджети и категории',budgetValid?'pass':'fail',budgetValid?`${budgets.length} бюджетни и ${cats.length} персонални категорийни записа са прочетени. Промени на бюджет не са тествани.`:'Грешка в бюджетните или категорийни записи.');
   const fuel=expenses.filter(r=>r?.type==='expense'&&r?.category==='Транспорт'&&numeric(r?.liters)>0);
   const fuelValid=!!config&&numeric(config.start_km)!==null&&numeric(config.start_km)>=0&&numeric(config.manual_fuel||0)!==null&&numeric(config.manual_fuel||0)>=0&&fuel.every(r=>numeric(r.liters)>0&&(String(r.current_km||'').trim()===''||numeric(r.current_km)>=0));
   add('Гориво и километраж',fuelValid?'pass':'fail',fuelValid?`${fuel.length} зареждания с литри; настройки и километраж са прочетени. Формулите пълно–пълно и пропуснатото гориво още изискват реален контрол.`:'Липсват или са некоректни настройки/литри/километраж.');
   const tasksValid=shapeOk&&tasks.every(t=>t&&typeof t.title==='string'&&String(t.item_id||'').length>0);
   add('Задачи',tasksValid?'pass':'fail',tasksValid?`${tasks.length} задачи са прочетени от Neon; редактиране и конфликт от два профила не са тествани.`:'Невалидни данни за задачите или липсва Neon workspace.');
   const mapValid=shapeOk&&points.every(p=>{const lat=numeric(p?.lat),lon=numeric(p?.lon);return lat!==null&&lon!==null&&Math.abs(lat)<=90&&Math.abs(lon)<=180});
   add('Маршрут и любими места',mapValid?'pass':'fail',mapValid?`${points.length} точки с валидни координати в Neon. Добавяне, преместване и изтриване не са тествани.`:'Открити невалидни координати или липсващ набор от точки.');
   add('Галерия',gallery&&Array.isArray(gallery.photos)?'warn':'warn',gallery&&Array.isArray(gallery.photos)?`${gallery.photos.length} снимки са достъпни през съществуващия API. Галерията още използва Drive; качване/изтриване не са проверени.`:`Галерията не е потвърдена (${error(3)}). Пътят към Drive остава за миграция.`);
   const safeOk=safety?.ok===true&&safety.readonly===true&&safety.records_changed===false&&safety.all_simulated_locked===true;
   add('Приключване и заключване',safeOk?'pass':'fail',safeOk?`Симулация без запис: всички 5 правила за заключване са активни след хипотетично приключване; Neon v${safety.revision}.`:`Проверката за заключване не е потвърдена: ${safety? 'непълен или неуспешен резултат':error(2)}`);
   add('Реални записи, два профила и конкуренция','manual','Без POST не могат да се докажат запис, изтриване, едновременни редакции или автоматичен архив след нов запис. Изисква се един общ практически тест. Осемте реални пътувания НЕ са превключени.');
   setFullAudit({checks,revision:neon?.revision??null,at:new Date().toLocaleString('bg-BG')});
  }catch(err){setFullAuditError(String(err?.message||err));}
  finally{setFullAuditBusy(false)}
 }
 // P96.1: explicitly initiated non-production test, using the existing Neon expense writer.
 // This test does make POST requests. It never touches the canonical Drive CSV.
 async function runPracticalTest(){
  if(practicalBusy||busy||locked||tripId!=='ТЕСТ_НОВО_–_PixelApp')return;
  if(!window.confirm('P96.1 ще създаде, редактира и изтрие един тестов разход (0,37 €) САМО в Neon за „ТЕСТ НОВО“. Ще провери и блокиране на остаряла версия. Продължи?'))return;
  setPracticalBusy(true);setPracticalReport(null);setPracticalError('');
  const events=[],token='P961_'+crypto.randomUUID().slice(0,12),marker='P96.1 диагностика '+token;
  const read=async()=>{const w=await request('/safe/neon/workspace/'+encodeURIComponent(tripId));if(w?.ok!==true||!Array.isArray(w?.records?.expenses))throw Error('Neon не върна валидни разходи.');return w};
  let insertedId='',created=false,deleted=false;
  const find=(w)=>w.records.expenses.find(x=>x.row_id===insertedId);
  const values=(description)=>({trip_id:tripId,date:new Date().toLocaleDateString('bg-BG'),amount:'0.37',category:'Други',description,type:'expense',liters:'',current_km:''});
  const action=(operation,extras={})=>request('/safe/neon/expense','POST',{trip_id:tripId,dataset:'expenses',operation,...extras});
  try{
   let w=await read();
   const c=w.records.settings?.[0]?.data||{};
   if(String(c.trip_finished||'').toLowerCase()==='да'||Number(c.end_km)>0)throw Error('Пътуването е приключено — тестът не записва.');
   const baseline=w.revision;
   const createdResult=await action('add',{row:values(marker)});
   insertedId=createdResult.row_id||'';created=true;
   if(!insertedId)throw Error('Добавянето не върна ID; необходимо е почистване по описанието: '+marker);
   w=await read();let record=find(w);
   if(!record||record.data.description!==marker||Number(record.data.amount)!==0.37||w.revision<=baseline)throw Error('Добавянето не е потвърдено чрез прочит от Neon.');
   events.push('✅ Добавяне: тестовият разход е прочетен от Neon · v'+w.revision);
   const versionBefore=record.version;
   await action('edit',{row_id:insertedId,expected_version:versionBefore,row:values(marker+' · редактирано')});
   w=await read();record=find(w);
   if(!record||record.version<=versionBefore||record.data.description!==marker+' · редактирано')throw Error('Редакцията не е потвърдена в Neon.');
   events.push('✅ Редактиране: новата версия и текстът са прочетени от Neon · v'+w.revision);
   try{
    await action('edit',{row_id:insertedId,expected_version:versionBefore,row:values(marker+' · конфликт')});
    events.push('❌ Защита от конфликт: сървърът прие остаряла версия!');
    throw Error('Проверката за конфликт е неуспешна.');
   }catch(err){
    if(String(err.message||err)==='Проверката за конфликт е неуспешна.')throw err;
    const info=String(err.message||err);
    // The request helper preserves HTTP errors; a rejection is expected, but the record
    // is re-read below to make sure the stale attempt did not overwrite it.
    w=await read();record=find(w);
    if(!record||record.data.description!==marker+' · редактирано'||record.version<=versionBefore)throw Error('Остарялата редакция е променила данните.');
    events.push('✅ Защита от конфликт: остарялата версия е отхвърлена; записът е непроменен ('+info.slice(0,100)+')');
   }
   await action('delete',{row_id:insertedId,expected_version:record.version});deleted=true;
   w=await read();
   if(find(w))throw Error('Разходът все още присъства след изтриване.');
   events.push('✅ Изтриване: диагностичният разход вече липсва в Neon · v'+w.revision);
   const backup=await request('/safe/p932-backup-status/'+encodeURIComponent(tripId));
   const archiveOk=backup?.up_to_date===true&&Number(backup.archived_revision)>=w.revision;
   events.push((archiveOk?'✅':'⏳')+' Drive архив: '+(archiveOk?'актуален':'изчаква проверка')+' · Neon v'+w.revision+' / архив v'+(backup?.archived_revision??'—'));
   events.push('🧪 Два профила: изисква се отделна проверка от двата телефона. Този тест не доказва синхронизацията или истински едновременни редакции.');
   setPracticalReport({at:new Date().toLocaleString('bg-BG'),events,revision:w.revision,archiveOk,marker,cleaned:true});
  }catch(err){
   let cleanup='';
   if(created&&!deleted){
    try{const w=await read(),r=insertedId?find(w):w.records.expenses.find(x=>x.data?.description===marker);if(r){await action('delete',{row_id:r.row_id,expected_version:r.version});const verify=await read();if(verify.records.expenses.some(x=>x.row_id===r.row_id))throw Error('остава в Neon');cleanup=' · ✅ Тестовият запис е почистен.';}else cleanup=' · ✅ Няма останал тестов запис.';}
    catch(cleanErr){cleanup=' · ⚠️ Неуспешно почистване: '+String(cleanErr.message||cleanErr)+'; потърси описанието „'+marker+'“ в ТЕСТ НОВО → Разходи.';}
   }
   setPracticalError(String(err.message||err)+cleanup);
   setPracticalReport({at:new Date().toLocaleString('bg-BG'),events,marker,cleaned:deleted||cleanup.includes('✅'),failed:true});
  }finally{setPracticalBusy(false);await onReload();}
 }
 async function recheckPracticalBackup(){
  if(practicalBusy||!practicalReport)return;
  setPracticalBusy(true);setPracticalError('');
  try{const w=await request('/safe/neon/workspace/'+encodeURIComponent(tripId));const b=await request('/safe/p932-backup-status/'+encodeURIComponent(tripId));
   const ok=b?.up_to_date===true&&Number(b.archived_revision)>=w.revision;
   setPracticalReport(prev=>({...prev,archiveOk:ok,revision:w.revision,backupCheck:'Drive архив: '+(ok?'✅ актуален':'⏳ все още изостава')+' · Neon v'+w.revision+' / архив v'+(b?.archived_revision??'—')}));
  }catch(e){setPracticalError('Неуспешна проверка на архива: '+String(e.message||e))}
  finally{setPracticalBusy(false)}
 }
 async function finishTrip(e){
   e.preventDefault();if(locked||busy||!validEnd)return;
   if(!window.confirm(`Приключване на пътуването?\n\nКраен километраж: ${desiredKm.toLocaleString('bg-BG')} км\n\nПътуването ще бъде заключено за редакции. При нужда можеш временно да го отключиш от настройките.`))return;
   setBusy(true);setNotice('');
   try{await request('/safe/neon/car-action','POST',{trip_id:tripId,operation:'finish',end_km:String(desiredKm),expected_revision:workspace.revision,confirmation:'ПРИКЛЮЧИ ПЪТУВАНЕТО'});
    await onReload();if(onTripFinished)void onTripFinished();setNotice('✅ Пътуването е приключено успешно.');
   }catch(err){await onReload();setNotice('⚠️ '+String(err.message||err)+' Провери състоянието, преди да опиташ пак.');}
   finally{setBusy(false)}
  }
 const validPositive=v=>Number.isFinite(Number(String(v).replace(',','.')))&&Number(String(v).replace(',','.'))>0;
 return <div className="overlay" onClick={onClose}><div className="dialog p21-dialog" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Настройки на автомобила">
  <div className="dialoghead"><h3>⚙️ Настройки на пътуването</h3><button type="button" className="ghost" onClick={onClose}>✕</button></div>
  <button type="button" className="p26-return" onClick={onClose}>← Назад към пътуването</button>
  <div className="p21-section"><h4>🚗 Автомобил</h4><p>Начални километри: <b>{Number(settings.start_km||0).toLocaleString('bg-BG')} км</b></p>
  {canEditStartKm?<form onSubmit={saveStartKm}><label>Начален километраж<input type="number" inputMode="numeric" min="0" max="9999999" step="1" value={startKmDraft} onChange={e=>setStartKmDraft(e.target.value)} disabled={busy} required/></label><button type="submit" disabled={busy||!startKmValid||Number(startKmDraft)===startKm}>{busy?'Записвам…':'Запази началните км'}</button></form>:<p className="muted">Началните километри не могат да се променят след първото зареждане или при приключено пътуване.</p>}

  <form onSubmit={e=>save('track_fuel',e)}><label>Проследяване на гориво<select value={track} onChange={e=>setTrack(e.target.value)} disabled={busy||locked}><option>Да</option><option>Не</option><option>Добави впоследствие</option></select></label><button type="submit" disabled={busy||locked||track===settings.track_fuel}>Запази настройката</button></form></div>
  <div className="p21-section"><h4>⛽ Пропуснато гориво</h4>
  <form onSubmit={e=>save('missed',e)} className="p22-form"><label>Литри<input inputMode="decimal" value={liters} onChange={e=>setLiters(e.target.value)} disabled={busy||locked}/></label><label className="p22-check"><input type="checkbox" checked={paid} onChange={e=>setPaid(e.target.checked)} disabled={busy||locked}/> Помня и платената сума</label>
  {paid&&<label>Сума (€)<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} disabled={busy||locked}/></label>}
  <button type="submit" disabled={busy||locked||!validPositive(liters)||Number(String(liters).replace(',','.'))>500||(paid&&!validPositive(amount))}>{busy?'Записвам…':'Добави пропуснатото гориво'}</button></form></div>
  <div className="p21-section"><h4>🏁 Приключване на пътуването</h4>
   {completed?<p role="status">{locked?'🔒':'🔓'} Пътуването е приключено. Крайни километри: {Number(settings.end_km||0).toLocaleString('bg-BG')} км.</p>:<form onSubmit={finishTrip}>
    <label>Краен километраж<input inputMode="numeric" type="number" min={Math.max(startKm+1,latestKm)} step="1" value={endKm} onChange={e=>setEndKm(e.target.value)} disabled={busy} placeholder="Крайни километри"/></label>
    {endKm&&<p role="status" className="muted">{validEnd?`Пробег при приключване: ${(desiredKm-startKm).toLocaleString('bg-BG')} км. Нищо не е записано.`:`Крайният километраж трябва да е поне ${Math.max(startKm+1,latestKm).toLocaleString('bg-BG')} км.`}</p>}
    <button type="submit" disabled={busy||!validEnd}>{busy?'Приключвам…':'🏁 Приключи пътуването'}</button>
   </form>}
  </div>
  {notice&&<p role="status">{notice}</p>}
 </div></div>;
}

// P99.48: actions are revealed on a left swipe; click on the title works with mouse/keyboard.
function SwipeTaskRow({task,complete,editing,editable,busy,open,onOpenChange,onToggle,onEdit,onDelete,editForm}){
 const gesture=useRef(null);
 const skipClick=useRef(false);
 const title=task.title||'Задача';
 const onDown=e=>{if(!editable||editing||e.button!==0)return;gesture.current={x:e.clientX,y:e.clientY};skipClick.current=false};
 const onUp=e=>{
  const start=gesture.current;gesture.current=null;
  if(!start||!editable||editing)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.25){
   skipClick.current=true;
   onOpenChange(dx<0?task._previewKey:null);
  }
 };
 return <div className={'task48-swipe-shell'+(open?' task48-is-open':'')+(complete?' task-visual-done':'')}>
  {editable&&!editing&&<div className="task48-actions" aria-hidden={!open}>
    <button type="button" className="task48-edit" disabled={busy} tabIndex={open?0:-1} onClick={()=>{onOpenChange(null);onEdit(task)}} aria-label={'Редактирай '+title}><span aria-hidden="true">✎</span><small>Редакция</small></button>
    <button type="button" className="task48-delete" disabled={busy} tabIndex={open?0:-1} onClick={()=>{onOpenChange(null);onDelete(task)}} aria-label={'Изтрий '+title}><span aria-hidden="true">×</span><small>Изтриване</small></button>
  </div>}
  <div className={'task-visual-item task-preview-item task48-swipe-face'+(complete?' task-visual-done':'')} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={()=>{gesture.current=null}}>
   <button type="button" className="task-preview-check" disabled={!editable||busy} aria-label={complete?'Отбележи като предстояща':'Отбележи като готова'} onClick={()=>{onOpenChange(null);onToggle(task)}}>{complete?'✓':'○'}</button>
   {editing?editForm:<button type="button" className="task-preview-name task48-title" disabled={!editable||busy} aria-expanded={open} aria-label={title+(editable?' — покажи действия':'')} title={editable?'Натисни за действия или плъзни наляво':title} onClick={()=>{if(skipClick.current){skipClick.current=false;return}if(editable)onOpenChange(open?null:task._previewKey)}}>{title}</button>}
  </div>
 </div>
}

// P99.75 — compact packing rows: tap the name or swipe left to reveal actions.
function PackingSwipeRow({item,locked,busy,open,onOpenChange,onToggle,onEdit,onDelete}){
 const start=useRef(null);
 const swallowClick=useRef(false);
 const onDown=e=>{if(locked||busy||e.button!==0)return;start.current={x:e.clientX,y:e.clientY};swallowClick.current=false};
 const onUp=e=>{const from=start.current;start.current=null;if(!from||locked||busy)return;
  const dx=e.clientX-from.x,dy=e.clientY-from.y;
  if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.25){swallowClick.current=true;onOpenChange(dx<0?item.item_id:null)}
 };
 return <div className={'packing75-swipe'+(open?' is-open':'')+(item.done?' is-done':'')}>
   {!locked&&<div className="packing75-actions" aria-hidden={!open}>
     <button type="button" tabIndex={open?0:-1} disabled={busy} onClick={()=>{onOpenChange(null);onEdit()}} aria-label={'Редактирай '+item.title}>✎<small>Редакция</small></button>
     <button type="button" tabIndex={open?0:-1} disabled={busy} onClick={()=>{onOpenChange(null);onDelete()}} aria-label={'Изтрий '+item.title}>×<small>Изтриване</small></button>
   </div>}
   <div className="packing75-face packing71-item" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={()=>{start.current=null}}>
    <label className="packing75-checkbox"><input type="checkbox" checked={!!item.done} disabled={busy||locked} aria-label={'Приготвено: '+item.title} onChange={()=>{onOpenChange(null);onToggle()}}/></label>
    <span className="packing75-title" role={locked?'text':'button'} tabIndex={busy||locked?-1:0} aria-expanded={locked?undefined:open} title={locked?item.title:'Натисни за действия или плъзни наляво'} onKeyDown={e=>{if((e.key==='Enter'||e.key===' ')&&!busy&&!locked){e.preventDefault();onOpenChange(open?null:item.item_id)}}} onClick={()=>{if(busy||locked)return;if(swallowClick.current){swallowClick.current=false;return}onOpenChange(open?null:item.item_id)}}>{item.title}</span>
   </div>
 </div>
}

// P99.71: per-trip packing list; independent of tasks, expenses and gallery.
const P9971_CATEGORIES=['Документи','Дрехи','Техника','Тоалетни принадлежности','Оборудване','Други'];
function PackingList({tripId,request,enabled}){
 const [snapshot,setSnapshot]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [title,setTitle]=useState('');
 const [category,setCategory]=useState('Дрехи');
 const [newCategory,setNewCategory]=useState('');
 const [categoryDialogOpen,setCategoryDialogOpen]=useState(false);
 const [expanded,setExpanded]=useState(P9971_CATEGORIES);
 const [editing,setEditing]=useState(null);
 const [openPackingItem,setOpenPackingItem]=useState(null);
 const [editTitle,setEditTitle]=useState('');
 const [editCategory,setEditCategory]=useState('Други');
 const [sources,setSources]=useState([]);
 const [source,setSource]=useState('');
 const [copyOpen,setCopyOpen]=useState(false);
 const latest=useRef(0);
 const refresh=async()=>{
   if(!request||!enabled)return;
   const token=++latest.current;
   try{const data=await request('/safe/neon/packing/'+encodeURIComponent(tripId));if(token===latest.current){setSnapshot(data);setError('');}}
   catch(e){if(token===latest.current)setError(String(e.message||e));}
 };
 useEffect(()=>{setSnapshot(null);setEditing(null);setOpenPackingItem(null);setSource('');setError('');void refresh();return()=>{latest.current++;}},[tripId,enabled]);
 useEffect(()=>{const onFocus=()=>{if(document.visibilityState==='visible'&&!busy)void refresh()};window.addEventListener('focus',onFocus);return()=>window.removeEventListener('focus',onFocus)},[tripId,enabled,busy]);
 const change=async(operation,item=null,fields={})=>{
   if(!snapshot||busy||snapshot.locked)return;
   setBusy(true);setError('');
   try{
     const response=await request('/safe/neon/packing','POST',{
       trip_id:tripId,operation,expected_revision:snapshot.revision,
       ...(item?{item_id:item.item_id,expected_version:item.version}:{}),...fields});
     setSnapshot(old=>({...old,revision:response.revision,items:response.items,categories:response.categories||old?.categories}));
     if(operation==='add_category'){setCategory(fields.title);setExpanded(old=>old.includes(fields.title)?old:[...old,fields.title]);setNewCategory('');setCategoryDialogOpen(false);}
     setEditing(null);setOpenPackingItem(null);setTitle('');setCopyOpen(false);
   }catch(e){setError(String(e.message||e));await refresh().catch(()=>{});}
   finally{setBusy(false);}
 };
 const fetchSources=async()=>{
   setCopyOpen(v=>!v);
   if(!copyOpen){try{const data=await request('/safe/neon/packing-sources/'+encodeURIComponent(tripId));setSources(data.sources||[]);}catch(e){setError(String(e.message||e));}}
 };
 const items=snapshot?.items||[];
 const categoryChoices=[...new Set([...(snapshot?.categories||P9971_CATEGORIES),...items.map(it=>it.category)])];
 const packed=items.filter(x=>x.done).length;
 const pct=items.length?Math.round(100*packed/items.length):0;
 const locked=!!snapshot?.locked;
 return <div className="packing71">
   <div className="travel-card packing71-hero">
    <div className="packing71-head"><div><h3 className="p997-section-title">Багаж</h3><p>Всичко необходимо за пътуването</p></div><strong>{pct}%</strong></div>
    <div className="packing71-track"><span style={{width:pct+'%'}}/></div>
    <div className="packing71-meta"><span>{packed} от {items.length} приготвени</span><button type="button" className="ghost" disabled={busy} onClick={()=>void refresh()} title="Обнови списъка">↻ Обнови</button></div>
   </div>
   {error&&<div className="travel-card packing71-error" role="alert">⚠️ {error}</div>}
   {!enabled?<div className="travel-card">Списъкът се зарежда от Neon само за активните пътувания.</div>:
    !snapshot?<div className="travel-card">Зареждам багажа…</div>:<>
    {locked&&<div className="travel-card muted">🔒 Това пътуване е приключено. За промени го отключи временно от настройките.</div>}
    {!locked&&<div className="travel-card packing71-add">
      <form id="packing73-add-form" onSubmit={e=>{e.preventDefault();if(title.trim())void change('add',null,{title:title.trim(),category})}}>
       <input aria-label="Нова вещ" maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Какво да вземем?" disabled={busy}/>
       <select aria-label="Категория на вещта" value={category} onChange={e=>setCategory(e.target.value)} disabled={busy}>{categoryChoices.map(g=><option key={g}>{g}</option>)}</select>
      </form>
      <div className="packing73-buttons">
       <button type="submit" form="packing73-add-form" disabled={busy||!title.trim()}>+ Добави</button>
       <button type="button" disabled={busy} onClick={()=>{setNewCategory('');setCategoryDialogOpen(true)}}>+ Категория</button>
      </div>
      <button type="button" className="packing71-copy-toggle ghost" onClick={()=>void fetchSources()} disabled={busy}>Копирай списък от друго пътуване</button>
      {copyOpen&&<div className="packing71-copy"><select aria-label="Източник на списъка" value={source} onChange={e=>setSource(e.target.value)}><option value="">Избери пътуване</option>{sources.map(it=><option value={it.trip_id} key={it.trip_id}>{it.name} ({it.count})</option>)}</select><button type="button" disabled={busy||!source} onClick={()=>{if(window.confirm('Да копирам вещите с празни отметки? Наличните вещи ще се запазят.'))void change('copy',null,{source_trip_id:source});}}>Копирай</button>{!sources.length&&<small>Няма друго пътуване със списък за багаж.</small>}</div>}
    </div>}
    {categoryChoices.filter(g=>items.some(x=>x.category===g)||!P9971_CATEGORIES.includes(g)).map(g=>{
       const group=items.filter(it=>it.category===g),count=group.filter(it=>it.done).length,open=expanded.includes(g);
       return <div className="travel-card packing71-group" key={g}>
         <button type="button" className="packing71-group-head" aria-expanded={open} onClick={()=>setExpanded(old=>open?old.filter(x=>x!==g):[...old,g])}><span>{g}</span><span>{count}/{group.length} {open?'⌃':'⌄'}</span></button>
         {open&&<div className="packing71-items">{group.map(it=>
          <div key={it.item_id}>
           {editing===it.item_id?<form className="packing71-edit" onSubmit={e=>{e.preventDefault();if(editTitle.trim())void change('edit',it,{title:editTitle.trim(),category:editCategory})}}><input value={editTitle} maxLength={160} onChange={e=>setEditTitle(e.target.value)} disabled={busy} aria-label="Промени името"/><select value={editCategory} onChange={e=>setEditCategory(e.target.value)} disabled={busy}>{categoryChoices.map(k=><option key={k}>{k}</option>)}</select><div><button type="submit" disabled={busy||!editTitle.trim()}>Запази</button><button type="button" className="ghost" onClick={()=>setEditing(null)}>Отказ</button></div></form>:
           <PackingSwipeRow item={it} locked={locked} busy={busy} open={openPackingItem===it.item_id} onOpenChange={setOpenPackingItem} onToggle={()=>void change('toggle',it)} onEdit={()=>{setEditing(it.item_id);setEditTitle(it.title);setEditCategory(it.category)}} onDelete={()=>{if(window.confirm('Да изтрия „'+it.title+'“ от багажа?'))void change('delete',it)}}/>}
          </div>)}
         </div>}
       </div>})}
    {!items.length&&<div className="travel-card packing71-empty">Списъкът е празен. Добави първата вещ или копирай от друго пътуване.</div>}
   </>}
   {categoryDialogOpen&&createPortal(<div className="packing73-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setCategoryDialogOpen(false)}}>
     <div className="packing73-dialog" role="dialog" aria-modal="true" aria-labelledby="packing73-dialog-title">
      <div className="packing73-dialog-head"><h3 id="packing73-dialog-title">Нова категория</h3><button type="button" className="ghost" aria-label="Затвори" disabled={busy} onClick={()=>setCategoryDialogOpen(false)}>×</button></div>
      <form onSubmit={e=>{e.preventDefault();if(newCategory.trim())void change('add_category',null,{title:newCategory.trim()})}}>
       <input autoFocus aria-label="Име на категория" maxLength={50} placeholder="Например Аптечка" value={newCategory} onChange={e=>setNewCategory(e.target.value)} disabled={busy}/>
       <div className="packing73-dialog-buttons"><button type="button" className="ghost" disabled={busy} onClick={()=>setCategoryDialogOpen(false)}>Отказ</button><button type="submit" disabled={busy||!newCategory.trim()}>Добави</button></div>
      </form>
      {error&&<p role="alert" className="packing73-dialog-error">{error}</p>}
     </div>
    </div>,document.body)}
 </div>
}

function TripDetails({trip,detail,readOnly,previewReadOnly=false,neonPrimaryWritable=false,onTripFinished,onOpenPreview,onExpenseAction,expenseDraft,financeOwned=false,onTaskPreflight,onTaskChange,onTasksSaved,onRoutePreflight,onRouteChange,onRouteSaved,onFavoritesLoad,onFavoriteChange,galleryAuthHeaders,onCoverChanged,coverRevision=0,showCoverHero=false,onNeonRequest,neonTripId,expensiveFuelPrice=1.8}) {
 const [section,setSection]=useState('summary');
 const [neonExpenseView,setNeonExpenseView]=useState(false);
 const [p932Mode,setP932Mode]=useState(false);
 const [p934View,setP934View]=useState(false); const [p934Data,setP934Data]=useState(null); const [p934Busy,setP934Busy]=useState(false); const [p934Error,setP934Error]=useState('');
 const [p932Workspace,setP932Workspace]=useState(null);
 // P94.2: the normal expense action for the already-migrated test trip uses Neon.
 const p942Test=String(neonTripId||'')==='ТЕСТ_НОВО_–_PixelApp'||neonPrimaryWritable===true;
 const [p942Data,setP942Data]=useState(null);
 const [p942Error,setP942Error]=useState('');
 const [p942Form,setP942Form]=useState(false);
 const [p942Saving,setP942Saving]=useState(false);
 useEffect(()=>{if(!p942Form)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';const onKey=(event)=>{if(event.key==='Escape'&&!p942Saving){setP942Form(false);setP943Editing(null);}};document.addEventListener('keydown',onKey);return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',onKey)};},[p942Form,p942Saving]);
 const [p942Amount,setP942Amount]=useState('');
 const [p942Category,setP942Category]=useState('Други');
 const [p942Description,setP942Description]=useState('');
 const [p9968Deposit,setP9968Deposit]=useState(false);
 const [p943Editing,setP943Editing]=useState(null);
 const [p943Liters,setP943Liters]=useState('');
 const [p943Km,setP943Km]=useState('');
 const [p943FuelKind,setP943FuelKind]=useState('untagged');
 const fuelFormActive=p942Category==='Транспорт'&&/гориво|зареждане|дизел|бензин|газ|lpg|cng/i.test(p942Description);
 const isFuelExpense=r=>String(r?.category||'')==='Транспорт'&&(Number(r?.liters||0)>0||Number(r?.current_km||0)>0||/\[(?:ПЪЛНО|ПЪЛЕН|ЧАСТИЧНО)\s+ЗАРЕЖДАНЕ\]/i.test(String(r?.description||'')));
 const fuelFieldsVisible=(!!p943Editing&&isFuelExpense(p943Editing))||(!p943Editing&&fuelFormActive);
 const fuelPrefix=/^\[(?:ПЪЛНО|ПЪЛЕН|ЧАСТИЧНО)\s+ЗАРЕЖДАНЕ\]\s*/i;
 const [p950BudgetOpen,setP950BudgetOpen]=useState(false);
 const [p952CarOpen,setP952CarOpen]=useState(false);
 const p942Reload=async()=>{
  if(!p942Test||!onNeonRequest)return;
  try{const result=await onNeonRequest('/safe/neon/managed-source/'+encodeURIComponent(neonTripId));
   if(!result?.ok||result?.write_enabled!==true||!result?.workspace||!Number.isInteger(Number(result.revision)))throw Error('Neon не потвърди работно копие с разрешени записи.');
   if(!Array.isArray(result.workspace.expenses)||!Array.isArray(result.workspace.settings)||!Array.isArray(result.workspace.tasks))throw Error('Neon върна непълен списък със записи.');
   setP942Data({...result,records:result.workspace});setP942Error('');
  }catch(e){setP942Data(null);setP942Error(String(e.message||e));}
 };
 useEffect(()=>{setP942Data(null);setP942Error('');setP942Form(false);setP943Editing(null);if(p942Test)void p942Reload();},[neonTripId,neonPrimaryWritable]);
 useEffect(()=>{if(!p942Test)return;const refresh=()=>{if(document.visibilityState==='visible')void p942Reload()};window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh)},[neonTripId]);
 const p943Action=async(action,record)=>{
  if(p953Finished||!p942Test||!p942Data||p942Saving||!record?._neonRowId)return;
  if(/\[(?:ПРОПУСНАТО\s+ГОРИВО|ГОРИВО\s+БЕЗ\s+СТОЙНОСТ)\]/i.test(String(record.description||''))){setP942Error('Пропуснатите литри се управляват от настройките на автомобила.');return;}
  if(action==='edit'){
   const raw=String(record.description||'');
   setP943Editing(record);setP942Amount(String(record.amount??''));setP942Category(String(record.category||'Други'));setP9968Deposit(record.type==='deposit');
   setP942Description(isFuelExpense(record)?raw.replace(fuelPrefix,''):raw);
   setP943Liters(String(record.liters??''));setP943Km(String(record.current_km??''));
   setP943FuelKind(/^\[(?:ПЪЛНО|ПЪЛЕН)\s+ЗАРЕЖДАНЕ\]/i.test(raw)?'full':/^\[ЧАСТИЧНО\s+ЗАРЕЖДАНЕ\]/i.test(raw)?'partial':'untagged');
   setP942Error('');setP942Form(true);return;
  }
  if(action!=='delete'||!window.confirm(isFuelExpense(record)?'Да изтрия зареждането? Това ще преизчисли разхода на гориво и пробега по етапи.':'Да изтрия този разход?'))return;
  setP942Saving(true);setP942Error('');
  try{await onNeonRequest('/safe/neon/expense','POST',{trip_id:neonTripId,dataset:'expenses',operation:'delete',row_id:record._neonRowId,expected_version:record._neonVersion});await p942Reload();}
  catch(err){await p942Reload();setP942Error(String(err.message||err));}
  finally{setP942Saving(false);}
 };
 const p942Add=async(e)=>{
  e.preventDefault();if(!p942Data||p942Saving||p953Finished)return;
  const amount=Number(String(p942Amount).replace(',','.'));
  const fuelEdit=!!p943Editing&&isFuelExpense(p943Editing);
  const newFuel=!p943Editing&&fuelFormActive;
  if(!Number.isFinite(amount)||((fuelEdit||newFuel)?amount<0:amount<=0)||amount>100000){setP942Error('Въведи валидна сума.');return;}
  if(fuelEdit||newFuel){
   const rawLiters=String(p943Liters).trim().replace(',','.');
   const rawKm=String(p943Km).trim();
   const l=Number(rawLiters);
   if(!/^\d+(?:\.\d{1,2})?$/.test(rawLiters)||!Number.isFinite(l)||l<=0||l>200){setP942Error('Литрите трябва да са над 0 и до 200, с максимум 2 знака след запетаята.');return;}
   if((p943FuelKind!=='untagged'||rawKm)&&(!/^\d{1,9}$/.test(rawKm)||Number(rawKm)<=0)){setP942Error('Въведи валиден цял километраж.');return;}
   if(newFuel){
    if(String(p943FuelKind)!=='full'&&String(p943FuelKind)!=='partial'){setP942Error('Избери пълно или частично зареждане.');return;}
    if(String(settings.car_trip||'').toLowerCase()!=='да'){setP942Error('Това пътуване не е отбелязано като пътуване с автомобил.');return;}
   }
  }
  setP942Saving(true);setP942Error('');
  try{
   if(newFuel){
    await onNeonRequest('/safe/neon/car-action','POST',{
     trip_id:neonTripId,operation:'refuel',expected_revision:p942Data.revision,
     amount:String(amount),liters:String(p943Liters).trim().replace(',','.'),current_km:String(p943Km).trim(),
     full:p943FuelKind==='full',description:p942Description.trim()
    });
    setP942Form(false);setP942Amount('');setP942Description('');setP943Liters('');setP943Km('');
    await p942Reload();return;
   }
   const editing=p943Editing;
   const kindLabel=p943FuelKind==='full'?'[ПЪЛНО ЗАРЕЖДАНЕ] ':p943FuelKind==='partial'?'[ЧАСТИЧНО ЗАРЕЖДАНЕ] ':'';
   const row=editing?{trip_id:neonTripId,date:String(editing.date),amount:String(amount),category:fuelEdit?'Транспорт':p942Category,description:fuelEdit?kindLabel+p942Description.trim():p942Description.trim(),type:fuelEdit?'expense':p9968Deposit?'deposit':'expense',liters:fuelEdit?String(p943Liters).trim().replace(',','.'):String(editing.liters??''),current_km:fuelEdit?String(p943Km).trim():String(editing.current_km??'')}:
    {trip_id:neonTripId,date:new Date().toLocaleDateString('bg-BG'),amount:String(amount),category:p942Category,description:p942Description.trim(),type:p9968Deposit?'deposit':'expense',liters:'',current_km:''};
   await onNeonRequest('/safe/neon/expense','POST',{trip_id:neonTripId,dataset:'expenses',operation:editing?'edit':'add',
    ...(editing?{row_id:editing._neonRowId,expected_version:editing._neonVersion}:{}),row});
   setP942Form(false);setP943Editing(null);setP942Amount('');setP942Description('');setP9968Deposit(false);await p942Reload();
  }catch(err){await p942Reload();setP942Error(String(err.message||err));}finally{setP942Saving(false);}
 };
 const [p931StageMode,setP931StageMode]=useState(false);
 const [p931Stage,setP931Stage]=useState(null);
 const [p931Loading,setP931Loading]=useState(false);
 const [p931Notice,setP931Notice]=useState('');
 const [neonExpenseWorkspace,setNeonExpenseWorkspace]=useState(null);
 const [mapTab,setMapTab]=useState('route');
 const [neonTaskMode,setNeonTaskMode]=useState(false);
 const [neonPrimaryTest,setNeonPrimaryTest]=useState(false);
 const [neonPrimaryBusy,setNeonPrimaryBusy]=useState(false);
 const [neonPrimaryMessage,setNeonPrimaryMessage]=useState('');
 const [sharedMode,setSharedMode]=useState(null);
 const [sharedModeError,setSharedModeError]=useState('');
 // Read the common mode from Neon. Never silently fall back after a failed read.
 useEffect(()=>{
  let live=true;
  const id=String(neonTripId||'');
  if(p942Test||!onNeonRequest||!/(тест|test)/i.test(id)){
   setNeonTaskMode(false);setSharedMode(null);setSharedModeError('');return;
  }
  setSharedMode(null);setSharedModeError('');
  onNeonRequest('/safe/neon-task-shared-mode/'+encodeURIComponent(id)).then(result=>{
   if(!live)return;
   setSharedMode(result);setNeonTaskMode(result.mode==='neon');setNeonPrimaryTest(result.mode==='neon');
  }).catch(e=>{if(live)setSharedModeError(String(e.message||e))});
  return ()=>{live=false};
 },[neonTripId]);
 const changeSharedTaskMode=async(mode)=>{
  const id=String(neonTripId||'');
  if(!sharedMode||neonPrimaryBusy)return;
  if(mode===sharedMode.mode)return;
  const question=mode==='neon'
   ?'Да създадем нов проверен архив и да включим Neon за задачите в това ТЕСТОВО пътуване и на ДВАТА профила? Drive задачите остават отделни.'
   :'Да изберем Drive за задачите в това тестово пътуване и на двата профила? Промените в Neon НЕ се копират автоматично обратно в Drive.';
  if(!window.confirm(question))return;
  setNeonPrimaryBusy(true);setNeonPrimaryMessage(mode==='neon'?'Архивирам и включвам общ режим…':'Записвам общия избор…');
  try{
   const result=await onNeonRequest('/safe/neon-task-shared-mode','POST',{trip_id:id,mode,expected_version:sharedMode.version});
   setSharedMode(result);setNeonTaskMode(result.mode==='neon');setNeonPrimaryTest(result.mode==='neon');
   setNeonPrimaryMessage('✅ Общ режим: '+(result.mode==='neon'?'Neon':'Drive')+' · версия '+result.version+(result.backup_filename?' · архив '+result.backup_filename:''));
  }catch(e){
   setNeonPrimaryMessage('⚠️ '+String(e.message||e)+' · обнови режима преди нов запис');
   setSharedMode(null);setSharedModeError('Обнови страницата, за да прочетеш актуалния общ избор.');
  }finally{setNeonPrimaryBusy(false)}
 };
 const [taskBusy,setTaskBusy]=useState(false);
 const [taskMessage,setTaskMessage]=useState('');
 const [taskName,setTaskName]=useState('');
 const [taskEditing,setTaskEditing]=useState(null);
 const [taskSwipeOpen,setTaskSwipeOpen]=useState(null);
 const [taskEditText,setTaskEditText]=useState('');
 const [taskEditRevision,setTaskEditRevision]=useState('');
 const [taskEditOriginal,setTaskEditOriginal]=useState(null);
 const [routeBusy,setRouteBusy]=useState(false);
 const [routeMessage,setRouteMessage]=useState('');
 const [routeName,setRouteName]=useState('');
 const [routeDetailsOpen,setRouteDetailsOpen]=useState(false);
 const [routeLat,setRouteLat]=useState('');
 const [routeLon,setRouteLon]=useState('');
 const [routeType,setRouteType]=useState('planned');
 const [routePosition,setRoutePosition]=useState('-1');
 const [routeFocus,setRouteFocus]=useState(null);
 const [roadRoute,setRoadRoute]=useState({status:'idle',legs:[],total:0});

 const [favorites,setFavorites]=useState([]);
 const [favoriteHash,setFavoriteHash]=useState('');
 const [favoriteBusy,setFavoriteBusy]=useState(false);
 const [favoriteMessage,setFavoriteMessage]=useState('');
 const [favoriteEditing,setFavoriteEditing]=useState(-1);
 const [favoriteEditorOpen,setFavoriteEditorOpen]=useState(false);
 const [favoriteName,setFavoriteName]=useState('');
 const [favoriteLat,setFavoriteLat]=useState('');
 const [favoriteLon,setFavoriteLon]=useState('');
 const refreshFavorites=async()=>{
  const result=await onFavoritesLoad();
  setFavorites(result.places||[]);setFavoriteHash(result.sha256||'');
 };
 useEffect(()=>{if(section==='map'){if(p942Test)void p942Reload();else if(!previewReadOnly)void refreshFavorites().catch(e=>setFavoriteMessage('⚠️ '+String(e.message||e)));}},[section,trip?.id]);
 const saveFavorite=async(operation,index=-1)=>{
  if(!routeEditable||favoriteBusy)return;
  const title=favoriteName.trim(),lat=Number(favoriteLat),lon=Number(favoriteLon);
  if(operation!=='delete'&&(!title||!favoriteLat.trim()||!favoriteLon.trim()||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)){
   setFavoriteMessage('⚠️ Въведи валидно име и координати.');return;
  }
  setFavoriteBusy(true);setFavoriteMessage('');
  try{
   if(p942Test){
    if(!p942Data?.records?.points)throw Error('Neon картата не е заредена.');
    await onNeonRequest('/safe/neon/points-action','POST',{trip_id:neonTripId,kind:'favorite',operation,
     expected_revision:p942Data.revision,index,title,lat,lon});
    await p942Reload();setFavoriteEditing(-1);setFavoriteEditorOpen(false);setFavoriteName('');setFavoriteLat('');setFavoriteLon('');
    setFavoriteMessage('');return;
   }
   const current=await onFavoritesLoad();
   if(!current.can_write)throw Error('Google Drive се е променил. Обнови страницата.');
   await onFavoriteChange({operation,index,title,lat,lon,expected_sha256:current.sha256});
   await refreshFavorites();setFavoriteEditing(-1);setFavoriteEditorOpen(false);setFavoriteName('');setFavoriteLat('');setFavoriteLon('');
   setFavoriteMessage('✅ Записано и проверено в Google Drive.');
  }catch(e){if(p942Test)await p942Reload();setFavoriteMessage('⚠️ '+String(e.message||e))}finally{setFavoriteBusy(false)}
 };
 const [gpsBusy,setGpsBusy]=useState(false);
 const [gpsMessage,setGpsMessage]=useState('');
 const useCurrentGps=()=>{
  if(!navigator.geolocation){setGpsMessage('Този браузър не поддържа GPS местоположение.');return;}
  setGpsBusy(true);setGpsMessage('Определям текущото местоположение…');
  navigator.geolocation.getCurrentPosition(
   position=>{
    const lat=position.coords.latitude,lon=position.coords.longitude;
    setRouteLat(lat.toFixed(6));setRouteLon(lon.toFixed(6));setRouteDetailsOpen(true);
    setRouteName(name=>name.trim()||'📍 Моята локация');
    setRouteFocus({lat,lon});
    setGpsMessage('📍 Координатите са попълнени. Провери ги и натисни „Запиши спирката“, ако искаш да ги запазиш.');
    setGpsBusy(false);
   },
   error=>{
    setGpsBusy(false);
    setGpsMessage(error.code===1?'GPS достъпът е отказан. Разреши местоположението от настройките на браузъра.': 'GPS местоположението не беше определено. Опитай на открито или използвай търсенето.');
   },{enableHighAccuracy:true,timeout:12000,maximumAge:30000}
  );
 };
 const [placeQuery,setPlaceQuery]=useState('');
 const [placeResults,setPlaceResults]=useState([]);
 const [placeSearching,setPlaceSearching]=useState(false);
 const [placeSearchError,setPlaceSearchError]=useState('');
 const placeSearchLast=useRef(0);
 const placeSearchSeq=useRef(0);
 const searchRoutePlace=async(e)=>{
  e.preventDefault();
  const query=placeQuery.trim();
  if(query.length<3||placeSearching)return;
  const now=Date.now();
  if(now-placeSearchLast.current<1100){setPlaceSearchError('Изчакай секунда преди ново търсене.');return;}
  placeSearchLast.current=now;
  const requestId=++placeSearchSeq.current;
  setPlaceSearching(true);setPlaceSearchError('');setPlaceResults([]);
  try{
   // Nominatim public search: only explicit user clicks, no autocomplete/bulk requests.
   const url=new URL('https://nominatim.openstreetmap.org/search');
   url.searchParams.set('q',query);url.searchParams.set('format','jsonv2');
   url.searchParams.set('limit','5');url.searchParams.set('addressdetails','1');
   url.searchParams.set('accept-language','bg,en');
   const response=await fetch(url.toString(),{headers:{Accept:'application/json'}});
   if(!response.ok)throw new Error(`Услугата за търсене не отговори (${response.status}).`);
   const results=await response.json();
   if(requestId!==placeSearchSeq.current)return;
   if(!Array.isArray(results))throw new Error('Невалиден отговор от търсенето.');
   let places=results.filter(p=>Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))).slice(0,5);
   // Photon indexes multilingual OpenStreetMap names and can find places that
   // Nominatim misses with a localized spelling. Only search on button click.
   if(!places.length){
    try{
     const fallback=new URL('https://photon.komoot.io/api/');
     fallback.searchParams.set('q',query);
     fallback.searchParams.set('limit','5');
     const photonResponse=await fetch(fallback.toString(),{headers:{Accept:'application/json'}});
     if(photonResponse.ok){
      const photonData=await photonResponse.json();
      const features=Array.isArray(photonData?.features)?photonData.features:[];
      places=features.map((f,i)=>{
       const p=f.properties||{},coords=f.geometry?.coordinates||[];
       const parts=[p.name,p.street,p.city,p.state,p.country].filter(Boolean);
       return {place_id:`photon-${p.osm_id||i}`,name:p.name||p.city||query,
        display_name:[...new Set(parts)].join(', ')||query,lon:coords[0],lat:coords[1]};
      }).filter(p=>Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))).slice(0,5);
     }
    }catch(_fallbackError){/* Manual coordinates remain available. */}
   }
   if(requestId!==placeSearchSeq.current)return;
   setPlaceResults(places);
   if(!places.length)setPlaceSearchError('Няма намерени места. Опитай с международното име (например Colosseo, Roma) или въведи координати.');
  }catch(error){if(requestId===placeSearchSeq.current)setPlaceSearchError('Търсенето не успя. Можеш да въведеш координатите ръчно. '+String(error.message||error));}
  finally{if(requestId===placeSearchSeq.current)setPlaceSearching(false);}
 };
 const chooseRoutePlace=(p)=>{
  const fullName=String(p.display_name||'').trim();
  const shortName=String(p.name||fullName.split(',')[0]||placeQuery).trim();
  setRouteName(shortName.slice(0,150));setRouteLat(String(p.lat));setRouteLon(String(p.lon));
  setPlaceQuery(fullName);setPlaceResults([]);setPlaceSearchError('');setRouteDetailsOpen(true);
 };

 useEffect(()=>{setP934View(false);setP934Data(null);setP934Error('');setP932Mode(false);setP932Workspace(null);setP931StageMode(false);setP931Stage(null);setP931Notice('');setNeonExpenseView(false);setNeonExpenseWorkspace(null);setNeonTaskMode(false);setSection('summary');setTaskName('');setTaskEditing(null);setTaskEditRevision('');setTaskEditOriginal(null);setTaskMessage('');setRouteDetailsOpen(false);},[trip?.id]);
 const isP931Test=Boolean(onNeonRequest&&String(neonTripId||'')==='ТЕСТ_НОВО_–_PixelApp');
 const isP934Canary=Boolean(onNeonRequest&&String(neonTripId||'')==='ТЕСТ_НОВО_–_PixelApp');
 const loadP934=async()=>{
  if(!isP934Canary)return;
  setP934Busy(true);setP934Error('');
  try{
   const data=await onNeonRequest('/safe/p934-canary-preview/'+encodeURIComponent(neonTripId));
   if(!data?.ok||!data.readonly||!data.matched_current_drive)throw Error('Neon копието не е потвърдено.');
   setP932Mode(false);setP931StageMode(false);setNeonExpenseView(false);setP934Data(data);setP934View(true);
  }catch(e){setP934View(false);setP934Data(null);setP934Error(String(e?.message||e))}
  finally{setP934Busy(false)}
 };
 useEffect(()=>{if(!p934View||!isP934Canary)return;const onFocus=()=>{if(document.visibilityState==='visible')void loadP934()};window.addEventListener('focus',onFocus);return()=>window.removeEventListener('focus',onFocus)},[p934View,neonTripId]);

 // P93.5: reuse the already-tested P93.2 editable workspace, never create a fourth copy.
 const activateP935=async()=>{
  if(!isP934Canary||p934Busy)return;
  setP934Busy(true);setP934Error('');
  try{
   // Fail closed if today's Drive has diverged from the immutable migration baseline.
   const verified=await onNeonRequest('/safe/p934-canary-preview/'+encodeURIComponent(neonTripId));
   if(!verified?.ok||!verified?.matched_current_drive)throw Error('Текущият Drive не съвпада с провереното P93.0 копие.');
   // This workspace already contains the P93.2 test edits and its independent backups.
   const editable=await onNeonRequest('/safe/p932-workspace/'+encodeURIComponent(neonTripId));
   if(!editable?.ok||!editable?.records)throw Error('Липсва P93.2 копието.');
   if(!window.confirm('P93.5: Използвай съществуващото P93.2 Neon копие за разходите на това ТЕСТ пътуване? Оригиналният Drive НЕ се обновява. При връщане към Drive новите Neon редакции няма да се виждат там.'))return;
   setP934View(false);setP934Data(null);setP931StageMode(false);setNeonExpenseView(false);
   setP932Workspace(editable);setP932Mode(true);
  }catch(e){setP934Error(String(e?.message||e))}
  finally{setP934Busy(false)}
 };
 const loadP931=async()=>{
  if(!isP931Test)return;
  setP934View(false);setP934Data(null);setP932Mode(false);setP931Loading(true);setP931Notice('');
  try{const r=await onNeonRequest('/safe/p931-stage-preview/'+encodeURIComponent(neonTripId));if(!r.ok||!r.readonly)throw new Error('Невалиден тестов отговор.');setP931Stage(r);setP931StageMode(true);setNeonExpenseView(false)}
  catch(e){setP931StageMode(false);setP931Stage(null);setP931Notice('⚠️ '+String(e.message||e))}
  finally{setP931Loading(false)}
 };
 useEffect(()=>{if(!p931StageMode||!isP931Test)return;const handler=()=>{if(document.visibilityState==='visible')void loadP931()};window.addEventListener('focus',handler);return()=>window.removeEventListener('focus',handler)},[p931StageMode,neonTripId]);
 const isNeonExpenseTest=Boolean(onNeonRequest&&/(тест|test)/i.test(String(neonTripId||'')));
 const p934Active=isP934Canary&&p934View&&Boolean(p934Data?.records);
 const p932Active=isP931Test&&p932Mode&&Boolean(p932Workspace?.records);
 const p931Active=!p932Active&&isP931Test&&p931StageMode&&Boolean(p931Stage?.records);
 const neonActive=!p932Active&&!p931Active&&isNeonExpenseTest&&neonExpenseView&&Boolean(neonExpenseWorkspace?.records);
 const neonRows=neonExpenseWorkspace?.records?.expenses?.map(x=>x.data)||[];
 const neonBudgets=neonExpenseWorkspace?.records?.budgets?.map(x=>x.data)||[];
 const rows=p942Test?(p942Data?.records?.expenses||[]).map(x=>({...x.data,_neonRowId:x.row_id,_neonVersion:x.version})):p934Active?(p934Data.records.expenses||[]):(p932Active?p932Workspace.records.expenses.map(x=>x.data):(p931Active?p931Stage.records.expenses:(neonActive?neonRows:applyExpenseDraft(detail?.expenses||[],expenseDraft)))), settings=p942Test?(p942Data?.records?.settings?.[0]?.data||detail?.settings||trip?.settings||{}):p934Active?(p934Data.records.settings?.[0]||{}):(p932Active?(p932Workspace.records.settings?.[0]?.data||{}):(p931Active?(p931Stage.records.settings?.[0]||{}):(detail?.settings||trip?.settings||{}))), budgets=p942Test?(p942Data?.records?.budgets||[]).map(x=>x.data):p934Active?(p934Data.records.budgets||[]):(p932Active?p932Workspace.records.budgets.map(x=>x.data):(p931Active?p931Stage.records.budgets:(neonActive?neonBudgets:(detail?.budgets||[])))), tasks=p942Test?(p942Data?.records?.tasks||[]).map(x=>({...x.data,_neonRowId:x.row_id,_neonVersion:x.version})):detail?.tasks||[], points=p942Test?(p942Data?.records?.points||[]).map(x=>({...x.data,_neonRowId:x.row_id,_neonVersion:x.version})):detail?.points||[];
 const p936DriveRows=detail?.expenses||[];
 const p936DriveBudgets=detail?.budgets||[];
 const p936DriveSettings=detail?.settings||trip?.settings||{};
 const p936Number=x=>Number.isFinite(Number(x))?Number(x):0;
 const p936Metrics=(entries,limits,config)=>{
   const expenses=(entries||[]).filter(x=>x.type==='expense'||x.type==='deposit');
   const spent=expenses.reduce((sum,x)=>sum+p936Number(x.amount),0);
   const global=(limits||[]).filter(x=>x.category==='__GLOBAL__').reduce((sum,x)=>sum+p936Number(x.budget),0);
   const categoryLimits=(limits||[]).filter(x=>x.category!=='__GLOBAL__'&&p936Number(x.budget)>0);
   const limit=global>0?global:categoryLimits.reduce((sum,x)=>sum+p936Number(x.budget),0);
   const fuel=(entries||[]).filter(x=>x.type==='expense'&&x.category==='Транспорт'&&p936Number(x.liters)>0);
   const fuelLiters=fuel.reduce((sum,x)=>sum+p936Number(x.liters),0)+p936Number(config?.manual_fuel);
   const start=p936Number(config?.start_km);
   const end=p936Number(config?.end_km)||Math.max(0,...(entries||[]).map(x=>p936Number(x.current_km)));
   const distance=Math.max(0,end-start);
   return {spent,limit,fuelLiters,distance,average:distance>0&&fuelLiters>0?fuelLiters/distance*100:null, fuelEntries:fuel.length,categoryCount:categoryLimits.length};
 };
 const p936Drive=p936Metrics(p936DriveRows,p936DriveBudgets,p936DriveSettings);
 const p936Neon=p936Metrics(rows,budgets,settings);
 const p936Display=(value,unit='',decimals=2)=>value===null?'—':Number(value).toLocaleString('bg-BG',{minimumFractionDigits:decimals,maximumFractionDigits:decimals})+unit;
 const p936Comparisons=[
  ['Общо разходи',p936Drive.spent,p936Neon.spent,' €',2],
  ['Зададен бюджет',p936Drive.limit,p936Neon.limit,' €',2],
  ['Отчетени литри (вкл. пропуснати)',p936Drive.fuelLiters,p936Neon.fuelLiters,' л',2],
  ['Пробег',p936Drive.distance,p936Neon.distance,' км',0],
  ['Ориентировъчен разход',p936Drive.average,p936Neon.average,' л/100 км',1],
  ['Категории с бюджет',p936Drive.categoryCount,p936Neon.categoryCount,'',0],
 ];
 const p936Reconciliation=p932Active&&(
   <div className="travel-card" role="region" aria-label="P93.6 проверка Drive и Neon">
     <h3>🔎 P93.6 · Проверка на гориво и бюджети</h3>
     <p className="muted">Само сравнение. Нищо не се записва. Ако вече си редактирал разход в Neon, разлика спрямо Drive е нормална. Километрите и горивото тук са ориентир по същите общи данни, а не разрешение за миграция на настройките на автомобила.</p>
     <div style={{overflowX:'auto'}}><table style={{width:'100%',fontSize:'0.92rem'}}><thead><tr><th style={{textAlign:'left'}}>Показател</th><th>Drive</th><th>Neon · редакции</th></tr></thead><tbody>
     {p936Comparisons.map(([label,drive,neon,unit,decimals])=><tr key={label}><td>{label}</td><td style={{textAlign:'right',whiteSpace:'nowrap'}}>{p936Display(drive,unit,decimals)}</td><td style={{textAlign:'right',whiteSpace:'nowrap'}}>{p936Display(neon,unit,decimals)}{drive!==null&&neon!==null&&Math.abs(drive-neon)>0.011?' · ≠':''}</td></tr>)}
     </tbody></table></div>
     <p className="muted">⚠️ Специално зареждане, пропуснато гориво, бюджетни настройки и приключване на пътуване все още НЕ се записват през това Neon копие. Не ги тествай с реални данни. Няма автоматично обединяване на Drive и Neon.</p>
   </div>
 );
 const number=x=>Number.isFinite(Number(x))?Number(x):0;
 const allCosts=rows.filter(r=>['expense','deposit'].includes(r.type)).reduce((a,r)=>a+number(r.amount),0);
 const byCat={};rows.filter(paymentRow).forEach(r=>{const category=paymentCategory(r);byCat[category]=(byCat[category]||0)+number(r.amount)});
 const budgetEntries=budgets.filter(r=>r.category!=='__GLOBAL__'&&number(r.budget)>0);
 const globalBudget=budgets.filter(r=>r.category==='__GLOBAL__').reduce((a,r)=>a+number(r.budget),0);
 const budgetTotal=globalBudget>0?globalBudget:budgetEntries.reduce((a,r)=>a+number(r.budget),0);
 const fuelRows=rows.filter(r=>r.type==='expense'&&r.category==='Транспорт'&&number(r.liters)>0);
 // Streamlit: paid missing fuel is counted through manual_fuel, not row.liters.
 // The original settings already include old paid missing fuel; only newly drafted rows add here.
 const paidManualPreview=(expenseDraft?.newRows||[]).filter(r=>r._manualFromSettings&&r._manualFuelDelta>0).reduce((a,r)=>a+number(r._manualFuelDelta),0);
 const liters=fuelRows.reduce((a,r)=>a+number(r.liters),0)+number(settings.manual_fuel)+paidManualPreview;
 const fuelSpend=rows.filter(r=>r.type==='expense'&&r.category==='Транспорт'&&(number(r.liters)>0||/газ|гориво|зареждане|бензин|дизел/i.test(String(r.description||'')))).reduce((a,r)=>a+number(r.amount),0);
 const begin=number(settings.start_km),finish=number(settings.end_km);
 const maxReading=Math.max(0,...rows.map(r=>number(r.current_km)));
 const effectiveReading=finish>0?finish:maxReading;
 const km=Math.max(0,effectiveReading-begin);
 const avgLiters=fuelRows.reduce((sum,r)=>sum+number(r.liters),0)+number(settings.manual_fuel)+paidManualPreview;
 const avg=km>0&&avgLiters>0?avgLiters/km*100:0;
 const measuredFuel=confirmedFuelStage(rows,begin);
 const realConsumption=measuredFuel?.consumption??0;
 // Контролна справка — не променя основните изчисления или данните.
 const budgetCats=new Set(budgetEntries.map(b=>b.category));
 const budgetScopedCosts=globalBudget>0||!budgetCats.size?allCosts:rows.reduce((sum,r)=>{
   if(r.type==='expense'&&budgetCats.has(r.category))return sum+number(r.amount);
   if(r.type==='deposit'&&budgetCats.has(paymentCategory(r)))return sum+number(r.amount);
   return sum;
 },0);
 const serverSpent=number(trip?.spent),serverBudget=number(trip?.budget);
 const near=(a,b)=>Math.abs(a-b)<0.011;
 const controlRows=[
  ['Разходи — същият бюджетен обхват',budgetScopedCosts,serverSpent,'€'],
  ['Бюджет',budgetTotal,serverBudget,'€'],
 ];
 const controlOk=neonActive||controlRows.every(([,a,b])=>near(a,b));
 const taskIsDone=t=>['true','1','да','yes'].includes(String(t.done??'').toLowerCase());
 const previewTasks=tasks.map((t,i)=>({...t,_previewKey:String(t.item_id??`old-${i}`)}));
 const done=previewTasks.filter(taskIsDone).length;
  const p953Finished=p942Test&&(String(settings.trip_finished||'').toLowerCase()==='да'||Number(settings.end_km||0)>0)&&settings.temporary_unlocked!==true;
  const taskEditable=financeOwned && !p953Finished && (settings.temporary_unlocked===true||!trip?.settings?.trip_finished?.toLowerCase?.().includes('да')) && (!p942Test || Boolean(p942Data?.records?.tasks));
 // P94.9: normal tasks of the isolated test trip use the same verified workspace as expenses.
 // Other trips retain their existing Drive-backed task handlers unchanged.
 const changeTask=async(operation,t=null,title='')=>{
  if(!taskEditable||taskBusy)return;
  if(p942Test){
   setTaskBusy(true);setTaskMessage('');
   try{
    const data=t?{trip_id:neonTripId,item_id:String(t.item_id),title:operation==='edit'?title:String(t.title||''),
     done:operation==='toggle'?(taskIsDone(t)?'False':'True'):String(t.done??'False'),created:String(t.created||'')}
     :{trip_id:neonTripId,item_id:'P949_'+crypto.randomUUID(),title,done:'False',created:new Date().toLocaleString('bg-BG')};
    const requestOperation=operation==='toggle'?'edit':operation;
    if(requestOperation!=='add'&&(!t?._neonRowId||!Number.isInteger(t._neonVersion)))
     throw Error('Липсва версия на задачата. Обнови списъка.');
    // Preserve the version captured when editing started; never use a freshly loaded version to overwrite another profile.
    const expectedVersion=operation==='edit'?Number(taskEditRevision):t?._neonVersion;
    if(requestOperation!=='add'&&(!Number.isInteger(expectedVersion)||expectedVersion<1))
     throw Error('Невалидна версия. Отвори задачата отново.');
    await onNeonRequest('/safe/neon/collection','POST',{trip_id:neonTripId,dataset:'tasks',operation:requestOperation,
     ...(requestOperation!=='add'?{row_id:t._neonRowId,expected_version:expectedVersion}:{}),
     ...(requestOperation!=='delete'?{row:data}:{})});
    await p942Reload();
    setTaskName('');setTaskEditing(null);setTaskEditRevision('');setTaskEditOriginal(null);
    setTaskMessage('');
   }catch(err){await p942Reload();setTaskMessage('⚠️ '+String(err.message||err));}
   finally{setTaskBusy(false);}
   return;
  }
  setTaskBusy(true);setTaskMessage('');
  const perfStart=performance.now();let perfPre=0,perfWrite=0,perfRefresh=0;
  try{
   if(operation==='edit'&&(!taskEditRevision||!taskEditOriginal||String(taskEditOriginal.item_id)!==String(t?.item_id)))
    throw Error('Редакцията няма валидна начална версия. Отвори задачата отново.');
   const pre=operation==='edit'
     ? {can_write:true,sha256:taskEditRevision}
     : operation==='toggle'
       ? {can_write:true,sha256:'0'.repeat(64)}
       : await onTaskPreflight();
   perfPre=performance.now()-perfStart;
   if(!pre.can_write)throw Error('Записът не е разрешен или Google Drive е променен. Обнови страницата.');
   await onTaskChange({operation:operation==='toggle'?'toggle-fast':operation,item_id:t?.item_id||'',title,expected_sha256:pre.sha256,
    ...(operation==='toggle'?{expected_title:String(t?.title??''),expected_done:String(t?.done??'')}:{}),
    ...(operation==='edit'?{expected_title:taskEditOriginal.title,expected_done:taskEditOriginal.done}:{} )});
   perfWrite=performance.now()-perfStart-perfPre;
   await onTasksSaved();
   perfRefresh=performance.now()-perfStart-perfPre-perfWrite;
   const summary=`P91.8.9 · проверка ${(perfPre/1000).toFixed(1)}с · запис ${(perfWrite/1000).toFixed(1)}с · обновяване ${(perfRefresh/1000).toFixed(1)}с · общо ${((performance.now()-perfStart)/1000).toFixed(1)}с`;
   console.info('PIXELAPP_CLIENT_PERF tasks',summary);
   setTaskName('');setTaskEditing(null);setTaskEditRevision('');setTaskEditOriginal(null);setTaskMessage('✅ Записано и проверено в Google Drive. '+summary);
  }catch(err){setTaskMessage('⚠️ '+String(err.message||err));}
  finally{setTaskBusy(false);}
 };
 const beginTaskEdit=async t=>{
  if(!taskEditable||taskBusy)return;
  setTaskBusy(true);setTaskMessage('');
  try{
   if(p942Test){
    if(!t._neonRowId||!Number.isInteger(t._neonVersion))throw Error('Липсва версия на задачата.');
    setTaskEditRevision(String(t._neonVersion));
    setTaskEditOriginal({item_id:String(t.item_id),title:String(t.title||''),done:String(t.done||'')});
    setTaskEditing(t._previewKey);setTaskEditText(t.title||'');return;
   }
   const pre=await onTaskPreflight();
   if(!pre.can_write)throw Error('Задачите са променени. Обнови списъка преди редакция.');
   const remote=(pre.tasks||[]).find(x=>String(x.item_id)===String(t.item_id));
   if(!remote||String(remote.title||'')!==String(t.title||'')||String(remote.done||'').toLowerCase()!==String(t.done||'').toLowerCase())
    throw Error('Тази задача е променена на друго устройство. Обнови списъка.');
   setTaskEditRevision(pre.sha256);
   setTaskEditOriginal({item_id:String(remote.item_id),title:String(remote.title||''),done:String(remote.done||'')});
   setTaskEditing(t._previewKey);setTaskEditText(t.title||'');
  }catch(err){setTaskMessage('⚠️ '+String(err.message||err));}
  finally{setTaskBusy(false);}
 };
 const addPreviewTask=e=>{e.preventDefault();if(taskName.trim())void changeTask('add',null,taskName.trim())};
 const validPoints=points.filter(p=>Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))&&Math.abs(Number(p.lat))<=90&&Math.abs(Number(p.lon))<=180);
 const routeStops=validPoints.filter(p=>String(p.title||'').startsWith('3b:')&&['purple','orange'].includes(p.color));
 const savedPlaces=validPoints.filter(p=>!routeStops.includes(p));
 const shownFavorites=(p942Test||previewReadOnly)?validPoints.filter(p=>!String(p.title||'').startsWith('3b:')||!['purple','orange'].includes(p.color)).map((p,index)=>({...p,index})):favorites;
 const routeEditable=financeOwned && !p953Finished && (settings.temporary_unlocked===true||tripState(trip)!=='finished') && (!p942Test || Boolean(p942Data?.records?.points));
 const routeSignature=routeStops.map(p=>`${Number(p.lat).toFixed(5)},${Number(p.lon).toFixed(5)}`).join(';');
 useEffect(()=>{
  const coords=routeSignature.split(';').filter(Boolean);
  if(coords.length<2){setRoadRoute({status:'idle',legs:[],total:0});return;}
  // OSRM returns road distances for the ordered route. Never write these to Drive.
  const controller=new AbortController();
  setRoadRoute({status:'loading',legs:[],total:0});
  const path=coords.map(c=>{const [lat,lon]=c.split(',');return `${lon},${lat}`}).join(';');
  fetch(`https://router.project-osrm.org/route/v1/driving/${path}?overview=false&steps=false`,{signal:controller.signal})
   .then(r=>{if(!r.ok)throw Error('Routing service unavailable');return r.json()})
   .then(data=>{
    const legs=data?.routes?.[0]?.legs;
    if(data?.code!=='Ok'||!Array.isArray(legs)||legs.length!==coords.length-1)throw Error('Road route not found');
    setRoadRoute({status:'ready',legs:legs.map(x=>x.distance/1000),total:legs.reduce((sum,x)=>sum+x.distance/1000,0)});
   }).catch(error=>{if(error.name!=='AbortError')setRoadRoute({status:'error',legs:[],total:0})});
  return ()=>controller.abort();
 },[routeSignature]);
 const roadCumulative=index=>roadRoute.legs.slice(0,index).reduce((a,b)=>a+b,0);
 const routeSegments=[];
 // Shared boundary stop between segments; maximum 5 points (3 middle waypoints) per link.
 for(let start=0;start<routeStops.length-1;start+=4)routeSegments.push(routeStops.slice(start,Math.min(start+5,routeStops.length)));
 const makeGoogleRouteLink=p=>{
  const coord=x=>`${Number(x.lat)},${Number(x.lon)}`;
  const url=new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');url.searchParams.set('origin',coord(p[0]));url.searchParams.set('destination',coord(p[p.length-1]));
  if(p.length>2)url.searchParams.set('waypoints',p.slice(1,-1).map(coord).join('|'));
  url.searchParams.set('travelmode','driving');return url.toString();
 };
 const routeAction=async(operation,index=-1,position=-1)=>{
  if(!routeEditable||routeBusy)return;
  setRouteBusy(true);setRouteMessage('');
  try{
   if(p942Test){
    if(!p942Data?.records?.points)throw Error('Neon маршрутът не е зареден.');
    await onNeonRequest('/safe/neon/points-action','POST',{trip_id:neonTripId,kind:'route',operation,
     expected_revision:p942Data.revision,index,position,title:routeName.trim(),
     lat:Number(routeLat),lon:Number(routeLon),stop_type:routeType});
    await p942Reload();setRouteName('');setRouteLat('');setRouteLon('');setRouteDetailsOpen(false);setRouteMessage('');return;
   }
   const pre=await onRoutePreflight();
   if(!pre.can_write)throw Error('Маршрутът не е готов за запис. Обнови данните от Google Drive.');
   await onRouteChange({operation,index,position,expected_sha256:pre.sha256,title:routeName.trim(),lat:Number(routeLat),lon:Number(routeLon),stop_type:routeType});
   await onRouteSaved();setRouteName('');setRouteLat('');setRouteLon('');setRouteDetailsOpen(false);setRouteMessage('✅ Записано и проверено в Google Drive.');
  }catch(e){if(p942Test)await p942Reload();setRouteMessage('⚠️ '+String(e.message||e))}finally{setRouteBusy(false)}
 };
 const sections=[['summary','Обзор'],['expenses','Разходи'],['fuel','Автомобил'],['budget','Бюджети'],['tasks','Задачи'],['packing','Багаж'],['map','Карта'],['gallery','Галерия']];
 // P99.56: Optional mobile page swipe. Dialogs and interactive widgets take precedence.
 const pageSwipeStart=useRef(null);
 const pageMenuRef=useRef(null);
 const pageSwipeBlockedTarget=(target)=>{
  if(!(target instanceof Element))return true;
  // Native controls, editable fields, nested swipe rows, maps, galleries, and tab strip own their gestures.
  if(target.closest('button,a,input,textarea,select,[contenteditable="true"],[role="button"],[role="slider"],[role="dialog"],.travel-menu,.leaflet-container,.leaflet-control,.task48-swipe-shell,.p9951-swipe,.p915-swipe,.gallery-p91-viewer,.gallery-p91-viewer-photo,.route77-results,.route77-search,.route79-gps,.p9953-details,.visual-category-bar,.travel-progress,.track,.p29-view-tabs'))return true;
  // Do not hijack an element's own horizontal scrolling (charts, carousels, lists).
  for(let node=target;node&&node!==document.body;node=node.parentElement){
   if(node.scrollWidth>node.clientWidth+12&&node.clientWidth>0){
    const xOverflow=getComputedStyle(node).overflowX;
    if(xOverflow==='auto'||xOverflow==='scroll')return true;
   }
  }
  return false;
 };
 const pageDialogOpen=()=>Boolean(p942Form||p950BudgetOpen||p952CarOpen||
  document.querySelector('[role="dialog"][aria-modal="true"],.overlay,.p9913-overlay,.p9915-budget-overlay,.gallery-p91-viewer'));
 const pageSwipeStartHandler=(event)=>{
  pageSwipeStart.current=null;
  if(window.innerWidth>768||event.touches.length!==1||pageDialogOpen()||pageSwipeBlockedTarget(event.target))return;
  const finger=event.touches[0];
  pageSwipeStart.current={x:finger.clientX,y:finger.clientY,at:Date.now()};
 };
 const pageSwipeEndHandler=(event)=>{
  const start=pageSwipeStart.current;pageSwipeStart.current=null;
  // The gesture was validated at touch-start. The finger may finish over a button/card;
  // checking the end target again made navigation appear one-directional on phones.
  if(!start||window.innerWidth>768||pageDialogOpen()||event.changedTouches.length!==1)return;
  const finger=event.changedTouches[0];
  const dx=finger.clientX-start.x,dy=finger.clientY-start.y;
  if(Math.abs(dx)<95||Math.abs(dx)<Math.abs(dy)*1.7||Date.now()-start.at>1100)return;
  const index=sections.findIndex(([id])=>id===section);
  const next=sections[index+(dx<0?1:-1)];
  if(!next)return;
  setSection(next[0]);
  requestAnimationFrame(()=>pageMenuRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
 };
 const dateText=(settings.start_date||'')+(settings.end_date&&settings.end_date!==settings.start_date?' → '+settings.end_date:'');
 return <div className="travel-detail" onTouchStartCapture={pageSwipeStartHandler} onTouchEndCapture={pageSwipeEndHandler} onTouchCancelCapture={()=>{pageSwipeStart.current=null}}> 
 <style>{`.travel-detail .p9912-expense-heading{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important}.travel-detail .p9912-expense-heading h3{margin:0!important;min-width:0!important}.travel-detail .p9912-add-expense{width:38px!important;height:38px!important;min-width:38px!important;min-height:38px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;padding:0!important;border-radius:50%!important;border:1px solid rgba(103,212,245,.34)!important;background:rgba(52,150,189,.18)!important;color:var(--text,#eaf3fb)!important;box-shadow:none!important;cursor:pointer!important;flex-shrink:0!important}.travel-detail .p9912-add-expense:hover{background:rgba(52,150,189,.29)!important}.travel-detail .p9912-add-expense:focus-visible{outline:2px solid #67d4f5!important;outline-offset:2px!important}.travel-detail .p9912-add-expense:disabled{opacity:.45!important;cursor:not-allowed!important}.travel-detail h3.p997-section-title{font-family:inherit!important;font-size:18px!important;line-height:1.35!important;font-weight:750!important;letter-spacing:0!important;text-transform:none!important;margin:0 0 14px!important;color:var(--text,#eaf3fb)!important}.travel-detail .p29-expense-heading h3.p997-section-title,.travel-detail .p36-budget-head h3.p997-section-title,.travel-detail .gallery-p91-head h3.p997-section-title,.travel-detail .route82-header h3.p997-section-title{margin-bottom:0!important}.travel-detail .p29-expense-heading,.travel-detail .route82-header{align-items:center!important}.travel-detail .p29-expense-heading>span{display:none!important}.travel-detail .route82-header>div{min-width:0}.travel-detail .route82-header .p997-section-title{font-size:18px!important}.travel-detail h3.p997-section-title::before,.travel-detail h3.p997-section-title::after{content:none!important}`}</style>
 <style>{`.travel-detail .p9910-trip-gear{appearance:none!important;-webkit-appearance:none!important;border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;padding:0!important;margin:0!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;width:36px!important;height:36px!important;min-width:36px!important;line-height:1!important;color:inherit!important;cursor:pointer!important}.travel-detail .p9910-trip-gear:focus-visible{outline:2px solid #67d4f5!important;outline-offset:2px!important}.travel-detail .p9910-trip-gear:disabled{opacity:.45!important;cursor:not-allowed!important}`}</style>
 <div className="travel-hero">{showCoverHero&&<div className="p1004-hero-cover"><TripCover tripId={trip.id} authHeaders={galleryAuthHeaders} revision={coverRevision} placement="hero" emoji="🏔️"/></div>}<div className="p34-hero-heading"><div className="travel-overline">🐾 МОЕТО ПЪТУВАНЕ</div><button className="p34-settings-icon p9910-trip-gear" type="button" disabled={previewReadOnly} onClick={()=>p942Test?setP952CarOpen(true):onOpenPreview('trip-demo')} title="Настройки на пътуването" aria-label="Настройки на пътуването"><Settings size={23} strokeWidth={2.2} aria-hidden="true"/></button></div><h2>🚙 {trip.name}</h2><div className="travel-dates">{dateText}</div><div className="travel-facts visual-top-facts"><div><small>💸 Общо изхарчено</small><strong>{money(allCosts)}</strong></div><div><small>🎯 Бюджет</small><strong>{budgetTotal?money(budgetTotal):'—'}</strong></div><div><small>🚙 Изминати км</small><strong>{km.toLocaleString('bg-BG')}</strong></div></div>{budgetTotal>0&&<div className="travel-progress"><div style={{width:Math.min(100,allCosts/budgetTotal*100)+'%'}}/></div>}</div>
 
 {!p942Test&&p934Active&&<div className="travel-card" role="status">⚡ P93.4.1 · Данни от Neon (само преглед). Drive остава основният източник. За редакция се върни към Drive.</div>}
 {!p942Test&&p932Active&&<div className="travel-card" role="status">⚡ P93.5 · Редакции през провереното P93.2 Neon копие. Само тестовото пътуване; Drive и оригиналното P93.0 копие не се променят.</div>}
 {!p942Test&&p931Active&&<div className="travel-card" role="status" style={{padding:10,marginBottom:8}}>🧪 P93.1 · Преглед на копие от Neon — само четене. Не променя Drive или работното Neon копие.</div>}
 <div ref={pageMenuRef} className="travel-menu">{sections.map(([id,label])=><button type="button" key={id} onClick={()=>setSection(id)} className={section===id?'selected':''}>{label}</button>)}</div>
 {!detail?<div className="travel-card">{previewReadOnly?'Няма потвърдени данни.': 'Зареждаме данните за пътуването…'}</div>:<>
 {section==='summary'&&<>
 <div className="travel-card visual-section"><h3 className="p997-section-title">✨ Пътуването с един поглед</h3><div className="visual-overview-stats"><div className="overview-tile"><span>🧾</span><small>Записи</small><strong>{rows.length}</strong></div><div className="overview-tile"><span>✅</span><small>Задачи</small><strong>{done} <em>/ {previewTasks.length}</em></strong></div><div className="overview-tile"><span>📍</span><small>Места</small><strong>{validPoints.length}</strong></div><div className="overview-tile"><span>⛽</span><small>Гориво</small><strong>{liters.toLocaleString('bg-BG',{maximumFractionDigits:1})} <em>л</em></strong></div></div></div>
 <div className="travel-card visual-section"><h3>💳 Разходи по категории</h3>{Object.keys(byCat).length?Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([name,val],i)=>{const ratio=allCosts>0?Math.max(0,Math.min(100,val/allCosts*100)):0;return <div className="visual-category" key={name}><div className="visual-category-head"><span><i className={'visual-category-dot visual-palette-'+i%5}/>{name}</span><strong>{money(val)}</strong></div><div className="visual-category-bar"><span className={'visual-palette-bg-'+i%5} style={{width:ratio+'%'}}/></div><small>{ratio.toFixed(1)}% от общите разходи</small></div>}):<p className="muted">Няма записани разходи.</p>}</div>
 <div className="travel-card visual-section"><h3>🚗 Гориво и път</h3><div className="visual-overview-stats visual-road-stats"><div className="overview-tile"><span>🛣️</span><small>Изминато</small><strong>{km.toLocaleString('bg-BG')} <em>км</em></strong></div><div className="overview-tile"><span>⛽</span><small>Среден разход</small><strong>{avg?avg.toFixed(1):'—'} <em>л/100 км</em></strong></div></div></div>
 </>}
 {section==='expenses'&&<>
 {isP934Canary&&!p942Test&&<div className="travel-card" style={{padding:12,marginBottom:10}}>
  <strong>Източник на данните · само ТЕСТ НОВО</strong>
  <div className="p9043-expense-actions" style={{marginTop:10,flexWrap:'wrap'}}>
   <button type="button" className={!p934Active&&!p932Mode?'selected':''} disabled={p934Busy} onClick={()=>{setP934View(false);setP934Data(null);setP932Mode(false);setP932Workspace(null);setP931StageMode(false);setNeonExpenseView(false)}}>☁️ Drive (оригинал)</button>
   <button type="button" className={p932Mode?'selected':''} disabled={p934Busy} onClick={()=>void activateP935()}>{p934Busy?'Проверявам…':'⚡ Neon (тестово копие)'}</button>
  </div>
  <p className="muted">{p932Mode?'Показва и записва само в изолираното Neon тестово копие. Автоматичният архив е отделен от оригиналните Drive CSV.':'Показва оригиналните данни от Drive. Новите тестови Neon разходи няма да се виждат тук.'} Реалните пътувания засега използват Drive.</p>
  {p934Error&&<p role="alert" className="error">⚠️ {p934Error}</p>}
 </div>}

 {isP931Test&&!p942Test&&!isP934Canary&&<div className="travel-card" style={{padding:12,marginBottom:10}}><button type="button" disabled={p931Loading} className={p932Active?'selected':''} onClick={async()=>{if(p932Mode){setP932Mode(false);return;}setP934View(false);setP934Data(null);if(!window.confirm('P93.2 ще създаде отделно редактираемо Neon копие само на тестовото пътуване. Продължи?'))return;try{await onNeonRequest('/safe/p932-workspace/'+encodeURIComponent(neonTripId),'POST');setP931StageMode(false);setNeonExpenseView(false);setP932Mode(true)}catch(e){setP931Notice('⚠️ '+String(e.message||e))}}}>{p932Active?'✓ P93.2 включено':'🧪 Активирай P93.2 редакции'}</button></div>}
 {isP931Test&&!p942Test&&!isP934Canary&&<div className="travel-card" style={{padding:12,marginBottom:10}}><strong>🧪 P93.1 · Мигрирано копие (само преглед)</strong><div className="p9043-expense-actions" style={{marginTop:10,flexWrap:'wrap'}}><button type="button" className={p931Active?'selected':''} disabled={p931Loading} onClick={()=>{if(p931Active){setP931StageMode(false)}else void loadP931()}}>{p931Loading?'Зареждам…':p931Active?'✓ P93.0 копие включено':'Прегледай P93.0 копието'}</button>{p931Active&&<button type="button" className="ghost" onClick={()=>setP931StageMode(false)}>Върни нормалния източник</button>}{p931Active&&<button type="button" className="ghost" disabled={p931Loading} onClick={()=>void loadP931()}>↻ Обнови копието</button>}</div><p className="muted">{p931Active?'Разходи, гориво и бюджети се изчисляват от отделното P93.0 Neon копие. Не е разрешено редактиране или миграция.':'Само тестовото пътуване. P92.4 Neon v8 и Google Drive остават непроменени.'}</p>{p931Notice&&<p role="status" className="muted">{p931Notice}</p>}</div>}
 {isNeonExpenseTest&&!p942Test&&!isP934Canary&&!p931Active&&!p932Active&&<div className="travel-card" style={{padding:12,marginBottom:10}}>
  <strong>🧪 Източник на данните · само ТЕСТ пътуване</strong>
  <div className="p9043-expense-actions" style={{marginTop:10}}>
   <button type="button" className={!neonExpenseView?'selected':''} onClick={()=>setNeonExpenseView(false)}>☁️ Drive</button>
   <button type="button" className={neonExpenseView?'selected':''} disabled={!neonExpenseWorkspace?.records} onClick={()=>setNeonExpenseView(true)}>⚡ Neon</button>
  </div>
  <p className="muted">{neonActive?'В нормалните екрани са показани разходите и бюджетните суми от тестовото Neon копие; горивото използва същите изчислителни функции. Drive не се записва.':'Показани са данните от Drive. Neon остава отделно тестово копие.'}</p>
  {neonExpenseView&&!neonExpenseWorkspace?.records&&<p role="status">Neon не е достъпен — превключването не е извършено.</p>}
 </div>}
 {!p942Test&&p932Mode&&isP931Test&&<NeonExpenseWorkspace key={'p932-'+neonTripId} tripId={neonTripId} request={onNeonRequest} p932 onWorkspaceChange={setP932Workspace} compact/>}
 {isNeonExpenseTest&&!p942Test&&!isP934Canary&&!p931Active&&!p932Mode&&<NeonExpenseWorkspace key={neonTripId} tripId={neonTripId} request={onNeonRequest} onWorkspaceChange={setNeonExpenseWorkspace} compact={neonActive}/>}
 <style>{`.p9913-overlay{position:fixed;inset:0;z-index:9999;background:rgba(3,9,18,.78);display:flex;justify-content:center;align-items:center;padding:16px;box-sizing:border-box;overscroll-behavior:contain}.p9913-dialog{width:min(480px,100%);max-height:calc(100dvh - 32px);min-height:0;overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;border:1px solid rgba(117,167,197,.45);border-radius:20px;background:var(--card,#152532);color:var(--text,#f1f6fc);box-shadow:0 24px 75px rgba(0,0,0,.55)}.p9913-expense-form{padding:20px!important;margin:0!important;border:0!important;box-shadow:none!important;background:transparent!important;display:grid;gap:14px}.p9913-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid rgba(144,176,201,.2)}.p9913-head h3{margin:0!important;font-size:18px!important;font-weight:750!important;line-height:1.35!important}.p9913-close{border:0!important;background:transparent!important;color:inherit!important;font-size:27px!important;min-width:40px!important;min-height:40px!important;padding:0!important;line-height:1!important;box-shadow:none!important;cursor:pointer}.p9913-close:focus-visible{outline:2px solid #67d4f5;outline-offset:2px}.p9913-expense-form label{display:grid;gap:6px;margin:0!important}.p9913-expense-form label input,.p9913-expense-form label select{width:100%;box-sizing:border-box}.p9913-expense-form .p9043-expense-actions{margin-top:4px;display:flex;gap:10px;align-items:center}.p9913-expense-form .p9043-expense-actions button{flex:1;min-height:43px}.p9913-expense-form p.muted,.p9913-expense-form small.muted{margin:0}@media(max-width:550px){.p9913-overlay{padding:10px;align-items:center}.p9913-dialog{width:100%;max-height:calc(100dvh - 20px);border-radius:17px}.p9913-expense-form{padding:16px!important}}`}</style>
 {p942Test&&!p942Form&&p942Error&&<p role="alert" className="error">⚠️ Не може да се работи с Neon: {p942Error}</p>}
 {p942Test&&p942Form&&createPortal(<div className="p9913-overlay" onMouseDown={event=>{if(event.target===event.currentTarget&&!p942Saving){setP942Form(false);setP943Editing(null)}}}><div className="p9913-dialog" role="dialog" aria-modal="true" aria-labelledby="p9913-expense-title"><form className="quick-demo-form p9913-expense-form" onSubmit={p942Add}><div className="p9913-head"><h3 id="p9913-expense-title">{p943Editing?'✏️ Редактирай разход':'💳 Добави разход'}</h3><button type="button" className="p9913-close" aria-label="Затвори" title="Затвори" disabled={p942Saving} onClick={()=>{setP942Form(false);setP943Editing(null)}}>×</button></div>{p942Error&&<p role="alert" className="error">⚠️ {p942Error}</p>}<label>Сума (€)<input type="number" min={p943Editing&&isFuelExpense(p943Editing)?'0':'0.01'} step="0.01" inputMode="decimal" value={p942Amount} onChange={e=>setP942Amount(e.target.value)} required/></label><label>Категория<select value={p942Category} disabled={!!p943Editing&&isFuelExpense(p943Editing)} onChange={e=>setP942Category(e.target.value)}>{[...new Set([...(p943Editing?[p943Editing.category]:[]),...categories.filter(c=>c!=='Депозит/Резервация'),...(p942Data?.records?.categories||[]).map(r=>r.data?.category).filter(Boolean),...rows.map(r=>r.category).filter(Boolean).filter(c=>c!=='Депозит/Резервация')])].map(c=><option key={c}>{c}</option>)}</select></label>{fuelFieldsVisible&&<><p className="muted">⛽ Разпознато зареждане — въведи литри, вид и километраж.</p><label>Тип зареждане<select value={p943FuelKind} onChange={e=>setP943FuelKind(e.target.value)}><option value="full">Пълно зареждане</option><option value="partial">Частично зареждане</option>{p943Editing&&p943FuelKind==='untagged'&&<option value="untagged">Без отбелязан тип (запази)</option>}</select></label><label>Литри<input type="number" min="0.01" max="200" step="0.01" inputMode="decimal" value={p943Liters} onChange={e=>setP943Liters(e.target.value)} required/></label><label>Километраж<input type="number" min="1" step="1" inputMode="numeric" value={p943Km} onChange={e=>setP943Km(e.target.value)} required={p943FuelKind!=='untagged'}/></label><small className="muted">При промяна на литри, километраж или тип всички показатели за разход се преизчисляват от историята. Проверявай внимателно показанията.</small></>}<label>Описание<input value={p942Description} onChange={e=>setP942Description(e.target.value)}/></label>{!fuelFieldsVisible&&<label className="p9968-deposit-option"><span><b>Предварително плащане / депозит</b></span><input type="checkbox" checked={p9968Deposit} onChange={e=>setP9968Deposit(e.target.checked)} disabled={p942Saving}/></label>}<div className="p9043-expense-actions"><button type="submit" disabled={p942Saving||!p942Data}>{p942Saving?'Записвам…':p943Editing?'Запази редакцията':'Запази'}</button><button type="button" className="ghost" onClick={()=>{setP942Form(false);setP943Editing(null)}}>Отказ</button></div></form></div></div>,document.body)}
 <ExpenseHistory rows={rows} budgetTotal={budgetTotal}
  onAddExpense={p942Test?()=>{setP943Editing(null);setP942Amount('');setP942Category('Други');setP942Description('');setP9968Deposit(false);setP943Liters('');setP943Km('');setP943FuelKind('full');setP942Error('');setP942Form(true)}:!p934Active&&!neonActive&&!p931Active&&!p932Mode&&!previewReadOnly?()=>onOpenPreview('quick-demo'):null}
  addExpenseDisabled={p942Test&&(!p942Data||p942Saving||p953Finished)}
  onExpenseAction={p942Test?(p953Finished?null:p943Action):!p942Test&&!p934Active&&!neonActive&&!p931Active&&!p932Mode&&financeOwned?onExpenseAction:null}/>
 </>}
 {p942Test&&p952CarOpen&&<NeonCarSettings tripId={neonTripId} workspace={p942Data} request={onNeonRequest} onReload={p942Reload} onTripFinished={onTripFinished} onClose={()=>setP952CarOpen(false)}/>}
 {section==='fuel'&&p936Reconciliation}
 {section==='fuel'&&<>

 <div className="travel-card"><h3 className="p997-section-title">🚙 Пробег на автомобила</h3>
 {settings.car_trip==='Не'?<p className="muted">Това пътуване е отбелязано като пътуване без собствен автомобил. Показаните данни са само записаните показания, ако има такива.</p>:null}
 <div className="fuel-road" aria-hidden="true"><span className="fuel-road-node fuel-road-start">S</span><span className="fuel-road-line"/><span className="fuel-road-node fuel-road-current">🚗</span><span className="fuel-road-line"/><span className="fuel-road-node fuel-road-finish">F</span></div>
 <div className="fuel-odometer"><div><small>Старт</small><b>{begin?begin.toLocaleString('bg-BG')+' км':'—'}</b></div><div><small>Изминати</small><b className="fuel-accent">{km.toLocaleString('bg-BG')} км</b></div><div><small>{finish>begin?'Краен':'Последни км'}</small><b>{effectiveReading>0?effectiveReading.toLocaleString('bg-BG')+' км':'—'}</b></div></div>
 {finish>begin&&<p className="fuel-note">Пътуването има записани крайни километри.</p>}
 </div>
 <div className="travel-card"><h3>⛽ Разход на гориво</h3>
 {realConsumption>0&&avg>0?<div className="fuel-metrics visual-gauges"><div><small className="gauge-label gauge-label-red">РЕАЛЕН РАЗХОД</small><div className="gauge-circle gauge-circle-red"><b>{realConsumption.toFixed(1)}</b><em>л/100 км</em></div><small>{measuredFuel?`${measuredFuel.distance.toLocaleString('bg-BG')} км · ${measuredFuel.liters.toLocaleString('bg-BG')} л`:'Последен пълен етап'}</small></div><div><small className="gauge-label gauge-label-orange">СРЕДЕН РАЗХОД</small><div className="gauge-circle gauge-circle-orange"><b>{avg.toFixed(1)}</b><em>л/100 км</em></div><small>Литри / общ пробег</small></div></div>:<div className="fuel-metrics visual-gauges p20-active-gauge"><div><small className="gauge-label gauge-label-orange">{realConsumption>0?'РЕАЛЕН РАЗХОД · ЕТАП':avg>0?'СРЕДЕН РАЗХОД · ОРИЕНТИР':'РАЗХОД НА ГОРИВО'}</small><div className="gauge-circle gauge-circle-orange"><b>{realConsumption>0?realConsumption.toFixed(1):avg>0?avg.toFixed(1):'—'}</b><em>л/100 км</em></div><small>{realConsumption>0&&measuredFuel?`${measuredFuel.distance.toLocaleString('bg-BG')} км · ${measuredFuel.liters.toLocaleString('bg-BG')} л`:avg>0?'Литри / общ пробег':'Няма достатъчно данни за изчисление'}</small></div></div>}
 <div className="p35-fuel-summary"><div className="p35-fuel-total"><div className="p35-summary-heading"><span className="p35-summary-icon">⛽</span><small>Общо гориво</small></div><strong>{liters.toLocaleString('bg-BG',{maximumFractionDigits:2})} л</strong><small>Всички отчетени литри</small></div><div className="p35-fuel-paid"><div className="p35-summary-heading"><span className="p35-summary-icon">💳</span><small>Платено гориво</small></div><strong>{money(fuelSpend)}</strong><small>Известни разходи за гориво</small></div></div>
 {number(settings.manual_fuel)>0&&<p className="fuel-note">В общото количество са включени {number(settings.manual_fuel).toLocaleString('bg-BG')} л ръчно добавено гориво.</p>}
 </div>
 <FuelHistory rows={rows} expensiveFuelPrice={expensiveFuelPrice}/>
 </>}
 {section==='budget'&&p936Reconciliation}
 {section==='budget'&&<>
 {p942Test&&<NeonTripBudgetEditor tripId={neonTripId} workspace={p942Data} request={onNeonRequest} onReload={p942Reload} open={p950BudgetOpen} setOpen={setP950BudgetOpen}/>}
 <BudgetInsights rows={rows} settings={settings} budgetTotal={budgetTotal} globalBudget={globalBudget} budgetEntries={budgetEntries} budgetScopedCosts={budgetScopedCosts} allCosts={allCosts} byCat={byCat} onEdit={p942Test?()=>setP950BudgetOpen(true):financeOwned&&!p934Active&&!p931Active&&!p932Mode?()=>onOpenPreview('pilot-budget'):null}/>
 <div className="travel-card budget-showcase"><h3>🎯 Бюджет на пътуването</h3><div className="budget-showcase-total"><small>ОСТАВАЩ БЮДЖЕТ</small><strong className={budgetTotal>0&&allCosts>budgetTotal?'negative':''}>{budgetTotal?money(budgetTotal-allCosts):'—'}</strong></div><div className="budget-showcase-grid"><div><small>Планирано</small><b>{budgetTotal?money(budgetTotal):'—'}</b></div><div><small>Изразходвано</small><b>{money(allCosts)}</b></div></div>{budgetTotal>0&&<><div className="budget-showcase-progress"><span style={{width:Math.min(100,allCosts/budgetTotal*100)+'%'}}/></div><div className="budget-showcase-caption"><span>{Math.round(allCosts/budgetTotal*100)}% използвани</span><span>{allCosts>budgetTotal?'Над бюджета':'Остатък'}</span></div></>}</div>
 {budgetEntries.length>0&&<div className="travel-card"><h3>🗂️ Бюджети по категории</h3>{budgetEntries.map((b,i)=>{const spent=number(byCat[b.category]),limit=number(b.budget),percent=limit>0?Math.min(100,spent/limit*100):0;return <div className="budget-visual-row" key={b.category}><div className="budget-visual-head"><strong><span className={'visual-category-dot visual-palette-'+i%5}/>{b.category}</strong><b>{money(spent)} <span>/ {money(limit)}</span></b></div><div className="budget-visual-track"><span style={{width:percent+'%',background:spent>limit?'linear-gradient(90deg,#ee866a,#fd4e77)':'linear-gradient(90deg,#45d0ff,#725cff)'}}/></div><div className="budget-visual-foot"><small>{Math.round(limit>0?spent/limit*100:0)}% от бюджета</small><small>{spent>limit?'Над бюджета: '+money(spent-limit):'Остават: '+money(limit-spent)}</small></div></div>})}</div>}
 </>}
 {section==='packing'&&<PackingList key={neonTripId} tripId={neonTripId} enabled={p942Test} request={onNeonRequest}/> }
 {section==='tasks'&&<>
  {!neonTaskMode&&<div className="travel-card task-showcase task47-progress"><div className="task47-topline"><div><h3 className="p997-section-title">План и задачи</h3></div><span className="task47-headicon" aria-hidden="true">☑</span></div><div className="task47-overview"><div><small>Изпълнени задачи</small><strong>{previewTasks.length?Math.round(done/previewTasks.length*100):0}<em>%</em></strong><span>{done} от {previewTasks.length} изпълнени</span></div><div className="task47-ring" style={{'--task47-progress':(previewTasks.length?Math.round(done/previewTasks.length*100):0)+'%'}} aria-label={`${done} от ${previewTasks.length} задачи изпълнени`}><span>{done}/{previewTasks.length}</span></div></div><div className="task-progress-track"><span style={{width:(previewTasks.length?done/previewTasks.length*100:0)+'%'}}/></div></div>}
 {(!p942Test&&onNeonRequest&&/(тест|test)/i.test(String(neonTripId||'')))&&<div className="travel-card task-preview-panel" style={{padding:12,marginBottom:12}}>
  <strong>⚙️ Източник на задачи</strong>
  <p className="muted" style={{fontSize:12}}>Общ избор за двата профила · само за тестовото пътуване. Drive не се синхронизира автоматично.</p>
  {sharedModeError?<p role="alert">⚠️ {sharedModeError}</p>:!sharedMode?<p className="muted">Проверявам общия режим…</p>:<>
  <p className="muted">Активен източник: <b>{sharedMode.mode==='neon'?'⚡ Neon':'☁️ Drive'}</b> · версия {sharedMode.version}</p>
  <button type="button" disabled={neonPrimaryBusy} onClick={()=>void changeSharedTaskMode(sharedMode.mode==='neon'?'drive':'neon')}>{neonPrimaryBusy?'Записвам…':sharedMode.mode==='neon'?'Избери Drive за двата профила':'Архивирай и включи Neon за двата профила'}</button>
  {sharedMode.backup_filename&&<p className="muted" style={{fontSize:11}}>Последен проверен архив: {sharedMode.backup_filename}</p>}
  </>}
  {neonPrimaryMessage&&<p role="status" className="muted">{neonPrimaryMessage}</p>}
 </div>}
 {!p942Test&&onNeonRequest&&/(тест|test)/i.test(String(neonTripId||''))&&!sharedMode?<p role="status" className="muted">Не редактирай задачи, докато общият режим не е зареден.</p>:neonTaskMode&&onNeonRequest?<NeonTripTaskLab tripId={neonTripId} request={onNeonRequest}/>:<>
 <div className="travel-card task-preview-panel task47-board">
  <div className="task-preview-heading"><h3>Моите задачи</h3><span className="task47-counter">{previewTasks.length} общо</span></div>
  
   {!taskEditable&&<p className="muted">🔒 Приключените пътувания са само за преглед.</p>}
  {p942Test&&!p942Data&&<p role="alert" className="muted">⚠️ Neon данните не са заредени. Записите са блокирани.</p>}
  <form className="task-preview-form" onSubmit={addPreviewTask}><input aria-label="Нова задача" value={taskName} maxLength={200} disabled={!taskEditable||taskBusy} onChange={e=>setTaskName(e.target.value)} placeholder="Нова задача…"/><button type="submit" className="task47-add" aria-label="Добави задача" title="Добави задача" disabled={!taskEditable||taskBusy||!taskName.trim()}>+</button></form>
  {previewTasks.length?([false,true].map(completed=><section className="task47-group" key={completed?'done':'open'} aria-label={completed?'Изпълнени задачи':'Оставащи задачи'}><div className="task47-group-head"><h4>{completed?'Изпълнени':'Оставащи'}</h4><span>{previewTasks.filter(t=>taskIsDone(t)===completed).length} задачи</span></div>
  {previewTasks.filter(t=>taskIsDone(t)===completed).map(t=>{const complete=taskIsDone(t);const isEditing=taskEditing===t._previewKey;return <SwipeTaskRow key={t._previewKey} task={t} complete={complete} editing={isEditing} editable={taskEditable} busy={taskBusy} open={taskSwipeOpen===t._previewKey} onOpenChange={setTaskSwipeOpen} onToggle={item=>changeTask('toggle',item)} onEdit={beginTaskEdit} onDelete={item=>{if(window.confirm('Изтриване на задача: '+item.title+'?'))void changeTask('delete',item)}} editForm={<form className="task-preview-edit" onSubmit={e=>{e.preventDefault();if(taskEditText.trim())void changeTask('edit',t,taskEditText.trim())}}><input autoFocus value={taskEditText} maxLength={200} disabled={taskBusy} onChange={e=>setTaskEditText(e.target.value)}/><button type="submit" disabled={taskBusy||!taskEditText.trim()}>Запази</button><button type="button" className="ghost" onClick={()=>{setTaskEditing(null);setTaskEditRevision('');setTaskEditOriginal(null)}}>Отказ</button></form>}/>})}</section>)): <p className="muted">Няма задачи за това пътуване.</p>}
  {taskBusy&&<p className="muted" role="status">Записвам…</p>}
  {taskMessage&&<p role="status" className="muted">{taskMessage}</p>}
 </div>
 </>}
 </>}
 {section==='map'&&<div className="travel-card map-showcase route82-shell"><div className="route82-header"><div><h3 className="p997-section-title">🗺️ Места и маршрут</h3></div></div><nav className="route82-tabs" aria-label="Раздели на картата">{[['route','Маршрут'],['favorites','Любими'],['add','Добавяне']].map(([id,label])=><button type="button" key={id} className={mapTab===id?'active':''} aria-current={mapTab===id?'page':undefined} onClick={()=>setMapTab(id)}>{label}</button>)}</nav>
 {mapTab==='route'&&<div className="route82-panel route82-route">
 {validPoints.length?<div className="travel-map"><MapContainer center={[Number(validPoints[0].lat),Number(validPoints[0].lon)]} zoom={8} style={{height:320,width:'100%'}}><FocusRoutePoint target={routeFocus}/><TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{validPoints.map((p,i)=><Marker key={i} position={[Number(p.lat),Number(p.lon)]} icon={homePin}><Popup>{String(p.title||'Място').replace(/^3b:\s*/,'')}</Popup></Marker>)}</MapContainer></div>:<p className="muted">Все още няма точки за това пътуване.</p>}
<div className="route82-route-meta"><span>{routeStops.length} спирки</span><b>{roadRoute.status==='ready'?`${Math.round(roadRoute.total).toLocaleString('bg-BG')} км`:'Маршрут'}</b></div>
 <div className="route76-wrap p9953-route-list"><h3>Маршрут на пътуването <span className="map-point-count">{routeStops.length}</span></h3>

 {routeStops.map((p,i)=><div key={`${p.lat}-${p.lon}-${i}`} className="route76-stop route78-stop">
  <button type="button" className="route78-stop-head" onClick={()=>{setRouteFocus({lat:Number(p.lat),lon:Number(p.lon)});}} title="Покажи на картата" aria-label={`Покажи ${String(p.title||'').replace(/^3b:\s*/,'')} на картата`}>
   <span className="route76-num">{i+1}</span><span className="route76-info"><b>{String(p.title||'').replace(/^3b:\s*/,'')}</b><small>{p.color==='orange'?'🟠 Непланирана':'🟣 Планирана'}</small></span><span className="route78-pin">⌖</span>
  </button>
  {roadRoute.status==='ready'&&i>0&&<div className="route78-kms"><span>🚗 От предишната: <b>{Math.round(roadRoute.legs[i-1]).toLocaleString('bg-BG')} км</b></span><span>Σ От началото: <b>{Math.round(roadCumulative(i)).toLocaleString('bg-BG')} км</b></span></div>}
  {routeEditable&&<div className="route76-actions"><button type="button" disabled={routeBusy||i===0} onClick={()=>routeAction('move',i,-1)} title="Нагоре" aria-label="Премести нагоре">↑</button><button type="button" disabled={routeBusy||i===routeStops.length-1} onClick={()=>routeAction('move',i,1)} title="Надолу" aria-label="Премести надолу">↓</button><details className="p9953-stop-more"><summary aria-label="Още действия за спирката" title="Още действия">⋯</summary><button type="button" disabled={routeBusy} onClick={e=>{e.currentTarget.closest('details').open=false;if(window.confirm('Да изтрия спирката?'))void routeAction('delete',i)}} title="Изтрий" aria-label="Изтрий спирката">Изтрий</button></details></div>}
 </div>)}
 {roadRoute.status==='loading'&&<p className="muted">🚗 Изчислявам пътните разстояния…</p>}
 {roadRoute.status==='error'&&routeStops.length>1&&<p className="muted">Пътните километри временно не са достъпни. Маршрутът и Google Maps продължават да работят.</p>}
 {roadRoute.status==='ready'&&<div className="route78-total">🚗 Ориентировъчен маршрут по пътищата: <b>{Math.round(roadRoute.total).toLocaleString('bg-BG')} км</b><small>OSRM · не влияе на действителния пробег и горивото</small></div>}
 {routeSegments.length>0&&<div className="route78-links"><b>🗺️ Навигация в Google Maps</b>{routeSegments.map((part,i)=><a key={i} href={makeGoogleRouteLink(part)} target="_blank" rel="noopener noreferrer" className="route76-nav">Етап {i+1}/{routeSegments.length} · точки {i*4+1}–{i*4+part.length}</a>)}{routeSegments.length>1&&<small>Всеки следващ етап започва от последната точка на предишния.</small>}</div>}
 </div></div>}{mapTab==='favorites'&&<div className="route82-panel route82-favorite-panel"><section className="route79-saved route81-favorites" aria-label="Любими места">
 <div className="route81-heading p83-heading"><h3>Любими места</h3><span className="p83-count">{shownFavorites.length} {shownFavorites.length===1?'място':'места'}</span></div>
 {shownFavorites.length?<div className="route81-list p83-list p9953-favs">{shownFavorites.map(p=><div key={p.index} className="p83-card p9953-fav-card">
  <span className="p9953-heart" aria-hidden="true">♥</span>
  <button type="button" className="p9953-fav-title" onClick={()=>{setRouteFocus({lat:Number(p.lat),lon:Number(p.lon)});setMapTab('route')}} title="Покажи на картата"><b>{p.title}</b><small>📍 Покажи на картата</small></button>
  {routeEditable&&<details className="p83-menu p9953-fav-menu"><summary aria-label={`Действия за ${p.title}`} title="Редакция и други действия">⋯</summary><div className="p83-dropdown"><button type="button" onClick={e=>{e.currentTarget.closest('details').open=false;setFavoriteEditing(p.index);setFavoriteName(p.title);setFavoriteLat(String(p.lat));setFavoriteLon(String(p.lon));setFavoriteEditorOpen(true);}}>✎ Редактирай</button><button type="button" onClick={e=>{e.currentTarget.closest('details').open=false;setRouteName(p.title);setRouteLat(String(p.lat));setRouteLon(String(p.lon));setRouteDetailsOpen(true);setGpsMessage('Избрано любимо място — запиши го като спирка.');setMapTab('add')}}>＋ Към маршрута</button><button type="button" className="p83-danger" disabled={favoriteBusy} onClick={()=>{if(window.confirm('Да изтрия любимото място?'))void saveFavorite('delete',p.index)}}>× Изтрий</button></div></details>}
 </div>)}</div>:<p className="muted">Все още няма любими места.</p>}
 {routeEditable&&<button className="p83-add" type="button" onClick={()=>{if(favoriteEditorOpen&&favoriteEditing<0){setFavoriteEditorOpen(false)}else{setFavoriteEditing(-1);setFavoriteName('');setFavoriteLat('');setFavoriteLon('');setFavoriteEditorOpen(true)}}} aria-expanded={favoriteEditorOpen}>＋ {favoriteEditorOpen&&favoriteEditing<0?'Затвори':'Добави любимо място'}</button>}
 {routeEditable&&favoriteEditorOpen&&<div className="route80-editor route81-editor"><div className="route81-editor-head"><h4>{favoriteEditing>=0?'✏️ Редактирай място':'➕ Ново любимо място'}</h4><button type="button" aria-label="Затвори формата" onClick={()=>{setFavoriteEditorOpen(false);setFavoriteEditing(-1);setFavoriteName('');setFavoriteLat('');setFavoriteLon('');}}>×</button></div>
 <button type="button" className="route80-import" onClick={()=>{setFavoriteName(routeName);setFavoriteLat(routeLat);setFavoriteLon(routeLon);}}>📋 Използвай избраното място от търсенето/GPS</button>
 <input placeholder="Име на любимо място" aria-label="Име на любимо място" maxLength={150} value={favoriteName} onChange={e=>setFavoriteName(e.target.value)}/>
 <div className="route76-grid"><input type="number" step="any" min="-90" max="90" placeholder="Ширина" aria-label="Ширина на любимо място" value={favoriteLat} onChange={e=>setFavoriteLat(e.target.value)}/><input type="number" step="any" min="-180" max="180" placeholder="Дължина" aria-label="Дължина на любимо място" value={favoriteLon} onChange={e=>setFavoriteLon(e.target.value)}/></div>
 <div className="route81-editor-actions"><button type="button" disabled={favoriteBusy||!favoriteName.trim()||!favoriteLat.trim()||!favoriteLon.trim()} onClick={()=>void saveFavorite(favoriteEditing>=0?'edit':'add',favoriteEditing)}>💾 {favoriteEditing>=0?'Запази промяната':'Запази мястото'}</button><button type="button" onClick={()=>{setFavoriteEditorOpen(false);setFavoriteEditing(-1);setFavoriteName('');setFavoriteLat('');setFavoriteLon('');}}>Отказ</button></div>
 </div>}
 {favoriteMessage&&<p role="status" className="muted">{favoriteMessage}</p>}
 </section></div>}{mapTab==='add'&&<div className="route82-panel route82-add-panel">
 {routeEditable?<form className="route76-form p9953-add-form" onSubmit={e=>{e.preventDefault();void routeAction('add',-1,Number(routePosition))}}>
 <div className="route77-search p9953-search"><label htmlFor="route77-place">Намери място или адрес</label><div className="route77-search-row"><input id="route77-place" type="search" value={placeQuery} onChange={e=>{setPlaceQuery(e.target.value);setPlaceResults([]);setPlaceSearchError('')}} placeholder="🔎 Търси място или адрес" minLength={3} maxLength={180}/><button type="button" onClick={searchRoutePlace} disabled={placeSearching||placeQuery.trim().length<3}>{placeSearching?'Търся…':'Търси'}</button></div>{placeSearchError&&<p className="route77-search-message" role="status">{placeSearchError}</p>}{placeResults.length>0&&<div className="route77-results" aria-label="Намерени места">{placeResults.map((p,i)=><button key={`${p.place_id||i}-${p.lat}`} type="button" onClick={()=>chooseRoutePlace(p)}><span>📍 {String(p.display_name||p.name||'Място')}</span><small>{Number(p.lat).toFixed(5)}, {Number(p.lon).toFixed(5)}</small></button>)}</div>}</div>
 <div className="route79-gps p9953-gps"><button type="button" onClick={useCurrentGps} disabled={gpsBusy}>{gpsBusy?'📍 Определям позицията…':'📍 Използвай текущата GPS позиция'}</button>{gpsMessage&&<p role="status">{gpsMessage}</p>}</div>
 <div className="p9953-details"><button type="button" className="p9953-details-toggle" aria-expanded={routeDetailsOpen} onClick={()=>setRouteDetailsOpen(v=>!v)}>⚙ Детайли <span>{routeDetailsOpen?'⌃':'⌄'}</span></button>
 {routeDetailsOpen&&<div className="p9953-details-content"><input aria-label="Име на спирката" placeholder="Име на мястото" required maxLength={150} value={routeName} onChange={e=>setRouteName(e.target.value)}/><div className="route76-grid"><input type="number" step="any" min="-90" max="90" required placeholder="Ширина (lat)" aria-label="Географска ширина" value={routeLat} onChange={e=>setRouteLat(e.target.value)}/><input type="number" step="any" min="-180" max="180" required placeholder="Дължина (lon)" aria-label="Географска дължина" value={routeLon} onChange={e=>setRouteLon(e.target.value)}/></div><div className="route76-grid"><select value={routeType} onChange={e=>setRouteType(e.target.value)} aria-label="Тип спирка"><option value="planned">Планирана</option><option value="unplanned">Непланирана</option></select><select value={routePosition} onChange={e=>setRoutePosition(e.target.value)} aria-label="Позиция"><option value="-1">В края</option>{routeStops.map((p,i)=><option key={i} value={i}>Преди {i+1}. {String(p.title||'').replace(/^3b:\s*/,'')}</option>)}</select></div><button type="submit" disabled={routeBusy||!routeName.trim()||!routeLat.trim()||!routeLon.trim()}>💾 Запиши спирката</button></div>}</div>
 </form>:<p className="muted">🔒 Маршрутът е само за преглед.</p>}
 {routeBusy&&<p className="muted" role="status">Записвам…</p>}{routeMessage&&<p role="status" className="muted">{routeMessage}</p>}</div>}</div>}
 {section==='gallery'&&<TripGallery tripId={trip.id} authHeaders={galleryAuthHeaders} onCoverChanged={onCoverChanged}/> }


 </>}
 </div>;
}


// Безопасен прототип: изчисленията са само локални, без POST към API.
function FuelEntryPreview({trips,loadTrip,onClose,initialTripId}){
 const [tripId,setTripId]=useState(initialTripId||trips[0]?.id||'');
 const [detail,setDetail]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [amount,setAmount]=useState('');
 const [liters,setLiters]=useState('');
 const [kmInput,setKmInput]=useState('');
 const [description,setDescription]=useState('Гориво');
 const [fuelType,setFuelType]=useState('full');
 const [mock,setMock]=useState([]);
 const [endKmTest,setEndKmTest]=useState('');
 useEffect(()=>{let live=true;setDetail(null);setMock([]);setError('');setAmount('');setLiters('');setKmInput('');setEndKmTest('');if(!tripId)return;
  setBusy(true);loadTrip(tripId).then(data=>{if(live)setDetail(data)}).catch(err=>{if(live)setError(String(err.message||err))}).finally(()=>{if(live)setBusy(false)});
  return()=>{live=false};
 },[tripId]);
 const num=x=>{const n=Number(String(x??'').replace(',','.'));return Number.isFinite(n)?n:0};
 const settings=detail?.settings||trips.find(t=>t.id===tripId)?.settings||{};
 const start=num(settings.start_km),manual=num(settings.manual_fuel);
 const realRows=(detail?.expenses||[]).filter(r=>String(r.category)==='Транспорт'&&num(r.current_km)>0);
 const recorded=realRows.concat(mock).sort((a,b)=>num(a.current_km)-num(b.current_km));
 const valid=recorded.filter(r=>num(r.current_km)>0);
 const lastKm=valid.length?Math.max(...valid.map(r=>num(r.current_km))):start;
 const lastFull=[...valid].reverse().find(r=>/ПЪЛЕН|ПЪЛНО/i.test(String(r.description||'')));
 const lastFullKm=lastFull?num(lastFull.current_km):start;
 const valLiters=num(liters),valMoney=num(amount),valKm=num(kmInput);
 // Original Streamlit: sum partial litres after previous full tank plus the current full fill;
 // if there is no previous full tank, include all recorded fuel and manual initial litres.
 const earlierLiters=lastFull?valid.filter(r=>num(r.current_km)>lastFullKm).reduce((sum,r)=>sum+num(r.liters),0):valid.reduce((sum,r)=>sum+num(r.liters),0)+manual;
 const segmentKm=valKm-lastFullKm;
 const segmentLiters=earlierLiters+valLiters;
 // First full tank is not a reliable consumption measurement without a known starting fuel baseline.
 const firstFullUnverified=fuelType==='full'&&!lastFull;
 const consumption=fuelType==='full'&&!!lastFull&&valLiters>0&&valKm>lastKm&&segmentKm>0&&segmentLiters>0?segmentLiters/segmentKm*100:null;
 const pricePerLiter=valLiters>0&&valMoney>0?valMoney/valLiters:null;
 const pastFuel=valid.filter(r=>num(r.amount)>0&&num(r.liters)>0);
 const oldPrice=pastFuel.length?num(pastFuel[pastFuel.length-1].amount)/num(pastFuel[pastFuel.length-1].liters):null;
 const spentBefore=(detail?.expenses||[]).filter(r=>['expense','deposit'].includes(String(r.type))).reduce((sum,r)=>sum+num(r.amount),0);
 const budgets=detail?.budgets||[];
 const globalBudget=budgets.filter(b=>b.category==='__GLOBAL__').reduce((sum,b)=>sum+num(b.budget),0);
 const budgetCats=budgets.filter(b=>b.category!=='__GLOBAL__'&&num(b.budget)>0);
 const budgetTotal=globalBudget>0?globalBudget:budgetCats.reduce((sum,b)=>sum+num(b.budget),0);
 const transportInBudget=globalBudget>0||!budgetCats.length||budgetCats.some(b=>b.category==='Транспорт');
 const actualScope=(detail?.expenses||[]).filter(r=>['expense','deposit'].includes(String(r.type))&&(globalBudget>0||!budgetCats.length||budgetCats.some(b=>b.category===paymentCategory(r)))).reduce((sum,r)=>sum+num(r.amount),0);
 const mockTotal=mock.reduce((sum,r)=>sum+num(r.amount),0);
 const recordedEnd=num(settings.end_km);
 const trialEndKm=endKmTest.trim()?num(endKmTest):null;
 const trialEndValid=trialEndKm!==null&&Number.isInteger(trialEndKm)&&trialEndKm>=lastKm&&trialEndKm>=start;
 const trialDistance=trialEndValid?trialEndKm-start:null;
 const currentDistance=Math.max(0,lastKm-start);
 // Същият ориентировъчен показател като в Streamlit: всички записани литри / текущ пробег.
 // За пробно приключване пробегът стига до въведения краен километраж.
 const totalFuelLiters=(detail?.expenses||[]).reduce((sum,r)=>sum+num(r.liters),0)+manual+mock.reduce((sum,r)=>sum+num(r.liters),0);
 const previewDistance=trialEndValid?trialDistance:(recordedEnd>start?recordedEnd-start:currentDistance);
 const averagePreview=previewDistance>0&&totalFuelLiters>0?totalFuelLiters/previewDistance*100:null;
 // Етапният разход е отделен — използва се записаният резултат от последното пълно зареждане.
 const lastConfirmed=[...valid].reverse().find(r=>/\[ПЪЛНО\s+ЗАРЕЖДАНЕ\]/i.test(String(r.description||''))&&/(?:Реален разход:|Разход:)\s*([0-9]+(?:[.,][0-9]+)?)/i.test(String(r.description||'')));
 const confirmedMatch=lastConfirmed&&String(lastConfirmed.description||'').match(/(?:Реален разход:|Разход:)\s*([0-9]+(?:[.,][0-9]+)?)/i);
 const confirmedReal=confirmedMatch?num(confirmedMatch[1]):null;
 function addMock(e){e.preventDefault();
  if(!Number.isFinite(valMoney)||valMoney<=0||!Number.isFinite(valLiters)||valLiters<=0){setError('Въведи положителна сума и литри.');return;}
  if(!Number.isInteger(valKm)||valKm<=lastKm){setError(`Километражът трябва да е цяло число, по-голямо от ${lastKm.toLocaleString('bg-BG')} км.`);return;}
  const full=fuelType==='full';
  let desc=`[${full?'ПЪЛНО':'ЧАСТИЧНО'} ЗАРЕЖДАНЕ] ${description.trim()||'Гориво'}`;
  if(full&&consumption!==null)desc+=` (Етап: ${segmentKm.toFixed(0)}км, Реален разход: ${consumption.toFixed(1)}л/100км)`;
  setMock(current=>[...current,{type:'expense',category:'Транспорт',amount:Math.round(valMoney*100)/100,liters:valLiters,current_km:valKm,description:desc,date:'ТЕСТ'}]);
  setError('');setAmount('');setLiters('');setKmInput('');setDescription('Гориво');
 }
 return <div className="overlay quick-demo-overlay" onClick={onClose}><div className="dialog quick-demo-dialog fuel-test-dialog" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>⛽ Зареждане на гориво</h3><button className="ghost" type="button" onClick={onClose} aria-label="Затвори">✕</button></div><button className="p26-return" type="button" onClick={onClose}>← Назад към пътуването</button>
  <div className="p26-modal-safe">🧪 Режим за проби: обикновените бутони променят само екрана. Истинските действия са означени с „в Google Drive“, позволени са само за „ТЕСТ – PixelApp“ и изискват отделно разрешение от Render.</div>
  <label>Пътуване<select value={tripId} onChange={e=>setTripId(e.target.value)}>{trips.map(t=><option value={t.id} key={t.id}>{t.name}{tripState(t)==='finished'?' · приключено (само тест)':''}</option>)}</select></label>
  {busy&&<p className="muted">Зареждане…</p>}{error&&<p className="error">{error}</p>}
  {detail&&<>
    <div className="p18-odometer"><span>Начални км <b>{start.toLocaleString('bg-BG')}</b></span><span>Последни км <b>{lastKm.toLocaleString('bg-BG')}</b></span></div>
    <form className="quick-demo-form" onSubmit={addMock}>
     <label>Сума (€)<input type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} required/></label>
     <label>Описание<input value={description} onChange={e=>setDescription(e.target.value)}/></label>
     <label>Литри<input type="number" min="0.01" step="any" inputMode="decimal" value={liters} onChange={e=>setLiters(e.target.value)} required/></label>
     <label>Тип зареждане<select value={fuelType} onChange={e=>setFuelType(e.target.value)}><option value="full">Да, до горе — пълен резервоар</option><option value="partial">Не — частично зареждане</option></select></label>
     <label>Текущ километраж<input type="number" min={Math.floor(lastKm)+1} step="1" inputMode="numeric" placeholder={`Над ${lastKm.toLocaleString('bg-BG')} км`} value={kmInput} onChange={e=>setKmInput(e.target.value)} required/></label>
     <div className="p18-preview-grid"><div><small>Цена на литър</small><strong>{pricePerLiter!==null?`${pricePerLiter.toLocaleString('bg-BG',{minimumFractionDigits:2,maximumFractionDigits:2})} €/л`:'—'}</strong></div><div><small>Разлика спрямо предишното</small><strong>{pricePerLiter!==null&&oldPrice!==null?`${(pricePerLiter-oldPrice).toLocaleString('bg-BG',{minimumFractionDigits:2,maximumFractionDigits:2,signDisplay:'always'})} €/л`:'—'}</strong></div></div>
     {fuelType==='full'?<section className="p18-calc"><strong>🚗 Реален разход за етапа</strong><b>{firstFullUnverified?'Недостатъчно данни за реален разход':consumption!==null?`${consumption.toFixed(1)} л/100 км`:'Въведи литри и нов километраж'}</b><small>{lastFull?`От предишното пълно зареждане на ${lastFullKm.toLocaleString('bg-BG')} км`:'Първо пълно зареждане: не знаем надеждно колко гориво е имало в началото.'}</small>{consumption!==null&&<small>{segmentLiters.toLocaleString('bg-BG',{maximumFractionDigits:2})} л за {segmentKm.toLocaleString('bg-BG')} км</small>}</section>:<p className="muted">Частично зареждане: литрите участват в изчислението при следващото пълно зареждане.</p>}
     <button type="submit">➕ Добави пробно зареждане</button>
    </form>
    <section className="p19-trip-end"><h4>🏁 Проверка при приключване</h4>
      <p className="muted">Пробен краен километраж, без реално приключване и без запис в Google Drive. Не променя разхода за завършените горивни етапи.</p>
      <div className="p19-end-grid"><div><small>Начални километри</small><strong>{start.toLocaleString('bg-BG')} км</strong></div><div><small>Последни заредени километри</small><strong>{lastKm.toLocaleString('bg-BG')} км</strong></div><div><small>Пробег до последното зареждане</small><strong>{currentDistance.toLocaleString('bg-BG')} км</strong></div><div><small>Крайни км в Streamlit</small><strong>{recordedEnd>0?recordedEnd.toLocaleString('bg-BG')+' км':'Няма записани'}</strong></div></div>
      <label>Пробен краен километраж<input type="number" inputMode="numeric" step="1" min={Math.ceil(lastKm)} placeholder={`Не по-малко от ${lastKm.toLocaleString('bg-BG')} км`} value={endKmTest} onChange={e=>setEndKmTest(e.target.value)}/></label>
      {endKmTest.trim()&&(trialEndValid?<div className="p19-end-result"><small>Общ пробег при приключване</small><strong>{trialDistance.toLocaleString('bg-BG')} км</strong><span>Допълнително след последното зареждане: {(trialEndKm-lastKm).toLocaleString('bg-BG')} км</span></div>:<p className="error">Крайният километраж трябва да е цяло число и не може да е под последния километраж ({lastKm.toLocaleString('bg-BG')} км).</p>)}
      <button className="ghost" type="button" onClick={()=>setEndKmTest('')}>↶ Изчисти пробния краен километраж</button>
    </section>
    <section className="p20-fuel-comparison"><h4>📈 Разход на гориво · проверка като в Streamlit</h4>
      <p className="muted">Двата показателя имат различна цел. Ориентировъчният използва общия пробег, а реалният — последния завършен етап между пълни зареждания.</p>
      <div className="p20-fuel-summary-grid">
        <div><small>Реален разход · последен етап</small><strong>{confirmedReal!==null?confirmedReal.toFixed(1)+' л/100 км':'Недостатъчно данни'}</strong><span>Не се изменя от километри след последното пълно зареждане.</span></div>
        <div><small>Среден разход · ориентир</small><strong>{averagePreview!==null?averagePreview.toFixed(1)+' л/100 км':'Недостатъчно данни'}</strong><span>{totalFuelLiters.toLocaleString('bg-BG',{maximumFractionDigits:2})} л / {previewDistance.toLocaleString('bg-BG')} км общ пробег</span></div>
      </div>
      <p className="muted">{trialEndValid?'Пробният краен километраж участва само в ориентировъчния среден разход.':'За тест на приключено пътуване въведи пробен краен километраж по-горе.'} Всичко е локална симулация.</p>
    </section>
    <section className="quick-demo-summary"><h4>📊 Влияние върху разходите</h4><div className="quick-demo-grid"><div><small>Разходи преди</small><strong>{money(spentBefore)}</strong></div><div><small>След пробните зареждания</small><strong>{money(spentBefore+mockTotal)}</strong></div><div><small>Бюджет</small><strong>{budgetTotal?money(budgetTotal):'Няма зададен'}</strong></div><div><small>Остатък по бюджетния обхват</small><strong>{budgetTotal?money(budgetTotal-actualScope-(transportInBudget?mockTotal:0)):'—'}</strong></div></div><small className="muted">Проверка по същия принцип като Пач 17; бюджетните правила предстои да се сравнят изцяло със Streamlit.</small></section>
    <section className="quick-demo-list"><h4>⛽ Нови зареждания · {mock.length}</h4>{mock.length>0&&<button className="ghost" type="button" onClick={()=>{setMock([]);setError('');}}>↶ Изчисти пробните зареждания</button>}{[...mock].reverse().map((r,i)=><div className="p17-row" key={`${r.current_km}-${i}`}><span><b>{r.description}</b><small>{num(r.liters).toLocaleString('bg-BG')} л · {num(r.current_km).toLocaleString('bg-BG')} км · ТЕСТ</small></span><strong>{money(r.amount)}</strong></div>)}</section>
   </>}
  </div></div>;
}

function QuickExpensePreview({trips,loadTrip,onClose,initialTripId,expenseDrafts,onUpdateDraft,onSafetyPreflight,onTestWrite,onTestChange,onSaved}){
 const [tripId,setTripId]=useState(initialTripId||trips[0]?.id||'');
 const [details,setDetails]=useState(null);
 const [fetchError,setFetchError]=useState('');
 const [busy,setBusy]=useState(false);
 const [amount,setAmount]=useState('');
 const [category,setCategory]=useState('Храна и напитки');
 const [description,setDescription]=useState('');
 const [fuelLiters,setFuelLiters]=useState('');
 const [fuelKm,setFuelKm]=useState('');
 const [fuelKind,setFuelKind]=useState('full');
 const [realConfirmed,setRealConfirmed]=useState(false);
 const [realBusy,setRealBusy]=useState(false);
 const [realResult,setRealResult]=useState('');
 const [realChangeConfirmed,setRealChangeConfirmed]=useState(false);
 const [realChangeResult,setRealChangeResult]=useState('');
 const [lastRealChange,setLastRealChange]=useState(null);
 const draft=expenseDrafts[tripId]||blankExpenseDraft();
 const {newRows,edits,deleted}=draft;
 const update=(field,value)=>onUpdateDraft(tripId,field,value);
 const setNewRows=v=>update('newRows',v);
 const setEdits=v=>update('edits',v);
 const setDeleted=v=>update('deleted',v);
 const [editing,setEditing]=useState(null);
 const [editAmount,setEditAmount]=useState('');
 const [editCategory,setEditCategory]=useState('');
 const [editDescription,setEditDescription]=useState('');
 const [editLiters,setEditLiters]=useState('');
 const [editKm,setEditKm]=useState('');
 const [editFuelKind,setEditFuelKind]=useState('full');
 useEffect(()=>{let active=true;setDetails(null);setEditing(null);setFetchError('');setRealResult('');setRealConfirmed(false);setRealChangeConfirmed(false);setRealChangeResult('');setLastRealChange(null);if(!tripId)return;
  setBusy(true);loadTrip(tripId).then(d=>{if(active){setDetails(d);onUpdateDraft(tripId,'baseRows',d?.expenses||[]);}}).catch(e=>{if(active)setFetchError(e.message||String(e))}).finally(()=>{if(active)setBusy(false)});
  return()=>{active=false};
 },[tripId]);
 const val=v=>{const n=Number(String(v??0).replace(',','.'));return Number.isFinite(n)?n:0};
 const isExpense=r=>['expense','deposit'].includes(String(r.type||'').toLowerCase());
 const expenseCategory=paymentCategory;
 const isFuel=r=>r.type==='expense'&&r.category==='Транспорт'&&(val(r.liters)>0||/гориво|зареждане|бензин|дизел|газ/i.test(String(r.description||'')));
 const original=(details?.expenses||[]).filter(isExpense).map((r,i)=>({...r,_key:`old-${i}`,_original:true}));
 const effectiveOld=original.filter(r=>!deleted.includes(r._key)).map(r=>({...r,...(edits[r._key]||{})}));
 const allEffective=applyExpenseDraft(details?.expenses||[],draft).filter(isExpense).map((r,i)=>({...r,_key:r._key||`old-${i}`,_original:r._original!==false&&!r._temporary}));
 const budgets=details?.budgets||[];
 const budgetItems=budgets.filter(b=>b.category!=='__GLOBAL__'&&val(b.budget)>0);
 const globalBudget=budgets.filter(b=>b.category==='__GLOBAL__').reduce((a,b)=>a+val(b.budget),0);
 const budgetTotal=globalBudget>0?globalBudget:budgetItems.reduce((a,b)=>a+val(b.budget),0);
 const budgetCats=new Set(budgetItems.map(b=>b.category));
 const included=r=>globalBudget>0||!budgetCats.size||budgetCats.has(expenseCategory(r));
 const totalFor=items=>items.reduce((a,r)=>a+val(r.amount),0);
 const scopeFor=items=>items.reduce((a,r)=>a+(included(r)?val(r.amount):0),0);
 const totalBefore=totalFor(original),totalAfter=totalFor(allEffective);
 const scopeBefore=scopeFor(original),scopeAfter=scopeFor(allEffective);
 const options=[...new Set([...categories.filter(c=>c!=='Депозит/Резервация'),...budgetItems.map(b=>b.category),...original.map(expenseCategory)])].filter(Boolean);
 const changes=newRows.length+deleted.length+Object.keys(edits).length;
 const changeType=(r,c)=>({...r,category:c,type:r.type==='deposit'&&c!=='Нощувки/Хотел'?'expense':r.type});
 const fuelKeyword=category==='Транспорт'&&/газ|гориво|зареждане|бензин|дизел/i.test(description);
 const numeric=v=>{const n=Number(String(v??'').replace(',','.'));return Number.isFinite(n)?n:0};
 const pastFuelRows=allEffective.filter(r=>r.type==='expense'&&r.category==='Транспорт'&&numeric(r.liters)>0&&numeric(r.current_km)>0).sort((a,b)=>numeric(a.current_km)-numeric(b.current_km));
 const startKm=numeric(details?.settings?.start_km);
 const lastKm=pastFuelRows.length?Math.max(startKm,...pastFuelRows.map(r=>numeric(r.current_km))):startKm;
 const lastFull=[...pastFuelRows].reverse().find(r=>/ПЪЛЕН|ПЪЛНО/i.test(String(r.description||'')));
 const lastFullKm=lastFull?numeric(lastFull.current_km):startKm;
 const pendingKm=numeric(fuelKm),pendingLiters=numeric(fuelLiters);
 const segmentLiters=lastFull?pastFuelRows.filter(r=>numeric(r.current_km)>lastFullKm).reduce((sum,r)=>sum+numeric(r.liters),pendingLiters):0;
 const stageKm=pendingKm-lastFullKm;
 const measured=fuelKind==='full'&&lastFull&&stageKm>0&&segmentLiters>0&&pendingKm>lastKm?segmentLiters/stageKm*100:null;
 function addTest(e){e.preventDefault();const n=val(amount);if(!(n>0))return;
  if(fuelKeyword&&(pendingLiters<=0||!Number.isInteger(pendingKm)||pendingKm<=lastKm)){
   setFetchError(`За зареждане въведи положителни литри и километраж над ${lastKm.toLocaleString('bg-BG')} км.`);return;
  }
  const fuelDesc=fuelKeyword?`[${fuelKind==='full'?'ПЪЛНО':'ЧАСТИЧНО'} ЗАРЕЖДАНЕ] ${description.trim()}${measured!==null?` (Етап: ${stageKm.toFixed(0)}км, Реален разход: ${measured.toFixed(1)}л/100км)`:''}`:description.trim();
  setFetchError('');setNewRows(items=>items.concat([{_key:`new-${Date.now()}-${items.length}`,_original:false,type:'expense',amount:Math.round(n*100)/100,category,description:fuelDesc,date:'Временно',liters:fuelKeyword?pendingLiters:0,current_km:fuelKeyword?pendingKm:0}]));setAmount('');setDescription('');setFuelLiters('');setFuelKm('');
 }
 const selectedIsTest=String(tripId||'').replace(/[^\p{L}\p{N}]/gu,'').toLocaleLowerCase()===String('ТЕСТ PixelApp').replace(/[^\p{L}\p{N}]/gu,'').toLocaleLowerCase();
 const realCategories=['Храна и напитки','Транспорт','Други','Нощувки/Хотел'];
 const realEligible=selectedIsTest&&realCategories.includes(category)&&!fuelKeyword&&!/газ|гориво|зареждане|бензин|дизел/i.test(description);
 async function addRealTest(){
  if(realBusy||!realConfirmed||!realEligible)return;
  const n=Number(amount),desc=description.trim();
  if(!Number.isFinite(n)||n<=0||n>1000||Math.abs(Math.round(n*100)-n*100)>1e-7||!desc||desc.length>200){setRealResult('⚠️ Въведи описание и сума от 0,01 до 1000,00 € с два знака.');return;}
  setRealBusy(true);setRealResult('');
  try{
   // Fetch a fresh hash immediately before the write; server checks again before upload.
   const proof=await onSafetyPreflight();
   if(proof.test_write_armed!==true||!proof.test_trip_found||proof.test_trip_id!==tripId||!proof.drive_matches_local||!proof.expenses_sha256){
    throw Error('Тестовото записване не е разрешено или данните са различни от Drive. Не е записано нищо.');
   }
   const result=await onTestWrite({trip_id:tripId,amount:n,category,description:desc,expected_sha256:proof.expenses_sha256,confirmation:'ЗАПИШИ САМО В ТЕСТ P44'});
   setLastRealChange({before:totalBefore,after:totalBefore+n});
   setRealResult('✅ Записано и проверено в Google Drive. Архив: '+result.backup_id);
   setAmount('');setDescription('');setRealConfirmed(false);
   const fresh=await loadTrip(tripId);
   setDetails(fresh);onUpdateDraft(tripId,'baseRows',fresh?.expenses||[]);
   await onSaved(tripId);
  }catch(err){setRealResult('⚠️ '+String(err?.message||err)+' Не повтаряй записа, докато не провериш Drive.');}
  finally{setRealBusy(false)}
 }
 function beginEdit(r){
  setFetchError('');setRealChangeResult('');setRealChangeConfirmed(false);setEditing(r._key);setEditAmount(String(val(r.amount)));setEditCategory(expenseCategory(r));setEditDescription(String(r.description||'').replace(/^\[P44 TEST\]\s*/,'').replace(/\s*\(Етап:\s*[^)]*?Реален разход:\s*[^)]*\)/gi,'').replace(/\[(?:ПЪЛНО|ПЪЛЕН|ЧАСТИЧНО)\s+ЗАРЕЖДАНЕ\]\s*/gi,'').trim());
  setEditLiters(String(numeric(r.liters)||''));setEditKm(String(numeric(r.current_km)||''));setEditFuelKind(/ПЪЛНО|ПЪЛЕН/i.test(String(r.description||''))?'full':'partial');
 }
 const editingRow=allEffective.find(r=>r._key===editing);
 const editingFuel=!!editingRow&&isFuel(editingRow);
 const otherFuel=allEffective.filter(r=>r._key!==editing&&r.type==='expense'&&r.category==='Транспорт'&&numeric(r.liters)>0&&numeric(r.current_km)>0);
 function saveEdit(e){e.preventDefault();const n=val(editAmount);if(!(n>0))return;
  const row=allEffective.find(r=>r._key===editing);if(!row)return;
  let update={amount:Math.round(n*100)/100,category:editCategory,description:editDescription.trim()};
  if(editingFuel){
   const liters=numeric(editLiters),km=numeric(editKm),occupied=otherFuel.some(r=>numeric(r.current_km)===km);
   if(editCategory!=='Транспорт'||!liters||!Number.isInteger(km)||km<=numeric(details?.settings?.start_km)||occupied){
    setFetchError('Зареждането трябва да остане в „Транспорт“, с положителни литри и уникален цял километраж над началния.');return;
   }
   update={...update,liters,current_km:km,description:`[${editFuelKind==='full'?'ПЪЛНО':'ЧАСТИЧНО'} ЗАРЕЖДАНЕ] ${editDescription.trim()}`};
  }else if(editCategory==='Транспорт'&&/гориво|зареждане|бензин|дизел|газ/i.test(update.description)){
   setFetchError('За ново зареждане използвай „Добави разход“, за да въведеш и литрите и километража.');return;
  }
  setFetchError('');if(row._original)setEdits(prev=>({...prev,[editing]:update}));else setNewRows(prev=>prev.map(r=>r._key===editing?{...r,...update}:r));setEditing(null);
 }
 const editingOriginal=original.find(r=>r._key===editing);
 const realChangeEligible=selectedIsTest&&!!editingOriginal&&/^\[P44 TEST\] /.test(String(editingOriginal.description||''))&&!isFuel(editingOriginal)&&editingOriginal.type==='expense'&&['0','0.0',''].includes(String(editingOriginal.liters??''))&&['0','0.0',''].includes(String(editingOriginal.current_km??''));
 async function doRealChange(operation){
  if(realBusy||!realChangeConfirmed||!realChangeEligible)return;
  const amountNum=Number(editAmount), desc=editDescription.trim();
  if(operation==='edit'&&(!Number.isFinite(amountNum)||amountNum<=0||amountNum>1000||Math.abs(Math.round(amountNum*100)-amountNum*100)>1e-7||!desc||desc.length>200||!realCategories.includes(editCategory)||/газ|гориво|зареждане|бензин|дизел/i.test(desc))){
   setRealChangeResult('⚠️ Разрешени са само обикновени разходи до 1000 € с валидно описание.');return;
  }
  setRealBusy(true);setRealChangeResult('');
  try{
   const proof=await onSafetyPreflight();
   if(proof.test_write_armed!==true||!proof.test_trip_found||proof.test_trip_id!==tripId||!proof.drive_matches_local||!proof.expenses_sha256)throw Error('Разрешението или сверяването с Drive липсва.');
   const originalData=Object.fromEntries(['date','amount','category','description','type','liters','current_km'].map(k=>[k,String(editingOriginal[k]??'')]));
   const payload={trip_id:tripId,operation,original:originalData,expected_sha256:proof.expenses_sha256,confirmation:'ПРОМЕНИ САМО P44 ТЕСТ'};
   if(operation==='edit')Object.assign(payload,{amount:amountNum,category:editCategory,description:desc});
   const result=await onTestChange(payload);
   setLastRealChange({before:totalBefore,after:totalBefore+(operation==='edit'?amountNum-val(editingOriginal.amount):-val(editingOriginal.amount))});
   setRealChangeResult('✅ '+(operation==='edit'?'Редактирано':'Изтрито')+' и проверено в Google Drive. Архив: '+result.backup_id);
   setEditing(null);setRealChangeConfirmed(false);
   // Discard local draft changes for this trip, so they cannot hide the saved result.
   onUpdateDraft(tripId,'newRows',[]);onUpdateDraft(tripId,'edits',{});onUpdateDraft(tripId,'deleted',[]);
   const fresh=await loadTrip(tripId);
   setDetails(fresh);onUpdateDraft(tripId,'baseRows',fresh?.expenses||[]);
   await onSaved(tripId);
  }catch(err){setRealChangeResult('⚠️ '+String(err?.message||err)+' Не повтаряй, преди да свериш Drive.');}
  finally{setRealBusy(false)}
 }
 function removeTest(r){
  setFetchError('');if(r._original)setDeleted(prev=>prev.includes(r._key)?prev:prev.concat(r._key));else setNewRows(prev=>prev.filter(x=>x._key!==r._key));if(editing===r._key)setEditing(null);
 }
 function restore(){setNewRows([]);setEdits({});setDeleted([]);setEditing(null);setFetchError('');}
 return <div className="overlay quick-demo-overlay" onClick={onClose}><div className="dialog quick-demo-dialog" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>💳 Управление на разходи</h3><button className="ghost" type="button" onClick={onClose} aria-label="Затвори">✕</button></div><button className="p26-return" type="button" onClick={onClose}>← Затвори разходите</button>
  <div className="p26-modal-safe">🧪 Режим за проби: обикновените бутони променят само екрана. Истинските действия са означени с „в Google Drive“, позволени са само за „ТЕСТ – PixelApp“ и изискват отделно разрешение от Render.</div>
  {!trips.length?<p>Няма заредени пътувания. Прочети данните от Google Drive и опитай отново.</p>:<>
   <label>Пътуване<select value={tripId} onChange={e=>setTripId(e.target.value)}>{trips.map(t=><option key={t.id} value={t.id}>{t.name}{tripState(t)!=='active'?' · само тест':''}</option>)}</select></label>
   {busy&&<p className="muted">Зареждане…</p>}{fetchError&&<p className="error">{fetchError}</p>}
   {details&&<>
    <form className="quick-demo-form" onSubmit={addTest}>
     <h4>➕ Добави разход</h4>
     <label>Сума (€)<input type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></label>
     <label>Категория<select value={category} onChange={e=>setCategory(e.target.value)}>{options.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
     <label>Описание<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="Гориво, паркинг, обяд…"/></label>
     {fuelKeyword&&<section className="p29-auto-fuel"><strong>⛽ Разпознато зареждане</strong><small>Автоматично по описание + категория „Транспорт“</small>
      <label>Литри<input type="number" inputMode="decimal" min="0.01" step="any" value={fuelLiters} onChange={e=>setFuelLiters(e.target.value)} required/></label>
      <label>Тип зареждане<select value={fuelKind} onChange={e=>setFuelKind(e.target.value)}><option value="full">Пълен резервоар · до горе</option><option value="partial">Частично зареждане</option></select></label>
      <label>Километраж<input type="number" inputMode="numeric" step="1" min={Math.floor(lastKm)+1} value={fuelKm} onChange={e=>setFuelKm(e.target.value)} placeholder={`Над ${lastKm.toLocaleString('bg-BG')} км`} required/></label>
      {fuelKind==='full'&&<div className="p29-stage">Реален разход: <b>{measured!==null?`${measured.toFixed(1)} л/100 км`:'—'}</b><small>{!lastFull?'Първо пълно зареждане — няма надежден предишен етап.':'Показва се след валидни литри и километраж.'}</small></div>}
     </section>}
     {selectedIsTest&&<div className="p44-real-write"><strong>🛡️ Реален запис · само „ТЕСТ – PixelApp“</strong><small>Разрешен само при включен тестов режим в Render. Проверява CSV файловете и архивира преди запис. Засега само обикновени разходи; без гориво и депозити.</small><label className="p42-confirm"><input type="checkbox" checked={realConfirmed} onChange={e=>setRealConfirmed(e.target.checked)} disabled={realBusy}/> Streamlit е затворен и имам резервно копие</label><button type="button" disabled={!realConfirmed||!realEligible||realBusy||!description.trim()||!amount} onClick={addRealTest}>{realBusy?'⏳ Проверявам и записвам…':'💾 Запиши в Drive · само ТЕСТ'}</button>{!realEligible&&<small>Този вид разход още не е разрешен за реален запис. Можеш да го тестваш временно.</small>}{realResult&&<p role="status">{realResult}</p>}</div>}
     <button type="submit">{fuelKeyword?'Добави зареждане и разход · временно':'Добави разход · временно'}</button>
    </form>
    <section className="quick-demo-summary"><h4>📊 Контрол на бюджета</h4>
     <div className="quick-demo-grid"><div><small>Разходи преди</small><strong>{money(lastRealChange?.before??totalBefore)}</strong></div><div><small>Разходи след</small><strong>{money(lastRealChange?.after??totalAfter)}</strong></div><div><small>Бюджет</small><strong>{budgetTotal?money(budgetTotal):'Не е зададен'}</strong></div><div><small>Остава по бюджетен обхват</small><strong>{budgetTotal?money(budgetTotal-scopeAfter):'—'}</strong></div></div>
     {budgetTotal>0&&<div className="quick-demo-meter"><span style={{width:Math.min(100,Math.max(0,scopeAfter/budgetTotal*100))+'%'}}/></div>}
     <p className="quick-demo-note">Разлика на разходите: <b>{money(lastRealChange?lastRealChange.after-lastRealChange.before:totalAfter-totalBefore)}</b> · Разлика по бюджетния обхват: <b>{money(lastRealChange&&globalBudget>0?lastRealChange.after-lastRealChange.before:scopeAfter-scopeBefore)}</b></p>
     {lastRealChange&&<small className="p45-persisted-label">✅ Последна записана промяна в Drive; не е временна симулация.</small>}<small className="muted">При бюджет по категории участват само съответните категории. Това е локална проверка, не окончателно сравнение с оригиналните формули.</small>
    </section>
    <section className="quick-demo-list"><h4>📋 История на разходите · {allEffective.length}</h4><p className="p46-actions-note">✏️ Отвори разхода за редакция. При тестовите записи от Пач 44 там са действията „в Google Drive“. Бутонът „✕“ е <b>само временен</b> и не изтрива от Drive.</p>
     {changes>0&&<button type="button" className="ghost" onClick={restore}>↶ Отмени временните промени ({changes})</button>}
     {[...allEffective].reverse().map(r=><div className="p17-row" key={r._key}><span><b>{expenseCategory(r)}</b><small>{r.description||'Без описание'} · {r.date||'Без дата'}{r._original?'':' · ТЕСТ'}</small></span><strong>{money(r.amount)}</strong><span className="p17-actions"><button className="ghost p46-edit-action" type="button" onClick={()=>beginEdit(r)} title="Отвори редакцията (ако е тестов запис от Пач 44: и действията в Google Drive)" aria-label={`Отвори редакция: ${r.description||expenseCategory(r)}`}>✏️</button>{selectedIsTest&&r._original&&String(r.description||'').startsWith('[P44 TEST] ')?<span className="p46-saved-tag" title="За истинско изтриване отвори редакцията с моливчето">Drive</span>:<button className="ghost p46-local-remove" type="button" onClick={()=>removeTest(r)} title="Премахни само временно · без Google Drive" aria-label="Премахни само временно">✕ <span>временно</span></button>}</span></div>)}
     <small className="muted">⛽ Временните промени на гориво не се записват в Drive. За реална промяна на обикновен разход от Пач 44 отвори ✏️ и използвай изрично означения бутон „в Drive“.</small>
    </section>
    {realChangeResult&&<p className="p45-change-result" role="status">{realChangeResult}</p>}
    {editing&&<form className="quick-demo-form p17-edit" onSubmit={saveEdit}><h4>✏️ Редакция на разход</h4><label>Сума (€)<input type="number" step="0.01" min="0.01" value={editAmount} onChange={e=>setEditAmount(e.target.value)} required/></label><label>Категория<select value={editCategory} onChange={e=>setEditCategory(e.target.value)}>{options.map(c=><option key={c} value={c}>{c}</option>)}</select></label><label>Описание<input value={editDescription} onChange={e=>setEditDescription(e.target.value)}/></label>
     {editingFuel&&<section className="p30-fuel-edit"><strong>⛽ Редакция на зареждане</strong><label>Литри<input type="number" min="0.01" step="any" inputMode="decimal" value={editLiters} onChange={e=>setEditLiters(e.target.value)} required/></label><label>Километраж<input type="number" min={Math.floor(numeric(details?.settings?.start_km))+1} step="1" inputMode="numeric" value={editKm} onChange={e=>setEditKm(e.target.value)} required/></label><label>Вид зареждане<select value={editFuelKind} onChange={e=>setEditFuelKind(e.target.value)}><option value="full">Пълно · до горе</option><option value="partial">Частично</option></select></label><small>Реалният разход между две пълни зареждания се обновява автоматично.</small></section>}
     {realChangeEligible&&<div className="p44-real-write p45-real-change"><strong>☁️ ИСТИНСКА промяна в Google Drive · само Пач 44</strong><small>Работи само при разрешен тестов режим в Render, затворен Streamlit и резервен архив. Следва проверка на CSV и нов архив в Drive. Няма поддръжка за гориво и депозити.</small><label className="p42-confirm"><input type="checkbox" checked={realChangeConfirmed} onChange={e=>setRealChangeConfirmed(e.target.checked)} disabled={realBusy}/> Streamlit е затворен и имам резервно копие</label><div className="p45-action-row"><button type="button" disabled={!realChangeConfirmed||realBusy} onClick={()=>doRealChange('edit')}>💾 Редактирай в Drive</button><button type="button" className="p45-delete-btn" disabled={!realChangeConfirmed||realBusy} onClick={()=>doRealChange('delete')}>🗑️ Изтрий истински от Drive</button></div><small>Изтриването е необратимо от този екран, но създаваме архив преди него. Натискай само веднъж.</small></div>}
     <div className="p17-actions"><button type="submit" className="p46-temporary-save">🧪 Запази само временно · без Drive</button><button type="button" className="ghost" onClick={()=>setEditing(null)}>Отказ</button></div></form>}
   </>}
  </>}
 </div></div>;
}


// Пач 21: изцяло локален тест на настройките и приключването; без API записи.
// Safe missed fuel entry belongs to the car settings, not ordinary expenses.
function SettingsMissedFuelSave({onPreflight,onSave,onSaved,disabled=false}){
 const [liters,setLiters]=useState('');
 const [hasPrice,setHasPrice]=useState(false);
 const [amount,setAmount]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const parse=v=>Number(String(v).trim().replace(',','.'));
 const valid=v=>/^\d+(?:[.,]\d{1,2})?$/.test(String(v).trim());
 const ok=valid(liters)&&parse(liters)>0&&parse(liters)<=500&&(!hasPrice||(valid(amount)&&parse(amount)>0&&parse(amount)<=10000));
 async function save(e){
  e.preventDefault();if(!ok||busy||disabled)return;
  setBusy(true);setMessage('');
  try{
   const check=await onPreflight();
   if(!check?.can_write||!check?.drive_matches_local||!check?.sha256)throw Error('Данните в Google Drive не са потвърдени или записът е заключен.');
   const request_id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
   const response=await onSave({liters:parse(liters),amount:hasPrice?parse(amount):0,expected_sha256:check.sha256,request_id});
   if(!response?.ok)throw Error('Сървърът не потвърди записа.');
   setLiters('');setHasPrice(false);setAmount('');
   setMessage('✅ Записано и проверено в Google Drive. '+(response.already_saved?'Без дублиране.':''));
   await onSaved?.();
  }catch(err){setMessage('⚠️ '+String(err.message||err)+' Провери данните, преди да повтаряш.');}
  finally{setBusy(false)}
 }
 return <form onSubmit={save} className="p22-form">
  <p className="muted">Реален запис за това пътуване. Забравените литри се добавят само веднъж, без километраж.</p>
  <label>Пропуснато гориво (литри)<input type="text" inputMode="decimal" placeholder="Напр. 15,5" value={liters} onChange={e=>setLiters(e.target.value)} disabled={disabled||busy}/></label>
  <label className="p22-check"><input type="checkbox" checked={hasPrice} onChange={e=>setHasPrice(e.target.checked)} disabled={disabled||busy}/> 💵 Помня и платената сума?</label>
  {hasPrice&&<label>Платена сума (€)<input type="text" inputMode="decimal" placeholder="Напр. 20,00" value={amount} onChange={e=>setAmount(e.target.value)} disabled={disabled||busy}/></label>}
  <button type="submit" disabled={!ok||busy||disabled}>{busy?'⏳ Записвам…':'💾 Запиши пропуснатото гориво'}</button>
  {message&&<p role="status" className={message.startsWith('⚠️')?'error':'muted'}>{message}</p>}
 </form>;
}

function TripManagementPreview({trips,onClose,loadTrip,initialTripId,defaultPanel='basic',expenseDrafts={},onUpdateDraft,onFuelPreflight,onMissedFuelSave,onSaved,onFinishPreflight,onFinishSave,onBasicPreflight,onBasicSave,onCategoryPreflight,onCategorySave,onLegacyAudit,onLegacyActivate,reactOwned=false}) {
 const blank=()=>({name:'',startDate:'',endDate:'',car:true,trackFuel:'Да',startKm:'',endKm:'',manualFuel:'',finished:false});
 const [source,setSource]=useState(initialTripId||'__new');
 const [legacyAudit,setLegacyAudit]=useState(null),[legacyAuditBusy,setLegacyAuditBusy]=useState(false);
 const [adoptBusy,setAdoptBusy]=useState(false),[adoptMessage,setAdoptMessage]=useState('');
 async function adoptLegacy(){if(!legacyAudit?.settings_synced||legacyAudit?.finished||adoptBusy)return;setAdoptBusy(true);setAdoptMessage('');try{await onLegacyActivate(source,{expected_settings_sha256:legacyAudit.settings_sha256,confirmation:'РАЗРЕШИ REACT'});setAdoptMessage('✅ Миграцията е потвърдена и архивирана. Затвори настройките и обнови пътуването. Не редактирай едновременно в Streamlit.');await onSaved?.()}catch(e){setAdoptMessage('⚠️ '+String(e.message||e))}finally{setAdoptBusy(false)}}
 async function auditLegacy(){if(!onLegacyAudit||source==='__new')return;setLegacyAuditBusy(true);setLegacyAudit(null);try{setLegacyAudit(await onLegacyAudit(source))}catch(e){setLegacyAudit({message:'⚠️ '+String(e.message||e)})}finally{setLegacyAuditBusy(false)}}
 const [panel,setPanel]=useState(defaultPanel);
 const [newCategory,setNewCategory]=useState(''),[categoryProof,setCategoryProof]=useState(null),[categoryBusy,setCategoryBusy]=useState(false),[categoryMessage,setCategoryMessage]=useState('');
 async function loadCategoryProof(){setCategoryBusy(true);try{setCategoryProof(await onCategoryPreflight())}catch(e){setCategoryMessage('⚠️ '+String(e.message||e))}finally{setCategoryBusy(false)}}
 async function addTripCategory(){if(!newCategory.trim()||categoryBusy)return;setCategoryBusy(true);setCategoryMessage('');try{const proof=await onCategoryPreflight();if(!proof.can_write||!proof.files?.budgets?.sha256)throw Error('Drive не е синхронизиран.');await onCategorySave({operation:'category-add',category:newCategory.trim(),expected_sha256:proof.files.budgets.sha256,confirmation:'ЗАПИШИ САМО ТЕСТОВИ ФИНАНСИ'});setNewCategory('');setCategoryProof(await onCategoryPreflight());setCategoryMessage('✅ Категорията е запазена към това пътуване.');await onSaved?.()}catch(e){setCategoryMessage('⚠️ '+String(e.message||e))}finally{setCategoryBusy(false)}}
 const [form,setForm]=useState(blank);
 const [initial,setInitial]=useState(blank);
 const [confirmed,setConfirmed]=useState(false);
 const [notice,setNotice]=useState('');
 const [finishBusy,setFinishBusy]=useState(false);
 const [basicBusy,setBasicBusy]=useState(false);
 // Локален тест: [ПРОПУСНАТО ГОРИВО] с цена се отчита чрез manual_fuel;
 // [ГОРИВО БЕЗ СТОЙНОСТ] се отчита чрез реда liters — никога и по двата начина.
 const [newTripManualEntries,setNewTripManualEntries]=useState([]);
 // Same draft as quick expenses. Shared across closing/reopening settings for existing trips.
 const isManualRow=r=>r._manualFromSettings===true;
 const manualEntries=source==='__new'?newTripManualEntries:(expenseDrafts[source]?.newRows||[]).filter(isManualRow).map(r=>({id:r._key,liters:r._manualLiters,amount:r.amount,hasPrice:r._manualFuelDelta>0,description:r.description,storedLiters:r.liters,manualFuelDelta:r._manualFuelDelta}));
 const setManualEntries=updater=>{
  if(source==='__new'){setNewTripManualEntries(updater);return}
  if(!onUpdateDraft)return;
  onUpdateDraft(source,'newRows',previous=>{
   const prev=previous||[];
   const current=prev.filter(isManualRow).map(r=>({id:r._key,liters:r._manualLiters,amount:r.amount,hasPrice:r._manualFuelDelta>0,description:r.description,storedLiters:r.liters,manualFuelDelta:r._manualFuelDelta}));
   const next=typeof updater==='function'?updater(current):updater;
   return prev.filter(r=>!isManualRow(r)).concat(next.map(e=>({
    _key:e.id,_manualFromSettings:true,_manualLiters:e.liters,_manualFuelDelta:e.manualFuelDelta,
    type:'expense',category:'Транспорт',description:e.description,amount:e.amount,liters:e.storedLiters,current_km:0,date:new Date().toLocaleDateString('bg-BG'),_original:false
   })));
  });
 };
 const [manualLiters,setManualLiters]=useState('');
 const [manualHasPrice,setManualHasPrice]=useState(false);
 const [manualAmount,setManualAmount]=useState('');
 const [sourceDetail,setSourceDetail]=useState(null);
 const [detailBusy,setDetailBusy]=useState(false);
 const [detailError,setDetailError]=useState('');
 useEffect(()=>{
  let alive=true;
  setSourceDetail(null);setDetailError('');
  if(source==='__new')return ()=>{alive=false};
  setDetailBusy(true);
  loadTrip(source).then(data=>{if(alive)setSourceDetail(data)}).catch(e=>{if(alive)setDetailError(String(e.message||e))}).finally(()=>{if(alive)setDetailBusy(false)});
  return ()=>{alive=false};
 },[source]);

 const resetManual=()=>{if(source==='__new')setNewTripManualEntries([]);setManualLiters('');setManualHasPrice(false);setManualAmount('')};
 const patch=(key,value)=>{setForm(f=>({...f,[key]:value}));setConfirmed(false);setNotice('')};
 const toISO=value=>{const m=String(value||'').match(/^(\d\d)\.(\d\d)\.(\d{4})$/);return m?`${m[3]}-${m[2]}-${m[1]}`:''};
 const dateBG=value=>value?value.split('-').reverse().join('.'):'';
 const load=(id)=>{setSource(id);let next;if(id==='__new'){next=blank()}else{const tr=trips.find(t=>t.id===id)||{};const s=tr.settings||{};next={name:tr.name||tr.id||'',startDate:toISO(s.start_date),endDate:toISO(s.end_date),car:String(s.car_trip||'').toLowerCase()==='да',trackFuel:String(s.track_fuel||'Добави впоследствие'),startKm:String(Number(s.start_km||0)||''),endKm:String(Number(s.end_km||0)||''),manualFuel:String(Number(s.manual_fuel||0)||''),finished:String(s.trip_finished||'').toLowerCase()==='да'||Number(s.end_km||0)>0}}setForm(next);setInitial({...next});setConfirmed(false);setNotice('');resetManual()};
 useEffect(()=>{if(initialTripId)load(initialTripId)},[initialTripId]);
 const startKm=Number(form.startKm),endKm=Number(form.endKm),kmValid=Number.isFinite(startKm)&&Number.isFinite(endKm)&&endKm>=startKm&&String(form.endKm).trim()!=='';
 const dateValid=!(form.startDate&&form.endDate&&form.endDate<form.startDate);
 const carReady=!form.car||String(form.startKm).trim()!==''&&startKm>=0;
 const finishReady=form.name.trim()&&dateValid&&carReady&&(!form.car||(kmValid&&endKm>startKm));
 const totalKm=kmValid?endKm-startKm:null;
 const manualValid=manualLiters.trim()!==''&&Number.isFinite(Number(manualLiters))&&Number(manualLiters)>0&&(!manualHasPrice||(manualAmount.trim()!==''&&Number.isFinite(Number(manualAmount))&&Number(manualAmount)>0));
 const manualAddedLiters=manualEntries.reduce((v,e)=>v+e.liters,0);
 const manualAddedCost=manualEntries.reduce((v,e)=>v+e.amount,0);
 const manualBaseKnown=Number(form.manualFuel)||0;
 const manualPaidLiters=manualEntries.filter(e=>e.hasPrice).reduce((v,e)=>v+e.liters,0);
 const manualNoCostLiters=manualEntries.filter(e=>!e.hasPrice).reduce((v,e)=>v+e.liters,0);
 // Същата база като Streamlit: всички записани liters + manual_fuel.
 // Пропуснато гориво С цена се записва със storedLiters=0 и manualFuelDelta=литрите;
 // без цена — със storedLiters=литрите и manualFuelDelta=0. Всяко количество участва точно веднъж.
 const oldExpenses=source==='__new'?[]:applyExpenseDraft(sourceDetail?.expenses||[],{
  ...(expenseDrafts[source]||blankExpenseDraft()),
  newRows:(expenseDrafts[source]?.newRows||[]).filter(r=>!r._manualFromSettings)
 });
 const num=x=>{const n=Number(x);return Number.isFinite(n)?n:0};
 const oldStoredLiters=oldExpenses.reduce((sum,r)=>sum+num(r.liters),0);
 const oldManualLiters=num(sourceDetail?.settings?.manual_fuel??manualBaseKnown);
 const oldTotalLiters=oldStoredLiters+oldManualLiters;
 const extraStoredLiters=manualEntries.reduce((sum,r)=>sum+r.storedLiters,0);
 const extraManualLiters=manualEntries.reduce((sum,r)=>sum+r.manualFuelDelta,0);
 const previewLiters=oldTotalLiters+extraStoredLiters+extraManualLiters;
 const oldMaxKm=Math.max(0,...oldExpenses.map(r=>num(r.current_km)));
 const existingFinish=num(sourceDetail?.settings?.end_km);
 // Крайният километраж се използва само при пробно приключване; дотогава — последният реален запис.
 const canUseTrialEnd=form.finished&&kmValid;
 const previewKm=canUseTrialEnd?endKm:(existingFinish>startKm?existingFinish:oldMaxKm);
 const previewDistance=Math.max(0,previewKm-startKm);
 const meanBefore=previewDistance>0&&oldTotalLiters>0?oldTotalLiters/previewDistance*100:null;
 const meanAfter=previewDistance>0&&previewLiters>0?previewLiters/previewDistance*100:null;
 const fullRows=oldExpenses.filter(r=>r.category==='Транспорт'&&num(r.current_km)>startKm&&/ПЪЛЕН|ПЪЛНО/i.test(String(r.description||'')));
 const lastFullDesc=String(fullRows.at(-1)?.description||'');
 const stageMatch=lastFullDesc.match(/(?:Реален разход:|Разход:)\s*([0-9]+(?:[.,][0-9]+)?)/i);
 const realStage=stageMatch?Number(stageMatch[1].replace(',','.')):null;
 const fuelFmt=v=>v===null?'—':`${v.toLocaleString('bg-BG',{minimumFractionDigits:1,maximumFractionDigits:1})} л/100 км`;

 function addManual(e){e.preventDefault();if(!manualValid||form.finished)return;
  const liters=Number(manualLiters),amount=manualHasPrice?Number(manualAmount):0;
  setManualEntries(prev=>[...prev,{id:`m-${prev.length}-${Date.now()}`,liters,amount,hasPrice:manualHasPrice,
   description:manualHasPrice?`[ПРОПУСНАТО ГОРИВО] Добавени ${liters.toFixed(1)} литра`:`[ГОРИВО БЕЗ СТОЙНОСТ] Добавени ${liters.toFixed(1)} литра`,
   storedLiters:manualHasPrice?0:liters,manualFuelDelta:manualHasPrice?liters:0}]);
  setManualLiters('');setManualHasPrice(false);setManualAmount('');setNotice('Добавено само за проба. Google Drive не е променян.');
 }

 async function saveBasic(){
  if(!reactOwned||source!==initialTripId||form.finished||basicBusy||!dateValid||!form.startDate||!form.endDate)return;
  setBasicBusy(true);setNotice('');
  try{
   const check=await onBasicPreflight();
   if(!check?.can_write||!check?.sha256)throw Error('Настройките не са готови за запис. Обнови приложението.');
   // Prevent stale form from overwriting someone else's edits, even when preflight is fresh.
   if(check.start_date!==dateBG(initial.startDate)||check.end_date!==dateBG(initial.endDate)||check.track_fuel!==initial.trackFuel)
    throw Error('Настройките са променени на друго устройство. Обнови приложението.');
   const saved=await onBasicSave({start_date:dateBG(form.startDate),end_date:dateBG(form.endDate),track_fuel:form.trackFuel,expected_sha256:check.sha256});
   if(!saved?.ok)throw Error('Записът не е потвърден.');
   setInitial({...form});setNotice('✅ Основните настройки са записани и проверени в Google Drive.');
   await onSaved?.();
  }catch(error){setNotice('⚠️ '+String(error.message||error)+' Провери настройките преди повторен опит.');}
  finally{setBasicBusy(false)}
 }
 async function finish(){
  if(!finishReady||finishBusy)return;
  if(!reactOwned||source!==initialTripId){setForm(f=>({...f,finished:true}));setConfirmed(true);setNotice('Пробно приключване — НЕ е записано в Google Drive.');return;}
  if(!onFinishPreflight||!onFinishSave)return;
  setFinishBusy(true);setNotice('');
  try{
   const check=await onFinishPreflight();
   if(!check?.can_write||!check?.drive_matches_local||!check.sha256)throw Error('Пътуването е заключено или данните са променени.');
   if(check.car_trip!==form.car||Number(check.start_km)!==startKm)throw Error('Настройките в Drive се различават от показаните. Обнови екрана.');
   if(!window.confirm(`Окончателно приключване на ${form.name}\n${form.car?'Краен километраж: '+endKm+' км':'Без автомобил'}\nСлед това пътуването ще бъде заключено. Продължаваме?`))return;
   const result=await onFinishSave({end_km:form.car?endKm:0,expected_sha256:check.sha256});
   if(!result?.ok)throw Error('Сървърът не потвърди записа.');
   setForm(f=>({...f,finished:true}));setConfirmed(true);
   setNotice('✅ Записано и проверено в Google Drive. Пътуването е заключено.');
   await onSaved?.();
  }catch(error){setNotice('⚠️ '+String(error.message||error)+' Провери статуса преди повторен опит.');}
  finally{setFinishBusy(false)}
 }
 return <div className="overlay" onClick={onClose}><div className="dialog p21-dialog" role="dialog" aria-modal="true" aria-label="Управление на пътувания — тест" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>✈️ Управление на пътуването</h3><button type="button" className="ghost" onClick={onClose} aria-label="Затвори">✕</button></div><button className="p26-return" type="button" onClick={onClose}>{initialTripId?"← Назад към пътуването":"← Назад към началото"}</button>
  <p className="p26-modal-safe">Редакцията на дати и проследяване на горивото се записва за активни React пътувания. Името, типът и началният километраж остават защитени.</p>
  <div className="p25-tabs" role="tablist" aria-label="Управление на пътуване">
   {[['basic','⚙️ Основни'],['categories','🏷️ Категории'],['fuel','⛽ Пропуснато гориво'],['finish','🏁 Приключване']].map(([key,label])=><button type="button" key={key} role="tab" aria-selected={panel===key} className={panel===key?'p25-selected':''} onClick={()=>setPanel(key)}>{label}</button>)}
  </div>
  <label>Пътуване<select value={source} onChange={e=>load(e.target.value)}><option value="__new">➕ Ново пътуване</option>{trips.map(t=><option key={t.id} value={t.id}>{t.name||t.id}</option>)}</select></label>
  {panel==='basic'&&<><div className="p21-grid"><label>Дестинация<input value={form.name} readOnly title="Преименуването ще бъде отделна защитена операция"/></label><label>Тип пътуване<select value={form.car?'car':'other'} disabled><option value="car">🚗 С автомобил</option><option value="other">✈️ Без автомобил</option></select></label><label>От дата<input type="date" value={form.startDate} onChange={e=>patch('startDate',e.target.value)} disabled={!reactOwned||source!==initialTripId||form.finished}/></label><label>До дата<input type="date" value={form.endDate} onChange={e=>patch('endDate',e.target.value)} disabled={!reactOwned||source!==initialTripId||form.finished}/></label></div>
  {!dateValid&&<p className="p21-warning">Крайната дата трябва да е след началната.</p>}
  {form.car&&<section className="p21-section"><h4>🚗 Настройки на автомобила</h4><div className="p21-grid"><label>Начален километраж<input type="number" value={form.startKm} readOnly title="Началният километраж е защитен"/></label><label>Проследяване на горивото<select value={form.trackFuel} onChange={e=>patch('trackFuel',e.target.value)} disabled={!reactOwned||source!==initialTripId||form.finished}><option>Да</option><option>Не</option><option>Добави впоследствие</option></select></label></div></section>}
  {reactOwned&&source===initialTripId&&!form.finished&&<div className="p21-actions"><button type="button" disabled={basicBusy||!dateValid||!form.startDate||!form.endDate||(form.startDate===initial.startDate&&form.endDate===initial.endDate&&form.trackFuel===initial.trackFuel)} onClick={saveBasic}>{basicBusy?'Записвам…':'💾 Запази настройките в Google Drive'}</button></div>}
  {!reactOwned&&source!=="__new"&&<div className="p21-section"><p className="muted">Старите пътувания са само за преглед. Записът остава заключен, докато не мине проверка за съвместимост.</p><button type="button" className="ghost" disabled={legacyAuditBusy} onClick={auditLegacy}>{legacyAuditBusy?'Проверявам…':'🔎 Провери съвместимостта'}</button>{legacyAudit&&<div role="status" className="muted"><p>{legacyAudit.message}</p>{legacyAudit.trip_id&&<><p>Данните от Drive: {legacyAudit.settings_synced?'съвпадат':'нужда от обновяване'} · {legacyAudit.finished?'Приключено':'Неприключено'}</p><p>Разходи: {legacyAudit.rows?.expenses??0} · Бюджети: {legacyAudit.rows?.budgets??0} · Задачи: {legacyAudit.rows?.tasks??0} · Маршрут: {legacyAudit.rows?.points??0}</p><p>Проверката не променя нищо.</p>{legacyAudit.settings_synced&&!legacyAudit.finished&&!legacyAudit.react_owned&&<div className="p21-section"><p className="muted">⚠️ След миграция редактирай това пътуване само от React. Старият Streamlit няма обща защита срещу едновременен запис.</p><button type="button" disabled={adoptBusy} onClick={adoptLegacy}>{adoptBusy?'Архивирам…':'🔓 Разреши редактиране в React'}</button></div>}{adoptMessage&&<p role="status">{adoptMessage}</p>}</>}</div>}</div>}
  {notice&&<p role="status" className="muted">{notice}</p>}
  </>}
  {panel==='categories'&&<section className="p21-section"><h4>🏷️ Категории на пътуването</h4><p className="muted">Основните категории остават. Тук можеш да добавяш лични категории само за избраното пътуване.</p>{reactOwned&&source===initialTripId&&!form.finished? <><button type="button" className="ghost" onClick={loadCategoryProof} disabled={categoryBusy}>Покажи категориите</button>{categoryProof&&<p className="muted">{[...new Set(['Храна и напитки','Транспорт','Други','Нощувки/Хотел',...(categoryProof.budgets||[]).filter(b=>b.category!=='__GLOBAL__').map(b=>b.category)])].join(' · ')}</p>}<label>Нова категория<input maxLength={50} value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Например Ски карти"/></label><button type="button" disabled={categoryBusy||!newCategory.trim()} onClick={addTripCategory}>➕ Добави категория</button></>:<p className="muted">Добавянето е налично само за активно пътуване, създадено в React.</p>}{categoryMessage&&<p role="status">{categoryMessage}</p>}</section>}
  {panel==='fuel'&&form.car&&<section className="p21-section p22-manual"><div className="p31-manual-head"><span className="p31-manual-icon">⛽</span><div><h4>Пропуснато гориво</h4><small>Само забравени литри или зареждания</small></div></div>
   {reactOwned&&source===initialTripId?<SettingsMissedFuelSave key={source} onPreflight={onFuelPreflight} onSave={onMissedFuelSave} onSaved={onSaved} disabled={form.finished||detailBusy}/>:<form onSubmit={addManual} className="p22-form">
    <label>Пропуснато гориво (литри)<input type="number" step="0.01" min="0.01" placeholder="Напр. 25" value={manualLiters} onChange={e=>setManualLiters(e.target.value)} disabled={form.finished}/></label>
    {manualLiters!==''&&Number(manualLiters)>0&&<label className="p22-check"><input type="checkbox" checked={manualHasPrice} onChange={e=>setManualHasPrice(e.target.checked)} disabled={form.finished}/> 💵 Помня и платената сума?</label>}
    {manualHasPrice&&<label>Платена сума (€)<input type="number" step="0.01" min="0.01" placeholder="Напр. 42" value={manualAmount} onChange={e=>setManualAmount(e.target.value)} disabled={form.finished}/></label>}
    <p className="muted p31-compact-note">{manualHasPrice?'При добавяне: сумата ще участва в пробните транспортни разходи; литрите се броят само веднъж.':'При добавяне: ще се отчетат само литрите, без паричен разход.'}</p>
    <button type="submit" disabled={!manualValid||form.finished}>➕ Добави литрите</button>
   </form>}
   {!reactOwned&&<div className="p22-stats p31-manual-stats"><div><small>Добавени литри</small><strong>{manualAddedLiters.toLocaleString('bg-BG')} л</strong></div><div><small>Известни разходи</small><strong>{money(manualAddedCost)}</strong></div></div>}
   {!reactOwned&&<details className="p31-fuel-details"><summary>📊 Проверка на изчисленията</summary><section className="p23-consumption-preview" aria-label="Пробна проверка на средния разход">
    <h4>📈 Влияние върху средния разход</h4>
    <p className="muted">Използваме реално записаните литри от избраното пътуване плюс новите пробни количества. Няма двойно броене и няма запис в Drive.</p>
    {detailBusy?<p className="muted">Четем записаните зареждания…</p>:detailError?<p className="p21-warning">Не успях да прочета историята: {detailError}. Изчисление не се показва.</p>:<>
     <div className="p23-stats-grid">
      <div><small>Записани литри (преди)</small><strong>{oldTotalLiters.toLocaleString('bg-BG',{maximumFractionDigits:2})} л</strong></div>
      <div><small>Пробно добавени</small><strong>+{(extraStoredLiters+extraManualLiters).toLocaleString('bg-BG',{maximumFractionDigits:2})} л</strong></div>
      <div><small>Общо за ориентира</small><strong>{previewLiters.toLocaleString('bg-BG',{maximumFractionDigits:2})} л</strong></div>
      <div><small>Пробег</small><strong>{previewDistance>0?`${previewDistance.toLocaleString('bg-BG')} км`:'Неизвестен'}</strong></div>
     </div>
     <div className="p23-consumption-grid">
      <div><small>Среден · преди</small><strong>{fuelFmt(meanBefore)}</strong></div>
      <div><small>Среден · след пробата</small><strong>{fuelFmt(meanAfter)}</strong></div>
      <div><small>Реален · последен етап</small><strong>{fuelFmt(realStage)}</strong><em>Не се променя от ръчните литри</em></div>
     </div>
     {previewDistance<=0&&<p className="muted">За средния разход са нужни изминати километри. При ново пътуване те ще станат известни от зарежданията или при приключване.</p>}
     {source==='__new'&&<p className="muted">Ново пътуване: няма стари зареждания — виждаш само новите пробни количества.</p>}
    </>}
   </section>
   <p className="muted">Контрол срещу двойно броене: с известна сума — {manualPaidLiters.toLocaleString('bg-BG')} л към ръчното гориво; без сума — {manualNoCostLiters.toLocaleString('bg-BG')} л в отделни пробни записи. Вече съществуващи записи без цена не се включват в този тестов сбор, ако не са заредени тук.</p>
</details>}
   {!reactOwned&&manualEntries.length>0&&<><div className="p22-entry-list">{manualEntries.map(entry=><div key={entry.id} className="p22-entry"><span><strong>{entry.hasPrice?'💵 С известна сума':'📝 Само литри'}</strong><small>{entry.liters.toLocaleString('bg-BG')} л · {entry.description}</small></span><b>{entry.hasPrice?money(entry.amount):'Без цена'}</b><button type="button" className="ghost" title="Премахни пробния запис" onClick={()=>setManualEntries(rows=>rows.filter(r=>r.id!==entry.id))}>✕</button></div>)}</div><button type="button" className="ghost" onClick={resetManual}>🗑️ Изчисти само пробното ръчно гориво</button></>}
  </section>}
  {panel==='fuel'&&!form.car&&<p className="p21-warning">За ръчно гориво първо избери „С автомобил“ в „Основни“.</p>}
  {panel==='finish'&&<section className="p21-section"><h4>🏁 Приключване на пътуването</h4>{form.car&&<label>Краен километраж — въвежда се едва при приключване<input type="number" min="0" step="1" value={form.endKm} onChange={e=>patch('endKm',e.target.value)} placeholder="Напр. 100950"/></label>}<div className="p21-grid"><div className="p21-number"><small>Начален километраж</small><strong>{form.car&&form.startKm!==''?startKm.toLocaleString('bg-BG')+' км':'—'}</strong></div><div className="p21-number"><small>Краен километраж</small><strong>{form.car&&form.endKm!==''?endKm.toLocaleString('bg-BG')+' км':'—'}</strong></div><div className="p21-number p21-wide"><small>Общ пробег</small><strong>{form.car&&totalKm!==null?totalKm.toLocaleString('bg-BG')+' км':form.car?'Въведи валидни километри':'Без автомобил'}</strong></div></div>
   {form.car&&form.endKm!==''&&!kmValid&&<p className="p21-warning">Крайните километри не могат да са по-малко от началните.</p>}
   <div className="p21-actions"><button type="button" disabled={!finishReady||finishBusy||form.finished} onClick={finish}>{finishBusy?'⏳ Записвам…':reactOwned&&source===initialTripId?'🔒 Приключи в Google Drive':'🏁 Приключи пробно'}</button><button type="button" className="ghost" onClick={()=>{setForm({...initial});setConfirmed(false);setNotice('Пробните промени са върнати.');resetManual()}}>↶ Възстанови</button></div>
   {(confirmed||form.finished)&&<p className="p21-success">✅ {confirmed?(reactOwned&&source===initialTripId?'Приключено':'Приключено пробно'):'Пътуването е отбелязано като приключено в оригиналните настройки'}. {form.car&&totalKm!==null?`Пробег: ${totalKm.toLocaleString('bg-BG')} км.`:''}</p>}{notice&&<p className="muted">{notice}</p>}
  </section>}
  
 </div></div>
}

// Patch 38 — display-only latest activity card and original Streamlit comparison modes.
function LatestActivityCard({activity}){
 if(!activity)return null;
 const category=String(activity.category||'Действие');
 const title=String(activity.description||category);
 const expenseCategory=activity.dataset==='expenses'?String(activity.expense_category||'').trim():'';
 const leading=activity.dataset==='expenses'&&activity.action==='deleted'?'Изтрит разход':expenseCategory||activity.action_label||'Действие';
 const icon=activity.dataset==='expenses'?'💳':activity.dataset==='tasks'?'☑️':activity.dataset==='points'?'📍':activity.dataset==='budgets'?'📊':'✎';
 const when=activity.happened_at?new Date(activity.happened_at):null;
 const whenText=when&&!Number.isNaN(when.getTime())?when.toLocaleString('bg-BG',{dateStyle:'short',timeStyle:'short'}):'';
 const amount=activity.amount===null||activity.amount===undefined?null:Number(activity.amount);
 return <section className="p38-latest" aria-label="Последна активност">
  <div className="p38-latest-top"><span>◷ ПОСЛЕДНА АКТИВНОСТ</span><span className="p38-latest-pill">{category}</span></div>
  <div className="p38-latest-main"><span className="p38-latest-icon">{icon}</span><div className="p38-latest-text"><strong>{leading} · {title}</strong><small>{activity.trip||'Пътуване'}{whenText?' · '+whenText:''}</small></div>{amount!==null&&Number.isFinite(amount)&&<b>{money(amount)}</b>}</div>
 </section>
}
const compareOptions=[['Общо','€'],['€ / ден','€/ден'],['Цена / км','€/км'],['Км','км'],['Гориво','€'],['л / 100 км','л/100 км'],['Хотел','€'],['Други','€']];
const compareHelp={'Общо':'Всички отчетени разходи за пътуването.','€ / ден':'Общо разходи, разделени на календарните дни, включително първия и последния.','Цена / км':'Обща стойност за един изминат километър.','Км':'Пробег от началния до крайния или последно записания километраж.','Гориво':'Платена сума за гориво.','л / 100 км':'Отчетени литри за целия пробег, не реален разход между две пълни зареждания.','Хотел':'Хотели и депозити.','Други':'Разходите в категория „Други“.'};
function comparisonMetrics(trip,detail,draft){
 const rows=applyExpenseDraft(detail?.expenses||[],draft),s=detail?.settings||trip.settings||{};
 const num=x=>{const v=Number(x);return Number.isFinite(v)?v:0};
 const payments=rows.filter(r=>['expense','deposit'].includes(String(r.type)));
 const total=payments.reduce((a,r)=>a+num(r.amount),0);
 const hotel=payments.filter(r=>paymentCategory(r)==='Нощувки/Хотел').reduce((a,r)=>a+num(r.amount),0);
 const other=payments.filter(r=>r.category==='Други').reduce((a,r)=>a+num(r.amount),0);
 const fuel=payments.filter(r=>r.category==='Транспорт'&&(num(r.liters)>0||/газ|гориво|зареждане|бензин|дизел/i.test(String(r.description||''))));
 const fuelCost=fuel.reduce((a,r)=>a+num(r.amount),0),fuelLiters=fuel.reduce((a,r)=>a+num(r.liters),0);
 const startKm=num(s.start_km),endKm=num(s.end_km),lastKm=Math.max(0,...payments.filter(r=>r.type==='expense').map(r=>num(r.current_km)));
 const effectiveEnd=endKm>0?endKm:lastKm,km=effectiveEnd>startKm?effectiveEnd-startKm:0;
 const sd=asDate(s.start_date),ed=asDate(s.end_date);
 const days=sd&&ed?Math.max(1,Math.round((Date.UTC(ed.getFullYear(),ed.getMonth(),ed.getDate())-Date.UTC(sd.getFullYear(),sd.getMonth(),sd.getDate()))/86400000)+1):1;
 return {id:trip.id,name:trip.name||trip.id,'Общо':total,'€ / ден':total/days,'Цена / км':km?total/km:null,'Км':km,'Гориво':fuelCost,'л / 100 км':km&&fuelLiters?fuelLiters/km*100:null,'Хотел':hotel,'Други':other};
}
function TripComparison({trips,loadTrip,expenseDrafts,onClose}){
 const [mode,setMode]=useState('all'),[metric,setMetric]=useState('Общо'),[items,setItems]=useState([]),[busy,setBusy]=useState(true),[failure,setFailure]=useState('');
 const [a,setA]=useState(''),[b,setB]=useState('');
 useEffect(()=>{let cancelled=false;async function go(){setBusy(true);setFailure('');try{
  const result=[];let errors=0;
  for(let i=0;i<trips.length;i+=4){const batch=await Promise.allSettled(trips.slice(i,i+4).map(t=>loadTrip(t.id)));
   if(cancelled)return;
   batch.forEach((out,j)=>{if(out.status==='fulfilled')result.push(comparisonMetrics(trips[i+j],out.value,expenseDrafts[trips[i+j].id]));else errors++});
  }
  if(!cancelled){setItems(result);setA(result[0]?.id||'');setB(result[1]?.id||'');if(errors)setFailure(`${errors} пътувания не можаха да бъдат заредени и не участват в сравнението.`)}
 }catch(e){if(!cancelled)setFailure(String(e.message))}finally{if(!cancelled)setBusy(false)}}go();return()=>{cancelled=true};},[trips,loadTrip,expenseDrafts]);
 const unit=compareOptions.find(x=>x[0]===metric)?.[1]||'';
 const valid=items.filter(x=>x[metric]!==null&&Number.isFinite(x[metric]));
 const sorted=[...valid].sort((x,y)=>metric==='Км'?y[metric]-x[metric]:x[metric]-y[metric]);
 const selected=mode==='pair'?items.filter(x=>x.id===a||x.id===b).sort((x,y)=>(x.id===a?-1:1)):sorted;
 const max=Math.max(1,...selected.map(x=>x[metric]||0));
 const fmt=v=>v===null||!Number.isFinite(v)?'Няма данни':Number(v).toLocaleString('bg-BG',{maximumFractionDigits:2});
 const winner=mode==='pair'&&selected.length===2&&selected.every(x=>x[metric]!==null)?selected[0][metric]===selected[1][metric]?'Равен резултат':metric==='Км'?(selected[0][metric]>selected[1][metric]?selected[0].name:selected[1].name):(selected[0][metric]<selected[1][metric]?selected[0].name:selected[1].name):null;
 return <section className="p38-comparison"><div className="p38-comparison-head"><div><small>PIXELAPP · АНАЛИЗ</small><h2>📊 Сравнение</h2></div><button className="ghost" onClick={onClose}>✕ Затвори</button></div>
  <div className="p38-toggle"><button className={mode==='all'?'active':''} onClick={()=>setMode('all')}>Всички пътувания</button><button className={mode==='pair'?'active':''} onClick={()=>setMode('pair')}>Две пътувания</button></div>
  <label className="p38-metric">Показател<select value={metric} onChange={e=>setMetric(e.target.value)}>{compareOptions.map(([label])=><option key={label}>{label}</option>)}</select></label>
  <p className="p38-hint">ⓘ {compareHelp[metric]}</p>
  {mode==='pair'&&<div className="p38-pair"><label>Пътуване 1<select value={a} onChange={e=>{setA(e.target.value);if(e.target.value===b)setB(items.find(x=>x.id!==e.target.value)?.id||'')}}>{items.map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label><label>Пътуване 2<select value={b} onChange={e=>setB(e.target.value)}>{items.filter(x=>x.id!==a).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div>}
  {busy?<p className="p38-hint">Зареждам данните за сравнение…</p>:<>{failure&&<p className="p38-warning">{failure}</p>}{items.length===0?<p className="p38-hint">Няма данни за сравнение.</p>:mode==='pair'&&items.length<2?<p className="p38-hint">Нужни са поне две пътувания.</p>:<>
  <div className="p38-compare-bars">{selected.map(x=><div key={x.id} className="p38-compare-row"><div className="p38-compare-row-head"><span>{x.name}</span><strong>{fmt(x[metric])}{x[metric]!==null?' '+unit:''}</strong></div><div className="p38-compare-track"><span style={{width:`${Math.max(0,(x[metric]||0)/max*100)}%`}}/></div></div>)}</div>
  {mode==='pair'?<div className="p38-compare-result">🏆 {winner||'Няма достатъчно данни за победител'}</div>:sorted.length>0?<div className="p38-compare-result"><div>🏆 {metric==='Км'?'Най-голям пробег':'Най-ниска стойност'}: <b>{metric==='Км'?[...sorted].sort((x,y)=>y[metric]-x[metric])[0].name:[...sorted].sort((x,y)=>x[metric]-y[metric])[0].name}</b></div><div>📈 Най-висока стойност: <b>{[...sorted].sort((x,y)=>y[metric]-x[metric])[0].name}</b></div></div>:<p className="p38-hint">Няма налични стойности за този показател.</p>}
  </>}</>}
  
 </section>;
}

// Patch 37 — local-only admin overview and the next-trip countdown.
// No POST/PUT/DELETE API call is made by this panel.
function NextTripCountdown({trips}){
 const [today,setToday]=useState(()=>isoDay(new Date()));
 const [pictureFailed,setPictureFailed]=useState(false);
 useEffect(()=>{
  const interval=setInterval(()=>{const n=isoDay(new Date());setToday(old=>old.getTime()===n.getTime()?old:n)},60000);
  return ()=>clearInterval(interval);
 },[]);
 const upcoming=trips.map(trip=>({trip,start:asDate(trip.settings?.start_date)}))
  .filter(x=>x.start&&x.start>=today&&tripState(x.trip)!=='finished')
  .sort((a,b)=>a.start-b.start)[0];
 const cover=upcoming?.trip?.cover_photo_url || upcoming?.trip?.cover_image_url || upcoming?.trip?.photo_url;
 // Only an explicitly supplied HTTPS gallery URL can be used; never guess photos by destination.
 const photoUrl=typeof cover==='string'&&/^https:\/\/[^\s]+$/i.test(cover)?cover:null;
 useEffect(()=>setPictureFailed(false),[photoUrl]);
 if(!upcoming)return null;
 const days=Math.max(0,Math.round((Date.UTC(upcoming.start.getFullYear(),upcoming.start.getMonth(),upcoming.start.getDate())-Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))/86400000));
 const start=upcoming.trip.settings?.start_date||'';
 const end=upcoming.trip.settings?.end_date;
 return <section className={'p40-countdown'+(photoUrl&&!pictureFailed?' p40-countdown-photo':'')} aria-label="Обратен брояч до следващото пътуване">
  {photoUrl&&!pictureFailed&&<img className="p40-countdown-cover" src={photoUrl} alt="" loading="lazy" onError={()=>setPictureFailed(true)}/>}
  <div className="p40-countdown-content">
   <div className="p40-countdown-overline"><span aria-hidden="true">✈</span> СЛЕДВАЩОТО ПРИКЛЮЧЕНИЕ</div>
   <h2>{upcoming.trip.name||'Следващо пътуване'}</h2>
   <p className="p40-countdown-date"><span aria-hidden="true">▦</span> {start}{end&&end!==start?' → '+end:''}</p>
   <div className="p40-countdown-progress" aria-hidden="true"><span/></div>
   <p className="p40-countdown-footnote">{days===0?'Днес потегляме! 🚗✨':days===1?'Утре потегляме! 🚗✨':'Скоро тръгваме! 🚗✨'}</p>
  </div>
  <div className="p40-countdown-ring" aria-label={days===0?'Пътуването започва днес':`${days} дни остават до пътуването`}><strong>{days===0?'ДНЕС':days}</strong><span>{days===0?'Време е за път!':days===1?'ден остава':'дни остават'}</span></div>
 </section>;
}
function NewTripSafetyPreview({onClose,onPreflight,onCreate,onSaved}){
 const [start,setStart]=useState('');const [end,setEnd]=useState('');
 const [car,setCar]=useState(true);const [startKm,setStartKm]=useState('');
 const [proof,setProof]=useState(null);const [busy,setBusy]=useState(false);
 const [confirmed,setConfirmed]=useState(false);const [message,setMessage]=useState('');
 const dayBG=s=>s?`${s.slice(8,10)}.${s.slice(5,7)}.${s.slice(0,4)}`:'';
 const valid=!!start&&!!end&&end>=start&&(!car||startKm.trim()!==''&&Number.isInteger(Number(startKm))&&Number(startKm)>=0);
 async function check(){setProof(null);setConfirmed(false);setBusy(true);setMessage('');try{const p=await onPreflight();setProof(p);if(!p.drive_matches_local)setMessage('⚠️ Настройките в Render и Google Drive се различават. Записът остава забранен.');else if(p.already_exists)setMessage('ℹ️ Тестовото пътуване вече съществува. Няма да го създаваме повторно.');else if(!p.armed)setMessage('🔒 API е готов, но тестовото записване е изключено в Render — точно както трябва за първата проверка.');else setMessage('✅ Сверката е успешна. Само тестовото пътуване може да бъде създадено след потвърждение.');}catch(e){setMessage('⚠️ '+String(e.message||e))}finally{setBusy(false)}}
 async function create(e){e.preventDefault();if(!confirmed||!valid||!proof?.can_test||!proof?.armed||busy)return;
  setBusy(true);setMessage('');try{
   // Repeat the read-only preflight immediately before making a test write.
   const fresh=await onPreflight();setProof(fresh);
   if(!fresh?.armed||!fresh?.can_test||!fresh?.drive_matches_local||!fresh?.settings_sha256)throw Error('Проверката не позволява запис. Не е създадено пътуване.');
   const result=await onCreate({name:'ТЕСТ НОВО – PixelApp',start_date:dayBG(start),end_date:dayBG(end),car_trip:car,start_km:car?Number(startKm):0,expected_sha256:fresh.settings_sha256,confirmation:'СЪЗДАЙ САМО ТЕСТОВО ПЪТУВАНЕ'});
   setConfirmed(false);setMessage('✅ Създадено е само '+result.trip_id+'. Архив: '+result.backup_id);await onSaved();
  }catch(e){setMessage('⚠️ '+String(e.message||e)+' Ако заявката е прекъснала, първо провери дали пътуването вече съществува.');}finally{setBusy(false)}}
 return <div className="overlay" onClick={onClose}><div className="dialog p21-dialog" role="dialog" aria-modal="true" aria-label="Безопасно създаване на тестово пътуване" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>🧪 Ново пътуване · безопасен тест</h3><button type="button" className="ghost" onClick={onClose}>✕</button></div>
  <p className="p26-modal-safe">Създава се единствено „ТЕСТ НОВО – PixelApp“. Всички стари пътувания остават заключени. Първо правим проверка, без запис.</p>
  <button type="button" className="ghost" disabled={busy} onClick={check}>{busy?'⏳ Проверявам…':'🔎 Провери готовността за тест'}</button>
  {proof&&<div className="travel-card"><p><b>Google Drive ↔ Render:</b> {proof.drive_matches_local?'✅ Съвпадат':'⚠️ Различни данни'}</p><p><b>Тестово записване:</b> {proof.armed?'⚠️ Разрешено в Render':'🔒 Изключено'}</p><p><b>Пътуването съществува:</b> {proof.already_exists?'Да':'Не'}</p></div>}
  <form className="quick-demo-form" onSubmit={create}>
   <label>Име<input value="ТЕСТ НОВО – PixelApp" readOnly/></label>
   <label>Начална дата<input type="date" value={start} onChange={e=>{setStart(e.target.value);setConfirmed(false)}} required/></label>
   <label>Крайна дата<input type="date" value={end} onChange={e=>{setEnd(e.target.value);setConfirmed(false)}} required/></label>
   <label>Автомобил<select value={car?'yes':'no'} onChange={e=>{setCar(e.target.value==='yes');setConfirmed(false)}}><option value="yes">С автомобил</option><option value="no">Без автомобил</option></select></label>
   {car&&<label>Начален километраж<input type="number" min="0" step="1" value={startKm} onChange={e=>{setStartKm(e.target.value);setConfirmed(false)}} placeholder="Например 100000" required/></label>}
   {proof?.armed&&proof?.can_test&&<label className="p42-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Потвърждавам, че това е единствено тестово пътуване и имам архив на данните.</label>}
   <button type="submit" disabled={busy||!valid||!confirmed||!proof?.armed||!proof?.can_test||!proof?.drive_matches_local}>💾 Създай само тестовото пътуване</button>
   {!proof?.armed&&<small className="muted">🔒 Реалният запис остава заключен. Не променяй настройките на Render за тази проверка.</small>}
  </form>
  {message&&<p role="status" className={message.startsWith('⚠️')?'error':'muted'}>{message}</p>}
 </div></div>;
}

function TestTripEditPreview({onClose,onPreflight,onEdit,onSaved}){
 const [proof,setProof]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [start,setStart]=useState(''),[end,setEnd]=useState(''),[car,setCar]=useState(true),[km,setKm]=useState(''),[confirmed,setConfirmed]=useState(false);
 const dateISO=s=>/^\d{2}\.\d{2}\.\d{4}$/.test(s)?s.slice(6)+'-'+s.slice(3,5)+'-'+s.slice(0,2):'';
 const dateBG=s=>s?s.slice(8)+'.'+s.slice(5,7)+'.'+s.slice(0,4):'';
 const valid=!!start&&!!end&&end>=start&&(!car||(km!==''&&Number.isInteger(Number(km))&&Number(km)>=0&&Number(km)<=9999999));
 async function check(){setBusy(true);setConfirmed(false);setMessage('');try{const p=await onPreflight();setProof(p);if(p.trip_found){setStart(dateISO(p.test_trip.start_date));setEnd(dateISO(p.test_trip.end_date));setCar(p.test_trip.car_trip==='Да');setKm(p.test_trip.start_km||'0')}setMessage(p.can_edit?'✅ Готово за контролирана редакция.':'🔒 Проверката е само за четене. За редакция са нужни съвпадащи данни и отделно разрешение в Render.');}catch(e){setProof(null);setMessage('⚠️ '+String(e.message||e))}finally{setBusy(false)}}
 async function save(e){e.preventDefault();if(!valid||!confirmed||!proof?.can_edit||busy)return;setBusy(true);setMessage('');try{
  const fresh=await onPreflight();setProof(fresh);
  if(!fresh.can_edit||!fresh.settings_sha256)throw Error('Сверката е неуспешна. Няма запис.');
  const result=await onEdit({start_date:dateBG(start),end_date:dateBG(end),car_trip:car,start_km:car?Number(km):0,expected_sha256:fresh.settings_sha256,confirmation:'РЕДАКТИРАЙ САМО ТЕСТОВОТО ПЪТУВАНЕ'});
  setConfirmed(false);setMessage('✅ Редакцията е потвърдена в Google Drive. Архив: '+result.backup_id);await onSaved();
 }catch(e){setConfirmed(false);setMessage('⚠️ '+String(e.message||e)+' Не опитвай повторно преди нова проверка.')}finally{setBusy(false)}}
 return <div className="overlay" onClick={onClose}><div className="dialog p21-dialog" role="dialog" aria-modal="true" aria-label="Редакция само на тестовото пътуване" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>🧪 Редакция · само тестово пътуване</h3><button className="ghost" type="button" onClick={onClose}>✕</button></div>
  <p className="p26-modal-safe">Само „ТЕСТ НОВО – PixelApp“. Името и идентификаторът остават непроменени. Старите пътувания са заключени.</p>
  <button type="button" className="ghost" disabled={busy} onClick={check}>{busy?'⏳ Проверявам…':'🔎 Провери редакцията'}</button>
  {proof&&<div className="travel-card"><p><b>Drive ↔ Render:</b> {proof.drive_matches_local?'✅ Съвпадат':'⚠️ Различни'}</p><p><b>Тестово пътуване:</b> {proof.trip_found?'✅ Намерено':'⚠️ Липсва'}</p><p><b>Редакция:</b> {proof.armed?'⚠️ Разрешена':'🔒 Заключена'}</p></div>}
  <form className="quick-demo-form" onSubmit={save}>
   <label>Начална дата<input type="date" required value={start} onChange={e=>{setStart(e.target.value);setConfirmed(false)}}/></label>
   <label>Крайна дата<input type="date" required value={end} onChange={e=>{setEnd(e.target.value);setConfirmed(false)}}/></label>
   <label>Автомобил<select value={car?'yes':'no'} onChange={e=>{setCar(e.target.value==='yes');setConfirmed(false)}}><option value="yes">С автомобил</option><option value="no">Без автомобил</option></select></label>
   {car&&<label>Начален километраж<input type="number" min="0" max="9999999" required step="1" value={km} onChange={e=>{setKm(e.target.value);setConfirmed(false)}}/></label>}
   {proof?.can_edit&&<label className="p42-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Имам резервно копие, Streamlit е затворен и променям само тестовото пътуване.</label>}
   <button type="submit" disabled={!valid||!proof?.can_edit||!confirmed||busy}>{busy?'⏳ Записвам…':'💾 Запиши само тестовата редакция'}</button>
  </form>
  {message&&<p role="status" className={message.startsWith('⚠️')?'error':'muted'}>{message}</p>}
 </div></div>
}


// Patch 62: dedicated, lockable financial test for the NEW trip only.
// Patch 65: normal expense editor using verified Patch 64 server protection.
// The server still restricts writes to the single test trip; this UI does not grant permissions.
function TestFinancePreview({onClose,onPreflight,onSave,onSaved,onFuelPreflight,onFuelSave,onMissedFuelSave,initialExpense=null,initialAction="edit",carTrip=false,expensesOnly=false,quickOnly=false,tripName='ТЕСТ НОВО – PixelApp',tripSelector=null}){
 const [proof,setProof]=useState(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const [view,setView]=useState(expensesOnly?'expenses':'budget');
 const [budget,setBudget]=useState('');
 const [budgetMode,setBudgetMode]=useState('global'),[categoryBudgets,setCategoryBudgets]=useState({});
 const budgetCategories=[...new Set([...['Храна и напитки','Транспорт','Други','Нощувки/Хотел'],...(proof?.budgets||[]).filter(r=>r.category!=='__GLOBAL__').map(r=>r.category)].filter(Boolean))];
 const [amount,setAmount]=useState(''),[category,setCategory]=useState('Храна и напитки'),[desc,setDesc]=useState('');
 const [original,setOriginal]=useState(null),[showSafety,setShowSafety]=useState(false);
 const [pendingSelection,setPendingSelection]=useState(initialExpense);
 const selectedFromHistory=!!initialExpense;
 const [fuelLiters,setFuelLiters]=useState(''),[fuelKm,setFuelKm]=useState(''),[fuelFull,setFuelFull]=useState(true);
 const [missedLiters,setMissedLiters]=useState(''),[missedPaid,setMissedPaid]=useState(false),[missedAmount,setMissedAmount]=useState('');
 const fuelSelected=category==='Транспорт'&&/газ|гориво|зареждане|бензин|дизел/i.test(desc.trim());
 const fuelNumeric=v=>/^\d+(?:[.,]\d{1,2})?$/.test(String(v).trim())&&Number(String(v).replace(',','.'))>0;
 const fuelReady=original?true:!fuelSelected||(carTrip&&!!onFuelPreflight&&!!onFuelSave&&fuelNumeric(fuelLiters)&&fmtFuel(fuelLiters)<=200&&/^\d+$/.test(fuelKm)&&Number(fuelKm)>0);
 function fmtFuel(v){return Number(String(v).replace(',','.'))}

 const moneyValid=v=>/^\d+(?:[.,]\d{1,2})?$/.test(String(v).trim())&&Number(String(v).replace(',','.'))>=0&&Number(String(v).replace(',','.'))<=100000;
 const fmtAmount=v=>Number(String(v||'0').replace(',','.'));
 const resetExpense=()=>{setOriginal(null);setAmount('');setCategory('Храна и напитки');setDesc('');setFuelLiters('');setFuelKm('');setFuelFull(true)};
 async function check(silent=false){
  setBusy(true);if(!silent)setMsg('');
  try{const p=await onPreflight();setProof(p);setBudget(p.budgets?.find(x=>x.category==='__GLOBAL__')?.budget||'0');setBudgetMode(p.budgets?.some(x=>x.category==='__GLOBAL__')?'global':p.budgets?.some(x=>x.category!=='__GLOBAL__'&&Number(x.budget)>0)?'category':'global');setCategoryBudgets(Object.fromEntries((p.budgets||[]).filter(x=>x.category!=='__GLOBAL__').map(x=>[x.category,String(x.budget||'0')])));
   if(pendingSelection){
    const fields=['trip_id','date','category','description','type'];
    const matched=(p.expenses||[]).find(x=>fields.every(k=>String(x[k]??'')===String(pendingSelection[k]??''))&&Number(x.amount)===Number(pendingSelection.amount)&&Number(x.liters||0)===Number(pendingSelection.liters||0)&&Number(x.current_km||0)===Number(pendingSelection.current_km||0));
    if(matched&&matched.description?.startsWith('[P62] ')){
     if(initialAction==='delete')setOriginal(matched);
     else{setOriginal(matched);setAmount(String(matched.amount||''));setCategory(matched.category||'Други');setDesc(String(matched.description||'').replace(/^\[P62\] /,''));}
    }else setMsg('⚠️ Разходът не е намерен в актуалните данни. Обнови списъка.');
    setPendingSelection(null);
   }
   if(!silent&&!p.can_write)setMsg('🔒 Записването е заключено или данните са се променили.');
  }catch(e){setProof(null);setMsg('⚠️ '+String(e.message||e));}finally{setBusy(false)}
 }
 async function change(operation,expense){
  if(!proof?.can_write||busy)return;
  setBusy(true);setMsg('');
  const perfStart=performance.now();let perfPre=0,perfSave=0,perfVerify=0;
  try{
   const p=await onPreflight();perfPre=performance.now()-perfStart;setProof(p);
   if(!p.can_write)throw Error('Данните са променени или записът е заключен.');
   // Fuel is a single, normal expense. Dedicated guarded API writes the same CSV row,
   // with liters / odometer / fill type; never call finance and fuel writes together.
   if(operation==='expense-add'&&fuelSelected){
    if(!carTrip||!onFuelPreflight||!onFuelSave)throw Error('Гориво се записва само при пътуване със собствен автомобил.');
    if(!moneyValid(amount)||fmtAmount(amount)<=0||!fuelNumeric(fuelLiters)||fmtFuel(fuelLiters)>200||!/^\d+$/.test(fuelKm))throw Error('Попълни сума, литри и километраж.');
    const fuelProof=await onFuelPreflight();
    if(!fuelProof.can_write||!fuelProof.sha256)throw Error('Горивото е заключено или Drive не съвпада.');
    if(Number(fuelKm)<=Number(fuelProof.last_km))throw Error('Километражът трябва да е над '+Number(fuelProof.last_km).toLocaleString('bg-BG')+' км.');
    const result=await onFuelSave({amount:fmtAmount(amount),liters:fmtFuel(fuelLiters),current_km:Number(fuelKm),full:fuelFull,description:desc.trim(),expected_sha256:fuelProof.sha256});
    const verified=await onPreflight();setProof(verified);resetExpense();
    setMsg('✅ Горивото е записано като един разход в Google Drive. Архив: '+(result.backup_id||'създаден'));
    await onSaved();return;
   }
   const kind=operation==='budget'?'budgets':'expenses';const sha=p.files?.[kind]?.sha256;
   if(!sha)throw Error('Липсва потвърден SHA256 за файла.');
   const payload={operation,expected_sha256:sha,confirmation:'ЗАПИШИ САМО ТЕСТОВИ ФИНАНСИ'};
   if(operation==='budget'){
    if(budgetMode==='global'){if(!moneyValid(budget))throw Error('Въведи валиден бюджет.');payload.amount=fmtAmount(budget)}else{if(budgetCategories.some(c=>categoryBudgets[c]&&!moneyValid(categoryBudgets[c])))throw Error('Провери стойностите на категориите.');payload.category_budgets=Object.fromEntries(budgetCategories.map(c=>[c,fmtAmount(categoryBudgets[c]||'0')]));payload.amount=0}payload.budget_mode=budgetMode;
   }else if(operation==='expense-add'||operation==='expense-edit'){
    if(!moneyValid(amount)||fmtAmount(amount)<=0||!desc.trim())throw Error('Въведи сума и описание.');
    Object.assign(payload,{amount:fmtAmount(amount),category,description:desc.trim()});
   }
   if(operation==='expense-edit'||operation==='expense-delete'){
    if(!expense)throw Error('Не е избран разход.');
    payload.original=Object.fromEntries(['trip_id','date','amount','category','description','type','liters','current_km'].map(k=>[k,String(expense[k]??'')]));
   }
   const result=await onSave(payload);
   perfSave=performance.now()-perfStart-perfPre;
   // Re-read the backend-verified snapshot instead of assuming success from local state.
   const verified=await onPreflight();perfVerify=performance.now()-perfStart-perfPre-perfSave;setProof(verified);
   setBudget(verified.budgets?.find(x=>x.category==='__GLOBAL__')?.budget||'0');setCategoryBudgets(Object.fromEntries((verified.budgets||[]).filter(x=>x.category!=='__GLOBAL__').map(x=>[x.category,String(x.budget||'0')])));
   resetExpense();
   await onSaved();
   const perfRefresh=performance.now()-perfStart-perfPre-perfSave-perfVerify;
   const summary=`P91.8.8 · проверка ${(perfPre/1000).toFixed(1)}с · запис ${(perfSave/1000).toFixed(1)}с · повторна проверка ${(perfVerify/1000).toFixed(1)}с · обновяване ${(perfRefresh/1000).toFixed(1)}с · общо ${((performance.now()-perfStart)/1000).toFixed(1)}с`;
   console.info('PIXELAPP_CLIENT_PERF finances',summary);
   setMsg('✅ Запазено и проверено в Google Drive. Резервно копие: '+(result.backup_id||'създадено')+' · '+summary);
   if(selectedFromHistory)onClose();
  }catch(e){setMsg('⚠️ '+String(e.message||e)+' Провери данните, преди да опиташ отново.');}
  finally{setBusy(false)}
 }
 async function saveMissed(){
  if(!proof?.can_write||busy||!onFuelPreflight||!onMissedFuelSave)return;
  if(!fuelNumeric(missedLiters)||fmtFuel(missedLiters)>500||missedPaid&&(!moneyValid(missedAmount)||fmtAmount(missedAmount)<=0)){
   setMsg('⚠️ Попълни валидни литри и сума.');return;
  }
  setBusy(true);setMsg('');
  try{
   const state=await onFuelPreflight();
   if(!state?.can_write||!state.sha256)throw Error('Горивото е заключено или данните не съвпадат.');
   const requestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
   const response=await onMissedFuelSave({liters:fmtFuel(missedLiters),amount:missedPaid?fmtAmount(missedAmount):0,expected_sha256:state.sha256,request_id:requestId});
   if(!response.ok)throw Error('Липсва потвърждение от сървъра.');
   setMissedLiters('');setMissedAmount('');setMissedPaid(false);
   setMsg('✅ Пропуснатите литри са записани в Google Drive. '+(response.backup_id?'Архив: '+response.backup_id:response.note||''));
   const verified=await onPreflight();setProof(verified);await onSaved();
  }catch(e){setMsg('⚠️ '+String(e.message||e)+' Не повтаряй без проверка на данните.');}
  finally{setBusy(false)}
 }
 useEffect(()=>{check(true)},[]);
 const expenses=(proof?.expenses||[]).filter(x=>x.type==='expense');
 const spent=expenses.reduce((sum,x)=>sum+Number(x.amount||0),0);
 const budgetNumber=Number(proof?.budgets?.find(x=>x.category==='__GLOBAL__')?.budget||0);
 const eligible=x=>x.description?.startsWith('[P62] ')&&x.type==='expense'&&['0','0.0','0.00',''].includes(String(x.liters??''))&&['0','0.0','0.00',''].includes(String(x.current_km??''));
 function beginEdit(x){setView('expenses');setOriginal(x);setAmount(String(x.amount||''));setCategory(x.category||'Други');setDesc(String(x.description||'').replace(/^\[P62\] /,''));setMsg('')}
 if(quickOnly)return <div className="overlay" onClick={onClose}><div className="dialog p21-dialog p9041-quick-dialog" role="dialog" aria-modal="true" aria-label="Бърз разход" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>💳 Бърз разход</h3><button type="button" className="ghost" onClick={onClose} aria-label="Затвори">✕</button></div>
  {tripSelector}
  <p className="muted p9041-quick-trip">🚙 {tripName}</p>
  {!proof?<p className="muted">{busy?'⏳ Проверявам данните…':'Няма заредени данни за запис.'}</p>:!proof.can_write?<p className="error">🔒 Записът не е разрешен за това пътуване. Данните няма да бъдат променяни.</p>:null}
  <div className="p9041-quick-form">
   <label>Сума (€)<input type="text" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0,00" /></label>
   <label>Категория<select value={category} onChange={e=>setCategory(e.target.value)}>{budgetCategories.map(x=><option key={x}>{x}</option>)}</select></label>
   <label>Описание<input type="text" maxLength={120} value={desc} onChange={e=>setDesc(e.target.value)} placeholder="За какво е разходът?" /></label>
   {fuelSelected&&<div className="p9041-fuel-fields"><strong>⛽ Данни за зареждане</strong>{!carTrip?<p className="error">Това пътуване не е с автомобил.</p>:<><label>Литри<input type="text" inputMode="decimal" value={fuelLiters} onChange={e=>setFuelLiters(e.target.value)}/></label><label>Зареждане<select value={fuelFull?'full':'partial'} onChange={e=>setFuelFull(e.target.value==='full')}><option value="full">Пълно</option><option value="partial">Частично</option></select></label><label>Километраж<input type="number" inputMode="numeric" min="1" value={fuelKm} onChange={e=>setFuelKm(e.target.value)}/></label></>}</div>}
   <button type="button" disabled={!proof?.can_write||busy||!moneyValid(amount)||fmtAmount(amount)<=0||!desc.trim()||!fuelReady} onClick={()=>change('expense-add')}>{busy?'⏳ Записвам…':'➕ Добави разход'}</button>
  </div>
  {msg&&<p role="status" className={msg.startsWith('⚠️')?'error':'muted'}>{msg}</p>}
 </div></div>;
 return <div className="overlay" onClick={onClose}><div className={"dialog p21-dialog p9041-finance-dialog"+(selectedFromHistory?" p9184-focused-dialog":"")} role="dialog" aria-modal="true" aria-label={view==='budget'?'Редакция на бюджета':'Разходи'} onClick={e=>e.stopPropagation()}>
 <div className="dialoghead"><h3>{selectedFromHistory?(initialAction==='delete'?'🗑 Изтрий разход':'✏️ Редакция на разход'):view==='budget'?'🎯 Редакция на бюджета':'💳 Разходи'}</h3><button type="button" className="ghost" onClick={onClose} aria-label="Затвори">✕</button></div>
 <p className="muted" style={{marginTop:0}}>🚙 {tripName}</p>
 {!proof?<p className="muted">{busy?'⏳ Проверявам данните в Google Drive…':'⚠️ Няма потвърдени данни. Използвай „Обнови данните“.'}</p>:!selectedFromHistory&&<div className="quick-demo-grid" style={{marginBottom:14}}>
  <div><small>Бюджет</small><strong>{money(budgetNumber)}</strong></div>
  <div><small>Разходи</small><strong>{money(spent)}</strong></div>
  <div><small>Остават</small><strong>{money(budgetNumber-spent)}</strong></div>
 </div>}
 {!proof?.can_write&&proof&&<p className="error">🔒 Записът е недостъпен. Провери дали данните в Drive съвпадат.</p>}
 <div className="quick-demo-form">
 {view==='budget'?<>
  <h4>🎯 Бюджет на пътуването</h4>
  <div className="p904-budget-mode"><button type="button" className={budgetMode==='global'?'selected':''} onClick={()=>setBudgetMode('global')}>Общ</button><button type="button" className={budgetMode==='category'?'selected':''} onClick={()=>setBudgetMode('category')}>По категории</button></div>
  {budgetMode==='global'?<label>Общ бюджет (€)<input type="text" inputMode="decimal" value={budget} placeholder="Например 280,00" onChange={e=>setBudget(e.target.value)} /></label>:<><p className="muted">Въведи сума за всяка категория. Празно поле означава 0 €.</p>{budgetCategories.map(c=><label key={c}>{c}<input type="text" inputMode="decimal" placeholder="0,00" value={categoryBudgets[c]??''} onChange={e=>setCategoryBudgets(p=>({...p,[c]:e.target.value}))}/></label>)}<strong>Сбор: {money(budgetCategories.reduce((sum,c)=>sum+fmtAmount(categoryBudgets[c]),0))}</strong></>}
  <button type="button" disabled={!proof?.can_write||busy||(budgetMode==='global'&&!moneyValid(budget))} onClick={()=>change('budget')}>{busy?'⏳ Записвам…':'💾 Запази бюджета'}</button>
  <small className="muted">Смяната на режима заменя предишното разпределение само за това пътуване. Преди записа се прави архив.</small>
 </>:<>
  {selectedFromHistory&&!original?<p className="muted">⏳ Проверявам избрания разход…</p>:<>
  <h4>{original?(initialAction==='delete'?'🗑 Изтрий разход':'✏️ Редактирай разход'):'➕ Нов разход'}</h4>
  {!(original&&initialAction==='delete')&&<>
  <label>Сума (€)<input type="text" inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0,00" /></label>
  <label>Категория<select value={category} onChange={e=>setCategory(e.target.value)}>{budgetCategories.map(x=><option key={x}>{x}</option>)}</select></label>
  <label>Описание<input type="text" maxLength={120} value={desc} onChange={e=>setDesc(e.target.value)} placeholder="За какво е разходът?" /></label>
  {fuelSelected&&!original&&<section className="p21-section" style={{margin:'10px 0',padding:12,border:'1px solid #357b9b',borderRadius:12}}>
   <strong>⛽ Данни за зареждането</strong>
   <small className="muted" style={{display:'block',marginBottom:8}}>Автоматично разпознато: Транспорт + ключова дума. Един запис в разходите и горивото.</small>
   {!carTrip?<p className="error">🚗 Това пътуване не е със собствен автомобил — не можем да запишем гориво.</p>:<>
    <label>Литри<input type="text" inputMode="decimal" value={fuelLiters} onChange={e=>setFuelLiters(e.target.value)} placeholder="Напр. 35,5" /></label>
    <label>Тип зареждане<select value={fuelFull?'full':'partial'} onChange={e=>setFuelFull(e.target.value==='full')}><option value="full">Да, до горе (пълен резервоар)</option><option value="partial">Не, частично (за конкретна сума)</option></select></label>
    <label>Текущ километраж<input type="number" inputMode="numeric" min="1" step="1" value={fuelKm} onChange={e=>setFuelKm(e.target.value)} placeholder="Км на таблото" /></label>
   </>}
  </section>}
  <small className="muted">{selectedFromHistory?'Дата и час на първоначалния запис се запазват.':'Дата: автоматично при записването.'} {fuelSelected?'Горивото се записва веднъж с литрите и километража.':'За гориво избери „Транспорт“ и напиши газ, гориво, зареждане, бензин или дизел.'}</small>
  </>}
  {original&&initialAction==='delete'&&<p>Да изтрием <strong>{String(original.description||'').replace(/^\[P62\] /,'')}</strong> ({money(original.amount)})? Преди изтриването се създава резервно копие.</p>}
  <div className="actions" style={{display:'flex',flexWrap:'wrap',gap:8}}>
   {!(original&&initialAction==='delete')&&<button type="button" disabled={!proof?.can_write||busy||!moneyValid(amount)||fmtAmount(amount)<=0||!desc.trim()||!fuelReady} onClick={()=>change(original?'expense-edit':'expense-add',original)}>{busy?'⏳ Записвам…':original?'💾 Запази редакцията':'➕ Добави разход'}</button>}
   {original&&initialAction==='delete'&&<button type="button" disabled={!proof?.can_write||busy} onClick={()=>change('expense-delete',original)}>🗑 Потвърди изтриването</button>}
   {original&&<button type="button" className="ghost" disabled={busy} onClick={selectedFromHistory?onClose:resetExpense}>Откажи</button>}
  </div>
  </>}
  {!selectedFromHistory&&<><h4>🧾 Записани разходи</h4>
  {!expenses.length&&<p className="muted">Няма записани разходи.</p>}
  {expenses.map((x,i)=><div key={`${x.date}-${x.description}-${i}`} className="travel-card p9041-expense-card">
   <div className="p9041-expense-info"><div><b>{String(x.description||'').replace(/^\[P62\] /,'').replace(/\s*\[P72:[^\]]+\]/g,'')}</b><div className="muted" style={{fontSize:12}}>{x.category} · {x.date}</div></div><strong>{money(x.amount)}</strong></div>
   {eligible(x)&&<div className="actions p9041-expense-actions">
    <button type="button" className="ghost" disabled={busy} onClick={()=>beginEdit(x)}>✏️ Редактирай</button>
    <button type="button" className="ghost" disabled={busy||!proof?.can_write} onClick={()=>{if(window.confirm('Да изтрия ли този тестов разход?'))change('expense-delete',x)}}>🗑️</button>
   </div>}
  </div>)}</>}
 </>}
 </div>
 {!selectedFromHistory&&<details style={{marginTop:12}} open={showSafety} onToggle={e=>setShowSafety(e.currentTarget.open)}><summary className="muted">🔐 Защита и синхронизация</summary>
  <p className="muted">Записва се само за новосъздадени пътувания в React. Старите пътувания са само за четене. Не прави едновременно промени през Streamlit.</p>
  {proof&&<p className="muted">Google Drive: {proof.files?.budgets?.drive_matches_local&&proof.files?.expenses?.drive_matches_local?'✅ Синхронизиран':'⚠️ Разминаване'} · {proof.can_write?'✅ Пилотът е разрешен':'🔒 Заключено'}</p>}
  <button type="button" className="ghost" disabled={busy} onClick={()=>check(false)}>🔄 Обнови данните</button>
 </details>}
 {msg&&<p role="status" className={msg.startsWith('⚠️')?'error':'muted'}>{msg}</p>}
 </div></div>;
}


// Display labels stay human-readable; React and Streamlit IDs remain untouched.
function nextDestinationLabel(input,tripList){
 const base=String(input||'').trim().replace(/\s+/g,' ');
 if(!base)return '';
 const canonical=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('bg-BG').replace(/[_\s]+/g,' ').trim();
 const root=canonical(base);
 let max=0;
 for(const trip of tripList||[]){
  const label=canonical(trip.name||trip.id||'');
  if(label===root){max=Math.max(max,1);continue;}
  if(!label.startsWith(root+' '))continue;
  const suffix=label.slice(root.length+1);
  if(/^\d+$/.test(suffix))max=Math.max(max,Number(suffix));
 }
 return max?`${base} ${max+1}`:base;
}

function RegularNewTrip({onClose,onPreflight,onCreate,onSaved,trips=[]}){
 const [name,setName]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState('');
 const [car,setCar]=useState(true),[km,setKm]=useState(''),[busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const suggestedName=nextDestinationLabel(name,trips);
 const toBG=s=>s?`${s.slice(8,10)}.${s.slice(5,7)}.${s.slice(0,4)}`:'';
 const valid=name.trim().length>=2&&!!start&&!!end&&end>=start&&(!car||(km.trim()!==''&&Number.isInteger(Number(km))&&Number(km)>=0));
 async function submit(e){e.preventDefault();if(!valid||busy)return;
  setBusy(true);setMessage('');
  try{
   const check=await onPreflight();
   if(!check.enabled||!check.neon_ready)throw Error('Neon не е достъпен. Нищо не е записано.');
   const result=await onCreate({name:suggestedName,start_date:toBG(start),end_date:toBG(end),car_trip:car,start_km:car?Number(km):0,expected_sha256:"0".repeat(64)});
   // Keep Drive backup details internal; close the dialog after success.
   await onSaved(result.trip_id);
  }catch(err){setMessage('⚠️ '+String(err.message||err)+' Ако връзката е прекъснала, първо провери списъка с пътувания, вместо да натискаш повторно.');}
  finally{setBusy(false)}
 }
 return <div className="overlay p9915-new-trip-overlay" style={{zIndex:10010}} onClick={onClose}><div className="dialog p21-dialog" role="dialog" aria-modal="true" aria-label="Ново пътуване" onClick={e=>e.stopPropagation()}>
  <div className="dialoghead"><h3>✈️ Ново пътуване</h3><button type="button" className="ghost" onClick={onClose}>✕</button></div>
  <form className="quick-demo-form" onSubmit={submit}>
   <label>Име на пътуването<input value={name} onChange={e=>setName(e.target.value)} maxLength={80} placeholder="Например: Италия 2027" required/></label>
   {suggestedName!==name.trim()&&<p className="p914-name-preview">Следващо свободно име: <strong>{suggestedName}</strong></p>}
   <label>Начална дата<input type="date" value={start} onChange={e=>setStart(e.target.value)} required/></label>
   <label>Крайна дата<input type="date" value={end} min={start||undefined} onChange={e=>setEnd(e.target.value)} required/></label>
   <label>Пътуване<select value={car?'yes':'no'} onChange={e=>setCar(e.target.value==='yes')}><option value="yes">С автомобил</option><option value="no">Без автомобил</option></select></label>
   {car&&<label>Начален километраж<input type="number" min="0" step="1" placeholder="Задължително" value={km} onChange={e=>setKm(e.target.value)} required/></label>}
   <button type="submit" disabled={!valid||busy}>{busy?'⏳ Записвам…':'💾 Създай пътуването'}</button>
  </form>
  {message&&<p role="status" className={message.startsWith('⚠️')?'error':'muted'}>{message}</p>}
 </div></div>;
}

function MyProfile({username,onChangePassword,onLogout,onClose}){
 const [oldPass,setOldPass]=useState('');
 const [newPass,setNewPass]=useState('');
 const [repeat,setRepeat]=useState('');
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 async function save(e){
  e.preventDefault();setMessage('');
  if(newPass!==repeat){setMessage('Новите пароли не съвпадат.');return;}
  setBusy(true);
  try{await onChangePassword({current_password:oldPass,new_password:newPass});setOldPass('');setNewPass('');setRepeat('');setMessage('✅ Паролата е сменена и потвърдена.');}
  catch(err){setMessage('⚠️ '+String(err.message||err))}
  finally{setBusy(false)}
 }
 return <section className="panel" style={{margin:'12px 0',padding:16}} aria-label="Моят профил">
  <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center'}}><h3 style={{margin:0}}>Моят профил</h3><button type="button" className="ghost" onClick={onClose}>Затвори</button></div>
  <p>Влязъл профил: <strong>{username||'Зарежда се…'}</strong></p>
  <form onSubmit={save} style={{display:'grid',gap:10,maxWidth:420}}>
   <label>Текуща парола<input type="password" autoComplete="current-password" value={oldPass} onChange={e=>setOldPass(e.target.value)} required/></label>
   <label>Нова парола (4–12 символа)<input type="password" autoComplete="new-password" minLength={4} maxLength={12} value={newPass} onChange={e=>setNewPass(e.target.value)} required/></label>
   <label>Повтори новата парола<input type="password" autoComplete="new-password" minLength={4} maxLength={12} value={repeat} onChange={e=>setRepeat(e.target.value)} required/></label>
   <button type="submit" disabled={busy}>{busy?'Записвам…':'Смени паролата'}</button>
  </form>
  {message&&<p role="status">{message}</p>}
  <button type="button" className="ghost" onClick={onLogout} style={{marginTop:12}}>Изход от профила</button>
 </section>
}

// P95.6 — the normal home Quick Expense must not write the migrated pilot trip to Drive.
// This form uses the same Neon writer as the trip's regular expenses screen.
function NeonQuickExpense({trip,request,onClose,onSaved,tripSelector}){
 const [amount,setAmount]=useState('');
 const [category,setCategory]=useState('Други');
 const [description,setDescription]=useState('');
 const [isDeposit,setIsDeposit]=useState(false);
 const [fuelKind,setFuelKind]=useState('full');
 const [fuelLiters,setFuelLiters]=useState('');
 const [fuelKm,setFuelKm]=useState('');
 const [workspace,setWorkspace]=useState(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const fuelRecognized=category==='Транспорт'&&/гориво|зареждане|дизел|бензин|газ|lpg|cng/i.test(description);
 const settings=workspace?.records?.settings?.[0]?.data||{};
 const isCar=String(settings.car_trip||trip.settings?.car_trip||'').toLowerCase()==='да';
 const customCategories=(workspace?.records?.categories||[]).map(x=>x.data?.category).filter(Boolean);
 const categoryChoices=[...new Set([...categories.filter(c=>c!=='Депозит/Резервация'),...customCategories,category])];
 useEffect(()=>{
  let cancelled=false;
  setLoading(true);setWorkspace(null);setError('');
  request('/safe/neon/workspace/'+encodeURIComponent(trip.id)).then(data=>{
   if(cancelled)return;
   if(!data?.ok||!data?.records?.settings?.length)throw Error('Neon не върна настройките на пътуването.');
   setWorkspace(data);
  }).catch(err=>{if(!cancelled)setError('⚠️ '+String(err.message||err))}).finally(()=>{if(!cancelled)setLoading(false)});
  return()=>{cancelled=true};
 },[trip.id]);
 async function submit(e){
  e.preventDefault();if(busy||loading)return;
  const value=Number(String(amount).replace(',','.'));
  if(!Number.isFinite(value)||value<=0||value>100000){setError('Въведи валидна сума.');return;}
  if(fuelRecognized){
   const liters=String(fuelLiters).trim().replace(',','.');
   const km=String(fuelKm).trim();
   if(!isCar){setError('Пътуването не е отбелязано като пътуване с автомобил.');return;}
   if(!/^\d+(?:\.\d{1,2})?$/.test(liters)||Number(liters)<=0||Number(liters)>200){setError('Литрите трябва да са над 0 и до 200, с максимум 2 знака след запетаята.');return;}
   if(!/^\d{1,9}$/.test(km)||Number(km)<=0){setError('Въведи валиден цял километраж.');return;}
  }
  setBusy(true);setError('');
  try{
   // Read a fresh revision immediately before the write; the server locks the
   // workspace and rejects stale versions for car operations.
   const latest=await request('/safe/neon/workspace/'+encodeURIComponent(trip.id));
   const latestSettings=latest?.records?.settings?.[0]?.data;
   if(!latest?.ok||!latestSettings)throw Error('Neon не е достъпен. Не е извършен запис.');
   if((String(latestSettings.trip_finished||'').toLowerCase()==='да'||Number(latestSettings.end_km||0)>0)&&latestSettings.temporary_unlocked!==true)
    throw Error('Пътуването е приключено и не допуска разходи.');
   let result;
   if(fuelRecognized){
    if(String(latestSettings.car_trip||'').toLowerCase()!=='да')throw Error('Пътуването не е с автомобил.');
    result=await request('/safe/neon/car-action','POST',{
     trip_id:trip.id,operation:'refuel',expected_revision:latest.revision,
     amount:String(value),liters:String(fuelLiters).trim().replace(',','.'),
     current_km:String(fuelKm).trim(),full:fuelKind==='full',description:description.trim()
    });
   }else{
    const row={trip_id:trip.id,date:new Date().toLocaleDateString('bg-BG'),amount:String(value),
     category,description:description.trim(),type:isDeposit?'deposit':'expense',liters:'',current_km:''};
    result=await request('/safe/neon/expense','POST',{
     trip_id:trip.id,dataset:'expenses',operation:'add',row
    });
   }
   if(!result?.ok||result?.drive_modified!==false)throw Error('Сървърът не потвърди Neon запис. Провери историята преди нов опит.');
   // Verify a completed write by revision. For refuels the car endpoint does
   // not return row_id, so use the workspace revision and reloaded trip.
   const verified=await request('/safe/neon/workspace/'+encodeURIComponent(trip.id));
   if(!verified?.ok||Number(verified.revision)<Number(result.revision)||
      (!fuelRecognized&&!verified?.records?.expenses?.some(x=>x.row_id===result.row_id)))
    throw Error('Записът може да е успешен, но проверката не го намери. Провери разходите преди повторен опит.');
   await onSaved();
  }catch(err){setError('⚠️ '+String(err.message||err)+' Не повтаряй, преди да провериш записите.');}
  finally{setBusy(false)}
 }
 return <div className="overlay" onClick={()=>{if(!busy)onClose()}}><div className="dialog p9041-quick-dialog" onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Бърз разход">
  <div className="dialoghead"><h3>💳 Бърз разход</h3><button className="ghost" type="button" disabled={busy} onClick={onClose}>✕</button></div>
  {tripSelector||<p className="muted">{trip.name}</p>}
  <form className="quick-demo-form" onSubmit={submit}>
   <label>Сума (€)<input type="number" min="0.01" max="100000" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} disabled={busy||loading} required/></label>
   <label>Категория<select value={category} onChange={e=>setCategory(e.target.value)} disabled={busy||loading}>{categoryChoices.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
   <label>Описание<input maxLength="250" value={description} onChange={e=>setDescription(e.target.value)} disabled={busy||loading}/></label>
   {!fuelRecognized&&<label className="p9968-deposit-option"><span><b>Предварително плащане / депозит</b></span><input type="checkbox" checked={isDeposit} onChange={e=>setIsDeposit(e.target.checked)} disabled={busy||loading}/></label>}
   {fuelRecognized&&<><p className="muted">⛽ Разпознато зареждане — попълни литри и километраж.</p>
    <label>Тип зареждане<select value={fuelKind} onChange={e=>setFuelKind(e.target.value)} disabled={busy||loading}><option value="full">Пълно зареждане</option><option value="partial">Частично зареждане</option></select></label>
    <label>Литри<input type="number" min="0.01" max="200" step="0.01" inputMode="decimal" value={fuelLiters} onChange={e=>setFuelLiters(e.target.value)} disabled={busy||loading} required/></label>
    <label>Километраж<input type="number" min="1" step="1" inputMode="numeric" value={fuelKm} onChange={e=>setFuelKm(e.target.value)} disabled={busy||loading} required/></label>
    {!isCar&&!loading&&<p role="alert" className="error">Това пътуване не е отбелязано като пътуване с автомобил.</p>}
   </>}
   <button type="submit" disabled={busy||loading||!workspace||!amount||(fuelRecognized&&!isCar)}>{loading?'Зареждам пътуването…':busy?'Записвам и проверявам…':fuelRecognized?'Запази зареждането':'Запази разхода'}</button>
  </form>
  {error&&<p role="alert" className="error">{error}</p>}
 </div></div>;
}

function App(){
 const [key,setKey]=useState(sessionStorage.getItem('pixel_auth_session')||sessionStorage.getItem('pixel_api_key')||'');
 // A previously authenticated session can render immediately. The server still verifies each request.
 const [authMode,setAuthMode]=useState(()=>sessionStorage.getItem('pixel_auth_session')?'accounts':'checking');
 const [authConfigError,setAuthConfigError]=useState('');
 const [authRetry,setAuthRetry]=useState(0);
 const [authUser,setAuthUser]=useState('');
 const [authPassword,setAuthPassword]=useState('');
 const [authError,setAuthError]=useState('');
 const [authBusy,setAuthBusy]=useState(false);
 useEffect(()=>{
  let live=true;
  // Do not block an existing account session on a second cold-start request.
  if(!sessionStorage.getItem('pixel_auth_session'))setAuthMode('checking');
  setAuthConfigError('');
  authFetch(`${apiBase}/auth/config`,{cache:'no-store',headers:{'Accept':'application/json'}},12000)
   .then(async r=>{if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json()})
   .then(x=>{
    if(!live)return;
    if(x?.mode!=='accounts'&&x?.mode!=='legacy')throw Error('Непознат режим на вход от сървъра.');
    if(x.mode==='accounts'){
     sessionStorage.removeItem('pixel_api_key');
     setKey(sessionStorage.getItem('pixel_auth_session')||'');
    }else{
     sessionStorage.removeItem('pixel_auth_session');
     setKey(sessionStorage.getItem('pixel_api_key')||'');
    }
    setAuthMode(x.mode);
   })
   .catch(err=>{if(live){setAuthConfigError(`Не успях да проверя режима на вход от сървъра (${String(err.message||err)}).`);setAuthMode('error');setKey('');}});
  return()=>{live=false};
 },[authRetry]);
 const newTestTripId='ТЕСТ_НОВО_–_PixelApp';
 const p963CanaryId='Livigno_Italy'; // P96.3: first read-only Neon-primary historical trip
 const [reactOwnedTrips,setReactOwnedTrips]=useState([]);
 const [adminOpen,setAdminOpen]=useState(false);
 const [p933Busy,setP933Busy]=useState(false); const [p933Report,setP933Report]=useState(null); const [p933Error,setP933Error]=useState('');
 const [neonTest,setNeonTest]=useState(''); const [neonTesting,setNeonTesting]=useState(false);
 const [neonSandboxTrips,setNeonSandboxTrips]=useState([]); const [neonSandboxTrip,setNeonSandboxTrip]=useState(''); const [neonSandboxTasks,setNeonSandboxTasks]=useState([]); const [neonSandboxTitle,setNeonSandboxTitle]=useState(''); const [neonSandboxBusy,setNeonSandboxBusy]=useState(false); const [neonSandboxInfo,setNeonSandboxInfo]=useState(''); const [neonStage,setNeonStage]=useState(null); const [neonStageBusy,setNeonStageBusy]=useState(false);
 const [neonBackupBusy,setNeonBackupBusy]=useState(false);
 const [neonBackupStatus,setNeonBackupStatus]=useState(''); const [neonStageError,setNeonStageError]=useState(''); const [neonShared,setNeonShared]=useState(null); const [neonSharedBusy,setNeonSharedBusy]=useState(false); const [neonSharedError,setNeonSharedError]=useState(''); const [neonConflictResult,setNeonConflictResult]=useState(null);
 const [skin,setSkin]=useState(()=>localStorage.getItem('pixelapp_skin_'+(sessionStorage.getItem('pixel_account_name')||'legacy'))||'standard');
 const [profileOpen,setProfileOpen]=useState(false);
 const [profileUser,setProfileUser]=useState(()=>sessionStorage.getItem('pixel_account_name')||'');
 // A visual-only preference, stored per signed-in profile on this device.
 const [expensiveFuelPrice,setExpensiveFuelPrice]=useState(()=>{const raw=localStorage.getItem('pixelapp_expensive_fuel_price_'+(sessionStorage.getItem('pixel_account_name')||'legacy'));const n=Number(raw);return raw!==null&&Number.isFinite(n)&&n>0?n:1.8});
 const [expensiveFuelPriceDraft,setExpensiveFuelPriceDraft]=useState('1.80');
 useEffect(()=>{const user=profileUser||'legacy';setSkin(localStorage.getItem('pixelapp_skin_'+user)||'standard')},[profileUser]);
 useEffect(()=>{const raw=localStorage.getItem('pixelapp_expensive_fuel_price_'+(profileUser||'legacy'));const n=Number(raw);const v=raw!==null&&Number.isFinite(n)&&n>0?n:1.8;setExpensiveFuelPrice(v);setExpensiveFuelPriceDraft(v.toFixed(2));},[profileUser]);
 useEffect(()=>{document.documentElement.dataset.pixelappSkin=skin;return()=>{delete document.documentElement.dataset.pixelappSkin}},[skin]);
 const changeSkin=(value)=>{setSkin(value);localStorage.setItem('pixelapp_skin_'+(profileUser||'legacy'),value)};
 const saveExpensiveFuelPrice=()=>{const n=Number(String(expensiveFuelPriceDraft).replace(',','.'));if(!Number.isFinite(n)||n<0.1||n>20)return;setExpensiveFuelPrice(n);setExpensiveFuelPriceDraft(n.toFixed(2));localStorage.setItem('pixelapp_expensive_fuel_price_'+(profileUser||'legacy'),String(n));};
 useEffect(()=>{if(authMode!=='accounts'||!key)return;let active=true;
  fetch(`${apiBase}/auth/me`,{headers:{Authorization:`Bearer ${key}`}})
   .then(r=>r.ok?r.json():Promise.reject(Error('session')))
   .then(x=>{if(active){setProfileUser(x.username||'');sessionStorage.setItem('pixel_account_name',x.username||'')}})
   .catch(()=>{});
  return()=>{active=false};
 },[authMode,key]);
 // P99.16: home favorites library preview — on-demand and strictly read-only.
 const [favoriteLibraryOpen,setFavoriteLibraryOpen]=useState(true);
 const [placesCountryInfo,setPlacesCountryInfo]=useState({});
 const [placesCountryBusy,setPlacesCountryBusy]=useState(false);
 const [placesCountryStatus,setPlacesCountryStatus]=useState('');
 const placesAutoloaded=useRef(false);
 const [favoriteLibraryLoading,setFavoriteLibraryLoading]=useState(false);
 const [favoriteLibraryError,setFavoriteLibraryError]=useState('');
 const [favoriteLibraryItems,setFavoriteLibraryItems]=useState([]);
 const [favoriteLibraryMissing,setFavoriteLibraryMissing]=useState([]);
 const [favoriteLibrarySearch,setFavoriteLibrarySearch]=useState('');
 const [favoriteLibraryTrip,setFavoriteLibraryTrip]=useState('all');
 const [favoriteLibraryView,setFavoriteLibraryView]=useState('map');
 const [favoriteLibraryScope,setFavoriteLibraryScope]=useState('all');
 const [favoriteLibrarySelected,setFavoriteLibrarySelected]=useState(null);
 const [placeSwipeOpen,setPlaceSwipeOpen]=useState('');
 const [placeActionBusy,setPlaceActionBusy]=useState(false);
 const [placeActionMessage,setPlaceActionMessage]=useState('');
 const [placeEditor,setPlaceEditor]=useState(null);
 const [placeCursor,setPlaceCursor]=useState(0);
 const [comparisonOpen,setComparisonOpen]=useState(false);
 const [plannerOpenP101,setPlannerOpenP101]=useState(false);
 const [readOnly,setReadOnly]=useState(true);
 const [testWriteArmed,setTestWriteArmed]=useState(false);
 const [backupHealth,setBackupHealth]=useState({status:'idle',items:[],message:''});
 const [finishedManagement,setFinishedManagement]=useState({status:'idle',trips:[],message:''});
 const [finishedBusy,setFinishedBusy]=useState(false);
 const [tripManage,setTripManage]=useState({status:'idle',trips:[],message:''});
 const [tripManageId,setTripManageId]=useState('');
 const [tripManageName,setTripManageName]=useState('');
 const [p9969Start,setP9969Start]=useState('');
 const [p9969End,setP9969End]=useState('');
 const [tripManageBusy,setTripManageBusy]=useState(false);
 const [archiveReveal,setArchiveReveal]=useState(''); const [archiveBusy,setArchiveBusy]=useState(''); const [archivePending,setArchivePending]=useState(null); const [trips,setTrips]=useState([]);const [current,setCurrent]=useState(null);
 const [p962Preview,setP962Preview]=useState(null); const [p962Busy,setP962Busy]=useState(false); const [p962Error,setP962Error]=useState('');
 const [p969Report,setP969Report]=useState(null); const [p969Busy,setP969Busy]=useState(false);
 const [p990Trip,setP990Trip]=useState(''); const [p990Busy,setP990Busy]=useState(false); const [p990Verified,setP990Verified]=useState(null); const [p990Text,setP990Text]=useState(''); const [p990Confirm,setP990Confirm]=useState(false); const [p990Message,setP990Message]=useState('');
 const [p971Busy,setP971Busy]=useState(false); const [p971ConfirmOpen,setP971ConfirmOpen]=useState(false); const [p971Typed,setP971Typed]=useState(''); const [p971Acknowledged,setP971Acknowledged]=useState(false); const [p971Error,setP971Error]=useState(''); const [p969Error,setP969Error]=useState('');
 // P96.5: fail-closed home summary for the first Neon-read canary. No write cutover.
 const [p965Home,setP965Home]=useState({status:'checking',data:null,message:''});
 const [p974TestHome,setP974TestHome]=useState({status:'checking',data:null,message:''});
 const [p980Sources,setP980Sources]=useState({status:'checking',active:[],homes:{},message:''});
 const [quickTripId,setQuickTripId]=useState(''); // P99.23: explicit choice when several trips are active
 const [detail,setDetail]=useState(null);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 const [dataFreshness,setDataFreshness]=useState('none');const [cachedAt,setCachedAt]=useState(null);
 const [expenseDrafts,setExpenseDrafts]=useState({});
 function updateExpenseDraft(tripId,field,value){
  setExpenseDrafts(prev=>{
   const draft=prev[tripId]||blankExpenseDraft();
   const nextValue=typeof value==='function'?value(draft[field]):value;
   return {...prev,[tripId]:{...draft,[field]:nextValue}};
  });
 }
 const currentExpenseDraft=expenseDrafts[current];
 const [selectedExpenseAction,setSelectedExpenseAction]=useState(null);
 const [modal,setModal]=useState('');const [name,setName]=useState('');const [start,setStart]=useState('');const [end,setEnd]=useState('');const [car,setCar]=useState(false);
 const [amount,setAmount]=useState('');const [category,setCategory]=useState(categories[0]);const [desc,setDesc]=useState('');const [task,setTask]=useState('');
 const [budget,setBudget]=useState('');const [tab,setTab]=useState('overview');const [dashboard,setDashboard]=useState(null);const [neonLatest,setNeonLatest]=useState(null);const [showFinished,setShowFinished]=useState(false);const [homeLayout,setHomeLayout]=useState(()=>{try{return localStorage.getItem('pixelapp_home_layout_p997')==='preview'?'preview':'classic'}catch{return 'classic'}});const [homeTripFilter,setHomeTripFilter]=useState('all');const [homeShowMore,setHomeShowMore]=useState(false);const [coverRevision,setCoverRevision]=useState(0);const [homePlaces,setHomePlaces]=useState([]);
 // Retry only transient connection/server errors. Authentication and client errors must not be retried.
 async function reqWithRetry(path,attempts=3){
  let lastError;
  for(let attempt=0;attempt<attempts;attempt++){
   try{return await req(path)}catch(err){
    lastError=err;
    const message=String(err?.message||err);
    if(/^4\d\d:/.test(message) || !(/^(500|502|503|504):/.test(message)||err instanceof TypeError))throw err;
    if(attempt+1<attempts)await new Promise(resolve=>setTimeout(resolve,1200*(attempt+1)));
   }
  }
  throw lastError;
 }
 // P98.1: share short-lived, verified Neon reads between Home and Trip Details.
 // No persistent storage: a new login or foreground refresh always revalidates.
 const managedReadCache=useRef(new Map());
 const managedCacheIdentity=useRef(key);
 if(managedCacheIdentity.current!==key){managedReadCache.current.clear();managedCacheIdentity.current=key;}
 async function req(path,method='GET',body){
  if(method!=='GET')managedReadCache.current.clear();
  const r=await fetch(`${apiBase}${path}`,{method,headers:{...(authMode==='accounts'?{'Authorization':`Bearer ${key}`}:{'X-API-Key':key}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  if(!r.ok){let msg=await r.text();throw Error(`${r.status}: ${msg}`)}return r.json();
 }
 async function managedRead(id,force=false){
  const cache=managedReadCache.current;
  const now=Date.now();
  const item=cache.get(id);
  if(!force&&item&&(item.pending||now-item.at<30000))return item.promise;
  // Cache only this authenticated session; failed checks are never cached.
  const identity=key;
  const promise=req('/safe/neon/managed-source/'+encodeURIComponent(id));
  const entry={at:now,pending:true,promise};
  cache.set(id,entry);
  try{
   const result=await promise;
   if(identity===key&&cache.get(id)===entry){entry.pending=false;entry.at=Date.now();}
   return result;
  }catch(err){if(cache.get(id)===entry)cache.delete(id);throw err;}
 }

 useEffect(()=>{
  const refresh=()=>{if(document.visibilityState==='visible')managedReadCache.current.clear()};
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[key]);
 // P98.4: start the verified Livigno read alongside the initial /trips request,
 // rather than waiting until the home list is loaded. The same server-side
 // verification is preserved and no unverified values become authoritative.
 // P96.5: the homepage must not silently present Drive figures as Neon-primary
 // for Livigno. Verify exactly the same read-only Neon workspace used by its detail.
 // This does not authorize any writes and intentionally does not change /trips.
 useEffect(()=>{
  if(!key||p980Sources.active.includes(p963CanaryId)){
   setP965Home({status:'checking',data:null,message:''});return;
  }
  let live=true;
  setP965Home({status:'checking',data:null,message:''});
  managedRead(p963CanaryId).then(result=>{
   if(!live)return;
   if(!result?.ok||!(['verified_pre_cutover','neon_primary_read_only','neon_primary_active'].includes(result?.source_mode))||result?.production_switched!==Boolean(result?.write_enabled)||result?.trip_id!==p963CanaryId||result?.records?.settings?.length!==1||!Array.isArray(result?.records?.expenses)||!Array.isArray(result?.records?.budgets))
    throw Error('Провереният Neon източник не е потвърден.');
   const rows=result.records.expenses;
   const limits=result.records.budgets;
   const spent=rows.filter(r=>r.type==='expense'||r.type==='deposit').reduce((sum,r)=>sum+(Number(r.amount)||0),0);
   const global=limits.filter(r=>r.category==='__GLOBAL__').reduce((sum,r)=>sum+(Number(r.budget)||0),0);
   const budget=global>0?global:limits.filter(r=>r.category!=='__GLOBAL__').reduce((sum,r)=>sum+(Number(r.budget)||0),0);
   if(!Number.isFinite(spent)||!Number.isFinite(budget))throw Error('Невалидни финансови стойности.');
   setP965Home({status:'verified',data:{spent,budget,settings:result.records.settings[0],revision:result.revision,archive:result.archive_revision,sourceMode:result.source_mode},message:''});
  }).catch(err=>{if(live)setP965Home({status:'blocked',data:null,message:String(err.message||err)})});
  return()=>{live=false};
 // Do not re-run this verification on each /trips refresh. Once the server
 // confirms cutover, the shared active-primary reader owns the card.
 },[key,p980Sources.active.includes(p963CanaryId)]);
 // P97.4: The test trip is Neon-only; never show legacy Drive financial totals.
 useEffect(()=>{
  if(!key||!trips.some(t=>t.id===newTestTripId)){setP974TestHome({status:'checking',data:null,message:''});return;}
  let live=true;
  const read=async()=>{
   try{
    const d=await managedRead(newTestTripId);
    if(!d?.ok||d.trip_id!==newTestTripId||d.write_enabled!==true||!d.workspace||!Array.isArray(d.records?.expenses)||!Array.isArray(d.records?.budgets)||d.records?.settings?.length!==1)
     throw Error('Neon не потвърди активното тестово пътуване.');
    const spent=d.records.expenses.filter(r=>r.type==='expense'||r.type==='deposit').reduce((a,r)=>a+(Number(r.amount)||0),0);
    const total=d.records.budgets.filter(r=>r.category==='__GLOBAL__').reduce((a,r)=>a+(Number(r.budget)||0),0);
    const budget=total>0?total:d.records.budgets.filter(r=>r.category!=='__GLOBAL__').reduce((a,r)=>a+(Number(r.budget)||0),0);
    if(!Number.isFinite(spent)||!Number.isFinite(budget))throw Error('Невалидни стойности в Neon.');
    if(live)setP974TestHome({status:'verified',data:{spent,budget,settings:d.records.settings[0]},message:''});
   }catch(e){if(live)setP974TestHome({status:'blocked',data:null,message:String(e.message||e)});}
  };
  void read();
  const onFocus=()=>{if(document.visibilityState==='visible')void read()};
  window.addEventListener('focus',onFocus);
  return()=>{live=false;window.removeEventListener('focus',onFocus)};
 },[key,current,trips.some(t=>t.id===newTestTripId)]);
 // P98.0: detect persisted Neon-primary trips without reading the old Drive
 // source as their current financial state. A failed manifest blocks entry;
 // never silently fall back to Drive when Neon might be authoritative.
 useEffect(()=>{
  if(!key){setP980Sources({status:'checking',active:[],homes:{},message:''});return;}
  let live=true;
  setP980Sources({status:'checking',active:[],homes:{},message:''});
  const read=async()=>{
   try{
    const manifest=await req('/safe/neon/active-primary-trips');
    if(!manifest?.ok||!Array.isArray(manifest.active_trip_ids))throw Error('Неуспешна проверка на основния източник.');
    const active=manifest.active_trip_ids.filter(id=>id!==p963CanaryId);
    const homes={};
    const responses=await Promise.all(active.map(async id=>{
     try{
      const d=await managedRead(id);
      if(!d?.ok||d.production_switched!==true||d.write_enabled!==true||d.source_mode!=='neon_primary_active'||!Array.isArray(d.records?.settings)||d.records.settings.length!==1||!Array.isArray(d.records?.expenses)||!Array.isArray(d.records?.budgets))throw Error('Neon не потвърди активния източник.');
      const rows=d.records.expenses,limits=d.records.budgets;
      const spent=rows.filter(r=>r.type==='expense'||r.type==='deposit').reduce((sum,r)=>sum+(Number(r.amount)||0),0);
      const global=limits.filter(r=>r.category==='__GLOBAL__').reduce((sum,r)=>sum+(Number(r.budget)||0),0);
      const budget=global>0?global:limits.filter(r=>r.category!=='__GLOBAL__').reduce((sum,r)=>sum+(Number(r.budget)||0),0);
      if(!Number.isFinite(spent)||!Number.isFinite(budget))throw Error('Невалидни суми.');
      return [id,{status:'verified',data:{spent,budget,settings:d.records.settings[0]},message:''}];
     }catch(e){return [id,{status:'blocked',data:null,message:String(e.message||e)}]}
    }));
    responses.forEach(([id,item])=>{homes[id]=item});
    if(live)setP980Sources({status:'ready',active,homes,message:''});
   }catch(e){if(live)setP980Sources({status:'error',active:[],homes:{},message:String(e.message||e)});}
  };
  void read();
  const focus=()=>{if(document.visibilityState==='visible')void read()};
  window.addEventListener('focus',focus);
  return()=>{live=false;window.removeEventListener('focus',focus)};
 },[key,trips.map(t=>t.id).join('|')]);
 // Shared verified reader for refresh and comparison: never return Drive
 // records once the server has designated Neon as the primary source.
 async function p980ReadManagedTrip(id,force=false){
  const d=await managedRead(id,force);
  if(!d?.ok||d.trip_id!==id||d.records?.settings?.length!==1)throw Error('Липсват потвърдени Neon данни.');
  if(id===newTestTripId){
   if(d.write_enabled!==true||!d.workspace)throw Error('Работният Neon тест не е активен.');
  }else if(id===p963CanaryId){
   if(!['verified_pre_cutover','neon_primary_read_only','neon_primary_active'].includes(d.source_mode)||d.production_switched!==Boolean(d.write_enabled))throw Error('Непотвърден източник на Livigno.');
  }else if(d.source_mode!=='neon_primary_active'||d.production_switched!==true||d.write_enabled!==true||!d.workspace){
   throw Error('Пътуването не е потвърдено като Neon основен източник.');
  }
  const r=d.records;
  return {source:d,detail:{settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]}};
 }
 function p980SetCurrentManaged(id,result){
  const d=result.source,verified=result.detail;
  setP962Preview({tripId:id,revision:d.revision,archiveRevision:d.archive_revision,archiveCurrent:d.archive_current===true,sourceMode:d.source_mode,writeEnabled:d.write_enabled===true,detail:verified});
  setDetail(verified);
 }
 // P91.8.6: After a verified write, refresh the open trip first. The full index
 // is secondary and must not keep the action spinner running. Server-side
 // Drive conflict detection, backup and verification remain unchanged.
 async function refreshAfterWrite(selected=current){
  if(!key||!selected)return reload(selected);
  const detailPromise=(selected===newTestTripId||selected===p963CanaryId||p980Sources.active.includes(selected)
   ?p980ReadManagedTrip(selected,true).then(result=>{p980SetCurrentManaged(selected,result);return result.detail})
   :req(`/trips/${encodeURIComponent(selected)}`).then(d=>{setDetail(d);return d}));
  // Update the home summaries without delaying the currently open trip.
  void req('/trips').then(fresh=>{
   if(!Array.isArray(fresh))return;
   setTrips(fresh);setDataFreshness('fresh');setCachedAt(Date.now());
   if(fresh.length)void writeFastCache(key,{trips:fresh,dashboard:null,homePlaces:[]});
  }).catch(()=>{});
  const updated=await detailPromise;
  if(p980Sources.active.includes(selected)&&updated){
   const expenses=Array.isArray(updated.expenses)?updated.expenses:[];
   const budgets=Array.isArray(updated.budgets)?updated.budgets:[];
   const spent=expenses.filter(x=>x.type==='expense'||x.type==='deposit').reduce((n,x)=>n+(Number(x.amount)||0),0);
   const global=budgets.filter(x=>x.category==='__GLOBAL__').reduce((n,x)=>n+(Number(x.budget)||0),0);
   const budget=global>0?global:budgets.filter(x=>x.category!=='__GLOBAL__').reduce((n,x)=>n+(Number(x.budget)||0),0);
   if(Number.isFinite(spent)&&Number.isFinite(budget)){
    setP980Sources(prev=>({...prev,homes:{...prev.homes,[selected]:{status:'verified',data:{spent,budget,settings:updated.settings}}}}));
   }
  }
 }
 async function p963OpenTrip(t){
  setCurrent(t.id);setTab('overview');setDetail(null);setP962Preview(null);setP962Error('');
  if(t.id===newTestTripId){
   setP962Busy(true);
   try{
    const d=await managedRead(t.id);
    if(!d?.ok||d.trip_id!==t.id||d.write_enabled!==true||!d.workspace||d.records?.settings?.length!==1)
     throw Error('Neon не потвърди работния тестов източник.');
    const r=d.records;
    const verified={settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]};
    setP962Preview({tripId:t.id,revision:d.revision,archiveRevision:d.archive_revision,archiveCurrent:d.archive_current===true,sourceMode:d.source_mode,writeEnabled:true,detail:verified});
    setDetail(verified);
   }catch(e){setP962Preview(null);setDetail(null);setP962Error('Неуспешно зареждане на данните: '+String(e.message||e));}
   finally{setP962Busy(false)}
   return;
  }
  // Neon-created trips must never enter legacy Drive editors.
  if(![newTestTripId,p963CanaryId].includes(t.id)){
   const manifest=await req('/safe/neon/active-primary-trips').catch(()=>null);
   if(!manifest?.ok){setP962Error('Neon не може да потвърди основния източник.');return;}
   if(manifest.active_trip_ids?.includes(t.id)){
    setP962Busy(true);
    try{p980SetCurrentManaged(t.id,await p980ReadManagedTrip(t.id,true));}
    catch(e){setP962Error('Неуспешно зареждане на данните: '+String(e.message||e));}
    finally{setP962Busy(false)}
    return;
   }
  }
  if(t.id!==p963CanaryId){
   // P98.0: never open legacy Drive editors if Neon has been activated in DB.
   if(['7-те_Рилски_Езера','Schladming_Austria','Бургас','Бургас__2','Бургас__3','ТЕСТ_-_PIxelAPP','ТЕСТ_67_PixelApp'].includes(t.id)){
    setP962Busy(true);
    try{
     const manifest=p980Sources.status==='ready'
      ?{ok:true,active_trip_ids:p980Sources.active}
      :await req('/safe/neon/active-primary-trips');
     if(!manifest?.ok||!Array.isArray(manifest.active_trip_ids))throw Error('Не може да се провери източникът на пътуването.');
     if(manifest.active_trip_ids.includes(t.id)){
      const d=await managedRead(t.id);
      if(!d?.ok||d.production_switched!==true||d.write_enabled!==true||d.source_mode!=='neon_primary_active'||d.trip_id!==t.id||!d.workspace||d.records?.settings?.length!==1)throw Error('Активният Neon източник не е потвърден.');
      const r=d.records;
      const verified={settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]};
      setP962Preview({tripId:t.id,revision:d.revision,archiveRevision:d.archive_revision,archiveCurrent:d.archive_current===true,sourceMode:d.source_mode,writeEnabled:true,detail:verified});
      setDetail(verified);
      return;
     }
     // Not switched: keep the existing normal Drive flow unmodified.
     setDetail(await req(`/trips/${encodeURIComponent(t.id)}`));
    }catch(e){setP962Preview(null);setDetail(null);setP962Error('Отварянето е спряно: '+String(e.message||e));}
    finally{setP962Busy(false)}
    return;
   }
   try{setDetail(await req(`/trips/${encodeURIComponent(t.id)}`))}catch(e){setError(String(e.message||e))}
   return;
  }
  setP962Busy(true);
  try{
   // The backend verifies same live Drive digest, Neon data and current archive.
   // Failure means NO automatic fallback to Drive and NO legacy writers.
   const d=await managedRead(t.id);
   if(!d.ok||!(['verified_pre_cutover','neon_primary_read_only','neon_primary_active'].includes(d.source_mode))||d.production_switched!==Boolean(d.write_enabled)||d.trip_id!==t.id||!d.records||d.records.settings?.length!==1)
    throw Error('Сървърът не потвърди провереното Neon копие.');
   const r=d.records;
   const verified={settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]};
   setP962Preview({tripId:t.id,revision:d.revision,archiveRevision:d.archive_revision,sourceMode:d.source_mode,writeEnabled:d.write_enabled===true,detail:verified});
   setDetail(verified);
  }catch(e){
   setP962Preview(null);setDetail(null);setP962Error('Неуспешна проверка на данните: '+String(e.message||e));
  }finally{setP962Busy(false)}
 }
 // P99.39: Livigno remains visible while a returning window checks for updates.
 // Backend write preflights still enforce concurrent-edit protection.
 useEffect(()=>{
  if(current!==p963CanaryId||!key)return;
  let live=true;
  let inFlight=false;
  let lastChecked=Date.now();
  const checkSilently=async()=>{
   if(!live||inFlight||modal||document.visibilityState!=='visible'||Date.now()-lastChecked<15000)return;
   if(document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]'))return;
   lastChecked=Date.now();inFlight=true;
   try{
    const d=await managedRead(p963CanaryId,true);
    if(!live||!d?.ok||d.trip_id!==p963CanaryId||
       !['verified_pre_cutover','neon_primary_read_only','neon_primary_active'].includes(d.source_mode)||
       d.production_switched!==Boolean(d.write_enabled)||d.records?.settings?.length!==1)return;
    const r=d.records;
    const verified={settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]};
    if(p962Preview?.tripId!==p963CanaryId)return;
    if(p962Preview.revision===d.revision&&p962Preview.archiveRevision===d.archive_revision&&p962Preview.writeEnabled===(d.write_enabled===true))return;
    setDetail(verified);
    setP962Preview(prev=>prev?.tripId===p963CanaryId?{...prev,revision:d.revision,archiveRevision:d.archive_revision,sourceMode:d.source_mode,writeEnabled:d.write_enabled===true,detail:verified}:prev);
   }catch(e){
    // A transient connectivity failure must never blank an already verified view.
    // Subsequent writes still require server-side validation.
   }finally{inFlight=false}
  };
  const onReturn=()=>{void checkSilently()};
  window.addEventListener('focus',onReturn);
  document.addEventListener('visibilitychange',onReturn);
  return()=>{live=false;window.removeEventListener('focus',onReturn);document.removeEventListener('visibilitychange',onReturn)};
 },[current,key,modal,p962Preview?.revision,p962Preview?.archiveRevision,p962Preview?.writeEnabled]);
 async function activateLivignoP985(){
  if(p971Busy||current!==p963CanaryId||p962Preview?.tripId!==current||p962Preview?.writeEnabled||!p971Acknowledged||p971Typed.trim()!=='ВКЛЮЧИ NEON ЗА LIVIGNO')return;
  setP971Busy(true);setP971Error('');
  try{
   const switched=await req('/safe/neon/activate-livigno','POST',{
    trip_id:current,expected_revision:p962Preview.revision,confirmation:p971Typed.trim()
   });
   if(!switched?.ok||!switched.production_switched)throw Error('Сървърът не потвърди превключването.');
   managedReadCache.current.clear();
   setP980Sources(prev=>({...prev,status:'ready',active:Array.from(new Set([...prev.active,current]))}));
   setP971ConfirmOpen(false);setP971Typed('');setP971Acknowledged(false);
   const updated=await managedRead(current,true);
   if(!updated?.ok||updated.source_mode!=='neon_primary_active'||updated.write_enabled!==true||!updated.workspace||updated.records?.settings?.length!==1)throw Error('Превключено е, но новото Neon четене не е потвърдено. Обнови страницата — НЕ повтаряй активирането.');
   const r=updated.records;
   const verified={settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]};
   setP962Preview({tripId:current,revision:updated.revision,archiveRevision:updated.archive_revision,archiveCurrent:updated.archive_current,sourceMode:updated.source_mode,writeEnabled:true,detail:verified});
   setDetail(verified);
  }catch(e){setP971Error('⚠️ '+String(e.message||e)+' Ако превключването вече е било потвърдено, НЕ натискай повторно — обнови приложението.');}
  finally{setP971Busy(false)}
 }
 async function openP962Preview(){
  if(!current||current===newTestTripId||p962Busy)return;
  setP962Busy(true);setP962Error('');setP962Preview(null);
  try{
   const d=await req('/safe/neon/real-trip-preview/'+encodeURIComponent(current));
   if(!d.ok||!d.read_only||!d.exact_match_live_drive||d.production_switched!==false||!d.records||d.trip_id!==current)throw Error('Невалидна проверка на Neon данните.');
   const r=d.records;
   if(!Array.isArray(r.settings)||r.settings.length!==1)throw Error('Липсват настройки в Neon.');
   setP962Preview({tripId:current,revision:d.revision,archiveRevision:d.archive_revision,
    detail:{settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]}});
  }catch(e){setP962Preview(null);setP962Error(String(e.message||e))}
  finally{setP962Busy(false)}
 }
 async function reload(selected=current){
  if(!key)return;
  managedReadCache.current.clear();
  setLoading(true);setError('');
  try{
   // Fetch the trip index FIRST: optional widgets can trigger multiple Drive reads
   // and compete with it on a cold Render instance.
   const freshTrips=await reqWithRetry('/trips');
   if(!Array.isArray(freshTrips))throw Error('Невалиден списък с пътувания от сървъра.');
   setTrips(freshTrips);setDataFreshness('fresh');setCachedAt(Date.now());
   if(freshTrips.length>0)void writeFastCache(key,{trips:freshTrips,dashboard:null,homePlaces:[]});
   // Optional sections start after the trips become available. Their failures
   // must never hide the list or discard a previously successful snapshot.
   const extras=Promise.all([
    req('/dashboard').catch(()=>null),
    req('/home/places').catch(()=>null),
    req('/safe/react-owned-trips').catch(()=>null)
   ]).then(([freshDashboard,placesRaw,ownedRaw])=>{
    if(ownedRaw?.trip_ids)setReactOwnedTrips(ownedRaw.trip_ids);
    const freshPlaces=Array.isArray(placesRaw)?placesRaw:null;
    if(freshDashboard!==null)setDashboard(freshDashboard);
    if(freshPlaces!==null)setHomePlaces(freshPlaces);
    if(freshTrips.length>0&&freshDashboard!==null&&freshPlaces!==null)
     void writeFastCache(key,{trips:freshTrips,dashboard:freshDashboard,homePlaces:freshPlaces});
   });
   // Don't await optional extras for the initial loading indicator.
   void extras;
   if(selected){if(selected===newTestTripId||selected===p963CanaryId||p980Sources.active.includes(selected)){p980SetCurrentManaged(selected,await p980ReadManagedTrip(selected,true))}else{const d=await req(`/trips/${encodeURIComponent(selected)}`);setDetail(d)}}
  }catch(e){if(authMode==='accounts'&&String(e.message||e).startsWith('401:')){sessionStorage.removeItem('pixel_auth_session');setKey('');return;}setError(`Неуспешно обновяване: ${String(e.message||e)}. ${dataFreshness==='cached'?'Показани са последно запазените данни.':''}`)}
  finally{setLoading(false)}
 }
 useEffect(()=>{
  if(!key)return;
  let live=true;
  setReadOnly(true);setDataFreshness('none');setCachedAt(null);
  // Restore first, then request new data; no empty screen during normal reopening.
  (async()=>{
   const cached=await readFastCache(key);
   if(!live)return;
   if(cached){setTrips(cached.trips);setDashboard(cached.dashboard??null);setHomePlaces(cached.homePlaces??[]);setCachedAt(cached.at);setDataFreshness('cached')}
   if(!live)return;
   await reload();
  })();
  fetch(`${apiBase}/health`,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('health');return r.json()}).then(x=>{if(live){setReadOnly(x.read_only!==false);setTestWriteArmed(x.test_write_armed===true)}}).catch(()=>{if(live){setReadOnly(true);setTestWriteArmed(false)}});
  return()=>{live=false};
 },[key]);
 // P89.1: Refresh read-only views when this browser tab becomes active again.
 // This is best-effort UI synchronization; write conflict checks remain server-side.
 useEffect(()=>{
  if(!key)return;
  let disposed=false;
  let inFlight=false;
  let lastChecked=Date.now(); // initial load already runs above
  const refreshOnReturn=async()=>{
   if(disposed||inFlight||document.visibilityState==='hidden'||modal||current===p963CanaryId)return;
   if(Date.now()-lastChecked<2000)return;
   // Avoid overwriting what someone is in the middle of typing or editing.
   const editing=document.querySelector('.task-preview-edit, .task-preview-form input');
   if(editing?.matches?.('.task-preview-edit'))return;
   if(editing?.value?.trim())return;
   const active=document.activeElement;
   if(active?.matches?.('input,textarea,select,[contenteditable="true"]'))return;
   lastChecked=Date.now();inFlight=true;
   try{
    if(current){
     if(current===newTestTripId||current===p963CanaryId||p980Sources.active.includes(current)){
      const verified=await p980ReadManagedTrip(current);
      if(!disposed)p980SetCurrentManaged(current,verified);
     }else{
      const freshDetail=await req(`/trips/${encodeURIComponent(current)}`);
      if(!disposed)setDetail(freshDetail);
     }
    }else{
     const freshTrips=await req('/trips');
     if(!disposed&&Array.isArray(freshTrips)){
      setTrips(freshTrips);
      setDataFreshness('fresh');
      setCachedAt(Date.now());
     }
    }
   }catch(err){
    if(!disposed&&current&&(current===newTestTripId||current===p963CanaryId||p980Sources.active.includes(current))){
     setP962Preview(null);setDetail(null);setP962Error('Неуспешно обновяване на данните: '+String(err.message||err));
    }
   }
   finally{inFlight=false}
  };
  const onFocus=()=>{void refreshOnReturn()};
  const onVisibility=()=>{if(document.visibilityState==='visible')void refreshOnReturn()};
  window.addEventListener('focus',onFocus);
  document.addEventListener('visibilitychange',onVisibility);
  return()=>{disposed=true;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisibility)};
 },[key,current,modal,authMode,p980Sources.active.join('|')]);
 // P99.28: actual committed Neon mutation events, not historical expense dates.
 // A failed read hides the card rather than presenting stale financial activity.
 useEffect(()=>{
  if(!key){setNeonLatest(null);return;}
  let live=true;
  const update=async()=>{
   try{
    const response=await req('/safe/neon/latest-activity');
    if(live)setNeonLatest(response?.ok&&response.activity?response.activity:null);
   }catch(_error){if(live)setNeonLatest(null)}
  };
  void update();
  const focus=()=>{if(document.visibilityState==='visible')void update()};
  window.addEventListener('focus',focus);
  return()=>{live=false;window.removeEventListener('focus',focus)};
 },[key,current,modal]);
 // P99.88: The Home summary has its own verified Neon snapshot. Refresh it
 // on returning from trip details, not only when the browser gets window focus.
 // Otherwise a freshly saved expense can appear inside the trip while Home
 // keeps displaying an older amount from an earlier verified read.
 const p9988PreviousTrip=useRef(null);
 useEffect(()=>{
  const previous=p9988PreviousTrip.current;
  p9988PreviousTrip.current=current;
  if(!key||current||!previous)return;
  const id=previous;
  let cancelled=false;
  const isCanary=id===p963CanaryId;
  const isTest=id===newTestTripId;
  const isActive=p980Sources.active.includes(id);
  if(!isCanary&&!isTest&&!isActive)return;
  // Never silently fall back to the Drive figure while Neon is being checked.
  const checking={status:'checking',data:null,message:''};
  if(isActive)setP980Sources(old=>({...old,homes:{...old.homes,[id]:checking}}));
  else if(isCanary)setP965Home(checking);
  else setP974TestHome(checking);
  const refresh=async()=>{
   try{
    const d=await managedRead(id,true);
    if(!d?.ok||d.trip_id!==id||d.records?.settings?.length!==1||!Array.isArray(d.records?.expenses)||!Array.isArray(d.records?.budgets))throw Error('Neon не потвърди актуалните данни.');
    if(isActive&&(d.source_mode!=='neon_primary_active'||d.production_switched!==true||d.write_enabled!==true))throw Error('Неактивен основен източник.');
    if(isCanary&&!isActive&&(!['verified_pre_cutover','neon_primary_read_only','neon_primary_active'].includes(d.source_mode)||d.production_switched!==Boolean(d.write_enabled)))throw Error('Непотвърден източник.');
    if(isTest&&d.write_enabled!==true)throw Error('Неактивно тестово пътуване.');
    const expenses=d.records.expenses,budgets=d.records.budgets;
    const spent=expenses.filter(r=>r.type==='expense'||r.type==='deposit').reduce((sum,r)=>sum+(Number(r.amount)||0),0);
    const global=budgets.filter(r=>r.category==='__GLOBAL__').reduce((sum,r)=>sum+(Number(r.budget)||0),0);
    const budget=global>0?global:budgets.filter(r=>r.category!=='__GLOBAL__').reduce((sum,r)=>sum+(Number(r.budget)||0),0);
    if(!Number.isFinite(spent)||!Number.isFinite(budget))throw Error('Невалидни финансови стойности.');
    if(cancelled)return;
    const verified={status:'verified',data:{spent,budget,settings:d.records.settings[0]},message:''};
    if(isActive)setP980Sources(old=>({...old,homes:{...old.homes,[id]:verified}}));
    else if(isCanary)setP965Home(verified);
    else setP974TestHome(verified);
   }catch(err){
    if(cancelled)return;
    const blocked={status:'blocked',data:null,message:String(err.message||err)};
    if(isActive)setP980Sources(old=>({...old,homes:{...old.homes,[id]:blocked}}));
    else if(isCanary)setP965Home(blocked);
    else setP974TestHome(blocked);
   }
  };
  void refresh();
  return()=>{cancelled=true};
 },[key,current,p980Sources.active.join('|')]);
 // P98.3: the total on Home must not come from a legacy Drive dashboard
 // once the test trip or a real trip has an authoritative Neon snapshot.
 // Unverified Neon sources render an indeterminate total, never stale Drive money.
 const p983HomeSpent=(()=>{
  let total=0;
  for(const t of trips){
   const isTest=t.id===newTestTripId;
   const isCanary=t.id===p963CanaryId;
   const isActive=p980Sources.active.includes(t.id);
   const state=isTest?p974TestHome:isActive?p980Sources.homes[t.id]:isCanary?p965Home:null;
   if(isTest||isCanary||isActive){
    if(state?.status!=='verified'||!Number.isFinite(Number(state.data?.spent)))return null;
    total+=Number(state.data.spent);
   }else{
    total+=Number(t.spent||0)+expenseDraftDelta(expenseDrafts[t.id]);
   }
  }
  return Number.isFinite(total)?total:null;
 })();
 const chosenRaw=trips.find(x=>x.id===current);
 const chosen=chosenRaw&&p962Preview?.tripId===current&&p962Preview.writeEnabled===true?{...chosenRaw,settings:p962Preview.detail?.settings||chosenRaw.settings}:chosenRaw;
 async function run(job){if(readOnly||dataFreshness!=='fresh'){setError('Режим само за четене: промените са изключени, за да пазим данните.');return;}setError('');try{await job();await reload();setModal('')}catch(e){setError(String(e.message))}}
 const comparisonLoader=React.useCallback(async id=>{
  if(id===newTestTripId||id===p963CanaryId||p980Sources.active.includes(id)){
   const d=await managedRead(id);
   if(!d?.ok||d.trip_id!==id||d.records?.settings?.length!==1||(id!==newTestTripId&&id!==p963CanaryId&&(d.source_mode!=='neon_primary_active'||d.write_enabled!==true)))throw Error('Neon не е потвърден за сравнение.');
   const r=d.records;return {settings:r.settings[0],expenses:r.expenses||[],budgets:r.budgets||[],tasks:r.tasks||[],points:r.points||[],categories:r.categories||[]};
  }
  return req(`/trips/${encodeURIComponent(id)}`);
 },[key,p980Sources.active.join('|')]);
 // P101.14: Completed-trip mileage uses each trip's authoritative details,
 // including Neon-managed trips, instead of the legacy-only /dashboard total.
 const [completedKmSummary,setCompletedKmSummary]=useState(null);
 useEffect(()=>{
  let cancelled=false;
  if(!key||!Array.isArray(trips)||!trips.length){setCompletedKmSummary(null);return()=>{cancelled=true}};
  setCompletedKmSummary(null);
  (async()=>{
   let total=0,failed=0;
   // Limit concurrent requests to avoid overloading Render on first load.
   for(let i=0;i<trips.length;i+=3){
    const batch=await Promise.allSettled(trips.slice(i,i+3).map(t=>comparisonLoader(t.id)));
    if(cancelled)return;
    batch.forEach((result,j)=>{
     if(result.status!=='fulfilled'){failed++;return}
     const detail=result.value||{},s=detail.settings||{};
     // Count only explicitly completed trips, never merely past end dates.
     const done=String(s.trip_finished||'').trim().toLowerCase()==='да'||Number(s.end_km||0)>0;
     if(!done)return;
     const start=Number(s.start_km),end=Number(s.end_km);
     if(Number.isFinite(start)&&Number.isFinite(end)&&end>start){total+=end-start;return}
     const rows=detail.expenses||[];
     const last=Math.max(0,...rows.filter(r=>r.type==='expense').map(r=>Number(r.current_km)||0));
     if(Number.isFinite(start)&&last>start)total+=last-start;
    });
   }
   if(!cancelled)setCompletedKmSummary(failed?null:Math.round(total*10)/10);
  })();
  return()=>{cancelled=true};
 },[key,trips,comparisonLoader]);

 async function connect(e){
  e.preventDefault();if(authBusy)return;setAuthError('');
  if(authMode==='accounts'){
   setAuthBusy(true);
   try{
    const response=await authFetch(`${apiBase}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:authUser.trim(),password:authPassword})},18000);
    if(!response.ok)throw Error(response.status===401?'Неправилно потребителско име или парола.':`Входът не е потвърден (HTTP ${response.status}). Провери връзката на сървъра с Google Drive.`);
    const result=await response.json();
    if(!result?.token)throw Error('Сървърът не върна валидна сесия.');
    sessionStorage.setItem('pixel_auth_session',result.token);sessionStorage.removeItem('pixel_api_key');
    setAuthPassword('');setProfileUser(result.username||'');sessionStorage.setItem('pixel_account_name',result.username||'');setKey(result.token);
   }catch(err){setAuthError(String(err.message||err))}
   finally{setAuthBusy(false)}
   return;
  }
  const value=entry.trim();if(!value)return;sessionStorage.setItem('pixel_api_key',value);setKey(value);setEntry('');
 }
 async function archiveTrip(t){
  if(archiveBusy)return;
  setArchivePending(null);
  setArchiveBusy(t.id);
  try{
   const proof=await req(`/safe/trip-archive-preflight/${encodeURIComponent(t.id)}`);
   if(proof.archived)throw Error('Пътуването вече е архивирано.');
   await req('/safe/trip-archive','POST',{trip_id:t.id,confirmation:t.id,expected_settings_sha256:proof.settings_sha256});
   localStorage.removeItem(FAST_CACHE_KEY);
   setArchiveReveal('');
   if(current===t.id){setCurrent(null);setDetail(null)}
   await reload(null);
  }catch(e){setError('Архивирането е отказано: '+String(e.message||e));window.alert('Архивирането не е потвърдено. Обнови данните и провери. '+String(e.message||e))}
  finally{setArchiveBusy('')}
 }
 async function verifyP990Trip(){
  if(p990Busy||!p990Trip)return;
  setP990Busy(true);setP990Message('');setP990Verified(null);setP990Confirm(false);setP990Text('');
  try{
   const manifest=await req('/safe/neon/active-primary-trips');
   if(manifest.active_trip_ids?.includes(p990Trip))throw Error('Пътуването вече работи с Neon. Обнови приложението.');
   const result=await req('/safe/neon/real-trip-preview/'+encodeURIComponent(p990Trip));
   if(!result?.ok||!result.read_only||!result.exact_match_live_drive||result.production_switched!==false||result.archive_current!==true||Number(result.revision)!==1||Number(result.archive_revision)<1||result.trip_id!==p990Trip)
    throw Error('Neon, оригиналът и архивът не са потвърдени. Не е превключено.');
   setP990Verified({tripId:p990Trip,revision:result.revision,archiveRevision:result.archive_revision});
  }catch(e){setP990Message('⚠️ '+String(e.message||e));}
  finally{setP990Busy(false)}
 }
 async function activateP990Trip(){
  const v=p990Verified;
  if(p990Busy||!v||v.tripId!==p990Trip||!p990Confirm||p990Text!==`ВКЛЮЧИ NEON ЗА ${p990Trip}`)return;
  setP990Busy(true);setP990Message('');
  try{
   const response=await req('/safe/neon/activate-real-trip','POST',{trip_id:p990Trip,expected_revision:v.revision,confirmation:p990Text});
   if(!response?.ok||!response.production_switched)throw Error('Сървърът не потвърди активиране.');
   managedReadCache.current.clear();
   const d=await managedRead(p990Trip,true);
   if(!d?.ok||d.source_mode!=='neon_primary_active'||d.write_enabled!==true||!d.workspace)
    throw Error('Превключването е записано, но прочитът не е потвърден. Обнови; НЕ повтаряй.');
   setP980Sources(prev=>({...prev,status:'ready',active:Array.from(new Set([...prev.active,p990Trip]))}));
   setP990Message('✅ '+p990Trip+' вече използва Neon. Drive остава архив и галерия.');
   setP990Verified(null);setP990Text('');setP990Confirm(false);
  }catch(e){setP990Message('⚠️ '+String(e.message||e)+' Не повтаряй операцията при неизвестно състояние; обнови приложението.');setP990Verified(null);}
  finally{setP990Busy(false)}
 }
 // Read ONLY the authoritative Neon workspaces, after explicit opening.
 // A failed trip is named explicitly instead of silently showing a partial library as complete.
 async function loadFavoriteLibrary(){
  if(favoriteLibraryLoading)return;
  setFavoriteLibraryLoading(true);setFavoriteLibraryError('');setFavoriteLibraryMissing([]);
  try{
   if(p980Sources.status!=='ready')throw Error('Проверката на Neon още не е завършила. Опитай отново.');
   const ids=trips.filter(t=>p980Sources.active.includes(t.id)||t.id===newTestTripId).map(t=>t.id);
   if(!ids.length){setFavoriteLibraryItems([]);return;}
   const all=[];const missing=[];
   // Limit concurrency so the shared Render server is not flooded with requests.
   for(let i=0;i<ids.length;i+=3){
    const group=await Promise.all(ids.slice(i,i+3).map(async id=>{
     try{
      const d=await p980ReadManagedTrip(id,true);
      return {id,points:d.detail.points};
     }catch(e){return {id,error:String(e.message||e)}};
    }));
    for(const x of group){
     if(x.error){missing.push(x.id);continue;}
     const trip=trips.find(t=>t.id===x.id);
     (x.points||[]).forEach((raw,index)=>{
      const point=raw?.data||raw;
      const lat=Number(point?.lat),lon=Number(point?.lon);
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
      const title=String(point?.title||'').trim();
      if(!title||title.startsWith('3b:')&&['purple','orange'].includes(String(point.color||'').toLowerCase()))return;
      // Neon favorites use blue / favorite; exclude route markers.
      if(!(String(point.stop_type||'').toLowerCase()==='favorite'||String(point.color||'').toLowerCase()==='blue'))return;
      all.push({tripId:x.id,tripName:trip?.name||x.id,title,lat,lon,index});
     });
    }
   }
   setFavoriteLibraryItems(all);setFavoriteLibraryMissing(missing);
  }catch(e){setFavoriteLibraryError(String(e.message||e))}
  finally{setFavoriteLibraryLoading(false)}
 }
 // P99.18: one home library with the existing overview map's points and Neon favorite detail.
 // Read-only merge; the map's existing points remain available even if a Neon read fails.
 const favoriteLibraryCombined=(()=>{
  const out=[];const byPosition=new Map();
  const signature=p=>String(p.tripId)+'|'+p.lat.toFixed(5)+'|'+p.lon.toFixed(5);
  for(const [index,raw] of (homePlaces||[]).entries()){
   const lat=Number(raw?.lat),lon=Number(raw?.lon);
   if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
   const tripId=String(raw.trip_id||raw.tripId||'home');
   const entry={tripId,tripName:String(raw.trip_name||raw.tripName||trips.find(t=>t.id===tripId)?.name||tripId),title:String(raw.title||'Място'),lat,lon,index:'h'+index,favorite:false,photoUrl:String(raw.photo_url||raw.image_url||raw.thumbnail_url||''),country:String(raw.country||'').trim()};
   const key=signature(entry);if(!byPosition.has(key)){out.push(entry);byPosition.set(key,entry)}
  }
  for(const p of favoriteLibraryItems){
   const key=signature(p),existing=byPosition.get(key);
   if(existing){existing.favorite=true;existing.title=p.title||existing.title;existing.tripName=p.tripName||existing.tripName}
   else {const entry={...p,favorite:true};out.push(entry);byPosition.set(key,entry)}
  }
  return out;
 })();

 // P99.19: countries are resolved only on explicit action; cached locally, never guessed from trip names.
 const placesCountryKey=p=>p.lat.toFixed(3)+','+p.lon.toFixed(3);
 const placesCountryFor=p=>p.country||placesCountryInfo[placesCountryKey(p)]?.name||'';
 const placesPast= favoriteLibraryCombined.filter(p=>{const t=trips.find(t=>t.id===p.tripId);return t&&tripState(t)==='finished'&&!/^(тест|test)[_\s-]/i.test(String(t.name||t.id))});
 const placesPastCountries=[...new Set(placesPast.map(placesCountryFor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'bg'));
 const placesPastUnresolved=placesPast.filter(p=>!placesCountryFor(p)).length;
 async function resolvePlacesCountries(){
  if(placesCountryBusy)return;
  setPlacesCountryBusy(true);setPlacesCountryStatus('');
  const cacheId='pixel_places_country_v1';
  const stored=(()=>{try{return JSON.parse(localStorage.getItem(cacheId)||'{}')}catch{return {}}})();
  const resolved={...stored,...placesCountryInfo};
  const unique=new Map();
  for(const p of favoriteLibraryCombined){if(!p.country&&!resolved[placesCountryKey(p)])unique.set(placesCountryKey(p),p)}
  const pending=[...unique.values()];let succeeded=0,failed=0;
  try{
   for(const [i,p] of pending.entries()){
    setPlacesCountryStatus(`Проверявам местоположенията: ${i+1} от ${pending.length}`);
    try{
     // Public Nominatim requires at most one request per second; don't parallelize.
     const url=`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(p.lat)}&lon=${encodeURIComponent(p.lon)}&zoom=3&addressdetails=1&accept-language=bg`;
     const response=await fetch(url,{headers:{Accept:'application/json'}});
     if(!response.ok)throw Error('HTTP '+response.status);
     const json=await response.json();const name=String(json?.address?.country||'').trim();
     if(name){resolved[placesCountryKey(p)]={name};succeeded++}else failed++;
    }catch{failed++}
    setPlacesCountryInfo({...resolved});
    try{localStorage.setItem(cacheId,JSON.stringify(resolved))}catch{}
    if(i<pending.length-1)await new Promise(done=>setTimeout(done,1200));
   }
   setPlacesCountryStatus(failed?`Установени ${succeeded} местоположения; ${failed} остават непотвърдени.`:'Държавите са обновени.');
  }finally{setPlacesCountryBusy(false)}
 }
 useEffect(()=>{try{const stored=JSON.parse(localStorage.getItem('pixel_places_country_v1')||'{}');setPlacesCountryInfo(stored)}catch{}},[]);
 useEffect(()=>{if(key&&p980Sources.status==='ready'&&trips.length&&!placesAutoloaded.current){placesAutoloaded.current=true;void loadFavoriteLibrary()}},[key,p980Sources.status,trips.length]);
 const favoriteLibraryTrips=[...new Map(favoriteLibraryCombined.map(x=>[x.tripId,x.tripName])).entries()];
 const favoriteLibraryFiltered=favoriteLibraryCombined.filter(x=>
  (favoriteLibraryScope==='all'||x.favorite)&&
  (favoriteLibraryTrip==='all'||favoriteLibraryTrip===x.tripId)&&
  (!favoriteLibrarySearch.trim()||[x.title,x.tripName].join(' ').toLocaleLowerCase('bg').includes(favoriteLibrarySearch.trim().toLocaleLowerCase('bg'))));
 // P99.51: resolve the source point anew. Never trust home-list indexes for mutation.
 async function p9951PlaceAction(place,operation,values={}){
  if(placeActionBusy)return;
  if(!p980Sources.active.includes(place.tripId)){
   setPlaceActionMessage('Това място е само за преглед. Редакциите са налични за активните Neon пътувания.');return;
  }
  setPlaceActionBusy(true);setPlaceActionMessage('');
  try{
   const latest=await p980ReadManagedTrip(place.tripId,true);
   if(latest.source.write_enabled!==true||!Number.isInteger(Number(latest.source.revision)))throw Error('Няма потвърдено право за запис.');
   const settings=latest.detail.settings||{};
   if((String(settings.trip_finished||'').toLowerCase()==='да'||Number(settings.end_km||0)>0)&&settings.temporary_unlocked!==true)throw Error('Пътуването е заключено.');
   const list=(latest.detail.points||[]).map(x=>x?.data||x).filter(x=>!(String(x.title||'').startsWith('3b:')&&['purple','orange'].includes(String(x.color||'').toLowerCase())));
   const matches=list.map((x,i)=>({x,i})).filter(({x})=>String(x.title||'').trim()===place.title&&Math.abs(Number(x.lat)-place.lat)<0.00001&&Math.abs(Number(x.lon)-place.lon)<0.00001&&(String(x.stop_type||'').toLowerCase()==='favorite'||String(x.color||'').toLowerCase()==='blue'));
   if(matches.length!==1)throw Error('Мястото е променено или не може да бъде определено еднозначно. Обнови библиотеката.');
   const {i:index}=matches[0];
   const title=operation==='edit'?String(values.title||'').trim():place.title;
   const lat=operation==='edit'?Number(values.lat):place.lat;
   const lon=operation==='edit'?Number(values.lon):place.lon;
   if(operation==='edit'&&(!title||title.length>150||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180))throw Error('Въведи валидно име и координати.');
   await req('/safe/neon/points-action','POST',{trip_id:place.tripId,kind:'favorite',operation,expected_revision:latest.source.revision,index,title,lat,lon});
   managedReadCache.current.delete(place.tripId);
   // Keep the previously loaded home overview consistent after a confirmed write.
   setHomePlaces(prev=>prev.flatMap(raw=>{
    const rid=String(raw.trip_id||raw.tripId||'home');
    const same=rid===place.tripId&&Math.abs(Number(raw.lat)-place.lat)<0.00001&&Math.abs(Number(raw.lon)-place.lon)<0.00001;
    if(!same)return [raw];
    if(operation==='delete')return [];
    return [{...raw,title,lat,lon}];
   }));
   setPlaceEditor(null);setPlaceSwipeOpen('');setFavoriteLibrarySelected(null);
   // Refresh only after a confirmed write; failures never silently hide a place.
   await loadFavoriteLibrary();
   setPlaceActionMessage(operation==='delete'?'Мястото е изтрито.':'Мястото е редактирано.');
  }catch(e){setPlaceActionMessage('⚠️ '+String(e.message||e))}
  finally{setPlaceActionBusy(false)}
 }
 function p9951Edit(place){setPlaceSwipeOpen('');setPlaceEditor({place,title:place.title,lat:String(place.lat),lon:String(place.lon)});}
 function p9951Delete(place){if(window.confirm('Да изтрия „'+place.title+'“ от '+place.tripName+'?'))void p9951PlaceAction(place,'delete');}
 async function checkBackupHealth(){
  setBackupHealth({status:'loading',items:[],message:''});
  try{
   const active=await req('/safe/neon/active-primary-trips');
   const ids=Array.isArray(active?.active_trip_ids)?active.active_trip_ids:[];
   // Only check server-confirmed active Neon trips, not legacy Drive ones.
   if(!ids.length){setBackupHealth({status:'ready',items:[],message:'Няма потвърдени активни Neon пътувания.'});return;}
   const checked=await Promise.all(ids.map(async id=>{
    try{return {id,data:await req('/safe/neon/backup-health/'+encodeURIComponent(id))}}
    catch(err){return {id,error:String(err?.message||err)}}
   }));
   setBackupHealth({status:'ready',items:checked,message:''});
  }catch(err){setBackupHealth({status:'error',items:[],message:String(err?.message||err)})}
 }
 async function loadFinishedManagement(){
  setFinishedManagement(v=>({...v,status:'loading',message:''}));
  try{const d=await req('/safe/neon/finished-management');setFinishedManagement({status:'ready',trips:d.trips||[],message:''})}
  catch(err){setFinishedManagement({status:'error',trips:[],message:String(err?.message||err)})}
 }
 async function changeFinishedManagement(item){
  if(finishedBusy)return;
  const title=trips.find(t=>t.id===item.trip_id)?.name||item.trip_id.replaceAll('_',' ');
  const unlock=!item.unlocked;
  if(!window.confirm(unlock?`Временно отключване на „${title}“ за корекции? Пътуването остава приключено и може да бъде заключено отново.`:`Заключване на „${title}“? След това корекциите отново ще бъдат недостъпни.`))return;
  setFinishedBusy(true);
  try{
   await req('/safe/neon/finished-management','POST',{trip_id:item.trip_id,expected_revision:item.revision,unlock,confirmation:unlock?'ОТКЛЮЧИ ПЪТУВАНЕТО':'ЗАКЛЮЧИ ПЪТУВАНЕТО'});
   await loadFinishedManagement();
   void req('/trips').then(data=>{if(Array.isArray(data))setTrips(data)}).catch(()=>{});
   setFinishedManagement(v=>({...v,message:unlock?'✅ Временно отключено. След корекциите заключи отново.':'✅ Пътуването е заключено отново.'}));
  }catch(err){const failure='⚠️ '+String(err?.message||err);await loadFinishedManagement();setFinishedManagement(v=>({...v,message:failure}))}
  finally{setFinishedBusy(false)}
 }
 async function loadTripManagement(){
  setTripManage(v=>({...v,status:'loading',message:''}));
  try{
   const data=await req('/safe/neon/trip-management');
   if(!data?.ok||!Array.isArray(data.trips))throw Error('Неуспешно зареждане на пътуванията.');
   setTripManage({status:'ready',trips:data.trips,message:''});
   // Keep a current selection only if it still exists.
   const selected=data.trips.find(t=>t.trip_id===tripManageId)||data.trips[0];
   setTripManageId(selected?.trip_id||'');
   setTripManageName(selected?.name||'');
   setP9969Start((selected?.start_date||'').split('.').reverse().join('-'));
   setP9969End((selected?.end_date||'').split('.').reverse().join('-'));
  }catch(e){setTripManage({status:'error',trips:[],message:String(e.message||e)})}
 }
 async function p9969SaveDates(){
  if(tripManageBusy)return;
  const item=tripManage.trips.find(t=>t.trip_id===tripManageId);
  if(!item)return;
  if(item.dates_locked){setTripManage(v=>({...v,message:'🔒 Първо отключи приключеното пътуване.'}));return;}
  if(!item.backup_current){setTripManage(v=>({...v,message:'Нужен е актуален архив. Обнови списъка.'}));return;}
  if(!p9969Start||!p9969End||p9969Start>p9969End){setTripManage(v=>({...v,message:'Въведи валиден период — крайната дата не може да е по-рано.'}));return;}
  const asBG=s=>s.split('-').reverse().join('.');
  const start_date=asBG(p9969Start),end_date=asBG(p9969End);
  if(start_date===item.start_date&&end_date===item.end_date)return;
  if(!window.confirm(`Промяна на датите на „${item.name}“\n\n${item.start_date} – ${item.end_date} → ${start_date} – ${end_date}\n\nЩе се преизчислят обратният брояч и дневният темп. Разходите и бюджетът остават непроменени. Продължаваш ли?`))return;
  setTripManageBusy(true);setTripManage(v=>({...v,message:''}));
  try{
   await req('/safe/neon/trip-dates','POST',{trip_id:item.trip_id,expected_revision:item.revision,start_date,end_date,confirmation:'ПРОМЕНИ ДАТИТЕ'});
   managedReadCache.current.delete(item.trip_id);
   const [fresh,updated]=await Promise.all([req('/trips'),req('/safe/neon/trip-management')]);
   if(Array.isArray(fresh)){setTrips(fresh);setDataFreshness('fresh');setCachedAt(Date.now());if(fresh.length)void writeFastCache(key,{trips:fresh,dashboard:null,homePlaces:[]});}
   setTripManage({status:'ready',trips:updated.trips||[],message:'✅ Датите са променени. Архивът се обновява автоматично.'});
   const latest=(updated.trips||[]).find(t=>t.trip_id===item.trip_id);
   setP9969Start((latest?.start_date||'').split('.').reverse().join('-'));setP9969End((latest?.end_date||'').split('.').reverse().join('-'));
  }catch(e){setTripManage(v=>({...v,message:'⚠️ '+String(e.message||e)+' Обнови списъка преди нов опит.'}));}
  finally{setTripManageBusy(false)}
 }
 async function changeTripManagement(operation){
  if(tripManageBusy)return;
  const item=tripManage.trips.find(x=>x.trip_id===tripManageId);
  if(!item)return;
  const rename=operation==='rename';
  const name=tripManageName.replace(/\s+/g,' ').trim();
  if(rename&&(!name||name.length<2||name.length>80)){
   setTripManage(v=>({...v,message:'Името трябва да е между 2 и 80 знака.'}));return;
  }
  if(!rename&&!item.can_delete)return;
  if(!item.backup_current){setTripManage(v=>({...v,message:'Нужен е актуален проверен архив. Обнови списъка.'}));return;}
  const ok=window.confirm(rename
   ?`Промяна на името на „${item.name}“ на „${name}“? Данните остават свързани със същото пътуване.`
   :`Изтриване на „${item.name}“?\n\nПътуването и записаните в него данни ще бъдат премахнати от приложението. Действието не може да бъде отменено.`);
  if(!ok)return;
  // The server still requires the exact confirmation phrase. Only the extra typing is removed.
  const confirmation=rename?'':`ИЗТРИЙ ${item.trip_id}`;
  setTripManageBusy(true);setTripManage(v=>({...v,message:''}));
  try{
   await req('/safe/neon/trip-management','POST',{
    trip_id:item.trip_id,expected_revision:item.revision,operation,
    display_name:rename?name:'',confirmation
   });
   // No full page reload, and do not clear open trips / drafts.
   managedReadCache.current.delete(item.trip_id);
   const fresh=await req('/trips');
   if(Array.isArray(fresh)){setTrips(fresh);setDataFreshness('fresh');setCachedAt(Date.now());
    if(fresh.length)void writeFastCache(key,{trips:fresh,dashboard:null,homePlaces:[]});
    else localStorage.removeItem(FAST_CACHE_KEY);
   }
   if(!rename){
    setP980Sources(prev=>({...prev,active:prev.active.filter(id=>id!==item.trip_id),
     homes:Object.fromEntries(Object.entries(prev.homes).filter(([id])=>id!==item.trip_id))}));
    if(quickTripId===item.trip_id)setQuickTripId('');
   }
   const updated=await req('/safe/neon/trip-management');
   setTripManage({status:'ready',trips:updated.trips||[],message:rename?'✅ Името е променено.':'✅ Пътуването е изтрито успешно.'});
   const next=(updated.trips||[]).find(t=>t.trip_id===item.trip_id)||(updated.trips||[])[0];
   setTripManageId(next?.trip_id||'');setTripManageName(next?.name||'');setP9969Start((next?.start_date||'').split('.').reverse().join('-'));setP9969End((next?.end_date||'').split('.').reverse().join('-'));
  }catch(e){
   const message='⚠️ '+String(e.message||e)+' Обнови списъка преди повторен опит.';
   setTripManage(v=>({...v,message}));
  }finally{setTripManageBusy(false)}
 }
 function logout(){setFavoriteLibraryOpen(false);setFavoriteLibraryItems([]);setFavoriteLibraryMissing([]);setP962Preview(null);setProfileOpen(false);setProfileUser('');sessionStorage.removeItem('pixel_account_name');sessionStorage.removeItem('pixel_api_key');sessionStorage.removeItem('pixel_auth_session');localStorage.removeItem(FAST_CACHE_KEY);setKey('');setTrips([]);setExpenseDrafts({});setDataFreshness('none');}
 if(authMode==='checking'||authMode==='error'||!key)return <main className="auth"><div className="p9985-brand-lockup"><img className="pixelapp-header-car" src="/pixelapp-header-car.png" alt="" aria-hidden="true"/><div className="p9985-brand-copy"><div className="brand"><span>PixelApp</span></div><div className="sub">Travel Manager</div></div></div><section className="panel"><h3>{authMode==='accounts'?'Вход в профила':authMode==='legacy'?'Личен достъп':'Проверка на връзката'}</h3>{authMode==='error'?<><p role="alert" className="error">{authConfigError}</p><p>Опитай отново. Ако проблемът продължи, провери дали Render е Live и дали адресът на API е правилен.</p><button type="button" onClick={()=>setAuthRetry(n=>n+1)}>Провери отново</button></>:authMode==='checking'?<p>Проверявам какъв вход използва сървърът…</p>:<form onSubmit={connect}>{authMode==='accounts'?<><input autoComplete="username" value={authUser} onChange={e=>setAuthUser(e.target.value)} placeholder="Потребителско име" required/><input type="password" autoComplete="current-password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="Парола" required/></>:<><p>Въведи личния API ключ. Google токените не се въвеждат тук.</p><input type="password" autoComplete="off" value={entry} onChange={e=>setEntry(e.target.value)} placeholder="API ключ" required/></>}<button disabled={authBusy}>{authBusy?'Проверявам входа…':'Влез'}</button></form>}{authError&&authMode!=='error'&&<p className="error" role="alert">{authError}</p>}</section></main>;
 return <main className="app"><header className={'p999-app-header'+((current||comparisonOpen)?' p9911-compact-trip-header':'')}>
 {(current||comparisonOpen)&&<button type="button" className="p9911-home-link" title="Към началния екран" aria-label="Начало" onClick={()=>{if(current){setCurrent(null);setDetail(null)}else{setComparisonOpen(false)}}}><ArrowLeft size={18}/><span>Начало</span></button>}
 <div className="p9985-brand-lockup"><img className="pixelapp-header-car" src="/pixelapp-header-car.png" alt="" aria-hidden="true"/><div className="p9985-brand-copy"><div className="brand"><span>PixelApp</span></div><div className="sub">Travel Manager</div></div></div>
 {!current&&!comparisonOpen&&!modal&&<details className="p999-gear-menu"><summary title="Настройки и действия" aria-label="Отвори меню с настройки, обновяване и изход"><Settings size={23} strokeWidth={2.2} aria-hidden="true"/></summary><div className="p999-gear-items"><button type="button" onClick={e=>{setAdminOpen(v=>!v);e.currentTarget.closest('details').open=false}}>⚙️ {adminOpen?'Затвори настройки':'Настройки'}</button><button type="button" onClick={e=>{e.currentTarget.closest('details').open=false;reload()}}><RefreshCcw size={17}/> Обнови</button><button type="button" onClick={logout}><LogOut size={17}/> Изход</button></div></details>}
 </header>
 <style>{`.p999-app-header.p9911-compact-trip-header{min-height:62px!important;padding:6px 80px 8px!important;box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important}.p9911-compact-trip-header .brand{font-size:clamp(21px,5vw,28px)!important;line-height:1.08!important;margin:0!important}.p9911-compact-trip-header .sub{font-size:10px!important;line-height:1.15!important;margin-top:1px!important}.p9911-home-link{position:absolute!important;left:4px!important;top:50%!important;transform:translateY(-50%)!important;display:inline-flex!important;align-items:center!important;gap:4px!important;padding:10px 7px!important;min-height:40px!important;border:0!important;box-shadow:none!important;background:transparent!important;color:inherit!important;font:inherit!important;font-size:12px!important;cursor:pointer!important;z-index:3!important}.p9911-home-link:hover{color:#67d4f5!important}.p9911-home-link:focus-visible{outline:2px solid #67d4f5!important;outline-offset:1px!important;border-radius:7px!important}@media(max-width:370px){.p999-app-header.p9911-compact-trip-header{padding-left:72px!important;padding-right:72px!important}.p9911-home-link{font-size:11px!important;gap:2px!important}}.p9910-countdown-space{margin-top:24px!important}.p9910-countdown-space>.p40-countdown{margin-top:0!important}.p999-app-header{position:relative!important;overflow:visible!important;padding-right:52px!important}.p999-gear-menu{position:absolute;top:12px;right:10px;z-index:90}.p999-gear-menu>summary{all:unset;box-sizing:border-box;display:flex!important;align-items:center!important;justify-content:center!important;width:36px!important;height:36px!important;cursor:pointer!important;color:inherit!important;background:transparent!important;border:0!important;border-radius:0!important;padding:0!important;line-height:1!important;list-style:none!important;box-shadow:none!important;overflow:visible!important}.p999-gear-menu>summary::-webkit-details-marker{display:none}.p999-gear-menu>summary:hover{color:#67d4f5!important}.p999-gear-menu>summary:focus-visible{outline:2px solid #67d4f5!important;outline-offset:2px}.p999-gear-items{position:absolute;right:0;top:calc(100% + 8px);width:min(225px,calc(100vw - 24px));box-sizing:border-box;padding:7px;border-radius:13px;background:var(--card,#142533);border:1px solid rgba(135,184,211,.45);box-shadow:0 14px 40px rgba(0,0,0,.42);z-index:100;display:grid;gap:4px}.p999-gear-items button{display:flex;align-items:center;gap:9px;text-align:left;width:100%;padding:11px 12px;border-radius:9px;background:transparent;border:0;color:inherit;font:inherit}.p999-gear-items button:hover,.p999-gear-items button:focus-visible{background:rgba(122,184,210,.16)}`}</style>
 
 {!current&&!comparisonOpen&&profileOpen&&authMode==='accounts'&&<MyProfile username={profileUser} onChangePassword={payload=>req('/auth/change-password','POST',payload)} onLogout={logout} onClose={()=>setProfileOpen(false)}/>}
 {!current&&!comparisonOpen&&adminOpen&&<section id="pixelapp-admin-settings" className="p881-admin-inline" aria-label="Настройки на PixelApp"><div className="dialog p37-admin-dialog"><div className="dialoghead"><h3>⚙️ Настройки на PixelApp</h3><button type="button" className="ghost" onClick={()=>setAdminOpen(false)} aria-label="Затвори">✕</button></div><div className="p37-admin-content"><div className="pixelapp-settings-group"><h4>🎨 Външен вид</h4><select id="pixelapp-skin-select" value={skin} onChange={e=>changeSkin(e.target.value)}><option value="standard">Стандартен · Синьо</option><option value="graphite">Графит 2.0 · Премиум</option><option value="slate">Slate · Светъл</option><option value="ocean">Ocean Blue · Син</option><option value="obsidian">Obsidian · Почти черен</option><option value="blackgrey">Black & Grey · Матов</option><option value="liquid">Liquid Glass · Стъклен</option><option value="yellow">Yellow Night · Златист</option></select><div className="p998-home-setting"><label htmlFor="p998-home-layout">Изглед на пътуванията</label><select id="p998-home-layout" value={homeLayout} onChange={e=>{const next=e.target.value==='preview'?'preview':'classic';setHomeLayout(next);try{localStorage.setItem('pixelapp_home_layout_p997',next)}catch{}}}><option value="classic">Класически</option><option value="preview">Нов изглед · Тестов</option></select><small className="muted">Променя само картите на началната страница. Можеш да върнеш класическия изглед по всяко време.</small></div></div><div className="pixelapp-settings-group"><h4>🔐 Приключени пътувания</h4><button type="button" className="p37-admin-action" disabled={finishedManagement.status==='loading'||finishedBusy} onClick={()=>void loadFinishedManagement()}>{finishedManagement.status==='loading'?'Проверявам…':'Покажи приключените'}</button>{finishedManagement.message&&<p className="muted" role="status">{finishedManagement.message}</p>}{finishedManagement.status==='ready'&&finishedManagement.trips.length===0&&<p className="muted">Няма приключени пътувания за управление.</p>}{finishedManagement.trips.map(item=><div key={item.trip_id} style={{borderTop:'1px solid rgba(139,177,200,.25)',padding:'10px 0',display:'grid',gap:7}}><strong>{trips.find(t=>t.id===item.trip_id)?.name||item.trip_id.replaceAll('_',' ')}</strong><small className="muted">{item.unlocked?'🔓 Временно отключено':'🔒 Приключено · заключено'}</small><button type="button" className="p37-admin-action" disabled={finishedBusy||(!item.unlocked&&!item.archive_current)} onClick={()=>void changeFinishedManagement(item)}>{finishedBusy?'Записвам…':item.unlocked?'🔒 Заключи отново':'🔓 Временно отключи'}</button>{!item.unlocked&&!item.archive_current&&<small className="muted">Преди отключване изчакай актуален проверен архив и натисни „Покажи приключените“ отново.</small>}</div>)}</div><div className="pixelapp-settings-group"><h4>🧳 Управление на пътуванията</h4><button type="button" className="p37-admin-action" disabled={tripManage.status==='loading'||tripManageBusy} onClick={()=>void loadTripManagement()}>{tripManage.status==='loading'?'Зареждам…':'Покажи пътуванията'}</button>{tripManage.status==='ready'&&tripManage.trips.length===0&&<p className="muted">Няма пътувания за управление.</p>}{tripManage.status==='ready'&&tripManage.trips.length>0&&<><label htmlFor="p9960-trip">Избери пътуване</label><select id="p9960-trip" value={tripManageId} disabled={tripManageBusy} onChange={e=>{const selected=tripManage.trips.find(t=>t.trip_id===e.target.value);setTripManageId(e.target.value);setTripManageName(selected?.name||'');setP9969Start((selected?.start_date||'').split('.').reverse().join('-'));setP9969End((selected?.end_date||'').split('.').reverse().join('-'));setTripManage(v=>({...v,message:''}))}}>{tripManage.trips.map(t=><option key={t.trip_id} value={t.trip_id}>{t.name}</option>)}</select><label htmlFor="p9960-name">Име на пътуването</label><input id="p9960-name" value={tripManageName} maxLength={80} disabled={tripManageBusy} onChange={e=>setTripManageName(e.target.value)}/><button type="button" className="p37-admin-action" disabled={tripManageBusy||!tripManage.trips.find(t=>t.trip_id===tripManageId)?.backup_current||tripManageName.trim()===tripManage.trips.find(t=>t.trip_id===tripManageId)?.name} onClick={()=>void changeTripManagement('rename')}>✎ Запази името</button><div className="p9969-date-editor"><strong>📅 Дати на пътуването</strong><div className="p9969-date-fields"><label>От<input type="date" value={p9969Start} disabled={tripManageBusy||tripManage.trips.find(t=>t.trip_id===tripManageId)?.dates_locked} onChange={e=>setP9969Start(e.target.value)}/></label><label>До<input type="date" value={p9969End} disabled={tripManageBusy||tripManage.trips.find(t=>t.trip_id===tripManageId)?.dates_locked} onChange={e=>setP9969End(e.target.value)}/></label></div><button type="button" className="p37-admin-action" disabled={tripManageBusy||tripManage.trips.find(t=>t.trip_id===tripManageId)?.dates_locked||!tripManage.trips.find(t=>t.trip_id===tripManageId)?.backup_current||!p9969Start||!p9969End||p9969End<p9969Start||(p9969Start===((tripManage.trips.find(t=>t.trip_id===tripManageId)?.start_date||'').split('.').reverse().join('-'))&&p9969End===((tripManage.trips.find(t=>t.trip_id===tripManageId)?.end_date||'').split('.').reverse().join('-')))} onClick={()=>void p9969SaveDates()}>📅 Запази датите</button>{tripManage.trips.find(t=>t.trip_id===tripManageId)?.dates_locked&&<small className="muted">🔒 Пътуването е приключено. За промяна на датите първо го отключи временно.</small>}</div>{tripManage.trips.find(t=>t.trip_id===tripManageId)?.can_delete&&!tripManage.trips.find(t=>t.trip_id===tripManageId)?.backup_current&&<button type="button" className="p37-admin-action" disabled={tripManageBusy} onClick={async()=>{setTripManageBusy(true);setTripManage(v=>({...v,message:'Подготвям проверен архив…'}));try{await req('/safe/neon/trip-management/prepare-backup','POST',{trip_id:tripManageId});setTripManage(v=>({...v,message:'Архивирането е стартирано. Изчакай малко и натисни „Покажи пътуванията“.'}))}catch(e){setTripManage(v=>({...v,message:'⚠️ '+String(e.message||e)}))}finally{setTripManageBusy(false)}}}>↻ Подготви архив за изтриване</button>}{tripManage.trips.find(t=>t.trip_id===tripManageId)?.can_delete?<button type="button" className="p37-admin-action" style={{color:'#ef9393'}} disabled={tripManageBusy||!tripManage.trips.find(t=>t.trip_id===tripManageId)?.backup_current} onClick={()=>void changeTripManagement('delete')}>🗑 Изтрий пътуването</button>:<small className="muted">Това пътуване е защитено от изтриване.</small>}{!tripManage.trips.find(t=>t.trip_id===tripManageId)?.backup_current&&<small className="muted">Изчакай актуален проверен архив, преди да правиш промени.</small>}</>}{tripManage.message&&<p role="status" className="muted">{tripManage.message}</p>}</div><div className="pixelapp-settings-group"><h4>⛽ Цена на горивото</h4><label htmlFor="pixelapp-fuel-price-threshold">Червена цена над (€/л)</label><div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}><input id="pixelapp-fuel-price-threshold" type="number" min="0.1" max="20" step="0.01" inputMode="decimal" value={expensiveFuelPriceDraft} onChange={e=>setExpensiveFuelPriceDraft(e.target.value)} style={{flex:'1 1 125px',minWidth:0}}/><button type="button" className="p37-admin-action" disabled={!Number.isFinite(Number(String(expensiveFuelPriceDraft).replace(',','.')))||Number(String(expensiveFuelPriceDraft).replace(',','.'))<0.1||Number(String(expensiveFuelPriceDraft).replace(',','.'))>20} onClick={saveExpensiveFuelPrice}>Запази прага</button></div></div>{authMode==='accounts'&&<div className="pixelapp-settings-group"><h4>👤 Профил</h4><button type="button" className="p37-admin-action" onClick={()=>{setAdminOpen(false);setProfileOpen(true)}}>Моят профил · Парола и изход</button></div>}<button type="button" className="p37-admin-action" onClick={()=>{setAdminOpen(false);void reload()}}><RefreshCcw size={16}/> Обнови данните</button></div></div></section>}
 {dataFreshness==='cached'&&<aside role="status" style={{padding:'10px 12px',borderRadius:10,background:'rgba(255,190,80,.12)',color:'inherit',margin:'10px 0',fontSize:13}}>🕘 Показани са последно запазените данни{cachedAt?` (${new Date(cachedAt).toLocaleString('bg-BG')})`:''}. Обновяването още не е потвърдено. Записването върху тези данни не е разрешено.</aside>}
 {error&&<aside className="error">{error}</aside>}{loading&&<div className="muted">🔄 Обновявам данните…</div>}

 {archivePending&&<div className="overlay p9153-archive-overlay" onClick={()=>{if(!archiveBusy)setArchivePending(null)}}><div className="dialog p9153-archive-dialog" role="dialog" aria-modal="true" aria-labelledby="p9153-archive-title" onClick={e=>e.stopPropagation()}><div className="dialoghead"><h3 id="p9153-archive-title">🗃️ Архивиране на пътуване</h3></div><p>Да архивираме <strong>„{archivePending.name}“</strong>?</p><p className="muted">Пътуването ще се скрие от списъка. Разходите, бюджетите и снимките му остават в Google Drive.</p><div className="p9153-archive-actions"><button type="button" className="ghost" disabled={!!archiveBusy} onClick={()=>setArchivePending(null)}>Отказ</button><button type="button" className="p9153-confirm-archive" disabled={!!archiveBusy} onClick={()=>void archiveTrip(archivePending)}>{archiveBusy?'Архивирам…':'Архивирай'}</button></div></div></div>}
 {!current?comparisonOpen?<TripComparison trips={trips} loadTrip={comparisonLoader} expenseDrafts={expenseDrafts} onClose={()=>setComparisonOpen(false)}/>:<>
 <div className="p9910-countdown-space"><NextTripCountdown trips={trips}/></div>

  <style>{`.p9912-home-actions>button{display:flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;gap:10px!important}.p9912-home-actions>button>span{display:inline-flex!important;align-items:center!important;justify-content:center!important;text-align:center!important;margin:0!important;width:auto!important;flex:none!important}.p9912-home-actions>button b{text-align:center!important}`}</style>
 <style>{`.p9916-library{margin:16px 0 20px}.p9916-launch{width:100%;display:flex;align-items:center;gap:13px;text-align:left;padding:16px;border-radius:17px;border:1px solid var(--line,#415466);background:var(--panel,#25323e);color:inherit;cursor:pointer}.p9916-launch-icon{font-size:25px}.p9916-launch-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:4px}.p9916-launch-copy strong{font-size:16px}.p9916-launch-copy small{font-size:12px;opacity:.73}.p9916-chevron{font-size:25px;opacity:.8}.p9916-panel{background:var(--panel,#25323e);border:1px solid var(--line,#415466);border-radius:18px;padding:15px;margin-top:9px}.p9916-head{display:flex;justify-content:space-between;align-items:center;gap:12px}.p9916-head h3{font-size:17px;margin:0 0 5px}.p9916-head small{opacity:.75}.p9916-refresh{width:38px;height:38px;min-width:38px;display:grid;place-items:center;border-radius:50%;padding:0}.p9916-filters{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:15px 0}.p9916-filters input,.p9916-filters select{width:100%;min-width:0;box-sizing:border-box;font-size:13px}.p9916-results{display:grid;gap:9px;max-height:500px;overflow-y:auto}.p9916-place{display:flex;align-items:center;gap:11px;border:1px solid var(--line,#415466);background:rgba(120,145,160,.09);padding:10px 11px;border-radius:14px}.p9916-place-icon{display:grid;place-items:center;width:38px;height:38px;flex:none;border-radius:12px;background:rgba(101,201,237,.16);color:#65c9ed}.p9916-place-body{min-width:0;flex:1;display:flex;flex-direction:column;gap:4px}.p9916-place-body strong{font-size:14px;overflow-wrap:anywhere}.p9916-place-body small{font-size:12px;opacity:.72;overflow-wrap:anywhere}.p9916-map-action{display:grid;place-items:center;width:37px;height:37px;border-radius:11px;color:#65c9ed;border:1px solid var(--line,#415466);flex:none}.p9916-footnote{font-size:11px;opacity:.65;margin:15px 0 0}@media(max-width:430px){.p9916-filters{grid-template-columns:1fr}}`}</style>
 <div className="actions home-actions p28-home-actions p9912-home-actions"><button onClick={()=>setModal('regular-new-trip')}>✈️ <span><b>Ново пътуване</b></span></button><button onClick={()=>setModal('normal-expenses')}>💳 <span><b>Бърз разход</b></span></button></div>

 <div className="p997-trip-headline">
  <h4 className="home-heading">Моите пътувания <span>{trips.length} пътувания</span></h4>
 </div>
 <section className={'p997-trip-list'+(homeLayout==='preview'?' p997-preview p9999-real-preview':'')} aria-label="Списък с пътувания">

 {(() => {const ranked=[...trips].sort((a,b)=>{const rank={active:0,upcoming:1,finished:2},sa=tripState(a),sb=tripState(b);if(rank[sa]!==rank[sb])return rank[sa]-rank[sb];const da=asDate(sa==='finished'?a.settings?.end_date:sa==='upcoming'?a.settings?.start_date:a.settings?.end_date);const db=asDate(sb==='finished'?b.settings?.end_date:sb==='upcoming'?b.settings?.start_date:b.settings?.end_date);return sa==='finished'?(db?.getTime()||0)-(da?.getTime()||0):(da?.getTime()||Infinity)-(db?.getTime()||Infinity)});const ended=ranked.filter(t=>tripState(t)==='finished');const visible=ranked.filter(t=>tripState(t)!=='finished').concat(showFinished?ended:ended.slice(0,1));return <>
 {homeLayout==='preview'?<>
  <nav className="p9999-filters" aria-label="Филтър на пътуванията">
   {[['all','Всички'],['active','Активни'],['upcoming','Предстоящи'],['finished','Приключени']].map(([value,label])=><button type="button" key={value} className={homeTripFilter===value?'selected':''} aria-pressed={homeTripFilter===value} onClick={()=>{setHomeTripFilter(value);setHomeShowMore(false)}}>{label} <span>{ranked.filter(t=>value==='all'||tripState(t)===value).length}</span></button>)}
  </nav>
  {(['active','upcoming','finished']).filter(group=>homeTripFilter==='all'||homeTripFilter===group).map(group=>{const groupItems=ranked.filter(raw=>tripState(raw)===group);const shownIds=new Set(ranked.slice(0,homeShowMore?ranked.length:3).map(t=>t.id));const items=homeTripFilter==='all'?groupItems.filter(t=>shownIds.has(t.id)):groupItems;if(!items.length)return null;return <div className="p9999-group" key={group}>
   <h5 className="p9999-group-title">{group==='active'?'🟢 Активни пътувания':group==='upcoming'?'✈️ Предстоящи пътувания':'✅ Приключени пътувания'} <span>{items.length}</span></h5>
   {items.map(raw=>{const canary=raw.id===p963CanaryId;const testNeon=raw.id===newTestTripId;const otherReal=['7-те_Рилски_Езера','Schladming_Austria','Бургас','Бургас__2','Бургас__3','ТЕСТ_-_PIxelAPP','ТЕСТ_67_PixelApp'].includes(raw.id);const neonActive=p980Sources.active.includes(raw.id);const source=testNeon?p974TestHome:neonActive?p980Sources.homes[raw.id]:canary?p965Home:null;const sourceLocked=otherReal&&p980Sources.status!=='ready';const sourceRequired=canary||testNeon||neonActive;const sourceReady=sourceRequired&&source?.status==='verified';const t=sourceReady?{...raw,...source.data}:raw;const state=tripState(t);const spent=Number(t.spent||0)+(sourceRequired?0:expenseDraftDelta(expenseDrafts[t.id]));const budget=Number(t.budget||0);const pct=budget>0?Math.min(100,Math.max(0,spent/budget*100)):0;const locked=sourceLocked||(sourceRequired&&!sourceReady);return <div className={'p9999-item p9999-'+state} key={t.id}>
    <button type="button" className="p9999-trip" onClick={()=>void p963OpenTrip(t)} disabled={locked}>
     <TripCover tripId={t.id} revision={coverRevision} authHeaders={authMode==='accounts'?{Authorization:`Bearer ${key}`}:{'X-API-Key':key}} emoji={state==='active'?'🏔️':state==='upcoming'?'✈️':'🌅'}/>
     <span className="p9999-content"><span className="p9999-titleline"><strong>{t.name}</strong><em>{state==='active'?'● Активно':state==='upcoming'?'◷ Предстоящо':'✓ Приключено'}</em></span>
     <span className="p9999-dates">📅 {t.settings?.start_date||'Без дата'}{t.settings?.end_date&&t.settings.end_date!==t.settings.start_date?' → '+t.settings.end_date:''}</span>
     {locked?<span className="p9999-alert">{sourceLocked||source?.status==='checking'?'Зареждам потвърдените данни…':'Неуспешна проверка на данните'}</span>:<><span className="p9999-metrics"><span><small>Изхарчено</small><b>{money(spent)}</b></span>{budget>0&&<><span><small>Бюджет</small><b>{money(budget)}</b></span><span><small>Остава</small><b>{money(Math.max(0,budget-spent))}</b></span></>}</span>{budget>0&&<span className="p9999-progress"><span style={{width:pct+'%'}}/><small>{Math.round(pct)}%</small></span>}</>}
     </span><span className="p9999-chevron" aria-hidden="true">›</span>
    </button>{!sourceRequired&&!sourceLocked&&<button type="button" className="p9999-archive" disabled={archiveBusy===t.id} onClick={()=>setArchivePending(t)}>🗃️ Архивирай</button>}</div>})}
  </div>})}
  {homeTripFilter==='all'&&ranked.length>3&&<button type="button" className="p100-show-more" onClick={()=>setHomeShowMore(v=>!v)}>{homeShowMore?'Покажи по-малко':`Покажи още · ${ranked.length-3}`}</button>}
  {homeTripFilter!=='all'&&!ranked.some(t=>tripState(t)===homeTripFilter)&&<p className="p9999-empty">Няма пътувания в тази група.</p>}
 </>:<>
 {visible.map(raw=>{const canary=raw.id===p963CanaryId;const testNeon=raw.id===newTestTripId;const otherReal=['7-те_Рилски_Езера','Schladming_Austria','Бургас','Бургас__2','Бургас__3','ТЕСТ_-_PIxelAPP','ТЕСТ_67_PixelApp'].includes(raw.id);const neonActive=p980Sources.active.includes(raw.id);const source=testNeon?p974TestHome:neonActive?p980Sources.homes[raw.id]:canary?p965Home:null;const sourceLocked=otherReal&&p980Sources.status!=='ready';const sourceRequired=canary||testNeon||neonActive;const sourceReady=sourceRequired&&source?.status==='verified';const t=sourceReady?{...raw,...source.data}:raw;const state=tripState(t),previewSpent=Number(t.spent||0)+(sourceRequired?0:expenseDraftDelta(expenseDrafts[t.id])),pct=t.budget>0?Math.min(100,Math.max(0,previewSpent/t.budget*100)):0;return <div key={t.id} className={'p915-swipe'+(archiveReveal===t.id?' is-open':'')} onContextMenu={e=>{e.preventDefault();setArchiveReveal(v=>v===t.id?'':t.id)}} onTouchStart={e=>{e.currentTarget.dataset.startX=String(e.touches[0]?.clientX??0)}} onTouchEnd={e=>{const delta=(e.changedTouches[0]?.clientX??0)-Number(e.currentTarget.dataset.startX||0);if(delta< -65)setArchiveReveal(t.id);else if(delta>65)setArchiveReveal('')}}><button className={'trip home-trip state-'+state} onClick={()=>void p963OpenTrip(t)} disabled={sourceLocked||(sourceRequired&&!sourceReady)}><div className="triptitle"><span className="p9162-trip-icon" aria-hidden="true">🚙</span><span className="p9162-trip-name">{t.name}</span></div>{(sourceLocked||(sourceRequired&&!sourceReady))&&<small role="status" className="muted">{sourceLocked?'Зареждам данните…':source?.status==='checking'?'Зареждам данните…':'⚠️ Неуспешна проверка на данните; отварянето е блокирано.'}</small>}<div className="tripstatus">{statusDot[state]} {statusText[state]} <span>{t.settings.start_date||''}{t.settings.end_date&&t.settings.end_date!==t.settings.start_date?' → '+t.settings.end_date:''}</span></div>{state==='finished'?<div className="numbers">💰 Общо изхарчено: <strong>{money(Number(t.spent||0)+(sourceRequired?0:expenseDraftDelta(expenseDrafts[t.id])))}</strong>{hasExpenseChanges(expenseDrafts[t.id])&&<small className="p27-draft-label"> · временно</small>}</div>:t.budget>0?<><div className="numbers"><strong>{money(previewSpent)}</strong> / {money(t.budget)} <strong> · {Math.round(pct)}%</strong></div><div className="remaining">💳 Остават <strong>{money(Math.max(0,t.budget-previewSpent))}</strong></div><div className="track"><div style={{width:`${pct}%`}}/></div></>:<div className="numbers">💳 Разходи: <strong>{money(previewSpent)}</strong><small className="muted"> · Без зададен бюджет</small></div>}</button>{!sourceRequired&&!sourceLocked&&<button type="button" className="p915-archive-btn" disabled={archiveBusy===t.id} onClick={()=>{if(!canary&&!testNeon&&!neonActive&&!sourceLocked)setArchivePending(t)}} title={sourceRequired?"Това пътуване използва Neon и отделния автоматичен архив":"Архивирай пътуване"}>{archiveBusy===t.id?'…':'🗃️ Архивирай'}</button>}</div>})}
 {ended.length>1&&<button className="show-completed" onClick={()=>setShowFinished(x=>!x)}>{showFinished?'Скрий старите приключения':'Виж всички приключени'} · {ended.length}</button>}
 </>}
 </>})()}
 </section>
 {p980Sources.status==='error'&&<p className="error" role="alert">⚠️ Не може да се потвърдят актуалните данни. Редакциите са временно блокирани: {p980Sources.message}</p>}
 {p974TestHome.status==='blocked'&&trips.some(t=>t.id===newTestTripId)&&<p role="alert" className="error">🔒 ТЕСТ НОВО: Актуалните данни не са потвърдени. {p974TestHome.message}</p>}
 {!p980Sources.active.includes(p963CanaryId)&&p965Home.status==='blocked'&&trips.some(t=>t.id===p963CanaryId)&&<p role="alert" className="error">🔒 Livigno: проверката на Neon и Drive архива не успя. Старите Drive стойности не се представят като текущи данни от Neon. {p965Home.message}</p>}
 {!trips.length&&loading&&<p role="status" className="muted">⏳ Зареждам пътуванията…</p>}
 {!trips.length&&!loading&&dataFreshness==='none'&&<p role="alert" className="muted">⚠️ Пътуванията още не са заредени. Това не означава, че са изтрити. Натисни „Обнови“ за повторен опит.</p>}
 {!trips.length&&!loading&&dataFreshness==='fresh'&&<p className="muted">Сървърът върна празен списък с пътувания. Провери синхронизацията с Google Drive преди нов запис.</p>}
 {Object.values(expenseDrafts).some(hasExpenseChanges)&&<div className="p27-home-warning">● Сумите за пътуванията включват временни промени. Те ще изчезнат при презареждане. Google Drive не е променен.</div>}
 <style>{`.p9917-toolbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:9px;margin:12px 0}.p9917-counts{display:flex;gap:14px;font-size:12px;opacity:.83}.p9917-counts b{font-size:18px;margin-right:4px}.p9917-switch{display:flex;padding:3px;border-radius:12px;background:rgba(96,125,145,.2);gap:3px}.p9917-switch button{border:0!important;background:transparent!important;color:inherit!important;box-shadow:none!important;padding:8px 11px!important;border-radius:9px!important;font-size:12px!important}.p9917-switch button.active{background:rgba(74,180,219,.28)!important;box-shadow:inset 0 0 0 1px rgba(85,194,232,.55)!important}.p9917-map-block{border:1px solid var(--line,#415466);border-radius:16px;overflow:hidden;background:#1c3041}.p9917-map{height:clamp(260px,48vw,420px);width:100%;z-index:0}.p9917-map-hint{font-size:11px;padding:8px 12px;margin:0;color:#bed0df;background:#243745}.p9917-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:11px;margin-top:12px}.p9917-strip{display:flex;overflow:auto;gap:10px;margin-top:12px;padding-bottom:9px;scroll-snap-type:x proximity}.p9917-card{border:1px solid var(--line,#415466)!important;background:rgba(120,145,160,.08)!important;color:inherit!important;border-radius:15px!important;min-width:0;padding:0!important;display:flex;flex-direction:column;overflow:hidden;text-align:left!important;box-shadow:none!important;cursor:pointer;scroll-snap-align:start}.p9917-strip .p9917-card{min-width:185px;width:185px;flex:none}.p9917-card.p9917-selected{border-color:#65c9ed!important;box-shadow:0 0 0 1px #65c9ed55!important}.p9917-card-visual{height:83px;width:100%;display:flex;align-items:center;justify-content:center;position:relative;background:linear-gradient(135deg,#173d50,#335a6b 53%,#214057);color:#82daf3}.p9917-card:nth-child(3n+2) .p9917-card-visual{background:linear-gradient(135deg,#233958,#455c78,#243f59)}.p9917-card:nth-child(3n+3) .p9917-card-visual{background:linear-gradient(135deg,#304a47,#52716a,#304f5b)}.p9917-number{position:absolute;top:10px;left:12px;font-size:12px;letter-spacing:1px;font-weight:700;color:#d4e5ef}.p9917-heart{position:absolute;top:9px;right:12px;color:#ff9eaf;font-size:18px}.p9917-card-info{display:flex;flex-direction:column;gap:5px;padding:11px;min-width:0;width:100%;box-sizing:border-box}.p9917-card-info strong{font-size:13px;line-height:1.3;overflow-wrap:anywhere}.p9917-card-info small{font-size:11px;opacity:.72;overflow-wrap:anywhere}.p9917-coords{font-size:10px;opacity:.55}.p9917-detail{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:13px;margin-top:9px;border:1px solid rgba(101,201,237,.37);background:rgba(101,201,237,.08);border-radius:13px}.p9917-detail>div{display:flex;flex-direction:column;gap:4px;min-width:0}.p9917-detail small{font-size:10px;letter-spacing:.8px;opacity:.68}.p9917-detail strong{font-size:15px;overflow-wrap:anywhere}.p9917-detail span{font-size:11px;opacity:.75}.p9917-detail a{border-radius:10px;padding:10px 12px;background:rgba(77,171,207,.2);font-size:12px;color:inherit;text-decoration:none}@media(max-width:440px){.p9917-toolbar{align-items:flex-start}.p9917-counts{width:100%}.p9917-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.p9917-strip .p9917-card{width:160px;min-width:160px}.p9917-map{height:300px}.p9917-card-visual{height:70px}}`}</style>
 <div className="p9162-home-insights">
 <LatestActivityCard activity={neonLatest}/>
 <div className="home-extra"><div className="home-extra-title">📊 БЪРЗ ПОГЛЕД</div><div className="home-stats"><div><strong>{dashboard?.trips??trips.length}</strong><small>ПЪТУВАНИЯ</small></div><div><strong>{p983HomeSpent===null?'…':money(p983HomeSpent)}</strong><small>РАЗХОДИ</small></div><div><strong>{completedKmSummary===null?'…':completedKmSummary.toLocaleString('bg-BG')}</strong><small>КМ</small></div></div></div>
 </div>

 <style>{`.p9918-scopes{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.p9918-scopes button{padding:9px 13px!important;font-size:12px!important;border-radius:12px!important;background:rgba(120,145,160,.10)!important;color:inherit!important;border:1px solid var(--line,#415466)!important}.p9918-scopes button.active{border-color:#65c9ed!important;background:rgba(101,201,237,.17)!important}.p9917-strip{scrollbar-width:thin}.p9917-heart:empty{display:none}`}</style>
 <style>{`.p9920-head-actions{display:flex;align-items:center;gap:7px;flex-shrink:0}.p9920-head-actions button{display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:36px}.p9919-always-open{margin-top:0}.p9919-country-summary{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;margin:16px 0 8px;padding:15px;border-radius:14px;border:1px solid rgba(101,201,237,.30);background:rgba(101,201,237,.07);align-items:center}.p9919-country-summary>div:first-child{display:flex;flex-direction:column;gap:3px}.p9919-country-summary>div:first-child small{font-size:10px;letter-spacing:.6px;opacity:.76}.p9919-country-summary>div:first-child strong{font-size:29px;line-height:1.1}.p9919-country-list{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.p9919-country-list>span{padding:6px 8px;border-radius:999px;background:rgba(120,145,160,.16);font-size:12px}.p9919-country-list small{font-size:10px;opacity:.75;flex-basis:100%}.p9919-country-summary>button{grid-column:1/-1;width:100%;font-size:12px;padding:10px}.p9919-country-status{font-size:12px;opacity:.8}.p9917-card-visual .p9919-place-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}.p9917-card-visual .p9917-number,.p9917-card-visual .p9917-heart{z-index:1;text-shadow:0 1px 4px #000}.p9917-card-visual .p9919-place-photo~svg{position:relative;z-index:1;filter:drop-shadow(0 1px 4px #000)}@media(max-width:450px){.p9919-country-summary{grid-template-columns:1fr}.p9919-country-summary>div:first-child{flex-direction:row;gap:8px;align-items:baseline}}`}</style>
 <style>{`/* P99.22 — library inherits the active PixelApp skin rather than a separate blue design. */
.p9916-library{--places-bg:var(--skin-surface,#192a37);--places-sub:var(--skin-surface2,#13232f);--places-tile:var(--skin-tile,#10202d);--places-line:var(--skin-border,#3b5668);--places-accent:var(--skin-accent,#66c7e5);--places-text:var(--skin-text,inherit);--places-muted:var(--skin-muted,#b3c5d1);color:var(--places-text)}
.p9916-library .p9916-panel{background:var(--places-bg)!important;border:1px solid var(--places-line)!important;box-shadow:none!important;border-radius:18px!important}
.p9916-library .p9916-head h3{color:var(--places-text)!important;font-size:18px!important;font-weight:750!important}
.p9916-library .p9916-refresh{color:var(--places-accent)!important;background:var(--places-sub)!important;border:1px solid var(--places-line)!important;box-shadow:none!important}
.p9916-library .p9919-country-summary{background:var(--places-sub)!important;border-color:var(--places-line)!important;border-radius:14px!important}
.p9916-library .p9919-country-list>span{background:var(--places-tile)!important;border:1px solid var(--places-line)!important;color:var(--places-text)!important}
.p9916-library .p9918-scopes button,.p9916-library .p9917-switch{background:var(--places-sub)!important;border:1px solid var(--places-line)!important;color:var(--places-text)!important;box-shadow:none!important}
.p9916-library .p9918-scopes button.active,.p9916-library .p9917-switch button.active{border-color:var(--places-accent)!important;background:var(--places-tile)!important;color:var(--places-accent)!important;box-shadow:inset 0 0 0 1px var(--places-accent)!important}
.p9916-library .p9917-switch button{color:var(--places-text)!important}
.p9916-library .p9916-filters input,.p9916-library .p9916-filters select{background:var(--skin-field,var(--places-sub))!important;border:1px solid var(--places-line)!important;color:var(--places-text)!important;border-radius:11px!important}
.p9916-library .p9917-card{background:var(--places-tile)!important;border:1px solid var(--places-line)!important;color:var(--places-text)!important;box-shadow:none!important}
.p9916-library .p9917-card.p9917-selected{border-color:var(--places-accent)!important;box-shadow:inset 0 0 0 1px var(--places-accent)!important}
.p9916-library .p9917-card-visual,.p9916-library .p9917-card:nth-child(n) .p9917-card-visual{background:var(--places-sub)!important;color:var(--places-accent)!important;border-bottom:1px solid var(--places-line)!important}
.p9916-library .p9917-card-info small{color:var(--places-muted)!important;opacity:1!important}
.p9916-library .p9917-map-block,.p9916-library .p9917-detail{border-color:var(--places-line)!important;background:var(--places-sub)!important}
.p9916-library .p9917-detail a{background:var(--places-tile)!important;border:1px solid var(--places-line)!important;color:var(--places-accent)!important}
.p9916-library .p9917-card-visual:has(.p9919-place-photo) .p9917-number,.p9916-library .p9917-card-visual:has(.p9919-place-photo) .p9917-heart{color:white!important}
html[data-pixelapp-skin="liquid"] .p9916-library{--places-bg:#202a30;--places-sub:#172127;--places-tile:#10191f;--places-line:#79979c;--places-accent:#a4e1dd;--places-text:#f2faf9;--places-muted:#c3d2d5}
html[data-pixelapp-skin="standard"] .p9916-library{--places-bg:#192a37;--places-sub:#11232f;--places-tile:#0e1c29;--places-line:#36566a;--places-accent:#72c9eb;--places-text:#e9f4fb;--places-muted:#b2c6d4}
@media(max-width:440px){.p9916-library .p9917-card-info{padding:10px!important}.p9916-library .p9917-card-info strong{font-size:12px!important}}
`}</style>
 <section className="p9916-library" aria-label="Обща библиотека Моите места">
  <div className="p9916-panel p9919-always-open">
   <div className="p9916-head"><div><h3>🌍 Моите места</h3></div><div className="p9920-head-actions"><button type="button" disabled={placesCountryBusy||!favoriteLibraryCombined.length} className="p9916-refresh" title={placesCountryBusy?"Проверяват се държавите":"Провери нови държави по GPS (разпознатите се запазват)"} aria-label={placesCountryBusy?"Проверяват се държавите":"Провери и потвърди държавите"} onClick={()=>void resolvePlacesCountries()}><Globe2 size={17}/></button><button type="button" disabled={favoriteLibraryLoading} className="p9916-refresh" title="Обнови библиотеката" onClick={()=>void loadFavoriteLibrary()}><RefreshCcw size={17}/></button></div></div>
   <div className="p9919-country-summary" aria-label="Държави по приключени пътувания">
    <div><small>🌍 Посетени държави</small><strong>{placesPastCountries.length?placesPastCountries.length:'—'}</strong></div>
    <div className="p9919-country-list">{placesPastCountries.length?placesPastCountries.map(c=><span key={c}>📍 {c}</span>):<span>Няма потвърдени държави</span>}
      </div>
   </div>
   {placesCountryBusy&&placesCountryStatus&&<p role="status" className="p9919-country-status">{placesCountryStatus}</p>}
   <div className="p9918-scopes" role="group" aria-label="Кои места да се показват"><button type="button" className={favoriteLibraryScope==='all'?'active':''} onClick={()=>setFavoriteLibraryScope('all')}>📍 Всички · {favoriteLibraryCombined.length}</button><button type="button" className={favoriteLibraryScope==='favorite'?'active':''} onClick={()=>setFavoriteLibraryScope('favorite')}>❤️ Любими · {favoriteLibraryCombined.filter(p=>p.favorite).length}</button></div>
   <div className="p9916-filters"><input type="search" aria-label="Търси любимо място" placeholder="🔎 Търси място или пътуване" value={favoriteLibrarySearch} onChange={e=>setFavoriteLibrarySearch(e.target.value)}/><select aria-label="Филтър по пътуване" value={favoriteLibraryTrip} onChange={e=>setFavoriteLibraryTrip(e.target.value)}><option value="all">Всички пътувания</option>{favoriteLibraryTrips.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></div>
   {favoriteLibraryLoading&&<p className="muted" role="status">Зареждам любимите места…</p>}
   {favoriteLibraryError&&<p className="error" role="alert">⚠️ {favoriteLibraryError}</p>}
   {!favoriteLibraryLoading&&favoriteLibraryMissing.length>0&&<p className="muted" role="status">⚠️ Няма потвърдени данни за {favoriteLibraryMissing.length} пътувания: {favoriteLibraryMissing.join(', ')}. Показан е само провереният списък.</p>}
   {!favoriteLibraryLoading&&!favoriteLibraryError&&(favoriteLibraryFiltered.length?<>
    <div className="p9917-toolbar">
     <div className="p9917-counts"><span><b>{favoriteLibraryFiltered.length}</b> места</span><span><b>{new Set(favoriteLibraryFiltered.map(x=>x.tripId)).size}</b> пътувания</span></div>
     <div className="p9917-switch" role="group" aria-label="Изглед на любимите места"><button type="button" className={favoriteLibraryView==='map'?'active':''} aria-pressed={favoriteLibraryView==='map'} onClick={()=>setFavoriteLibraryView('map')}>🗺️ Карта</button><button type="button" className={favoriteLibraryView==='cards'?'active':''} aria-pressed={favoriteLibraryView==='cards'} onClick={()=>setFavoriteLibraryView('cards')}>▦ Колекция</button></div>
    </div>
    {favoriteLibraryView==='map'&&<div className="p9917-map-block"><MapContainer key={'favmap-'+favoriteLibraryTrip} center={[favoriteLibraryFiltered[0].lat,favoriteLibraryFiltered[0].lon]} zoom={6} scrollWheelZoom={false} className="p9917-map"><TileLayer attribution='&copy; OpenStreetMap contributors' url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'/><FitPlaces points={favoriteLibraryFiltered}/><FocusRoutePoint target={favoriteLibraryFiltered.find(p=>p.tripId+':'+p.index===favoriteLibrarySelected)||null}/>{favoriteLibraryFiltered.map(p=><Marker key={p.tripId+':'+p.index} position={[p.lat,p.lon]} icon={homePin} eventHandlers={{click:()=>setFavoriteLibrarySelected(p.tripId+':'+p.index)}}><Popup><strong>{p.title}</strong><div>{p.tripName}</div><a target="_blank" rel="noopener noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat+','+p.lon)}>Отвори в Google Maps</a></Popup></Marker>)}</MapContainer></div>}
    {favoriteLibraryView==='map'&&<div className="p9951-pager"><button type="button" aria-label="Предишно място" onClick={()=>{setPlaceCursor(c=>{const n=(c-1+favoriteLibraryFiltered.length)%favoriteLibraryFiltered.length;const p=favoriteLibraryFiltered[n];setFavoriteLibrarySelected(p.tripId+':'+p.index);return n});setPlaceSwipeOpen('')}}>‹</button><span>{Math.min(placeCursor+1,favoriteLibraryFiltered.length)} / {favoriteLibraryFiltered.length}</span><button type="button" aria-label="Следващо място" onClick={()=>{setPlaceCursor(c=>{const n=(c+1)%favoriteLibraryFiltered.length;const p=favoriteLibraryFiltered[n];setFavoriteLibrarySelected(p.tripId+':'+p.index);return n});setPlaceSwipeOpen('')}}>›</button></div>}
    <div className={favoriteLibraryView==='cards'?'p9917-grid p9951-places-grid':'p9917-strip p9951-places-strip'}>
     {favoriteLibraryFiltered.map((p,i)=>{
      if(favoriteLibraryView==='map'&&i!==placeCursor%favoriteLibraryFiltered.length)return null;
      const id=p.tripId+':'+p.index;
      const editable=Boolean(p.favorite)&&p980Sources.active.includes(p.tripId)&&tripState(trips.find(t=>t.id===p.tripId)||{})!=='finished';
      let touchX=0,touchY=0;
      return <div key={id} className={'p9951-swipe '+(placeSwipeOpen===id?'p9951-open':'')} onTouchStart={e=>{touchX=e.touches[0].clientX;touchY=e.touches[0].clientY}} onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-touchX,dy=e.changedTouches[0].clientY-touchY;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3){if(dx<0&&editable)setPlaceSwipeOpen(id);else if(dx>0)setPlaceSwipeOpen('')}}}>
       {editable&&<div className="p9951-actions"><button type="button" disabled={placeActionBusy} onClick={()=>p9951Edit(p)}>✎<small>Редакция</small></button><button type="button" className="p9951-danger" disabled={placeActionBusy} onClick={()=>p9951Delete(p)}>×<small>Изтриване</small></button></div>}
       <div className="p9951-card-face"><button type="button" className={'p9917-card '+(favoriteLibrarySelected===id?'p9917-selected':'')} onClick={()=>{if(placeSwipeOpen===id){setPlaceSwipeOpen('');return}setFavoriteLibrarySelected(id);if(favoriteLibraryView==='cards')setFavoriteLibraryView('map')}}>
        <span className="p9917-card-visual">{/^https?:\/\//i.test(p.photoUrl||'')&&<img className="p9919-place-photo" loading="lazy" alt="" src={p.photoUrl}/>}<span className="p9917-number">{String(i+1).padStart(2,'0')}</span><MapPin size={25}/><span className="p9917-heart">{p.favorite?'♥':''}</span></span>
        <span className="p9917-card-info"><strong>{p.title}</strong><small>🚙 {p.tripName}</small>{placesCountryFor(p)&&<small>🌍 {placesCountryFor(p)}</small>}<span className="p9917-coords">{p.lat.toFixed(4)}°, {p.lon.toFixed(4)}°</span></span>
       </button>
       {editable&&<button type="button" className="p9951-more" title="Действия за мястото" aria-label={'Редакция или изтриване на '+p.title} onClick={()=>setPlaceSwipeOpen(placeSwipeOpen===id?'':id)}>⋯</button>}
       </div>
      </div>
     })}
    </div>
    {placeActionMessage&&<p role="status" className={placeActionMessage.startsWith('⚠️')?'error':'muted'}>{placeActionMessage}</p>}
    {placeEditor&&<div className="p9951-editor"><h4>Редактирай място</h4><label>Име<input maxLength={150} value={placeEditor.title} onChange={e=>setPlaceEditor(v=>({...v,title:e.target.value}))}/></label><div className="p9951-coords"><label>Ширина<input type="number" step="any" value={placeEditor.lat} onChange={e=>setPlaceEditor(v=>({...v,lat:e.target.value}))}/></label><label>Дължина<input type="number" step="any" value={placeEditor.lon} onChange={e=>setPlaceEditor(v=>({...v,lon:e.target.value}))}/></label></div><div className="p9951-editor-actions"><button type="button" disabled={placeActionBusy} onClick={()=>void p9951PlaceAction(placeEditor.place,'edit',placeEditor)}>{placeActionBusy?'Записвам…':'Запази'}</button><button type="button" disabled={placeActionBusy} onClick={()=>setPlaceEditor(null)}>Отказ</button></div></div>}
    {favoriteLibrarySelected&&favoriteLibraryFiltered.some(p=>p.tripId+':'+p.index===favoriteLibrarySelected)&&(()=>{const p=favoriteLibraryFiltered.find(p=>p.tripId+':'+p.index===favoriteLibrarySelected);return <div className="p9917-detail"><div><small>ИЗБРАНО МЯСТО</small><strong>{p.title}</strong><span>От пътуване: {p.tripName}</span></div><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.lat+','+p.lon)} target="_blank" rel="noopener noreferrer">Отвори в Google Maps ↗</a></div>})()}
   </>:<p className="muted">{favoriteLibraryCombined.length?'Няма места по избраните филтри.':'Все още няма запазени места за показване.'}</p>)}
  </div>
 </section>
 <div className="p39-compare-section"><div className="p39-compare-section-title">ОЩЕ ЗА ТВОИТЕ ПРИКЛЮЧЕНИЯ</div><button type="button" className="p38-compare-launch" onClick={()=>setComparisonOpen(true)}>📊 <span><b>Сравнение на пътуванията</b></span><span aria-hidden="true">›</span></button><button type="button" className="p38-compare-launch" onClick={()=>setPlannerOpenP101(true)}>🗓️ <span><b>Планер за почивки</b></span><span aria-hidden="true">›</span></button></div>
 </>: <>{chosen&&<>
 {current===p963CanaryId&&!p962Busy&&!(p962Preview?.tripId===current&&p962Preview.writeEnabled===true)&&<div className="travel-card" style={{padding:12,marginBottom:10}}>
 <strong>{current===p963CanaryId?(p962Preview?.writeEnabled?'⚡ Livigno · Neon':'⚡ P96.3 · Livigno от Neon'):'⚡ P96.2 · Проверен Neon преглед'}</strong>
 <p className="muted">{current===p963CanaryId?'Livigno се отваря директно от провереното Neon копие. Редакциите на пътуването са временно блокирани по време на миграцията; това НЕ означава, че пътуването е приключено. Галерията работи отделно през Google Drive. При несъответствие няма автоматично връщане към старите Drive данни.':'За това реално пътуване можеш да видиш действителното Neon работно копие, само за четене. Нормалният изглед и всички нормални записи остават в Drive. Прегледът се разрешава само ако двете копия съвпадат и архивът е актуален.'}</p>
 {current===p963CanaryId?<div className="p9043-expense-actions"><button type="button" disabled={p962Busy} onClick={()=>void p963OpenTrip(chosen)}>{p962Busy?'Проверявам…':'↻ Провери отново Neon'}</button><small className="muted">Предстоящо пътуване · временно заключени само мигрираните записи · снимките остават в Drive</small></div>:<div className="p9043-expense-actions"><button type="button" disabled={p962Busy||!(p962Preview&&p962Preview.tripId===current)} onClick={()=>{setP962Preview(null);setP962Error('')}}>☁️ Нормален изглед (Drive)</button><button type="button" disabled={p962Busy} onClick={()=>void openP962Preview()}>{p962Busy?'Проверявам…':'⚡ Отвори Neon (само преглед)'}</button></div>}
 {current===p963CanaryId&&p962Preview?.tripId===current&&!p962Preview?.writeEnabled&&<p className="muted" role="status">🔒 Neon е проверен. Редакциите на Livigno остават временно изключени, докато се завърши общият записващ режим. Снимките работят нормално в Drive.</p>}
 {p962Preview?.tripId===current&&<p role="status">✅ Neon v{p962Preview.revision} · архив v{p962Preview.archiveRevision} · {p962Preview.writeEnabled?'основен източник Neon · нормални записи включени':p962Preview.sourceMode==='neon_primary_read_only'?'Neon данни · Drive е архив · редакциите са изключени':'проверено съвпадение с Drive · редакциите са изключени'}</p>}
 {current===p963CanaryId&&p962Preview?.tripId===current&&!p962Preview?.writeEnabled&&<div className="travel-card" style={{padding:12,marginTop:10}}>
  <strong>⚡ Контролирано превключване на Livigno</strong>
  <p className="muted">Еднократна операция: след нея работните записи ще бъдат в Neon, а оригиналните Drive CSV остават архив. Снимките остават в Drive. Няма автоматично връщане назад.</p>
  {!p971ConfirmOpen?<button type="button" disabled={p971Busy} onClick={()=>{setP971ConfirmOpen(true);setP971Error('');setP971Typed('');setP971Acknowledged(false)}}>Прегледай потвърждението</button>:<div style={{display:'grid',gap:8}}>
   <label>За потвърждение напиши точно: <strong>ВКЛЮЧИ NEON ЗА LIVIGNO</strong><input value={p971Typed} onChange={e=>setP971Typed(e.target.value)} autoComplete="off" placeholder="ВКЛЮЧИ NEON ЗА LIVIGNO" disabled={p971Busy}/></label>
   <label><input type="checkbox" checked={p971Acknowledged} onChange={e=>setP971Acknowledged(e.target.checked)} disabled={p971Busy}/> Разбирам, че това превключва реалното предстоящо пътуване, без автоматично връщане към Drive.</label>
   <div className="p9043-expense-actions"><button type="button" disabled={p971Busy} className="ghost" onClick={()=>{setP971ConfirmOpen(false);setP971Error('')}}>Отказ</button><button type="button" disabled={p971Busy||!p971Acknowledged||p971Typed.trim()!=='ВКЛЮЧИ NEON ЗА LIVIGNO'||Number(p962Preview.revision)!==1} onClick={()=>void activateLivignoP985()}>{p971Busy?'Превключвам…':'Потвърди окончателно'}</button></div>
  </div>}
  {p971Error&&<p role="alert" className="error">{p971Error}</p>}
 </div>}
 {p962Busy&&current===p963CanaryId&&<p role="status">Проверявам Neon и актуалния архив…</p>}{p962Error&&<p role="alert" className="error">⚠️ {p962Error}</p>}</div>}

 {current===newTestTripId&&p962Error&&<p role="alert" className="error">⚠️ {p962Error}</p>}
 <TripDetails key={current+'-'+(p962Preview?.tripId===current?(p962Preview.writeEnabled?'neon-active':'neon-preview'):'drive')} trip={chosen} detail={p962Preview?.tripId===current?p962Preview.detail:detail} readOnly={readOnly} previewReadOnly={p962Preview?.tripId===current&&!p962Preview?.writeEnabled} neonPrimaryWritable={p962Preview?.tripId===current&&p962Preview?.writeEnabled===true} financeOwned={p962Preview?.tripId===current?Boolean(p962Preview?.writeEnabled):reactOwnedTrips.includes(current)} expenseDraft={currentExpenseDraft} onExpenseAction={(action,expense)=>{setSelectedExpenseAction({action,expense});setModal('owned-expenses')}} onTaskPreflight={()=>req(`/safe/tasks-preflight/${encodeURIComponent(current)}`)} onTaskChange={payload=>req(`/safe/tasks/${encodeURIComponent(current)}`,'POST',payload)} onTasksSaved={()=>refreshAfterWrite(current)} onRoutePreflight={()=>req(`/safe/route-preflight/${encodeURIComponent(current)}`)} onRouteChange={payload=>req(`/safe/route/${encodeURIComponent(current)}`,'POST',payload)} onRouteSaved={()=>refreshAfterWrite(current)} galleryAuthHeaders={authMode==='accounts'?{Authorization:`Bearer ${key}`}:{'X-API-Key':key}} onCoverChanged={()=>setCoverRevision(v=>v+1)} coverRevision={coverRevision} showCoverHero={homeLayout==='preview'} expensiveFuelPrice={expensiveFuelPrice} onNeonRequest={req} neonTripId={current} onTripFinished={()=>{void req('/trips').then(fresh=>{if(Array.isArray(fresh)){setTrips(fresh);setDataFreshness('fresh');setCachedAt(Date.now());}}).catch(()=>{});}} onFavoritesLoad={()=>req(`/safe/trip-places/${encodeURIComponent(current)}`)} onFavoriteChange={payload=>req(`/safe/trip-places/${encodeURIComponent(current)}`,'POST',payload)} onOpenPreview={m=>{if(p962Preview?.tripId===current)return;setModal((m==='pilot-budget'||m==='quick-demo')&&reactOwnedTrips.includes(current)?(m==='pilot-budget'?'owned-budget':'owned-expenses'):m)}}/></>}</>}
 
  {modal==='normal-expenses'&&(()=>{
  // Quick expense favors active trips; verified Neon trips can accept pre-trip expenses. If more than one is
  // active, never silently choose the first item returned by the server.
  const activeTrips=trips.filter(t=>tripState(t)==='active'||(tripState(t)==='upcoming'&&(t.id===newTestTripId||p980Sources.active.includes(t.id))));
  const active=activeTrips.find(t=>t.id===quickTripId)||activeTrips.find(t=>tripState(t)==='active')||activeTrips[0];
  const picker=activeTrips.length>1?<label>Активно пътуване<select value={active.id} onChange={e=>setQuickTripId(e.target.value)}>{activeTrips.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>:null;
  const close=()=>{setModal('');setQuickTripId('')};
  const message=(value)=><div className="overlay" onClick={close}><div className="dialog p9041-quick-dialog" onClick={e=>e.stopPropagation()}><div className="dialoghead"><h3>💳 Бърз разход</h3><button type="button" className="ghost" onClick={close}>✕</button></div>{picker}<p className="muted">{value}</p></div></div>;
  if(!active)return message('Няма активно пътуване. Предстоящите пътувания се редактират от самото пътуване.');
  if(p980Sources.status!=='ready'&&active.id!==newTestTripId&&active.id!==p963CanaryId)return message('Проверката на основния източник не е завършена. Обнови приложението, преди да записваш.');
  // Livigno is verified directly by NeonQuickExpense's workspace preflight;
  // do not block it using the stale home-source registry.
  const editor=active.id===newTestTripId||active.id===p963CanaryId||p980Sources.active.includes(active.id)
   ?<NeonQuickExpense key={active.id} trip={active} tripSelector={picker} request={req} onClose={close} onSaved={async()=>{close();await refreshAfterWrite(active.id)}}/>
   :<TestFinancePreview key={active.id} quickOnly tripSelector={picker} tripName={active.name} carTrip={active.settings?.car_trip==='Да'} onFuelPreflight={()=>req(`/safe/fuel-preflight/${encodeURIComponent(active.id)}`)} onFuelSave={payload=>req(`/safe/fuel/${encodeURIComponent(active.id)}`,'POST',payload)} onClose={close} onPreflight={()=>req(`/safe/trip-finance-preflight/${encodeURIComponent(active.id)}`)} onSave={payload=>req(`/safe/trip-finance/${encodeURIComponent(active.id)}`,'POST',payload)} onSaved={()=>reload()}/>;
  return editor;
 })()}

  {plannerOpenP101&&<PlannerP101 req={req} onClose={()=>setPlannerOpenP101(false)} onApproved={reload}/>}
 {(modal==='owned-expenses'||modal==='owned-budget')&&current&&current!==p963CanaryId&&!p980Sources.active.includes(current)&&reactOwnedTrips.includes(current)&&<TestFinancePreview key={current+'-'+(selectedExpenseAction?.expense?.description||'')+'-'+(selectedExpenseAction?.action||'')} initialExpense={modal==='owned-expenses'?selectedExpenseAction?.expense:null} initialAction={selectedExpenseAction?.action||'edit'} expensesOnly={modal==='owned-expenses'} tripName={trips.find(t=>t.id===current)?.name||current} carTrip={trips.find(t=>t.id===current)?.settings?.car_trip==='Да'} onFuelPreflight={()=>req(`/safe/fuel-preflight/${encodeURIComponent(current)}`)} onFuelSave={payload=>req(`/safe/fuel/${encodeURIComponent(current)}`,'POST',payload)} onMissedFuelSave={payload=>req(`/safe/missed-fuel/${encodeURIComponent(current)}`,'POST',payload)} onClose={()=>{setModal('');setSelectedExpenseAction(null)}} onPreflight={()=>req(`/safe/trip-finance-preflight/${encodeURIComponent(current)}`)} onSave={payload=>req(`/safe/trip-finance/${encodeURIComponent(current)}`,'POST',payload)} onSaved={()=>refreshAfterWrite(current)}/>}
  {modal==='test-finance'&&<TestFinancePreview onClose={()=>setModal('')} onPreflight={()=>req('/safety/test-finance-preflight')} onSave={payload=>req('/safety/test-finance','POST',payload)} onSaved={()=>reload()}/> }
 {modal==='edit-test-trip'&&<TestTripEditPreview onClose={()=>setModal('')} onPreflight={()=>req('/safety/test-trip-edit-preflight')} onEdit={payload=>req('/safety/test-trip-edit','POST',payload)} onSaved={()=>reload()}/> }
 {modal==='regular-new-trip'&&<RegularNewTrip trips={trips} onClose={()=>setModal('')} onPreflight={()=>req('/safe/new-trip-preflight')} onCreate={payload=>req('/safe/new-trip','POST',payload)} onSaved={async()=>{await reload();setModal('');}}/>}
 {modal==='new-trip-safety'&&<NewTripSafetyPreview onClose={()=>setModal('')} onPreflight={()=>req('/safety/new-trip-preflight')} onCreate={payload=>req('/safety/new-trip-create','POST',payload)} onSaved={()=>reload()}/>}
 {(modal==='trip-demo'||modal==='trip-fuel')&&<TripManagementPreview trips={trips} initialTripId={current||undefined} defaultPanel={modal==='trip-fuel'?'fuel':'basic'} loadTrip={id=>req(`/trips/${encodeURIComponent(id)}`)} expenseDrafts={expenseDrafts} onUpdateDraft={updateExpenseDraft} reactOwned={reactOwnedTrips.includes(current)} onFuelPreflight={()=>req(`/safe/fuel-preflight/${encodeURIComponent(current)}`)} onMissedFuelSave={payload=>req(`/safe/missed-fuel/${encodeURIComponent(current)}`,'POST',payload)} onFinishPreflight={()=>req(`/safe/finish-preflight/${encodeURIComponent(current)}`)} onFinishSave={payload=>req(`/safe/finish/${encodeURIComponent(current)}`,'POST',payload)} onBasicPreflight={()=>req(`/safe/basic-preflight/${encodeURIComponent(current)}`)} onBasicSave={payload=>req(`/safe/basic/${encodeURIComponent(current)}`,'POST',payload)} onCategoryPreflight={()=>req(`/safe/trip-finance-preflight/${encodeURIComponent(current)}`)} onCategorySave={payload=>req(`/safe/trip-finance/${encodeURIComponent(current)}`,'POST',payload)} onLegacyAudit={id=>req(`/safe/legacy-trip-audit/${encodeURIComponent(id)}`)} onLegacyActivate={(id,payload)=>req(`/safe/adopt-legacy-trip/${encodeURIComponent(id)}`,'POST',payload)} onSaved={()=>refreshAfterWrite(current)} onClose={()=>setModal('')}/>}
 {modal==='fuel-demo'&&<FuelEntryPreview trips={trips} initialTripId={current||undefined} loadTrip={id=>req(`/trips/${encodeURIComponent(id)}`)} onClose={()=>setModal('')}/>}
 {modal==='quick-demo'&&<QuickExpensePreview trips={trips} initialTripId={current||undefined} expenseDrafts={expenseDrafts} onUpdateDraft={updateExpenseDraft} loadTrip={id=>req(`/trips/${encodeURIComponent(id)}`)} onSafetyPreflight={()=>req('/safety/preflight')} onTestWrite={payload=>req('/safety/test-expense','POST',payload)} onTestChange={payload=>req('/safety/test-expense-change','POST',payload)} onSaved={id=>reload(id)} onClose={()=>setModal('')}/>}
 {modal&&modal!=='quick-demo'&&modal!=='fuel-demo'&&modal!=='trip-demo'&&modal!=='trip-fuel'&&modal!=='new-trip-safety'&&modal!=='regular-new-trip'&&modal!=='edit-test-trip'&&modal!=='test-finance'&&modal!=='normal-expenses'&&modal!=='owned-expenses'&&modal!=='owned-budget'&&<div className="overlay" onClick={()=>setModal('')}><div className="dialog" onClick={e=>e.stopPropagation()}><div className="dialoghead"><h3>{modal==='trip'?'Ново пътуване':'Нов разход'}</h3><button className="ghost" onClick={()=>setModal('')}>✕</button></div>{modal==='trip'?<form onSubmit={e=>{e.preventDefault();run(()=>req('/trips','POST',{name,start_date:start?start.split('-').reverse().join('.'): '',end_date:end?end.split('-').reverse().join('.'): '',car_trip:car}))}}><label>Дестинация<input value={name} onChange={e=>setName(e.target.value)} required/></label><label>Начална дата<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Крайна дата<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label><label className="toggle"><input type="checkbox" checked={car} onChange={e=>setCar(e.target.checked)}/> Пътуване с автомобил</label><button>Създай</button></form>:<form onSubmit={e=>{e.preventDefault();run(()=>req(`/trips/${encodeURIComponent(current)}/expenses`,'POST',{amount:Number(amount),category,description:desc,is_deposit:category==='Депозит/Резервация'}));setAmount('');setDesc('')}}><label>Сума (€)<input type="number" step="0.01" min="0" value={amount} onChange={e=>setAmount(e.target.value)} required/></label><label>Категория<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select></label><label>Описание<input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Без описание"/></label><button>Добави разход</button></form>}</div></div>}
 <footer>PixelApp · Travel Manager</footer></main>
}

createRoot(document.getElementById('root')).render(<App/>);
