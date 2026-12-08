import {local,api} from "./local.js";
import {scope} from "./scope.js";
import {home as refinedHome,ic} from './refined.js';
import './motion.js';
import init, { mount_shell } from "./modules/sky_web/sky_web.js";
import { list, save, projectLock, pendingMigrations, beginMigration, finishMigration } from "./storage.js";
const $ = s => document.querySelector(s);
const esc = x => String(x ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);
const names = {
  home: "项目首页",
  workspace: "科研工作区",
  workflow: "工作流",
  model: "模型与可视化",
  analysis: "数据分析",
  memory: "科研记忆",
  runs: "运行记录",
  settings: "设置"
};
const marks = {
  home: "⌂",
  workspace: "✎",
  workflow: "⑂",
  model: "◇",
  analysis: "▥",
  memory: "▤",
  runs: "◷",
  settings: "⚙",
  collapse: "⇤"
};
const btn = (a, t, primary = false) => '<button data-action="' + a + '" class="' + (primary ? "primary" : "") + '">' + esc(t) + '</button>';
const panel = (h, body) => '<section class="panel"><h2>' + esc(h) + '</h2>' + body + '</section>';
const empty = s => '<p class="empty">' + esc(s) + '</p>';
const title = (h, tools = "") => '<div class="title"><h1>' + esc(h) + '</h1><div class="actions">' + tools + '</div></div>';
const row = (a, b) => '<div class="item row"><div>' + a + '</div><div class="actions">' + b + '</div></div>';
const actions = {};
let pageActions = {};
let projects = [],
  active = sessionStorage.getItem(scope+"-project"),
  filter = "active",
  viewId = 0,
  worker,
  seq = 0;
const pending = new Map();
function discardWorker(host,reason){
 if(worker!==host)return;
 worker=null;host.terminate();
 for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error(reason))}
 pending.clear();
}
async function job(op,args,context={}) {
  if(local&&op==="memory")return api("memory",args);
  const id=++seq;
  const payload=JSON.stringify(args);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(payload))),v=>v.toString(16).padStart(2,"0")).join("");
  const binding={project:context.project??(typeof args?.project==="string"?args.project:args?.project?.id)??active,task:context.task??null,revision:context.revision??args?.project?.revision??projects.find(p=>p.id===active)?.revision??null,digest,id};
  if (!worker) {
    worker = new Worker(new URL("worker.js", import.meta.url), {
      type: "module"
    });
    worker.onmessage = ({
      data
    }) => {
      const pair = pending.get(data.id);
      if (!pair || JSON.stringify(data.binding)!==pair.binding) return;
      clearTimeout(pair.timer);pending.delete(data.id);
      data.error ? pair.reject(Error(data.error)) : pair.resolve(data.value);
    };
    const host=worker;
    host.onerror=host.onmessageerror=()=>discardWorker(host,"工作模块失败，请重新打开并核查数据");
  }
  return new Promise((resolve, reject) => {
    const host=worker;pending.set(id, {binding:JSON.stringify(binding),timer:setTimeout(()=>discardWorker(host,"工作模块超时，已停止。请刷新核查写入状态"),30000),
      resolve,
      reject
    });
    worker.postMessage({
      id,binding,
      op,
      args
    });
  });
}
function notify(text) {
  $("#toast").textContent = text;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => $("#toast").textContent = "", 6000);
}
function dialog(h, body) {
  const d = $("#dialog");
  d.innerHTML = "<h2>" + esc(h) + "</h2>" + body;
  if (!d.open) d.showModal();
}
function inspect(h, body) {
  const d = $("#inspector");
  d.innerHTML = '<div class="row"><h2>' + esc(h) + '</h2>' + btn("dismiss", "关闭") + "</div>" + body;
  d.hidden = false;
  d.querySelector("button").focus();
}
function download(name, body, type = "application/json") {
  const u = URL.createObjectURL(new Blob([body], {
      type
    })),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
}
function pick(accept, limit, cb) {
  const f = document.createElement("input");
  f.type = "file";
  f.accept = accept;
  f.onchange = async () => {
    try {
      const file = f.files[0];
      if (!file) return;
      if (file.size > limit) throw Error("文件超过容量限制");
      await cb(await file.text());
    } catch (e) {
      notify(String(e));
    }
  };
  f.click();
}
const current = () => projects.find(p => p.id === active && p.status === "active");
function choose(id) {
  active = id;
  sessionStorage.setItem(scope+"-project", id);
}
async function change(p, command) {
  const next = await job("change", {
    project: p,
    command,
    time: new Date().toISOString()
  });
  await save(next, p.revision);
  await render();
  return next;
}
function projectForm(p) {
  dialog(p ? "修改项目名称" : "新建科研项目", '<form id="projectForm"><label>项目名称<input name="name" maxlength="80" required autofocus value="' + esc(p?.name) + '"></label><div class="actions">' + btn("close", "取消") + '<button class="primary">保存项目</button></div></form>');
  $("#projectForm").onsubmit = async e => {
    e.preventDefault();
    const name = e.target.elements.name.value.trim();
    if (!name) return;
    try {
      if (p) await change(p, {
        op: "rename",
        value: name
      });else {
        const id = crypto.randomUUID(),
          updated = new Date().toISOString();
        await save({
          id,
          name,
          updated,
          status: "active",
          schema: 1,
          revision: 1,
          tasks: [],
          csv: "",
          mesh: "",
          history: [updated + " · 建立项目"]
        }, null);
        choose(id);
        filter = "active";
        await render();
      }
      $("#dialog").close();
    } catch (e) {
      notify(String(e));
    }
  };
}
function guide(i = 0) {
  const stages = [["建立项目", "从空白项目开始，或打开单独保存的热传导模拟示例。"], ["准备计划", "在科研工作区输入研究问题，或手动填写参数后编制 PLAN。"], ["检查与保存", "查看模型、数据和记忆。项目保存在当前浏览器，可以导出备份。"]];
  dialog("使用引导　" + (i + 1) + " / 3", "<h3>" + stages[i][0] + "</h3><p>" + stages[i][1] + '</p><div class="actions">' + btn("endGuide", "跳过") + btn(i === 2 ? "endGuide" : "nextGuide", i === 2 ? "完成" : "下一步", true) + "</div>");
  actions.nextGuide = () => guide(i + 1);
}
function home(){
 const states={active:"最近项目",archived:"已归档",trash:"回收站"};
 const rows=projects.map(p=>({...p,state:"草案",desc:p.tasks.length+" 个任务",filter:states[p.status]}));
 return refinedHome(rows,rows.find(p=>p.id===active)||rows.find(p=>p.status==="active")||{name:"未选择项目",state:"草案"},states[filter]);
}
function props(p) {
  inspect(p.name, row("项目版本", "r" + p.revision) + row("任务草案", p.tasks.length) + '<div class="actions">' + (p.status === "active" ? btn("rename", "重命名") + btn("archive", "归档") : "") + btn("exportProject", "导出项目") + (p.status !== "trash" ? btn("trash", "移入回收站") : "") + (p.status !== "active" ? btn("restore", "恢复项目") : "") + "</div>");
  actions.rename = () => projectForm(p);
  actions.exportProject = async () => download(p.name+".sky.json",await job("export",p));
  for (const [a, op] of [["archive", "archive"], ["trash", "delete"], ["restore", "restore"]]) actions[a] = async () => {
    await change(p, {
      op
    });
    filter = op === "delete" ? "trash" : op === "restore" ? "active" : "archived";
    await render();
  };
}
const ctx = {
  $,
  esc,
  btn,
  panel,
  title,
  row,
  empty,
  actions,
  job,
  notify,
  dialog,
  inspect,
  download,
  pick,
  change,
  render
};
async function render() {
  document.querySelector("#toast").textContent = "";
  const v = ++viewId;
  const data = await list();
  if (v !== viewId) return;
  projects = data;
  const page = Object.hasOwn(names, location.hash.slice(1)) ? location.hash.slice(1) : "home";
  $("#inspector").hidden = true;
  document.body.classList.remove("menu");
  document.title = "SKY Workbench · " + names[page];
  $("#crumb").textContent = names[page];
  document.querySelectorAll("[data-nav]").forEach(a => {
    a.classList.toggle("active", a.dataset.nav === page);
    a.setAttribute("aria-label", names[a.dataset.nav]);
    if (a.dataset.nav === page) a.setAttribute("aria-current", "page");else a.removeAttribute("aria-current");
  });
  const p = current(),
    sample = active === "sample";
  ctx.live = () => viewId === v;
  const scopedActions = {};
  let html;
  if (page === "home") html = home();else if (!p && !sample && page !== "settings") html = title(names[page]) + panel("选择科研项目", empty("打开项目后可查看该项目的任务与资源。") + btn("backHome", "返回项目首页", true));else {
    const m = await import("./pages.js");
    if (v !== viewId) return;
    html = await m.page({
      ...ctx,
      actions:scopedActions,
      inspect:(...args)=>{if(v===viewId)inspect(...args)},
      dialog:(...args)=>{if(v===viewId)dialog(...args)},
      live: () => v === viewId
    }, page, p, sample);
  }
  if (v === viewId) {
    pageActions=scopedActions;
    $("#newproject").hidden=page!=="home";$("#projectContext").textContent=["settings","home"].includes(page)?"":p?.name??(sample?"固定 Heat 模拟":"");
    $("#content").innerHTML = page==="home"?html:'<div class="bento">'+html+'</div>';
    const sizes={workspace:[8,4,7,5],workflow:[12,5,7],model:[8,4,4,8],analysis:[12,8,4,12],memory:[8,4,12],runs:[8,4,7,5],settings:[7,5,5,7,7,5]};
    $("#content").querySelectorAll(".panel").forEach((x,i)=>{
      x.classList.add("card","s"+(sizes[page]?.[i]??12));
      const heading=x.querySelector("h2");heading.classList.add("cardhead");heading.insertAdjacentHTML("afterbegin",ic(({model:"box",workspace:"work",memory:"memory",analysis:"chart",workflow:"flow",settings:"settings",runs:"clock"})[page],"blue"));
    });
    if(page==="analysis" && $("#plot")){
      const panels=$("#content").querySelectorAll(".panel");panels[1].querySelector("h2").after(panels[0].querySelector(".actions"));panels[0].remove();
    }
    if(page==="workflow"){const boxes=$("#content").querySelectorAll(".panel");if(boxes.length===3){boxes[1].style.order=3;boxes[2].style.order=2;boxes[2].querySelectorAll(".item").forEach((item,i)=>{if(i>4)item.hidden=true});const more=document.createElement("button");more.textContent="完整历史";more.onclick=()=>{boxes[2].querySelectorAll(".item").forEach(x=>x.hidden=false);more.remove()};if(boxes[2].querySelectorAll(".item").length>5)boxes[2].append(more)}}
    if(!document.body.classList.contains("nomotion")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){const mask=document.createElement("div");mask.className="sweep";$("#content").append(mask);setTimeout(()=>mask.remove(),400);$("#content").querySelectorAll(".card").forEach((x,i)=>{x.classList.add("enter");x.style.setProperty("--delay",Math.min(i,8)*32+"ms")})}
    for(const b of $("#content").querySelectorAll("[data-act]")){
      const [act,v,t]=b.dataset.act.split(":");
      if(act==="open")b.dataset.open=v;else if(act==="manage")b.dataset.props=v;else if(act==="tab")b.dataset.filter=({"最近项目":"active","已归档":"archived","回收站":"trash"})[t];
      else if(act==="go")b.dataset.route=v;else b.dataset.action=({import:"importProject",sample:"sample",exportprojects:"homeExport",exe:"exe",grid:"grid",zoom:"zoom",rotate:"rotate"})[act]??act;
    }
    document.querySelector("#rail nav").ariaLabel = "主导航";
    const context=$("#projectContext");context.hidden=!context.textContent;
  }
}
Object.assign(actions, {
  motion:()=>{localStorage.setItem(scope+"-motion",String(!document.body.classList.toggle("nomotion")));return render()},
  exitRuntime:async()=>{await api("exit",{});document.body.textContent="本地工作台已退出"},
  homeExport:async()=>{const p=current()??projects.find(p=>p.status==="active");if(!p)throw Error("请先选择项目");download(p.name+".sky.json",await job("export",p))},
  exe:()=>dialog("Windows 测试版下载","<div class=\"download-options\"><section><h3>网页配套 Runtime</h3><p>COMSOL 6.3 自动检测与历史 MPH 只读。须自行安装并授权 COMSOL。</p><div class=\"download-links\"><a class=\"download-link\" href=\"sky-workbench://launch\">启动已安装的 Runtime</a><a class=\"download-link\" href=\"downloads/SKY-Workbench-Phase6.1-Windows-x64.zip\" download>下载 Runtime ZIP</a></div></section><section><h3>原生桌面 5.0 Alpha</h3><p>独立科研工具，解压即用。尚未接入 COMSOL。</p><div class=\"download-links\"><a class=\"download-link\" href=\"desktop/SKY-Workbench-Desktop-Windows-x64.zip\" download>下载便携 ZIP</a><a class=\"download-link\" href=\"desktop/sky-workbench-desktop.exe\" download>下载 EXE</a></div></section><p class=\"download-note\">两个版本均仅供测试，Windows 程序未签名。请备份重要项目。</p></div>"+'<div class="dialogfoot">'+btn("close","关闭")+'</div>'),grid:()=>document.querySelector("#bggrid").classList.toggle("off"),zoom:()=>document.querySelector(".example-card svg[role]").classList.toggle("zoom"),rotate:()=>document.querySelector(".example-card svg[role]").classList.toggle("rotated"),
  close: () => $("#dialog").close(),
  dismiss: () => $("#inspector").hidden = true,
  create: () => projectForm(),
  backHome: () => location.hash = "home",
  sample: () => {
    choose("sample");
    location.hash = "model";
  },
  collapse: () => document.body.classList.toggle("collapsed"),
  mobile: () => document.body.classList.toggle("menu"),
  guide: () => guide(),
  endGuide: () => {
    localStorage.setItem(scope+"-guide", "1");
    $("#dialog").close();
  },
  theme: () => {
    localStorage.setItem(scope+"-dark", String(document.documentElement.classList.toggle("dark")));
  },
  migrationExport: async () => {
    const p=current();
    if(!p)throw Error("请先打开要迁移的项目");
    const memory=await job("memory",{project:p.id,method:"backup",params:[]});
    const project=await job("export",p);
    if((await list()).find(x=>x.id===p.id)?.revision!==p.revision)throw Error("项目已变化，请重新导出");
    download(p.name+".migration.json",JSON.stringify({format:"sky-migration",version:1,project,memory}));
  },
  migrationImport: () => pick(".json",64000000,prepareMigration),
  resumeMigration: async()=>{const records=await pendingMigrations();if(!records.length){notify("没有待恢复的迁移");return}await prepareMigration(JSON.stringify(records[0]));},
  importProject: () => pick(".json", 8000000, async raw => {
    const p = await job("import", raw);
    await save(p, null);
    choose(p.id);
    filter = p.status;
    await render();
    notify("项目已导入");
  })
});
async function prepareMigration(raw){
    const bundle=JSON.parse(raw);
    if(bundle?.format!=="sky-migration"||bundle.version!==1||
       Object.keys(bundle).sort().join()!=="format,memory,project,version"||
       typeof bundle.project!=="string"||typeof bundle.memory!=="string")throw Error("迁移包格式无效");
    const p=await job("import",bundle.project);
    const count=await job("checkMemory",{project:p.id,archive:bundle.memory});
    const existing=(await list()).find(x=>x.id===p.id);
    if(existing){
      if(await job("export",existing)!==bundle.project)throw Error("项目 ID 冲突，原项目已保留");

      const pending=await pendingMigrations();
      if(!pending.some(r=>r.project===bundle.project&&r.memory===bundle.memory))throw Error("项目与记忆已存在，原数据已保留");
    }
    dialog(existing?"继续恢复未导入的记忆":"检查迁移包",row("项目",esc(p.name))+row("项目 ID",esc(p.id))+row("版本","r"+p.revision)+row("任务草案",p.tasks.length)+row("记忆事实",count)+btn("close","取消")+btn("completeMigration","确认导入",true));
    actions.completeMigration=()=>projectLock(p.id,async()=>{
      const now=(await list()).find(x=>x.id===p.id);
      if(Boolean(now)!==Boolean(existing)||now && await job("export",now)!==bundle.project)throw Error("确认后项目已变化，请重新检查");
      await beginMigration(p,bundle,existing);
      choose(p.id);
      try{
        await job("memory",{project:p.id,method:"restore",params:[0,bundle.memory,bundle.project]});
        await finishMigration(p.id);
      }catch(e){
        dialog("项目已导入，记忆尚未恢复",row("恢复方法","导出本次记忆备份，在当前项目的记忆中心恢复")+btn("recoverMigration","导出记忆备份")+btn("close","关闭"));
        actions.recoverMigration=()=>download(p.name+".memory.json",bundle.memory);
        throw e;
      }
      $("#dialog").close();
      await render();
      notify("项目和记忆已导入，科研信任需重新核验");
    });
}
function fail(e) {
  notify(String(e));
  $("#content").innerHTML = title("模块未能加载") + panel("读取失败", empty(String(e)) + btn("retry", "重新加载页面"));
}
actions.retry = () => location.reload();
try {
  const wasm = await init();
  globalThis.skyMetrics = () => ({
    wasmBytes: wasm.memory.buffer.byteLength,
    heapBytes: performance.memory?.usedJSHeapSize ?? null
  });
  mount_shell();if(local)document.querySelector(".mode").textContent="Local Runtime";document.body.classList.toggle("nomotion",localStorage.getItem(scope+"-motion")==="false");
  $("#boot").remove();
  document.documentElement.classList.toggle("dark", localStorage.getItem(scope+"-dark") === "true");
  document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = ic(({workspace:"work",workflow:"flow",model:"box",analysis:"chart",runs:"clock",collapse:"menu"})[el.dataset.icon]??el.dataset.icon));
  
  document.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    try {
      if(b.dataset.nav||b.dataset.route){if(pageActions.busy)return;if(active!=="sample"&&!current()&&projects.some(p=>p.status==="active"))choose(projects.find(p=>p.status==="active").id);location.hash=b.dataset.nav||b.dataset.route;return}if (b.dataset.action) {
        e.preventDefault();
        await (pageActions[b.dataset.action]??actions[b.dataset.action])?.(b);
      } else if (b.dataset.filter) {
        filter = b.dataset.filter;
        await render();
      } else if (b.dataset.open) {
        choose(b.dataset.open);
        location.hash = "workspace";
      } else if (b.dataset.props) props(projects.find(p => p.id === b.dataset.props));
    } catch (err) {
      notify(String(err));
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") $("#inspector").hidden = true;
  });
  window.addEventListener("hashchange", () => {
    window.scrollTo(0, 0);
    render().catch(fail);
  });
  await render();
  if (!localStorage.getItem(scope+"-guide")) guide();
  if (!local && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(e => notify(String(e)));
} catch (e) {
  if ($("#boot")) $("#boot").textContent = "工作空间加载失败，请刷新重试。 " + e;else fail(e);
}
