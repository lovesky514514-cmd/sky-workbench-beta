export const local = !!document.querySelector('meta[name="sky-runtime"]');
const key="sky-runtime-session";
if(local && location.hash.startsWith("#ticket=")){
 const ticket=location.hash.slice(8);
 history.replaceState(null,"",location.pathname);
 const response=await fetch("/api/exchange",{method:"POST",body:ticket,cache:"no-store",credentials:"omit"});
 if(!response.ok)throw Error("启动凭据已失效，请重新打开本地工作台");
 sessionStorage.setItem(key,JSON.stringify(await response.json()));
}
export async function api(path,payload){
 if(!local)throw Error("当前为网页工作台");
 const auth=JSON.parse(sessionStorage.getItem(key)||"{}");
 const r=await fetch("/api/"+path,{method:"POST",cache:"no-store",credentials:"omit",headers:{"content-type":"application/json","x-sky-session":auth.token||"","x-sky-csrf":auth.csrf||""},body:JSON.stringify(payload)});
 if(!r.ok)throw Error(r.status===409?"项目版本冲突":r.status===401?"会话已失效，请重新启动本地工作台":"本地请求被拒绝 "+r.status);
 return r.status===204?null:r.json()
}

export async function modelRequest(project,action,file){
 if(!local || !["read","view"].includes(action))throw Error("MPH 需要本地工作台");
 const auth=JSON.parse(sessionStorage.getItem(key)||"{}");
 const response=await fetch("/api/comsol/"+encodeURIComponent(project)+"/"+action,{
  method:"POST",body:file,cache:"no-store",credentials:"omit",headers:{"x-sky-session":auth.token||"","x-sky-csrf":auth.csrf||""}
 });
 if(response.status===404 && action==="view")return null;
 if(!response.ok)throw Error(({409:"读回正在进行或目标项目已变化",503:"未检测到 COMSOL 安装",422:"模型、许可证或只读接口不可用"})[response.status]||"读回请求失败 "+response.status);
 return response.arrayBuffer();
}
