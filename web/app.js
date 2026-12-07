const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
let meta, page = 0, matches = null, query = '', generation = 0;
const pages = new Map();
async function json(url) {const res = await fetch(url); if (!res.ok) throw Error('Unable to load data. Please try again.'); return res.json();}
function bucket(key) {let h=2166136261;for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619);return(h>>>0)%256;}
async function getPage(n) {if(pages.has(n))return pages.get(n);const data=await json(`./ranking/${n}.json`);pages.set(n,data);if(pages.size>24)pages.delete(pages.keys().next().value);return data;}
function cell(row,text){const td=document.createElement('td');td.textContent=text;row.append(td);return td;}
function pager(total) {
  const count=Math.ceil(total/100);$('pagination').replaceChildren();if(count<2)return;
  const add=(label,n,disabled=false)=>{const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.type='button';if(n===page&&/^\d+$/.test(label))b.setAttribute('aria-current','page');b.addEventListener('click',()=>{page=n;render();});$('pagination').append(b);};
  add('«',0,page===0);add('‹',page-1,page===0);
  for(let n=Math.max(0,Math.min(page-2,count-5));n<Math.min(count,Math.max(5,page+3));n++)add(String(n+1),n);
  add('›',page+1,page===count-1);add('»',count-1,page===count-1);
}
async function render() {
  const token=++generation;const total=matches===null?meta.total:matches.length;
  $('status').textContent='Loading…';$('rows').replaceChildren();$('pagination').replaceChildren();$('empty').hidden=true;
  try {
    let rows=[];
    if(matches===null){if(total)rows=await getPage(page);}else{
      rows=matches.slice(page*100,page*100+100);
    }
    if(token!==generation)return;
    const fragment=document.createDocumentFragment();
    for(const r of rows){
      const tr=document.createElement('tr');
      if(r.rank<=3)tr.className='podium';
      cell(tr,fmt(r.rank));cell(tr,r.id);cell(tr,r.name);
      const volforce=cell(tr,(r.vf/1000).toFixed(3));
      const tier=meta.tiers.find(t=>r.vf>=t.min&&r.vf<t.max);
      if(tier)volforce.style.color=tier.color;
      fragment.append(tr);
    }
    $('rows').replaceChildren(fragment);$('empty').hidden=total!==0;
    $('status').textContent=`${query ? `“${query}”` : 'All players'} · ${fmt(total)} results${total?` · ${fmt(page*100+1)}–${fmt(Math.min((page+1)*100,total))}`:''}`;pager(total);
  }catch(e){if(token===generation)$('status').textContent=e.message;}
}
async function search(event){event?.preventDefault();const token=++generation;query=$('query').value.trim().toUpperCase();page=0;matches=null;$('pagination').replaceChildren();$('rows').replaceChildren();$('empty').hidden=true;
  if(query){$('status').textContent='Searching…';try{const key=`e:${query}`;const shard=await json(`./search/${bucket(key)}.json`);if(token!==generation)return;matches=shard[key]??[];}catch(e){if(token===generation)$('status').textContent=e.message;return;}}
  if(token===generation)render();
}
function distribution(){
  const descending = [...meta.tiers].reverse();
  for(let i = 0; i < descending.length; i++){
    const t = descending[i], tr = document.createElement('tr');
    if(i % 4 === 0){
      tr.className = 'tier-group-start';
      const emblem = cell(tr, '');
      emblem.className = 'tier-emblem';
      emblem.rowSpan = 4;
      const img = document.createElement('img');
      img.src = `./img/${t.icon}`;
      img.alt = t.name.replace(/ \d+$/, '');
      img.loading = 'lazy';
      img.width = 144;
      img.height = 144;
      emblem.append(img);
    }
    const name = cell(tr, t.name);
    name.className = 'tier-label';
    name.style.color = t.color;
    name.title = `${(t.min/1000).toFixed(3)}–${((t.max-1)/1000).toFixed(3)}`;
    cell(tr,fmt(t.count));cell(tr,fmt(t.cumulative));cell(tr,meta.total?`${(t.cumulative/meta.total*100).toFixed(2)}%`:'0.00%');$('tiers').append(tr);
  }
  const maximum=Math.max(1,...meta.tiers.map(t=>t.count));
  let groupRows;
  for(let i=0;i<descending.length;i++){
    const t=descending[i];
    if(i%4===0){
      const group=document.createElement('div');group.className='chart-tier-group';
      const img=document.createElement('img');
      img.className='chart-emblem';
      img.src=`./img/${t.icon}`;
      img.alt=t.name.replace(/ \d+$/, '');
      img.loading='lazy';
      img.width=144;
      img.height=144;
      groupRows=document.createElement('div');groupRows.className='chart-tier-rows';
      group.append(img,groupRows);
      $('chart').append(group);
    }
    const b=document.createElement('button');
    b.type='button';
    b.className='bar-row';
    const label=`${t.name} · ${(t.min/1000).toFixed(3)}–${((t.max-1)/1000).toFixed(3)} · ${fmt(t.count)} players`;
    b.title=label;
    b.setAttribute('aria-label',label);
    const name=document.createElement('span');name.className='bar-label';name.textContent=t.name;name.style.color=t.color;
    const track=document.createElement('span');track.className='bar-track';
    const bar=document.createElement('span');bar.className='bar';bar.style.width=`${t.count/maximum*100}%`;bar.style.background=t.color;
    track.append(bar);
    const count=document.createElement('span');count.className='bar-count';count.textContent=fmt(t.count);
    b.append(name,track,count);
    b.addEventListener('click',()=>{$('chart-detail').textContent=label;});
    b.addEventListener('focus',()=>{$('chart-detail').textContent=label;});
    groupRows.append(b);
  }
}
for(const id of ['numbers','bars'])$(id).addEventListener('click',()=>{const numeric=id==='numbers';$('numbers').setAttribute('aria-pressed',numeric);$('bars').setAttribute('aria-pressed',!numeric);$('distribution-table').hidden=!numeric;$('chart-view').hidden=numeric;});
try{meta=await json('./meta.json');$('total').textContent=fmt(meta.total);$('updated').textContent=`Last update ${meta.date}`;distribution();$('search-form').addEventListener('submit',search);$('reset').addEventListener('click',()=>{$('query').value='';search();});await render();}catch(e){$('status').textContent=e.message;}
