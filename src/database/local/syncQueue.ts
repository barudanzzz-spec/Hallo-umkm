import { dbPromise } from "./sqlite";

export type SyncQueueItem = {
  id: string;
  entity: string;
  operation: string;
  payload: unknown;
};

export async function enqueueSync(item: SyncQueueItem) {
  const db = await dbPromise;
  await db.runAsync(
    `INSERT INTO sync_queue (id, entity, operation, payload, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
    item.id, item.entity, item.operation, JSON.stringify(item.payload), new Date().toISOString()
  );
}

export async function getPendingSyncItems() {
  const db = await dbPromise;
  return db.getAllAsync<{
    id: string; entity: string; operation: string; payload: string;
    status: string; retry_count: number; created_at: string;
  }>(
    "SELECT * FROM sync_queue WHERE status = 'pending' ORDER BY created_at ASC"
  );
}
