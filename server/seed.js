import { now } from './domain.js';

export const demoAccounts = [
  {name:'Олександр Коваль',email:'student@quizscope.demo',role:'student'},
  {name:'Марія Шевченко',email:'teacher@quizscope.demo',role:'teacher'},
  {name:'Адміністратор',email:'admin@quizscope.demo',role:'admin'}
];
const q=(topic,prompt,options,correctIndex=0)=>({topic,prompt,options,correctIndex});
const tests=[
 {id:'js-basics',title:'Основи JavaScript',description:'Перевір знання змінних, типів даних, функцій та роботи з масивами.',category:'Програмування',difficulty:'Початковий',questions:[
 q('Типи даних','Який оператор перевіряє рівність без приведення типів?',['==','===','=','!=='],1),
 q('Типи даних','Яке значення повертає typeof 42?',['number','integer','string','object'],0),
 q('Типи даних','Який тип має true?',['string','number','boolean','undefined'],2),
 q('Функції','Як оголосити стрілкову функцію?',['const f = () => 1','function => f','f -> 1','const f = function => 1']),
 q('Функції','Що повертає функція без return?',['null','0','undefined','false'],2),
 q('Функції','Що означає параметр функції?',['Значення, яке передається у функцію','Ім’я файлу','Тип браузера','CSS-клас']),
 q('Масиви','Який метод додає елемент у кінець масиву?',['pop()','push()','shift()','slice()'],1),
 q('Масиви','Який метод створює новий масив після перетворення елементів?',['map()','push()','join()','sort()']),
 q('Масиви','Який індекс першого елемента масиву?',['1','-1','0','2'],2),
 q('Основи','Яке ключове слово створює константу?',['let','var','const','static'],2)
 ]},
 {id:'sql-core',title:'Реляційні бази даних',description:'SQL-запити, ключі та зв’язки між таблицями.',category:'Бази даних',difficulty:'Середній',questions:[
 q('SQL','Яка команда зчитує дані?',['SELECT','DELETE','UPDATE','DROP']),
 q('SQL','Який оператор фільтрує рядки?',['ORDER BY','WHERE','GROUP BY','LIMIT'],1),
 q('SQL','Яка команда додає рядок?',['INSERT','ALTER','CREATE','DROP']),
 q('Ключі','Що ідентифікує рядок таблиці?',['PRIMARY KEY','CHECK','VIEW','INDEX']),
 q('Ключі','Який ключ посилається на іншу таблицю?',['UNIQUE','FOREIGN KEY','PRIMARY KEY','DEFAULT'],1),
 q('Ключі','Для чого потрібне UNIQUE?',['Для сортування','Для створення резервної копії','Для унікальності значень','Для видалення'],2)
 ]},
 {id:'net-web',title:'Основи комп’ютерних мереж',description:'Протоколи TCP/IP, адресація та безпечний обмін даними.',category:'Мережі',difficulty:'Складний',questions:[
 q('Протоколи','Який протокол захищає HTTP за допомогою TLS?',['FTP','HTTPS','DNS','SMTP'],1),
 q('Протоколи','Що використовує DNS?',['Перетворення імен на IP-адреси','Рендеринг сторінок','Шифрування паролів','Створення файлів']),
 q('Протоколи','Який транспортний протокол встановлює з’єднання?',['UDP','IP','TCP','ARP'],2),
 q('Адресація','Яка довжина адреси IPv4?',['16 біт','32 біти','48 біт','128 біт'],1),
 q('Адресація','Яка адреса призначена для loopback IPv4?',['0.0.0.0','255.255.255.255','127.0.0.1','8.8.8.8'],2),
 q('Адресація','Для чого потрібна маска підмережі?',['Щоб розділяти адресу мережі та вузла','Для шифрування','Для DNS-запитів','Для передачі файлів'])
 ]}
];
export async function seed(repo,auth,password) {
  const users={};
  for(const account of demoAccounts) {
    const existing=(await repo.list('users')).find(u=>u.email===account.email);
    users[account.role]=existing ?? await auth.createUser({...account,password},account.role);
  }
  for(const t of tests) {
    if(await repo.get('tests',t.id)) continue;
    await repo.create('tests',{...t,teacherId:users.teacher.id,author:users.teacher.name,status:'published',version:1,createdAt:now(),updatedAt:now(),
      questions:t.questions.map((item,i)=>({...item,id:t.id+'-q'+(i+1) }))});
  }
}
