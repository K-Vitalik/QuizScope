import React,{useState} from 'react';
import {Users,GraduationCap,ShieldCheck,Search,ShieldBan,RefreshCw} from 'lucide-react';
import {api} from './api';
import {PageHead,Metric,ErrorMsg,Success,FetchState,useRemote,ROLE,initials,Empty} from './ui';
export default function Admin({user}){
 const remote=useRemote(()=>api('/admin/users'),[]);
 const [query,setQuery]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function change(id,body){setBusy(id);setError('');setNotice('');try{await api('/admin/users/'+id,{method:'PATCH',body});setNotice('Зміни збережено.');remote.refresh();}catch(e){setError(e.message);}finally{setBusy('');}}
 const data=remote.data||[];
 return <><PageHead eyebrow="АДМІНІСТРУВАННЯ" title="Користувачі" description="Керування ролями та доступом до системи."/>
 <div className="metrics three"><Metric label="Усі акаунти" value={data.length} Icon={Users}/><Metric label="Студенти" value={data.filter(u=>u.role==='student').length} Icon={GraduationCap}/><Metric label="Заблоковані" value={data.filter(u=>u.blocked).length} Icon={ShieldBan}/></div>
 <div className="filters"><div className="input-icon search"><Search size={19}/><input placeholder="Пошук за ім’ям або email…" aria-label="Пошук користувачів" value={query} onChange={e=>setQuery(e.target.value)}/></div><button className="btn secondary" onClick={remote.refresh}><RefreshCw size={16}/> Оновити</button></div><ErrorMsg message={error}/><Success message={notice}/>
 <FetchState remote={remote}>{users=>{const list=users.filter(u=>(u.name+' '+u.email).toLowerCase().includes(query.toLowerCase()));return list.length?<div className="table-wrap"><table><thead><tr><th>Користувач</th><th>Роль</th><th>Статус</th><th>Дія</th></tr></thead><tbody>{list.map(u=><tr key={u.id}><td><div className="table-test"><div className="avatar light">{initials(u.name)}</div><div><b>{u.name} {u.id===user.id&&<small>(Ви)</small>}</b><small>{u.email}</small></div></div></td><td><select aria-label={'Роль '+u.name} value={u.role} disabled={u.id===user.id||busy===u.id} onChange={e=>change(u.id,{role:e.target.value})}>{Object.entries(ROLE).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></td><td><span className={'pill '+(u.blocked?'red':'green')}>{u.blocked?'Заблоковано':'Активний'}</span></td><td><button className={'btn compact '+(u.blocked?'secondary':'outline-danger')} disabled={u.id===user.id||busy===u.id} onClick={()=>change(u.id,{blocked:!u.blocked})}>{u.blocked?'Розблокувати':'Заблокувати'}</button></td></tr>)}</tbody></table></div>:<Empty title="Користувачів не знайдено"/>;}}</FetchState></>;
}
