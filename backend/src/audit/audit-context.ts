import { AsyncLocalStorage } from 'async_hooks';

export interface AuditActor {
  id: string;
  name: string;
  email: string;
}

const storage = new AsyncLocalStorage<AuditActor | undefined>();

export const AuditContext = {
  run<T>(actor: AuditActor | undefined, fn: () => T): T {
    return storage.run(actor, fn);
  },
  getActor(): AuditActor | undefined {
    return storage.getStore();
  },
};
