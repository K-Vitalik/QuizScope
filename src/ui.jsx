import React,{useEffect,useState} from 'react';
import {AlertCircle, BookOpen, CheckCircle2, CircleHelp, Code2, Database, Globe2, Network, Calculator, Layers, Search, Inbox, ArrowRight, Timer, Sparkles, LayoutGrid, GraduationCap, ClipboardList, ChartNoAxesCombined, Users, LogOut, Menu, X, ChevronRight, ChevronLeft, ShieldCheck, CirclePlus} from 'lucide-react';
export const CATEGORIES=['Програмування','Вебтехнології','Бази даних','Мережі','Математика','Інше'];
export const DIFFICULTIES=['Початковий','Середній','Складний'];
export const ROLE={student:'Студент',teacher:'Викладач',admin:'Адміністратор'};
export const formatDate=x=>x?new Intl.DateTimeFormat('uk-UA',{dateStyle:'medium',timeStyle:'short'}).format(new Date(x)):'—';
export const fmt=x=>x===null||x===undefined?'—':Number(x).toLocaleString('uk-UA',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
export const initials=name=>name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
export const categoryVisual=category=>({
 'Програмування':[Code2,'indigo'],'Вебтехнології':[Globe2,'violet'],'Бази даних':[Database,'teal'],'Мережі':[Network,'blue'],'Математика':[Calculator,'amber'],'Інше':[Layers,'neutral']
}[category]||[BookOpen,'neutral']);
export function IconTile({category}){const [Icon,color]=categoryVisual(category);return <div className={'icon-tile '+color}><Icon size={23}/></div>;}
export function Difficulty({value}){return <span className={'pill '+(value==='Початковий'?'green':value==='Середній'?'amber':'purple')}>{value}</span>;}
export function Status({value}){return <span className={'pill '+({published:'green',draft:'neutral',archived:'amber',completed:'green',started:'blue'}[value]||'neutral')}>{({published:'Опубліковано',draft:'Чернетка',archived:'Архів',completed:'Завершено',started:'Розпочато'})[value]||value}</span>;}
export function ErrorMsg({message}){return message?<div role="alert" className="notice error"><AlertCircle size={18}/><span>{message}</span></div>:null;}
export function Success({message}){return message?<div role="status" className="notice success"><CheckCircle2 size={18}/><span>{message}</span></div>:null;}
export function Loading(){return <div className="loading"><span className="spinner"/> Завантаження…</div>;}
export function Empty({title='Тут поки порожньо',description,action}){return <div className="empty"><div className="empty-icon"><Inbox size={28}/></div><h3>{title}</h3>{description&&<p>{description}</p>}{action}</div>;}
export function Metric({label,value,Icon,detail}){return <div className="metric"><div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={19}/></div></div><strong>{value}</strong>{detail&&<small>{detail}</small>}</div>;}
export function PageHead({eyebrow,title,description,action}){return <div className="page-head"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>;}
export function Back({onClick,children='Назад'}){return <button className="btn ghost back" onClick={onClick}><ChevronLeft size={17}/>{children}</button>;}
export function Brand(){return <div className="brand"><div className="brand-mark"><GraduationCap size={25} strokeWidth={2.3}/></div><div>Quiz<span>Scope</span><small>Платформа тестування</small></div></div>;}
const menus={
 student:[['catalog','Каталог тестів',LayoutGrid],['history','Мої результати',ClipboardList],['recommendations','Рекомендації',Sparkles]],
 teacher:[['teacher','Мої тести',LayoutGrid],['stats','Статистика',ChartNoAxesCombined]],
 admin:[['users','Користувачі',Users]]
};
const names={catalog:'Каталог тестів',history:'Мої результати',recommendations:'Рекомендації',teacher:'Мої тести',stats:'Статистика',users:'Користувачі',attempt:'Проходження тесту',result:'Результат тесту',editor:'Редактор тесту'};
export function Shell({user,page,go,onLogout,provider,children}){
 const [menuOpen,setMenuOpen]=useState(false);
 const active=page==='editor'?'teacher':page==='attempt'?'catalog':page==='result'?'history':page;
 return <div className="shell">
  {menuOpen&&<button className="overlay" aria-label="Закрити меню" onClick={()=>setMenuOpen(false)}/>}
  <aside className={'sidebar '+(menuOpen?'open':'')}><Brand/><div className="workspace"><div className="workspace-icon"><GraduationCap size={18}/></div><div><b>Навчальний простір</b><small>{ROLE[user.role]}</small></div></div>
   <div className="nav-label">РОЗДІЛИ</div><nav>{menus[user.role]?.map(([key,label,Icon])=><button key={key} className={'nav-item '+(active===key?'active':'')} onClick={()=>{go(key);setMenuOpen(false);}}><Icon size={19}/><span>{label}</span>{active===key&&<ChevronRight size={15} className="nav-arrow"/>}</button>)}</nav>
   <div className="sidebar-bottom"><div className="mode"><span className="online-dot"/>{provider==='firebase'?'Firebase':'Локальний режим'}</div><button className="nav-item logout" onClick={onLogout}><LogOut size={18}/>Вийти з акаунта</button><div className="userbox"><div className="avatar">{initials(user.name)}</div><div><b>{user.name}</b><small>{ROLE[user.role]}</small></div></div></div>
  </aside>
  <div className="main"><header className="topbar"><div className="breadcrumbs"><button className="mobile-menu icon-btn" aria-label="Меню" onClick={()=>setMenuOpen(!menuOpen)}><Menu size={23}/></button><span>QuizScope</span><ChevronRight size={15}/><b>{names[page]||'Панель керування'}</b></div><span className="role-chip"><ShieldCheck size={16}/>{ROLE[user.role]}</span></header><main className="content">{children}</main><footer>QuizScope © {new Date().getFullYear()} · Навчайся у своєму темпі.</footer></div>
 </div>;
}
export function useRemote(loader,deps=[]){
 const [state,setState]=useState({loading:true,data:null,error:''});
 const [rev,refresh]=useState(0);
 useEffect(()=>{let active=true;setState({loading:true,data:null,error:''});loader().then(data=>active&&setState({loading:false,data,error:''})).catch(e=>active&&setState({loading:false,data:null,error:e.message}));return()=>{active=false;};},[...deps,rev]);
 return {...state,refresh:()=>refresh(x=>x+1)};
}
export function FetchState({remote,children}){
 if(remote.loading)return <Loading/>;
 if(remote.error)return <div><ErrorMsg message={remote.error}/><button className="btn secondary" onClick={remote.refresh}>Спробувати ще раз</button></div>;
 return children(remote.data);
}
