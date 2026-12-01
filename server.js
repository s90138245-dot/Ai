const express = require("express");
const cors = require("cors");
require("dotenv").config();
const app = express();
app.use(cors());
app.use(express.json({limit: "12mb"}));
app.use(express.static("."));
const URLS = {
metis: "https://api.metisai.ir/openai/v1/chat/completions",
general: process.env.GENERAL_BASE_URL || "https://api.openai.com/v1/chat/completions"
};
function getKey(gateway){
if(gateway === "metis") return process.env.METIS_API_KEY || process.env.METIS_KEY || "";
if(gateway === "general") return process.env.GENERAL_API_KEY || process.env.GENERAL_KEY || "";
return "";
}
app.post("/api/chat", async (req, res) => {
try{
const {gateway, model, messages, temperature} = req.body;
const gw = URLS[gateway] ? gateway : "metis";
const url = URLS[gw];
const key = getKey(gw);
if(!key) return res.status(400).json({error: "کلید " + gw + " در فایل .env تنظیم نشده"});
const r = await fetch(url, {
method: "POST",
headers: {"Content-Type": "application/json", "Authorization": "Bearer " + key},
body: JSON.stringify({model, messages, temperature: temperature ?? 0.7})
});
const data = await r.json();
if(!r.ok) return res.status(r.status).json(data);
let reply = "";
if(data.choices && data.choices[0] && data.choices[0].message) reply = data.choices[0].message.content;
else if(data.message) reply = data.message;
return res.json({reply, raw: data});
} catch(e){
res.status(500).json({error: e.message});
}
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Arzan Hoosh on http://localhost:" + PORT));