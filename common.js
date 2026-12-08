const PAY_NUM=CONFIG.PAY_NUM;
const zq=p=>[p.arrondissement?'Yaoundé '+p.arrondissement:'',p.quartier].filter(Boolean).join(' – ');
const api=(a,d)=>fetch('api.php?a='+a,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(d||{})}).then(r=>r.json()).catch(()=>{if(!window._w){window._w=1;document.body.insertAdjacentHTML('afterbegin','<div class="warn" style="margin:8px">⚠️ Serveur non joignable : api.php ou la base MySQL ne sont pas installés/configurés.</div>')}return {error:'Serveur non joignable',plans:[]}});
const $=s=>document.querySelector(s), app=$('#app'), JOURS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const fc=n=>Number(n||0).toLocaleString('fr-FR')+' FCFA', fd=d=>d?new Date(d).toLocaleDateString('fr-FR'):'-';
const wa=(ph,msg)=>`https://wa.me/237${String(ph||'').replace(/\D/g,'').slice(-9)}?text=${encodeURIComponent(msg)}`;
const sms=(ph,msg)=>`sms:+237${String(ph||'').replace(/\D/g,'').slice(-9)}?body=${encodeURIComponent(msg)}`;
const iso=d=>d.toISOString().slice(0,10); let user=null,isAdm=false,plans=[],st={step:1,plan:null,days:[]};

document.querySelector('#ft').innerHTML='© '+CONFIG.NOM.replace('&','&amp;')+' – Propreté – Hygiène – Tranquillité – Tél : '+CONFIG.TEL;
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
// --- Sélecteur de quartier (partagé client / admin)
let QUARTIERS=[];
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function matchQ(t){t=norm(t);if(!t)return[];return QUARTIERS.map((q,i)=>{const n=norm(q.name);return{i,q,s:n.startsWith(t)?0:n.split(' ').some(w=>w.startsWith(t))?1:n.includes(t)?2:9}}).filter(x=>x.s<9).sort((a,b)=>a.s-b.s||a.q.name.localeCompare(b.q.name,'fr')).slice(0,8)}
const telHref='tel:+237'+CONFIG.TEL.replace(/\D/g,'');
function pickerHTML(){return `<label>Votre quartier à Yaoundé</label><input id="qs" autocomplete="off" placeholder="Tapez le nom de votre quartier (ex. Bastos, Biyem-Assi, Odza…)"><div id="qsug"></div><div id="qinfo"></div><details id="qman"><summary>Je préfère choisir dans la liste (arrondissement puis quartier)</summary><label>Arrondissement</label><select id="qa"><option value="">Choisir…</option>${[1,2,3,4,5,6,7].map(a=>`<option value="${a}">Yaoundé ${a}</option>`).join('')}</select><label>Quartier</label><select id="qq"><option value="">Choisissez d'abord l'arrondissement</option></select></details>`}
function bindPicker(){
  const fill=(a,name)=>{$('#qq').innerHTML='<option value="">Choisir…</option>'+QUARTIERS.filter(x=>x.arrondissement==a).map(x=>`<option ${x.name==name?'selected':''}>${x.name}</option>`).join('')};
  const set=q=>{st.q=q;$('#qsug').innerHTML='';$('#qs').value=q.name;$('#qa').value=q.arrondissement;fill(q.arrondissement,q.name);$('#qinfo').innerHTML=`<p><span class="badge" style="background:var(--l)">✅ ${q.name} – Yaoundé ${q.arrondissement}</span></p>`};
  $('#qs').oninput=()=>{st.q=null;const t=$('#qs').value,L=matchQ(t);$('#qinfo').innerHTML='';
    $('#qsug').innerHTML=L.map(x=>`<button type="button" class="btn s g" style="margin:3px" data-i="${x.i}">${x.q.name} <small>· Yaoundé ${x.q.arrondissement}</small></button>`).join('');
    document.querySelectorAll('#qsug button').forEach(b=>b.onclick=()=>set(QUARTIERS[b.dataset.i]));
    if(t.trim()&&!L.length){$('#qinfo').innerHTML=`<p class="warn">Quartier introuvable. Choisissez un quartier de Yaoundé dans la liste ci-dessous, ou appelez-nous au <a href="${telHref}"><b>${CONFIG.TEL}</b></a>.</p>`;$('#qman').open=true}};
  $('#qa').onchange=()=>{st.q=null;$('#qs').value='';$('#qinfo').innerHTML='';$('#qsug').innerHTML='';fill($('#qa').value)};
  $('#qq').onchange=()=>{const q=QUARTIERS.find(x=>x.arrondissement==$('#qa').value&&x.name==$('#qq').value);if(q)set(q)};
  if(st.q)set(st.q);
}
