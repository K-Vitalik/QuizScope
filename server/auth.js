import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { AppError, assert, normalizeEmail, validateRegistration, now, publicUser } from './domain.js';
export const hash = text => createHash('sha256').update(text).digest('hex');
export function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password,salt,64).toString('hex');
}
export function verifyPassword(password, stored) {
  if (typeof password !== 'string' || password.length > 128 || !stored) return false;
  const [salt, digest] = stored.split(':');
  const expected = Buffer.from(digest,'hex');
  const actual = scryptSync(password,salt,64);
  return expected.length === actual.length && timingSafeEqual(actual,expected);
}
function profile(id,email,name,role='student') {return {id,email,name,role,blocked:false,createdAt:now()};}

export class LocalAuth {
  constructor(repo) { this.repo=repo; }
  async createUser(input,role='student') {
    const {email,name,password}=validateRegistration(input);
    const user = {...profile(hash(email).slice(0,32),email,name,role),passwordHash:passwordHash(password)};
    try { await this.repo.create('users',user); }
    catch(e) { if(e.status===409) throw new AppError('Ця електронна пошта вже зареєстрована.',409); throw e; }
    return user;
  }
  async login(email,password) {
    const user = await this.repo.get('users',hash(normalizeEmail(email)).slice(0,32));
    assert(user && verifyPassword(password,user.passwordHash),'Неправильна електронна пошта або пароль.',401);
    assert(!user.blocked,'Обліковий запис заблоковано.',403);
    const token=randomBytes(32).toString('hex');
    await this.repo.create('sessions',{id:hash(token),userId:user.id,expiresAt:Date.now()+24*60*60*1000});
    return {token,user:publicUser(user)};
  }
  async authenticate(token) {
    const session=await this.repo.get('sessions',hash(token));
    assert(session && session.expiresAt>Date.now(),'Сесія завершилася. Увійдіть повторно.',401);
    const user=await this.repo.get('users',session.userId);
    assert(user && !user.blocked,'Обліковий запис недоступний.',403);
    return user;
  }
  async logout(token) { await this.repo.mutate('sessions',hash(token),()=>null); }
}

export class FirebaseAuth {
  constructor(repo,adminAuth,apiKey) { this.repo=repo;this.adminAuth=adminAuth;this.apiKey=apiKey; }
  async createUser(input,role='student') {
    const {email,name,password}=validateRegistration(input);
    let record;
    try { record=await this.adminAuth.createUser({email,password,displayName:name}); }
    catch(e) { if(e.code==='auth/email-already-exists') throw new AppError('Ця електронна пошта вже зареєстрована.',409);throw e; }
    const user=profile(record.uid,email,name,role);
    try { await this.repo.create('users',user); }
    catch(e) { await this.adminAuth.deleteUser(record.uid); throw e; }
    return user;
  }
  async login(email,password) {
    assert(typeof password==='string' && password.length<=128,'Неправильні дані.',400);
    const result=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+encodeURIComponent(this.apiKey),{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:normalizeEmail(email),password,returnSecureToken:true})
    });
    const payload=await result.json();
    if(!result.ok) {
      if(result.status===429 || payload.error?.message?.includes('TOO_MANY_ATTEMPTS')) throw new AppError('Забагато спроб. Спробуйте пізніше.',429);
      throw new AppError('Неправильна електронна пошта або пароль.',401);
    }
    const user=await this.repo.get('users',payload.localId);
    assert(user && !user.blocked,'Обліковий запис недоступний.',403);
    return {token:payload.idToken,user:publicUser(user)};
  }
  async authenticate(token) {
    let decoded;
    try { decoded=await this.adminAuth.verifyIdToken(token,true); }
    catch { throw new AppError('Сесія завершилася. Увійдіть повторно.',401); }
    const user=await this.repo.get('users',decoded.uid);
    assert(user && !user.blocked,'Обліковий запис недоступний.',403);
    return user;
  }
  async logout(token) {
    const user=await this.authenticate(token);
    // Revoke existing sessions for this account; UI also removes its token.
    await this.adminAuth.revokeRefreshTokens(user.id);
  }
}
