async function init(){
  const me=await api('me'); user=me.user; isAdm=me.admin; plans=me.plans||[]; QUARTIERS=(await api('quartiers')).quartiers||[];
  $('#nav').innerHTML=`<a class="btn s l" href="#/">Accueil</a>`+(user?`<a class="btn s" href="#/espace">Mon espace</a><a class="btn s" href="#/profil" title="Modifier mon profil" aria-label="Modifier mon profil">👤⚙️</a>`+`<button class="btn s g" onclick="api('logout').then(()=>{location.hash='#/';init()})">Déconnexion</button>`:`<a class="btn s" href="#/auth">Connexion / Inscription</a>`);
  route();
}
window.onhashchange=route;
function route(){const r=location.hash.slice(2)||'';({'':home,auth,espace,profil})[r]?.()||0; scrollTo(0,0)}

function planCard(p,btn){return `<div class="card" id="pl${p.id}"><span class="badge">N°${p.position}</span><h3>${p.name}</h3><div class="price">${fc(p.price)}<small>/mois</small></div><p>${p.description}</p>${btn||''}</div>`}
function home(){
  app.innerHTML=`<section class="hero"><img src="logo.jpeg" height="120" style="border-radius:14px;background:#fff"><h1>Clean & Services : <em>Propreté assurée !</em></h1>
  <p>Collecte d'ordures ménagères à domicile : propreté garantie, zéro encombrement, ponctualité.</p><a class="btn" href="#/espace">Je m'abonne</a></section>
  <div class="grid"><div class="card"><h3>✨ Propreté garantie</h3>Votre quartier reste net toute l'année.</div><div class="card"><h3>🏠 Zéro encombrement</h3>On vient chez vous, aux jours choisis.</div><div class="card"><h3>⏰ Ponctualité</h3>Un planning fixe et un suivi de votre abonnement.</div></div>
  <h2>Nos formules mensuelles</h2><div class="grid">${plans.map(p=>planCard(p,`<button class="btn" onclick="choose(${p.id})">Choisir ce pack</button>`)).join('')}</div>
  <h2>Zones desservies</h2><p>${[1,2,3,4,5,6,7].map(a=>`<span class="badge">Yaoundé ${a}</span>`).join(' ')}</p>
  <p style="text-align:center"><a class="btn g" href="#/auth">Connexion / Inscription</a></p>`}
window.choose=id=>{st.plan=id;location.hash='#/espace'};

function auth(){
  app.innerHTML=`<div class="card" style="max-width:420px;margin:auto"><h2>Connexion / Inscription</h2><label>Nom complet (inscription)</label><input id="fn"><label>E-mail</label><input id="em" type="email"><label>Mot de passe</label><input id="pw" type="password">
  <button class="btn g" id="li">Se connecter</button> <button class="btn" id="su">Créer un compte</button><p id="msg" class="warn" hidden></p></div>`;
  const m=t=>{$('#msg').hidden=false;$('#msg').textContent=t};
  const go=async a=>{const r=await api(a,{full_name:$('#fn').value,email:$('#em').value,password:$('#pw').value});r.error?m(r.error):(location.hash='#/espace',init())};
  $('#li').onclick=()=>go('login');$('#su').onclick=()=>go('register');
}

async function profil(){
  if(!user)return location.hash='#/auth';
  const {profile:pr,email}=await api('my');
  st.q=QUARTIERS.find(x=>x.name==pr.quartier&&x.arrondissement==pr.arrondissement)||null;
  app.innerHTML=`<div class="card" style="max-width:560px;margin:auto"><h2>👤⚙️ Mon profil</h2>${email?`<p><small>Compte : ${esc(email)}</small></p>`:''}<label>Nom complet</label><input id="a" value="${esc(pr.full_name)}"><label>Téléphone</label><input id="b" type="tel" value="${esc(pr.phone)}">${pickerHTML()}<label>Repère / adresse exacte</label><textarea id="d">${esc(pr.address)}</textarea><button class="btn g" id="bk">Retour</button> <button class="btn" id="sv">Enregistrer</button><p id="pm" class="warn" hidden></p></div>`;
  bindPicker();
  $('#bk').onclick=()=>location.hash='#/espace';
  $('#sv').onclick=async()=>{const v={full_name:$('#a').value.trim(),phone:$('#b').value.trim(),arrondissement:st.q?.arrondissement,quartier:st.q?.name,address:$('#d').value.trim()},pm=$('#pm');pm.hidden=false;
    if(!v.full_name||!v.address||v.phone.replace(/\D/g,'').length<9){pm.textContent='Vérifiez votre nom, votre téléphone (9 chiffres) et votre adresse.';return}
    if(!v.quartier){pm.innerHTML='Choisissez votre quartier dans les suggestions ou dans la liste, ou appelez-nous au <b>'+CONFIG.TEL+'</b>.';return}
    const r=await api('profile_save',v);pm.textContent=r.error?r.error:'✅ Modifications enregistrées.'}
}

async function espace(){
  if(!user)return location.hash='#/auth';
  clearInterval(window._pt);const {profile:pr,sub,passages:ps}=await api('my');
  if(sub&&['pending','active'].includes(sub.status)){ // Étape 4 : tableau de bord
    app.innerHTML=`<div class="card"><h2>Mon abonnement</h2><p><b>${sub.plans.name}</b> – ${fc(sub.amount)}</p><p>État : ${sub.status==='pending'?'<span class="badge">⏳ En attente de validation</span>':'<span class="badge" style="background:var(--l)">✅ Actif</span>'}</p>
    ${sub.status==='active'?`<p>Du <b>${fd(sub.start_date)}</b> au <b>${fd(sub.end_date)}</b></p>`:'<p>Nous vérifions votre paiement.</p>'}<p>Jours de passage : <b>${sub.passage_days.join(', ')}</b></p></div>${passBlock(ps)}`;if(sub.status==='active')window._pt=setInterval(()=>location.hash.slice(2)=='espace'&&espace(),60000);return}
  const msg=sub?.status==='rejected'?'<p class="warn">Votre dernière demande a été rejetée. Vous pouvez refaire une demande.</p>':sub?.status==='expired'?'<p class="warn">Votre abonnement a expiré : renouvelez-le.</p>':'';
  const steps=()=>`<div class="steps">${['Coordonnées','Formule & jours','Paiement'].map((s,i)=>`<span class="${st.step==i+1?'on':''}">${i+1}. ${s}</span>`).join('')}</div>`;
  const draw=()=>{
    if(st.step==1){st.q=st.q||QUARTIERS.find(x=>x.name==pr.quartier&&x.arrondissement==pr.arrondissement)||null;
      app.innerHTML=msg+steps()+`<div class="card"><label>Nom complet</label><input id="a" value="${pr.full_name||''}"><label>Téléphone</label><input id="b" value="${pr.phone||''}">${pickerHTML()}<label>Repère / adresse exacte</label><textarea id="d">${pr.address||''}</textarea><button class="btn" id="nx">Continuer</button></div>`;
      bindPicker();
      $('#nx').onclick=async()=>{const v={full_name:$('#a').value,phone:$('#b').value,arrondissement:st.q?.arrondissement,quartier:st.q?.name,address:$('#d').value};
        if(!v.full_name.trim()||!v.phone.trim()||!v.address.trim())return alert('Remplissez tous les champs');
        if(!v.quartier)return alert('Choisissez votre quartier dans les suggestions ou dans la liste, ou appelez-nous au '+CONFIG.TEL);
        const r=await api('profile_save',v);if(r.error)return alert(r.error);Object.assign(pr,v);st.step=2;draw()}}
    if(st.step==2){const p=plans.find(x=>x.id==st.plan);app.innerHTML=steps()+`<div class="grid">${plans.map(x=>planCard(x,`<button class="btn s" onclick="st.plan=${x.id};st.days=[];draw2()">Choisir</button>`)).join('')}</div>${p?`<div class="card"><h3>Jours de passage : ${p.passages_per_week} jour(s)</h3><div class="days">${JOURS.map(j=>`<label class="${st.days.includes(j)?'sel':''}"><input type="checkbox" value="${j}" ${st.days.includes(j)?'checked':''}><span>${j}</span></label>`).join('')}</div><br><button class="btn" id="nx">Continuer</button></div>`:''}`;
      if(p){$('#pl'+p.id).classList.add('sel-plan');document.querySelectorAll('.days input').forEach(i=>i.onchange=()=>{if(i.checked){if(st.days.length>=p.passages_per_week){i.checked=false;return alert('Maximum '+p.passages_per_week+' jour(s) pour ce pack')}st.days.push(i.value)}else st.days=st.days.filter(d=>d!=i.value);i.parentNode.classList.toggle('sel',i.checked)});
      $('#nx').onclick=()=>st.days.length==p.passages_per_week?(st.step=3,draw()):alert('Choisissez exactement '+p.passages_per_week+' jour(s)')}}
    if(st.step==3){const p=plans.find(x=>x.id==st.plan);app.innerHTML=steps()+`<div class="card"><h3>Paiement par dépôt mobile : ${fc(p.price)}</h3><div class="warn">Faites un dépôt <b>Orange Money</b> ou <b>MTN MoMo</b> au <b>${PAY_NUM}</b> (au nom de Clean & Services), puis confirmez ci-dessous.</div><br><label>Nom complet (tel qu'il apparaît sur le compte Mobile Money)</label><input id="a"><label>Numéro ayant effectué le dépôt</label><input id="b" type="tel"><label>Montant envoyé (FCFA)</label><input id="c" type="number" min="1" value="${p.price}"><button class="btn g" id="bk">Retour</button> <button class="btn" id="ok">Envoyer ma demande</button></div>`;
      $('#bk').onclick=()=>{st.step=2;draw()};$('#ok').onclick=async()=>{const n=$('#a').value.trim(),t=$('#b').value.trim(),m=+$('#c').value;if(!n||t.replace(/\D/g,'').length<9||!(m>0))return alert('Renseignez le nom, le numéro (9 chiffres) et le montant du dépôt');const r=await api('sub_create',{plan_id:p.id,passage_days:st.days,payer_name:n,payer_phone:t,paid_amount:m});r.error?alert(r.error):(st={step:1,plan:null,days:[]},espace())}}
  };window.draw2=draw;window.st=st;draw();
}

// --- Suivi des passages du vidangeur
const PST={planned:'🕒 Prévu',confirmed:'✅ Passé',missed:'❌ Non passé'};
function passBlock(ps){ps=ps||[];if(!ps.length)return '';const ask=ps.filter(p=>p.ask);document.title=(ask.length?'⏰ ':'')+'Clean & Services';
  return `<h3>Passages du vidangeur</h3>${ask.length?'<p class="warn">⏰ Deux heures se sont écoulées : merci de confirmer si le vidangeur est passé.</p>':''}`+ps.map(p=>`<div class="card" style="margin-top:10px${p.ask?';border-top-color:#f66':''}"><b>${fd(p.scheduled_date)} à ${p.scheduled_time.slice(0,5)}</b> – ${PST[p.status]}${p.status=='confirmed'&&p.confirmed_at?` (constaté à ${p.confirmed_at.slice(11,16)})`:''}${p.status=='planned'?`${p.ask?'<p><b>Le vidangeur est-il passé ?</b></p>':''}<label>Heure réelle du passage</label><input type="time" id="t${p.id}" value="${p.scheduled_time.slice(0,5)}" style="max-width:140px"><br><button class="btn s l" onclick="pans(${p.id},1)">✅ Oui, il est passé</button> <button class="btn s" style="background:#f66;color:#fff" onclick="pans(${p.id},0)">❌ Non, pas passé</button>`:''}${p.status=='missed'?'<p>Nous avons prévenu Clean & Services, nous revenons vers vous.</p>':''}</div>`).join('')}
window.pans=async(id,ok)=>{const t=document.querySelector('#t'+id)?.value;const r=await api('passage_answer',{id,ok,time:t});r.error?alert(r.error):espace()};

init();