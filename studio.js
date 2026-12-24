(()=>{
const icons=["<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-house\" aria-hidden=\"true\"><path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"></path><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-lightbulb\" aria-hidden=\"true\"><path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"></path><path d=\"M9 18h6\"></path><path d=\"M10 22h4\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-message-circle-heart\" aria-hidden=\"true\"><path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"></path><path d=\"M7.828 13.07A3 3 0 0 1 12 8.764a3 3 0 0 1 5.004 2.224 3 3 0 0 1-.832 2.083l-3.447 3.62a1 1 0 0 1-1.45-.001z\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-package-open\" aria-hidden=\"true\"><path d=\"M12 22v-9\"></path><path d=\"M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z\"></path><path d=\"M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13\"></path><path d=\"M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.636 1.636 0 0 0 1.63 0z\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-list-checks\" aria-hidden=\"true\"><path d=\"M13 5h8\"></path><path d=\"M13 12h8\"></path><path d=\"M13 19h8\"></path><path d=\"m3 17 2 2 4-4\"></path><path d=\"m3 7 2 2 4-4\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-chevron-left\" aria-hidden=\"true\"><path d=\"m15 18-6-6 6-6\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-send\" aria-hidden=\"true\"><path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"></path><path d=\"m21.854 2.147-10.94 10.939\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-refresh-cw\" aria-hidden=\"true\"><path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"></path><path d=\"M21 3v5h-5\"></path><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"></path><path d=\"M8 16H3v5\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-plus\" aria-hidden=\"true\"><path d=\"M5 12h14\"></path><path d=\"M12 5v14\"></path></svg>","<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" class=\"lucide lucide-paperclip\" aria-hidden=\"true\"><path d=\"m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551\"></path></svg>"];
const script=document.currentScript,demo=!!script.dataset.demo,base=new URL('.',script.src).href,token=location.hash.slice(1)
if(!demo&&!/^[a-f0-9]{48}$/.test(token))return
const gh=location.hostname==='minatohiro-official.github.io'
const api=(gh?'https://iroha-mint-pocket-7u2.baystars1899.chatgpt.site':'')+'/api/box?do=studio'
const names=['ホーム','提案','要望','素材BOX','制作状況'],who={shii:'しぃちゃん',hiro:'ヒロさん'}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(act,label,cls='compact')=>'<button type="button" class="'+cls+'" data-do="'+act+'">'+label+'</button>'
const uid=()=>crypto.randomUUID()
let role='shii',tab=0,current='',compose=false,posts=[],seen={},files={},open=true,filter='',syncing=false,sending=false,stamp=0,photo='',draft='',error=''
const host=document.createElement('div'),root=host.attachShadow({mode:'open'})
const el=s=>root.querySelector(s)
const original=()=>gh?document.querySelector('#app'):document.querySelector('body>main')||document.querySelector('main')
function init(){
 const main=original()
 if(!demo&&(!main||!['SHII','IROHA MINT'].includes(main.querySelector('.eyebrow')?.textContent)))return
 if(!demo&&gh&&main.querySelector('.eyebrow').textContent!=='SHII')return
 clearInterval(wait)
 role=demo||gh||main.querySelector('.eyebrow').textContent==='SHII'?'shii':'hiro'
 open=role==='shii'
 if(demo){
  for(const [i,title,category,body,status] of [[1,'冬限定のログイン演出','ゲーム','雪の結晶がふわっと舞う演出はどうかな？','相談中'],[2,'新衣装の写真をトップに','HP','スマホでも顔が見えるようにしたいな。','制作中']]){
   const id=uid();posts.push({seq:i,uid:id,thread:id,title,category,body,status,author:i===1?'hiro':'shii',created:Date.now()-3600000*i})
  }
 }
 if(role==='shii'){document.title='しぃちゃんの制作BOX'+(demo?'｜お試し':'');const icon=document.createElement('link');icon.rel='apple-touch-icon';icon.href=base+'studio.svg';document.head.appendChild(icon)}
 const css=document.createElement('link');css.rel='stylesheet';css.href=base+'studio.css'
 root.append(css,document.createElement('div'))
 if(main)main.before(host);else document.body.append(host)
 css.onload=()=>{render();refresh()}
 css.onerror=()=>{host.remove()}
 if(!demo){setInterval(()=>{if(!document.hidden)refresh()},20000);window.addEventListener('focus',refresh)}
}
const wait=setInterval(init,250)
setTimeout(()=>clearInterval(wait),120000)
async function rpc(p){
 if(demo){
  if(p.op==='photo')return {photo:files[p.uid]}
  if(p.op==='post'){files[p.uid]=p.photo;posts.push({...p,author:role,seq:posts.length+1,created:Date.now(),image:!!p.photo})}
  return {}
 }
 const r=await fetch(api,{method:'POST',headers:{'x-mint-link':token},credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',body:JSON.stringify(p),signal:AbortSignal.timeout(25000)})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'通信できません。')
 return data
}
function warn(msg){error=msg;if(el('#err'))el('#err').textContent=msg}
async function refresh(){
 if(demo||syncing)return
 syncing=true
 try{
  let data,changed=false
  do{
   data=await rpc({op:'list',after:posts.at(-1)?.seq||0})
   if(data.author!==role)throw Error('専用リンクから開き直してください。')
   if(data.rows.length)changed=true
   posts.push(...data.rows)
   for(const r of data.reads){if(r.seen>(seen[r.thread]||0)){seen[r.thread]=r.seen;changed=true}}
  }while(data.rows.length===150)
  if(error&&error.startsWith('同期'))warn('')
  if(changed&&!compose&&!sending)render(true)
 }catch{warn('同期できません。通信を確認して再読み込みしてください。')}
 finally{syncing=false}
}
function topics(){
 const map=new Map()
 for(const p of posts){
  if(p.uid===p.thread)map.set(p.uid,{...p,messages:[],unread:false,status:p.status||'相談中'})
  const t=map.get(p.thread)
  t.messages.push(p);t.last=p
  if(p.status)t.status=p.status
  if(p.author!==role&&p.seq>(seen[p.thread]||0))t.unread=true
 }
 return [...map.values()].sort((a,b)=>b.last.seq-a.last.seq)
}
const date=n=>new Date(n).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
const badge=n=>n?'<em>'+n+'</em>':''
const entry=t=>btn('show:'+t.uid,'<div class="split"><span class="tag '+(t.author==='hiro'?'':'purple')+'">'+(t.author==='hiro'?'提案':'要望')+' ・ '+esc(t.category)+'</span><small>'+esc(t.status)+'　'+date(t.last.created)+' '+badge(t.unread?'新着':'')+'</small></div><h3>'+esc(t.title)+'</h3><p>'+esc(t.last.body||t.last.status||'添付画像')+'</p>','item')
function form(t){
 return '<form>'+(t?'':'<label>カテゴリー<select name="category">'+['HP','ゲーム','イベント','ボイス','不具合','その他'].map(x=>'<option>'+x+'</option>').join('')+'</select></label><label>件名<input required maxlength="60" name="title" placeholder="例）新衣装の写真をトップに"></label>')+
 '<label>'+(t?'返信':'内容')+'<textarea rows="'+(t?2:5)+'" name="body" maxlength="2000" placeholder="'+(t?'コメントを書く':'どんなことをしたい？')+'"></textarea></label><label>'+icons[9]+' 画像を添付（任意・縮小して送信）<input type="file" accept="image/*" name="pic"></label><div id="preview"></div>'+
 (t&&role==='hiro'?'<label>制作状況<select name="status"><option value="">変更しない</option>'+['相談中','制作中','素材待ち','保留','完了'].map(x=>'<option>'+x+'</option>').join('')+'</select></label>':'')+
 '<div class="warning" id="issue" role="alert"></div><button class="primary" type="submit">'+icons[6]+' '+(demo?'お試しで':'')+(t?'返信・更新する':role==='hiro'?'提案を送る':'要望を送る')+'</button></form>'
}
function render(keep=false){
 const prev=el('form'),all=topics(),unread=all.filter(t=>t.unread),t=all.find(x=>x.uid===current)
 const mount=el('div'),main=original(),mine=role==='hiro'?1:2,create=mine===1?'提案する':'要望を送る'
 if(main)main.hidden=open
 if(!open){
  mount.innerHTML='<div class="bar">'+btn('back',role==='hiro'?'しぃちゃんの制作BOX '+badge(unread.length):icons[5]+' ホームに戻る','launch')+'<div id="err"></div></div>';return
 }
 const count=i=>unread.filter(x=>x.uid!==current&&x.author===(i===1?'hiro':'shii')).length
 let content=''
 if(t){
  content='<h2>'+esc(t.title)+'</h2><span class="tag">'+esc(t.category)+' ・ '+esc(t.status)+'</span>'+t.messages.map(m=>'<div class="card '+(m.author===role?'mine':'other')+'"><div class="split"><b>'+who[m.author]+'</b><time>'+date(m.created)+'</time></div>'+(m.status?'<small>制作状況　'+esc(m.status)+'</small>':'')+'<p>'+esc(m.body)+'</p>'+(m.image?btn('photo:'+m.uid,'添付画像を見る','soft'):'')+'</div>').join('')+
 (role==='shii'&&t.author==='hiro'?'<div class="row wrap">'+['やりたい！','相談したい','いったん保留'].map(x=>btn('quick:'+x,x,'soft compact')).join('')+'</div>':'')+form(t)
 if(t.unread){const seq=t.last.seq;seen[t.uid]=seq;rpc({op:'read',thread:t.uid,seq}).catch(()=>{seen[t.uid]=0;warn('既読を保存できませんでした。')})}
 }else if(compose)content='<h2>新しい'+names[mine]+'</h2>'+form()
 else if(tab===0){
 content='<div class="hero"><img src="'+base+'studio.svg" alt=""><b>SHII × HIRO</b><h1>しぃちゃんの<br>制作BOX</h1><p>未読 '+unread.length+' 件　・　制作中 '+all.filter(x=>x.status==='制作中').length+' 件</p></div><div class="tiles">'+btn('new',icons[mine]+create+'<small>'+who[role==='hiro'?'shii':'hiro']+'へ</small>','')+btn('tab:3',icons[3]+(role==='hiro'?'素材の受取箱':'素材を送る')+'<small>'+(role==='hiro'?'素材の確認・保存':'台本・素材リスト')+'</small>','')+'</div><h2>最近のやりとり</h2>'+all.slice(0,4).map(entry).join('')
 if(!all.length)content+='<div class="empty">まだやりとりはありません。<br>最初の'+names[mine]+'を送ってみよう。</div>'
 }else if(tab===3){
 content='<h2>素材BOX</h2><div class="card">お試しでは実際の台本や素材は表示されません。専用リンクを開くと、いつもの'+(role==='hiro'?'受取画面':'台本・素材リストと送信画面')+'を使えます。</div>'
 }else{
 let list=tab===4?all.filter(x=>!filter||x.status===filter):all.filter(x=>x.author===(tab===1?'hiro':'shii'))
 content='<h2>'+names[tab]+'</h2>'+(tab===mine?btn('new',icons[8]+create,'primary'):'')+(tab===4?'<div class="row wrap">'+['','相談中','制作中','素材待ち','保留','完了'].map(x=>btn('filter:'+x,x||'すべて','compact '+(filter===x?'soft':''))).join('')+'</div>':'')+(list.map(entry).join('')||'<div class="empty">該当する項目はありません。</div>')
 }
 mount.innerHTML='<section><main>'+(demo?'<div class="demo">お試し版・相手には届きません '+btn('switch',(role==='hiro'?'しぃちゃん':'ヒロさん')+'側へ')+'</div>':'')+'<header><div>'+(current||compose?btn('back',icons[5]+'戻る'):'<img alt="" src="'+base+'studio.svg"> 素材BOX')+'</div><small>'+who[role]+' 用 '+(demo?'':btn('refresh',icons[7]))+'</small></header><div id="err" class="warning" role="alert">'+esc(error)+'</div>'+content+'<nav>'+names.map((n,i)=>btn('tab:'+i,icons[i]+n+badge(i===1||i===2?count(i):0),i===tab?'on':'')).join('')+'</nav></main></section>'
 if(keep&&prev&&el('form'))el('form').replaceWith(prev)
}
root.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-do]');if(!b||sending)return
 const [a,v]=b.dataset.do.split(':')
 if(a==='refresh'){b.disabled=true;await refresh();b.disabled=false;return}
 if(a==='quick'){el('textarea').value=v;el('textarea').focus();return}
 if(a==='photo'){
 try{const img=document.createElement('img');img.className='photo';img.alt='添付画像';img.src=(await rpc({op:'photo',uid:v})).photo;img.onerror=()=>img.replaceWith('画像を開けませんでした');b.replaceWith(img)}catch{warn('画像を読み込めませんでした。')}return
 }
 if(el('form')&&(el('textarea').value||el('input[name=title]')?.value||photo)&&!confirm('書きかけの内容を破棄しますか？'))return
 current='';compose=false;open=true;photo='';draft=uid();filter=''
 if(a==='switch'&&demo){role=role==='shii'?'hiro':'shii';seen={};tab=0}
 if(a==='show')current=v
 if(a==='new'){tab=role==='hiro'?1:2;compose=true}
 if(a==='filter')filter=v
 if(a==='tab'){tab=Number(v);if(tab===3&&!demo){open=false;tab=0}}
 render();window.scrollTo(0,0)
})
root.addEventListener('change',async e=>{
 const input=e.target;if(input.name!=='pic')return
 const f=input.files[0],form=input.form,preview=el('#preview')
 photo='';preview.textContent='';el('#issue').textContent=''
 if(!f)return
 const submit=form.querySelector('[type=submit]');submit.disabled=true;input.disabled=true
 const url=URL.createObjectURL(f)
 try{
 const img=new Image();img.src=url;await img.decode()
 const canvas=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
 let data=canvas.toDataURL('image/jpeg',.8)
 if(data.length>510000)data=canvas.toDataURL('image/jpeg',.48)
 if(data.length>510000)throw Error()
 if(form!==el('form'))return
 photo=data;preview.innerHTML='<img class="photo" alt="添付予定" src="'+data+'">'
 }catch{input.value='';preview.textContent='画像を開けません。小さめのJPEGまたはPNGを選んでください。'}
 finally{URL.revokeObjectURL(url);submit.disabled=false;input.disabled=false}
})
root.addEventListener('submit',async e=>{
 e.preventDefault();if(sending)return
 const f=e.target,d=new FormData(f),button=f.querySelector('[type=submit]'),p={op:'post',uid:draft,thread:current||draft,title:String(d.get('title')||'').trim(),category:d.get('category')||'',body:String(d.get('body')).trim(),status:d.get('status')||'',photo}
 if(!current&&!p.title||current&&!p.body&&!p.status&&!photo){el('#issue').textContent=current?'返信内容か制作状況を入力してください。':'件名を入力してください。';return}
 sending=true;button.disabled=true
 try{
 await rpc(p);current=p.thread;compose=false;draft=uid();photo='';f.remove();sending=false
 while(syncing)await new Promise(resolve=>setTimeout(resolve,100))
 await refresh();render();window.scrollTo(0,document.body.scrollHeight)
 }catch(ex){el('#issue').textContent=ex.message+'　通信を確認して再送してください。'}
 finally{sending=false;button.disabled=false}
})
})()
