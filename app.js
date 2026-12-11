"use strict";
const STORAGE_KEY="fit-daily-state-v1";
const defaults={profile:{sex:"male",age:null,height:null,startWeight:null,targetWeight:null,availableMinutes:40,calorieTarget:null,proteinFactor:1.5,carbFactor:3,healthConfirmed:false},records:[]};
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const num=v=>v===""?null:Number(v);
const safe=t=>String(t||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const localISO=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const today=()=>localISO(new Date());
const dateText=(value,options={month:"short",day:"numeric",weekday:"short"})=>new Date(value+"T12:00:00").toLocaleDateString("zh-CN",options);

function loadState(){
  try{
    const saved=JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(!saved||!Array.isArray(saved.records))return JSON.parse(JSON.stringify(defaults));
    return{profile:{...defaults.profile,...(saved.profile||{})},records:saved.records};
  }catch{return JSON.parse(JSON.stringify(defaults))}
}
let state=loadState();
let coachTarget={walk:0,pushups:0};
function autosize(el){if(!el.value||!el.scrollHeight){el.style.height="";return}el.style.height="auto";el.style.height=el.scrollHeight+"px"}
function autosizeAll(){$$(".meal-sheet textarea,#notes").forEach(autosize)}
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}
function sorted(dir="desc"){return [...state.records].sort((a,b)=>dir==="desc"?b.date.localeCompare(a.date):a.date.localeCompare(b.date))}
function flash(el,text){el.textContent=text;setTimeout(()=>{if(el.textContent===text)el.textContent=""},2200)}
function mealCalories(r){
  const parts=[r.breakfastCal,r.lunchCal,r.dinnerCal,r.snacksCal];
  if(parts.some(v=>v!=null&&v!==""))return parts.reduce((s,v)=>s+(Number(v)||0),0);
  return Number(r.totalCalories)||0;
}

function syncChoices(){
  $$("[data-choice]").forEach(b=>b.setAttribute("aria-pressed",String($("#"+b.dataset.choice).value===b.dataset.value)));
}
$$("[data-choice]").forEach(b=>b.addEventListener("click",()=>{$("#"+b.dataset.choice).value=b.dataset.value;syncChoices()}));
$$("[data-pick]").forEach(b=>b.addEventListener("click",()=>{
  $$("[data-pick]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  $$("[data-sheet]").forEach(x=>x.hidden=x.dataset.sheet!==b.dataset.pick);
  requestAnimationFrame(autosizeAll);
}));
function fillProfile(){
  const p=state.profile;
  ["sex","age","height","startWeight","targetWeight","availableMinutes","proteinFactor","carbFactor"].forEach(id=>$("#"+id).value=p[id]??"");
  $("#profileCalorieTarget").value=p.calorieTarget??"";
  $("#healthConfirmed").checked=Boolean(p.healthConfirmed);syncChoices();
}
const nutrientNames={Protein:"蛋白质",Carbs:"碳水",Fat:"脂肪"};
const meals=["breakfast","lunch","dinner","snacks"];
const macroIds=meals.flatMap(m=>Object.keys(nutrientNames).map(k=>m+k));
function storedExercises(r){return Array.isArray(r?.exercises)?r.exercises.filter(x=>x&&typeof x.name==='string'&&x.name.trim()):[]}
function exerciseRow(x={}){
 const row=document.createElement('fieldset');row.className='exercise-row';
 row.innerHTML=`<legend>运动项目</legend><label>名称<input class="exercise-name" maxlength="40" placeholder="例如：骑行" required></label><div class="choice-row" role="group" aria-label="计量单位"><button type="button" data-unit="分钟">分钟</button><button type="button" data-unit="次">次数</button></div><div class="grid pair"><label>目标（选填）<input type="number" class="goal" min="0" step="any" placeholder="不设目标"></label><label>已完成<input type="number" class="amount" min="0" step="any" placeholder="0"></label></div><p class="training-status" aria-live="polite"></p><button type="button" class="exercise-remove">移除此项</button>`;
 const field=s=>row.querySelector(s);field('.exercise-name').value=x.name||'';field('.goal').value=x.goal??'';field('.amount').value=x.amount??'';
 function update(){const goal=Number(field('.goal').value),amount=Number(field('.amount').value);field('.training-status').textContent=goal>0?(amount>=goal?'目标已完成':`还差 ${Number((goal-amount).toFixed(2))} ${row.dataset.unit}`):''}
 function unit(u){row.dataset.unit=u==='次'?'次':'分钟';row.querySelectorAll('[data-unit]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.unit===row.dataset.unit)));update()}
 unit(x.unit);row.oninput=update;row.onclick=e=>{if(e.target.matches('[data-unit]'))unit(e.target.dataset.unit);if(e.target.matches('.exercise-remove'))row.remove()};$('#exerciseRows').append(row);return row;
}
function exerciseShortcuts(){const box=$('#exerciseShortcuts');box.replaceChildren();const seen=new Set();for(const x of sorted().flatMap(storedExercises)){const key=x.name+' / '+x.unit;if(seen.has(key))continue;seen.add(key);const b=document.createElement('button');b.type='button';b.textContent=x.name;b.title=key;b.onclick=()=>exerciseRow({...x,amount:null}).querySelector('.amount').focus();box.append(b);if(seen.size>=6)break}}
$('#addExercise').onclick=()=>exerciseRow().querySelector('.exercise-name').focus();
$('#checkForm').addEventListener('invalid',e=>{const sec=e.target.closest('[data-sec]');if(sec?.hidden)showTab(Number(sec.dataset.sec));},true);
function fillRecord(date){
  const r=state.records.find(x=>x.date===date);
  $("#exerciseRows").replaceChildren();storedExercises(r).forEach(exerciseRow);
  const fields=["weight","sleep","steps","water","breakfast","breakfastCal","lunch","lunchCal","dinner","dinnerCal","snacks","snacksCal","walkMinutes","pushups","notes"];
  fields.concat(macroIds).forEach(id=>$("#"+id).value=r?.[id]??"");
  const radio=document.querySelector('input[name="condition"][value="'+(r?.condition||"good")+'"]');
  if(radio)radio.checked=true;
  $$(".ai-result").forEach(el=>{el.textContent="";el.classList.remove("error")});
  autosizeAll();
  renderRemaining();
  updateCalories();
}
function collectRecord(){
  const r={
    date:$("#recordDate").value,
    weight:num($("#weight").value),sleep:num($("#sleep").value),steps:num($("#steps").value),water:num($("#water").value),
    breakfast:$("#breakfast").value.trim(),breakfastCal:num($("#breakfastCal").value),
    lunch:$("#lunch").value.trim(),lunchCal:num($("#lunchCal").value),
    dinner:$("#dinner").value.trim(),dinnerCal:num($("#dinnerCal").value),
    snacks:$("#snacks").value.trim(),snacksCal:num($("#snacksCal").value),
    walkMinutes:num($("#walkMinutes").value),pushups:num($("#pushups").value),
    condition:document.querySelector('input[name="condition"]:checked')?.value||"good",
    notes:$("#notes").value.trim(),updatedAt:new Date().toISOString()
  };
  macroIds.forEach(id=>r[id]=num($("#"+id).value));
  r.exercises=$$(".exercise-row").map(row=>({name:row.querySelector('.exercise-name').value.trim(),unit:row.dataset.unit,goal:num(row.querySelector('.goal').value),amount:num(row.querySelector('.amount').value)})).filter(x=>x.name);
  r.totalCalories=mealCalories(r);
  return r;
}

function calculateStreak(){
  const dates=[...new Set(state.records.map(r=>r.date))].sort().reverse();
  if(!dates.length)return 0;
  const cursor=new Date(today()+"T12:00:00");
  if(dates[0]!==localISO(cursor)){cursor.setDate(cursor.getDate()-1);if(dates[0]!==localISO(cursor))return 0}
  let count=0;
  for(const date of dates){if(date!==localISO(cursor))break;count++;cursor.setDate(cursor.getDate()-1)}
  return count;
}
function renderSummary(){
  const weighted=sorted().filter(r=>r.weight);
  const current=weighted[0]?.weight??state.profile.startWeight;
  const start=state.profile.startWeight;
  const target=state.profile.targetWeight;
  const change=current&&start?current-start:null;
  $("#currentWeight").textContent=current?current.toFixed(1):"--";
  $("#weightChange").textContent=change===null?"--":(change>0?"+":"")+change.toFixed(1);
  $("#weightChange").style.color=change!==null&&change<=0?"#1aa267":"#ff2442";
  $("#streak").textContent=calculateStreak();
  $("#startLabel").textContent="初始 "+(start?Number(start).toFixed(1):"--")+" kg";
  $("#targetLabel").textContent="目标 "+(target?Number(target).toFixed(1):"--")+" kg";
  if(current&&start&&target&&start!==target){
    const total=Math.abs(start-target);
    const done=Math.max(0,total-Math.abs(current-target));
    const percent=Math.min(100,Math.round(done/total*100));
    $("#progressText").textContent="已完成 "+percent+"%";
    $("#progressBar").style.width=percent+"%";
  }else{
    $("#progressText").textContent="完善资料后显示";
    $("#progressBar").style.width="0";
  }
}
function updateMealPreviews(){
  let count=0;
  for(const m of meals){
    const desc=$("#"+m).value.trim(), kcal=$("#"+m+"Cal").value;
    const filled=!!(desc||kcal||Object.keys(nutrientNames).some(k=>$("#"+m+k).value!==""));
    if(filled)count++;
    document.querySelector(`[data-pick="${m}"]`).classList.toggle("logged",filled);
    $("#"+m+"Preview").textContent=[desc,kcal!==""?kcal+" kcal":""].filter(Boolean).join(" · ")||(filled?"已填营养数据":"尚未记录");
  }
  $("#mealCount").textContent=`已记 ${count} 餐`;
}
function renderMacros(){
  updateMealPreviews();
  const weight=$("#weight"), kg=weight.valueAsNumber;
  const protein=Number(state.profile.proteinFactor), carbs=Number(state.profile.carbFactor);
  const valid=Number.isFinite(kg)&&weight.validity.valid;
  const factorsOk=[protein,carbs].every(n=>Number.isFinite(n)&&n>0);
  const grams=n=>Math.round(n*10)/10;
  $("#macroTargets").textContent=!valid?"录入有效体重后显示蛋白质与碳水目标；脂肪固定 50 克。":!factorsOk?"请在「设置」设置有效的蛋白质和碳水系数。":`蛋白质 ${grams(kg*protein)} 克 · 碳水 ${grams(kg*carbs)} 克 · 脂肪 50 克`;
  $("#macroRule").textContent=factorsOk?`每公斤体重按蛋白质 ${protein} 克、碳水 ${carbs} 克计算。系数可在「设置」调整，独立于每日热量目标。`:"";
  const targets={Protein:valid&&factorsOk?kg*protein:null,Carbs:valid&&factorsOk?kg*carbs:null,Fat:50};
  const pending=new Set();
  const lines=Object.entries(nutrientNames).map(([key,label])=>{
    let sum=0;
    for(const m of meals){
      const field=$("#"+m+key);
      if(field.value!==""&&field.validity.valid)sum+=field.valueAsNumber;
      else if($("#"+m).value.trim()||$("#"+m+"Cal").value||Object.keys(nutrientNames).some(k=>$("#"+m+k).value))pending.add(MEAL_NAMES[m]);
    }
    const delta=targets[key]===null?null:grams(targets[key]-sum);
    const line=document.createElement("p");
    const title=document.createElement("span"),amount=document.createElement("strong"),used=document.createElement("span");
    title.textContent=label;amount.textContent=delta===null?"待填体重":delta<0?`超 ${-delta} g`:`余 ${delta} g`;used.textContent=`已计 ${grams(sum)} g`;
    line.append(title,amount,used);
    return line;
  });
  $("#macroBalance").replaceChildren(...lines);
  $("#macroPending").textContent=pending.size?`暂按已填克数计算。${[...pending].join("、")}营养数据不全，请估算或补填。`:"";
}
function updateCalories(){
  renderMacros();
  const total=$$(".meal-cal").reduce((sum,input)=>sum+(Number(input.value)||0),0);
  const target=Number(state.profile.calorieTarget)||2100;
  const remaining=Math.max(0,target-total);
  const percent=Math.min(100,Math.round(total/target*100));
  $("#totalCalories").textContent=total;
  $("#calorieTarget").textContent=target;
  $("#energyMeter").value=percent;
  $("#heroEnergy").textContent=remaining.toLocaleString("zh-CN");
}
function renderCoach(){
  const all=sorted();
  const latest=all.find(r=>r.date<today())||all[0];
  const weekday=new Date(today()+"T12:00:00").getDay();
  const max=Number(state.profile.availableMinutes)||40;
  const pain=latest?.condition==="pain";
  const tired=latest?.condition==="tired"||(latest?.sleep!=null&&latest.sleep<6);
  const strength=[1,3,5].includes(weekday);
  let walk=pain?15:tired?20:30;
  if(!pain&&!tired&&latest?.walkMinutes>=30)walk=35;
  walk=Math.min(walk,Math.max(10,max-5));
  let plans=[];
  if(weekday===0){
    plans=[["轻松走",Math.min(20,max)+"分钟，保持舒适节奏"],["恢复","小腿、髋部和肩背拉伸5分钟"]];
    $("#coachTitle").textContent="今天，慢一点也很好";
    $("#coachDuration").textContent="约"+Math.min(25,max)+"分钟";
  }else if(pain){
    plans=[["低强度散步",walk+"分钟，不追求速度"],["暂停力量","记录疼痛位置；持续或加重时就医"]];
    $("#coachTitle").textContent="今天先照顾好身体";
    $("#coachDuration").textContent="约"+walk+"分钟";
  }else{
    plans=[["快走",walk+"分钟，略喘但能说短句"],strength?["斜板俯卧撑","3组 × 6～10次，组间休息60秒"]:["舒展活动","肩背、髋部和小腿拉伸5分钟"]];
    $("#coachTitle").textContent=tired?"保持一点活动就很好":"今天，舒服地动一动";
    $("#coachDuration").textContent="约"+Math.min(max,walk+(strength?10:5))+"分钟";
  }
  coachTarget={walk:weekday===0?Math.min(20,max):walk,pushups:(!pain&&weekday!==0&&strength)?24:0};
  $("#coachPlans").innerHTML=plans.map(p=>'<div class="plan"><b>'+p[0]+'</b><span>'+p[1]+"</span></div>").join("");
}

function renderHistory(){
  const all=sorted(),list=$("#historyList");
  if(!all.length){list.innerHTML='<div class="empty"><h3>第一餐，会出现在这里。</h3><p>在餐盘保存一天的记录，就能按日期回看和补记。</p></div>';return}
  list.innerHTML=all.map(r=>{
    const rows=meals.filter(m=>r[m]||['Cal',...Object.keys(nutrientNames)].some(k=>r[m+k]!=null&&r[m+k]!==''));
    return `<article class="history-item"><div class="history-top"><h3>${dateText(r.date)}</h3><span>${rows.length} 餐</span></div>${rows.map(m=>`<div class="archive-line"><b>${MEAL_NAMES[m]}</b><span>${safe(r[m])||'仅记录数值'}</span><small>${r[m+'Cal']!=null?Number(r[m+'Cal'])+' kcal':'—'}</small></div>`).join('')||'<p>当天没有录入餐食。</p>'}${storedExercises(r).map(x=>`<div class="archive-line"><b>运动</b><span>${safe(x.name)}</span><small>${Number(x.amount)||0} ${x.unit==='次'?'次':'分钟'}</small></div>`).join('')}${r.notes?`<p>${safe(r.notes)}</p>`:''}<div class="history-actions"><button class="edit" data-date="${safe(r.date)}">查看 / 编辑</button><button class="delete" data-date="${safe(r.date)}">删除</button></div></article>`;
  }).join('');
}
function weekData(){
  const start=new Date(today()+"T12:00:00");start.setDate(start.getDate()-6);
  const records=sorted("asc").filter(r=>new Date(r.date+"T12:00:00")>=start&&r.date<=today());
  const weights=records.filter(r=>r.weight);
  const steps=records.filter(r=>r.steps);
  const sleeps=records.filter(r=>r.sleep);
  const calories=records.filter(r=>mealCalories(r)>0);
  return{
    records,weights,
    change:weights.length>1?weights.at(-1).weight-weights[0].weight:null,
    walk:records.reduce((s,r)=>s+(Number(r.walkMinutes)||0),0),
    pushups:records.reduce((s,r)=>s+(Number(r.pushups)||0),0),
    avgSteps:steps.length?Math.round(steps.reduce((s,r)=>s+Number(r.steps),0)/steps.length):null,
    avgSleep:sleeps.length?sleeps.reduce((s,r)=>s+Number(r.sleep),0)/sleeps.length:null,
    avgCalories:calories.length?Math.round(calories.reduce((s,r)=>s+mealCalories(r),0)/calories.length):null
  };
}
function renderChart(weights){
  const svg=$("#weightChart");
  if(weights.length<2){svg.innerHTML='<text x="165" y="82" text-anchor="middle" fill="#999999" font-size="11">记录至少两次体重后显示趋势</text>';return}
  const values=weights.map(r=>Number(r.weight));
  let min=Math.min(...values),max=Math.max(...values);
  if(max-min<1){min-=.5;max+=.5}
  const left=35,right=320,top=20,bottom=130;
  const points=weights.map((r,i)=>({x:left+i*(right-left)/(weights.length-1),y:top+(max-r.weight)*(bottom-top)/(max-min),r}));
  let html='<g stroke="#f0f0f0"><path d="M35 20H320M35 75H320M35 130H320"/></g>';
  html+='<polyline points="'+points.map(p=>p.x+","+p.y).join(" ")+'" fill="none" stroke="#355346" stroke-width="4"/>';
  html+='<g fill="#355346">'+points.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4"/>').join("")+"</g>";
  html+='<g fill="#999999" font-size="9"><text x="3" y="24">'+max.toFixed(1)+'</text><text x="3" y="79">'+((max+min)/2).toFixed(1)+'</text><text x="3" y="134">'+min.toFixed(1)+'</text>';
  html+=points.map((p,i)=>(i===0||i===points.length-1||i===Math.floor(points.length/2))?'<text x="'+(p.x-9)+'" y="153">'+dateText(p.r.date,{month:"numeric",day:"numeric"})+"</text>":"").join("")+"</g>";
  svg.innerHTML=html;
}
function weekMacros(d){
  return Object.entries(nutrientNames).map(([k,label])=>{
    const values=d.records.flatMap(r=>meals.map(m=>r[m+k])).filter(v=>v!=null&&v!==''&&Number.isFinite(Number(v)));
    return [label,values.length?Math.round(values.reduce((sum,v)=>sum+Number(v),0)*10)/10+' g':'暂无'];
  });
}
function reportText(d){return ['LSC · 最近七日','有记录的天数：'+d.records.length+'/7','已填营养合计',...weekMacros(d).map(([k,v])=>k+'：'+v)].join('\n')}
function renderReport(){
 const d=weekData();
 $("#reportContent").innerHTML=`<div class="receipt-title"><h3>这一周，吃了多少？</h3><span>已记录 ${d.records.length} / 7 天</span></div><div class="report-stats">${weekMacros(d).map(([label,v])=>`<div><small>${label}</small><strong>${v}</strong></div>`).join('')}</div><p>只合计已填写的克数，不把缺失记录算作零。</p>`;
 renderChart(d.weights);
}
function renderRemaining(){
  const el=$("#coachRemain");if(!el)return;
  let walked,pushed;
  if($("#recordDate").value===today()){walked=Number($("#walkMinutes").value)||0;pushed=Number($("#pushups").value)||0}
  else{const r=state.records.find(x=>x.date===today());walked=Number(r?.walkMinutes)||0;pushed=Number(r?.pushups)||0}
  const left=[];
  const walkLeft=Math.max(0,coachTarget.walk-walked),pushLeft=Math.max(0,coachTarget.pushups-pushed);
  if(walkLeft>0)left.push("走路 "+walkLeft+" 分钟");
  if(pushLeft>0)left.push("俯卧撑 "+pushLeft+" 个");
  el.classList.toggle("done",!left.length);
  el.textContent=!coachTarget.walk?"":left.length?"今天还需要：" + left.join(" · "):"今天的运动目标已完成 ✓";
}
function refresh(){exerciseShortcuts();renderSummary();updateCalories();renderCoach();renderHistory();renderReport()}

$("#checkForm").addEventListener("submit",e=>{
  e.preventDefault();
  const record=collectRecord();
  const index=state.records.findIndex(r=>r.date===record.date);
  if(index>=0)state.records[index]=record;else state.records.push(record);
  saveState();refresh();flash($("#message"),"记录与热量已保存");
});
$$(".meal-macro").forEach(el=>el.addEventListener("input",renderMacros));
meals.forEach(m=>$("#"+m).addEventListener("input",()=>{
  for(const k of Object.keys(nutrientNames))$("#"+m+k).value="";
  $("#"+m+"Ai").textContent="";renderMacros();
}));
$("#weight").addEventListener("input",renderMacros);
$("#recordDate").addEventListener("change",e=>fillRecord(e.target.value));
$$(".meal-cal").forEach(input=>input.addEventListener("input",updateCalories));
$$(".meal-sheet textarea,#notes").forEach(el=>el.addEventListener("input",()=>autosize(el)));
["walkMinutes","pushups"].forEach(id=>$("#"+id).addEventListener("input",renderRemaining));
$("#profileForm").addEventListener("submit",e=>{
  e.preventDefault();
  state.profile={
    sex:$("#sex").value,age:num($("#age").value),height:num($("#height").value),
    startWeight:num($("#startWeight").value),targetWeight:num($("#targetWeight").value),
    availableMinutes:num($("#availableMinutes").value),calorieTarget:num($("#profileCalorieTarget").value),
    proteinFactor:num($("#proteinFactor").value),carbFactor:num($("#carbFactor").value),
    healthConfirmed:$("#healthConfirmed").checked
  };
  saveState();refresh();flash($("#profileMessage"),"个人资料已保存");
});
$("nav").addEventListener("click",e=>{
  const btn=e.target.closest("[data-view]");if(!btn)return;
  $$(".nav-btn").forEach(x=>x.classList.toggle("active",x===btn));
  $$(".view").forEach(v=>v.hidden=v.id!==btn.dataset.view);
  scrollTo({top:0,behavior:"smooth"});
  if(btn.dataset.view==="reportView")requestAnimationFrame(renderReport);
  if(btn.dataset.view==="todayView")requestAnimationFrame(autosizeAll);
});
$("#historyList").addEventListener("click",e=>{
  const btn=e.target.closest("[data-date]");if(!btn)return;
  if(btn.classList.contains("edit")){
    $("#recordDate").value=btn.dataset.date;fillRecord(btn.dataset.date);
    document.querySelector('[data-view="todayView"]').click();
  }else if(confirm("删除这一天的记录？")){
    state.records=state.records.filter(r=>r.date!==btn.dataset.date);saveState();refresh();
  }
});
$("#copyBtn").addEventListener("click",async()=>{
  const text=reportText(weekData());
  try{await navigator.clipboard.writeText(text);$("#copyBtn").textContent="已复制";setTimeout(()=>$("#copyBtn").textContent="复制报告",1500)}catch{alert(text)}
});
$("#exportBtn").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download="LSC备份-"+today()+".json";a.click();URL.revokeObjectURL(a.href);
});
$("#importInput").addEventListener("change",async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(!data.profile||typeof data.profile!=="object"||!Array.isArray(data.records))throw Error();
    const records=data.records.filter(r=>r&&typeof r==="object"&&/^\d{4}-\d{2}-\d{2}$/.test(r.date));
    state={profile:{...defaults.profile,...data.profile},records};saveState();fillProfile();fillRecord($("#recordDate").value);refresh();alert("备份已导入");
  }catch{alert("无法导入，请选择由LSC导出的JSON备份")}
  e.target.value="";
});
$("#clearBtn").addEventListener("click",()=>{
  if(!confirm("确认清空所有打卡记录？此操作无法撤销。"))return;
  state.records=[];saveState();fillRecord($("#recordDate").value);refresh();
});

// DeepSeek is the only destination. Never forward a former provider's key.
const API_KEY_STORAGE="lsc-deepseek-key";
const legacyKey=localStorage.getItem('lsc-anthropic-key');
if(!localStorage.getItem(API_KEY_STORAGE)&&legacyKey&&localStorage.getItem('lsc-ai-provider')==='deepseek'&&['','https://api.deepseek.com','https://api.deepseek.com/v1'].includes((localStorage.getItem('lsc-anthropic-base-url')||'').replace(/\/+$/,'')))localStorage.setItem(API_KEY_STORAGE,legacyKey);
for(const id of ['lsc-anthropic-key','lsc-ai-provider','lsc-anthropic-base-url','lsc-ai-model'])localStorage.removeItem(id);
const ESTIMATE_PROMPT="你是营养师，根据用户描述的一餐估算热量及整餐蛋白质 protein_g、碳水 carbs_g、脂肪 fat_g（三项均为非负数，单位克）。按中国常见做法和份量估算；用户没写份量时按普通成年人一份估计，并在 amount 里写出你假设的份量。items 逐项列出食物，kcal 为整数，total_kcal 为各项之和。note 用一句中文简短说明估算依据或需注意的地方（如油、酱料、含糖饮料）。";
const MEAL_NAMES={breakfast:"早餐",lunch:"午餐",dinner:"晚餐",snacks:"加餐"};
async function estimateCalories(meal,text){
  const apiKey=localStorage.getItem(API_KEY_STORAGE);
  if(!apiKey)throw Error('请在「设置 → 估算服务」保存 DeepSeek API Key');
  const res=await fetch('https://api.deepseek.com/chat/completions',{
    method:"POST",
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+apiKey},
    body:JSON.stringify({
      model:"deepseek-flash",thinking:{type:"disabled"},max_tokens:1500,
      response_format:{type:"json_object"},
      messages:[
        {role:"system",content:ESTIMATE_PROMPT+"只输出 JSON，格式：{\"items\":[{\"name\":\"\",\"amount\":\"\",\"kcal\":0}],\"total_kcal\":0,\"protein_g\":0,\"carbs_g\":0,\"fat_g\":0,\"note\":\"\"}"},
        {role:"user",content:MEAL_NAMES[meal]+"："+text}
      ]
    })
  });
  const data=await res.json().catch(()=>({}));
  if(!res.ok){const e=Error(data?.error?.message||"请求失败（"+res.status+"）");e.status=res.status;e.detail=data?.error?.message||"";throw e}
  const content=data?.choices?.[0]?.message?.content;
  if(!content)throw Error("没有拿到估算结果，请重试");
  let r;try{r=JSON.parse(content)}catch{throw Error("返回内容不是有效格式，请重试")}
  if(!Array.isArray(r.items)||!Number.isFinite(Number(r.total_kcal)))throw Error("返回内容不完整，请重试");
  r.total_kcal=Math.round(Number(r.total_kcal));
  return r;
}
function apiErrorText(err){
  const messages={401:'请在设置中检查 DeepSeek API Key',402:'DeepSeek 账户余额不足',403:'DeepSeek 拒绝了请求，请检查密钥权限',429:'请求太频繁，请稍后再试'};
  return messages[err?.status]||(err?.status>=500?'DeepSeek 暂时不可用，请稍后重试':err instanceof TypeError?'网络连接失败，请检查网络':err?.message||'估算失败');
}
$$(".ai-btn").forEach(btn=>btn.addEventListener("click",async()=>{
  const meal=btn.dataset.meal,text=$("#"+meal).value.trim(),out=$("#"+meal+"Ai");
  out.classList.remove("error");
  if(!text){out.classList.add("error");out.textContent="先写下吃了什么，例如：一碗牛肉面加一个卤蛋";return}
  btn.disabled=true;btn.textContent="估算中…";out.textContent="";
  try{
    const date=$("#recordDate").value;
    const r=await estimateCalories(meal,text);
    if($("#recordDate").value!==date||$("#"+meal).value.trim()!==text)return;
    const values={Protein:r.protein_g,Carbs:r.carbs_g,Fat:r.fat_g};
    if(!Array.isArray(r.items)||!Object.values(values).every(n=>Number.isFinite(n)&&n>=0))throw Error("未返回完整营养克数，请重试或手填");
    for(const [key,n] of Object.entries(values))$("#"+meal+key).value=Math.round(n*10)/10;
    $("#"+meal+"Cal").value=r.total_kcal;updateCalories();
    out.innerHTML=r.items.map(i=>'<span class="ai-item"><span>'+safe(i.name)+'<em>'+safe(i.amount)+'</em></span><b>'+Number(i.kcal)+' kcal</b></span>').join("")+(r.note?'<span class="ai-note">'+safe(r.note)+"</span>":"");
  }catch(err){out.classList.add("error");out.textContent=apiErrorText(err)}
  finally{btn.disabled=false;btn.textContent="AI 估算"}
}));
$("#apiKey").value=localStorage.getItem(API_KEY_STORAGE)||"";
$('#saveKeyBtn').onclick=()=>{const key=$('#apiKey').value.trim();if(key)localStorage.setItem(API_KEY_STORAGE,key);flash($('#keyMessage'),key?'DeepSeek 密钥已保存':'请输入 DeepSeek API Key')};
$('#clearKeyBtn').onclick=()=>{localStorage.removeItem(API_KEY_STORAGE);$('#apiKey').value='';flash($('#keyMessage'),'DeepSeek 密钥已清除')};
let installPrompt;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("#installBtn").hidden=false});
function showTab(i){
  $$("#formTabs .tab").forEach(t=>t.classList.toggle("active",Number(t.dataset.tab)===i));
  $$("#checkForm [data-sec]").forEach(sec=>sec.hidden=Number(sec.dataset.sec)!==i);
  requestAnimationFrame(autosizeAll);
}
$("#formTabs").addEventListener("click",e=>{const t=e.target.closest(".tab");if(t)showTab(Number(t.dataset.tab))});
$("#installBtn").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#installBtn").hidden=true});

const now=new Date();
$("#dateLabel").textContent=now.toLocaleDateString("zh-CN",{month:"long",day:"numeric",weekday:"long"});
$("#recordDate").value=today();
fillProfile();fillRecord(today());refresh();

// 快捷指令导入：index.html?steps=6200&walk=25&sleep=7.5&weight=80.5&water=1500
function importFromURL(){
  const q=new URLSearchParams(location.search);
  const limits={steps:[0,100000],walk:[0,600],sleep:[0,24],weight:[30,300],water:[0,10000],pushups:[0,1000]};
  const field={steps:"steps",walk:"walkMinutes",sleep:"sleep",weight:"weight",water:"water",pushups:"pushups"};
  const values={};
  for(const key of Object.keys(limits)){
    if(!q.has(key)||q.get(key)==="")continue;
    const v=Number(q.get(key));
    if(Number.isFinite(v)&&v>=limits[key][0]&&v<=limits[key][1])values[field[key]]=v;
  }
  if(!Object.keys(values).length)return;
  const date=today();
  const old=state.records.find(r=>r.date===date)||{date,condition:"good",notes:""};
  const record={...old,...values,updatedAt:new Date().toISOString()};
  record.totalCalories=mealCalories(record);
  const i=state.records.findIndex(r=>r.date===date);
  if(i>=0)state.records[i]=record;else state.records.push(record);
  saveState();history.replaceState(null,"",location.pathname);
  $("#recordDate").value=date;fillRecord(date);refresh();
  flash($("#message"),"已从手机导入："+Object.keys(values).length+" 项数据");
}
importFromURL();
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});


$$("[data-pref]").forEach(button=>button.addEventListener("click",()=>{
 $$(".pref").forEach(p=>p.hidden=p.id!==button.dataset.pref);
 $$("[data-pref]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
}));
