// Host binds the partition to its active project and identity before exposing operations.
import { initial, transition, conflict_peers, lookup, backup, restore } from "./sky_memory.js";

export async function openMemory(scope, name = "sky-memory-v1") {
  const key = JSON.stringify({project: scope.project, owner: scope.owner});
  const empty = initial(key);
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("partitions");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.onversionchange = () => db.close();
  // Read, Rust validation/CAS and put share one live IDB transaction, also across tabs.
  function access(mode, operation) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("partitions", mode);
      const table = tx.objectStore("partitions");
      const request = table.get(key);
      let result, failure;
      request.onsuccess = () => {
        try {
          const row = request.result ?? {state: empty, previous: null};
          result = operation(row);
          if (mode === "readwrite") {
            if (new TextEncoder().encode(row.state).length > 24 * 1024 * 1024) throw Error("partition size limit");
            table.put(row, key);
          }
        } catch (e) { failure = e; tx.abort(); }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure ?? tx.error ?? Error("transaction aborted"));
    });
  }
  return {
    peers: id => access("readonly", r => JSON.parse(conflict_peers(key,r.state,id))),
    history: () => access("readonly", r => r.history ?? []),
    applyBatch: (expected, commands) => access("readwrite", r => {
      if (!commands.length || commands.length > 32) throw Error("invalid batch");
      let revision = expected;
      const history = r.history ?? [];
      for (const command of commands) {
        r.state = transition(key, r.state, BigInt(revision), JSON.stringify(command), BigInt(Date.now()));
        revision = JSON.parse(r.state).revision;
        history.push({revision, id:command.id, action:command.action ?? command.op});
      }
      r.history = history;
      return revision;
    }),
    revision: () => access("readonly", r => JSON.parse(r.state).revision),
    apply: (expected, command, now = Date.now()) => access("readwrite", r => {
      r.state = transition(key, r.state, BigInt(expected), JSON.stringify(command), BigInt(now));
      return JSON.parse(r.state).revision;
    }),
    search: q => access("readonly", r => JSON.parse(lookup(key,r.state,JSON.stringify(q)))),
    backup: () => access("readonly", r => backup(key,r.state)),
    previousBackup: () => access("readonly", r => r.previous === null ? null : backup(key,r.previous)),
    restore: (expected, archive, projectPackage) => access("readwrite", r => {
      if(projectPackage && expected!==0)throw Error("迁移目标记忆版本已变化");
      const migration=projectPackage?JSON.parse(projectPackage).manifest.project_sha256:null;
      if(migration && r.history?.at(-1)?.migration===migration && JSON.parse(r.state).revision===r.history.at(-1).revision) return r.history.at(-1).revision;
      const next = restore(key,r.state,BigInt(expected),archive);
      r.previous = r.state; r.state = next;
      (r.history ??= []).push({revision:JSON.parse(next).revision, action:"Restore",...(migration?{migration}:{})});
      return JSON.parse(next).revision;
    }),
    close: () => db.close()
  };
}
