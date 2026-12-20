import { randomUUID } from 'node:crypto';
import { assert, authorize, own, validateTest, testSummary, safeQuestion, ResultService, now, publicUser, ROLES, percent } from './domain.js';

export class TestService {
  constructor(repo) {this.repo=repo;}
  async catalog(user, filters={}) {
    authorize(user,['student']);
    const search=String(filters.search??'').trim().toLocaleLowerCase('uk-UA');
    return (await this.repo.list('tests')).filter(t=>t.status==='published')
      .filter(t=>!search||t.title.toLocaleLowerCase('uk-UA').includes(search))
      .filter(t=>!filters.category||t.category===filters.category)
      .filter(t=>!filters.difficulty||t.difficulty===filters.difficulty)
      .map(testSummary).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  }
  async mine(user) {
    authorize(user,['teacher']);
    return (await this.repo.list('tests')).filter(t=>t.teacherId===user.id && t.status!=='archived').map(testSummary).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  }
  async get(user,id) {authorize(user,['teacher']);return own(await this.repo.get('tests',id),user,'teacherId');}
  async create(user,input) {
    authorize(user,['teacher']);
    return this.repo.create('tests',{id:randomUUID(),...validateTest(input,false),teacherId:user.id,author:user.name,status:'draft',version:1,createdAt:now(),updatedAt:now()});
  }
  async update(user,id,input) {
    authorize(user,['teacher']);
    return this.repo.mutate('tests',id,old=>{
      own(old,user,'teacherId'); assert(old.status!=='archived','Тест видалено.',404);
      return {...old,...validateTest(input,old.status==='published'),version:old.version+1,updatedAt:now()};
    });
  }
  async publish(user,id) {
    authorize(user,['teacher']);
    return this.repo.mutate('tests',id,old=>{
      own(old,user,'teacherId');assert(old.status!=='archived','Тест видалено.',404);
      return {...old,...validateTest(old,true),status:'published',updatedAt:now()};
    });
  }
  async archive(user,id) {
    authorize(user,['teacher']);
    return this.repo.mutate('tests',id,old=>({...own(old,user,'teacherId'),status:'archived',updatedAt:now()}));
  }
}
const attemptSummary=a=>({id:a.id,testId:a.testId,testTitle:a.testTitle,category:a.category,difficulty:a.difficulty,studentName:a.studentName,startedAt:a.startedAt,completedAt:a.completedAt,status:a.status,correct:a.result?.correct??null,total:a.questions.length,percent:a.result?.percent??null});
const presentAttempt=a=>a.status==='completed' ? {...attemptSummary(a),result:a.result} : {...attemptSummary(a),questions:a.questions.map(safeQuestion)};
export class AttemptService {
  constructor(repo,resultService=new ResultService()) {this.repo=repo;this.resultService=resultService;}
  async start(user,id) {
    authorize(user,['student']);
    const t=await this.repo.get('tests',id);
    assert(t?.status==='published','Тест недоступний.',404);
    // Each attempt is a snapshot: edits to the test cannot alter its grading.
    const a={id:randomUUID(),testId:t.id,testTitle:t.title,category:t.category,difficulty:t.difficulty,teacherId:t.teacherId,studentId:user.id,studentName:user.name,questions:t.questions,version:t.version,status:'started',startedAt:now(),completedAt:null,result:null};
    await this.repo.create('attempts',a);
    return presentAttempt(a);
  }
  async get(user,id) {
    authorize(user,['student']);
    return presentAttempt(own(await this.repo.get('attempts',id),user,'studentId'));
  }
  async submit(user,id,answers) {
    authorize(user,['student']);
    const a=await this.repo.mutate('attempts',id,old=>{
      own(old,user,'studentId');
      if (old.status==='completed') return old; // idempotent, including concurrent retries
      const result=this.resultService.grade(old.questions,answers);
      return {...old,status:'completed',completedAt:now(),result};
    });
    return presentAttempt(a);
  }
  async history(user) {
    authorize(user,['student']);
    return (await this.repo.list('attempts')).filter(a=>a.studentId===user.id).sort((a,b)=>(b.completedAt??b.startedAt).localeCompare(a.completedAt??a.startedAt)).map(attemptSummary);
  }
  async latest(user) {
    authorize(user,['student']);
    const list=(await this.repo.list('attempts')).filter(a=>a.studentId===user.id&&a.status==='completed').sort((a,b)=>b.completedAt.localeCompare(a.completedAt));
    return list.length?presentAttempt(list[0]):null;
  }
  async stats(user) {
    authorize(user,['teacher']);
    const tests=(await this.repo.list('tests')).filter(t=>t.teacherId===user.id);
    const attempts=(await this.repo.list('attempts')).filter(a=>a.teacherId===user.id&&a.status==='completed').sort((a,b)=>b.completedAt.localeCompare(a.completedAt));
    const perTest=tests.map(t=>{
      const list=attempts.filter(a=>a.testId===t.id);
      return {id:t.id,title:t.title,status:t.status,attempts:list.length,average:list.length?Math.round(list.reduce((sum,a)=>sum+a.result.percent,0)/list.length*10)/10:null};
    });
    return {attemptCount:attempts.length,studentCount:new Set(attempts.map(a=>a.studentId)).size,average:attempts.length?Math.round(attempts.reduce((s,a)=>s+a.result.percent,0)/attempts.length*10)/10:null,perTest,recent:attempts.map(attemptSummary)};
  }
}
export class UserService {
  constructor(repo){this.repo=repo;}
  async all(user){authorize(user,['admin']);return(await this.repo.list('users')).map(publicUser);}
  async change(user,id,input){
    authorize(user,['admin']);assert(user.id!==id,'Не можна змінити власний обліковий запис.');
    const updated=await this.repo.mutate('users',id,old=>{
      assert(old,'Користувача не знайдено.',404);
      const next={...old};
      if(input.role!==undefined){assert(ROLES.includes(input.role),'Невідома роль.');next.role=input.role;}
      if(input.blocked!==undefined){assert(typeof input.blocked==='boolean','Некоректний статус.');next.blocked=input.blocked;}
      return next;
    });
    return publicUser(updated);
  }
}
