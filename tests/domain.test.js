import {describe,it,expect} from 'vitest';
import {validateRegistration,validateTest,ResultService,TopicRecommendationStrategy,authorize} from '../server/domain.js';
import {passwordHash,verifyPassword} from '../server/auth.js';

const question=(i,topic='Масиви')=>({id:'q'+i,prompt:'Питання '+i,topic,options:['A','B','C','D'],correctIndex:0});
const questions=Array.from({length:10},(_,i)=>question(i,'Тема'));
const testInput={title:'Новий тест',description:'Перевірка',category:'Програмування',difficulty:'Початковий',questions:[question(1)]};
describe('Business logic',()=>{
 it('FR-01: registration normalizes email and validates fields',()=>{
   expect(validateRegistration({name:'  Іван ',email:' STUDENT@EXAMPLE.COM ',password:'Password123'}).email).toBe('student@example.com');
 });
 it('FR-01 negative: invalid email and short password are rejected',()=>{
   expect(()=>validateRegistration({name:'Іван',email:'wrong',password:'12345678'})).toThrow('пошту');
   expect(()=>validateRegistration({name:'Іван',email:'valid@example.com',password:'123'})).toThrow('Пароль');
 });
 it('FR-02: valid test can be published',()=>expect(validateTest(testInput,true).questions[0].correctIndex).toBe(0));
 it('FR-02 negative: empty test or undefined correct answer cannot publish',()=>{
   expect(()=>validateTest({...testInput,questions:[]},true)).toThrow('хоча б одне');
   expect(()=>validateTest({...testInput,questions:[{...question(1),correctIndex:null}]},true)).toThrow('правильну');
 });
 it('FR-05: 7 correct answers out of 10 yield 70.0%',()=>{
   const answers=Object.fromEntries(questions.map((q,i)=>[q.id,i<7?0:1]));
   expect(new ResultService().grade(questions,answers)).toMatchObject({correct:7,total:10,percent:70});
 });
 it('FR-04 negative: unknown or out-of-range answer is rejected',()=>{
   expect(()=>new ResultService().grade([question(1)],{q1:99})).toThrow('варіант');
   expect(()=>new ResultService().grade([question(1)],{unknown:0})).toThrow('Невідоме');
 });
 it('FR-04: unanswered questions count as incorrect',()=>{
   expect(new ResultService().grade([question(1)],{})).toMatchObject({correct:0,total:1,percent:0,rows:[{chosen:null,isCorrect:false}]});
 });
 it('FR-07: 2 of 5 triggers repeat, exactly 3 of 5 does not',()=>{
   const policy=new TopicRecommendationStrategy();
   const data=n=>Array.from({length:5},(_,i)=>({topic:'JavaScript',isCorrect:i<n}));
   expect(policy.analyze(data(2))[0]).toMatchObject({percent:40,status:'repeat'});
   expect(policy.analyze(data(3))[0]).toMatchObject({percent:60,status:'mastered'});
 });
 it('FR-07 boundary: less than 3 questions yields insufficient data',()=>{
   expect(new TopicRecommendationStrategy().analyze([{topic:'SQL',isCorrect:false},{topic:'SQL',isCorrect:false}])[0]).toMatchObject({total:2,status:'insufficient'});
 });
 it('NFR-02: salted hashes differ, password check works, wrong role denied',()=>{
   const a=passwordHash('Demo12345!'),b=passwordHash('Demo12345!');
   expect(a).not.toBe(b);expect(verifyPassword('Demo12345!',a)).toBe(true);expect(verifyPassword('wrong',a)).toBe(false);
   expect(()=>authorize({role:'student'},['teacher'])).toThrow('немає доступу');
 });
});
