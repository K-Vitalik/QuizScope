import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {setupProvider} from '../server/provider.js';
import {makeApp} from '../server/app.js';
let dir,file,server,base,provider,student,teacher,admin,newUser,created,attempt,completed;
async function request(route,{method='GET',token,body,status=200}={}){
 const r=await fetch(base+'/api'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json();
 assert.equal(r.status,status,JSON.stringify(data));
 return data;
}
async function login(role){return request('/auth/login',{method:'POST',body:{email:role+'@quizscope.demo',password:'Demo12345!'}});}
before(async()=>{
 dir=await mkdtemp(path.join(tmpdir(),'quizscope-'));file=path.join(dir,'store.json');
 provider=await setupProvider({provider:'local',file});server=makeApp({...provider,serveUi:false}).listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;
 student=await login('student');teacher=await login('teacher');admin=await login('admin');
});
after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));if(dir)await rm(dir,{recursive:true,force:true});});
test('FR-01: registration, invalid input, duplicate email and wrong password',async()=>{
 await request('/auth/register',{method:'POST',body:{name:'Тест',email:'bad',password:'123'},status:400});
 const body={name:'Новий Студент',email:'new@example.com',password:'Password123'};
 newUser=await request('/auth/register',{method:'POST',body:{...body,role:'admin'},status:201});
 assert.equal(newUser.role,'student');
 await request('/auth/register',{method:'POST',body,status:409});
 await request('/auth/login',{method:'POST',body:{...body,password:'wrong'},status:401});
 const logged=await request('/auth/login',{method:'POST',body});assert.equal(logged.user.id,newUser.id);
});
test('FR-02, NFR-02: teacher creates draft, publish validates and roles are checked',async()=>{
 const body={title:'Тест API',description:'Перевірка',category:'Програмування',difficulty:'Початковий',questions:[]};
 await request('/teacher/tests',{method:'POST',token:student.token,body,status:403});
 created=await request('/teacher/tests',{method:'POST',token:teacher.token,body,status:201});
 await request('/teacher/tests/'+created.id+'/publish',{method:'POST',token:teacher.token,status:400});
 const questions=Array.from({length:5},(_,i)=>({id:'p'+i,prompt:'Запитання '+i,topic:'Алгоритми',options:['A','B'],correctIndex:0}));
 created=await request('/teacher/tests/'+created.id,{method:'PUT',token:teacher.token,body:{...body,questions}});
 created=await request('/teacher/tests/'+created.id+'/publish',{method:'POST',token:teacher.token});
 assert.equal(created.status,'published');
});
test('FR-03: published catalog supports search and filtering',async()=>{
 const list=await request('/catalog?search='+encodeURIComponent('Тест API')+'&category='+encodeURIComponent('Програмування')+'&difficulty='+encodeURIComponent('Початковий'),{token:student.token});
 assert.equal(list.length,1);assert.equal(list[0].id,created.id);assert.equal(list[0].questions,undefined);
 const none=await request('/catalog?search=nonexistent',{token:student.token});assert.equal(none.length,0);
});
test('FR-04/05/07: student starts and completes attempt, correct keys hidden, 40% recommendation',async()=>{
 attempt=await request('/tests/'+created.id+'/start',{method:'POST',token:student.token,status:201});
 assert.equal(attempt.questions[0].correctIndex,undefined);
 await request('/attempts/'+attempt.id+'/submit',{method:'POST',token:student.token,body:{answers:{p0:9}},status:400});
 const results=await Promise.all([0,1].map(()=>request('/attempts/'+attempt.id+'/submit',{method:'POST',token:student.token,body:{answers:{p0:0,p1:0,p2:1,p3:1,p4:1}}})));
 completed=results[0];assert.equal(completed.percent,40);assert.equal(completed.result.topics[0].status,'repeat');assert.equal(results[1].id,completed.id);assert.equal(results[1].completedAt,completed.completedAt);
 const retry=await request('/attempts/'+attempt.id+'/submit',{method:'POST',token:student.token,body:{answers:{}}});assert.equal(retry.percent,40);
});
test('FR-06: private history, latest result and teacher statistics',async()=>{
 const history=await request('/attempts',{token:student.token});assert.equal(history.filter(x=>x.id===attempt.id).length,1);
 const latest=await request('/attempts/latest',{token:student.token});assert.equal(latest.id,attempt.id);
 const other=await request('/auth/login',{method:'POST',body:{email:newUser.email,password:'Password123'}});
 await request('/attempts/'+attempt.id,{token:other.token,status:403});
 const stats=await request('/teacher/stats',{token:teacher.token});assert.equal(stats.attemptCount,1);assert.equal(stats.average,40);
});
test('FR-02: archive removes test from catalog but preserves history',async()=>{
 await request('/teacher/tests/'+created.id,{method:'DELETE',token:teacher.token});
 assert.equal((await request('/catalog?search='+encodeURIComponent('Тест API'),{token:student.token})).length,0);
 assert.equal((await request('/attempts/'+attempt.id,{token:student.token})).percent,40);
});
test('NFR-02: admin assigns role, blocks access and cannot be edited by student',async()=>{
 await request('/admin/users',{token:student.token,status:403});
 let u=await request('/admin/users/'+newUser.id,{method:'PATCH',token:admin.token,body:{role:'teacher',blocked:true}});assert.equal(u.role,'teacher');assert.equal(u.blocked,true);
 await request('/auth/login',{method:'POST',body:{email:newUser.email,password:'Password123'},status:403});
 u=await request('/admin/users/'+newUser.id,{method:'PATCH',token:admin.token,body:{blocked:false}});assert.equal(u.blocked,false);
 const logged=await request('/auth/login',{method:'POST',body:{email:newUser.email,password:'Password123'}});assert.equal(logged.user.role,'teacher');
 // A second teacher cannot manage the original teacher's test.
 await request('/teacher/tests/'+created.id,{token:logged.token,status:403});
});
test('NFR-03: stored results remain after re-opening the repository',async()=>{
 const restarted=await setupProvider({provider:'local',file,shouldSeed:false});
 assert.equal((await restarted.repo.get('attempts',attempt.id)).result.percent,40);
 assert.equal((await restarted.repo.list('attempts')).filter(x=>x.id===attempt.id).length,1);
});
