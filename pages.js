import {local,api} from "./local.js";
function geometryPreview(width,height){
 const ratio=width.value/height.value;
 if(!(ratio>0)||!Number.isFinite(ratio))return "尺寸无效";
 const w=Math.min(480,220*ratio),h=w/ratio;
 return '<svg viewBox="0 0 640 320" role="img" aria-label="按实际尺寸绘制的草案几何"><rect x="'+(320-w/2)+'" y="'+(145-h/2)+'" width="'+w+'" height="'+h+'" fill="#b9cde5" stroke="#4873ae"/><text x="320" y="298" text-anchor="middle">'+width.value+' m × '+height.value+' m</text></svg>';
}
import {plate,ic} from "./refined.js";
import {scope} from "./scope.js";
const templates = ["二维稳态热传导，上下绝热", "二维稳态 TDS，上下无通量", "三维固体力学单轴拉伸杆，稳态线弹性分析"];
const labels = {
  width: "宽度",
  height: "高度",
  left: "左边界",
  right: "右边界",
  diffusion: "扩散系数",
  length: "杆长",
  load: "载荷",
  modulus: "杨氏模量",
  poisson: "泊松比"
};
let editor = {};
const fixture = async name => {
  const r = await fetch("./sample/" + name + ".json");
  if (!r.ok) throw Error("示例工件加载失败 " + r.status);
  return r.json();
};
export async function page(c, page, p, sample) {
  const {
    $,
    title,
    panel,
    row,
    btn,
    esc,
    empty,
    actions,
    job,
    change,
    notify,
    inspect,
    download,
    pick,
    live
  } = c;
  const name = p?.name ?? "二维板稳态热传导 · 模拟",
    h = heading => title(heading, '<span class="tag">' + esc(name) + '</span>'),
    details = v => '<pre>' + esc(JSON.stringify(v, null, 2)) + '</pre>';
  const after = fn => requestAnimationFrame(() => {
    if (live()) Promise.resolve().then(fn).catch(e => notify(String(e)));
  });
  if (page === "settings") {
    const environment=local?await api("environment",{}):null;
    const use = (await navigator.storage?.estimate?.()) ?? {};
    actions.cacheTools = async () => {
      if (!navigator.serviceWorker.controller) throw Error("离线缓存尚未就绪，请刷新后再试");
      const files = ["pages.js", "plots.js", "memory.js", "worker.js", ...["plan", "memory", "workflow"].flatMap(n => [".js", "_bg.wasm"].map(ext => "modules/sky_" + n + "/sky_" + n + ext)), "modules/sky_memory/indexeddb.js", ...["oracle", "field", "saved-model", "events", "review","traces"].map(n => "sample/" + n + ".json")];
      for (const f of files) {
        const r = await fetch(f);
        if (!r.ok) throw Error("缓存失败 " + f);
        await r.arrayBuffer();
      }
      notify("网页工具已缓存，可断网使用");
    };
    actions.ai = () => {
      const address=$("#aiEndpoint").value.trim();
      if(address){
        const url=new URL(address);
        if(!["http:","https:"].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw Error("请使用不含密钥、查询或账号信息的 HTTP 服务地址");
      }
      localStorage.setItem(scope+"-ai-endpoint",address);
      localStorage.setItem(scope+"-ai-model", $("#aiModel").value.trim());
      notify("本地偏好已保存");
    };
    return title("设置")+panel("外观与动效",row("主题",btn("theme","切换主题"))+row("动态效果",btn("motion",document.body.classList.contains("nomotion")?"关闭":"开启"))+row("侧边导航",btn("collapse","折叠 / 展开"))+row("首次引导",btn("guide","重新查看")))+panel("科研环境",row("运行模式",local?"Local Runtime":"Web Mod")+row("本地 Runtime",environment?esc(environment.os+" / "+environment.arch):"未连接")+(local?row("COMSOL",environment?.comsol?.installed?esc(environment.comsol.version)+" · 许可证随读回验证":"未检测到"):"")+row("真实求解","由 4.x 管理")+(local?btn("exitRuntime","退出本地工作台"):btn("exe","下载 / 本地启动")))+panel("项目与存储",row("当前来源",esc(location.origin))+row("浏览器占用",Math.ceil((use.usage??0)/1024)+" KiB")+(local?row("项目存储","SQLite"):"")+btn("backHome","项目管理"))+panel("可选 AI",'<div class="rowgrid"><label>服务地址<input id="aiEndpoint" type="url" value="'+esc(localStorage.getItem(scope+"-ai-endpoint"))+'"></label><label>模型名称<input id="aiModel" value="'+esc(localStorage.getItem(scope+"-ai-model"))+'"></label></div>'+btn("ai","保存偏好"))+panel("数据备份",row("项目包",btn("importProject","导入项目"))+row("跨环境迁移",btn("migrationExport","导出当前项目及记忆")+btn("migrationImport","检查迁移包")+btn("resumeMigration","恢复待完成迁移"))+row("离线模块",btn("cacheTools","缓存离线工具")))+panel("关于",row("版本","5.0")+row("设计系统","SKY Workbench")+'<a href="./">返回官网</a>');
  }
  if (page === "workspace") {
    if (sample) return h("科研工作区") + panel("固定示例", empty("示例工件只读。新建项目后可编辑自己的计划。") + btn("backHome", "返回项目首页"));
    if (editor.project !== p.id) editor = {
      project: p.id,
      index: null
    };
    const t = p.tasks[editor.index],
      req = t?.request ?? {},
      slots = Object.keys(labels);
    actions.selectTask = b => {
      editor.index = Number(b.dataset.index);
      return c.render();
    };
    actions.newTask = () => {
      editor.index = null;
      return c.render();
    };
    function request() {
      return {
        schema_version: 1,
        text: $("#intent").value,
        material: $("#material").value || null,
        manual: slots.filter(k => $("#s-" + k).value.trim()).map(slot => ({
          slot,
          quantity: $("#s-" + slot).value.trim()
        }))
      };
    }
    let generation=0;
    async function compile() {
      const n=++generation,input=request(),original=JSON.stringify(input);
      const r=await job("draft",input,{project:p.id,task:editor.index??"new",revision:p.revision});
      if (!live()||n!==generation||original!==JSON.stringify(request())) return;
      const domain=r.physics.some(v=>/transport/i.test(v))?1:r.physics.some(v=>/solid mechanics/i.test(v))?2:0;
      const activeSlots=[["width","height","left","right"],["width","height","left","right","diffusion"],["length","width","height","load","modulus","poisson"]][domain];
      slots.forEach(k=>$("#s-"+k).closest("label").hidden=!activeSlots.includes(k)&&!$("#s-"+k).value);
      const width=r.parameters.width,height=r.parameters.height;
      $("#draftGeometry").innerHTML=width&&height?geometryPreview(width,height):empty("待补全几何尺寸");
      $("#preview").innerHTML = row("阶段", "PLAN 草案") + row("物理场", esc(r.physics.join("、") || "待识别")) + row("研究类型", esc(r.study.join("、") || "待补全")) + Object.entries(r.parameters).map(([k, q]) => row(esc(labels[k] ?? k), esc(q.original) + " → " + esc(q.value) + " " + esc(q.unit))).join("") + (r.missing.length ? '<p class="note">待补全 · ' + esc(r.missing.join("、")) + "</p>" : "") + (r.issues.length ? '<p class="note">参数问题 · ' + esc(r.issues.join("；")) + "</p>" : "");
      return r;
    }
    actions.compile = compile;
    actions.template = () => {
      $("#intent").value = templates[Number($("#domain").value)];
      return compile();
    };
    actions.saveTask = async () => {
      const saved=JSON.stringify(request()),savedTitle=$("#taskName").value,expected=generation+1;
      let compiled = true;
      try {
        if(!await compile())return;
      } catch (e) {
        compiled = false;
        notify("编译器未就绪，仅保存输入草案。");
      }
      if (!live()||expected!==generation||saved!==JSON.stringify(request())||savedTitle!==$("#taskName").value) return;
      const index = editor.index;
      const task = {
        title: $("#taskName").value.trim(),
        revision: 1,
        request: request()
      };
      if (!task.title) throw Error("请输入任务名称");
      editor.index = index ?? p.tasks.length;
      await change(p, {
        op: "task",
        index,
        value: task
      });
      notify(compiled ? "PLAN 草案已保存" : "输入草案已保存，需重新检查参数");
    };
    after(async () => {
      try {
        await compile();
      } catch (e) {
        if (live()) $("#preview").textContent = "编译器暂不可用，可保存输入草案。 " + String(e);
      }
    });
    return h("科研工作区")+panel("当前任务",'<div class="actions">'+p.tasks.map((x,i)=>'<button data-action="selectTask" data-index="'+i+'">'+esc(x.title)+' · r'+x.revision+'</button>').join("")+btn("newTask","新任务")+'</div><div class="preview" id="draftGeometry"></div>')+
      panel("参数配置",'<label>物理场<select id="domain"><option value="0">稳态传热</option><option value="1">物质扩散</option><option value="2">固体力学</option></select></label>'+btn("template","使用所选模板")+'<div class="rowgrid"><label>材料<input id="material" value="'+esc(req.material)+'"></label>'+slots.map(k=>'<label>'+labels[k]+'<input id="s-'+k+'" placeholder="数值及单位" value="'+esc(req.manual?.find(x=>x.slot===k)?.quantity)+'"></label>').join("")+'</div>'+btn("saveTask","保存草案",true))+
      panel("研究需求",'<label>任务名称<input id="taskName" value="'+esc(t?.title??"研究任务")+'"></label><textarea id="intent" placeholder="描述研究需求">'+esc(req.text)+'</textarea>'+btn("compile","生成草案",true))+
      panel("任务进度",'<div id="preview">正在编译草案…</div>');
  }
  if (page === "workflow" || page === "runs") {
    const events = sample ? await fixture("events") : [];
    const review = sample ? await fixture("review") : null;
    actions.evidence = () => inspect("冻结模拟审核", details(review));
    actions.event = b => inspect("账本事件", details(events[Number(b.dataset.index)]));
    actions.checks = async () => {
      const [oracle, saved, field] = await Promise.all([fixture("oracle"), fixture("saved-model"), fixture("field")]);
      inspect("浏览器只读物理检查", details(await job("checks", {
        benchmark: oracle.benchmark,
        model: saved.model,
        field
      })));
    };
    const history = sample ? events.map((e, i) => row('<small>' + e.seq + '</small>　' + esc(e.kind) + (e.kind === "UNKNOWN_COMMIT" ? '　<b>待人工核查</b>' : ''), '<button data-action="event" data-index="' + i + '">详情</button>')).join("") : p.history.map(x => row(esc(x), "")).reverse().join("");
    if(page==="runs"){
      const traces=sample?await fixture("traces"):[];
      actions.runSelect=b=>{const t=traces[Number(b.dataset.index)];$("#eventRows").innerHTML=t.events.map((e,i)=>row(String(i+1),esc(e))).join("");$("#runState").textContent=t.phase==="UNKNOWN_COMMIT"?"待人工核查":t.phase};
      return h("运行记录")+panel("任务记录",traces.map((t,i)=>row(esc(t.task),'<button data-action="runSelect" data-index="'+i+'">查看</button>')).join("")||empty("尚未连接本地 Runtime。"))+panel("运行概览",row("运行记录",traces.length)+row("待人工核查",traces.filter(t=>t.phase==="UNKNOWN_COMMIT").length))+panel("事件时间线",'<div id="eventRows">'+(traces[0]?.events??[]).map((e,i)=>row(String(i+1),esc(e))).join("")+'</div>')+panel("当前状态",'<span id="runState">'+esc(traces[0]?.phase??"未连接")+'</span>');
    }
    const stages=["PLAN 草案","预检","审批","执行","读回","审核"];
    const traces=sample?await fixture("traces"):[];
    const records=sample?traces.map(t=>({title:t.task+" · "+t.phase,flags:[!!t.digest,t.events.includes("N01_PREFLIGHT"),t.events.includes("USER_APPROVED"),t.events.includes("N02_SYNTHETIC_SUBMIT"),t.events.includes("READBACK"),!!t.artifacts["review.json"]],phase:t.phase})):p.tasks.map(t=>({title:t.title+" · r"+t.revision,flags:[true],phase:"PLAN"}));
    const graph=records.map((t,j)=>'<div class="item"><b>'+esc(t.title)+'</b><div class="flow flowrow">'+stages.map((stage,i)=>'<button data-action="stage" data-record="'+j+'" data-stage="'+i+'" class="node '+(t.flags[i]?"on":"")+'"><strong>'+esc(stage)+'</strong><small>'+(t.flags[i]?(sample?"模拟记录":"草案"):"待处理")+'</small></button>').join("")+'</div>'+(t.phase==="UNKNOWN_COMMIT"?'<p class="notice orange">UNKNOWN_COMMIT · 待人工核查</p>':"")+'</div>').join("");
    actions.stage=b=>{const rec=records[Number(b.dataset.record)],i=Number(b.dataset.stage);inspect(stages[i],row(esc(rec.title),rec.flags[i]?(sample?"模拟事件已记录":"草案"):"待处理"))};
    actions.trace=b=>inspect("运行与工件摘要",details(traces[Number(b.dataset.index)]));
    return h("工作流")+panel(sample?"固定 Heat · 模拟轨迹":"项目任务图",graph||empty("保存 PLAN 后显示任务阶段。"))+(sample?panel("证据与工件",'<div class="actions">'+traces.map((t,i)=>'<button data-action="trace" data-index="'+i+'">'+esc(t.task)+' 工件</button>').join("")+btn("evidence","查看冻结审核")+btn("checks","运行只读物理检查")+"</div>"):"")+panel("历史",history);
  }
  if (page === "memory") {
    if (sample) return h("科研记忆") + panel("独立示例", empty("请打开自己的项目以管理科研记忆。"));
    return (await import("./memory.js")).memory(c, p);
  }
  if (page === "model" || page === "analysis") {
    const graphics = await import("./plots.js");
    if (page === "model") {
      if(local && p && !sample){
        const view=await (await import("./mph.js")).readback(c,p,after);
        if(view)return h("模型与可视化")+view;
      }
      let mesh = p?.mesh ? await job("mesh", p.mesh) : null;
      const model = sample ? await fixture("saved-model") : null;
      const draft = p?.tasks.length ? await job("draft", p.tasks.at(-1).request) : null;
      const w = draft?.parameters.width?.value,
        ht = draft?.parameters.height?.value;
      const show = mesh || model || w && ht;
      actions.importMesh = () => pick(".obj", 2000000, s => change(p, {
        op: "mesh",
        value: s
      }));
      actions.modelInfo = () => inspect("模型属性", details(model?.model ?? (mesh ? {
        vertices: mesh.vertices.length,
        faces: mesh.faces.length
      } : {
        width_m: w,
        height_m: ht
      })));
      if(model){
        const line=model.solution.samples.filter(v=>v.y_m===0).sort((a,b)=>a.x_m-b.x_m),pairs=line.map(v=>[v.x_m,v.temperature_K]);
        after(()=>graphics.chart($("#profile"),pairs,0,1,["位置 (m)","温度 (K)"]));
        const temps=pairs.map(r=>r[1]);
        return h("模型与可视化")+panel("模型视口",'<div class="preview"><span class="viewlabel">合成读回 · 温度场示意</span>'+plate(true,true,{width:model.model.width_m+" m",height:model.model.height_m+" m"})+'</div><div class="legend">'+Math.min(...temps)+' K<div class="legendbar"></div>'+Math.max(...temps)+' K</div>')+panel("视图属性",row("几何类型","二维矩形")+row("宽度",model.model.width_m+" m")+row("高度",model.model.height_m+" m")+row("数据来源","二维板温度场 · 固定模拟")+btn("modelInfo","模型属性"))+panel("场统计",row("采样数",model.solution.samples.length)+row("最高温度",Math.max(...temps)+" K")+row("最低温度",Math.min(...temps)+" K"))+panel("温度曲线",'<canvas id="profile" width="900" height="300"></canvas>');
      }
      if (show) after(() => graphics.geometry($("#plot"), mesh, model, w, ht));
      return h("模型与可视化") + panel(sample ? "二维板温度场 · 固定模拟" : mesh ? "OBJ 网格" : "二维几何草案", (show ? '<canvas id="plot" width="900" height="370" aria-label="科研模型视图"></canvas>' : empty("导入含顶点和面的 OBJ，或为计划补全矩形宽度与高度。")) + '<div class="actions">' + (show ? btn("modelInfo", "模型属性") : "") + (p ? btn("importMesh", "导入 OBJ")+(local?btn("readMph","读取 MPH"):"") : "") + '</div>') + panel("读取范围", row("几何与网格", "二维矩形 / OBJ 正索引面") + row("温度与热流", sample ? "模拟 · " + model.solution.samples.length + " 点 · qₓ = " + model.solution.samples[0].qx_W_m2 + " W/m²" : "尚无场工件") + row("商业模型 MPH", "当前网页不支持"));
    }
    if (sample) return h("数据分析") + panel("示例只读", empty("在自己的项目中导入 CSV 并导出分析结果。"));
    actions.importCsv = () => pick(".csv,text/csv", 2000000, s => change(p, {
      op: "csv",
      value: s
    }));
    const d = p.csv ? await job("csv", p.csv) : null;
    actions.exportCsv = () => download(p.name + ".csv", p.csv, "text/csv");
    actions.exportPlot = () => $("#plot").toBlob(blob=>{if(blob)download(p.name+".png",blob,"image/png")},"image/png");
    actions.exportStats = () => download("statistics.json", JSON.stringify({
      headers: d.headers,
      stats: d.stats
    }));
    const options = d?.headers.map((x, i) => '<option value="' + i + '">' + esc(x) + '</option>').join("");
    if (d) after(() => {
      const plot = () => graphics.chart($("#plot"), d.numeric, Number($("#cx").value), Number($("#cy").value), d.headers);
      $("#cy").selectedIndex = Math.min(1, d.headers.length - 1);
      $("#cx").onchange = $("#cy").onchange = plot;
      plot();
    });
    return h("数据分析") + panel("项目数据", '<div class="actions">' + btn("importCsv", "导入 CSV", true) + (d ? btn("exportCsv", "导出原表") + btn("exportStats", "导出统计")+btn("exportPlot","导出图像") : "") + "</div>" + (d ? '<p>' + d.rows.length + ' 行 · ' + d.headers.length + ' 列</p>' : empty("选择有表头的 CSV 文件，最多 20,000 行、64 列。"))) + (d ? panel("科学绘图", '<div class="fields"><label>横轴<select id="cx">' + options + '</select></label><label>纵轴<select id="cy">' + options + '</select></label></div><canvas width="900" height="300" id="plot"></canvas>') + panel("列统计", d.stats.map((s, i) => row(esc(d.headers[i]), s.n ? 'n = ' + s.n + '　平均 ' + esc(s.mean) + '　范围 ' + esc(s.min) + ' – ' + esc(s.max) : "无数值")).join("")) + panel("数据预览 · 前 100 行", '<div class="scroll"><table><thead><tr>' + d.headers.map(x => '<th>' + esc(x) + '</th>').join("") + '</tr></thead><tbody>' + d.rows.slice(0, 100).map(r => '<tr>' + r.map(x => '<td>' + esc(x) + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>') : "");
  }
}
