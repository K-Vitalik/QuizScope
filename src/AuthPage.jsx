import React,{useState} from 'react';
import {ArrowRight, BookOpen, Check, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, UserRound, Sparkles, ChartNoAxesCombined} from 'lucide-react';
import {api,setToken} from './api';
import {Brand,ErrorMsg,Success} from './ui';
const accounts=[['Студент','student'],['Викладач','teacher'],['Адмін','admin']];
export default function AuthPage({provider,onLogin,initialNotice}){
 const [register,setRegister]=useState(false),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 async function handle(event){
  event.preventDefault();setError('');setSuccess('');setBusy(true);
  try{
   if(register){await api('/auth/register',{method:'POST',body:{name,email,password}});setRegister(false);setSuccess('Акаунт створено. Тепер увійдіть.');}
   else{const result=await api('/auth/login',{method:'POST',body:{email,password}});setToken(result.token);onLogin(result.user);}
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <div className="auth-layout">
  <div className="auth-info"><Brand/><div className="auth-intro"><div className="auth-tag"><GraduationCap size={17}/> Навчання з розумінням</div><h1>Знання.<br/>Практика.<br/><span>Результат.</span></h1><p>Проходь тести, перевіряй свої знання та дізнавайся, які теми варто повторити.</p>
   <div className="auth-preview"><div className="preview-head"><span><Sparkles size={16}/> Аналіз знань</span><span className="pill green">Приклад</span></div><div className="preview-score"><strong>70<span>%</span></strong><div><b>Основи JavaScript</b><small>7 із 10 правильних відповідей</small></div></div><div className="preview-progress"><span/></div><div className="preview-footer"><ChartNoAxesCombined size={17}/> Персональні рекомендації <ArrowRight size={16}/></div></div>
  </div><div className="auth-foot">QuizScope · Онлайн-тести та аналітика</div></div>
  <div className="auth-form-side"><div className="auth-mobile-brand"><Brand/></div><div className="auth-card"><div className="auth-switch"><button className={!register?'active':''} onClick={()=>{setRegister(false);setError('');setSuccess('');}}>Вхід</button><button className={register?'active':''} onClick={()=>{setRegister(true);setError('');setSuccess('');}}>Реєстрація</button></div>
  <h2>{register?'Створити акаунт':'З поверненням!'}</h2><p>{register?'Зареєструйтеся, щоб проходити тести.':'Увійдіть, щоб продовжити навчання.'}</p>
  <ErrorMsg message={error||initialNotice}/><Success message={success}/>
  <form className="form-stack" onSubmit={handle}>
   {register&&<label>Ім’я та прізвище<div className="input-icon"><UserRound size={18}/><input value={name} onChange={e=>setName(e.target.value)} placeholder="Ваше ім’я" required maxLength={80}/></div></label>}
   <label>Електронна пошта<div className="input-icon"><Mail size={18}/><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" required autoComplete="email"/></div></label>
   <label>Пароль<div className="input-icon"><LockKeyhole size={18}/><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={register?'Мінімум 8 символів':'Введіть пароль'} required autoComplete={register?'new-password':'current-password'}/><button type="button" className="icon-btn" aria-label={show?'Приховати пароль':'Показати пароль'} onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
   <button className="btn primary wide" disabled={busy}>{busy?'Зачекайте…':register?'Зареєструватися':'Увійти'} <ArrowRight size={17}/></button>
  </form>
  {provider==='local'&&!register&&<div className="demo-box"><b>Демонстраційний доступ</b><small>Оберіть роль, щоб заповнити дані для входу.</small><div className="demo-buttons">{accounts.map(([label,value])=><button key={value} onClick={()=>{setEmail(value+'@quizscope.demo');setPassword('Demo12345!');setError('');}}>{label}</button>)}</div></div>}
  <div className="auth-bottom"><LockKeyhole size={15}/> {provider==='firebase'?'Firebase Authentication':'Локальна демонстраційна авторизація'}</div>
  </div></div>
 </div>;
}
