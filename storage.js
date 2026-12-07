import {local,api} from "./local.js";
import {scope} from "./scope.js";
const db = local?null:await new Promise((resolve, reject) => {
  const r = indexedDB.open(scope+":projects", 2);
  r.onupgradeneeded = () => {
    if(!r.result.objectStoreNames.contains("projects"))r.result.createObjectStore("projects",{keyPath:"id"});
    r.result.createObjectStore("migrations");
  };
  r.onsuccess = () => {r.result.onversionchange=()=>r.result.close();resolve(r.result)};
  r.onerror = () => reject(r.error);
});
export function list() {
  if(local)return api("projects",{op:"list"});
  return new Promise((ok, no) => {
    const r = db.transaction("projects").objectStore("projects").getAll();
    r.onsuccess = () => ok(r.result.sort((a, b) => b.updated.localeCompare(a.updated)));
    r.onerror = () => no(r.error);
  });
}
export function save(next, expected) {
  if(local)return api("projects",{op:"save",project:next,expected});
  return projectLock(next.id,()=>new Promise((ok, no) => {
    const tx = db.transaction("projects", "readwrite"),
      s = tx.objectStore("projects"),
      r = s.get(next.id);
    let error;
    r.onsuccess = () => {
      if ((r.result?.revision ?? null) !== expected) {
        error = Error("项目版本冲突，请刷新后重新打开。");
        tx.abort();
        return;
      }
      s.put(next);
    };
    tx.oncomplete = ok;
    tx.onabort = () => no(error ?? tx.error);
  }));
}

export function projectLock(id,work){return navigator.locks.request(scope+":migration:"+id,work)}
export function pendingMigrations(){
  if(local)return api("migration",{op:"pending"});
  return new Promise((ok,no)=>{
    const r=db.transaction("migrations").objectStore("migrations").getAll();
    r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)
  })
}
export function beginMigration(p,bundle,existing){
  if(local)return api("migration",{op:"begin",record:bundle});
  return new Promise((ok,no)=>{
    const tx=db.transaction(["migrations","projects"],"readwrite");
    const projects=tx.objectStore("projects"),migrations=tx.objectStore("migrations");
    const current=projects.get(p.id),record=migrations.get(p.id);
    record.onsuccess=()=>{
      if(existing){
        if(JSON.stringify(current.result)!==JSON.stringify(existing)||record.result?.project!==bundle.project||record.result?.memory!==bundle.memory){tx.abort();return}
      }else{
        if(current.result||record.result){tx.abort();return}
        projects.add(p);migrations.add(bundle,p.id)
      }
    };
    tx.oncomplete=ok;tx.onabort=()=>no(Error("迁移检查点或目标版本已变化"));
  })
}
export function finishMigration(id){
  if(local)return;
  return new Promise((ok,no)=>{
    const tx=db.transaction("migrations","readwrite");
    tx.objectStore("migrations").delete(id);tx.oncomplete=ok;tx.onabort=()=>no(tx.error)
  })
}
