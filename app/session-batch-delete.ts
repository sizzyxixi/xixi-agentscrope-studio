/** Apply successful deletions as each bounded batch settles, retaining failed IDs for retry. */
export async function deleteSessionBatch<T extends { id: string; status: string }>({ sessions, deleteOne, assertScope, onDeleted }: {
  sessions: T[];
  deleteOne: (session: T) => Promise<void>;
  assertScope: () => void;
  onDeleted: (ids: string[]) => void;
}): Promise<{ deleted: string[]; failed: string[] }> {
  const deleted: string[] = [];
  const failed: string[] = [];
  for (let offset = 0; offset < sessions.length; offset += 5) {
    assertScope();
    const batch = sessions.slice(offset, offset + 5);
    const results = await Promise.allSettled(batch.map(async session => {
      if (session.status !== "ready") throw new Error("会话正在运行，请先停止。");
      await deleteOne(session);
    }));
    assertScope();
    const removed = batch.filter((_, index) => results[index].status === "fulfilled").map(session => session.id);
    deleted.push(...removed);
    failed.push(...batch.filter((_, index) => results[index].status === "rejected").map(session => session.id));
    onDeleted(removed);
  }
  return { deleted, failed };
}
