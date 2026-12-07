import {modelRequest} from "./local.js";
import {decodeTopology} from "./modules/comsol/comsolTopology.js";

export async function readback(c,p,after){
  const {btn,panel,row,esc,actions,inspect,notify,live,render,download}=c;
  actions.readMph=()=>{
    const input=document.createElement("input");input.type="file";input.accept=".mph";
    input.onchange=async()=>{
      try{
        const file=input.files[0];if(!file)return;
        if(file.size>32*1024*1024)throw Error("当前只读导入上限 32 MiB");
        notify("正在从 MPH 读取已保存的数据…");
        await modelRequest(p.id,"read",file);
        if(live())await render();
      }catch(e){if(live())notify(String(e))}
    };
    input.click();
  };
  const raw=await modelRequest(p.id,"view");
  if(!raw)return null;
  const view=new DataView(raw),n=view.getUint32(0),json=(buffer)=>JSON.parse(new TextDecoder().decode(buffer));
  const receipt=json(raw.slice(4,4+n)),top=raw.slice(4+n),header=new DataView(top),m=header.getUint32(4);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",top)),x=>x.toString(16).padStart(2,"0")).join("");
  if(digest!==receipt.topology_sha256)throw Error("拓扑摘要不匹配");
  const meta=json(top.slice(8,8+m)),nodes=header.getUint32(8+m);
  meta.representation_type=nodes?"MESH_READBACK":"MODEL_READBACK";
  const data=decodeTopology(top,meta,true),temp=data.temperature,config=receipt.config;
  let field=config.field?.values?config.field:null;
  if(!field && temp){
    const values=Array.from({length:nodes},(_,i)=>header.getFloat64(top.byteLength-8*(nodes-i)));
    field={expression:"T",unit:"K",time_s:meta.heat_field.time_s,values,coordinates:[0,1,2].map(j=>Array.from({length:nodes},(_,i)=>data.tetrahedra.positions[3*i+j]))};
  }
  const summary={...config};delete summary.field;
  actions.readInfo=()=>inspect("模型配置","<pre>"+esc(JSON.stringify(summary,null,2))+"</pre>");
  actions.exportView=()=>download("model.skyview",raw,"application/octet-stream");
  let range=null;
  if(field){
    if(field.values.length!==nodes || field.coordinates.length!==meta.dimension ||
       field.coordinates.some(axis=>axis.length!==nodes)||!field.values.every(Number.isFinite))throw Error("场数据与网格不匹配");
    let min=Infinity,max=-Infinity;
    const lookup=new Map();
    const coordKey=(x,y,z)=>[x,y,z].map(Math.fround).join(",");
    field.values.forEach((v,i)=>{
      min=Math.min(min,v);max=Math.max(max,v);
      const key=coordKey(field.coordinates[0][i],field.coordinates[1][i],field.coordinates[2]?.[i]??0);
      if(lookup.has(key)&&lookup.get(key)!==v)throw Error("显示精度下存在重叠场坐标");
      lookup.set(key,v);
    });
    range={min,max};
    for(const s of data.surfaces){
      const colors=new Float32Array(s.positions.length);
      for(let i=0;i<s.positions.length;i+=3){
        const v=lookup.get(coordKey(s.positions[i],s.positions[i+1],s.positions[i+2]));
        if(v===undefined)throw Error("场坐标无法与网格表面对应");
        const f=max===min?.5:(v-min)/(max-min);
        colors.set([.018+.89*f,.12+.16*(1-Math.abs(2*f-1)),.74-.72*f],i);
      }
      s.colors=colors;
    }
    actions.exportField=()=>{
      const rows=["node,x_"+meta.length_unit+",y_"+meta.length_unit+",z_"+meta.length_unit+","+field.expression+" ["+field.unit+"]"];
      field.values.forEach((v,i)=>rows.push([i,field.coordinates[0][i],field.coordinates[1][i],field.coordinates[2]?.[i]??0,v].join(",")));
      download("model-field.csv",rows.join("\n")+"\n","text/csv");
    };
  }
  after(async()=>{
    viewport(c,meta,data);
    if(field)(await import("./plots.js")).chart(document.querySelector("#mphChart"),field.values.map((v,i)=>[i,v]),0,1,["节点序号",field.expression+" ["+field.unit+"]"]);
  });
  return panel("模型视口",'<canvas id="mphPlot" width="960" height="420" tabindex="0" aria-label="MPH 实际几何"></canvas><div class="actions">'+btn("readMph","读取 MPH")+btn("mphMesh","网格")+btn("mphReset","复位")+btn("exportView","导出读回")+"</div>")+
    panel("模型属性",row("来源","MPH 只读")+row("几何",meta.dimension+"D · "+esc(meta.length_unit))+row("网格顶点",nodes)+row("物理场",esc(config.components.flatMap(x=>x.physics).join("、")))+row("研究",esc(config.studies.flatMap(x=>x.steps).join("、")))+row("材料",esc(meta.domain_materials.map(x=>x.label).join("、")))+btn("readInfo","模型配置")+'<div id="mphSelection"></div>')+
    panel("已保存结果",field?row(esc(field.expression),range.min.toPrecision(6)+" ～ "+range.max.toPrecision(6)+" "+esc(field.unit))+
      '<div class="legend"><span>'+range.min.toPrecision(5)+'</span><div style="height:8px;flex:1;background:linear-gradient(90deg,rgb(5,31,189),rgb(232,31,5))"></div><span>'+range.max.toPrecision(5)+" "+esc(field.unit)+'</span></div>'+
      (field.time_s===null?(field.axis?.name?row(esc(field.axis.name),esc(field.axis.value)):""):row("时间",field.time_s+" s"))+btn("exportField","导出节点数据"):"没有可显示的已保存标量场")+
    (field?panel("节点采样",'<canvas id="mphChart" width="900" height="300"></canvas>'):"");
}

function viewport(c,meta,data){
  const el=document.querySelector("#mphPlot");if(!el)return;
  const ctx=el.getContext("2d"),bounds=meta.bounds;
  const center=[0,1,2].map(i=>i<meta.dimension?(bounds[i*2]+bounds[i*2+1])/2:0);
  const span=Math.max(...center.map((_,i)=>i<meta.dimension?bounds[2*i+1]-bounds[2*i]:0));
  let yaw,pitch,zoom,mesh=true,selected=null,hit=[],drag=null;
  function project(points,i){
    const x=points[i]-center[0],y=points[i+1]-center[1],z=points[i+2]-center[2];
    const a=x*Math.cos(yaw)+z*Math.sin(yaw),b=z*Math.cos(yaw)-x*Math.sin(yaw);
    return [480+a*zoom,210-(y*Math.cos(pitch)-b*Math.sin(pitch))*zoom,y*Math.sin(pitch)+b*Math.cos(pitch)];
  }
  function draw(){
    ctx.clearRect(0,0,960,420);hit=[];
    for(const s of data.surfaces){
      for(let i=0;i<s.positions.length;i+=9){
        const pts=[0,3,6].map(j=>project(s.positions,i+j));
        const color=s.colors?"rgb("+[0,1,2].map(j=>Math.round(85*(s.colors[i+j]+s.colors[i+3+j]+s.colors[i+6+j]))).join(",")+")":"#a8bacd";
        hit.push({s,pts,color,z:pts.reduce((v,p)=>v+p[2],0)});
      }
      if(!s.positions.length&&s.edges)for(let i=0;i<s.edges.length;i+=6){
        const a=project(s.edges,i),b=project(s.edges,i+3);const path=new Path2D();path.moveTo(...a.slice(0,2));path.lineTo(...b.slice(0,2));
        hit.push({s,path,line:true,z:0});
      }
    }
    hit.sort((a,b)=>a.z-b.z);
    for(const f of hit){
      if(f.line){ctx.strokeStyle=selected===f.s?"#fd992d":"#52789a";ctx.lineWidth=2;ctx.stroke(f.path);continue}
      const path=new Path2D();f.pts.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();f.path=path;
      ctx.fillStyle=selected===f.s?"#e89742":f.color;ctx.fill(path);
      if(mesh){ctx.strokeStyle="rgba(35,52,72,.42)";ctx.lineWidth=.65;ctx.stroke(path)}
    }
  }
  function reset(){yaw=meta.dimension===3?.72:0;pitch=meta.dimension===3?-.44:0;zoom=1;
    const corners=[];
    for(const x of bounds.slice(0,2))for(const y of bounds.slice(2,4))for(const z of (meta.dimension===3?bounds.slice(4,6):[0]))corners.push(project([x,y,z],0));
    const extent=i=>Math.max(...corners.map(p=>p[i]))-Math.min(...corners.map(p=>p[i]));
    zoom=Math.min(750/(extent(0)||span||1),310/(extent(1)||span||1));selected=null;const selection=document.querySelector("#mphSelection");if(selection)selection.textContent="";draw()}
  c.actions.mphReset=reset;c.actions.mphMesh=()=>{mesh=!mesh;draw()};reset();
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,pitch}};
  el.onpointermove=e=>{if(drag&&meta.dimension===3){yaw=drag.yaw+(e.clientX-drag.x)*.01;pitch=drag.pitch+(e.clientY-drag.y)*.01;draw()}};
  el.onpointerup=e=>{
    if(!drag)return;const distance=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);drag=null;if(distance>4)return;
    const r=el.getBoundingClientRect(),x=(e.clientX-r.left)*960/r.width,y=(e.clientY-r.top)*420/r.height;
    ctx.lineWidth=8;const pick=hit.slice().reverse().find(f=>f.line?ctx.isPointInStroke(f.path,x,y):ctx.isPointInPath(f.path,x,y));if(!pick)return;
    selected=pick.s;const label={boundary:"边界",domain:"域",object:"对象"}[selected.kind];
    const features=selected.kind==="boundary"?meta.boundary_features.filter(q=>q.ids.includes(selected.entity)).map(q=>q.label):[];
    document.querySelector("#mphSelection").textContent=label+" "+selected.id+" "+features.join("、");draw();
  };
  el.onpointercancel=()=>{drag=null};
  el.onwheel=e=>{e.preventDefault();zoom=Math.max(20/span,Math.min(3000/span,zoom*Math.exp(-Math.sign(e.deltaY)*.15)));draw()};
}
