import 'dotenv/config';
import { setupProvider } from './provider.js';
import { makeApp } from './app.js';
try {
  const provider=await setupProvider();
  const port=Number(process.env.PORT||4173),host=process.env.HOST||'127.0.0.1';
  makeApp(provider).listen(port,host,()=>console.log(`QuizScope: http://${host}:${port} | storage: ${provider.provider}`));
} catch (e) { console.error('Не вдалося запустити QuizScope:',e.message);process.exit(1); }
