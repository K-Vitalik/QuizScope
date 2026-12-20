import {test,expect} from '@playwright/test';
async function login(page,role){
 await page.goto('/');
 await page.getByRole('button',{name:role,exact:true}).click();
 await page.getByRole('button',{name:'Увійти',exact:true}).click();
}
test('Студент: пошук, 7/10, помилки, рекомендації, історія',async({page})=>{
 await login(page,'Студент');
 await expect(page.getByRole('heading',{name:'Каталог тестів'})).toBeVisible();
 await page.getByRole('textbox',{name:'Пошук тестів'}).fill('JavaScript');
 await expect(page.locator('.test-card')).toHaveCount(1);
 await page.getByRole('button',{name:'Почати'}).click();
 const chosen=[1,0,2,0,2,0,0,1,0,2]; // 3 wrong in "Масиви"
 for(let i=0;i<chosen.length;i++){
   await page.locator('.option').nth(chosen[i]).click();
   if(i<chosen.length-1)await page.getByRole('button',{name:'Наступне'}).click();
 }
 await page.locator('.quiz-actions').getByRole('button',{name:'Завершити тест'}).click();
 await page.getByRole('button',{name:'Підтвердити'}).click();
 await expect(page.getByRole('heading',{name:'Результат тесту'})).toBeVisible();
 await expect(page.locator('.score-ring')).toContainText('70,0%');
 await expect(page.locator('.topic-row').filter({hasText:'Масиви'})).toContainText('Повторити');
 await page.locator('.result-hero').getByRole('button',{name:'Рекомендації'}).click();
 await expect(page.locator('.recommend-item')).toContainText('Масиви');
 await page.getByRole('button',{name:'Мої результати'}).click();
 await expect(page.locator('tbody')).toContainText('70,0%');
});
test('Викладач: негативна публікація, створення, редагування, видалення',async({page})=>{
 await login(page,'Викладач');
 await page.getByRole('button',{name:'Створити тест'}).click();
 await page.getByPlaceholder('Наприклад, Основи JavaScript').fill('UI тест викладача');
 await page.getByRole('button',{name:'Опублікувати'}).click();
 await expect(page.getByRole('alert')).toContainText('хоча б одне питання');
 await page.locator('.section-head').getByRole('button',{name:'Додати питання'}).click();
 await page.getByPlaceholder('Введіть запитання').fill('2 + 2?');
 await page.getByPlaceholder('Наприклад, Масиви').fill('Арифметика');
 for(let i=1;i<=4;i++)await page.getByRole('textbox',{name:'Варіант '+i,exact:true}).fill(String(i+2));
 await page.getByRole('radio',{name:'Правильна відповідь 2'}).check();
 await page.getByRole('button',{name:'Опублікувати'}).click();
 await expect(page.locator('.test-card').filter({hasText:'UI тест викладача'})).toContainText('Опубліковано');
 const card=page.locator('.test-card').filter({hasText:'UI тест викладача'});
 await card.getByRole('button',{name:'Редагувати'}).click();
 await page.getByPlaceholder('Наприклад, Основи JavaScript').fill('Оновлений UI тест');
 await page.getByRole('button',{name:'Зберегти зміни'}).click();
 await page.getByRole('button',{name:'Видалити Оновлений UI тест'}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Видалити'}).click();
 await expect(page.locator('.test-card').filter({hasText:'Оновлений UI тест'})).toHaveCount(0);
 await page.getByRole('button',{name:'Статистика',exact:true}).first().click();
 await expect(page.getByRole('heading',{name:'Статистика тестів'})).toBeVisible();
});
test('Адміністратор: список користувачів та зміна статусу',async({page})=>{
 await login(page,'Адмін');
 await expect(page.getByRole('heading',{name:'Користувачі'})).toBeVisible();
 const row=page.locator('tr').filter({hasText:'student@quizscope.demo'});
 await row.getByRole('button',{name:'Заблокувати',exact:true}).click();
 await expect(row).toContainText('Заблоковано');
 await row.getByRole('button',{name:'Розблокувати'}).click();
 await expect(row).toContainText('Активний');
});
test('Адаптивність: вхід і каталог на 360px без горизонтального прокручування',async({page})=>{
 await page.setViewportSize({width:360,height:800});await page.goto('/');
 await expect(page.getByRole('button',{name:'Увійти',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
 await login(page,'Студент');
 await expect(page.getByRole('heading',{name:'Каталог тестів'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
 await page.getByRole('button',{name:'Меню',exact:true}).click();
 await expect(page.getByRole('button',{name:'Мої результати'})).toBeVisible();
});
test('Адаптивність: редактор викладача та форма питання на 360px',async({page})=>{
 await page.setViewportSize({width:360,height:800});await login(page,'Викладач');
 await page.getByRole('button',{name:'Створити тест'}).click();
 await page.locator('.section-head').getByRole('button',{name:'Додати питання'}).click();
 await expect(page.getByPlaceholder('Введіть запитання')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
