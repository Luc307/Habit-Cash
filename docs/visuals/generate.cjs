// Current MVP design reference. Static documentation, not app implementation.
/* global __dirname */
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const out=__dirname;
const C={bg:'#10264B',tile:'#17345D',line:'#3B5274',grid:'#293F63',white:'#FFFFFF',neon:'#80FFE8',black:'#050B16',empty:'#243A5D'};
let serial=0;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;');
const text=(x,y,s,size=16,weight=400,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="#FFFFFF" ${extra}>${esc(s)}</text>`;
const box=(x,y,w,h,color,rx=0,stroke='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${color}" stroke="${stroke}"/>`;
const line=(x,y,w,color=C.line)=>`<path d="M${x} ${y}h${w}" fill="none" stroke="${color}"/>`;
const circle=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
function svg(w,h,s,title){return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${esc(title)}</title><style>text{font-family:Arial,Helvetica,sans-serif;font-variant-numeric:tabular-nums}</style>${s}</svg>`;}
function status(){return text(29,37,'9:41',12,700)+text(300,37,'5G  100%',10);}
function divider(y){return line(28,y,334)+box(28,y-1,14,2,C.neon);}
function heading(s,size=72){let h=status();if(s.startsWith('$')){const [whole,cents]=s.slice(1).split('.');h+=text(27,153,'$'+whole,98,900,'letter-spacing="-5"')+text(27+(whole.length+1)*64,149,'.'+cents,49,800,'letter-spacing="-2"');}else h+=text(27,145,s,size,900,'letter-spacing="-2.5"');return h+divider(185);}
function cut(x,y,w,h,fill,stroke=C.line){return '<path d="M'+x+' '+y+'H'+(x+w-7)+'L'+(x+w)+' '+(y+7)+'V'+(y+h)+'H'+(x+7)+'L'+x+' '+(y+h-7)+'Z" fill="'+fill+'" stroke="'+stroke+'"/>';}

function nav(active,y=812){
 let s=box(0,y,390,88,C.bg)+line(26,y,338);
 const paths=['M-8 0l8-7 8 7v9H2V3h-4v6h-6Z','M-8-7h5v5h-5Zm9 0h7v5H1ZM-8 3h5v5h-5Zm9 0h7v5H1Z','M-8 8V-7M-8 8H9M-5 3l5-5 4 2 5-7','M-5-7H5v7c0 7-10 7-10 0ZM-5-4h-4v4l5 2M5-4h4v4L4 2M0 5v4M-5 9H5'];
 ['Home','Habits','Tracking','Competitive'].forEach((v,i)=>{const x=53+i*95;s+=`<path transform="translate(${x} ${y+25})" d="${paths[i]}" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/>`+text(x,y+52,v,11,i===active?700:400,'text-anchor="middle"');if(i===active)s+=box(x-11,y+64,22,3,C.neon);});
 return s+box(145,y+79,100,4,C.white,2);
}
function phone(body,active=0,height=900){const id='clip'+(++serial);return `<defs><clipPath id="${id}">${box(0,0,390,height,'#FFF',33)}</clipPath></defs>`+box(-5,-5,400,height+10,C.black,39)+`<g clip-path="url(#${id})">${box(0,0,390,height,C.bg)}${body}${nav(active,height-88)}</g>`;}
function axisTop(values){const peak=Math.max(1,...values)*1.08,magnitude=10**Math.floor(Math.log10(peak)),normal=peak/magnitude;return [1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v>=normal)*magnitude;}
function chart(selected=-1,latest=121,single=false,scale="auto"){
 const x=62,y=231,w=294,h=243,vals=single?[100]:[100,106,106,112,106,112,118,latest],span=Math.max(4,Math.max(...vals)-Math.min(...vals)),pad=span*.15,bottom=scale==="zero"?0:Math.max(0,Math.floor((Math.min(...vals)-pad)/10)*10),top=scale==="zero"?axisTop(vals):Math.ceil((Math.max(...vals)+pad)/10)*10,yv=v=>y+h-(v-bottom)/(top-bottom)*h;
 let s='<path d="M'+x+' '+(y-7)+'V'+(y+h)+'H'+(x+w+3)+'" fill="none" stroke="'+C.line+'" stroke-width="1.2"/>';
 (scale==="zero"?[0,top/3,top*2/3,top]:[bottom,(bottom+top)/2,top]).forEach(v=>{const yy=yv(v);s+=line(x-4,yy,4)+text(x-11,yy+4,'$'+(Number.isInteger(v)?v:v.toFixed(2)),11,400,'text-anchor="end"');if(v>bottom&&v<top)s+=line(x,yy,w,C.grid);});
 const pts=vals.map((v,i)=>[x+(single?0:(i===7?162:i*24))/162*w,yv(v)]);let d='M'+pts[0].join(' ');
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],mid=(a[0]+b[0])/2;d+=' C'+mid+' '+a[1]+' '+mid+' '+b[1]+' '+b[0]+' '+b[1];}
 if(!single)s+='<path d="'+d+'L'+(x+w)+' '+(y+h)+'L'+x+' '+(y+h)+'Z" fill="'+C.neon+'" fill-opacity=".055"/>';
 if(!single)s+='<path d="'+d+'" fill="none" stroke="'+C.neon+'" stroke-width="4" stroke-linecap="round"/>';
 const p=pts[single?0:(selected<0?7:selected)];s+='<path d="M'+p[0]+' '+p[1]+'V'+(y+h)+'" stroke="'+C.line+'" stroke-dasharray="2 5"/>';
 s+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="7" fill="'+C.bg+'" stroke="'+C.neon+'" stroke-width="2"/>'+circle(...p,2.5,C.white);
 (single?[[0,'0']]:[[0,'0'],[72,'3d'],[162,'6d18h']]).forEach(a=>{const xx=x+a[0]/162*w;s+='<path d="M'+xx+' '+(y+h)+'v5" stroke="'+C.line+'"/>'+text(xx,y+h+26,a[1],11,selected===3&&a[0]===72?700:400,'text-anchor="middle"');});return s;
}

function tile(y,title,meta,check=true,done=false){
 let s=cut(28,y,334,85,C.tile);
 if(check){s+=box(44,y+23,36,36,'none',2,done?C.neon:C.white);if(done)s+='<path d="M53 '+(y+41)+'l6 6 12-15" fill="none" stroke="#FFFFFF" stroke-width="2"/>';s+=text(97,y+33,title,18.5,700)+text(97,y+60,meta,12);}
 else s+=text(46,y+33,title,20,700)+text(46,y+61,meta,12)+text(340,y+47,'›',25,400,'text-anchor="end"');
 return s;
}

function home(selected=-1){return phone(heading(selected===3?'$112.00':'$121.00')+chart(selected)+divider(526)+text(28,581,'Today.',31,700)+tile(605,'Walk for 10 minutes','Body · Habit')+tile(705,'Finish portfolio','Craft · Task'),0);}

function filter(x,y,w,label,on){return box(x,y,w,43,on?C.tile:'none',2,on?C.white:C.line)+text(x+20,y+27,label,14,on?700:400)+(on?'<path d="M'+(x+w-35)+' '+(y+22)+'l5 5 9-11" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>':'');}
function createAction(){return cut(28,214,334,56,C.tile,C.neon)+text(47,250,'Create',23,700)+box(313,225,32,32,'none',2,C.neon)+text(329,249,'+',26,400,'text-anchor="middle"');}

function habits(){
 let s=heading('Habits')+createAction()+filter(28,322,160,'Tasks',true)+filter(202,322,160,'Habits',true);
 let x=28;[['All',46],['Mind',62],['Body',62],['Craft',65],['Life',67]].forEach((a,i)=>{s+=text(x+a[1]/2,399,a[0],13,i===0?700:400,'text-anchor="middle"');if(i===0)s+=box(x+7,409,a[1]-14,2,C.neon);x+=a[1]+8;});
 return phone(s+tile(451,'Read 5 pages','Mind · Every day',false)+tile(552,'Study for 20 minutes','Mind · Every day',false)+tile(653,'Finish portfolio','Craft · Due today',false),1);
}

function radar(cy){
 const cx=195,rad=102,values=[83,70,80,50,75],vertex=(i,k)=>{const a=-Math.PI/2+i*Math.PI*2/5;return[cx+Math.cos(a)*rad*k,cy+Math.sin(a)*rad*k];};
 let s='';for(const k of [.25,.5,.75,1])s+=`<polygon points="${Array.from({length:5},(_,i)=>vertex(i,k).join(',')).join(' ')}" fill="none" stroke="${C.line}"/>`;
 for(let i=0;i<5;i++){const v=vertex(i,1);s+=`<path d="M${cx} ${cy}L${v.join(' ')}" stroke="${C.line}"/>`;}
 const p=values.map((v,i)=>vertex(i,v/100));s+=`<polygon points="${p.map(v=>v.join(',')).join(' ')}" fill="${C.neon}" fill-opacity=".08" stroke="${C.neon}" stroke-width="2.5"/>`;p.forEach(v=>s+=circle(...v,3,C.neon));
 [[195,cy-136,'Mind','83%'],[340,cy-30,'Body','70%'],[289,cy+116,'Life','80%'],[100,cy+116,'Craft','50%'],[49,cy-30,'Focus','75%']].forEach(a=>{s+=text(a[0],a[1],a[2],12,400,'text-anchor="middle"')+text(a[0],a[1]+21,a[3],17,700,'text-anchor="middle"');});
 return s;
}
function streakHero(){const id='emberShadow'+(++serial),emoji=fs.readFileSync(path.join(out,'native-fire.svg')).toString('base64');return '<defs><filter id="'+id+'" x="-60%" y="-100%" width="220%" height="300%"><feGaussianBlur stdDeviation="11"/></filter></defs><g role="img" aria-label="Read 5 pages: streak of 3 scheduled days">'+text(111,322,'3',112,800,'letter-spacing="-4"')+'<ellipse cx="255" cy="293" rx="45" ry="25" fill="#000000" filter="url(#'+id+')"/>'+'<image x="205" y="230" width="96" height="96" href="data:image/svg+xml;base64,'+emoji+'"/></g>';}
function trackingBody(){return heading('Tracking',58)+streakHero()+divider(365)+text(28,421,'Attributes',24,700)+text(360,421,'28D',12,400,'text-anchor="end"')+radar(615)+divider(776);}

function tracking(){return phone(trackingBody(),2);}
function heatmap(y,title,seed){
 const marks=Array.from({length:91},(_,i)=>{if(Math.floor(i/7)===12)return (seed===8?[1,1,0,1,1,1,1]:[1,1,1,1,0,1,1])[i%7]===1;return (i+seed)%9!==0&&(i*3+seed)%11!==0;});
 const complete=marks.filter(Boolean).length;const count=Math.round(complete/91*100)+'% · '+complete+'/91';
 let s=text(28,y,title,20,700)+text(360,y,count,13,400,'text-anchor="end"');
 const startX=79,startY=y+41,cols=13,cell=15,gap=5;
 [[0,'OCT'],[2,'NOV'],[7,'DEC'],[11,'JAN']].forEach(a=>s+=text(startX+a[0]*20,y+24,a[1],10));
 ['M','W','F'].forEach((v,i)=>s+=text(56,startY+i*2*20+12,v,10,400,'text-anchor="end"'));
 // Fixed fictional schedule, no random numbers; fills show completed opportunities.
 for(let col=0;col<cols;col++)for(let row=0;row<7;row++){
  const index=col*7+row,done=marks[index];
  s+=box(startX+col*(cell+gap),startY+row*(cell+gap),cell,cell,done?C.neon:C.empty,1,done?'none':C.line);
 }
 return s;
}
function shareControls(){return text(28,1757,'Period',14)+filter(28,1774,102,'7D',true)+filter(144,1774,102,'30D',false)+filter(260,1774,102,'90D',false)+text(28,1860,'Y scale',14)+filter(28,1877,160,'Auto',true)+filter(202,1877,160,'From zero',false)+text(28,1982,'Stock falls $0.50 per hour.',14)+cut(28,2020,334,52,C.tile,C.neon)+text(195,2053,'Preview & share',18,700,'text-anchor="middle"');}
function longTracking(){let s=trackingBody()+text(28,836,'Completion',24,700)+text(28,863,'13 weeks · each habit',13);s+=heatmap(917,'Read 5 pages',2)+line(28,1127,334)+heatmap(1182,'Study for 20 minutes',5)+line(28,1392,334)+heatmap(1447,'Walk for 10 minutes',8)+divider(1657)+text(28,1717,'Share',24,700)+shareControls();return phone(s,2,2240);}

function history(){
 let s=heading('History',62)+text(28,239,'18 January',22,700);
 [['Read 5 pages','18:00 · Habit','+$6.00'],['Study for 20 min','18:00 · Habit','+$6.00'],['Time decay','18 elapsed hours','−$9.00']].forEach((a,i)=>{const y=285+i*139;s+=text(28,y+28,a[0],21,700)+text(28,y+57,a[1],12)+text(362,y+28,a[2],20,700,'text-anchor="end"')+line(28,y+87,334);});
 return phone(s,2);
}
function create(){return phone(heading('Create')+filter(28,221,160,'Task',true)+filter(202,221,160,'Habit',false)+text(28,324,'Title',14)+text(28,365,'Finish portfolio',25,700)+line(28,393,334)+text(28,454,'Category',14)+filter(28,479,120,'Craft',true)+text(28,582,'Due',14)+text(28,624,'Today',25,700)+line(28,651,334)+box(28,730,334,52,C.tile,3,C.neon)+text(195,764,'Create task',18,700,'text-anchor="middle"'),1);}
function competitive(){return phone(heading('Competitive',46)+text(28,325,'Under',42,700)+text(28,375,'construction',42,700)+line(28,425,334)+box(28,478,334,52,C.tile,3,C.neon)+text(195,511,'Back to Home',18,700,'text-anchor="middle"'),3);}
function emptyHome(){return phone(heading('$100.00')+chart(-1,100,true)+divider(526)+text(28,581,'Today.',31,700)+text(28,637,'No tasks scheduled.',20,700)+cut(28,692,334,56,C.tile,C.neon)+text(195,727,'Create a habit or task',17,700,'text-anchor="middle"'),0);}
function completedHome(){return phone(heading('$127.00')+chart(-1,127)+divider(526)+text(28,581,'Today.',31,700)+tile(605,'Walk for 10 minutes','Completed · Habit',true,true)+tile(705,'Finish portfolio','Craft · Task'),0);}
function saveError(){return phone(heading('$121.00')+chart()+divider(526)+text(28,581,'Today.',31,700)+tile(605,'Walk for 10 minutes','Not saved. Tap to retry.',true)+tile(705,'Finish portfolio','Craft · Task'),0);}
function loading(){return phone(heading('—',78)+text(28,339,'Loading saved data…',19,600)+divider(526)+text(28,581,'Today.',31,700),0);}
function runEnded(){return phone(heading('$0.00')+text(28,285,'Run ended.',34,700)+text(28,325,'Your history stays.',17)+cut(28,388,334,56,C.tile,C.neon)+text(195,423,'Start new run',18,700,'text-anchor="middle"')+text(195,496,'Review run',16,600,'text-anchor="middle"')+divider(526)+text(28,581,'Today.',31,700)+tile(605,'Walk for 10 minutes','Body · Habit')+tile(705,'Finish portfolio','Craft · Task'),0);}

function shareEditor(scale='auto'){return phone(heading('Share',64)+chart(-1,121,false,scale)+divider(526)+text(28,550,'Stock falls $0.50 per hour.',13)+text(28,586,'Period',14)+filter(28,603,102,'7D',true)+filter(144,603,102,'30D',false)+filter(260,603,102,'90D',false)+text(28,679,'Y scale',14)+filter(28,696,160,'Auto',scale==='auto')+filter(202,696,160,'From zero',scale==='zero')+cut(28,752,334,48,C.tile,C.neon)+text(195,783,'Preview',18,700,'text-anchor="middle"'),2);}
function sharePreview(){return phone(heading('Preview',60)+cut(28,220,334,459,C.tile)+text(47,279,'$121.00',46,800)+text(47,312,'12–18 January 2027',13)+'<g transform="translate(14 160) scale(.9)">'+chart()+'</g>'+text(47,651,'Fictional stock · Auto scale',11)+cut(28,736,334,53,C.tile,C.neon)+text(195,770,'Share image',18,700,'text-anchor="middle"'),2);}
function board(functions,labels,title){let s=box(0,0,1470,1200,C.black)+text(49,62,'PROOF',36,800)+text(233,61,title,22,600)+text(49,105,'MVP DESIGN / DARK ONLY / ONE BLUE GROUND / WHITE TYPE',12,400,'letter-spacing="1"');functions.forEach((fn,i)=>{const x=49+i*486;s+=text(x,165,labels[i],13,600)+`<g transform="translate(${x} 196)">${fn()}</g>`;});s+=text(49,1154,'Static design proposal. Fictional values. Tracking continues vertically below the viewport.',13);return svg(1470,1200,s,title);}
function trackingBoard(){return svg(600,2510,box(0,0,600,2510,C.black)+text(45,58,'TRACKING / FULL SCROLL',24,700)+text(45,93,'Streak · attributes · completion · share',15)+'<g transform="translate(105 145)">'+longTracking()+'</g>'+text(45,2454,'Static content overview, not one device viewport.',13),'PROOF tracking page including share controls');}

async function main(){
 const art={'app-concept':board([home,habits,tracking],['01 / HOME','02 / HABITS','03 / TRACKING'],'PRECISION CUT.'),'tracking-scroll':trackingBoard(),'states':board([create,competitive,history],['CREATE','COMPETITIVE / PLACEHOLDER','HISTORY'],'SHARP EDGES. SINGLE ACCENT.'),'interaction-states':board([()=>home(3),emptyHome,completedHome],['SCRUB / 15 JAN','EMPTY / NOTHING SCHEDULED','COMPLETED / SAME RECORD'],'NO INVENTED DATA.'),'share-design':board([()=>shareEditor('auto'),()=>shareEditor('zero'),sharePreview],['AUTO / EMPHASIZE MOVEMENT','FROM ZERO / FULL CONTEXT','EXPORT / SELECTED SCALE'],'SAME DATA. YOUR FRAMING.'),'edge-states':board([saveError,loading,runEnded],['SAVE ERROR / RETRY','LOADING / NO FALSE VALUES','RUN ENDED / NO PAYWALL'],'THE RULES STILL HOLD.')};
 for(const [name,s] of Object.entries(art))fs.writeFileSync(path.join(out,name+'.svg'),s);
 const sharp=require(process.env.PROOF_SHARP_PATH||path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));
 await Promise.all(Object.keys(art).map(name=>sharp(path.join(out,name+'.svg')).png().toFile(path.join(out,name+'.png'))));
 console.log('Rendered six current MVP documentation boards.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
