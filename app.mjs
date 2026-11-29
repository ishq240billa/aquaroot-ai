import {soils,crops,sample,fit,simulate,validate,cases} from './model.mjs';
const $=id=>document.getElementById(id), n=id=>$(id).value.trim()===''?NaN:Number($(id).value), f=x=>Number(x).toLocaleString('en-US',{maximumFractionDigits:1});
let weather=sample, live=false, plan=null, timer=null, position=0, places=[];
function profile(){const p={crop:$('crop').value,stage:$('stage').value,soil:$('soil').value,area:n('area'),depth:n('depth'),flow:n('flow'),budget:n('budget'),eff:n('eff'),moisture:n('moisture')};validate(p);const lines=$('samples').value.trim();const pairs=lines?lines.split(/\n/).map(s=>s.split(',').map(v=>v.trim()===''?NaN:Number(v))):[];if(pairs.some(a=>a.length!==2||!Number.isFinite(a[0])||!Number.isFinite(a[1])||a[0]<=0||a[1]<0))throw Error('Enter valid ET₀, moisture drop pairs.');p.multiplier=fit(pairs,p.depth,crops[p.crop][p.stage]);return p;}
function sensor(){const m=n('moisture');$('moistbar').style.width=`${Math.max(0,Math.min(100,m/65*100))}%`;$('sensorinfo').textContent=`${$('source').value==='sim'?'Simulated':'User-entered, not automatically verified'} reading · ${Number.isFinite(m)?f(m):'—'}% VWC · ${$('soil').value} soil`;}
function invalidate(){stop('Inputs changed. Recalculate before simulation.');plan=null;$('result').replaceChildren();$('simulate').disabled=true;$('download').disabled=true;sensor();}
function stop(message='Virtual valve closed. Schedule cancelled.'){clearTimeout(timer);timer=null;$('valve').textContent=message;$('simulate').disabled=!plan||position>=plan.rows.length;}
function showWeather(current){$('current').replaceChildren();for(const [name,value] of [['Temperature',current?.temperature_2m],['Humidity',current?.relative_humidity_2m],['Wind',current?.wind_speed_10m]]){const el=document.createElement('div');el.className='metric';const b=document.createElement('b');b.textContent=Number.isFinite(value)?`${f(value)}${name==='Temperature'?'°C':name==='Humidity'?'%':' km/h'}`:'—';el.append(b,document.createTextNode(name));$('current').append(el);}$('forecast').replaceChildren();for(const d of weather){const el=document.createElement('div');el.className='day';const b=document.createElement('b');b.textContent=d.date;el.append(b,document.createTextNode(`${f(d.rain)} mm rain · ${f(d.et)} ET₀`));$('forecast').append(el);}}
async function json(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(`Provider HTTP ${r.status}`);return r.json();}
$('search').onclick=async()=>{const q=$('city').value.trim();if(q.length<2){$('weatherstatus').textContent='Enter at least two letters.';return;}$('search').disabled=true;$('weatherstatus').textContent='Searching…';$('places').hidden=true;$('load').hidden=true;try{const d=await json('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:q,count:'10',language:'en',format:'json'}));places=d.results??[];$('places').replaceChildren();places.forEach((p,i)=>$('places').add(new Option([p.name,p.admin1,p.country].filter(Boolean).join(', '),i)));$('places').hidden=!places.length;$('load').hidden=!places.length;$('weatherstatus').textContent=places.length?'Choose a location and load forecast.':'No matches; try a nearby town.';}catch(e){$('weatherstatus').textContent=`Search unavailable: ${e.message}. Existing weather unchanged.`;}finally{$('search').disabled=false;}};
$('load').onclick=async()=>{const p=places[Number($('places').value)];if(!p)return;$('load').disabled=true;$('weatherstatus').textContent='Fetching forecast…';try{const d=await json('https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:p.latitude,longitude:p.longitude,current:'temperature_2m,relative_humidity_2m,wind_speed_10m',daily:'precipitation_sum,et0_fao_evapotranspiration',timezone:'auto',forecast_days:'7'}));const rows=d.daily?.time?.map((date,i)=>({date,rain:d.daily.precipitation_sum[i],et:d.daily.et0_fao_evapotranspiration[i]}));if(rows?.length!==7||rows.some(x=>!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(x.rain)||!Number.isFinite(x.et)||x.et<0||x.rain<0))throw Error('Incomplete forecast');weather=rows;live=true;$('weatherbadge').textContent='LIVE FORECAST';$('weatherstatus').textContent=`${p.name}, ${p.country} · Open-Meteo · retrieved ${new Date().toLocaleString()} · modeled forecast, not field sensor data`;showWeather(d.current);invalidate();}catch(e){$('weatherstatus').textContent=`Forecast unavailable (${e.message}). ${live?'Previous forecast retained; check its dates.':'Sample weather retained; not live.'}`;}finally{$('load').disabled=false;}};
const summary=(name,r)=>`<article><h3>${name}</h3><b>${f(r.total)} L</b> scheduled water<br>${r.stress} / 7 days below moisture threshold</article>`;
function table(rows){return `<div class="tablewrap"><table><thead><tr><th>Day</th><th>Water (L)</th><th>Valve (min)</th><th>End moisture</th><th>Stress proxy</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.date}</td><td>${f(r.liters)}</td><td>${f(r.minutes)}</td><td>${f(r.moisture)}%</td><td>${r.stress?'Below threshold':'Within target'}</td></tr>`).join('')}</tbody></table></div>`;}
function chart(a,b){const pt=(r,i)=>`${45+i*75},${175-r.moisture*2.5}`;return `<svg class="chart" viewBox="0 0 560 200" role="img" aria-label="Projected soil moisture, adaptive and baseline"><text x="12" y="15" font-size="10">VWC %</text>${[0,20,40,60].map(v=>`<line x1="45" y1="${175-v*2.5}" x2="500" y2="${175-v*2.5}" stroke="#dce5d9"/><text x="15" y="${179-v*2.5}" font-size="10">${v}</text>`).join('')}<line x1="45" y1="${175-b.threshold*2.5}" x2="500" y2="${175-b.threshold*2.5}" stroke="#bc793c" stroke-dasharray="4 4"/><polyline points="${a.rows.map(pt).join(' ')}" fill="none" stroke="#879eac" stroke-width="3"/><polyline points="${b.rows.map(pt).join(' ')}" fill="none" stroke="#17694f" stroke-width="3"/>${b.rows.map((r,i)=>`<text x="${40+i*75}" y="192" font-size="10">D${i+1}</text>`).join('')}</svg><p class="muted">Green: adaptive · Gray: baseline · Dashed: stress threshold</p>`;}
$('plan').onclick=()=>{try{const p=profile(),factor=n('rain'),a=simulate(p,weather,'baseline',factor),b=simulate(p,weather,'adaptive',factor);stop();plan=b;position=0;$('error').textContent='';$('result').innerHTML=`<p class="muted">${live?'Retrieved forecast':'Synthetic sample weather'} · ${$('source').value==='sim'?'simulated':'manual'} soil reading · demand multiplier ${f(p.multiplier)} (1 = default). Model estimates only.</p><div class="comparison">${summary('A / Fixed threshold',a)}${summary('B / Forecast-aware',b)}</div>${chart(a,b)}<h3>Adaptive valve schedule</h3>${table(b.rows)}<p class="muted">Runtime = gross liters ÷ system flow. Daily moisture is capped at field capacity; stress is an end-of-day proxy, not a yield prediction.</p>`;$('simulate').disabled=false;$('download').disabled=false;$('valve').textContent='Virtual valve closed. Schedule ready.';}catch(e){$('error').textContent=e.message;}};
$('simulate').onclick=()=>{if(!plan||timer||position>=plan.rows.length)return;const row=plan.rows[position++];$('simulate').disabled=true;if(!row.minutes){$('valve').textContent=`${row.date}: no irrigation scheduled; valve remains closed.`;$('simulate').disabled=position>=plan.rows.length;return;}$('valve').textContent=`${row.date}: virtual valve OPEN · ${f(row.minutes)} min scheduled (2-second demo).`;timer=setTimeout(()=>{timer=null;$('valve').textContent=`${row.date}: virtual valve CLOSED · simulation complete.`;$('simulate').disabled=position>=plan.rows.length;},2000);};$('stop').onclick=()=>{stop();plan=null;$('simulate').disabled=true;$('download').disabled=true;};
$('download').onclick=()=>{if(!plan)return;const csv='date,estimated_liters,estimated_minutes,end_moisture_percent,below_threshold\n'+plan.rows.map(r=>[r.date,r.liters.toFixed(2),r.minutes.toFixed(2),r.moisture.toFixed(2),r.stress].join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='aquaroot-simulated-schedule.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const benchmarkProfile={soil:'Loam',crop:'Tomato',stage:'mid',area:1000,depth:40,flow:50,budget:10000,eff:90,moisture:22,multiplier:1};
$('benchmark').onclick=()=>{$('bench').innerHTML=`<div class="tablewrap"><table><thead><tr><th>Synthetic case</th><th>A liters</th><th>B liters</th><th>A stress days</th><th>B stress days</th></tr></thead><tbody>${cases().map(c=>{const a=simulate(benchmarkProfile,c.weather,'baseline',c.factor),b=simulate(benchmarkProfile,c.weather,'adaptive',c.factor);return `<tr><td>${c.name}</td><td>${f(a.total)}</td><td>${f(b.total)}</td><td>${a.stress}</td><td>${b.stress}</td></tr>`;}).join('')}</tbody></table></div><p class="muted">Fixed 1,000 m² tomato field; identical scenario inputs. No real-world savings claimed.</p>`;};
// Reuse one SDK client. Each explicit synthetic test gets a fresh identity.
let experimentClient = null;
let experimentEnvironment = null;
let experimentRunning = false;

async function connectExperiment(environmentID) {
  if (experimentClient) {
    if (environmentID !== experimentEnvironment) {
      throw Error('Reload the page before changing the Flagsmith environment.');
    }
    return experimentClient;
  }
  const {createFlagsmithInstance} = await import('https://esm.sh/@flagsmith/flagsmith@12.5.0');
  const client = createFlagsmithInstance();
  try {
    await client.init({environmentID, enableEvents:true, cacheFlags:false});
  } catch (error) {
    await client.close(0);
    throw error;
  }
  experimentClient = client;
  experimentEnvironment = environmentID;
  return client;
}

$('flagrun').onclick = async () => {
  if (experimentRunning) return;
  const key = $('flagkey').value.trim();
  if (!key || key.startsWith('ser.')) {
    $('flagstatus').textContent = 'Enter the client environment ID, never a server/admin key.';
    return;
  }
  experimentRunning = true;
  $('flagrun').disabled = true;
  $('flagstatus').textContent = 'Checking the experiment and evaluating one synthetic case...';
  try {
    const client = await connectExperiment(key);
    const identity = 'aquaroot-synthetic-' + crypto.randomUUID();
    // identify() refreshes the flags for this test; reinitialising a singleton is unnecessary.
    await client.identify(identity);
    if (client.loadingState?.source !== 'SERVER' || !client.eventsEnabled) {
      throw Error('A fresh server assignment with events enabled could not be verified. No outcome events were recorded.');
    }
    const flag = client.getAllFlags().irrigation_strategy;
    const mode = flag?.value;
    if (!flag?.enabled || flag.experiment?.inExperiment !== true ||
        !Number.isFinite(flag.experiment.id) ||
        typeof flag.variant !== 'string' || !flag.variant.trim() ||
        !['baseline','adaptive'].includes(mode)) {
      throw Error('No active enrolled baseline/adaptive variation. Check the environment, running experiment and variant keys.');
    }
    if (client.getContext().identity?.identifier !== identity) {
      throw Error('The test identity was not applied. No outcome events were recorded.');
    }
    // The SDK records $flag_exposure for this exact identified test.
    client.getExperimentFlag('irrigation_strategy');
    const list = cases();
    const c = list[Math.floor(Math.random() * list.length)];
    const result = simulate(benchmarkProfile, c.weather, mode, c.factor);

    // Preserve the existing experiment rule. Do not turn a failed plan into a conversion.
    const success = result.stress === 0 && result.total <= 35000;
    const metadata = {
      synthetic:true, scenario:c.name, strategy:mode,
      experiment_id:flag.experiment.id, instrumentation_version:2
    };
    const event = (name, value) => client.trackEvent(name, {identifier:identity, value, metadata});

    // Record objective outcomes for every evaluated plan, including failed plans.
    // These numeric events require Mean metrics, not Occurrence success metrics.
    event('irrigation_water_liters', result.total);
    event('irrigation_stress_days', result.stress);
    event('irrigation_plan_evaluated', success ? 1 : 0);
    if (success) event('irrigation_plan_success', 1);

    await client.flushEvents();
    const failures = [
      ...(result.total > 35000 ? ['water exceeds the 35,000 L experiment limit'] : []),
      ...(result.stress > 0 ? ['one or more days fall below the moisture threshold'] : [])
    ];
    $('flagstatus').textContent =
      'Synthetic test: ' + mode + ' / ' + c.name + '. ' +
      f(result.total) + ' L; ' + result.stress + ' below-threshold days. ' +
      'Original success rule: ' + (success ? 'PASS.' : 'FAIL (' + failures.join('; ') + ').') + ' ' +
      'Outcome events queued: water, stress days, evaluated (value ' + (success ? 1 : 0) + '). ' +
      'irrigation_plan_success: ' + (success ? 'queued.' : 'not sent because the rule was not met.') + ' ' +
      'Flush requested; confirm warehouse receipt separately. Identity: ' + identity;
  } catch (error) {
    $('flagstatus').textContent = 'Test not completed: ' + (error instanceof Error ? error.message : String(error));
  } finally {
    experimentRunning = false;
    $('flagrun').disabled = false;
  }
};
for(const id of ['crop','stage','soil','area','depth','flow','budget','eff','source','moisture','samples','rain'])$(id).addEventListener('input',invalidate);sensor();showWeather();$('plan').click();

