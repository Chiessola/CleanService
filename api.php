<?php
// ⚙️ CONFIG : valeurs données par votre hébergeur (cPanel > MySQL Databases)
$DB=['host'=>'localhost','name'=>'clean_services','user'=>'root','pass'=>''];
date_default_timezone_set('Africa/Douala'); session_set_cookie_params(['httponly'=>true,'samesite'=>'Lax']); session_start();
header('Content-Type: application/json; charset=utf-8');
$db=new PDO("mysql:host={$DB['host']};dbname={$DB['name']};charset=utf8mb4",$DB['user'],$DB['pass'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
$in=json_decode(file_get_contents('php://input'),true)?:[]; $a=$_GET['a']??''; $uid=$_SESSION['uid']??0; $adm=($_SESSION['role']??'')==='admin';
function q($s,$p=[]){global $db;$r=$db->prepare($s);$r->execute($p);return $r;}
function out($d){echo json_encode($d);exit;} function err($m){out(['error'=>$m]);}
function need($c){if(!$c){http_response_code(403);err('Accès refusé');}}
function save_profile($uid,$in){
  $n=trim($in['full_name']??''); $ph=trim($in['phone']??''); $ad=trim($in['address']??''); $ar=(int)($in['arrondissement']??0); $qt=trim($in['quartier']??'');
  if($n===''||$ad==='')err('Remplissez tous les champs');
  if(strlen(preg_replace('/\D/','',$ph))<9)err('Numéro de téléphone invalide');
  if(!q("SELECT id FROM quartiers WHERE name=? AND arrondissement=?",[$qt,$ar])->fetch())err('Quartier introuvable : choisissez un quartier de la liste ou appelez-nous.');
  q("UPDATE profiles SET full_name=?,phone=?,arrondissement=?,quartier=?,address=? WHERE user_id=?",[$n,$ph,$ar,$qt,$ad,$uid]);
}
function fmt($r){$r['passage_days']=json_decode($r['passage_days'],true)?:[];$r['plans']=['name'=>$r['pname']];$r['profiles']=['full_name'=>$r['full_name'],'phone'=>$r['phone'],'arrondissement'=>$r['arrondissement'],'quartier'=>$r['quartier'],'address'=>$r['address']];return $r;}
function pfmt($r){$r['ask']=$r['status']==='planned'&&time()>=strtotime($r['scheduled_date'].' '.$r['scheduled_time'])+7200;return $r;} // 2 h après l'heure prévue
$SEL="SELECT s.*,p.name pname,pr.full_name,pr.phone,pr.arrondissement,pr.quartier,pr.address FROM subscriptions s JOIN plans p ON p.id=s.plan_id JOIN profiles pr ON pr.user_id=s.user_id";
switch($a){
case 'me': out(['user'=>$uid?['id'=>$uid]:null,'admin'=>$adm,'plans'=>q("SELECT * FROM plans ORDER BY position")->fetchAll()]);
case 'quartiers': out(['quartiers'=>q("SELECT name,arrondissement FROM quartiers ORDER BY name")->fetchAll()]);
case 'register':
  $e=strtolower(trim($in['email']??'')); $pw=$in['password']??'';
  if(!filter_var($e,FILTER_VALIDATE_EMAIL))err('E-mail invalide'); if(strlen($pw)<6)err('Mot de passe : 6 caractères minimum');
  if(q("SELECT id FROM users WHERE email=?",[$e])->fetch())err('Cet e-mail existe déjà');
  $role=q("SELECT COUNT(*) c FROM users")->fetch()['c']==0?'admin':'user'; // le 1er inscrit devient admin
  q("INSERT INTO users(email,password_hash,role) VALUES(?,?,?)",[$e,password_hash($pw,PASSWORD_DEFAULT),$role]); $id=(int)$db->lastInsertId();
  q("INSERT INTO profiles(user_id,full_name) VALUES(?,?)",[$id,trim($in['full_name']??'')]);
  session_regenerate_id(true); $_SESSION['uid']=$id; $_SESSION['role']=$role; out(['ok'=>1]);
case 'login':
  $u=q("SELECT * FROM users WHERE email=?",[strtolower(trim($in['email']??''))])->fetch();
  if(!$u||!password_verify($in['password']??'',$u['password_hash']))err('E-mail ou mot de passe incorrect');
  session_regenerate_id(true); $_SESSION['uid']=(int)$u['id']; $_SESSION['role']=$u['role']; out(['ok'=>1]);
case 'logout': session_destroy(); out(['ok'=>1]);
case 'my': need($uid);
  $sub=q("$SEL WHERE s.user_id=? ORDER BY s.id DESC LIMIT 1",[$uid])->fetch();
  out(['email'=>q("SELECT email FROM users WHERE id=?",[$uid])->fetch()['email']??'','profile'=>q("SELECT * FROM profiles WHERE user_id=?",[$uid])->fetch(),'sub'=>$sub?fmt($sub):null,'passages'=>array_map('pfmt',q("SELECT * FROM passages WHERE user_id=? AND scheduled_date>=? ORDER BY scheduled_date DESC,scheduled_time DESC LIMIT 10",[$uid,date('Y-m-d',strtotime('-7 days'))])->fetchAll())]);
case 'profile_save': need($uid);
  save_profile($uid,$in); out(['ok'=>1]);
case 'sub_create': need($uid);
  $p=q("SELECT * FROM plans WHERE id=?",[(int)$in['plan_id']])->fetch(); $d=array_values(array_unique($in['passage_days']??[]));
  if(!$p||count($d)!=$p['passages_per_week'])err('Pack ou jours invalides');
  if(q("SELECT id FROM subscriptions WHERE user_id=? AND status IN('pending','active')",[$uid])->fetch())err('Vous avez déjà une demande en cours');
  $pn=trim($in['payer_name']??''); $pp=trim($in['payer_phone']??''); $pa=(int)($in['paid_amount']??0);
  if($pn===''||strlen(preg_replace('/\D/','',$pp))<9||$pa<=0)err('Renseignez le nom, le numéro et le montant du dépôt');
  q("INSERT INTO subscriptions(user_id,plan_id,amount,passage_days,payer_name,payer_phone,paid_amount) VALUES(?,?,?,?,?,?,?)",[$uid,$p['id'],$p['price'],json_encode($d,JSON_UNESCAPED_UNICODE),$pn,$pp,$pa]);
  $pr=q("SELECT * FROM profiles WHERE user_id=?",[$uid])->fetch();
  q("INSERT INTO notifications(user_id,audience,kind,message) VALUES(?,'admin','new_request',?)",[$uid,"Nouvelle demande : {$pr['full_name']} ({$pr['quartier']}, Yaoundé {$pr['arrondissement']}) - {$p['name']} - Dépôt : {$pn} / {$pp} / {$pa} FCFA"]); out(['ok'=>1]);
case 'admin_data': need($adm);
  q("UPDATE subscriptions SET status='expired' WHERE status='active' AND end_date<CURDATE()");
  out(['subs'=>array_map('fmt',q("$SEL ORDER BY s.id DESC")->fetchAll()),'notifs'=>q("SELECT * FROM notifications ORDER BY id DESC LIMIT 200")->fetchAll()]);
case 'admin_validate': need($adm); $id=(int)$in['id'];
  $s=q("$SEL WHERE s.id=?",[$id])->fetch(); if(!$s)err('Introuvable');
  if(!empty($in['ok'])){$d1=date('Y-m-d');$d2=date('Y-m-d',strtotime('+30 days'));
    q("UPDATE subscriptions SET status='active',start_date=?,end_date=?,validated_at=NOW() WHERE id=?",[$d1,$d2,$id]);
    q("INSERT INTO notifications(user_id,audience,phone,kind,message) VALUES(?,'client',?,'activated',?)",[$s['user_id'],$s['phone'],"Bonjour {$s['full_name']}, votre abonnement Clean & Services est actif du $d1 au $d2. Propreté assurée !"]);
  } else q("UPDATE subscriptions SET status='rejected' WHERE id=?",[$id]); out(['ok'=>1]);
case 'admin_mark': need($adm); q("UPDATE subscriptions SET ".((int)$in['d']<=1?'reminded_1d':'reminded_3d')."=1 WHERE id=?",[(int)$in['id']]); out(['ok'=>1]);
case 'admin_sent': need($adm); q("UPDATE notifications SET sent=1 WHERE id=?",[(int)$in['id']]); out(['ok'=>1]);
case 'admin_users': need($adm);
  out(['users'=>q("SELECT u.id,u.email,u.role,pr.full_name,pr.phone,pr.arrondissement,pr.quartier,pr.address,(SELECT status FROM subscriptions s WHERE s.user_id=u.id ORDER BY s.id DESC LIMIT 1) sub_status FROM users u LEFT JOIN profiles pr ON pr.user_id=u.id ORDER BY u.id DESC")->fetchAll()]);
case 'admin_profile_save': need($adm); $t=(int)($in['user_id']??0);
  if(!q("SELECT id FROM users WHERE id=?",[$t])->fetch())err('Client introuvable');
  save_profile($t,$in); out(['ok'=>1]);
case 'admin_delete_users': need($adm); $n=0;
  foreach(array_unique(array_map('intval',$in['ids']??[])) as $t){
    if($t===$uid)continue; $u=q("SELECT role FROM users WHERE id=?",[$t])->fetch(); if(!$u||$u['role']==='admin')continue;
    q("DELETE FROM notifications WHERE user_id=?",[$t]); q("DELETE FROM users WHERE id=?",[$t]); $n++; }
  out(['ok'=>1,'deleted'=>$n]);
case 'admin_schedule': need($adm); // l'admin fixe l'heure de passage (récap imprimé) -> visible chez le client
  $d=$in['date']??''; if(!preg_match('/^\d{4}-\d\d-\d\d$/',$d))err('Date invalide'); $n=0;
  foreach(($in['items']??[]) as $it){$sid=(int)($it['sub_id']??0);$t=$it['time']??''; if(!preg_match('/^\d\d:\d\d$/',$t))continue;
    $s=q("$SEL WHERE s.id=? AND s.status='active'",[$sid])->fetch(); if(!$s)continue;
    q("INSERT INTO passages(subscription_id,user_id,scheduled_date,scheduled_time) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE scheduled_time=VALUES(scheduled_time),status=IF(status='confirmed','confirmed','planned')",[$sid,$s['user_id'],$d,$t.':00']);
    q("INSERT INTO notifications(user_id,audience,phone,kind,message) VALUES(?,'client',?,'schedule',?)",[$s['user_id'],$s['phone'],"Bonjour {$s['full_name']}, le vidangeur Clean & Services passera le ".date('d/m/Y',strtotime($d))." vers $t. Merci d'être disponible."]); $n++;}
  out(['ok'=>1,'n'=>$n]);
case 'admin_passages': need($adm);
  out(['passages'=>array_map('pfmt',q("SELECT ps.*,pr.full_name,pr.phone,pr.arrondissement,pr.quartier FROM passages ps JOIN profiles pr ON pr.user_id=ps.user_id WHERE ps.scheduled_date>=? ORDER BY ps.scheduled_date DESC,ps.scheduled_time DESC",[date('Y-m-d',strtotime('-14 days'))])->fetchAll())]);
case 'passage_answer': need($uid); // le client confirme (oui + heure réelle) ou signale que le vidangeur n'est pas passé
  $p=q("SELECT * FROM passages WHERE id=? AND user_id=?",[(int)($in['id']??0),$uid])->fetch(); if(!$p)err('Passage introuvable');
  if(!empty($in['ok'])){$h=preg_match('/^\d\d:\d\d$/',$in['time']??'')?$in['time'].':00':date('H:i:s');
    q("UPDATE passages SET status='confirmed',confirmed_at=? WHERE id=?",[$p['scheduled_date'].' '.$h,$p['id']]);
  }else{q("UPDATE passages SET status='missed' WHERE id=?",[$p['id']]);
    $pr=q("SELECT * FROM profiles WHERE user_id=?",[$uid])->fetch();
    q("INSERT INTO notifications(user_id,audience,phone,kind,message) VALUES(?,'admin',?,'missed',?)",[$uid,$pr['phone'],"⚠️ Passage manqué : {$pr['full_name']} ({$pr['quartier']}, Yaoundé {$pr['arrondissement']}) - tél {$pr['phone']} - prévu le ".date('d/m/Y',strtotime($p['scheduled_date']))." à ".substr($p['scheduled_time'],0,5)]);}
  out(['ok'=>1]);
default: err('Action inconnue');
}