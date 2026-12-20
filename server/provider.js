import path from 'node:path';
import { JsonRepository, FirestoreRepository } from './repositories.js';
import { LocalAuth, FirebaseAuth } from './auth.js';
import { seed } from './seed.js';
export async function setupProvider({provider=process.env.DATA_PROVIDER||'local',file=process.env.DATA_FILE||path.resolve('data/demo.json'),shouldSeed=true}={}) {
  if(provider==='firebase'){
    const projectId=process.env.FIREBASE_PROJECT_ID,apiKey=process.env.FIREBASE_WEB_API_KEY;
    if(!projectId||!apiKey) throw new Error('Заповніть FIREBASE_PROJECT_ID та FIREBASE_WEB_API_KEY у .env.');
    const {initializeApp,getApps,applicationDefault}=await import('firebase-admin/app');
    const {getFirestore}=await import('firebase-admin/firestore');
    const {getAuth}=await import('firebase-admin/auth');
    const app=getApps()[0]??initializeApp({projectId,credential:applicationDefault()});
    const repo=new FirestoreRepository(getFirestore(app));
    return {provider,repo,auth:new FirebaseAuth(repo,getAuth(app),apiKey)};
  }
  if(provider!=='local') throw new Error('DATA_PROVIDER має бути local або firebase.');
  const repo=await new JsonRepository(file).init();
  const auth=new LocalAuth(repo);
  if(shouldSeed && !(await repo.list('users')).length) await seed(repo,auth,'Demo12345!');
  return {provider,repo,auth};
}
