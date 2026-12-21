{
const CATS={1:'Concrete hot prospects',2:'Concrete offerteaanvraag binnen 3 weken',3:'Opvolging binnen 2 maanden',4:'Contact opnemen (actie Sylvia)',5:'Mogelijke opvolging'};
const CC={1:'#D73027',2:'#FC8D59',3:'#FEE090',4:'#91BFDB',5:'#4575B4'};
const CTXT={1:'#FFFFFF',2:'#262626',3:'#262626',4:'#262626',5:'#FFFFFF'};
let D=[],view=[],cur=-1;
const $=i=>document.getElementById(i);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nb=t=>'<span class="nb">'+(t||'Niet bekend')+'</span>';
const val=v=>v?esc(v):nb();
const webUrl=w=>{if(!w)return '';const u=/^https?:\/\//i.test(w)?w:'https://'+w;return /^https:\/\/[\w.-]+\.[a-z]{2,}/i.test(u)?u:''};
const webLink=w=>{const u=webUrl(w);return u?'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(w.replace(/^https?:\/\//,''))+'</a>':val(w)};
const hrefOk=u=>/^https:\/\//i.test(u);
const keyOf=o=>'lead-'+o.nr;
const imgOk=p=>/^(blob:|img\/\d+[LF]\.jpg$)/.test(p||'');
const initials=s=>s.replace(/[^\p{L}\s&]/gu,' ').split(/\s+/).filter(w=>w.length>1&&!/^(gmbh|kg|gbr|und|the|hotel|restaurant|cafe|café)$/i.test(w)).slice(0,2).map(w=>w[0].toUpperCase()).join('')||s.slice(0,2).toUpperCase();
const logoHtml=(o,cls)=>imgOk(o.logo)?'<div class="'+(cls||'lg')+'"><img src="'+o.logo+'" alt="Logo '+esc(o.bedrijf)+'"></div>':'<div class="mono" style="background:'+CC[o.cat]+';color:'+CTXT[o.cat]+'" aria-hidden="true">'+esc(initials(o.bedrijf))+'</div>';
const isLate=s=>/te laat|Nabellen/.test(s||'');

function opts(sel,vals){$(sel).insertAdjacentHTML('beforeend',vals.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join(''))}

/* ---------- kaart (Leaflet) ---------- */
const TILES={
  'Satelliet met namen':()=>L.layerGroup([L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Beelden &copy; Esri'}),L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19})]),
  'Hoogtekaart':()=>L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',{maxZoom:17,attribution:'&copy; OpenStreetMap, SRTM, &copy; OpenTopoMap (CC-BY-SA)'})
};
let MAP=null,PINS=null,BASE='Hoogtekaart',fitted=false;
try{const s=localStorage.getItem('blomKaartlaag2');if(s&&TILES[s])BASE=s}catch(e){}
function tipHtml(o){
  const S=o.score||{},Pv=o.opv||{},V=o.verr||{};
  const lg=imgOk(o.logo)?'<img src="'+o.logo+'" alt="">':logoHtml(o);
  const ph=imgOk(o.foto)?'<div class="ph" style="background-image:url('+o.foto+')"><div class="tl">'+lg+'</div></div>':(imgOk(o.logo)?'<div class="ph" style="height:58px;background:#F8F8F8"><div class="tl">'+lg+'</div></div>':'');
  return '<div class="tipc">'+ph+'<div class="bd'+(ph?'':' nf')+'"><div class="nm">'+esc(o.bedrijf)+'</div><div class="mt">'+esc([o.geo?.plaats,o.land,o.type].filter(Boolean).join(' · '))+'</div>'+
    '<div class="rw"><span class="dot" style="background:'+CC[o.cat]+'"></span><span>Categorie '+o.cat+'</span>'+'<span class="pill'+(/laat|geen/.test(leadSt(o))?' al':'')+'">'+ST[leadSt(o)]+'</span></div>'+
    (lead(o).open[0]?'<div class="mt" style="margin-top:6px"><b>'+esc(lead(o).open[0].tekst)+'</b><br>'+esc(lead(o).open[0].wie)+' · '+fmtD(lead(o).open[0].datum)+'</div>':'')+
    '<div class="mt" style="margin-top:6px">'+esc(V.beslisser?'Beslisser: '+V.beslisser:(o.contact?'Contact: '+o.contact:''))+'</div>'+
    '<div class="hint">Klik voor de pagina\'s van deze relatie</div></div></div>';
}
function initMap(){
  MAP=L.map('lmap',{zoomControl:false,worldCopyJump:true}).setView([47.9,12.3],7);
  const layers={};Object.keys(TILES).forEach(k=>layers[k]=TILES[k]());
  layers[BASE].addTo(MAP);
  L.control.layers(layers,null,{position:'topright',collapsed:false}).addTo(MAP);
  L.control.zoom({position:'bottomright'}).addTo(MAP);
  L.control.scale({imperial:false,position:'bottomright'}).addTo(MAP);
  /* venstertje bij een stip altijd binnen de kaart houden: opzij schuiven, en onder de stip zetten als er boven geen ruimte is */
  MAP.on('tooltipopen',e=>{const el=e.tooltip.getElement();if(!el)return;el.style.marginLeft=el.style.marginTop='';el.classList.remove('shifted','compact');
    const c=MAP.getContainer().getBoundingClientRect(),p=6;let r=el.getBoundingClientRect(),dx=0,dy=0;
    if(r.height>c.height-2*p){el.classList.add('compact');e.tooltip.update();r=el.getBoundingClientRect()}
    if(r.left<c.left+p)dx=c.left+p-r.left;else if(r.right>c.right-p)dx=c.right-p-r.right;
    if(r.top<c.top+p){dy=r.height+22;if(r.bottom+dy>c.bottom-p)dy=Math.max(c.top+p-r.top,c.bottom-p-r.bottom)}
    if(dx||dy){el.style.marginLeft=dx+'px';el.style.marginTop=dy+'px';el.classList.add('shifted')}});
  MAP.on('baselayerchange',e=>{try{localStorage.setItem('blomKaartlaag2',e.name)}catch(x){}});
  PINS=L.featureGroup().addTo(MAP);
  $('zhome').addEventListener('click',()=>fitPins());
}
function fitPins(){
  const ll=PINS.getLayers().map(m=>m.getLatLng()).filter(p=>p.lat>45.5&&p.lat<51);
  if(ll.length)MAP.fitBounds(L.latLngBounds(ll),{paddingTopLeft:[260,20],paddingBottomRight:[20,20],maxZoom:14});
}
function drawOverview(list){
  if(!MAP)initMap();
  PINS.clearLayers();
  list.filter(o=>o.geo).forEach(o=>{
    const m=L.circleMarker([o.geo.lat,o.geo.lon],{radius:o.cat<=2?9:7.5,color:'#FFFFFF',weight:2,fillColor:CC[o.cat],fillOpacity:1});
    m.bindTooltip(tipHtml(o),{direction:'top',offset:[0,-10],className:'tipwrap',opacity:1});
    m.on('click',()=>{location.hash=keyOf(o)});
    PINS.addLayer(m);
  });
  if(!fitted&&!$('mapbox').hidden&&!$('topband').hidden){fitted=true;fitPins()}
  const none=list.length-list.filter(o=>o.geo).length;
  $('mapcap').textContent=list.filter(o=>o.geo).length+' op de kaart'+(none?' · zonder plaats: '+none:'');
}
const MINIS=[];
function miniMap(o){
  if(!o.geo)return '<div class="ph">Geen plaats bekend om op de kaart te zetten</div>';
  return '<div class="mini" data-lat="'+o.geo.lat+'" data-lon="'+o.geo.lon+'" data-z="'+(o.geo.nauw==='Adres'||o.geo.nauw==='adres'?12:10)+'" data-c="'+CC[o.cat]+'"></div><span class="minicap">'+esc(o.geo.plaats||'')+(o.geo.nauw==='Adres'||o.geo.nauw==='adres'?' · op adres':' · op plaats')+'</span>';
}
function initMinis(root){
  root.querySelectorAll('.mini:not(.leaflet-container)').forEach(el=>{
    const ll=[+el.dataset.lat,+el.dataset.lon];
    const m=L.map(el,{zoomControl:false,attributionControl:true,dragging:true,scrollWheelZoom:false,doubleClickZoom:true,boxZoom:false,keyboard:false}).setView(ll,+el.dataset.z);
    m.attributionControl.setPrefix(false);
    TILES['Hoogtekaart']().addTo(m);
    L.circleMarker(ll,{radius:9,color:'#FFFFFF',weight:3,fillColor:el.dataset.c,fillOpacity:1}).addTo(m);
    MINIS.push(m);
  });
}
function clearMinis(){while(MINIS.length)MINIS.pop().remove()}

/* ---------- acties en logboek ---------- */
/* Alles wat gebruikers vastleggen staat los van het Excel, als een reeks gebeurtenissen die alleen groeit:
   actie (gepland), wijziging, afgerond, afgesloten en losse notities. De stand van zaken wordt daaruit afgeleid in build().
   LogStore is de enige plek die de opslag kent: nu de browser (localStorage), later een gedeelde database met dezelfde functies all() en add(). */
const BEURS='2026-11-07'; /* eerste beursdag: wat daarvoor gebeurde staat in de tijdlijn onder het beursgesprek */
/* Online Collectie: stand uit de gebruikersexport (tabblad Online collectie). login is tekst 'JJJJ-MM-DD UU:MM', lokale tijd. */
const ocD=t=>{const m=/^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)/.exec(t||'');return m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]):null};
const ocLast=o=>(o.oc?.users||[]).filter(u=>u.ingelogd&&u.login).sort((a,b)=>b.login.localeCompare(a.login))[0]||null;
const ocSt=o=>!o.oc||o.oc.account==='Onbekend'?'onbekend':o.oc.account!=='Ja'?'geen':ocLast(o)?'ingelogd':'nooit';
const OCT={ingelogd:'Ingelogd',nooit:'Account, nooit ingelogd',geen:'Geen account',onbekend:'Onbekend (geen mailadres)'};
const ocWhen=t=>{const d=ocD(t);return d?fmtD(dkey(d))+' '+two(d.getHours())+':'+two(d.getMinutes()):''};
const ocLine=o=>{const k=ocSt(o),u=ocLast(o);return '<span class="sub oc oc-'+k+'"><i aria-hidden="true"></i><span>Online Collectie: '+(k==='ingelogd'?'<b>ingelogd</b>, laatst '+ocWhen(u.login):k==='nooit'?'account, <b>nooit ingelogd</b>':k==='geen'?'geen account':'onbekend')+'</span></span>'};
const rgCell=o=>{const V=o.verr||{};if(!V.rg_datum)return '';const jaar=(/\b(19|20)\d\d\b/.exec(V.reno||'')||[''])[0];
  return [V.groep?'<span class="rgg">'+esc(V.groep.replace(/^Groep: /,''))+'</span>'+(V.groep_n?'<span class="sub">groep van '+esc(V.groep_n)+' hotels</span>':/^Groep/.test(V.groep)?'<span class="sub">groep</span>':''):'',V.reno?'<span class="sub">renovatie '+esc(jaar||'bekend')+'</span>':'',V.plannen?'<span class="sub rgp">plannen aangekondigd</span>':''].join('')};
const offCell=o=>{const e=lead(o).ev.find(x=>x.soort==='gebeurd'&&/^Offerte/.test(x.titel||'')),P=o.opv||{};
  return e?'<b>'+fmtD(e.dag)+'</b><span class="sub">verstuurd</span>':P.offerte==='Ja'?'<b>'+(P.offertedatum?esc(P.offertedatum):'Ja')+'</b><span class="sub">verstuurd</span>':''};
const rgLine=o=>{const V=o.verr||{};if(!V.rg_datum)return '';const jaar=(/\b(19|20)\d\d\b/.exec(V.reno||'')||[''])[0];
  const d=[V.groep?esc(V.groep)+(V.groep_n?' ('+esc(V.groep_n)+' hotels)':''):'',V.reno?'renovatie '+esc(jaar||'bekend'):'',V.plannen?'<b>plannen aangekondigd</b>':''].filter(Boolean);
  return d.length?'<span class="sub rg">'+d.join(' · ')+' '+wm+'</span>':''};
/* ---------- inschatting: wanneer, omvang, bedrijfsgrootte ---------- */
const KLASSE=['Heel project','Groot','Middel','Klein','Onbekend'];
const klRank=o=>{const k=KLASSE.indexOf(o.ins?.klasse||'Onbekend');return k<0?4:k};
const vanafKey=o=>/^\d{4}-\d\d$/.test(o.ins?.vanaf||'')?o.ins.vanaf:'9999-99';
const maanden=o=>{const v=vanafKey(o);if(v==='9999-99')return null;const t=new Date();return (+v.slice(0,4)-t.getFullYear())*12+(+v.slice(5,7)-1-t.getMonth())};
const overTxt=o=>{const m=maanden(o);return m==null?'':m<=0?'nu':m===1?'over 1 maand':m<12?'over '+m+' maanden':'over '+(m/12).toFixed(m%12?1:0).replace('.',',')+' jaar'};
const uitBeurs=b=>!b||/^beurs$/i.test(b.trim());
const insSort=(a,b)=>vanafKey(a).localeCompare(vanafKey(b))||klRank(a)-klRank(b)||(b.ins?.maat||0)-(a.ins?.maat||0);
const wanneerCell=o=>{const i=o.ins;if(!i||!i.wanneer)return '<span class="sub">onbekend</span>';return '<b>'+esc(i.wanneer)+'</b>'+(uitBeurs(i.bronW)?'':' '+wm)+(overTxt(o)?'<span class="sub">'+overTxt(o)+'</span>':'')};
const omvangCell=o=>{const i=o.ins;if(!i)return '';const k=i.klasse||'Onbekend';return (k!=='Onbekend'?'<b class="okl">'+esc(k)+'</b>'+(uitBeurs(i.bronO)?'':' '+wm):'')+(i.omvang?'<span class="sub'+(k==='Onbekend'?' onb':'')+'">'+esc(i.omvang.length>70?i.omvang.slice(0,68)+' …':i.omvang)+'</span>':'')};
const insLink=b=>!b?'':uitBeurs(b)?'<span class="sub ibron">Bron: beurs</span>':'<span class="sub ibron">Bron: '+b.split('|').map(x=>x.trim()).filter(Boolean).map(u=>/^https?:/.test(u)?'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(u.replace(/^https?:\/\/(www\.)?/,'').split('/')[0])+'</a>':esc(u)).join(' · ')+'</span>';
const insBlok=o=>{const i=o.ins,kv=(a,b)=>'<dt>'+a+'</dt><dd>'+b+'</dd>';
  return '<dl>'+kv('Wanneer',i.wanneer?'<b>'+esc(i.wanneer)+'</b>'+(overTxt(o)?' · '+overTxt(o):'')+insLink(i.bronW):'<span class="nb">Onbekend, niets gevonden in de beursnotities of openbare bronnen</span>')+
    kv('Omvang',(i.klasse&&i.klasse!=='Onbekend'?'<b>'+esc(i.klasse)+'</b>'+(i.omvang?' · ':''):'')+esc(i.omvang||'')+(i.klasse==='Onbekend'&&!i.omvang?'<span class="nb">Onbekend</span>':'')+insLink(i.bronO))+
    kv('Grootte bedrijf',i.bedrijf&&i.bedrijf!=='Onbekend'?'<b>'+esc(i.bedrijf)+'</b>'+insLink(i.bronB):'<span class="nb">Onbekend</span>')+
    (i.toel?kv('Toelichting',esc(i.toel)):'')+'</dl>'};
const kkRow=(o,kv,yn,P)=>{const k=o.kk;if(!k)return kv('Kerstkaart',yn(P.kerstkaart));
  return kv('Kerstkaart 2026',k.kaart==='Ja'?'<span class="yes">Ja, verstuurd</span>'+(/^\d{4}-\d\d-\d\d$/.test(k.datum)?' op '+fmtD(k.datum):'')+(k.afzender?' · afzender '+esc(k.afzender):'')+(k.batch?' · batch '+esc(k.batch):'')+(k.toel&&/tweede kaart|hetzelfde bedrijf/.test(k.toel)?'<span class="sub">'+esc(k.toel)+'</span>':''):'Nee, geen kaart'+(k.toel&&/Zelfde bedrijf/.test(k.toel)?'<span class="sub">'+esc(k.toel)+'</span>':''))};
const mailEv=()=>D.flatMap(o=>(o.mails||[]).filter(e=>/^\d{4}-\d\d-\d\d$/.test(e.datum)).map((e,i)=>({id:'mail-'+o.nr+'-'+i,nr:o.nr,soort:'gebeurd',titel:'E-mail verstuurd',tekst:(e.tekst||'')+(e.adres?' (naar '+e.adres+')':''),dag:e.datum,door:'',ts:e.datum+'T12:00:00.000Z'})));
const kkEv=()=>D.filter(o=>o.kk&&o.kk.kaart==='Ja'&&/^\d{4}-\d\d-\d\d$/.test(o.kk.datum)).map(o=>({id:'kk-'+o.nr,nr:o.nr,soort:'gebeurd',titel:'Kerstkaart verstuurd',tekst:o.kk.afzender?'Afzender '+o.kk.afzender:'',dag:o.kk.datum,door:'',ts:o.kk.datum+'T12:00:00.000Z'}));
const ocRows=(o,kv)=>{const k=ocSt(o),us=o.oc?.users||[],u=ocLast(o);
  return kv('Account Online Collectie',k==='onbekend'?'<span class="nb">Onbekend, geen mailadres om te koppelen</span>':k==='geen'?'Nee, geen account op de bekende mailadressen':'<span class="yes">Ja</span>'+(us.length?' · '+us.map(x=>esc(x.email)).join(', '):''))+
    (us.some(x=>x.gemaakt)?kv('Account aangemaakt op',esc([...new Set(us.map(x=>x.gemaakt).filter(Boolean))].map(fmtD).join(', '))):'')+
    (us.length?kv('Ingelogd',u?'<span class="yes">Ja</span>':'<span class="alert">Nee, nog nooit</span>')+kv('Laatste login',u?esc(ocWhen(u.login)):'<span class="nb">Nog niet</span>'):'')+
    (o.oc?.stand?kv('Stand per',esc(o.oc.stand.replace(/^(\d{4})-(\d\d)-(\d\d) /,'$3-$2-$1 '))+' (export Online Collectie)'):'')};
const ocEv=()=>D.flatMap(o=>(o.oc?.users||[]).filter(u=>/^\d{4}-\d\d-\d\d$/.test(u.gemaakt)).map((u,i)=>({id:'ocnew-'+o.nr+'-'+i,nr:o.nr,soort:'gebeurd',titel:'Account voor de Online Collectie aangemaakt',tekst:u.email,dag:u.gemaakt,door:'',ts:u.gemaakt+'T12:00:00.000Z'}))).concat(D.flatMap(o=>(o.oc?.users||[]).filter(u=>u.ingelogd&&ocD(u.login)).map((u,i)=>({id:'oc-'+o.nr+'-'+i,nr:o.nr,soort:'gebeurd',titel:'Ingelogd op de Online Collectie',tekst:'Laatste login van '+(u.naam||u.email)+' volgens de export van '+o.oc.stand.replace(/^(\d{4})-(\d\d)-(\d\d) /,'$3-$2-$1 ')+'. Eerdere logins staan niet in de export.',tijd:true,door:'',ts:ocD(u.login).toISOString()}))));
const WARN='Automatisch opgezocht of berekend. Niet gecontroleerd, dus het hoeft niet te kloppen. Controleer het voordat je het gebruikt.';
const wm='<i class="wm" title="'+WARN+'" aria-label="Let op: automatisch aangevuld, niet gecontroleerd">!</i>';
const warn='<p class="warn">'+wm+'<span><b>Let op:</b> '+WARN+'</span></p>';
/* Opslag van de gebeurtenissen: de gedeelde database (schema beursleads_2026), via window.BEURS uit js/opslag.js.
   Alleen toevoegen: een vastgelegde gebeurtenis wordt nooit gewijzigd of verwijderd. Wie en wanneer zet de database zelf. */
const LogStore={
  async all(){return window.BEURS.lees()},
  async add(r){return window.BEURS.voegToe(r)}
};
let EV=[],ACT={},LEAD={},BYNR={},ME='',MEMAIL='',MAGBEWERKEN=true,USERS=[];
/* mensen: e-mailadres als sleutel, naam uit het centrale gebruikersbeheer. Oude voornamen (Sylvia, Andreas, Nicole) worden gekoppeld
   aan de gebruiker met die voornaam, zodra die toegang tot de app heeft. */
const wieKey=x=>{if(!x)return x;const u=USERS.find(u=>u.email===x)||USERS.find(u=>String(u.naam).split(' ')[0].toLowerCase()===String(x).split(' ')[0].toLowerCase());return u?u.email:x};
const naamVan=x=>{const u=USERS.find(u=>u.email===x);return u?u.naam:String(x||'')};
const NOLEAD={ev:[],open:[],done:[],closed:null};
const lead=o=>LEAD[o.nr]||NOLEAD;
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);
const dkey=d=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
const today=()=>dkey(new Date());
const weekEnd=()=>{const d=new Date();d.setDate(d.getDate()+(7-d.getDay())%7);return dkey(d)};
const pd=k=>{const [y,m,d]=String(k).split('-').map(Number);return new Date(y,m-1,d)};
const fmtD=k=>{const x=pd(k);return isNaN(x)?esc(k):x.toLocaleDateString('nl-NL',{weekday:'short',day:'numeric',month:'short'})+(x.getFullYear()!==new Date().getFullYear()?' '+x.getFullYear():'')};
const fmtTs=ts=>{const d=new Date(ts);return isNaN(d)?'':two(d.getDate())+'-'+two(d.getMonth()+1)+'-'+d.getFullYear()+' '+two(d.getHours())+':'+two(d.getMinutes())};
const ST={laat:'Te laat',vandaag:'Vandaag',week:'Deze week',later:'Later',geen:'Geen actie',dicht:'Niks meer mee doen'};
const stOf=a=>{const t=today();return a.datum<t?'laat':a.datum===t?'vandaag':a.datum<=weekEnd()?'week':'later'};
const leadSt=o=>{const l=lead(o);return l.open.length?stOf(l.open[0]):l.closed?'dicht':'geen'};
const stTag=k=>'<span class="tag'+(k==='laat'||k==='geen'?' al':k==='vandaag'?' hot':'')+'">'+ST[k]+'</span>';
const pers=x=>{const n=naamVan(x);return '<span class="pers"><i>'+esc(String(n||'?')[0].toUpperCase())+'</i>'+esc(n)+'</span>'};
const hint=o=>(o.actie||'').split('\n')[0].trim();
const defWie=o=>{const P=o.opv||{};const k=[P.wie_volgende,P.actiehouder].map(wieKey).find(e=>USERS.some(u=>u.email===e));return k||(o.cat==4&&USERS.some(u=>u.email===wieKey('Sylvia'))?wieKey('Sylvia'):USERS.some(u=>u.email===MEMAIL)?MEMAIL:'')};
const daysTo=a=>Math.round((pd(a.datum)-pd(today()))/864e5);
const dlTxt=a=>{const n=daysTo(a);return n<0?(n===-1?'1 dag':-n+' dagen')+' te laat':n===0?'vandaag':n===1?'morgen':'nog '+n+' dagen'};
const dl=(a,cls)=>{const s=stOf(a);return '<span class="dl '+s+(cls?' '+cls:'')+'">'+(s==='laat'||s==='vandaag'?'<i aria-hidden="true">!</i>':'')+'<span><b>'+fmtD(a.datum)+'</b><em>'+dlTxt(a)+'</em></span></span>'};
const daysLate=a=>{const n=Math.round((pd(today())-pd(a.datum))/864e5);return n===1?'1 dag':n+' dagen'};
function build(){
  ACT={};LEAD={};
  const L=nr=>LEAD[nr]=LEAD[nr]||{ev:[],open:[],done:[],closed:null};
  EV.filter(e=>e&&e.nr!=null&&e.ts).sort((a,b)=>String(a.ts).localeCompare(String(b.ts))).forEach(e=>{
    const l=L(e.nr);l.ev.unshift(e);
    if(e.soort==='actie'){ACT[e.id]={id:e.id,nr:e.nr,tekst:e.tekst,wie:wieKey(e.wie),datum:e.datum,door:e.door,door_naam:e.door_naam,ts:e.ts,done:null};l.closed=null}
    else if(e.soort==='wijziging'&&ACT[e.actie])Object.assign(ACT[e.actie],{tekst:e.tekst,wie:wieKey(e.wie),datum:e.datum});
    else if(e.soort==='afgerond'&&ACT[e.actie])ACT[e.actie].done=e;
    else if(e.soort==='afgesloten')l.closed=e;
  });
  Object.values(ACT).forEach(a=>{const l=L(a.nr);(a.done?l.done:l.open).push(a)});
  Object.values(LEAD).forEach(l=>{l.open.sort((a,b)=>String(a.datum).localeCompare(String(b.datum)));l.done.sort((a,b)=>String(b.done.ts).localeCompare(String(a.done.ts)))});
}
/* Startacties: afspraken van het team die voor een hele categorie gelden. Ze staan hier en niet in de opslag,
   zodat iedereen ze ziet. Elke startactie heeft een vast id (start-<nr>) en is daarna een gewone actie:
   afronden en wijzigen komen als nieuwe gebeurtenis in het logboek. */
const STARTACTIES=[
  {cats:[1,2],tekst:'Telefonische opvolging',wie:'Sylvia',datum:'2026-12-18',ts:'2026-12-21T09:00:00.000Z'},
  /* Uit de handgeschreven lijst van 21 december 2026 (rechterkantlijn: wie en weeknummer). Datum is de vrijdag van die week;
     bij een dubbel weeknummer (52/02) geldt het laagste nummer, dus week 02 van 2027. */
  {nrs:[65,2,4,9,13,28,59,68,79],tekst:'Telefonische opvolging',wie:'Nicole',datum:'2026-12-25',ts:'2026-12-21T11:00:00.000Z'}, /* NH 52 */
  {nrs:[46],tekst:'Telefonische opvolging',wie:'Sylvia',datum:'2026-12-25',ts:'2026-12-21T11:00:00.000Z'},                       /* S 52 !! */
  {nrs:[17,31,39,40],tekst:'Telefonische opvolging',wie:'Sylvia',datum:'2027-01-15',ts:'2026-12-21T11:00:00.000Z'},              /* S 52/02 */
  {nrs:[45,11],tekst:'Telefonische opvolging',wie:'Nicole',datum:'2027-01-15',ts:'2026-12-21T11:00:00.000Z'},                    /* NH 52/02 */
  {nrs:[22],tekst:'Telefonische opvolging',wie:'Nicole',datum:'2027-01-22',ts:'2026-12-21T11:00:00.000Z'},                       /* NH 03 */
  {nrs:[80],tekst:'Telefonische opvolging',wie:'Andreas',datum:'2026-12-25',ts:'2026-12-21T11:00:00.000Z'},                      /* ASB, week 52 nagevraagd */
  {nrs:[12],tekst:'Telefonische opvolging',wie:'Sylvia',datum:'2027-01-15',ts:'2026-12-21T11:00:00.000Z'}                        /* S, week 02 nagevraagd; op de lijst ook: offerte wk 52 */
];
/* Vaste gebeurtenissen: wat voor een hele categorie al is gebeurd, met alleen een datum. */
const VASTE_GEBEURTENISSEN=[
  {key:'offerte',cats:[1],titel:'Offerte verstuurd',dag:'2026-11-24'},
  {key:'offerte',cats:[2],behalve:[72],titel:'Offerte verstuurd',dag:'2026-12-15'}
];
const vastEv=()=>VASTE_GEBEURTENISSEN.flatMap(s=>D.filter(o=>s.cats.includes(+o.cat)&&!(s.behalve||[]).includes(o.nr)).map(o=>({id:'vast-'+s.key+'-'+o.nr,nr:o.nr,soort:'gebeurd',titel:s.titel,tekst:s.tekst||'',dag:s.dag,door:'',ts:s.dag+'T12:00:00.000Z'})));
const startEv=()=>STARTACTIES.flatMap(s=>D.filter(o=>s.nrs?s.nrs.includes(o.nr):s.cats.includes(+o.cat)).map(o=>({id:'start-'+o.nr,nr:o.nr,soort:'actie',tekst:s.tekst,wie:s.wie,datum:s.datum,door:s.cats?'in één keer voor alle relaties in categorie '+s.cats.join(' en '):'uit de handgeschreven lijst',ts:s.ts})));
async function loadLog(){const a=await LogStore.all(),ids=new Set(a.map(e=>e&&e.id));EV=a.concat(vastEv().concat(ocEv(),kkEv(),mailEv(),startEv()).filter(e=>!ids.has(e.id)));build()}
async function save(list){
  for(const e of list){const r=await LogStore.add({id:uid(),...e});EV.push(r)}
  build();refresh();
}
function refresh(){renderList();renderActs();show(true)}

/* ---------- aangemeld als (centraal Blom-account) ---------- */
function renderWho(){$('who').innerHTML=ME?'Ingelogd als <b>'+esc(ME)+'</b>'+(MAGBEWERKEN?'':' · alleen lezen')+'<button type="button" class="lnk" id="uitlog">Uitloggen</button>':''}

/* ---------- actie plannen, wijzigen en afronden ---------- */
const wieSel=(name,v)=>'<select name="'+name+'" required><option value="">Kies</option>'+USERS.map(u=>'<option value="'+esc(u.email)+'"'+(u.email===v?' selected':'')+'>'+esc(u.naam)+'</option>').join('')+(v&&!USERS.some(u=>u.email===v)?'<option value="'+esc(v)+'" selected>'+esc(naamVan(v))+'</option>':'')+'</select>';
const planFields=(p,t,w,d)=>'<label>Wat moet er gebeuren<textarea name="'+p+'tekst" rows="2" maxlength="300" required>'+esc(t||'')+'</textarea></label><div class="drow"><label>Voor wie'+wieSel(p+'wie',w)+'</label><label>Op welke datum<input type="date" name="'+p+'datum" required value="'+esc(d||'')+'"></label></div>';
const dbtn=l=>'<p class="derr" aria-live="polite"></p><div class="dbtn"><button type="button" class="btn" data-x>Annuleren</button><button type="submit" class="btn dark">'+l+'</button></div>';
function openDlg(html,onOk){
  const d=$('dlg');d.innerHTML='<form>'+html+'</form>';
  d.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));try{await onOk(f);d.close()}catch(x){d.querySelector('.derr').textContent='Opslaan is niet gelukt. Probeer het opnieuw.'}};
  d.querySelector('[data-x]').onclick=()=>d.close();
  d.showModal();
}
function planAct(o,a){
  openDlg('<h2>'+(a?'Actie wijzigen':'Actie plannen')+'</h2><p class="dsub">'+esc(o.bedrijf)+'</p>'+planFields('',a?a.tekst:hint(o),a?a.wie:defWie(o),a?a.datum:'')+dbtn(a?'Wijziging opslaan':'Actie plannen'),
    f=>save([{soort:a?'wijziging':'actie',...(a?{actie:a.id}:{}),nr:o.nr,tekst:f.tekst.trim(),wie:f.wie,datum:f.datum}]));
}
function doneAct(a){
  const o=BYNR[a.nr];if(!o)return;const more=lead(o).open.length>1;
  openDlg('<h2>Actie afronden</h2><p class="dsub">'+esc(o.bedrijf)+'</p><div class="dact"><b>'+esc(a.tekst)+'</b><span>'+esc(a.wie)+' · '+fmtD(a.datum)+'</span></div>'+
    '<label>Wat is er gedaan en wat was de uitkomst<textarea name="res" rows="2" maxlength="1000" required></textarea></label>'+
    '<fieldset><legend>Vervolgactie</legend><div id="dnext">'+planFields('n','',a.wie,'')+'</div>'+
    '<label class="chk"><input type="checkbox" name="stop"> '+(more?'Geen nieuwe vervolgactie, er staat al een andere actie open':'Geen vervolgactie: niks meer mee doen')+'</label></fieldset>'+dbtn('Afronden en opslaan'),
    f=>{const res=f.res.trim(),l=[{soort:'afgerond',actie:a.id,nr:o.nr,tekst:res}];
      if(!f.stop)l.push({soort:'actie',nr:o.nr,tekst:f.ntekst.trim(),wie:f.nwie,datum:f.ndatum,vorige:a.id});
      else if(!more)l.push({soort:'afgesloten',nr:o.nr,tekst:res});
      return save(l)});
  $('dlg').querySelector('[name=stop]').onchange=e=>$('dlg').querySelectorAll('#dnext textarea,#dnext select,#dnext input').forEach(x=>x.disabled=e.target.checked);
}
function stopAct(o){
  const l=lead(o);
  openDlg('<h2>Niks meer mee doen</h2><p class="dsub">'+esc(o.bedrijf)+'</p>'+
    '<p class="dhelp">Deze relatie krijgt geen vervolgacties meer.'+(l.open.length?' '+(l.open.length===1?'De open actie vervalt':'De '+l.open.length+' open acties vervallen')+' en verdwijnt uit het actieoverzicht.':'')+' Later toch weer oppakken kan altijd met Actie inplannen.</p>'+
    '<label class="fld"><span>Waarom (niet verplicht)</span><textarea name="tekst" rows="2" maxlength="500" placeholder="Bijvoorbeeld: geen budget, kiest voor een andere leverancier, geen klant voor Blom"></textarea></label>'+dbtn('Niks meer mee doen'),
    f=>{const t=(f.tekst||'').trim();return save([...l.open.map(a=>({soort:'afgerond',actie:a.id,nr:o.nr,tekst:'Vervallen: niks meer mee doen'})),{soort:'afgesloten',nr:o.nr,tekst:t}])});
}
function onAct(e){
  const b=e.target.closest('button');if(!b)return false;
  const o=b.dataset.plan?BYNR[b.dataset.plan]:null;
  if(b.dataset.done&&ACT[b.dataset.done]){doneAct(ACT[b.dataset.done]);return true}
  if(b.dataset.edit&&ACT[b.dataset.edit]){planAct(BYNR[ACT[b.dataset.edit].nr],ACT[b.dataset.edit]);return true}
  if(b.dataset.stop&&BYNR[b.dataset.stop]){stopAct(BYNR[b.dataset.stop]);return true}
  if(o){planAct(o);return true}
  return false;
}

/* ---------- gegevens uit Excel ---------- */
const two=n=>String(n).padStart(2,'0');
function s(v){
  if(v==null)return '';
  if(v instanceof Date)return two(v.getDate())+'-'+two(v.getMonth()+1)+'-'+v.getFullYear();
  return String(v).replace(/[ \t]+/g,' ').trim();
}
const tel=v=>v==null||v===''?'':(typeof v==='number'?'+'+Math.round(v):String(v).trim());
const prijs=v=>typeof v==='number'?'€ '+v.toLocaleString('nl-NL'):s(v);
function rowsOf(wb,name){const ws=wb.Sheets[name];return ws?XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null}):[]}
function parseWorkbook(wb){
  const raw=rowsOf(wb,'Gecombineerde leads').filter(r=>Number.isInteger(r[0]));
  /* Letterlijke beursgegevens: elke cel van kolom A t/m Q (de lijst van NH) en van de MSZ scan, precies zoals hij in het Excel staat.
     De celnotities van 19-11-2026 zeggen welke cel later is verbeterd of aangevuld en wat er oorspronkelijk stond. */
  const LIT={};(()=>{const ws=wb.Sheets['Gecombineerde leads'];if(!ws||!ws['!ref'])return;
    const R=XLSX.utils.decode_range(ws['!ref']),cel=(r,c)=>ws[XLSX.utils.encode_cell({r,c})];
    const txt=x=>!x||x.v==null?'':x.v instanceof Date?(x.w||s(x.v)):String(x.v).replace(/\r\n?/g,'\n');
    const kop=c=>txt(cel(1,c)).replace(/\s+/g,' ').trim();
    const noot=x=>{const t=((x&&x.c&&x.c[0]&&x.c[0].t)||'').replace(/\r\n?/g,'\n');if(!t)return null;
      const a=(/Aanleiding: ([\s\S]*?)(?=\nBron:|\nZekerheid:|$)/.exec(t)||[])[1]||'',b=((/Bron: ([\s\S]*?)(?=\nZekerheid:|$)/.exec(t)||[])[1]||'').replace(/\s+/g,' ').trim(),z=((/Zekerheid: (.*)/.exec(t)||[])[1]||'').trim();
      const o=(/NHL 12-11: ([\s\S]*)$/.exec(a)||[])[1];
      return {soort:/gecorrigeerd/.test(a)?'gecorrigeerd':/opmerking aangevuld/.test(a)?'aangevuld':/veld was leeg/.test(a)?'leeg':/nieuwe lead uit visitekaartjes/.test(a)?'kaartje':'anders',orig:o==null?null:o,aanleiding:a.replace(/\s*NHL 12-11:[\s\S]*$/,'').trim(),bron:b,zeker:z,tekst:t}};
    for(let r=3;r<=R.e.r;r++){const c0=cel(r,0);if(!c0||!Number.isInteger(c0.v))continue;const nr=cel(r,1)&&cel(r,1).v;
      const beurs=[],msz=[];for(let c=0;c<=16;c++)beurs.push({kop:kop(c),waarde:txt(cel(r,c)),noot:noot(cel(r,c))});
      for(let c=28;c<=R.e.c;c++){const w=txt(cel(r,c));if(w!=='')msz.push({kop:kop(c).replace(/^MSZ\s*[–-]\s*/,''),waarde:w})}
      LIT[nr]={beurs,msz}}})();
  const byNr=(name,start=1)=>{const m={};rowsOf(wb,name).slice(start).forEach(r=>{if(r[0]!=null)m[r[0]]=r});return m};
  const VZ=byNr('Verrijking'),OP=byNr('Opvolging'),SC=byNr('Scoring'),LO=byNr('Locaties');
  const OC={};rowsOf(wb,'Online collectie').slice(1).forEach(r=>{if(r[0]==null)return;const o=OC[r[0]]=OC[r[0]]||{account:s(r[2]),stand:s(r[7]),toel:s(r[8]),users:[]};if(s(r[2])==='Ja')o.users.push({naam:s(r[3]),email:s(r[4]),ingelogd:s(r[5])==='Ja',login:s(r[6]),gemaakt:s(r[9])})});
  const KK={};rowsOf(wb,'Kerstkaarten').slice(1).forEach(r=>{if(r[0]!=null)KK[r[0]]={kaart:s(r[2]),batch:s(r[3]),afzender:s(r[4]),datum:r[5] instanceof Date?dkey(r[5]):s(r[5]),toel:s(r[6])}});
  const EM=[];rowsOf(wb,'E-mails').slice(1).forEach(r=>{if(r[0]!=null)EM.push({nr:r[0],adres:s(r[2]),datum:r[3] instanceof Date?dkey(r[3]):s(r[3]),tekst:s(r[4])})});
  const IN={};rowsOf(wb,'Inschatting').slice(1).forEach(r=>{if(r[0]==null)return;IN[r[0]]={wanneer:s(r[2]),vanaf:r[3] instanceof Date?dkey(r[3]).slice(0,7):s(r[3]),bronW:s(r[4]),klasse:s(r[5])||'Onbekend',omvang:s(r[6]),bronO:s(r[7]),bedrijf:s(r[8]),maat:typeof r[9]==='number'?r[9]:parseFloat(r[9])||0,bronB:s(r[10]),toel:s(r[11])}});
  const CP={};rowsOf(wb,'Contactpersonen').slice(1).forEach(r=>{if(r[0]==null)return;(CP[r[0]]=CP[r[0]]||[]).push({naam:s(r[2]),functie:s(r[3]),rol:s(r[4]),tel:tel(r[5]),mobiel:tel(r[6]),email:s(r[7]),beurs:s(r[8]),bron:s(r[9])})});
  const vk=['status','rechtsvorm','register','kapitaal','jaarrekening','beslisser','beslisser_rol','beslisser_match','kamers','sterren','capaciteit','tel_alg','mail_alg','opmerking','te_bevestigen','zekerheid','bronnen','datum','reno','plannen','groep','groep_n','rg_toel','bron_rg','rg_datum'];
  const ok=['actiehouder','uitgenodigd','datum_uitnodiging','account','kerstkaart','offerte','offerte_inhoud','offertedatum','offertewaarde','gebeld','datum_gebeld','reactie','datum_reactie','reactie_wat','afgezegd','reden_afzegging','aanbod','realisatie','realisatie_zeker','laatste_actie','datum_laatste','volgende_actie','wie_volgende','datum_volgende','nabeldatum','signaal','auto_actie'];
  return raw.map(r=>{
    const nr=r[1],v=VZ[nr]||[],p=OP[nr]||[],c=SC[nr]||[],l=LO[nr];
    const verr={};vk.forEach((k,i)=>verr[k]=s(v[i+2]));verr.bronnen=verr.bronnen.split('|').map(x=>x.trim()).filter(Boolean);
    const opv={};ok.forEach((k,i)=>opv[k]=k==='offertewaarde'?p[i+3]:s(p[i+3]));
    const num=x=>typeof x==='number'?x:0;
    return {cat:r[0],nr,dag:s(r[2]),bedrijf:s(r[3]),contact:s(r[4]),plaats:s(r[5]),interesse:s(r[6]),aantal:s(r[7]),prijs:prijs(r[8]),actie:s(r[9]),planning:s(r[10]),email:s(r[11]),tel:tel(r[12]),opm:s(r[13]),status:s(r[14]),prio:s(r[15]),bron:s(r[16]),functie:s(r[17]),mobiel:tel(r[18]),adres:s(r[19]).replace(',,',','),web:s(r[20]),land:s(r[21]),type:s(r[22]),officieel:s(r[23]),kamers:s(r[24]),zeker:s(r[25]),
      bronverr:s(r[26]).split('\n').map(x=>x.trim()).filter(Boolean),verrijkt:s(r[27]),staff:s(r[40]),scan:s(r[41]).slice(0,16),
      verr,opv,score:{realisatie:num(c[4]),categorie:num(c[5]),omvang:num(c[6]),beslisser:num(c[7]),betrokkenheid:num(c[8]),totaal:num(c[9]),klasse:s(c[10]),ontbreekt:s(c[11])},
      contacten:CP[nr]||[],oc:OC[nr]||null,kk:KK[nr]||null,ins:IN[nr]||null,mails:EM.filter(e=>e.nr===nr),lit:LIT[nr]||{beurs:[],msz:[]},
      geo:l&&typeof l[2]==='number'&&typeof l[3]==='number'?{lat:l[2],lon:l[3],nauw:s(l[4]),plaats:s(l[5])||s(r[5])}:null,
      logo:l&&l[6]?'img/'+s(l[6]):'',foto:l&&l[7]?'img/'+s(l[7]):'',fotocap:l?s(l[8]):''};
  });
}
/* opstarten na het inloggen: wie ben ik, wie kan acties krijgen, het Excel en de beelden uit de database */
async function begin(){
  const B=window.BEURS;$('loadmsg').textContent='Gegevens laden…';
  const [ik,gebr,wb,beelden]=await Promise.all([B.ik(),B.gebruikers(),B.excel(),B.beelden()]);
  ME=ik.naam||ik.email;MEMAIL=ik.email;MAGBEWERKEN=ik.mag_bewerken!==false;USERS=gebr||[];
  document.body.classList.toggle('lezen',!MAGBEWERKEN);
  D=parseWorkbook(wb);BYNR={};D.forEach(o=>BYNR[o.nr]=o);
  D.forEach(o=>{for(const k of ['logo','foto'])o[k]=o[k]&&beelden[o[k].replace(/^img\//,'')]||''});
  AF.wie=USERS.some(u=>u.email===MEMAIL)?MEMAIL:'';
  $('loader').hidden=true;
  await loadLog();setup();renderWho();renderList();renderActs();show();
  /* collega's werken ook: elke 20 seconden de nieuwste gebeurtenissen ophalen zolang het tabblad zichtbaar is */
  setInterval(async()=>{if(document.visibilityState!=='visible'||document.querySelector('dialog[open]'))return;const n=EV.length;try{await loadLog()}catch(e){return}if(EV.length!==n)refresh()},20000);
}
window.BEURS_BEGIN=()=>begin().catch(e=>{$('loadmsg').textContent=e&&e.code==='geen_toegang'?e.message:'De gegevens konden niet worden geladen. Probeer het zo nog eens.'});

/* ---------- overzicht relaties ---------- */
function setup(){
  const count=k=>D.filter(o=>o.cat==k).length;
  $('legend').innerHTML=[1,2,3,4,5].map(k=>'<span class="lgi"><i style="background:'+CC[k]+'"></i><span><b>'+k+'</b> '+esc(CATS[k])+' · '+count(k)+'</span></span>').join('');
  const uniq=k=>[...new Set(D.map(o=>o[k]).filter(Boolean))];
}
const kpiHtml=a=>a.map(([v,l,al])=>'<div class="kpi'+(al?' alert':'')+'"><b>'+v+'</b><span>'+l+'</span></div>').join('');
function kpis(list){
  const n=list.length||1,c=k=>list.filter(o=>o.score?.klasse===k).length,st=k=>list.filter(o=>leadSt(o)===k).length;
  const off=list.filter(o=>offCell(o)).length;
  const avg=Math.round(list.reduce((s,o)=>s+(+o.score?.totaal||0),0)/n);
  $('kpis').innerHTML=kpiHtml([[list.length,'relaties in beeld'],[st('laat'),'actie te laat',st('laat')],[st('geen'),'zonder actie',st('geen')],[off,'offerte verstuurd']]);
}
function filtered(){
  const q=$('q').value.trim().toLowerCase();
  return D.filter(o=>!q||[o.bedrijf,o.contact,o.plaats,o.geo?.plaats,o.adres,o.email,o.interesse,o.officieel,o.land,o.type,o.verr?.beslisser,o.ins?.omvang,o.ins?.wanneer,...(o.contacten||[]).map(x=>x.naam),...lead(o).ev.map(x=>(x.tekst||'')+' '+(x.wie||'')+' '+(x.titel||'')),String(o.nr)].join(' ').toLowerCase().includes(q));
}
function renderList(){
  view=filtered();
  $('count').textContent='';
  if(lastOv==='relaties')kpis(view);
  drawOverview(view);
  if(!view.length){$('groups').innerHTML='<p class="empty">Geen relaties gevonden met deze zoekterm.</p>';return}
  $('groups').innerHTML=[1,2,3,4,5].map(k=>{
    const rs=view.filter(o=>o.cat==k).sort(insSort);if(!rs.length)return '';
    return '<section class="group"><h2><i style="background:'+CC[k]+'"></i>'+k+'. '+esc(CATS[k])+' <span>'+rs.length+' relaties</span></h2><div class="scroll"><table class="leads stack rlist"><colgroup><col class="w-logo"><col class="w-bed"><col class="w-pl"><col class="w-kam"><col class="w-wan"><col class="w-omv"><col class="w-off"><col class="w-va"><col class="w-wie"></colgroup><thead><tr><th>Logo</th><th>Bedrijf</th><th>Plaats</th><th class="c-kam">Kamers '+wm+'</th><th class="c-wan">Wanneer</th><th class="c-omv">Omvang</th><th class="c-off">Offerte</th><th>Vervolgactie</th><th>Voor wie</th></tr></thead><tbody>'+
    rs.map(o=>{const S=o.score||{},V=o.verr||{},A=lead(o).open[0],st=leadSt(o);const kam=parseInt(V.kamers||o.kamers,10)||parseInt((/(\d+)\s*kamers/.exec(o.ins?.bedrijf||'')||[])[1],10)||0;
      return '<tr class="row" data-k="'+keyOf(o)+'"><td>'+logoHtml(o)+'</td><td data-l="Bedrijf"><a class="co" href="#'+keyOf(o)+'">'+esc(o.bedrijf)+'</a></td>'+
      '<td data-l="Plaats">'+esc(o.geo?.plaats||o.plaats)+(o.land?'<span class="sub">'+esc(o.land)+'</span>':'')+'</td><td class="c-kam" data-l="Kamers">'+(kam?'<b>'+kam+'</b>':'')+'</td>'+
      '<td class="c-wan" data-l="Wanneer">'+wanneerCell(o)+'</td><td class="c-omv" data-l="Omvang">'+omvangCell(o)+'</td>'+
      '<td class="c-off" data-l="Offerte">'+offCell(o)+'</td>'+
      '<td class="la" data-l="Vervolgactie">'+(A?'<b>'+esc(A.tekst.slice(0,70))+(A.tekst.length>70?' …':'')+'</b>'+dl(A,'dl-sm'):st==='dicht'?'<span class="sub">niks meer mee doen</span>':'<span class="sub al">nog geen actie</span>')+'</td>'+
      '<td data-l="Voor wie">'+(A?pers(A.wie):'')+'</td></tr>'}).join('')+
    '</tbody></table></div></section>'}).join('');
}

/* ---------- overzicht acties ---------- */
let AF={wie:''};
const openActs=()=>Object.values(ACT).filter(a=>!a.done&&BYNR[a.nr]);
function kpisA(){
  const W=AF.wie==='__geen'?'':AF.wie;
  const a=openActs().filter(x=>!W||x.wie===W),n=k=>a.filter(x=>stOf(x)===k).length,z=D.filter(o=>leadSt(o)==='geen').length;
  const done=Object.values(ACT).filter(x=>x.done&&(!W||x.wie===W)).length;
  $('kpis').innerHTML=kpiHtml([[a.length,'open acties'+(W?' '+naamVan(W).split(' ')[0]:'')],[n('laat'),'te laat',n('laat')],[n('vandaag'),'vandaag'],[n('week'),'deze week'],[z,'relaties zonder actie',z],[done,'afgerond']]);
}
const relCell=o=>'<div class="rel">'+logoHtml(o)+'<div><a class="co" href="#'+keyOf(o)+'">'+esc(o.bedrijf)+'</a><span class="sub"><i class="cdot" style="background:'+CC[o.cat]+'"></i>'+esc(['Categorie '+o.cat,o.geo?.plaats||o.plaats].filter(Boolean).join(' · '))+'</span></div></div>';
function renderActs(){
  if(!D.length)return;
  const open=openActs(),cnt=w=>open.filter(a=>!w||a.wie===w).length;
  $('abar').innerHTML='<span class="albl">Acties voor</span>'+['',...new Set([...USERS.map(u=>u.email),...open.map(a=>a.wie)])].map(w=>'<button type="button" class="chip'+(AF.wie===w?' on':'')+'" data-w="'+esc(w)+'">'+(w?esc(naamVan(w)):'Iedereen')+'<b>'+cnt(w)+'</b></button>').join('')+
    '<button type="button" class="chip chip-geen'+(AF.wie==='__geen'?' on':'')+'" data-w="__geen">Nog niet toebedeeld<b>'+D.filter(o=>leadSt(o)==='geen').length+'</b></button>';
  const GEEN=AF.wie==='__geen';
  const mine=open.filter(a=>!AF.wie||a.wie===AF.wie).sort((a,b)=>String(a.datum).localeCompare(String(b.datum)));
  const row=a=>{const o=BYNR[a.nr],st=stOf(a);
    return '<tr class="row" data-k="'+keyOf(o)+'"><td class="ad">'+dl(a)+'</td><td class="aw">'+esc(a.tekst)+'</td><td>'+pers(a.wie)+'</td><td>'+relCell(o)+'</td><td class="ab"><button type="button" class="btn dark" data-done="'+a.id+'">Afronden</button></td></tr>'};
  let h=GEEN?'':['laat','vandaag','week','later'].map(k=>{const rs=mine.filter(a=>stOf(a)===k);if(!rs.length)return '';
    return '<section class="group'+(k==='laat'?' late':'')+'"><h2>'+ST[k]+' <span>'+(rs.length===1?'1 actie':rs.length+' acties')+'</span></h2><div class="scroll"><table class="leads stack acts"><thead><tr><th>Datum</th><th>Wat</th><th>Voor wie</th><th>Relatie</th><th>Afronden</th></tr></thead><tbody>'+rs.map(row).join('')+'</tbody></table></div></section>'}).join('');
  if(GEEN)h='';
  else if(!mine.length)h='<p class="empty">Er staan geen open acties'+(AF.wie?' voor '+esc(naamVan(AF.wie)):'')+'.</p>';
  const zon=D.filter(o=>leadSt(o)==='geen').sort((a,b)=>a.cat-b.cat);
  if(zon.length)h+='<section class="group late"><h2>'+(GEEN?'Nog niet toebedeeld':'Relaties zonder vervolgactie')+' <span>'+zon.length+' relaties zonder actie voor Sylvia, Andreas of Nicole</span></h2><div class="scroll"><table class="leads stack acts"><thead><tr><th>Relatie</th><th>Op de beurs genoteerd</th><th>Plannen</th></tr></thead><tbody>'+
    zon.map(o=>'<tr class="row" data-k="'+keyOf(o)+'"><td>'+relCell(o)+'</td><td class="aw">'+(hint(o)?esc(hint(o).slice(0,110))+(hint(o).length>110?' …':''):'<span class="sub">niets genoteerd</span>')+(o.planning?'<span class="sub">'+esc(o.planning.slice(0,80))+'</span>':'')+'</td><td class="ab"><button type="button" class="btn" data-plan="'+o.nr+'">Actie plannen</button><button type="button" class="btn stopbtn" data-stop="'+o.nr+'">Niks meer mee doen</button></td></tr>').join('')+'</tbody></table></div></section>';
  const done=Object.values(ACT).filter(a=>a.done&&BYNR[a.nr]&&(!AF.wie||a.wie===AF.wie)).sort((a,b)=>String(b.done.ts).localeCompare(String(a.done.ts)));
  if(done.length&&!GEEN)h+='<details class="group donegrp"><summary><h2>Afgeronde acties <span>'+done.length+(done.length>50?', de laatste 50':'')+'</span></h2></summary><div class="scroll"><table class="leads stack acts"><thead><tr><th>Afgerond op</th><th>Wat</th><th>Uitkomst</th><th>Door</th><th>Relatie</th></tr></thead><tbody>'+
    done.slice(0,50).map(a=>{const o=BYNR[a.nr];return '<tr class="row" data-k="'+keyOf(o)+'"><td class="ad">'+fmtTs(a.done.ts)+'</td><td class="aw"><span class="yes">'+esc(a.tekst)+'</span></td><td>'+esc(a.done.tekst)+'</td><td>'+pers(a.done.door||a.wie)+'</td><td>'+relCell(o)+'</td></tr>'}).join('')+'</tbody></table></div></details>';
  $('agroups').innerHTML=h;
  if(lastOv==='acties'&&$('detail').hidden)kpisA();
}

/* ---------- detail: two A4 sheets ---------- */
/* ---------- relatiepagina (scherm) ---------- */
const KIND={act:'Actie',beurs:'Van de beurs',aanv:'Aangevuld'};
function leadPage(o){
  const V=o.verr||{},P=o.opv||{},S=o.score||{},l=lead(o);
  const kv=(a,b)=>'<dt>'+a+'</dt><dd>'+b+'</dd>';
  const yn=(v,extra)=>v==='Ja'?'<span class="yes">Ja</span>'+(extra?' '+extra:''):v==='Nee'?'Nee':nb('Nog niet ingevuld');
  const join=(...a)=>a.filter(Boolean).map(esc).join(' · ');
  const blk=(kind,title,body,cls)=>'<section class="blk k-'+kind+(cls?' '+cls:'')+'"><header><span class="kind">'+KIND[kind]+'</span><h3>'+title+'</h3></header><div class="bb">'+(kind==='aanv'?warn:'')+body+'</div></section>';
  const verrijkt=V.status&&V.status!=='Nog niet verrijkt';
  const sub=[o.officieel&&o.officieel!==o.bedrijf?o.officieel:'',o.geo?.plaats||o.plaats,o.land].filter(Boolean).map(esc).join(' · ');
  const tags=['<span class="tag"><i class="cdot" style="background:'+CC[o.cat]+'"></i>Categorie '+o.cat+' · '+esc(CATS[o.cat])+'</span>',o.prio?'<span class="tag">Prioriteit '+esc(o.prio.toLowerCase())+'</span>':'',o.type?'<span class="tag">'+esc(o.type)+'</span>':''].join('');
  /* actie */
  /* tijdlijn: bovenaan wat gepland staat, daaronder wat er is gebeurd (nieuwste eerst), onderaan het beursgesprek */
  const node=(cls,when,who,kind,body)=>'<li class="tn '+cls+'"><i class="dot" aria-hidden="true"></i><div class="tw"><time>'+when+'</time>'+(who?'<span class="ew">'+esc(who)+'</span>':'')+'</div><div class="tc"><span class="ek">'+kind+'</span><p>'+body+'</p></div></li>';
  const evRow=e=>{const a=ACT[e.actie],w=e.door_naam||naamVan(e.door)||e.naam||'',ts=fmtTs(e.ts);
    if(e.soort==='actie'&&ACT[e.id]&&!ACT[e.id].done)return ''; /* staat al bovenaan als geplande actie */
    if(e.soort==='actie'||e.soort==='wijziging')return node('t-log',ts,w,e.soort==='actie'?'Actie gepland':'Actie gewijzigd',esc(e.tekst)+'<span class="sub">voor '+esc(naamVan(wieKey(e.wie)))+' · '+fmtD(e.datum)+'</span>');
    if(e.soort==='afgerond')return node('t-done',ts,w,'Actie afgerond',(a?'<b>'+esc(a.tekst)+'</b>':'')+'<span class="res">Uitkomst: '+esc(e.tekst)+'</span>');
    if(e.soort==='gebeurd')return node('t-done',e.tijd?ts:fmtD(e.dag),w,'Gebeurd','<b>'+esc(e.titel)+'</b>'+(e.tekst?'<span class="res">'+esc(e.tekst)+'</span>':''));
    if(e.soort==='afgesloten')return node('t-close',ts,w,'Niks meer mee doen',e.tekst?esc(e.tekst):'<span class="sub">geen reden opgegeven</span>');
    return node('t-note',ts,w,'Notitie',esc(e.tekst))};
  const plan=[...l.open].reverse().map(a=>{const s=stOf(a);return node('t-plan'+(s==='laat'?' late':''),fmtD(a.datum),naamVan(a.wie),'Gepland · '+dlTxt(a),esc(a.tekst)+(String(a.id).startsWith('start-')?'':'<span class="sub">ingepland op '+fmtD(dkey(new Date(a.ts)))+(a.door?' · '+esc(a.door_naam||naamVan(a.door)):'')+'</span>')+'<span class="nbtn"><button type="button" class="btn dark" data-done="'+a.id+'">Afronden</button><button type="button" class="btn" data-edit="'+a.id+'">Wijzigen</button></span>')}).join('');
  const verloop='<ol class="tl">'+(plan||'<li class="tn t-plan none'+(l.closed?'':' late')+'"><i class="dot" aria-hidden="true"></i><div class="tw"><time>Geen datum</time></div><div class="tc"><span class="ek">Gepland</span><p>'+(l.closed?'<b>Niks meer mee doen</b> sinds '+fmtD(dkey(new Date(l.closed.ts)))+(l.closed.door?' · '+esc(l.closed.door):'')+(l.closed.tekst?'<span class="sub">'+esc(l.closed.tekst)+'</span>':''):'<span class="alert">Nog geen vervolgactie gepland</span>'+(hint(o)?'<span class="sub">Op de beurs genoteerd: '+esc(hint(o))+'</span>':''))+(l.closed?'<span class="nbtn"><button type="button" class="btn dark" data-plan="'+o.nr+'">Toch weer oppakken</button></span>':'')+'</p></div></li>')+
    '<li class="tnow"><span>Vandaag · '+fmtD(today())+'</span></li>'+l.ev.filter(e=>e.ts>=BEURS).map(evRow).join('')+
    node('t-beurs',esc(o.dag||'Beurs Salzburg'),(o.staff||'').split(' ').reverse().join(' '),'Gesprek op de beurs',esc(o.contact?'Gesproken met '+o.contact:'Lead genoteerd op de stand'))+l.ev.filter(e=>e.ts<BEURS).map(evRow).join('')+'</ol>'+
    '<div class="nfoot twee">'+(l.closed&&!l.open.length?'':'<button type="button" class="btn'+(l.open.length?'':' dark')+'" data-plan="'+o.nr+'">Actie inplannen</button>')+'<button type="button" class="btn" id="notebtn" aria-expanded="false">Notitie zonder actie toevoegen</button>'+(l.closed&&!l.open.length?'':'<button type="button" class="btn stopbtn" data-stop="'+o.nr+'">Niks meer mee doen</button>')+'</div>'+
    '<form id="noteform" autocomplete="off" hidden><textarea name="tekst" rows="2" maxlength="1000" required placeholder="Schrijf hier de notitie, bijvoorbeeld een terugbelverzoek" aria-label="Notitie zonder actie"></textarea><button type="submit" class="btn dark">Notitie opslaan</button></form>';
  /* beurs: letterlijk en compleet uit het Excel */
  const lit=v=>'<span class="lit">'+esc(v)+'</span>';
  const later=(wat,n)=>'<span class="later"><span class="kind k-aanv">Later aangevuld</span>'+wm+'<span>'+wat+(n&&n.bron?'<span class="sub">Bron: '+esc(n.bron)+(n.zeker?' · '+esc(n.zeker):'')+'</span>':'')+'</span></span>';
  const bRij=f=>{const n=f.noot,w=f.waarde;let dd;
    if(n&&n.soort==='gecorrigeerd'&&n.orig!=null)dd=lit(n.orig)+later('Later verbeterd naar: '+lit(w),n);
    else if(n&&n.soort==='aangevuld'&&n.orig!=null){const rest=w.startsWith(n.orig)?w.slice(n.orig.length).replace(/^\s+/,''):w;dd=(n.orig?lit(n.orig):nb('Niets genoteerd'))+(rest?later('Later toegevoegd: '+lit(rest),n):'')}
    else if(n&&n.soort==='leeg')dd=nb('Niet genoteerd op de beurs')+later(lit(w),n);
    else if(n&&n.soort==='kaartje')dd=lit(w)+later('Deze relatie stond niet in de lijst van NH en komt van een visitekaartje.',n);
    else if(n)dd=(w?lit(w):nb('Leeg'))+later(esc(n.aanleiding||n.tekst),n);
    else dd=w!==''?lit(w):nb('Leeg');
    return kv(esc(f.kop),dd)};
  const L=o.lit||{beurs:[],msz:[]};
  const beurs='<p class="bnote">Exacte informatie vanuit de beurs.</p>'+
    '<dl class="blit">'+L.beurs.map(bRij).join('')+'</dl>'+
    (L.msz.length?'<h4>MSZ scan (badge gescand op de stand)</h4><p class="bnote">Alle gevulde kolommen van de scan, letterlijk.</p><dl class="blit">'+L.msz.map(f=>kv(esc(f.kop),lit(f.waarde))).join('')+'</dl>':'<h4>MSZ scan</h4><p class="bnote">Voor deze relatie is geen scan gekoppeld.</p>');
  /* aangevuld */
  const foto=imgOk(o.foto)?'<figure><img src="'+o.foto+'" alt="Foto '+esc(o.bedrijf)+'"><figcaption>'+esc(o.fotocap||'Foto')+' · eigen website</figcaption></figure>':'';
  const bedrijf='<div class="lmedia">'+foto+'<figure>'+miniMap(o)+'</figure></div><dl>'+
    kv('Adres',val(o.adres)+(o.geo?' · <a href="https://www.google.com/maps/search/?api=1&query='+o.geo.lat+','+o.geo.lon+'" target="_blank" rel="noopener">Google Maps</a>':''))+kv('Website',webLink(o.web))+kv('Land',val(o.land))+kv('Type bedrijf',val(o.type))+kv('Officiële naam',val(o.officieel))+kv('Functie contact',val(o.functie))+kv('Mobiel',val(o.mobiel))+kv('Kamers',val(V.kamers||o.kamers))+
    (verrijkt?kv('Beslisser',val(V.beslisser)+(V.beslisser_match?' ('+(V.beslisser_match==='Ja'?'gesproken op beurs':V.beslisser_match==='Nee'?'niet gesproken':'te bevestigen')+')':''))+kv('Rechtsvorm',val(V.rechtsvorm))+kv('Register',val(V.register))+kv('Kapitaal',val(V.kapitaal))+kv('Jaarrekening',val(V.jaarrekening))+kv('Sterren',val(V.sterren))+kv('Faciliteiten',val(V.capaciteit))+kv('Algemeen contact',val([V.tel_alg,V.mail_alg].filter(Boolean).join(' · ')))+(V.opmerking?kv('Opmerking',esc(V.opmerking)):'')+(V.te_bevestigen?kv('Te bevestigen',esc(V.te_bevestigen)):''):kv('Verrijking',nb('Nog niet online verrijkt')))+
    kv('Zekerheid',val(V.zekerheid||o.zeker))+'</dl>';
  const niets='<span class="nb">Niets gevonden in openbare bronnen</span>';
  const rgBron=(V.bron_rg||'').split('|').map(x=>x.trim()).filter(x=>/^https?:\/\//.test(x));
  const hotelinfo=V.rg_datum?'<dl>'+kv('Zelfstandig of groep',V.groep?'<b>'+esc(V.groep)+'</b>':niets)+(V.groep_n?kv('Hotels in de groep','<b>'+esc(V.groep_n)+'</b>'):'')+kv('Laatste renovatie',V.reno?esc(V.reno):niets)+kv('Aangekondigde plannen',V.plannen?'<b>'+esc(V.plannen)+'</b>':niets)+(V.rg_toel?kv('Toelichting',esc(V.rg_toel)):'')+'</dl>'+(rgBron.length?'<p class="lsrc">Bronnen: '+rgBron.map(u=>'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(u.replace(/^https?:\/\/(www\.)?/,'').split('/')[0])+'</a>').join(' · ')+'</p>':''):'';
  const cts=o.contacten||[];
  const contacten=cts.length?'<div class="scroll"><table class="ctbl"><thead><tr><th>Naam</th><th>Functie</th><th>Rol</th><th>Telefoon</th><th>E-mail</th></tr></thead><tbody>'+cts.map(c=>'<tr><td><b>'+esc(c.naam)+'</b>'+(c.beurs==='Ja'?'<span class="sub">gesproken op beurs</span>':'')+'</td><td>'+val(c.functie)+'</td><td>'+val(c.rol)+'</td><td>'+val([c.tel,c.mobiel].filter(Boolean).join('\n'))+'</td><td>'+val(c.email)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="loge">Geen extra contactpersonen bekend.</p>';
  const comp=[['Realisatiemoment',S.realisatie,30],['Categorie',S.categorie,20],['Offertewaarde',S.omvang,15],['Beslisser bereikt',S.beslisser,15],['Betrokkenheid',S.betrokkenheid,20]];
  const score='<div class="lscore"><div><div class="tot">'+esc(S.totaal??0)+'<small> / 100</small></div><div class="kl">'+esc(S.klasse||'')+'</div></div><div class="sbars">'+comp.map(([n,v,m])=>'<div class="sbar"><span>'+n+'</span><span class="tr"><i style="width:'+((+v||0)/m*100)+'%"></i></span><span>'+(+v||0)+' / '+m+'</span></div>').join('')+'</div></div>'+(S.ontbreekt?'<p class="bnote"><b>Nodig voor een beter oordeel:</b> '+esc(S.ontbreekt)+'</p>':'');
  const src=[...new Set([...(o.bronverr||[]),...(V.bronnen||[])])].filter(hrefOk).map(u=>'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(u.replace(/^https:\/\/(www\.)?/,'').slice(0,60))+'</a>').join(' · ');
  return '<header class="lhead">'+logoHtml(o,'lg lgb')+'<div><h1>'+esc(o.bedrijf)+'</h1>'+(sub?'<p class="lsub">'+sub+'</p>':'')+'<div class="ltags">'+tags+'</div></div></header>'+
    '<p class="lkey"><span><span class="kind k-act">Actie</span>wat er moet gebeuren en wat er is gedaan</span><span><span class="kind k-beurs">Van de beurs</span>genoteerd in Salzburg</span><span><span class="kind k-aanv">Aangevuld</span>'+wm+'automatisch opgezocht of berekend, niet gecontroleerd</span></p>'+
    '<div class="lgrid"><div class="lcol">'+blk('act','Vervolgactie en tijdlijn',verloop)+blk('beurs','Gesprek op de beurs',beurs)+'</div>'+
    '<div class="lcol">'+(o.ins?blk('aanv','Wanneer, omvang en grootte',insBlok(o)):'')+blk('aanv','Bedrijf en locatie',bedrijf)+(hotelinfo?blk('aanv','Renovatie, plannen en groep',hotelinfo):'')+blk('aanv','Beslissers en contactpersonen',contacten)+(src?'<p class="lsrc">Bronnen: '+src+'</p>':'')+'</div></div>';
}

let lastOv='relaties';
function show(keep){
  const h=location.hash.slice(1);
  const o=h.startsWith('lead-')?D.find(x=>keyOf(x)===h):null;
  clearMinis();
  if(!o){
    const v=h==='acties'?'acties':'relaties';lastOv=v;
    $('detail').hidden=true;$('topband').hidden=false;
    $('mapbox').hidden=$('legend').hidden=$('filters').hidden=$('overview').hidden=v!=='relaties';$('actview').hidden=v!=='acties';
    [['tabA','acties'],['tabR','relaties']].forEach(([i,k])=>{$(i).classList.toggle('on',v===k);v===k?$(i).setAttribute('aria-current','page'):$(i).removeAttribute('aria-current')});
    $('htitle').textContent=v==='acties'?'Wie doet wat en wanneer':D.length+' relaties van de beurs in Salzburg';
    v==='acties'?kpisA():kpis(view);
    document.title=(v==='acties'?'Acties':'Relaties')+' · Beursleads Salzburg 2026';
    if(v==='relaties'&&MAP)setTimeout(()=>{MAP.invalidateSize();if(!fitted){fitted=true;fitPins()}},0);
    if(keep!==true)window.scrollTo(0,0);
    return;
  }
  ['topband','filters','overview','actview'].forEach(i=>$(i).hidden=true);$('detail').hidden=false;
  const list=view.length&&view.includes(o)?view:D;cur=list.indexOf(o);
  $('pos').textContent='Relatie '+(cur+1)+' van '+list.length+(list.length!==D.length?' (selectie)':'');
  $('prev').disabled=cur<=0;$('next').disabled=cur>=list.length-1;
  $('prev').onclick=()=>{if(cur>0)location.hash=keyOf(list[cur-1])};
  $('next').onclick=()=>{if(cur<list.length-1)location.hash=keyOf(list[cur+1])};
  $('back').textContent='← '+(lastOv==='acties'?'Acties':'Relaties');
  $('lead').innerHTML=leadPage(o);initMinis($('lead'));
  document.title=o.bedrijf+' · Beursleads Salzburg 2026';
  if(keep!==true)window.scrollTo(0,0);
}

/* ---------- printen ---------- */
const safe=s=>s.replace(/[^\p{L}\p{N} ._-]/gu,'').replace(/\s+/g,' ').trim();

$('groups').addEventListener('click',e=>{const tr=e.target.closest('tr.row');if(tr&&!e.target.closest('a'))location.hash=tr.dataset.k});
const F=['q'];
/* kolomkoppen blijven staan onder de zoekbalk: hoogte van de zoekbalk doorgeven aan de stijl */
const zetFh=()=>{const f=$('filters');if(f&&!f.hidden)document.documentElement.style.setProperty('--fh',f.offsetHeight+'px')};
addEventListener('resize',zetFh);addEventListener('hashchange',()=>setTimeout(zetFh,50));setTimeout(zetFh,300);
F.forEach(i=>$(i).addEventListener('input',renderList));
$('back').addEventListener('click',()=>{location.hash=lastOv});
addEventListener('keydown',e=>{if($('detail').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||document.querySelector('dialog[open]'))return;if(e.key==='ArrowLeft')$('prev').click();if(e.key==='ArrowRight')$('next').click();if(e.key==='Escape')$('back').click()});
addEventListener('hashchange',()=>show());
$('who').addEventListener('click',e=>{if(e.target.closest('#uitlog'))window.BEURS.uitloggen()});
$('actview').addEventListener('click',e=>{
  const c=e.target.closest('.chip');if(c){AF.wie=c.dataset.w;renderActs();return}
  if(onAct(e))return;
  const tr=e.target.closest('tr.row');if(tr&&!e.target.closest('a,button'))location.hash=tr.dataset.k});
$('lead').addEventListener('click',onAct);
$('lead').addEventListener('click',e=>{const b=e.target.closest('#notebtn');if(!b)return;const f=$('noteform');f.hidden=!f.hidden;b.setAttribute('aria-expanded',String(!f.hidden));if(!f.hidden)f.tekst.focus()});
$('lead').addEventListener('submit',e=>{if(e.target.id!=='noteform')return;e.preventDefault();const o=D.find(x=>keyOf(x)===location.hash.slice(1)),t=e.target.tekst.value.trim();if(o&&t)save([{soort:'notitie',nr:o.nr,tekst:t}]).catch(()=>{})});


}
