import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {api,getToken,setToken} from './api';
import AuthPage from './AuthPage';
import {Shell,Loading,ErrorMsg,Empty} from './ui';
import {Catalog,History,Recommendations,Attempt,Result} from './Student';
import {TeacherTests,Editor,TeacherStats} from './Teacher';
import Admin from './Admin';
import './styles.css';
const defaultPage={student:'catalog',teacher:'teacher',admin:'users'};
const allowed={student:['catalog','history','recommendations','attempt','result'],teacher:['teacher','editor','stats'],admin:['users']};
function route(){const [page,id]=location.hash.slice(1).split('/');return {page,id};}
function App(){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[provider,setProvider]=useState(''),[notice,setNotice]=useState(''),[current,setCurrent]=useState(route);
 const go=(page,id)=>{location.hash=page+(id?'/'+id:'');setCurrent({page,id});window.scrollTo({top:0});};
 useEffect(()=>{
  const changed=()=>{setCurrent(route());window.scrollTo({top:0});};
  const expired=()=>{setUser(null);setNotice('Сесія завершилася. Увійдіть повторно.');};
  window.addEventListener('hashchange',changed);window.addEventListener('quizscope:expired',expired);
  api('/health').then(x=>setProvider(x.provider)).catch(e=>setNotice(e.message));
  if(getToken())api('/auth/me').then(setUser).catch(()=>setToken(null)).finally(()=>setLoading(false));else setLoading(false);
  return()=>{window.removeEventListener('hashchange',changed);window.removeEventListener('quizscope:expired',expired);};
 },[]);
 function onLogin(u){setUser(u);setNotice('');go(defaultPage[u.role]);}
 async function logout(){try{await api('/auth/logout',{method:'POST'});}catch{}finally{setToken(null);setUser(null);setNotice('');location.hash='';}}
 if(loading)return <Loading/>;
 if(!user)return <AuthPage provider={provider} onLogin={onLogin} initialNotice={notice}/>;
 const page=allowed[user.role].includes(current.page)?current.page:defaultPage[user.role],id=current.id;
 const pages={catalog:<Catalog user={user} go={go}/>,history:<History go={go}/>,recommendations:<Recommendations go={go}/>,attempt:id?<Attempt id={id} go={go}/>:null,result:id?<Result id={id} go={go}/>:null,teacher:<TeacherTests go={go}/>,editor:id?<Editor id={id} go={go}/>:null,stats:<TeacherStats/>,users:<Admin user={user}/>};
 return <Shell user={user} page={page} go={go} onLogout={logout} provider={provider}><React.Fragment key={page+'-'+(id||'')}>{pages[page]||<Empty title="Сторінка не знайдена"/>}</React.Fragment></Shell>;
}
createRoot(document.getElementById('root')).render(<App/>);
