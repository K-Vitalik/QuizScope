import 'dotenv/config';
import { setupProvider } from './provider.js';
import { seed } from './seed.js';
const password=process.env.SEED_PASSWORD;
if(!password||password.length<12){console.error('У .env вкажіть SEED_PASSWORD довжиною щонайменше 12 символів.');process.exit(1);}
const {repo,auth}=await setupProvider({provider:'firebase'});
await seed(repo,auth,password);
console.log('Firebase: демонстраційні користувачі та тести готові.');
process.exit(0);
