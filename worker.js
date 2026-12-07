import {scope} from "./scope.js";
const modules = new Map();
async function load(name) {
  if (!modules.has(name)) modules.set(name, (async () => {
    const m = await import("./modules/" + name + "/" + name + ".js");
    await m.default();
    return m;
  })());
  try {
    return await modules.get(name);
  } catch (e) {
    modules.delete(name);
    throw e;
  }
}
self.onmessage = async ({
  data: {
    id,binding,
    op,
    args
  }
}) => {
  try {
    let value;
    if (op === "draft") value = JSON.parse((await load("sky_plan")).draft_json(JSON.stringify(args)));else if (op === "checks") value = JSON.parse((await load("sky_workflow")).physical_checks(JSON.stringify(args)));else if (op === "csv" || op === "mesh") {
      const m = await load("sky_web");
      value = JSON.parse((op === "csv" ? m.analyze_csv : m.read_obj)(args));
    } else if(op==="checkMemory"){
      const m=await load("sky_memory");
      const key=JSON.stringify({project:args.project,owner:"local"});
      const state=JSON.parse(m.restore(key,m.initial(key),0n,args.archive));
      value=Object.keys(state.facts).length;
    } else if(op==="export"){
      value=(await load("sky_web")).export_project(JSON.stringify(args));
    } else if (op === "change" || op === "import") {
      const m = await load("sky_web");
      value = JSON.parse(op === "import" ? m.import_project(args) : m.change_project(JSON.stringify(args.project), JSON.stringify(args.command), args.time));
    } else if (op === "memory") {
      await load("sky_memory");
      const {
        openMemory
      } = await import("./modules/sky_memory/indexeddb.js");
      const db = await openMemory({
        project: args.project,
        owner: "local"
      },scope+":memory");
      try {
        const {
          method,
          params
        } = args;
        if (!["backup", "restore", "search", "applyBatch", "history", "previousBackup", "peers"].includes(method)) throw Error("未知记忆操作");
        value = await db[method](...params);
      } finally {
        db.close();
      }
    } else throw Error("未知任务");
    self.postMessage({
      id,binding,
      value
    });
  } catch (e) {
    self.postMessage({
      id,binding,
      error: String(e)
    });
  }
};
