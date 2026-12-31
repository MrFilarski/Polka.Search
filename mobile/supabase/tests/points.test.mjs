import {PGlite} from '@electric-sql/pglite'; import fs from 'fs'; import assert from 'assert';
const db=new PGlite(); 
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
grant usage on schema auth,public to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;
alter default privileges in schema public grant all on tables to anon,authenticated; alter default privileges in schema public grant execute on functions to anon,authenticated;`);
for (const f of process.argv.slice(2)) await db.exec(fs.readFileSync(f,'utf8'));
const id=n=>`00000000-0000-0000-0000-00000000000${n}`; const [C,S,X,M,M2,R,RS]=[1,2,3,4,5,6,7].map(id);
await db.exec(`insert into auth.users values('${C}'),('${S}'),('${X}');insert into merchants(id,name) values('${M}','A'),('${M2}','B');insert into merchant_staff values('${M}','${S}');
insert into rewards(id,merchant_id,name,cost) values('${R}','${M}','Kawa',10),('${RS}',null,'Wspolna',5);`);
const as=async(u,q,p=[])=>{await db.exec(`set role authenticated; select set_config('app.uid','${u}',false)`);try{return (await db.query(q,p)).rows}finally{await db.exec('reset role')}};
const bad=async(m,f)=>{try{await f()}catch(e){assert(e.message.includes(m),`${m} != ${e.message}`);console.log('ok blocked',m);return}assert.fail('not blocked '+m)};
const tok=async(u=C)=>(await as(u,'select * from create_qr_token()'))[0].token;
await as(C,`insert into profiles(user_id,display_name,show_in_ranking) values('${C}','Ala',true)`);
let t=await tok(); console.log((await as(S,'select scan_customer($1,$2) r',[t,M]))[0].r);
await bad('NOT_STAFF',()=>as(X,'select scan_customer($1,$2)',[t,M])); await bad('NOT_STAFF',()=>as(S,'select award_visit($1,$2)',[t,M2]));
console.log((await as(S,'select award_visit($1,$2) r',[t,M]))[0].r);
await bad('QR_INVALID',()=>as(S,'select award_visit($1,$2)',[t,M]));
t=await tok(); await bad('TOO_SOON',()=>as(S,'select award_visit($1,$2)',[t,M]));
await bad('REWARD_INVALID',()=>as(S,'select redeem_reward($1,$2,$3)',[t,M,RS]));
await db.exec(`update merchants set accepts_shared=true where id='${M}'`);
await bad('NOT_ENOUGH',()=>as(S,'select redeem_reward($1,$2,$3)',[t,M,RS]));
await db.exec(`update rewards set cost=1 where id='${RS}'`);
console.log((await as(S,'select redeem_reward($1,$2,$3) r',[t,M,RS]))[0].r); t=await tok();
console.log((await as(S,'select redeem_reward($1,$2,$3) r',[t,M,R]))[0].r);
t=await tok(); await bad('NOT_ENOUGH',()=>as(S,'select redeem_reward($1,$2,$3)',[t,M,R]));
await db.exec(`update qr_tokens set expires_at=now()-interval '1 second'`); await bad('QR_INVALID',()=>as(S,'select scan_customer($1,$2)',[t,M]));
t=await tok(S); await bad('OWN_CODE',()=>as(S,'select award_visit($1,$2)',[t,M]));
await bad('row-level security',()=>as(C,`insert into points_ledger(user_id,merchant_id,wallet,amount) values('${C}','${M}','local',999)`));
await bad('row-level security',()=>as(C,`insert into merchant_staff values('${M}','${C}')`));
await bad('permission denied',()=>as(X,`select balance_of('${C}','shared',null)`)); await bad('permission denied',()=>as(S,'select consume_token($1,$2)',[t,M]));
assert.equal((await as(X,'select * from points_ledger')).length,0); assert.equal((await as(C,'select * from qr_tokens')).length,0);
console.log(await as(C,'select * from my_balances()'),await as(C,'select * from my_titles()'),await as(C,'select * from monthly_ranking()')); 
const ci=(u,o,la=52.1741,q='select check_in($1,$2,52.1741,20.9962,$3,20.9962) r')=>as(u,q,[o,'Test',la]);
assert.equal((await ci(X,'node/1'))[0].r,5);
await bad('ALREADY_TODAY',()=>ci(X,'node/1')); await bad('TOO_FAR',()=>ci(X,'node/2',52.1761)); await bad('TOO_FAR',()=>ci(X,'node/2',null));
await bad('violates check',()=>ci(X,'zly')); await bad('NOT_SIGNED_IN',()=>ci('','node/9'));
for (const n of [2,3,4,5]) await ci(X,'way/'+n,52.1750); await bad('DAILY_LIMIT',()=>ci(X,'node/6'));
await bad('row-level security',()=>as(X,`insert into checkins(user_id,osm_id,place_name) values('${X}','node/7','x')`));
await db.exec('set role anon'); await bad('permission denied',()=>db.query('select my_points()')); await db.exec('reset role');
assert.equal((await as(X,'select my_points() r'))[0].r,25); assert.equal((await as(C,'select * from checkins')).length,0);
assert.equal((await as(X,"select progress from my_titles() where code='explorer'"))[0].progress,5);
await bad('NO_PROFILE',()=>as(X,"select set_title('explorer')"));
await as(X,`insert into profiles(user_id,display_name,show_in_ranking) values('${X}','Ola',true) on conflict (user_id) do update set user_id=excluded.user_id, display_name=excluded.display_name, show_in_ranking=excluded.show_in_ranking`);
await bad('TITLE_LOCKED',()=>as(X,"select set_title('legend')")); await bad('TITLE_LOCKED',()=>as(X,"select set_title('xyz')"));
await bad('permission denied',()=>as(X,"update profiles set title='Król'")); await bad('permission denied',()=>as(X,`select * from titles_of('${C}')`));
await as(X,"select set_title('explorer')"); assert.equal((await as(C,'select * from monthly_ranking()')).find(r=>r.display_name==='Ola').title,'Odkrywca');
await as(X,'select set_title(null)'); assert.equal((await as(X,'select title from profiles'))[0].title,null);
assert.equal((await as(X,'select * from my_balances()'))[0].balance,0); // nie do wymiany na nagrody
// Polka.chat
const q=async(u,f,...p)=>as(u,`select * from ${f}(${p.map((_,i)=>'$'+(i+1)).join(',')})`,p);
await bad('TOO_YOUNG',()=>q(C,'chat_join',false)); await bad('NO_PROFILE',()=>q(S,'chat_join',true)); await bad('CHAT_NOT_JOINED',()=>q(X,'chat_list'));
await as(S,`insert into profiles(user_id,display_name) values('${S}','Jan')`);
const [nC,nX,nS]=[(await q(C,'chat_join',true))[0].chat_join,(await q(X,'chat_join',true))[0].chat_join,(await q(S,'chat_join',true))[0].chat_join];
assert.equal((await q(C,'chat_join',true))[0].chat_join,nC); // numer jest stały
await bad('OWN_NUMBER',()=>q(C,'chat_invite',nC)); await q(C,'chat_invite',99); await q(C,'chat_invite',nX);
const key=l=>l.repeat(43)+'=', K={[C]:key('C'),[X]:key('X'),[S]:key('S')}, enc=t=>Buffer.from('n'.repeat(40)+t).toString('base64');
const say=(u,n,t,to)=>q(u,'chat_send',n,enc(t),K[u],to);
await bad('violates check',()=>q(C,'chat_set_key','zly')); for(const u of [C,X,S]) await q(u,'chat_set_key',K[u]);
await bad('NOT_A_CONTACT',()=>say(C,nX,'hej',K[X])); assert.equal((await q(C,'chat_list')).length,0);
assert((await q(X,'chat_waiting'))[0].last_invite); assert.equal((await q(S,'chat_waiting'))[0].last_invite,null);
let inv=(await q(X,'chat_list'))[0]; assert(inv.incoming&&inv.status==='offline');
await q(C,'chat_respond',nX,true); assert((await q(X,'chat_list'))[0].incoming); // zapraszający nie przyjmie za kogoś
await q(X,'chat_respond',nC,true); await say(C,nX,'hej',K[X]); await bad('violates check',()=>q(C,'chat_send',nX,'jawny tekst',K[C],K[X]));
await bad('KEY_CHANGED',()=>say(C,nX,'hej',K[S])); await bad('KEY_CHANGED',()=>q(C,'chat_send',nX,enc('x'),K[S],K[X]));
assert.equal((await q(C,'chat_list'))[0].public_key,K[X]); assert.equal((await q(C,'chat_list'))[0].last_mine,true);
{const [w]=await q(X,'chat_waiting'); assert(w.last_message>0&&!w.last_invite); assert.equal((await q(C,'chat_waiting'))[0].last_message,null)}
assert.equal((await q(X,'chat_list'))[0].unread,1); assert.equal((await q(X,'chat_thread',nC))[0].body,enc('hej')); assert.equal((await q(X,'chat_list'))[0].unread,0);
await bad('NOT_A_CONTACT',()=>q(S,'chat_thread',nC)); assert.equal((await as(S,'select * from chat_messages')).length,0);
await bad('permission denied',()=>as(S,`insert into chat_messages(sender,recipient,body) values('${C}','${X}','podszycie')`));
await bad('permission denied',()=>as(S,'select * from chat_users')); await bad('permission denied',()=>as(S,'select * from chat_reports')); await bad('permission denied',()=>as(S,'select chat_friend($1)',[nC]));
await q(X,'chat_set_status','invisible','cicho'); assert.equal((await q(C,'chat_list'))[0].status,'offline');
for(let i=0;i<19;i++) await say(C,nX,'m'+i,K[X]); await bad('TOO_FAST',()=>say(C,nX,'x',K[X]));
await bad('NOT_A_CONTACT',()=>q(S,'chat_block',nC,'spam')); await bad('BAD_REPORT',()=>q(X,'chat_block',nC,'spam','{}')); await q(X,'chat_block',nC,'spam',JSON.stringify([{from_reported:true,body:'hej'}]));
assert.equal((await db.query('select jsonb_array_length(last_messages) n from chat_reports')).rows[0].n,1);
await bad('NOT_A_CONTACT',()=>say(C,nX,'hej',K[X])); await q(C,'chat_invite',nX); assert.equal((await q(X,'chat_list')).length,0);
await q(X,'chat_unblock',nC); await q(C,'chat_invite',nX); await q(X,'chat_invite',nC); assert.equal((await q(X,'chat_list'))[0].incoming,false); // wzajemne = przyjęte
assert.equal((await as(C,'select * from messages')).length,1); // tylko własna wiadomość powitalna
assert.equal((await db.query("select send_to_all('T','B') n")).rows[0].n,3);
await as(C,'update messages set read_at=now()'); assert.equal((await db.query('select * from messages where read_at is not null')).rows.length,2);
await bad('permission denied',()=>as(C,"update messages set body='x'"));
await bad('permission denied',()=>as(C,`insert into messages(user_id,subject,body) values('${S}','a','b')`));
await bad('permission denied',()=>as(C,"select send_to_all('a','b')"));
await as(C,'delete from messages'); assert.equal((await db.query('select * from messages')).rows.length,4);
// Konto Polka
await as(X,`insert into account_settings(user_id,likes) values('${X}','{Kawiarnia}') on conflict (user_id) do update set likes=excluded.likes`);
await bad('row-level security',()=>as(C,`insert into account_settings(user_id) values('${S}')`));
await bad('violates check',()=>as(X,"update account_settings set dot_color='red;x'"));
assert.equal((await as(C,'select * from account_settings')).length,0); await as(C,"update account_settings set likes='{}'");
const ex=(await as(X,'select export_my_data() r'))[0].r;
assert.equal(ex.profil.display_name,'Ola'); assert.deepEqual(ex.ustawienia.likes,['Kawiarnia']); assert.equal(ex.odwiedziny.length,5); assert.equal(ex.czat_wiadomosci.length,20);
assert(!JSON.stringify(ex).includes(C)); // cudze identyfikatory nie wyciekają
assert.equal((await as(S,'select export_my_data() r'))[0].r.czat_wiadomosci.length,0); await bad('NOT_SIGNED_IN',()=>as('','select export_my_data()'));
// Każda tabela z danymi użytkownika musi być w eksporcie; qr_tokens żyją 2 minuty
const src=(await db.query("select prosrc from pg_proc where proname='export_my_data'")).rows[0].prosrc;
for (const {t} of (await db.query("select distinct conrelid::regclass::text t from pg_constraint where contype='f' and confrelid='auth.users'::regclass")).rows)
  if (t!=='qr_tokens') assert(src.includes('public.'+t+' '),'brak w eksporcie: '+t);
// Opinie: bez konta, tylko przez funkcję, z limitem dziennym
const anon=async(q,p=[])=>{await db.exec('set role anon');try{return (await db.query(q,p)).rows}finally{await db.exec('reset role')}};
await anon('select send_feedback($1,$2)',['Inne',' Fajne ']); await as(C,"select send_feedback('Inne','x')");
await bad('violates check',()=>anon("select send_feedback('Inne','  ')")); await bad('violates check',()=>anon('select send_feedback($1,$2)',['Inne','x'.repeat(2001)]));
await bad('permission denied',()=>anon('select * from feedback')); await bad('permission denied',()=>as(C,"insert into feedback(category,message) values('a','b')"));
await db.exec("update feedback set created_at=now()-interval '2 years' where message='x'"); await anon("select send_feedback('Inne','y')");
assert.deepEqual((await db.query('select message from feedback order by id')).rows.map(r=>r.message),['Fajne','y']);
await db.exec("insert into feedback(category,message) select 'a','b' from generate_series(1,198)"); await bad('DAILY_LIMIT',()=>anon("select send_feedback('a','b')"));
await bad('NOT_SIGNED_IN',()=>as('','select delete_my_account()'));
await as(X,'select delete_my_account()');
assert.equal((await db.query('select * from checkins where user_id=$1',[X])).rows.length,0); assert.equal((await db.query('select * from account_settings')).rows.length,0);
assert.equal((await db.query('select * from auth.users')).rows.length,2);
await as(S,'select delete_my_account()'); // pracownik: punkty klientów zostają
assert((await db.query('select * from points_ledger where user_id=$1',[C])).rows.length>0);
console.log('ALL OK');
