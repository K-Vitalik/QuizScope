import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { assert, publicUser, AppError } from './domain.js';
import { TestService, AttemptService, UserService } from './services.js';

export function makeApp({repo,auth,provider,serveUi=true}) {
  const app=express();
  app.disable('x-powered-by');
  app.use(express.json({limit:'600kb'}));
  app.use('/api', (req,res,next)=> {
    res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');next();
  });
  app.param('id',(req,res,next,id)=>{
    if(!/^[A-Za-z0-9_-]{1,120}$/.test(id)||['__proto__','constructor','prototype'].includes(id))return next(new AppError('Некоректний ідентифікатор.',400));
    next();
  });
  app.use('/api',(req,res,next)=>{
    if(['POST','PUT','PATCH'].includes(req.method)){
      if(req.body===undefined)req.body={};
      if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))return next(new AppError('Некоректний формат даних.',400));
    }
    next();
  });
  const tests=new TestService(repo),attempts=new AttemptService(repo),users=new UserService(repo);
  app.get('/api/health',(req,res)=>res.json({status:'ok',provider}));
  const loginAttempts=new Map();
  const throttle=(req,res,next)=>{
    const t=Date.now(),ip=req.ip;
    if(loginAttempts.size>5000) loginAttempts.clear();
    const window=loginAttempts.get(ip)??{count:0,until:0};
    const current=window.until>t?window:{count:0,until:t+60000};
    current.count++;loginAttempts.set(ip,current);
    if(current.count>25) return next(new AppError('Забагато спроб входу. Зачекайте хвилину.',429));
    next();
  };
  app.post('/api/auth/register',throttle,async(req,res)=>res.status(201).json(publicUser(await auth.createUser(req.body))));
  app.post('/api/auth/login',throttle,async(req,res)=>res.json(await auth.login(req.body.email,req.body.password)));
  app.use('/api',async(req,res,next)=>{
    const token=req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];
    assert(token,'Спочатку увійдіть до системи.',401);
    req.user=await auth.authenticate(token);
    req.token=token;
    next();
  });
  app.get('/api/auth/me',(req,res)=>res.json(publicUser(req.user)));
  app.post('/api/auth/logout',async(req,res)=>{await auth.logout(req.token);res.json({ok:true});});
  app.get('/api/catalog',async(req,res)=>res.json(await tests.catalog(req.user,req.query)));
  app.get('/api/teacher/tests',async(req,res)=>res.json(await tests.mine(req.user)));
  app.post('/api/teacher/tests',async(req,res)=>res.status(201).json(await tests.create(req.user,req.body)));
  app.get('/api/teacher/tests/:id',async(req,res)=>res.json(await tests.get(req.user,req.params.id)));
  app.put('/api/teacher/tests/:id',async(req,res)=>res.json(await tests.update(req.user,req.params.id,req.body)));
  app.post('/api/teacher/tests/:id/publish',async(req,res)=>res.json(await tests.publish(req.user,req.params.id)));
  app.delete('/api/teacher/tests/:id',async(req,res)=>{await tests.archive(req.user,req.params.id);res.json({ok:true});});
  app.post('/api/tests/:id/start',async(req,res)=>res.status(201).json(await attempts.start(req.user,req.params.id)));
  app.get('/api/attempts',async(req,res)=>res.json(await attempts.history(req.user)));
  app.get('/api/attempts/latest',async(req,res)=>res.json(await attempts.latest(req.user)));
  app.get('/api/attempts/:id',async(req,res)=>res.json(await attempts.get(req.user,req.params.id)));
  app.post('/api/attempts/:id/submit',async(req,res)=>res.json(await attempts.submit(req.user,req.params.id,req.body.answers)));
  app.get('/api/teacher/stats',async(req,res)=>res.json(await attempts.stats(req.user)));
  app.get('/api/admin/users',async(req,res)=>res.json(await users.all(req.user)));
  app.patch('/api/admin/users/:id',async(req,res)=>res.json(await users.change(req.user,req.params.id,req.body)));
  app.use('/api',(req,res)=>res.status(404).json({error:'Маршрут не знайдено.'}));
  if(serveUi){
    const dist=path.resolve('dist');
    if(fs.existsSync(path.join(dist,'index.html'))){
      app.use(express.static(dist));
      app.get('/{*path}',(req,res)=>res.sendFile(path.join(dist,'index.html')));
    }else app.get('/',(req,res)=>res.send('API запущено. Виконайте npm run build або npm run dev для інтерфейсу.'));
  }
  app.use((err,req,res,next)=>{
    if(res.headersSent)return next(err);
    const status=err.status||500;
    if(status>=500)console.error(err);
    res.status(status).json({error:status>=500?'Внутрішня помилка сервера. Спробуйте пізніше.':err.type==='entity.parse.failed'?'Некоректний формат запиту.':err.message});
  });
  return app;
}
