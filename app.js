'use strict';
const DATA=['127.0.0.1','localhost'].includes(location.hostname)?'./data/':'https://raw.githubusercontent.com/Anagabrielamantilla/mt-inversion-live/live-data/data/';
let experimentRegistry=null, selectedExperiment='exp2', experimentPrefix='';
const $=id=>document.getElementById(id);
let snapshot=null, fits=null, volume=null, loadedEpoch=null, group='all', busy=false;
const colors={total:'#6c4c9a',Z:'#2463a5',T:'#087e83',observed:'#cf7937'};
const fmt=(v,n=3)=>v===null||v===undefined||!Number.isFinite(v)?'—':Number(v).toLocaleString('es-CO',{maximumFractionDigits:n});
function duration(s){if(s===null||s===undefined||!Number.isFinite(s))return '—';if(s<60)return `${fmt(s,1)} s`;return `${fmt(s/60,1)} min`;}
const config={responsive:true,displaylogo:false,modeBarButtonsToRemove:['select2d','lasso2d']};
const base={paper_bgcolor:'#fff',plot_bgcolor:'#fff',font:{family:'Arial, sans-serif',color:'#354b5b',size:13},margin:{t:30,r:20,b:55,l:65},hovermode:'closest',uirevision:'live-results'};
function axes(extra={}){return {showline:true,linecolor:'#ccd7df',gridcolor:'#edf1f4',zerolinecolor:'#dbe2e8',automargin:true,...extra};}
function plot(id,traces,layout={}){return Plotly.react(id,traces,{...base,...layout},config);}
function emptyPlot(id,message){plot(id,[],{xaxis:{visible:false},yaxis:{visible:false},annotations:[{text:message,x:.5,y:.5,xref:'paper',yref:'paper',showarrow:false,font:{size:14,color:'#647886'}}]});}
function metricRows(){const body=$('history-table').querySelector('tbody');body.replaceChildren();for(const r of snapshot.history){const tr=document.createElement('tr');for(const text of [r.epoch===0?'0 · inicial':r.epoch,fmt(r.loss),fmt(r.L_Z),fmt(r.L_T),fmt(r.WRMS_Z),fmt(r.WRMS_T),duration(r.seconds)]){const td=document.createElement('td');td.textContent=text;tr.append(td)}body.append(tr)}}
function renderStatus(){const s=snapshot;const states={running:'En ejecución',completed:'Ejecución terminada',failed:'Ejecución detenida por error',interrupted:'Proceso no disponible',stopped:'Ejecución detenida',pending:'Preparando'};const phase={physical_forward_adjoint:'Forward y adjunto MT',network_vjp:'Gradiente y actualización de la red'};
$('state').textContent=states[s.state]||s.state;$('state').classList.toggle('failed',['failed','interrupted'].includes(s.state));$('phase').textContent=phase[s.phase]||'Último estado registrado';
const date=new Date(s.published_at);$('updated').textContent=`Última publicación: ${new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Bogota'}).format(date)} · Bogotá`;
const age=(Date.now()-date.getTime())/60000;
$('notice').textContent=age>15&&s.state==='running'?`La última instantánea tiene ${fmt(age,0)} minutos. Puede haber una interrupción en el publicador; esto no confirma que el cálculo haya terminado.`:s.error?s.error:s.state==='completed'?'El presupuesto de esta ejecución terminó. Esto no equivale por sí solo a convergencia física.':'Resultados preliminares de ajuste observado. La reconstrucción puede cambiar durante el entrenamiento.';
$('evaluations').textContent=`${s.history.length} / ${s.planned_evaluations}`;$('epoch-label').textContent=`${s.state==='running'?'Evaluando época':'Última época'} ${s.current_epoch} · 0 = inicial`;
$('epoch-time').textContent=duration(s.epoch_seconds_mean??s.epoch_seconds_estimate);$('epoch-time-note').textContent=s.epoch_seconds_mean!==null?`Media medida · última ${duration(s.epoch_seconds_last)}`:'Estimación provisional · época aún incompleta';
$('wrms-z').textContent=fmt(s.best_metrics?.WRMS_Z);$('wrms-t').textContent=fmt(s.best_metrics?.WRMS_T);$('run-size').textContent=`${fmt(s.mesh_cells,0)} celdas · ${s.station_count} estaciones`;
$('frequency-progress').textContent=`Época ${s.current_epoch}: ${s.frequency_completed} / ${s.frequency_total} frecuencias`;$('device').textContent=s.gpu||'GPU';$('progress').max=s.frequency_total;$('progress').value=s.frequency_completed;
$('timing-note').textContent=s.timing_note;$('method-details').textContent=`${fmt(s.active_cells,0)} celdas de tierra activas; ${s.frequency_total} de las 36 frecuencias disponibles. Red de ${fmt(s.method.parameters,0)} parámetros, Adam con tasa ${s.method.learning_rate}. El presupuesto inicial es de ${s.planned_evaluations} evaluaciones.`;
renderComparison();metricRows();if(s.history.length){const traces=[['loss','Total',colors.total],['L_Z','Z',colors.Z],['L_T','T',colors.T]].map(([key,name,color])=>({x:s.history.map(r=>r.epoch),y:s.history.map(r=>r[key]),name,type:'scatter',mode:'lines+markers',line:{color,width:2.5},marker:{size:6}}));plot('loss-chart',traces,{xaxis:axes({title:'Época · actualizaciones previas (0 = inicial)',dtick:1}),yaxis:axes({title:'Pérdida normalizada',type:'log'}),legend:{orientation:'h',x:0,y:1.16}})}else emptyPlot('loss-chart','Esperando la primera evaluación completa de las diez frecuencias');
renderTimings();}
function renderTimings(){const t=snapshot.timings;const tbody=$('timing-table').querySelector('tbody');tbody.replaceChildren();for(const r of t){const tr=document.createElement('tr');for(const val of [r.epoch,r.period_s.toExponential(4),fmt(1/r.period_s,4),fmt(r.seconds,2),fmt(r.seconds/60,2)]){const td=document.createElement('td');td.textContent=val;tr.append(td)}tbody.append(tr)}if(!t.length){emptyPlot('time-chart','Todavía no hay frecuencias completadas');return}const epochs=[...new Set(t.map(r=>r.epoch))];const periods=snapshot.periods_s;const matrix=epochs.map(epoch=>periods.map(p=>{const row=t.find(r=>r.epoch===epoch&&Math.abs(Math.log10(r.period_s/p))<1e-7);return row?row.seconds/60:null}));plot('time-chart',[{type:'heatmap',x:periods.map(p=>p.toExponential(2)),y:epochs.map(e=>'Época '+e),z:matrix,colorscale:'Blues',colorbar:{title:'Minutos',thickness:12},hoverongaps:false,hovertemplate:'%{y}<br>Período %{x} s<br>%{z:.2f} minutos<extra></extra>'}],{margin:{t:20,r:80,b:85,l:85},xaxis:axes({title:'Período (s) · blanco = pendiente',type:'category',tickangle:-35}),yaxis:axes({title:'Época',type:'category',autorange:'reversed'})})}
function renderModel(){if(!volume)return;$('model-empty').hidden=true;$('model-content').hidden=false;$('model-caption').textContent=`Mejor modelo evaluado: época ${volume.epoch}${volume.epoch===0?' · modelo inicial homogéneo, aún sin actualizaciones':''}. Deslice cada control para explorar el volumen.`;
const x=volume.x_north_km,y=volume.y_east_km,z=volume.depth_km;const ix=+$('slice-x').value,iy=+$('slice-y').value,iz=+$('slice-z').value;const isRho=$('field').value==='rho';const transform=v=>v===null?null:isRho?-v:v;const units=isRho?'ρ (Ω·m)':'σ (S/m)';
const heat=(xx,yy,zz)=>({type:'heatmap',x:xx,y:yy,z:zz,zauto:true,colorscale:isRho?'RdBu':'Viridis',reversescale:isRho,colorbar:{title:{text:'log₁₀ '+units,side:'right'},len:.85,thickness:10},hoverongaps:false,hovertemplate:'%{x:.2f}, %{y:.2f} km<br>log₁₀ '+units+' = %{z:.3f}<extra></extra>'});
$('value-x').textContent=`x = ${fmt(x[ix],2)} km`;$('value-y').textContent=`y = ${fmt(y[iy],2)} km`;$('value-z').textContent=`z = ${fmt(z[iz],2)} km`;
const sections=[['model-x',`x = ${fmt(x[ix],2)} km`,y,z,z.map((_,k)=>y.map((_,j)=>transform(volume.log10_conductivity[ix][j][k]))),'Este (km)','Profundidad relativa (km)',true],['model-y',`y = ${fmt(y[iy],2)} km`,x,z,z.map((_,k)=>x.map((_,i)=>transform(volume.log10_conductivity[i][iy][k]))),'Norte (km)','Profundidad relativa (km)',true],['model-z',`z = ${fmt(z[iz],2)} km`,y,x,x.map((_,i)=>y.map((_,j)=>transform(volume.log10_conductivity[i][j][iz]))),'Este (km)','Norte (km)',false]];
for(const [id,title,xx,yy,zz,xlabel,ylabel,depth]of sections){const traces=[heat(xx,yy,zz)];if(!depth)traces.push({type:'scatter',mode:'markers',x:volume.station_east_km,y:volume.station_north_km,marker:{size:3,color:'#111'},name:'Estaciones',showlegend:false,hoverinfo:'skip'});plot(id,traces,{title:{text:title,font:{size:15}},margin:{t:45,r:60,b:55,l:65},xaxis:axes({title:xlabel}),yaxis:axes({title:ylabel,...depth?{autorange:'reversed'}:{}})});}
$('model-reference').textContent=`Profundidad relativa a la cota mediana de los receptores (${fmt(volume.reference_elevation_m,0)} m s. n. m.). Escala de color logarítmica automática e independiente para cada corte, sin límites fijos. Celdas originales en el área de las estaciones + 3 km; no se muestra el relleno lateral completo. Blanco = aire.`;}
function renderFits(){if(!fits)return;const selected=$('station').value;const station=fits.stations.find(s=>s.name===selected)||fits.stations[0];$('fits-empty').hidden=true;const container=$('fit-charts');container.replaceChildren();for(let j=0;j<12;j++){if(group==='Z'&&j>=8||group==='T'&&j<8)continue;const div=document.createElement('div');div.className='fit-plot';div.id=`fit-${j}`;container.append(div);const traces=[{x:fits.periods,y:station.observed[j],error_y:{type:'data',array:station.errors[j],visible:true,color:colors.observed,thickness:1,width:3},name:'Observado',mode:'markers',type:'scatter',marker:{color:colors.observed,size:6}},{x:fits.periods,y:station.predicted[j],name:'Forward del modelo',mode:'lines+markers',type:'scatter',line:{color:colors.Z,width:2},marker:{size:4}}];if($('show-excluded').checked&&station.excluded_observed)traces.push({x:fits.periods,y:station.excluded_observed[j],error_y:{type:'data',array:station.excluded_errors[j],visible:true,color:'#a6adb4',thickness:1},name:'Excluido por QC',mode:'markers',type:'scatter',marker:{color:'#9aa5ae',symbol:'x',size:7}});plot(div.id,traces,{title:{text:`${fits.components[j]} · ${station.wrms[j]===null?'sin datos observados':'WRMS '+fmt(station.wrms[j],2)}`,font:{size:15}},margin:{t:50,r:20,b:60,l:75},xaxis:axes({type:'log',title:'Período (s)'}),yaxis:axes({title:fits.units[j],exponentformat:'e'}),showlegend:j===0,legend:{orientation:'h',y:1.1,font:{size:11}}})} }
function checkTime(){return new Intl.DateTimeFormat('es-CO',{timeStyle:'medium',timeZone:'America/Bogota'}).format(new Date());}
function activeComputation(s){
  if(s.state!=='running')return '';
  if(s.phase==='network_vjp')return 'El servidor está calculando el gradiente y actualizando la red.';
  const next=s.periods_s?.[s.frequency_completed];
  return next!==undefined?`El servidor sigue calculando la frecuencia ${s.frequency_completed+1} de ${s.frequency_total} (período ${fmt(next,3)} s).`:'El cálculo continúa en el servidor.';
}
async function fetchData(name){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
  try{
    const response=await fetch(`${DATA}${experimentPrefix}${name}?t=${Date.now()}`,{cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error(`HTTP ${response.status}`);
    return await response.json();
  }finally{clearTimeout(timer)}
}
async function refresh(manual=false){
  if(busy){if(manual)$('refresh-feedback').textContent='Ya hay una consulta en curso. Esperando la respuesta.';return}
  busy=true;const button=$('refresh');button.disabled=true;button.textContent='Consultando…';
  $('refresh-feedback').textContent='Consultando la última instantánea publicada…';
  try{
    const previousRevision=snapshot?.revision;
    const next=await fetchData('status.json');const changed=previousRevision!==next.revision;
    snapshot=next;renderStatus();
    if(next.model_available&&(manual||loadedEpoch!==next.model_epoch)){
      const [f,v]=await Promise.all([fetchData('fits.json'),fetchData('model.json')]);
      if(f.epoch!==v.epoch||f.epoch!==next.model_epoch)throw Error('Instantánea en actualización');
      const epochChanged=loadedEpoch!==f.epoch;
      const previousStation=$('station').value;
      fits=f;volume=v;loadedEpoch=f.epoch;
      $('station').replaceChildren();
      for(const station of fits.stations){const option=document.createElement('option');option.value=station.name;option.textContent=station.name;$('station').append(option)}
      $('station').disabled=false;
      $('station').value=fits.stations.some(s=>s.name===previousStation)?previousStation:fits.stations.find(s=>s.name==='MC0042')?.name||fits.stations[0].name;
      for(const [id,values]of [['x',v.x_north_km],['y',v.y_east_km],['z',v.depth_km]]){
        const input=$(`slice-${id}`);input.max=values.length-1;
        if(epochChanged)input.value=id==='z'?values.reduce((best,val,i)=>Math.abs(val-2)<Math.abs(values[best]-2)?i:best,0):Math.floor(values.length/2);
      }
      renderModel();renderFits();
    }
    const outcome=changed?'Instantánea actualizada.':'No hay resultados nuevos publicados.';
    $('refresh-feedback').textContent=`Comprobado a las ${checkTime()} · ${outcome} ${activeComputation(next)}`;
  }catch(error){
    $('refresh-feedback').textContent=`Consulta fallida a las ${checkTime()}. Puede volver a intentarlo.`;
    $('notice').textContent=snapshot?'No se pudo descargar una instantánea nueva. Se conservan los últimos resultados visibles.':'No se pudo consultar el estado público. Puede volver a intentarlo con Actualizar ahora.';
    console.error(error);
  }finally{busy=false;button.disabled=false;button.textContent='Actualizar ahora'}
}
$('refresh').addEventListener('click',()=>refresh(true));
$('station').addEventListener('change',renderFits);$('field').addEventListener('change',renderModel);for(const id of ['x','y','z'])$(`slice-${id}`).addEventListener('input',renderModel);for(const b of document.querySelectorAll('[data-group]'))b.addEventListener('click',()=>{group=b.dataset.group;document.querySelectorAll('[data-group]').forEach(e=>e.classList.toggle('active',e===b));renderFits()});initializeExperiments();setInterval(()=>refresh(false),60000);

function renderComparison(){
 const panel=$('comparison-panel');panel.replaceChildren();
 const c=snapshot?.same_mask_comparison;if(!c)return;
 const title=document.createElement('h3');title.textContent='Comparación a igual máscara · mejores modelos evaluados';panel.append(title);
 const table=document.createElement('table');table.className='comparison-table';
 const head=document.createElement('tr');for(const value of ['Conjunto','Valores reales','WRMS Exp1','WRMS Exp2']){const th=document.createElement('th');th.textContent=value;head.append(th)}table.append(head);
 for(const g of ['Z','T'])for(const [key,label]of [['retained','retenidos'],['all_original','todos los originales'],['excluded','excluidos']]){const row=c[g]?.[key];if(!row?.count_real)continue;const tr=document.createElement('tr');for(const value of [g+' · '+label,row.count_real,fmt(row.exp1),fmt(row.exp2)]){const td=document.createElement('td');td.textContent=value;tr.append(td)}table.append(tr)}panel.append(table);
 const note=document.createElement('p');note.className='small muted';note.textContent='Exp1 tiene 20 evaluaciones; Exp2 tiene '+snapshot.history.length+'. Los datos excluidos no son validación independiente: las MLP congeladas fueron entrenadas antes del filtro. Revisar también la comparación a igual época.';panel.append(note);
}
function renderRecipe(item){
 $('exp1-report').hidden=item.id!=='exp1';
 $('selected-experiment').textContent=item.name+' · resultados seleccionados';
 const container=$('reproduction-content');container.replaceChildren();
 const description=document.createElement('p');description.textContent=item.description;container.append(description);
 const note=document.createElement('p');note.textContent='Acceso: configuración, métricas y resultados son públicos. El paquete completo con código, datos, malla, operador y checkpoint permanece en el GitHub privado; requiere autorización al repositorio. La reproducción independiente necesita ese paquete.';container.append(note);
 const links=document.createElement('div');links.className='recipe-links';
 for(const [label,url]of [['Descargar configuración pública',DATA+item.metadata_path],['Paquete completo de reproducción (privado)',item.bundle_url],['Código y documentación (privado)',item.source_url],['Métricas y tiempos',DATA+item.path+'status.json']]){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noreferrer';links.append(a)}container.append(links);
 for(const [label,content]of [['Configuración',JSON.stringify(item.configuration,null,2)],['Cómo reproducir',item.recipe],['SHA-256 de los insumos y del código',JSON.stringify(item.hashes,null,2)],['Entorno y limitaciones',item.environment]]){const h=document.createElement('h3');h.textContent=label;const pre=document.createElement('pre');pre.textContent=content;container.append(h,pre)}
 $('evaluation-download').href=DATA+'evaluation.md';
 for(const card of $('experiment-cards').children)card.classList.toggle('active',card.dataset.experiment===item.id);
}
async function chooseExperiment(id,openRecipe=true){
 if(busy){$('selected-experiment').textContent='Esperando que termine la consulta actual para cambiar de experimento.';return}const item=experimentRegistry.experiments.find(x=>x.id===id);if(!item)return;
 selectedExperiment=id;experimentPrefix=item.path;$('experiment-recipe').open=openRecipe;$('download-status').href=DATA+item.path+'status.json';snapshot=null;fits=null;volume=null;loadedEpoch=null;
 $('model-content').hidden=true;$('model-empty').hidden=false;$('fits-empty').hidden=false;$('fit-charts').replaceChildren();$('station').disabled=true;
 $('comparison-panel').replaceChildren();renderRecipe(item);history.replaceState(null,'','#'+id);await refresh(true);
}
async function initializeExperiments(){
 $('show-excluded').addEventListener('change',renderFits);
 try{const response=await fetch(DATA+'experiments.json?t='+Date.now(),{cache:'no-store'});if(!response.ok)throw Error('Experiments HTTP '+response.status);experimentRegistry=await response.json();
 for(const item of experimentRegistry.experiments){const button=document.createElement('button');button.className='experiment-card';button.dataset.experiment=item.id;const title=document.createElement('strong');title.textContent=item.name;const text=document.createElement('span');text.textContent=item.short;button.append(title,text);button.addEventListener('click',()=>chooseExperiment(item.id));$('experiment-cards').append(button)}
 const initial=experimentRegistry.experiments.some(x=>x.id===location.hash.slice(1))?location.hash.slice(1):experimentRegistry.default;await chooseExperiment(initial,false);
 }catch(error){console.error(error);$('selected-experiment').textContent='No se pudo cargar el historial; mostrando la corrida principal.';await refresh(false)}
}
