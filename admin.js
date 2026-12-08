async function init(){
  const me=await api('me'); user=me.user; isAdm=me.admin; plans=me.plans||[]; if(me.admin)QUARTIERS=(await api('quartiers')).quartiers||[];
  $('#nav').innerHTML='<a class="btn s l" href="index.html">Voir le site</a>'+(user?`<button class="btn s g" onclick="api('logout').then(init)">Déconnexion</button>`:'');
  if(!user)return login(); admin();
}
function login(){
  app.innerHTML=`<div class="card" style="max-width:380px;margin:auto"><h2>Espace administrateur</h2><label>E-mail</label><input id="em" type="email"><label>Mot de passe</label><input id="pw" type="password"><button class="btn g" id="li">Se connecter</button><p id="msg" class="warn" hidden></p></div>`;
  $('#li').onclick=async()=>{const r=await api('login',{email:$('#em').value,password:$('#pw').value});r.error?($('#msg').hidden=false,$('#msg').textContent=r.error):init()};
}
let A={subs:[],notifs:[],pas:[],L:[],tab:'val',day:JOURS[(new Date().getDay()+6)%7]};
async function admin(){
  if(!isAdm)return app.innerHTML='<p class="warn">Accès réservé aux administrateurs.</p>';
  const d=await api('admin_data');A.subs=d.subs;A.notifs=d.notifs;A.pas=(await api('admin_passages')).passages||[];
  // expiration automatique
  const today=iso(new Date());for(const s of A.subs)if(s.status==='active'&&s.end_date<today){s.status='expired';0}
  adminDraw();
}
const tabs=[['val','Validations'],['plan','Planning du jour'],['pas','Passages'],['cli','Suivi clients'],['acc','Comptes clients'],['rap','Rapports'],['msg','Messages & relances']];
window.setTab=t=>{A.tab=t;adminDraw()};
function adminDraw(){
  let h=`<div class="tabs noprint">${tabs.map(([k,n])=>`<button class="btn ${A.tab==k?'':'g'}" id="tb${k}" onclick="setTab('${k}')">${k=='pas'?'Passages'+bd():n}</button>`).join('')}</div><div class="box">`;
  const act=A.subs.filter(s=>s.status==='active');
  if(A.tab=='val'){const L=A.subs.filter(s=>s.status==='pending');h+=L.length?`<table><tr><th>Client</th><th>Tél.</th><th>Arrondissement / Quartier</th><th>Pack</th><th>Paiement déclaré</th><th></th></tr>${L.map(s=>`<tr><td>${s.profiles.full_name}</td><td>${s.profiles.phone}</td><td>${zq(s.profiles)}</td><td>${s.plans.name}</td><td>${esc(s.payer_name)} / ${esc(s.payer_phone)}<br><b>${fc(s.paid_amount)}</b>${s.paid_amount!=s.amount?` <span class="badge" style="background:#f66;color:#fff">pack : ${fc(s.amount)}</span>`:''}</td><td><button class="btn s l" onclick="valid('${s.id}',1)">Valider</button> <button class="btn s" style="background:#f66;color:#fff" onclick="valid('${s.id}',0)">Rejeter</button></td></tr>`).join('')}</table>`:'<p>Aucun paiement en attente.</p>'}
  if(A.tab=='plan'){const dt=nd(A.day),L=act.filter(s=>s.passage_days.includes(A.day)).sort((a,b)=>zq(a.profiles).localeCompare(zq(b.profiles)));A.L=L;
    const tm=s=>(A.pas.find(p=>p.subscription_id==s.id&&p.scheduled_date==dt)?.scheduled_time||'09:00').slice(0,5);
    h+=`<div class="noprint"><select onchange="A.day=this.value;adminDraw()">${JOURS.map(j=>`<option ${j==A.day?'selected':''}>${j}</option>`).join('')}</select>Heure pour tous : <input type="time" id="hall" value="09:00" style="width:120px"> <button class="btn s g" onclick="applyAll()">Appliquer</button> <button class="btn s" onclick="schedPrint()">Valider les horaires &amp; imprimer</button> <button class="btn s l" onclick="shareTour()">Envoyer à l'équipe (WhatsApp)</button></div><h3>Tournée du ${A.day} ${fd(dt)} (${L.length})</h3><table><tr><th>#</th><th>Heure</th><th>Client</th><th>Arrondissement / Quartier</th><th>Repère</th><th>Contact</th></tr>${L.map((s,i)=>`<tr><td>${i+1}</td><td><input class="ht" type="time" value="${tm(s)}" style="width:110px;margin:0"></td><td>${s.profiles.full_name}</td><td>${zq(s.profiles)}</td><td>${s.profiles.address}</td><td><a href="tel:${s.profiles.phone}">${s.profiles.phone}</a> <a href="${wa(s.profiles.phone,'Bonjour, Clean & Services')}" target="_blank">WhatsApp</a></td></tr>`).join('')}</table>`}
  if(A.tab=='pas'){h+=`<p><small>« À confirmer » = 2 h écoulées depuis l'heure prévue. « Non passé » = le client a signalé que le vidangeur n'est pas venu.</small></p>${A.pas.length?`<table><tr><th>Date</th><th>Heure prévue</th><th>Client</th><th>Quartier</th><th>Statut</th><th></th></tr>${A.pas.map(p=>{const bad=p.status=='missed',m=bad?`Bonjour ${p.full_name}, nous avons bien noté que le vidangeur n'est pas passé le ${fd(p.scheduled_date)}. Nous vous prions de nous excuser et reprogrammons le passage. Clean & Services`:`Bonjour ${p.full_name}, le vidangeur est-il bien passé le ${fd(p.scheduled_date)} ? Merci de confirmer sur votre espace Clean & Services.`;
      const stt=bad?'<b style="color:#c00">❌ NON PASSÉ</b>':p.status=='confirmed'?'✅ passé'+(p.confirmed_at?' ('+p.confirmed_at.slice(11,16)+')':''):p.ask?'<b style="color:#b80">⏰ à confirmer</b>':'🕒 prévu';
      return `<tr${bad?' style="background:#ffe3e3"':''}><td>${fd(p.scheduled_date)}</td><td>${p.scheduled_time.slice(0,5)}</td><td>${esc(p.full_name)}<br><a href="tel:${p.phone}">${esc(p.phone)}</a></td><td>${esc(zq(p))}</td><td>${stt}</td><td>${bad||p.ask?`<a class="btn s l" target="_blank" href="${wa(p.phone,m)}">WhatsApp</a>`:''}</td></tr>`}).join('')}</table>`:'<p>Aucun passage planifié. Fixez les horaires dans « Planning du jour ».</p>'}`}
  if(A.tab=='cli'){const qs=[1,2,3,4,5,6,7];h+=`<div class="noprint"><select id="fs" onchange="adminDraw()"><option value="">Tous statuts</option>${['pending','active','expired','rejected'].map(x=>`<option ${window.FS==x?'selected':''}>${x}</option>`).join('')}</select><select id="fq"><option value="">Tous arrondissements</option>${qs.map(q=>`<option value="${q}">Yaoundé ${q}</option>`).join('')}</select><button class="btn s" onclick="csv()">Export CSV</button></div><table id="tc"><tr><th>Nom</th><th>Tél.</th><th>Arrondissement / Quartier</th><th>Pack</th><th>Jours</th><th>Statut</th><th>Fin</th></tr></table>`;setTimeout(()=>{const f=()=>{const s=$('#fs').value,q=$('#fq').value;window.CL=A.subs.filter(x=>(!s||x.status==s)&&(!q||x.profiles.arrondissement==q));$('#tc').innerHTML=$('#tc').rows[0].outerHTML+CL.map(x=>`<tr><td>${x.profiles.full_name}</td><td>${x.profiles.phone}</td><td>${zq(x.profiles)}</td><td>${x.plans.name}</td><td>${x.passage_days.join('/')}</td><td>${x.status}</td><td>${fd(x.end_date)}</td></tr>`).join('')};$('#fs').onchange=$('#fq').onchange=f;f()})}
  if(A.tab=='rap'){const paid=A.subs.filter(s=>['active','expired'].includes(s.status)),mo=iso(new Date()).slice(0,7),by={};paid.forEach(s=>by[s.plans.name]=(by[s.plans.name]||0)+1);const mx=Math.max(1,...Object.values(by));
    h+=`<div class="grid"><div class="card"><div class="price">${fc(paid.reduce((a,s)=>a+s.amount,0))}</div>Chiffre d'affaires total</div><div class="card"><div class="price">${fc(paid.filter(s=>(s.validated_at||'').startsWith(mo)).reduce((a,s)=>a+s.amount,0))}</div>Recettes du mois</div><div class="card"><div class="price">${act.length}</div>Abonnés actifs</div></div><div class="card"><h3>Répartition par formule</h3>${Object.entries(by).map(([n,c])=>`<p>${n}<div class="bar" style="width:${c/mx*100}%">${c}</div></p>`).join('')||'Aucune donnée'}</div>`}
  if(A.tab=='msg'){const T=new Date(iso(new Date())),rem=act.map(s=>({s,d:Math.round((new Date(s.end_date)-T)/864e5)})).filter(x=>x.d<=3&&x.d>=0);
    h+=`<h3>Relances d'échéance (J-3 / J-1)</h3>${rem.length?`<table>${rem.map(({s,d})=>{const m=`Bonjour ${s.profiles.full_name}, votre abonnement Clean & Services (${s.plans.name}) expire le ${fd(s.end_date)} (J-${d}). Renouvelez-le : dépôt au ${PAY_NUM}. Propreté assurée !`;return `<tr><td>${s.profiles.full_name}</td><td>J-${d}</td><td><a class="btn s l" target="_blank" href="${wa(s.profiles.phone,m)}" onclick="mark('${s.id}',${d})">WhatsApp</a> <a class="btn s" href="${sms(s.profiles.phone,m)}">SMS</a></td></tr>`}).join('')}</table>`:'<p>Aucune relance à envoyer.</p>'}
    <h3>Notifications automatiques</h3><table>${A.notifs.map(n=>`<tr><td>${n.audience}</td><td>${n.message}</td><td>${n.audience=='client'&&n.phone?`<a target="_blank" href="${wa(n.phone,n.message)}" onclick="sent('${n.id}')">WhatsApp</a> | <a href="${sms(n.phone,n.message)}">SMS</a>`:''}${n.sent?' ✔':''}</td></tr>`).join('')}</table>`}
  if(A.tab=='acc')h+=`<div id="accedit"></div><div class="noprint"><input id="aq" placeholder="Rechercher un client (nom, e-mail, téléphone, quartier)…" oninput="accList()"><button class="btn s" style="background:#f66;color:#fff" onclick="delU([...SELU])">Supprimer la sélection</button></div><div id="accl">Chargement…</div>`;
  app.innerHTML=h+'</div>';
  if(A.tab=='acc')loadAcc();
}
window.valid=async(id,ok)=>{await api('admin_validate',{id,ok});admin()};
window.mark=(id,d)=>api('admin_mark',{id,d});
window.sent=id=>api('admin_sent',{id});
window.csv=()=>{const r=[['Nom','Téléphone','Arrondissement','Quartier','Adresse','Pack','Jours','Statut','Début','Fin'],...CL.map(s=>[s.profiles.full_name,s.profiles.phone,s.profiles.arrondissement,s.profiles.quartier,s.profiles.address,s.plans.name,s.passage_days.join('/'),s.status,s.start_date,s.end_date])];
  const b=new Blob(['\ufeff'+r.map(l=>l.map(c=>`"${c??''}"`).join(';')).join('\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='clients.csv';a.click()};
let U=[];const SELU=new Set();const SUBST={pending:'⏳ en attente',active:'✅ actif',expired:'expiré',rejected:'rejeté'};
async function loadAcc(){U=(await api('admin_users')).users||[];accList()}
window.tg=(id,on)=>{on?SELU.add(id):SELU.delete(id)};
window.selAll=on=>document.querySelectorAll('.uk').forEach(c=>{c.checked=on;tg(+c.value,on)});
window.accList=()=>{const t=($('#aq')?.value||'').toLowerCase().trim(),box=$('#accl');if(!box)return;
  const L=U.filter(u=>!t||[u.full_name,u.email,u.phone,u.quartier].join(' ').toLowerCase().includes(t));
  box.innerHTML=`<p><small>${L.length} compte(s)</small></p><table><tr><th><input type="checkbox" style="width:auto" onchange="selAll(this.checked)"></th><th>Nom</th><th>E-mail</th><th>Tél.</th><th>Arrondissement / Quartier</th><th>Abonnement</th><th></th></tr>${L.map(u=>{const ad=u.role==='admin';return `<tr><td>${ad?'':`<input type="checkbox" class="uk" style="width:auto" value="${u.id}" ${SELU.has(+u.id)?'checked':''} onchange="tg(${u.id},this.checked)">`}</td><td>${esc(u.full_name)||'<i>—</i>'}${ad?' <span class="badge">admin</span>':''}</td><td>${esc(u.email)}</td><td>${esc(u.phone)}</td><td>${esc(zq(u))}</td><td>${SUBST[u.sub_status]||'aucun'}</td><td><button class="btn s" onclick="editU(${u.id})">Modifier</button>${ad?'':` <button class="btn s" style="background:#f66;color:#fff" onclick="delU([${u.id}])">Supprimer</button>`}</td></tr>`}).join('')}</table>`};
window.editU=id=>{const u=U.find(x=>x.id==id);if(!u)return;st.q=QUARTIERS.find(x=>x.name==u.quartier&&x.arrondissement==u.arrondissement)||null;const b=$('#accedit');
  b.innerHTML=`<div class="card"><h3>Modifier : ${esc(u.email)}</h3><label>Nom complet</label><input id="a" value="${esc(u.full_name)}"><label>Téléphone</label><input id="b" type="tel" value="${esc(u.phone)}">${pickerHTML()}<label>Repère / adresse exacte</label><textarea id="d">${esc(u.address)}</textarea><button class="btn g" onclick="$('#accedit').innerHTML=''">Annuler</button> <button class="btn" id="sv">Enregistrer</button></div>`;
  bindPicker();b.scrollIntoView({behavior:'smooth'});
  $('#sv').onclick=async()=>{const v={user_id:u.id,full_name:$('#a').value,phone:$('#b').value,arrondissement:st.q?.arrondissement,quartier:st.q?.name,address:$('#d').value};
    if(!v.quartier)return alert('Choisissez un quartier dans les suggestions ou dans la liste');
    const r=await api('admin_profile_save',v);if(r.error)return alert(r.error);b.innerHTML='';admin()}};
window.delU=async ids=>{ids=ids.filter(Boolean);if(!ids.length)return alert('Sélectionnez au moins un compte');
  if(!confirm('Supprimer définitivement '+ids.length+' compte(s) client avec leurs abonnements ? Cette action est irréversible.'))return;
  const r=await api('admin_delete_users',{ids});if(r.error)return alert(r.error);SELU.clear();alert(r.deleted+' compte(s) supprimé(s)');admin()};
const ld=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const nd=day=>{const t=new Date(),k=(JOURS.indexOf(day)-(t.getDay()+6)%7+7)%7;t.setDate(t.getDate()+k);return ld(t)}; // prochaine date du jour choisi
const bd=()=>{const n=A.pas.filter(p=>p.status=='missed'||p.ask).length;return n?' 🔴'+n:''};
window.applyAll=()=>document.querySelectorAll('.ht').forEach(i=>i.value=$('#hall').value);
window.schedPrint=async()=>{const items=[...document.querySelectorAll('.ht')].map((i,k)=>({sub_id:A.L[k].id,time:i.value}));
  const r=await api('admin_schedule',{date:nd(A.day),items});if(r.error)return alert(r.error);
  A.pas=(await api('admin_passages')).passages||[];print()};
window.shareTour=()=>{const t=[...document.querySelectorAll('.ht')].map(i=>i.value);
  const txt=`Tournée ${A.day} ${fd(nd(A.day))} :\n`+A.L.map((s,i)=>`${i+1}. ${t[i]} – ${s.profiles.full_name} – ${zq(s.profiles)}, ${s.profiles.address} – ${s.profiles.phone}`).join('\n');
  window.open('https://wa.me/?text='+encodeURIComponent(txt))};
// alertes admin : rafraîchissement automatique toutes les minutes
setInterval(async()=>{if(!user||!isAdm)return;A.pas=(await api('admin_passages')).passages||[];
  if(A.tab=='pas')adminDraw();else{const b=document.getElementById('tbpas');if(b)b.textContent='Passages'+bd()}document.title=(bd()?'🔴 ':'')+'Administration – Clean & Services'},60000);

init();