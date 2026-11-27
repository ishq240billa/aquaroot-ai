export const soils={Sandy:{fc:.18,wp:.07},Loam:{fc:.30,wp:.14},Clay:{fc:.39,wp:.22}};
export const crops={Tomato:{initial:.60,mid:1.15,late:.80},Maize:{initial:.30,mid:1.20,late:.60},Wheat:{initial:.35,mid:1.15,late:.40},Potato:{initial:.50,mid:1.15,late:.75}};
export const sample=[4.8,5.2,4.5,4.1,5,5.3,4.8].map((et,i)=>({date:`Day ${i+1}`,et,rain:[0,0,10,4,0,0,0][i]}));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function fit(samples,depth,kc){if(samples.length<3)return 1; let xy=0,xx=0;for(const [et,drop] of samples){if(!Number.isFinite(et)||!Number.isFinite(drop)||et<=0||drop<0)throw Error('Learning pairs must be positive ET₀ and nonnegative moisture drops.');const x=et*kc;xy+=x*drop/100*depth*10;xx+=x*x;}return clamp(xy/xx,.6,1.4);}
export function simulate(p,forecast,mode,rainFactor=1){
 const {fc,wp}=soils[p.soil],kc=crops[p.crop][p.stage],depth=p.depth*10,max=fc*depth,min=wp*depth,threshold=max-.45*(max-min);let water=clamp(p.moisture/100*depth,0,max),total=0,stress=0,rows=[];
 for(let i=0;i<forecast.length;i++){const d=forecast[i];const demand=d.et*kc*(mode==='adaptive'?p.multiplier:1);const rain=d.rain*rainFactor*.8;const plannedRain=mode==='adaptive'?d.rain*.8:0;const target=mode==='adaptive'?threshold+.15*(max-min):max;let net=0;
 if(mode==='baseline'){if(water<threshold)net=max-water;}else if(water-demand+plannedRain<threshold){net=Math.max(0,target-water+demand-plannedRain);}
 net=Math.min(net,Math.max(0,max-water),p.budget*p.eff/100/p.area);const liters=net*p.area/(p.eff/100);const afterIrrigation=water+net; // Rain and ET are simplified daily totals, not hourly dynamics.
 water=clamp(Math.min(max,afterIrrigation+rain)-d.et*kc*p.multiplier,0,max);const stressed=water<threshold;total+=liters;stress+=Number(stressed);rows.push({date:d.date,moisture:water/depth*100,liters,minutes:liters/p.flow,stress:stressed,rain:d.rain*rainFactor});}
 return {rows,total,stress,threshold:threshold/depth*100,wilting:min/depth*100};}
export function validate(p){for(const [k,lo,hi] of [['area',1,1e6],['depth',10,150],['flow',.1,1e5],['budget',0,1e8],['eff',30,100],['moisture',0,65]])if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw Error(`Check ${k}: allowed range ${lo}–${hi}.`);if(!soils[p.soil]||!crops[p.crop]?.[p.stage])throw Error('Invalid crop or soil.');}
export function cases(){return [{name:'Dry week',weather:sample.map(d=>({...d,rain:0})),factor:1},{name:'Rain arrives',weather:sample,factor:1},{name:'Forecast fails',weather:sample,factor:0}];}
