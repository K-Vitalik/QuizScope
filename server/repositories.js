import fs from 'node:fs/promises';
import path from 'node:path';
import { assert } from './domain.js';

// Repository pattern: interchangeable adapters behind the same interface.
export class JsonRepository {
  constructor(file) { this.file = file; this.queue = Promise.resolve(); }
  async init() {
    await fs.mkdir(path.dirname(this.file), {recursive:true});
    try { this.state = JSON.parse(await fs.readFile(this.file,'utf8')); }
    catch (e) {
      if(e.code !== 'ENOENT') throw e;
      this.state = { users: {}, tests: {}, attempts: {}, sessions: {} };
      await this.flush(this.state);
    }
    return this;
  }
  async flush(state) {
    const tmp = this.file + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), {mode:0o600});
    await fs.rename(tmp, this.file);
  }
  async get(collection, id) { return structuredClone(this.state[collection]?.[id] ?? null); }
  async list(collection) { return structuredClone(Object.values(this.state[collection] ?? {})); }
  mutate(collection, id, operation) {
    const job = this.queue.then(async () => {
      const next = structuredClone(this.state);
      next[collection] ??= {};
      const old = next[collection][id] ?? null;
      const updated = operation(structuredClone(old));
      if (updated === null) delete next[collection][id]; else next[collection][id] = updated;
      await this.flush(next);
      this.state = next;
      return structuredClone(updated);
    });
    this.queue = job.catch(() => {});
    return job;
  }
  create(collection, record) { return this.mutate(collection, record.id, old => { assert(!old, 'Запис уже існує.',409); return record; }); }
  put(collection, record) { return this.mutate(collection, record.id, () => record); }
}
export class FirestoreRepository {
  constructor(db) { this.db = db; }
  ref(collection,id) { return this.db.collection(collection).doc(id); }
  async get(collection,id) { const snapshot = await this.ref(collection,id).get(); return snapshot.exists ? snapshot.data() : null; }
  async list(collection) { const snapshot = await this.db.collection(collection).get(); return snapshot.docs.map(d=>d.data()); }
  async mutate(collection,id,operation) {
    const ref = this.ref(collection,id);
    return this.db.runTransaction(async tx => {
      const snapshot = await tx.get(ref);
      const updated = operation(snapshot.exists ? snapshot.data() : null);
      if(updated === null) tx.delete(ref); else tx.set(ref,updated);
      return updated;
    });
  }
  create(collection,record) { return this.mutate(collection,record.id,old=>{assert(!old,'Запис уже існує.',409);return record;}); }
  put(collection,record) { return this.mutate(collection,record.id,()=>record); }
}
