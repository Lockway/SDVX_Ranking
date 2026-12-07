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
      cell(tr,fmt(r.rank));cell(tr,r.id);
      const name=cell(tr,'');
      const profile=document.createElement('a');
      profile.className='profile-link';
      profile.href=`https://p.eagate.573.jp/game/sdvx/vii/playdata/rival/profile.html?rival_id=${encodeURIComponent(r.id)}`;
      profile.target='_blank';
      profile.rel='noopener noreferrer';
      profile.textContent=r.name;
      profile.setAttribute('aria-label',`${r.name} (${r.id}) — Open profile in a new tab`);
      name.append(profile);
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
const tooltip=document.createElement('div');
tooltip.id='chart-tooltip';tooltip.role='tooltip';tooltip.hidden=true;
document.body.append(tooltip);
function hideTooltip(){tooltip.hidden=true;}
function showTooltip(row,event){
  if(!$('distribution-table').classList.contains('chart-mode'))return;
  const target=event?.target.closest('.tier-emblem')??row;
  tooltip.textContent=target.dataset.chartLabel;tooltip.hidden=false;
  const rect=row.getBoundingClientRect();
  const x=event?.clientX??rect.left+rect.width/2;
  const y=event?.clientY??rect.top+rect.height/2;
  const box=tooltip.getBoundingClientRect();
  tooltip.style.left=`${Math.max(8,Math.min(x+12,innerWidth-box.width-8))}px`;
  tooltip.style.top=`${Math.max(8,y+14+box.height>innerHeight-8?y-box.height-12:y+14)}px`;
}
function alignChart(){
  const row=$('tiers').firstElementChild;
  if(!row)return;
  const count=row.querySelector('.tier-count');
  const start=count.getBoundingClientRect().left-row.getBoundingClientRect().left;
  $('distribution-table').style.setProperty('--bar-start',`${start+12}px`);
}
function distribution(){
  const descending=[...meta.tiers].reverse();
  const maximum=Math.max(1,...meta.tiers.map(t=>t.count));
  for(let i=0;i<descending.length;i++){
    const t=descending[i],tr=document.createElement('tr');
    tr.dataset.chartLabel=`${t.name} · ${fmt(t.count)} players`;
    if(i%4===0){
      tr.className='tier-group-start';
      const emblem=cell(tr,'');emblem.className='tier-emblem';emblem.rowSpan=4;
      const img=document.createElement('img');img.src=`./img/${t.icon}`;
      img.alt=t.name.replace(/ \d+$/,'');img.loading='lazy';img.width=144;img.height=144;
      const total=descending.slice(i,i+4).reduce((sum,tier)=>sum+tier.count,0);
      emblem.dataset.chartLabel=`${img.alt} · ${fmt(total)} players`;
      emblem.addEventListener('pointerenter',event=>showTooltip(emblem,event));
      emblem.append(img);
    }
    const name=cell(tr,t.name);name.className='tier-label';name.style.color=t.color;
    name.dataset.range=`${(t.min/1000).toFixed(3)}–${((t.max-1)/1000).toFixed(3)}`;
    name.title=name.dataset.range;
    const count=cell(tr,'');count.className='tier-count';
    const value=document.createElement('span');value.className='table-value';value.textContent=fmt(t.count);count.append(value);
    const layer=document.createElement('button');layer.type='button';layer.className='chart-bar-layer';
    layer.setAttribute('aria-label',tr.dataset.chartLabel);
    const track=document.createElement('span');track.className='bar-track';
    const bar=document.createElement('span');bar.className='bar';bar.style.width=`${t.count/maximum*100}%`;bar.style.background=t.color;
    const chartCount=document.createElement('span');chartCount.className='bar-count';chartCount.textContent=fmt(t.count);
    track.append(bar);layer.append(track,chartCount);count.append(layer);
    cell(tr,fmt(t.cumulative)).className='table-stat';
    cell(tr,meta.total?`${(t.cumulative/meta.total*100).toFixed(2)}%`:'0.00%').className='table-stat';
    tr.addEventListener('pointerenter',event=>showTooltip(tr,event));
    tr.addEventListener('pointermove',event=>showTooltip(tr,event));
    tr.addEventListener('pointerleave',hideTooltip);
    layer.addEventListener('focus',()=>showTooltip(tr));
    layer.addEventListener('blur',hideTooltip);
    $('tiers').append(tr);
  }
  alignChart();
  new ResizeObserver(()=>{alignChart();hideTooltip();}).observe($('distribution-table'));
}
for(const id of ['numbers','bars'])$(id).addEventListener('click',()=>{
  const numeric=id==='numbers',table=$('distribution-table');
  const wasChart=table.classList.contains('chart-mode');
  hideTooltip();
  $('numbers').setAttribute('aria-pressed',numeric);$('bars').setAttribute('aria-pressed',!numeric);
  table.classList.toggle('chart-mode',!numeric);
  table.querySelector('.chart-heading').setAttribute('aria-hidden',numeric);
  for(const stat of table.querySelectorAll('.table-stat'))stat.setAttribute('aria-hidden',!numeric);
  for(const name of table.querySelectorAll('.tier-label')){
    if(numeric)name.title=name.dataset.range;else name.removeAttribute('title');
  }
  alignChart();
  if(!numeric&&!wasChart&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const bar of table.querySelectorAll('.bar'))bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:450,easing:'ease-out'});
  }
});
window.addEventListener('scroll',hideTooltip,true);
window.addEventListener('resize',hideTooltip);
document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTooltip();});
try{meta=await json('./meta.json');$('total').textContent=fmt(meta.total);$('updated').textContent=`Last update ${meta.date}`;distribution();$('search-form').addEventListener('submit',search);$('reset').addEventListener('click',()=>{$('query').value='';search();});await render();}catch(e){$('status').textContent=e.message;}
