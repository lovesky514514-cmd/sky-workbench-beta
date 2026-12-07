import {phone} from "./devices.js";
if(phone)document.querySelector("#boot").textContent="请使用电脑访问工作台";
else import("./app.js").catch(e=>document.querySelector("#boot").textContent=String(e));
