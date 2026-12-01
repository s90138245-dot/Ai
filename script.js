const CONFIG = {
metis: {
label: "متیس",
endpoint: "https://api.metisai.ir/openai/v1/chat/completions",
models: [
{id: "gpt-4o-mini", name: "GPT-4o Mini"},
{id: "gpt-4o", name: "GPT-4o"},
{id: "gpt-5.6-sol", name: "GPT-5.6 Sol"},
{id: "deepseek-v4-pro", name: "DeepSeek V4 Pro"},
{id: "glm-5.3", name: "GLM 5.3"}
]
},
general: {
label: "درگاه دوم",
endpoint: "https://api.openai.com/v1/chat/completions",
models: [
{id: "gpt-4o-mini", name: "GPT-4o Mini"},
{id: "gpt-4o", name: "GPT-4o"},
{id: "gpt-4-turbo", name: "GPT-4 Turbo"}
]
}
};
const gatewayEl = document.getElementById("gateway");
const modelEl = document.getElementById("model");
const modeEl = document.getElementById("mode");
const directKeyEl = document.getElementById("directKey");
const tempEl = document.getElementById("temp");
const tempVal = document.getElementById("tempVal");
const msgEl = document.getElementById("messages");
const inputEl = document.getElementById("input");
const statusEl = document.getElementById("status");
const previewEl = document.getElementById("preview");
let pendingImages = [];
let pendingFiles = [];
let history = [{role: "system", content: "تو ارزون هوش هستی، دستیار فارسی‌زبان، دقیق و کاربردی. اگر عکس آمد آن را توصیف کن. اگر متن فایل آمد از آن استفاده کن."}];
function refreshModels(){
const g = CONFIG[gatewayEl.value];
modelEl.innerHTML = "";
g.models.forEach(m => {
const o = document.createElement("option");
o.value = m.id; o.textContent = m.name;
modelEl.appendChild(o);
});
}
gatewayEl.onchange = refreshModels;
tempEl.oninput = () => tempVal.textContent = tempEl.value;
document.getElementById("clear").onclick = () => {
msgEl.innerHTML = "";
history = history.slice(0,1);
pendingImages = []; pendingFiles = []; renderPreview();
};
document.getElementById("imgBtn").onclick = () => document.getElementById("imgInput").click();
document.getElementById("fileBtn").onclick = () => document.getElementById("fileInput").click();
document.getElementById("imgInput").onchange = (e) => {
const f = e.target.files[0];
if(!f) return;
if(f.size > 4*1024*1024){ alert("عکس حداکثر ۴ مگ باشد"); return; }
const r = new FileReader();
r.onload = () => { pendingImages.push({name: f.name, dataUrl: r.result}); renderPreview(); };
r.readAsDataURL(f);
e.target.value = "";
};
document.getElementById("fileInput").onchange = (e) => {
const f = e.target.files[0];
if(!f) return;
const r = new FileReader();
r.onload = () => {
let t = String(r.result || "");
if(t.length > 50000) t = t.slice(0,50000) + "\n...[برش خورد]";
pendingFiles.push({name: f.name, text: t});
renderPreview();
};
r.readAsText(f);
e.target.value = "";
};
function renderPreview(){
previewEl.innerHTML = "";
pendingImages.forEach((im,i) => {
const d = document.createElement("div");
d.className = "preview-item";
d.innerHTML = "";
const img = document.createElement("img");
img.src = im.dataUrl;
const s = document.createElement("span");
s.textContent = im.name;
const b = document.createElement("button");
b.textContent = "حذف";
b.onclick = () => { pendingImages.splice(i,1); renderPreview(); };
d.appendChild(img); d.appendChild(s); d.appendChild(b);
previewEl.appendChild(d);
});
pendingFiles.forEach((fl,i) => {
const d = document.createElement("div");
d.className = "preview-item";
const s = document.createElement("span");
s.textContent = "فایل: " + fl.name;
const b = document.createElement("button");
b.textContent = "حذف";
b.onclick = () => { pendingFiles.splice(i,1); renderPreview(); };
d.appendChild(s); d.appendChild(b);
previewEl.appendChild(d);
});
}
function addMsg(text, cls, images){
const d = document.createElement("div");
d.className = "msg " + cls;
d.textContent = text;
if(images && images.length){
images.forEach(src => {
const im = document.createElement("img");
im.src = src;
d.appendChild(im);
});
}
msgEl.appendChild(d); msgEl.scrollTop = msgEl.scrollHeight;
return d;
}
function buildUserContent(text){
let fullText = text || "";
pendingFiles.forEach(fl => {
fullText += "\n\n[محتوای فایل " + fl.name + "]:\n" + fl.text;
});
if(pendingImages.length === 0) return fullText || "این پیام فقط فایل دارد";
const parts = [{type: "text", text: fullText || "این عکس را توصیف کن"}];
pendingImages.forEach(im => {
parts.push({type: "image_url", image_url: {url: im.dataUrl}});
});
return parts;
}
async function send(){
const text = inputEl.value.trim();
if(!text && pendingImages.length===0 && pendingFiles.length===0) return;
const userContent = buildUserContent(text);
const showImages = pendingImages.map(x => x.dataUrl);
const showText = text + (pendingFiles.length ? " ["+pendingFiles.length+" فایل]" : "");
addMsg(showText || "ارسال عکس و فایل", "user", showImages);
history.push({role: "user", content: userContent});
inputEl.value = "";
pendingImages = []; pendingFiles = []; renderPreview();
const loading = addMsg("در حال فکر کردن...", "bot");
const gateway = gatewayEl.value;
const model = modelEl.value;
const temperature = parseFloat(tempEl.value);
const mode = modeEl.value;
try{
let reply = "";
if(mode === "server"){
reply = await callViaServer(gateway, model, history, temperature);
statusEl.textContent = "متصل از طریق سرور با هر دو کلید";
} else {
const k = directKeyEl.value.trim();
if(!k) throw new Error("در حالت مستقیم باید کلید همین درگاه را وارد کنی");
reply = await callDirect(gateway, model, history, temperature, k);
statusEl.textContent = "حالت تست مستقیم";
}
history.push({role: "assistant", content: reply});
loading.textContent = reply;
} catch(e){
loading.textContent = "خطا: " + e.message;
}
msgEl.scrollTop = msgEl.scrollHeight;
}
async function callViaServer(gateway, model, messages, temperature){
const res = await fetch("/api/chat", {
method: "POST",
headers: {"Content-Type": "application/json"},
body: JSON.stringify({gateway, model, messages, temperature})
});
if(!res.ok){ const t = await res.text(); throw new Error(t.slice(0,500)); }
const data = await res.json();
if(data.reply) return data.reply;
if(data.choices && data.choices[0]) return data.choices[0].message.content;
throw new Error(data.error || "پاسخ نامعتبر از سرور");
}
async function callDirect(gateway, model, messages, temperature, apiKey){
const endpoint = CONFIG[gateway].endpoint;
const res = await fetch(endpoint, {
method: "POST",
headers: {"Content-Type": "application/json", "Authorization": "Bearer " + apiKey},
body: JSON.stringify({model, messages, temperature})
});
if(!res.ok){ const t = await res.text(); throw new Error(t.slice(0,500)); }
const data = await res.json();
return data.choices[0].message.content;
}
document.getElementById("send").onclick = send;
inputEl.addEventListener("keydown", e => { if(e.key==="Enter") send(); });
refreshModels();
renderPreview();
addMsg("به ارزون هوش خوش آمدی. عکس یا فایل بفرست، یا فقط تایپ کن. کلیدها روی سرور است.", "bot");