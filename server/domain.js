// Domain layer: pure validation and scoring functions; no HTTP or persistence.
import { randomUUID } from 'node:crypto';

export const ROLES = ['student', 'teacher', 'admin'];
export const DIFFICULTIES = ['Початковий', 'Середній', 'Складний'];
export const CATEGORIES = ['Програмування', 'Вебтехнології', 'Бази даних', 'Мережі', 'Математика', 'Інше'];

export class AppError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export const assert = (condition, message, status = 400) => {
  if (!condition) throw new AppError(message, status);
};
export const now = () => new Date().toISOString();
export const normalizeEmail = value => String(value ?? '').trim().toLowerCase();
export const clean = value => String(value ?? '').trim();
export const percent = (correct, total) => total ? Math.round(correct / total * 1000) / 10 : 0;

export function validateCredentials(email, password) {
  assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email)), 'Введіть коректну електронну пошту.');
  assert(typeof password === 'string' && password.length >= 8 && password.length <= 128, 'Пароль має містити від 8 до 128 символів.');
}
export function validateRegistration(input) {
  validateCredentials(input.email, input.password);
  const name = clean(input.name);
  assert(name.length >= 2 && name.length <= 80, 'Ім’я має містити від 2 до 80 символів.');
  return { email: normalizeEmail(input.email), name, password: input.password };
}

export function validateTest(input, publish = false) {
  const title = clean(input.title);
  const description = clean(input.description);
  assert(title.length >= 3 && title.length <= 120, 'Назва тесту має містити від 3 до 120 символів.');
  assert(description.length <= 1000, 'Опис не може перевищувати 1000 символів.');
  assert(CATEGORIES.includes(input.category), 'Оберіть категорію.');
  assert(DIFFICULTIES.includes(input.difficulty), 'Оберіть рівень складності.');
  assert(Array.isArray(input.questions) && input.questions.length <= 100, 'Максимум 100 питань у тесті.');
  if (publish) assert(input.questions.length > 0, 'Для публікації додайте хоча б одне питання.');
  const questions = input.questions.map((q, i) => {
    const prompt = clean(q.prompt), topic = clean(q.topic);
    assert(prompt.length <= 500 && topic.length <= 80, `Питання №${i + 1}: перевищено довжину тексту або теми.`);
    assert(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 6, `Питання №${i+1}: додайте від 2 до 6 варіантів.`);
    const options = q.options.map(clean);
    assert(options.every(x => x.length <= 250), 'Варіант відповіді занадто довгий.');
    const correctIndex = Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < options.length ? q.correctIndex : null;
    if (publish) {
      assert(prompt && topic && options.every(Boolean), `Питання №${i+1}: заповніть текст, тему й усі варіанти.`);
      assert(new Set(options.map(x => x.toLowerCase())).size === options.length, `Питання №${i+1}: варіанти відповідей мають бути різними.`);
      assert(correctIndex !== null, `Питання №${i+1}: оберіть одну правильну відповідь.`);
    }
    return { id: clean(q.id) || randomUUID(), prompt, topic, options, correctIndex };
  });
  assert(new Set(questions.map(q => q.id)).size === questions.length, 'Ідентифікатори питань мають бути унікальними.');
  return { title, description, category: input.category, difficulty: input.difficulty, questions };
}

// Strategy pattern: interchangeable recommendation policies.
export class TopicRecommendationStrategy {
  constructor({ threshold = 60, minQuestions = 3 } = {}) {
    this.threshold = threshold;
    this.minQuestions = minQuestions;
  }
  analyze(rows) {
    const groups = new Map();
    for (const row of rows) {
      const key = row.topic.trim().toLocaleLowerCase('uk-UA');
      const group = groups.get(key) ?? { topic: row.topic, total: 0, correct: 0 };
      group.total++;
      if (row.isCorrect) group.correct++;
      groups.set(key, group);
    }
    return [...groups.values()].map(g => {
      const rate = percent(g.correct, g.total);
      // Compare the exact ratio, not the rounded display percentage.
      const status = g.total < this.minQuestions ? 'insufficient' : g.correct * 100 < this.threshold * g.total ? 'repeat' : 'mastered';
      return { ...g, percent: rate, status };
    }).sort((a,b) => a.percent - b.percent || a.topic.localeCompare(b.topic, 'uk'));
  }
}

export class ResultService {
  constructor(strategy = new TopicRecommendationStrategy()) { this.strategy = strategy; }
  grade(questions, answers) {
    assert(questions.length > 0, 'Тест не містить питань.');
    assert(answers && typeof answers === 'object' && !Array.isArray(answers), 'Некоректні відповіді.');
    assert(Object.keys(answers).every(id => questions.some(q => q.id === id)), 'Невідоме питання у відповідях.');
    const rows = questions.map(q => {
      const chosen = answers[q.id] ?? null;
      assert(chosen === null || Number.isInteger(chosen) && chosen >= 0 && chosen < q.options.length, 'Некоректний варіант відповіді.');
      return { id: q.id, prompt: q.prompt, topic: q.topic, options: q.options, chosen, correctIndex: q.correctIndex, isCorrect: chosen === q.correctIndex };
    });
    const correct = rows.filter(r => r.isCorrect).length;
    return { correct, total: rows.length, percent: percent(correct, rows.length), rows, topics: this.strategy.analyze(rows) };
  }
}
export function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, blocked: !!user.blocked, createdAt: user.createdAt };
}
export function testSummary(test) {
  const { questions, ...rest } = test;
  return { ...rest, questionCount: questions.length, topics: [...new Set(questions.map(q => q.topic).filter(Boolean))] };
}
export function safeQuestion(q) {
  const { correctIndex, ...safe } = q;
  return safe;
}
export function authorize(user, roles) {
  assert(roles.includes(user.role), 'У вас немає доступу до цієї дії.', 403);
}
export function own(record, user, field) {
  assert(record, 'Запис не знайдено.', 404);
  assert(record[field] === user.id, 'Ви не маєте доступу до цього запису.', 403);
  return record;
}
