export async function memory(c, p) {
  const {
    $,
    esc,
    actions,
    job,
    title,
    panel,
    btn,
    row,
    empty,
    inspect,
    pick,
    download,
    render,
    notify
  } = c;
  const mem = (method, ...params) => job("memory", {
    project: p.id,
    method,
    params
  });
  const archive = await mem("backup"),
    state = JSON.parse(JSON.parse(archive).body),
    history = await mem("history");
  const applies = {
      workflow: "workspace",
      version: "5.0",
      condition: "project"
    },
    facts = Object.entries(state.facts);
  actions.addFact = async () => {
    const text = $("#source").value.trim(),
      slot = $("#slot").value.trim();
    if (!text || !slot) throw Error("请填写事实名称与原始来源");
    const id = crypto.randomUUID(),
      source = crypto.randomUUID();
    await mem("applyBatch", state.revision, [{
      op: "Ingest",
      id: source,
      text,
      kind: "user",
      license: "project",
      private: $("#private").checked
    }, {
      op: "Propose",
      id,
      source,
      quote: text,
      claim: {
        kind: "USER_FACT",
        slot,
        applies,
        payload: text
      }
    }]);
    $("#dialog").close();
    await render();
  };
  let searchSeq=0,detailSeq=0;
  actions.findFact = async () => {
    const seq=++searchSeq,query=$("#query").value,purpose=$("#purpose").value;
    const hits = await mem("search", {
      query: $("#query").value,
      purpose: $("#purpose").value,
      scientific: false,
      applies
    });
    if(!c.live()||seq!==searchSeq||query!==$("#query").value||purpose!==$("#purpose").value)return;
    const records = JSON.parse(hits.context);
    $("#results").innerHTML = records.length ? records.map(f => row(esc(f.slot), esc(f.payload))).join("") : empty("未找到适用事实");
  };
  actions.fact = async b => {
    const seq=++detailSeq;
    const id = b.dataset.id,
      f = state.facts[id];
    const ids = await mem("peers",id);
    if(!c.live()||seq!==detailSeq) return;
    const peers = facts.filter(([key])=>ids.includes(key));
    const review = async (action, replace = []) => {
      await mem("applyBatch", state.revision, [{
        op: "Review",
        id,
        revision: f.revision,
        action,
        replace
      }]);
      await render();
    };
    actions.confirmFact = () => review("Confirm", peers.map(([k]) => k));
    actions.archiveFact = () => review("Archive");
    actions.reopenFact = () => review("Reopen");
    inspect(f.claim.slot, row("人工状态", esc(f.life)) + row("科研信任", esc(f.trust)) + row("事实版本", "r" + f.revision) + row("适用条件", esc(Object.values(f.claim.applies).join(" · "))) + "<h3>原始来源</h3>" + Object.keys(f.sources).map(k => '<p class="item">' + esc(state.sources[k].text) + '<br><small>' + esc(state.sources[k].sha256) + '</small></p>').join("") + (peers.length ? "<h3>确认将取代以下事实</h3>" + peers.map(([, x]) => '<p>' + esc(x.claim.payload) + '</p>').join("") : "") + '<div class="actions">' + (["Archived", "Rejected"].includes(f.life) ? btn("reopenFact", "重新打开") : f.life === "Superseded" ? "" : btn("confirmFact", peers.length ? "确认并解决冲突" : "人工确认") + btn("archiveFact", "归档事实")) + "</div>");
  };
  actions.memBackup = () => download(p.name + ".memory.json", archive);
  actions.memRestore = () => pick(".json", 24000000, async raw => {
    if(!c.live())return;
    c.dialog("恢复当前项目的记忆", '<p>将以备份内容替换当前分区。恢复前的快照会保留，科研信任需重新核验。</p><div class="actions">' + btn("close", "取消") + btn("doRestore", "确认恢复", true) + "</div>");
    actions.doRestore = async () => {
      await mem("restore", state.revision, raw);
      $("#dialog").close();
      await render();
      notify("记忆已恢复");
    };
  });
  actions.previousBackup = async () => {
    const a = await mem("previousBackup");
    if (!a) throw Error("当前分区没有恢复前的快照");
    download(p.name + ".previous.memory.json", a);
  };
  actions.memHistory = () => inspect("本地版本记录", history.map(x => row("r" + x.revision, esc(x.action))).reverse().join("") || empty("暂无变更"));
  actions.newFact=()=>c.dialog("记录来源与事实",'<label>事实名称<input id="slot"></label><label>原始来源<textarea id="source"></textarea></label><label><input type="checkbox" id="private"> 私有事实</label><div class="actions">'+btn("close","取消")+btn("addFact","写入项目记忆",true)+'</div>');
  const list=facts.map(([id,f])=>row('<b>'+esc(f.claim.slot)+'</b><p>'+esc(f.claim.payload)+'</p>','<small>'+esc(f.life)+' · '+esc(f.trust)+(Object.keys(f.sources).some(k=>state.sources[k].private)?" · 私有":"")+'</small><button data-action="fact" data-id="'+esc(id)+'">审核与来源</button>')).join("");
  return title("科研记忆")+panel("事实库",'<div class="between">'+btn("newFact","新增事实",true)+'<span class="num">r'+state.revision+'</span></div><div class="flex"><input id="query" placeholder="搜索科研事实、实验条件…">'+btn("findFact","搜索")+'</div><select id="purpose"><option value="Planning">计划上下文</option><option value="Browse">项目内浏览（含私有）</option></select><div id="results"></div>'+(list||empty("此项目尚无事实。")))+ '<div class="s4 home-side">'+panel("记忆统计",row("记忆总数",facts.length)+row("已确认",facts.filter(([,f])=>f.life==="Confirmed").length)+row("冲突",facts.filter(([,f])=>f.life==="Conflict").length)+btn("memHistory","版本历史"))+panel("备份与恢复",btn("memBackup","备份记忆")+btn("memRestore","从备份恢复")+btn("previousBackup","导出恢复前快照"))+'</div>';
}
