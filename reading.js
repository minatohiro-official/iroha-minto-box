// Only attach to the active sender's form. The uploader owns the form state.
const secret = location.hash.slice(1);
if (/^[a-f0-9]{48}$/.test(secret)) {
  const root = document.getElementById('app');
  const watch = new MutationObserver(mount);
  watch.observe(root, {childList:true,subtree:true});
  mount();
  function mount() {
    const card = root.querySelector('section.card input[type=file]')?.closest('section');
    if (!card) { root.querySelector('.reading')?.remove(); return; }
    if (card.querySelector('.reading')) return;
    const bar = document.createElement('div');
    bar.className = 'reading';
    bar.hidden = true;
    card.prepend(bar);
    setup(bar).catch(() => { bar.hidden = true; });
  }
}

const encoder = new TextEncoder();
async function setup(bar) {
  const raw = await crypto.subtle.digest('SHA-256',encoder.encode('box-reading-v1/'+secret));
  const key = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  const unpack = (bytes,id) => crypto.subtle.decrypt({
    name:'AES-GCM',iv:bytes.slice(0,12),additionalData:encoder.encode(id)
  },key,bytes.slice(12));
  const packed = (await import('./kit/index.js')).default;
  const data = JSON.parse(new TextDecoder().decode(await unpack(
    Uint8Array.from(atob(packed),c=>c.charCodeAt(0)),'info')));
  if (!bar.isConnected || location.hash.slice(1)!==secret) return;
  const tag = (name,cls,text) => {
    const e = document.createElement(name);
    if(cls) e.className=cls;
    if(text) e.textContent=text;
    return e;
  };
  const labels={voice:'収録台本',list:'素材リスト'};
  const icons={voice:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0014 0v-2M12 19v3m-4 0h8"/>',
    list:'<rect x="4" y="4" width="16" height="18" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1" fill="white"/><path d="m7 11 1 1 2-2m3 1h4M7 16l1 1 2-2m3 1h4"/>'};
  const checks = new Set();
  const stateKey = 'box:prep:'+Array.from(new Uint8Array(raw).slice(0,8),b=>b.toString(16).padStart(2,'0')).join('');
  try { for (const id of JSON.parse(localStorage.getItem(stateKey)||'[]')) checks.add(id); } catch {}
  let groupIndex=0;
  for (const id of ['voice','list']) {
    const button=tag('button','read-'+id);
    button.type='button';
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">'+icons[id]+'</svg>';
    const caption=tag('span');
    caption.append(tag('b','',labels[id]),tag('small','',id==='voice'?'まずは8本':'まずは絵1枚'));
    button.append(caption);
    button.onclick=()=>openReader(id);
    bar.append(button);
  }
  bar.hidden=false;

  function openReader(id) {
    const voice=id==='voice',dialog=tag('dialog','read-modal read-'+id);
    dialog.setAttribute('aria-label',labels[id]);
    const top=tag('div','read-head'),close=tag('button','','閉じる');
    close.autofocus=true;
    close.onclick=()=>dialog.close();
    top.append(tag('h2','',labels[id]),close);
    const body=tag('div','read-scroll');
    body.tabIndex=0;
    const bottom=tag('div','read-footer'),pdf=tag('a','','PDFを準備中…');
    const done=tag('button','','素材の送信に戻る');
    done.onclick=()=>dialog.close();
    bottom.append(pdf,done);
    dialog.append(top,body,bottom);
    document.body.append(dialog);
    let url;
    dialog.addEventListener('close',()=>{
      dialog.remove();
      if(url) setTimeout(()=>URL.revokeObjectURL(url),60000);
    },{once:true});
    dialog.showModal();

    function item(parent,key,line,note,num) {
      const row=tag('label','read-item'),box=tag('input'),copy=tag('span');
      box.type='checkbox';
      box.checked=checks.has(key);
      box.onchange=()=>{
        if(box.checked) checks.add(key); else checks.delete(key);
        try {localStorage.setItem(stateKey,JSON.stringify([...checks]));} catch {}
        updateCount();
      };
      if(num)copy.append(tag('strong','',num));
      copy.append(tag('b','',line),tag('small','',note));
      row.append(box,copy);parent.append(row);
    }
    const count=tag('span','read-count');
    function updateCount() {
      const total=voice?data.voices.length:data.items.length;
      const n=[...checks].filter(x=>x.startsWith(id)).length;
      count.textContent=(voice?'収録':'準備')+'済み '+n+' / '+total;
    }
    updateCount();
    const hint=tag('div','read-hint');
    hint.append(count,tag('small','','チェックはこの端末用です'));
    body.append(hint);
    if (voice) {
      body.append(tag('p','','太字だけ読んでね。09以降は余裕があれば！'));
      const how=tag('details');
      how.append(tag('summary','','録り方・まとめ録りのコツ'));
      for(const tip of data.record) how.append(tag('p','',tip));
      body.append(how);
      const group=tag('div','read-group'),rows=tag('div');
      function select(i) {
        groupIndex=i;
        [...group.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
        rows.replaceChildren(tag('h3','',data.groups[i]));
        for (const [num,line,note] of data.voices.slice(i*8,i*8+8)) item(rows,id+num,line,note,num);
        body.scrollTop=0;
      }
      ['01〜08','09〜16','17〜24','25〜32'].forEach((s,i)=>{
        const b=tag('button','',s);b.onclick=()=>select(i);group.append(b);
      });
      body.append(group,rows);select(groupIndex);
    } else {
      body.append(tag('p','','今あるもので大丈夫！ 新しく描いたり、撮り直したりしなくてOKだよ。'));
      data.items.forEach(([line,note],i)=>{
        if(i<2)body.append(tag('h3','',i?'あればうれしいもの':'まずは、この１枚から'));
        item(body,id+i,line,note);
      });
      body.append(tag('h3','','送るときのお願い'),tag('p','',data.instructions));
    }
    async function loadPDF(){
      pdf.textContent='PDFを準備中…';
      pdf.onclick=null;
      pdf.removeAttribute('href');
      try {
        const res=await fetch('./'+data[id].file,{credentials:'omit'});
        if(!res.ok) throw Error();
        const bytes=await unpack(new Uint8Array(await res.arrayBuffer()),id);
        if(!dialog.open)return;
        url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
        pdf.download=data[id].name;
        pdf.href=url;pdf.target='_blank';pdf.rel='noopener noreferrer';
        pdf.textContent='PDFを保存';
      } catch {
        pdf.textContent='PDF再読込';pdf.href='#';
        pdf.onclick=e=>{e.preventDefault();loadPDF();};
      }
    }
    loadPDF();
  }
}
