const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString('en-US');
let meta, page = 0, matches = null, query = '', generation = 0;
const pages = new Map();
async function json(url) {
  const res = meta?.version
    ? await fetch(`${url}?v=${encodeURIComponent(meta.version)}`)
    : await fetch(url, {cache:'no-cache'});
  if (!res.ok) throw Error('Unable to load data. Please try again.');
  return res.json();
}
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
      const team=cell(tr,'');
      team.className='team-logo';
      if(r.team){
        const logo=document.createElement('img');
        logo.src=`./img/bpl/${r.team}.png`;
        logo.alt=`BPL team: ${r.team}`;
        logo.loading='lazy';
        team.append(logo);
      }
      const volforce=cell(tr,(r.vf/1000).toFixed(3).padStart(6,'0'));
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
const layout=document.querySelector('.layout');
const viewButtons=document.querySelectorAll('.mobile-nav button');
const scrollPositions=new Map();
for(const button of viewButtons){
  button.addEventListener('click',()=>{
    const view=button.getAttribute('aria-controls');
    if(layout.dataset.view===view)return;
    scrollPositions.set(layout.dataset.view,window.scrollY);
    layout.dataset.view=view;
    for(const item of viewButtons)item.setAttribute('aria-pressed',item===button);
    window.scrollTo(0,scrollPositions.get(view)??0);
  });
}
function alignChart(){
  const row=$('tiers').firstElementChild;
  if(!row||!row.getClientRects().length)return;
  const count=row.querySelector('.tier-count');
  const start=count.getBoundingClientRect().left-row.getBoundingClientRect().left;
  const padding=parseFloat(getComputedStyle(count).paddingLeft);
  $('distribution-table').style.setProperty('--bar-start',`${start+padding}px`);
}
function distribution(){
  const descending=[...meta.tiers].reverse();
  const filter=$('exclude-sienna');
  const rows=[];
  for(let i=0;i<descending.length;i++){
    const t=descending[i],tr=document.createElement('tr');
    if(i%4===0){
      tr.className='tier-group-start';
      const emblem=cell(tr,'');emblem.className='tier-emblem';emblem.rowSpan=4;
      const img=document.createElement('img');img.src=`./img/volforce/${t.icon}`;
      img.alt=t.name.replace(/ \d+$/,'');img.loading='lazy';img.width=144;img.height=144;
      emblem.append(img);
    }
    const name=cell(tr,t.name);name.className='tier-label';name.style.color=t.color;
    const count=cell(tr,'');count.className='tier-count';
    const value=document.createElement('span');value.className='table-value';value.textContent=fmt(t.count);count.append(value);
    const layer=document.createElement('span');layer.className='chart-bar-layer';
    layer.setAttribute('role','img');
    layer.setAttribute('aria-label',`${t.name} · ${fmt(t.count)} players`);
    const track=document.createElement('span');track.className='bar-track';
    const bar=document.createElement('span');bar.className='bar';bar.style.background=t.color;
    const chartCount=document.createElement('span');chartCount.className='bar-count';chartCount.textContent=fmt(t.count);
    track.append(bar);layer.append(track,chartCount);count.append(layer);
    cell(tr,fmt(t.cumulative)).className='table-stat';
    const percent=cell(tr,'');percent.className='table-stat';
    rows.push({t,tr,bar,percent});
    $('tiers').append(tr);
  }
  function updateDistribution(){
    let total=0,maximum=1;
    for(const {t,tr} of rows){
      tr.hidden=filter.checked&&t.name.startsWith('Sienna ');
      if(tr.hidden)continue;
      total+=t.count;
      maximum=Math.max(maximum,t.count);
    }
    // Sienna is the lowest tier, so higher tiers keep their cumulative counts.
    for(const {t,tr,bar,percent} of rows){
      if(tr.hidden)continue;
      percent.textContent=total?`${(t.cumulative/total*100).toFixed(2)}%`:'0.00%';
      bar.style.width=`${t.count/maximum*100}%`;
    }
    alignChart();
  }
  filter.addEventListener('change',updateDistribution);
  updateDistribution();
  new ResizeObserver(alignChart).observe($('distribution-table'));
}
for(const id of ['numbers','bars'])$(id).addEventListener('click',()=>{
  const numeric=id==='numbers',table=$('distribution-table');
  const wasChart=table.classList.contains('chart-mode');
  $('numbers').setAttribute('aria-pressed',numeric);$('bars').setAttribute('aria-pressed',!numeric);
  table.classList.toggle('chart-mode',!numeric);
  table.querySelector('.chart-heading').setAttribute('aria-hidden',numeric);
  for(const stat of table.querySelectorAll('.table-stat'))stat.setAttribute('aria-hidden',!numeric);
  alignChart();
  if(!numeric&&!wasChart&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const bar of table.querySelectorAll('.bar'))bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:450,easing:'ease-out'});
  }
});
try{meta=await json('./meta.json');$('total').textContent=fmt(meta.total);$('updated').textContent=`Last update ${meta.date}`;distribution();$('search-form').addEventListener('submit',search);$('reset').addEventListener('click',()=>{$('query').value='';search();});await render();}catch(e){$('status').textContent=e.message;}
