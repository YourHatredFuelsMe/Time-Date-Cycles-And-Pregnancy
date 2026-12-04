
/* TIME, DATE, CYCLES, AND PREGNANCY v3.2 | LIBRARY
   Shared functions for the Input, Context and Output hooks.
   All persistent data lives in state.lws. No browser or network APIs required.
*/
var LWS = (function () {
  'use strict';
  var VERSION = 32;
  var TIERS = {Low:0.5, Medium:1, High:1.5, 'Very High':2};
  var CLIMATES = ['Temperate','Tropical','Arid','Semi-Arid','Mediterranean','Continental','Polar','Subarctic','Oceanic','Custom'];
  var STOP = /^(?:You|Your|Yours|He|She|Him|Her|His|Hers|They|Them|Their|The|A|An|And|But|Then|Now|It|Its|With|While|When|After|Before|As|In|On|At|To|Of|For|From|This|That|Those|These|Chief|Captain|Guard|Soldier|Knight|Lord|Lady|King|Queen|Man|Woman|Girl|Boy|Human|Goblin|Elf|Elves|Orc|Orcs|Tavern|Village|Castle|Street|Bedroom|Merchant|Priest|Priestess|Innkeeper|Blacksmith|Warrior|Villager|Princess|Prince|Barmaid|Noble|Wizard|Witch|Thief|Stranger|General|Officer|Commander|Doctor|Nurse|Teacher|Student|Sex|Fucking|Fuck|Intercourse|Morning|Night|Player|Narrator|System|Unknown)$/i;
  var INTIMACY = /\b(?:sex|intercourse|fuck(?:ed|ing|s)?|make\s+love|made\s+love|sleep\s+with|slept\s+with|breed(?:ing)?|mated?|penetrat(?:e|ed|ing)|thrust(?:ing)?|cum\s+inside|creampie|ejaculat(?:e|ed|ing)|impregnat(?:e|ed|ing))\b/i;
  var REJECTION = /\b(?:reject(?:s|ed|ing)?|refus(?:e|es|ed|ing)|push(?:es|ed)?\s+(?:you|him|her|them)\s+away|pull(?:s|ed)?\s+away|not\s+now|don't\s+touch|do\s+not\s+touch|stop\s+it|turns?\s+away|backs?\s+away|slaps?)\b/i;
  var DEFAULTS = {
    Human:{cycleLength:28, ovulationStart:12, ovulationEnd:16, gestationDays:270, weights:{Low:0,Medium:55,High:30,'Very High':15}, sexCrazedPct:30, delayPct:15, delayMin:1, delayMax:5},
    Goblin:{cycleLength:7, ovulationStart:4, ovulationEnd:7, gestationDays:30, weights:{Low:0,Medium:20,High:50,'Very High':30}, sexCrazedPct:65, delayPct:20, delayMin:1, delayMax:2},
    Elf:{cycleLength:32, ovulationStart:14, ovulationEnd:20, gestationDays:300, weights:{Low:0,Medium:75,High:25,'Very High':0}, sexCrazedPct:20, delayPct:10, delayMin:1, delayMax:4},
    Orc:{cycleLength:40, ovulationStart:18, ovulationEnd:26, gestationDays:330, weights:{Low:60,Medium:30,High:10,'Very High':0}, sexCrazedPct:55, delayPct:25, delayMin:2, delayMax:6}
  };
  var METHODS = {Condom:90, Pill:95, Barrier:75, Potion:99, Withdrawal:70};
  var CARD_IDS = ['player','time','species','cycle','pregnancy','master','instructions','notifications'];
  var TITLES = {player:'Player',time:'Time',species:'Species',cycle:'Cycle',pregnancy:'Pregnancy',master:'Settings',instructions:'Instructions',notifications:'Notifications'};
  function clone(o) {return JSON.parse(JSON.stringify(o));}
  function int(x,f) {var n=Number(x);return Number.isFinite(n)?Math.trunc(n):f;}
  function clamp(x,a,b) {return Math.max(a,Math.min(b,x));}
  function rng() {return Math.random();}
  function dice(lo,hi) {return lo+Math.floor(rng()*(hi-lo+1));}
  function norm(s) {return String(s||'').trim().replace(/\s+/g,' ').toLowerCase();}
  function title(s) {return String(s||'').trim().replace(/\b\w/g,function(c){return c.toUpperCase();});}
  function escapeReg(s) {return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
  function word(s) {return new RegExp('(?:^|[^A-Za-z])'+escapeReg(s)+'(?=$|[^A-Za-z])','i');}
  function notify(g,msg,kind) {if(!g.notices)g.notices=[];g.notices.push({text:String(msg),kind:kind||'info',turn:g.turn||0});if(g.notices.length>40)g.notices.splice(0,g.notices.length-40);g.noticePending=String(msg);}
  function defaults() {
    return {version:VERSION,turn:0,lastActionCount:null,settings:{master:true,time:true,weather:true,cycle:true,pregnancy:true,menstrual:true,sickness:true,delays:true,contraception:true,postpartum:true,sexCrazed:true,step:2,clock:12,unit:'F',climate:'Temperate',extreme:false,postpartumPercent:15,playerChildren:false,npcChildren:false,twinChance:3,tripletChance:0.3},
      calendar:{year:2026,month:1,day:1,hour:8,minute:0},weather:{condition:'Partly Cloudy',tempF:35,nextEval:0},species:clone(DEFAULTS),
      player:{name:'',sex:'',species:'Human',aliases:[],track:false},characters:{},births:[],notices:[],noticePending:'',
      pending:null,fatherSelection:null,lastPartnerByCharacter:{},relationships:{},debug:[],cardSnapshots:{},lastProcessStamp:null,legacyMigrated:false,customTemps:{Winter:36,Spring:59,Summer:83,Fall:61},customRainfall:'Medium',climateOffset:0,conceptionMethods:clone(METHODS)};
  }
  function normalizeSpecies(g) {
    Object.keys(g.species).forEach(function(n){var s=g.species[n];if(!s.weights)s.weights=clone(DEFAULTS.Human.weights);
      if(s.sexCrazedPct===undefined)s.sexCrazedPct=20;
      if(s.delayPct===undefined)s.delayPct=15;
      if(s.delayMin===undefined)s.delayMin=1;
      if(s.delayMax===undefined)s.delayMax=3;
    });
  }
  function initialize(state) {
    if (!state.lws) {state.lws=defaults();migrate(state.lws,state);}
    var g=state.lws;
    if (!g.settings)g.settings=defaults().settings;
    if(!g.species)g.species=clone(DEFAULTS);
    if(!g.player)g.player=defaults().player;
    if(!g.characters)g.characters={};
    if(!Array.isArray(g.births))g.births=[];
    if(!g.calendar)g.calendar=defaults().calendar;
    if(!g.weather)g.weather=defaults().weather;
    if(!g.cardSnapshots)g.cardSnapshots={};
    if(!g.conceptionMethods)g.conceptionMethods=clone(METHODS);
    if(!g.customTemps)g.customTemps=clone(defaults().customTemps);
    if(!g.customRainfall)g.customRainfall='Medium';
    if(!g.notices)g.notices=[];
    if(!g.debug)g.debug=[];
    if(!g.lastPartnerByCharacter)g.lastPartnerByCharacter={};
    if(!g.relationships)g.relationships={};
    if(!g.fatherSelection)g.fatherSelection=null;
    if(!g.settings.postpartumPercent && g.settings.postpartumPercent!==0)g.settings.postpartumPercent=15;
    ['playerChildren','npcChildren','twinChance','tripletChance'].forEach(function(k){if(g.settings[k]===undefined)g.settings[k]=defaults().settings[k];});
    normalizeSpecies(g);
    Object.keys(g.characters).forEach(function(k){normalizePaternity(g.characters[k]);});
    g.births.forEach(function(b){if(b.biologicalFather===undefined)b.biologicalFather=b.fatherStatus==='Confirmed'?(b.presumedFather||''):'';});
    g.version=VERSION;
    return g;
  }
  function migrate(g,state) {
    // Preserves legacy data without deleting old state. Rejects malformed values.
    if(state.settings){var s=state.settings;Object.keys(g.settings).forEach(function(k){var old={master:'enableMaster',time:'enableTime',weather:'enableWeather',pregnancy:'enablePregnancy',cycle:'enableCycle',menstrual:'enableMenstrual',sickness:'enableSickness',step:'timeStepMinutes'}[k];if(old && typeof s[old]===typeof g.settings[k])g.settings[k]=s[old];});}
    if(state.time){var t=state.time;['year','month','day','hour','minute'].forEach(function(k){if(Number.isFinite(t[k]))g.calendar[k]=int(t[k],g.calendar[k]);});g.calendar.month=clamp(g.calendar.month,1,12);g.calendar.day=clamp(g.calendar.day,1,30);g.calendar.hour=clamp(g.calendar.hour,0,23);g.calendar.minute=clamp(g.calendar.minute,0,59);if(t.tempUnit==='C'||t.tempUnit==='F')g.settings.unit=t.tempUnit;}
    if(state.speciesData){Object.keys(state.speciesData).forEach(function(n){var o=state.speciesData[n];if(!o||!Number.isFinite(o.cycleLength)||!Number.isFinite(o.gestationDays))return;var base=g.species[n]||clone(DEFAULTS.Human);base.cycleLength=clamp(int(o.cycleLength,28),2,500);base.gestationDays=clamp(int(o.gestationDays,270),1,5000);base.ovulationStart=clamp(int(o.ovulationStart,12),1,base.cycleLength);base.ovulationEnd=clamp(int(o.ovulationEnd,16),base.ovulationStart,base.cycleLength);g.species[n]=base;});}
    if(state.entities){Object.keys(state.entities).forEach(function(id){var o=state.entities[id];if(!o || typeof o!=='object')return;var name=String(o.name||id).trim();if(norm(name)==='player'||norm(name)==='chief'||STOP.test(name))return;if(String(o.gender||'F').toUpperCase().charAt(0)==='M')return;var sp=g.species[o.species]?o.species:'Human';var c=newCharacter(g,name,sp,o.gender||'F',false);c.cycleDay=clamp(int(o.cycleDay,c.cycleDay),1,c.cycleLength);if(TIERS[o.baseFertility]!==undefined)c.fertility=o.baseFertility;c.pregnant=!!o.isPregnant;c.daysPregnant=clamp(int(o.daysPregnant,0),0,c.gestationDays);c.pregnancyVisible=c.gestationDays>0 && c.daysPregnant/c.gestationDays>=.05;c.paternity={name:'',status:'Unknown',biologicalFather:'',presumedFather:''};c.symptoms=Array.isArray(o.recentSymptoms)?o.recentSymptoms.slice(0,12):[];c.delayedDays=o.delayedCycle?1:0;g.characters[c.id]=c;});}
    g.legacyMigrated=true;
    notify(g,'Legacy state checked and migrated where valid; original data remains untouched.');
  }
  function lookupSpecies(g,n) {var found=Object.keys(g.species).find(function(k){return norm(k)===norm(n);});return found||'Human';}
  function sampleFertility(w) {var r=rng()*100,sum=0;var keys=['Low','Medium','High','Very High'];for(var i=0;i<keys.length;i++){sum+=Number(w[keys[i]]||0);if(r<sum)return keys[i];}return 'Medium';}
  function newCharacter(g,name,species,sex,player) {
    var sp=lookupSpecies(g,species),s=g.species[sp],c={id:player?'__player__':'n'+(++g.nextCharacterID|| (g.nextCharacterID=1)),name:name,aliases:[],species:sp,sex:sex==='M'?'M':'F',isPlayer:!!player,overrides:{},fertility:sampleFertility(s.weights),cycleDay:dice(1,s.cycleLength),cycleLength:s.cycleLength,gestationDays:s.gestationDays,pregnant:false,daysPregnant:0,pregnancyVisible:false,paternity:{name:'',status:'Unknown',biologicalFather:'',presumedFather:''},suspended:false,suspensionReason:'',symptoms:[],symptomFlags:{},delayedDays:0,delayRemaining:0,postpartumRemaining:0,sexCrazed:false,sexCrazedRollCycle:-1,cycleSerial:0,baseChance:18,cyclePeak:18,cycleTarget:18,cycleIncrements:{},lastDailyChance:18};
    // An early starting cycle day should have a plausible fertility phase (not always day 1).
    c.baseChance=initialCycleChance(c,s);
    c.cyclePeak=c.baseChance;
    if(c.cycleDay>=s.ovulationStart&&c.cycleDay<=s.ovulationEnd){c.sexCrazedRollCycle=0;c.sexCrazed=g.settings.sexCrazed&&rng()*100<s.sexCrazedPct;}
    return c;
  }
  function initialCycleChance(c,s) {var lead=Math.max(1,Math.min(s.ovulationStart-1,Math.round(s.cycleLength*.25)));var start=s.ovulationStart-lead;var steps=clamp(c.cycleDay-start,0,lead);return clamp(18+steps*3,18,100);}
  function findCharacter(g,name) {var n=norm(name);return Object.keys(g.characters).map(function(k){return g.characters[k];}).find(function(c){return norm(c.name)===n || (c.aliases||[]).some(function(a){return norm(a)===n;});})||null;}
  function findNamed(g,n){var c=findCharacter(g,n);return c;}
  function ensurePlayer(g) {if(!g.player.name || !g.player.sex)return null;if(g.player.sex!=='F'||!g.player.track){delete g.characters.__player__;return null;}var c=g.characters.__player__;if(!c){c=newCharacter(g,g.player.name,g.player.species,'F',true);g.characters.__player__=c;notify(g,'Female player cycle tracking enabled for '+g.player.name+'.');}c.name=g.player.name;c.aliases=g.player.aliases.slice();if(c.species!==lookupSpecies(g,g.player.species))updateCharacterSpecies(g,c,lookupSpecies(g,g.player.species));return c;}
  function effective(g,c,key) {return Object.prototype.hasOwnProperty.call(c.overrides||{},key)?c.overrides[key]:g.species[c.species][key];}
  function updateCharacterSpecies(g,c,newSpecies){var sp=lookupSpecies(g,newSpecies);c.species=sp;c.cycleLength=effective(g,c,'cycleLength');c.gestationDays=effective(g,c,'gestationDays');c.cycleDay=clamp(c.cycleDay,1,c.cycleLength);if(c.pregnant && c.daysPregnant>=c.gestationDays)birth(g,c);}
  function syncSpeciesToCharacters(g){Object.keys(g.characters).forEach(function(k){updateCharacterSpecies(g,g.characters[k],g.characters[k].species);});}
  function ordinal(cal){return cal.year*360+(cal.month-1)*30+cal.day-1;}
  function minuteStamp(cal){return ordinal(cal)*1440+cal.hour*60+cal.minute;}
  function fromStamp(stamp){var d=Math.floor(stamp/1440),mins=((stamp%1440)+1440)%1440;var y=Math.floor(d/360),dayYear=((d%360)+360)%360;return {year:y,month:Math.floor(dayYear/30)+1,day:dayYear%30+1,hour:Math.floor(mins/60),minute:mins%60};}
  function dateStr(c){return String(c.month).padStart(2,'0')+'/'+String(c.day).padStart(2,'0')+'/'+c.year;}
  function clockStr(c,g){if(g.settings.clock===24)return String(c.hour).padStart(2,'0')+':'+String(c.minute).padStart(2,'0');return ((c.hour+11)%12+1)+':'+String(c.minute).padStart(2,'0')+(c.hour<12?' AM':' PM');}
  function season(cal){return cal.month>=3&&cal.month<=5?'Spring':cal.month>=6&&cal.month<=8?'Summer':cal.month>=9&&cal.month<=11?'Fall':'Winter';}
  function temperature(g){var f=g.weather.tempF;return g.settings.unit==='C'?Math.round((f-32)*5/9)+'°C':Math.round(f)+'°F';}
  function climateTemp(g){var m=g.calendar.month,ss=season(g.calendar),base={Temperate:{Winter:36,Spring:59,Summer:83,Fall:61},Tropical:{Winter:77,Spring:82,Summer:88,Fall:83},Arid:{Winter:59,Spring:76,Summer:104,Fall:78},'Semi-Arid':{Winter:49,Spring:70,Summer:93,Fall:72},Mediterranean:{Winter:54,Spring:66,Summer:86,Fall:70},Continental:{Winter:22,Spring:54,Summer:81,Fall:54},Polar:{Winter:-20,Spring:5,Summer:32,Fall:7},Subarctic:{Winter:-5,Spring:38,Summer:64,Fall:34},Oceanic:{Winter:44,Spring:55,Summer:67,Fall:56},Custom:{Winter:36,Spring:59,Summer:83,Fall:61}}[g.settings.climate]||{};var monthly=(m%3-1)*2;var daily=(g.calendar.hour>=12&&g.calendar.hour<=17?5:g.calendar.hour<=6?-6:0);var configured=g.settings.climate==='Custom'?g.customTemps[ss]:base[ss];return (Number.isFinite(configured)?configured:60)+monthly+daily+g.climateOffset;}
  function stepWeather(g,mins,force){if(!g.settings.weather)return;g.weather.nextEval=(g.weather.nextEval||0)-mins;if(!force && g.weather.nextEval>0)return;
    var cond=g.weather.condition,sp=season(g.calendar),cl=g.settings.climate;
    var wet=['Tropical','Oceanic'].includes(cl)||(cl==='Custom'&&g.customRainfall==='High'),dry=['Arid','Semi-Arid'].includes(cl)||(cl==='Custom'&&g.customRainfall==='Low'),cold=['Polar','Subarctic'].includes(cl)||sp==='Winter';
    var possibilities={Clear:['Clear','Partly Cloudy','Partly Cloudy'], 'Partly Cloudy':['Clear','Partly Cloudy','Overcast'],Overcast:['Partly Cloudy','Overcast',wet?'Rain':'Rain'],Rain:['Overcast','Rain','Drizzle'],Drizzle:['Overcast','Partly Cloudy','Rain'],Snow:['Overcast','Snow','Partly Cloudy'],Thunderstorm:['Rain','Overcast','Thunderstorm'],Blizzard:['Snow','Overcast','Blizzard'],Hurricane:['Thunderstorm','Rain','Hurricane'],Tornado:['Thunderstorm','Rain'],Heatwave:['Clear','Heatwave'],Drought:['Clear','Drought']}[cond]||['Clear','Partly Cloudy'];
    if(dry&&rng()<.65)possibilities=['Clear','Clear','Partly Cloudy'];
    if(wet&&rng()<.5)possibilities=['Rain','Overcast','Partly Cloudy'];
    var next=possibilities[dice(0,possibilities.length-1)];
    if(cold&&next==='Rain'&&climateTemp(g)<32)next='Snow';
    if(!g.settings.extreme&&['Blizzard','Hurricane','Tornado','Heatwave','Drought'].includes(next))next='Overcast';
    if(g.settings.extreme&&rng()<.003){var extreme=dry?'Drought':cold?'Blizzard':wet?'Hurricane':sp==='Summer'?'Heatwave':'Tornado';next=extreme;}
    g.weather.condition=next;g.weather.tempF=climateTemp(g)+dice(-6,6)-(next==='Rain'?4:0);
    g.weather.nextEval=dice(45,240);
  }
  function isPlayerName(g,name,id){
    if(id==='__player__')return true;
    var a=[g.player.name].concat(g.player.aliases||[]);
    return a.some(function(n){return norm(n)&&norm(n)===norm(name);});
  }
  function normalizePaternity(c) {
     if(!c.paternity||typeof c.paternity!=='object')c.paternity={name:'',status:'Unknown'};
     var p=c.paternity;
     if(p.biologicalFather===undefined)p.biologicalFather=p.status==='Confirmed'?(p.name||''):'';
     if(p.presumedFather===undefined)p.presumedFather=p.name||'';
     p.biologicalFather=String(p.biologicalFather||'');
     p.presumedFather=String(p.presumedFather||'');
     p.name=p.biologicalFather||p.presumedFather;
     p.status=p.biologicalFather?'Confirmed':p.presumedFather?'Presumed':'Unknown';
     return p;
   }
  function syncKnownRelationships(g,cards){
     if(!Array.isArray(cards))return;
     Object.keys(g.characters).forEach(function(id){var c=g.characters[id];
       for(var i=0;i<cards.length;i++){
         var card=cards[i]||{},keys=String(card.keys||''),entry=String(card.entry||'');
         if(card.type==='System'||(!word(c.name).test(keys)&&!word(c.name).test(String(card.name||''))))continue;
         var m=/^(?:Spouse|Romantic Partner|Partner|Husband|Boyfriend|Wife|Girlfriend)\s*:\s*(.+)$/im.exec(entry);
         if(!m)continue;
         var candidate=m[1].trim();
         if(/^(?:none|single|unknown|-|not applicable)$/i.test(candidate))delete g.relationships[norm(c.name)];
         else if(validPlayerName(candidate)&&norm(candidate)!==norm(c.name))g.relationships[norm(c.name)]=candidate;
         break;
       }
     });
  }
  function lastKnownPartner(g,name){return (g.lastPartnerByCharacter||{})[norm(name)]||'';}
  function presumedPartner(g,c,confirmedFather){
     // A confirmed conception partner is a known recent partner; relationship
     // information may override this only for *presumed*, not biological, paternity.
     return (g.relationships||{})[norm(c.name)]||lastKnownPartner(g,c.name)||confirmedFather||'';
   }
  function setPaternity(g,c,biological,presumed){
     c.paternity={name:'',status:'Unknown',biologicalFather:String(biological||''),presumedFather:String(presumed||'')};
     normalizePaternity(c);
   }
  function recordEncounterPartner(g,c,father){
     if(father)g.lastPartnerByCharacter[norm(c.name)]=String(father);
   }
  function verifiedCardIdentity(name,cards){
     // Only direct character-card identity declarations qualify for deletion.
     // AI narration, implicit pronouns, and title-based guesses do not.
     if(!Array.isArray(cards))return null;
     for(var i=0;i<cards.length;i++){
       var card=cards[i]||{},entry=String(card.entry||''),keys=String(card.keys||'');
       if(String(card.type||'')==='System'||keys.indexOf('lws_config_')>=0)continue;
       if(!word(name).test(keys) && !word(name).test(String(card.name||'')))continue;
       var match=/(?:^|\n)\s*(?:sex|gender)\s*:\s*(male|female|m|f)\b/im.exec(entry);
       var minor=/(?:^|\n)\s*(?:age)\s*:\s*(\d{1,3})\b/im.exec(entry);
       if(match||minor)return {sex:match?/^(male|m)$/i.test(match[1])?'M':'F':null,minor:minor?Number(minor[1])<18:null};
     }
     return null;
   }
  function chosenMultipleCount(g){
    var r=rng()*100;
    if(r<g.settings.tripletChance)return 3;
    if(r<g.settings.tripletChance+g.settings.twinChance)return 2;
    return 1;
  }
  function birth(g,c){
    // Births can record separate children with independent sexes. Parenthood
    // toggles control NEW records, never erase or hide previously saved ones.
    if(!Array.isArray(g.births))g.births=[];
    var parent=normalizePaternity(c);
    var motherIsPlayer=isPlayerName(g,c.name,c.id);
    var fatherIsPlayer=isPlayerName(g,parent.biologicalFather||parent.presumedFather);
    var trackMother=motherIsPlayer?g.settings.playerChildren:g.settings.npcChildren;
    var fatherName=parent.biologicalFather||parent.presumedFather;
     var trackFather=fatherName?(fatherIsPlayer?g.settings.playerChildren:g.settings.npcChildren):false;
    var count=Number.isInteger(c.expectedChildren)?clamp(c.expectedChildren,1,3):chosenMultipleCount(g);
    var children=[];
    for(var i=0;i<count;i++)children.push({name:'',sex:rng()<.5?'Female':'Male'});
    if(trackMother||trackFather){
      g.births.push({id:g.births.length+1,motherId:c.id,motherName:c.name,
        presumedFather:parent.presumedFather||'',biologicalFather:parent.biologicalFather||'',fatherStatus:parent.status||'Unknown',
        date:dateStr(g.calendar),childName:'',childCount:count,children:children,
        trackMother:!!trackMother,trackFather:!!trackFather});
      notify(g,c.name+' delivered '+count+' child(ren): '+children.map(function(x){return x.sex;}).join(', ')+'. Birth recorded.');
    }else notify(g,c.name+' delivered '+count+' child(ren). Child recording disabled for both relevant parent categories.');
    c.pregnant=false;c.daysPregnant=0;c.pregnancyVisible=false;setPaternity(g,c,'','');c.expectedChildren=null;c.conceptionEvidence=null;c.symptoms=[];c.symptomFlags={};c.delayedDays=0;c.delayRemaining=0;c.sexCrazed=false;
    c.postpartumRemaining=g.settings.postpartum?(c.overrides.postpartumDays!==undefined?c.overrides.postpartumDays:(g.species[c.species].recoveryDays!==undefined?g.species[c.species].recoveryDays:Math.ceil(c.gestationDays*(g.settings.postpartumPercent/100)))):0;
    c.cycleDay=1;c.cycleSerial++;c.cycleIncrements={};
  }
  function familyCounts(g,name,characterId){
    var aliases=isPlayerName(g,name,characterId)?[g.player.name].concat(g.player.aliases||[]):[name];
    function matchName(other){return aliases.some(function(a){return norm(a)&&norm(a)===norm(other);});}
    var records=(g.births||[]).filter(function(b){return (b.trackMother!==false&&((characterId&&b.motherId===characterId)||matchName(b.motherName)))||(b.trackFather!==false&&matchName(b.biologicalFather||b.presumedFather));});
    var mother=records.filter(function(b){return b.trackMother!==false&&((characterId&&b.motherId===characterId)||matchName(b.motherName));});
    var father=records.filter(function(b){return b.trackFather!==false&&matchName(b.biologicalFather||b.presumedFather)&&!((characterId&&b.motherId===characterId)||matchName(b.motherName));});
    var sum=function(arr){return arr.reduce(function(n,b){return n+Math.max(1,Number(b.childCount)||1);},0);};
    return {total:sum(records),mother:sum(mother),father:sum(father),records:records};
  }
  function parentRoster(g){
    var people={};
    function add(name,role,count){
      var key=norm(name);if(!key||key==='unknown')return;
      if(!people[key])people[key]={name:name,children:0,mother:0,father:0};
      people[key].children+=count;people[key][role]+=count;
    }
    (g.births||[]).forEach(function(b){
      var n=Math.max(1,Number(b.childCount)||1);
      if(b.trackMother!==false)add(b.motherName,'mother',n);
      if(b.trackFather!==false&&norm(b.biologicalFather||b.presumedFather)!==norm(b.motherName))add(b.biologicalFather||b.presumedFather,'father',n);
    });
    return Object.keys(people).map(function(key){return people[key];}).sort(function(a,b){return a.name.localeCompare(b.name);});
  }
   // Biological paternity is determined only by a successful conception roll
   // or the player's validated father selection for a manual !preg command.
   // AI-generated narrative claims never rewrite biological paternity.
  function confirmPaternityFromStory(g,story){return;}

  // Pregnancy has two distinct layers: durable physical development and variable symptoms.
  // Clinical symptoms differ dramatically between pregnancies; these are narrative possibilities, not diagnoses.
  var SYMPTOM_POOL = [
    {from:0,to:20,items:['fatigue','breast tenderness','mild nausea','food aversion','heightened smell sensitivity','frequent urination','bloating','mood changes','mild headaches','light spotting','mild cramps','dizziness','unusual metallic taste','increased saliva','constipation']},
    {from:15,to:55,items:['heartburn','constipation','round ligament discomfort','nasal congestion','back ache','leg cramps','increased appetite','food cravings','vivid dreams','itchy skin','skin pigmentation changes','stretch marks','faintness','gum sensitivity','breast changes','sleep disruption','occasional nausea','fatigue']},
    {from:45,to:90,items:['back and pelvic aches','heartburn','leg cramps','ankle swelling','hand swelling','sleep disruption','frequent urination','shortness of breath on exertion','reflux','itchy skin','pelvic pressure','Braxton Hicks contractions','fatigue','temperature sensitivity','constipation','hemorrhoids','wrist tingling','restless legs']},
    {from:85,to:101,items:['pelvic pressure','sleep disruption','more frequent urination','lower back ache','Braxton Hicks contractions','fatigue','restlessness','swelling','difficulty finding a comfortable position','increased vaginal discharge','intermittent contractions']}
  ];
  function physicalDevelopment(c) {
    var pct=clamp(c.daysPregnant/Math.max(1,c.gestationDays)*100,0,100);
    var abdomen=pct<12?'No visible pregnancy-related abdominal growth':pct<22?'Subtle lower-abdominal fullness':pct<40?'Early rounded abdomen':pct<60?'Clearly rounded pregnant abdomen':pct<80?'Prominent growing pregnant abdomen':pct<94?'Large late-pregnancy abdomen':'Full-term, pronounced pregnant abdomen';
    var weight=pct<10?'Weight may be stable or fluctuate':pct<25?'Weight begins gradually changing':pct<55?'Progressive pregnancy-related weight gain':pct<85?'Continued pregnancy-related weight gain':'Substantial late-pregnancy weight gain';
    var movement=pct<18?'No perceptible fetal movement':pct<40?'Early movement may become noticeable':pct<85?'Fetal movements become increasingly noticeable':'Strong fetal movements and altered movement patterns';
    var mobility=pct<50?'Normal mobility or variable fatigue':pct<75?'Increasing body load can affect posture':'Greater physical strain and changes in balance or mobility';
    return {percent:pct,abdomen:abdomen,weight:weight,movement:movement,mobility:mobility};
  }
  function stepPregnancy(g,c){if(!g.settings.pregnancy)return;c.daysPregnant++;
    var pct=100*c.daysPregnant/Math.max(1,c.gestationDays);
    if(!Array.isArray(c.symptoms))c.symptoms=[];
    if(!c.symptomFlags)c.symptomFlags={};
    if(g.settings.sickness){
      // Roll once at intervals, not every encounter. Maintain a set of symptoms with stage-based turnover.
      // 0-2 fresh symptoms at most per stage interval to avoid an implausible wall of conditions.
      var period=Math.max(1,Math.round(c.gestationDays*.045));
      if(c.daysPregnant===1 || c.daysPregnant%period===0){
        var pool=[];SYMPTOM_POOL.forEach(function(stage){if(pct>=stage.from&&pct<stage.to)pool=pool.concat(stage.items);});
        var retained=c.symptoms.filter(function(v){return pool.indexOf(v)>=0 && rng()<.60;}).slice(-3);
        if(pool.length&&rng()<.78){var candidate=pool[dice(0,pool.length-1)];if(retained.indexOf(candidate)<0)retained.push(candidate);}
        if(pool.length&&rng()<.25){var extra=pool[dice(0,pool.length-1)];if(retained.indexOf(extra)<0)retained.push(extra);}
        c.symptoms=retained.slice(-4);
      }
    }else c.symptoms=[];
    var wasVisible=c.pregnancyVisible;
    c.pregnancyVisible=pct>=5;
    if(!wasVisible&&c.pregnancyVisible)notify(g,c.name+' has reached the 5% pregnancy visibility threshold.');
    if(c.daysPregnant>=c.gestationDays)birth(g,c);
  }
  function nextCycleDay(g,c){var s=g.species[c.species],len=c.cycleLength;
    if(c.postpartumRemaining>0){if(g.settings.postpartum)c.postpartumRemaining--;else c.postpartumRemaining=0;return;}
    if(c.pregnant){var hidden=!c.pregnancyVisible;stepPregnancy(g,c);if(hidden&&g.settings.cycle){if(c.cycleDay<c.cycleLength)c.cycleDay++;else c.delayedDays++;}return;}
    if(!g.settings.cycle)return;
    if(c.delayRemaining>0){c.delayRemaining--;c.delayedDays++;return;}
    if(c.cycleDay===len){if(g.settings.delays && rng()*100<Number(s.delayPct||0)){c.delayRemaining=dice(s.delayMin||1,s.delayMax||1);c.delayedDays++;c.delayRemaining--;notify(g,c.name+' has a delayed cycle.');return;}
      c.cycleDay=1;c.cycleSerial++;c.cycleIncrements={};c.sexCrazed=false;c.sexCrazedRollCycle=-1;c.delayedDays=0;
      // User-approved carryover: preserve final daily base at the start of the new cycle, floor 18.
      c.baseChance=Math.max(18,c.baseChance);c.cyclePeak=c.baseChance;
    }else c.cycleDay++;
    var lead=Math.max(1,Math.min(s.ovulationStart-1,Math.round(len*.25))),first=s.ovulationStart-lead;
    var key=c.cycleSerial+':'+c.cycleDay;
    if(c.cycleDay>=first && c.cycleDay<s.ovulationStart){if(c.cycleIncrements[key]===undefined)c.cycleIncrements[key]=dice(2,5);c.baseChance=clamp(c.baseChance+c.cycleIncrements[key],18,100);c.cyclePeak=c.baseChance;}
    else if(c.cycleDay>s.ovulationEnd)c.baseChance=Math.max(18,c.baseChance-dice(2,5));
    if(c.cycleDay===s.ovulationStart && c.sexCrazedRollCycle!==c.cycleSerial){c.sexCrazedRollCycle=c.cycleSerial;c.sexCrazed=g.settings.sexCrazed && rng()*100<s.sexCrazedPct;}
    if(c.cycleDay>s.ovulationEnd)c.sexCrazed=false;
    c.lastDailyChance=c.baseChance;
  }
  function advance(g,minutes,manual){if(!g.settings.time && !manual)return false;
    if(!Number.isFinite(minutes)||Math.abs(minutes)>360*1440*20){notify(g,'Time edit rejected. Maximum jump is 20 in-game years.','error');return false;}
    var prev=minuteStamp(g.calendar),target=prev+Math.round(minutes),elapsed=target-prev;
    if(target<0){notify(g,'Time edit rejected: date out of bounds.','error');return false;}
    g.calendar=fromStamp(target);
    var days=Math.max(0,Math.floor(target/1440)-Math.floor(prev/1440));
    // For very large skips, only persistent state is stored; avoid massive notifications.
    for(var n=0;n<days;n++){Object.keys(g.characters).forEach(function(k){var c=g.characters[k];if(c.sex==='F'&&!c.suspended)nextCycleDay(g,c);});}
    stepWeather(g,Math.max(0,elapsed),days>0);
    return true;
  }
  function setCalendar(g,cal){var old=minuteStamp(g.calendar),next=minuteStamp(cal);if(next>=old)return advance(g,next-old,true);g.calendar=clone(cal);stepWeather(g,0,true);notify(g,'Calendar moved backward. Biological progress was not reversed.');return true;}
  function chance(g,c){return clamp(c.baseChance*(TIERS[c.fertility]||1),0,100);}
  function contraception(g,text){if(!g.settings.contraception)return null;var s=String(text||'').toLowerCase();
    if(/\b(?:no condom|without (?:a )?condom|condom broke|condom broke|no protection|unprotected|without protection|did not use|didn't use)\b/i.test(s))return null;
    if(/potion of prevention|contraceptive potion|magic(?:al)? potion/i.test(s))return 'Potion';
    if(/\b(?:birth control pill|contraceptive pill|the pill)\b/i.test(s))return 'Pill';
    if(/\b(?:condom|rubber)\b/i.test(s))return 'Condom';
    if(/\b(?:barrier protection|diaphragm)\b/i.test(s))return 'Barrier';
    if(/\b(?:pull(?:s|ing|ed)? out|withdraw(?:al|s|ing)?)\b/i.test(s))return 'Withdrawal';
    return null;
  }
  function conception(g,c,method,father){if(!g.settings.pregnancy||c.pregnant||c.postpartumRemaining>0||c.suspended)return null;
    var percent=chance(g,c),reduction=method?g.conceptionMethods[method]:0;
    if(reduction!==undefined)percent*=1-reduction/100;
    percent=clamp(percent,0,100);
    var roll=dice(1,100),success=roll>100-percent;
    c.lastConceptionRoll={roll:roll,required:Math.floor(100-percent)+1,percent:Math.round(percent*100)/100,success:success};
    if(success){c.pregnant=true;c.daysPregnant=1;c.pregnancyVisible=(1/c.gestationDays)>=.05;setPaternity(g,c,father,presumedPartner(g,c,father));c.conceptionEvidence=father?'Successful conception recorded with identified partner':'Conception partner unidentified';c.expectedChildren=chosenMultipleCount(g);c.sexCrazed=false;c.symptoms=[];c.symptomFlags={};c.delayRemaining=0;notify(g,'Encounter processed for '+c.name+'.');}
    else notify(g,'Encounter processed for '+c.name+'.');
    return {percent:percent,roll:roll,success:success};
  }
  function sexFromText(near) {if(/\b(?:male|man|boy|father|he|him|his)\b/i.test(near))return 'M';if(/\b(?:female|woman|girl|mother|she|her|hers)\b/i.test(near))return 'F';return null;}
  function scanIdentity(name,history,cards) {
    // Collect only evidence close to this specific name; never assign a race
    // from a different character elsewhere in the same paragraph.
    var evidence=[];
    if(Array.isArray(cards))cards.forEach(function(card){var entry=String(card.entry||''),keys=String(card.keys||'');
      if(keys.indexOf('lws_config_')>=0||String(card.type||'').startsWith('LWS ')||String(card.type||'')==='System')return;
      if(word(name).test(keys)||word(name).test(entry))evidence.push(word(name).test(entry)?entry:name+'\n'+entry);});
    if(Array.isArray(history))history.slice(-35).reverse().forEach(function(h){
      if(word(name).test(h.text||''))evidence.push(String(h.text||''));});
    var species=null,sex=null,minor=false;
    var n=escapeReg(name);
    var sp='(human|goblin|goblin(?:ish)?|elf|elven|elfin|orc|orcish|orc(?:ish)?)';
    var beforePattern=new RegExp('\\b(?:a|an|the)\\s+(?:(?:adult|female|male|young|tall|short|beautiful|warrior|captain|chief|guard|royal)\\s+){0,3}'+sp+'\\s+(?:(?:woman|man|girl|boy|warrior|guard|captain|mage|knight|priestess|priest|merchant|ranger)\\s+){0,2}(?:,?\\s*)(?:(?:named|called)\\s+)?'+n+'\\b','i');
    var afterPattern=new RegExp('\\b'+n+'\\b(?:\\s*,?\\s*(?:is|was|being|as|a|an|the|an?\\s+adult|an?\\s+female|an?\\s+male|an?\\s+young|a member of|belongs to))?\\s*(?:an?\\s+|the\\s+)?(?:(?:female|male|adult|young|royal|warrior|tall|short)\\s+){0,3}'+sp+'\\b','i');
    var relationPattern=new RegExp('\\b'+n+'(?:[\\u2019\\u0027]s)?\\s+(?:species|race|ancestry|people|kind)\\s*(?::|=|is|was|are|were|of)\\s*(?:an?\\s+|the\\s+)?'+sp+'\\b','i');
    var clausePattern=new RegExp('\\b'+n+'\\b[^.!?\\n]{0,65}\\b(?:belongs to|comes from|is one of|is among)\\s+(?:the\\s+)?'+sp+'\\b','i');
    function speciesName(x){var v=String(x||'').toLowerCase();return /elf|elven|elfin/.test(v)?'Elf':/orc/.test(v)?'Orc':/goblin/.test(v)?'Goblin':/human/.test(v)?'Human':null;}
    for(var i=0;i<evidence.length;i++){
      var str=evidence[i],matchName=word(name).exec(str);if(!matchName)continue;
      var idx=matchName.index,chunk=str.slice(Math.max(0,idx-110),Math.min(str.length,idx+180));
      var after=chunk.slice(chunk.toLowerCase().indexOf(name.toLowerCase())+name.length);
      if(/\b(?:child|minor|underage|preteen|little girl|little boy|teenager|teenage|schoolchild)\b/i.test(after.slice(0,70))||/\b(?:age(?:d)?\s*[:=]?\s*(?:[0-9]|1[0-7])\b|(?:[0-9]|1[0-7])[- ]year[- ]old)\b/i.test(after.slice(0,65)))minor=true;
      // Evaluate name-linked patterns in order, not arbitrary species mentions.
      var m=relationPattern.exec(chunk)||afterPattern.exec(chunk)||beforePattern.exec(chunk)||clausePattern.exec(chunk);
      if(!species&&m)species=speciesName(m[1]);
      var bracket=after.match(/^\s*\((?:an?\s+)?(Human|Goblin|Elf|Orc)\s*[,)]/i);
      if(!species&&bracket)species=speciesName(bracket[1]);
      var gender=after.match(/^.{0,65}?\b(?:is\s+(?:a|an)\s+)?(woman|female|girl|man|male|boy)\b/i);
      if(gender&&!sex)sex=sexFromText(gender[1]);
      if(!sex){var genderToken=after.match(/\b(?:gender|sex)\s*[:=]\s*(female|male|F|M)\b/i);if(genderToken)sex=/^(m|male)$/i.test(genderToken[1])?'M':'F';}
      if(species&&sex)break;
    }
    return {species:species,sex:sex,minor:minor};
  }
  function isPlayerAlias(g,n) {if(!g.player.name)return false;return [g.player.name].concat(g.player.aliases||[]).some(function(a){return norm(a)===norm(n);});}
  function nameCandidates(g,text) {
    var parts=[],used={};
    function extract(fragment) {
      var str=fragment.replace(/^(?:the\s+)?(?:(?:female|male|young|adult|elven|goblin|human|orcish|beautiful|tall|short|older|captain|chief|guard|lady)\s+){0,4}/i,'');
      var re=/^([A-Z][a-zA-Z'\-]{1,24}(?:\s+[A-Z][a-zA-Z'\-]{1,24})?)/.exec(str);
      if(!re)return;
      var candidate=re[1].trim();
      if(STOP.test(candidate.split(' ')[0])||isPlayerAlias(g,candidate)||(g.customBlocks||[]).includes(norm(candidate)))return;
      if(!used[norm(candidate)]){parts.push(candidate);used[norm(candidate)]=true;}
    }
    // Targets after an intimate verb/preposition. Do not sweep arbitrary capitalized prose.
    var patterns=[/\b(?:sex|intercourse|love|mated?|breed|slept|sleep|fuck(?:ed|ing)?|penetrat(?:e|ed)|impregnat(?:e|ed))\s+(?:with\s+)?([^.!?;]{1,110})/ig,
      /\bwith\s+([^.!?;]{1,110})/ig,
      /\b([A-Z][a-zA-Z'\-]{1,24}(?:\s+[A-Z][a-zA-Z'\-]{1,24})?)\s+(?:and\s+you|and\s+[A-Z][a-z]+)\s+(?:have|had|engage|make|made|sleep|slept|fuck|mate)/g];
    patterns.forEach(function(p,i){var m,count=0;while((m=p.exec(text))!==null && count++<5){if(i===2){extract(m[1]);continue;}var s=m[1].replace(/^\s+/,'');extract(s);var plus=s.match(/^[^,.;!?]{2,45}?\s+and\s+((?:the\s+)?[A-Z][a-zA-Z'\-]{1,24}(?:\s+[A-Z][a-zA-Z'\-]{1,24})?)/);if(plus)extract(plus[1]);}});
    // If a known NPC is the grammatical subject of the act, include them.
    Object.keys(g.characters).forEach(function(k){var c=g.characters[k];if(c.isPlayer)return;[c.name].concat(c.aliases).forEach(function(n){if(new RegExp('(?:^|[.!?]\\s*)'+escapeReg(n)+'\\s+(?:and\\s+you\\s+)?(?:has|had|makes|made|has\\s+sex|fucks|mates|sleeps)','i').test(text)&&!used[norm(c.name)]){parts.push(c.name);used[norm(c.name)]=true;}});});
    // Recognize a known participant in observed third-person encounters.
    Object.keys(g.characters).forEach(function(k){var c=g.characters[k];if(c.isPlayer)return;
      [c.name].concat(c.aliases||[]).forEach(function(n){
        var re=new RegExp('\\b(?:watch|see|saw|observe|observed)\\s+'+escapeReg(n)+'\\s+(?:have|has|had)\\s+(?:sex|intercourse)','i');
        if(re.test(text)&&!used[norm(c.name)]){parts.push(c.name);used[norm(c.name)]=true;}
      });
    });
    return parts.slice(0,8);
  }
  function detectDo(text,history) {
    var s=String(text||'').trim();if(/^>\s*you\s+say\b/i.test(s))return false;
    var arr=Array.isArray(history)?history:[];
    if(arr.length){var last=arr[arr.length-1];if(last && last.type==='do'){
      var l=norm(last.text),t=norm(s);if(t.includes(l)||l.includes(t.replace(/^>\s*/,''))||t.startsWith('> you '))return true;
    }
    if(last && (last.type==='say'||last.type==='story') && norm(last.text)===norm(s))return false;
    }
    return /^>\s*you\s+(?!say\b)/i.test(s);
  }
  function refreshIdentities(g,history,cards) {
     Object.keys(g.characters).forEach(function(id){
       var c=g.characters[id];if(c.isPlayer)return;
       var verified=verifiedCardIdentity(c.name,cards);
       if(verified && (verified.sex==='M'||verified.minor===true)){
         delete g.characters[id];
         notify(g,'Removed '+c.name+' from cycle tracking after explicit character-card identity confirmation.');
         return;
       }
       var identity=scanIdentity(c.name,history,cards);
       if((identity.sex==='M'||identity.minor) && !(verified && verified.sex==='F' && verified.minor===false)){
         if(!c.suspended){c.suspended=true;c.suspensionReason='Conflicting identity evidence';notify(g,'Suspended '+c.name+' from cycle tracking pending identity confirmation.');}
         return;
       }
       if(verified && verified.sex==='F' && verified.minor===false && c.suspended){c.suspended=false;c.suspensionReason='';notify(g,'Restored '+c.name+' after explicit adult female identity confirmation.');}
       if(!c.suspended && identity.species&&g.species[identity.species]&&identity.species!==c.species){updateCharacterSpecies(g,c,identity.species);notify(g,c.name+' species corrected to '+identity.species+'.');}
     });
  }
  function detectEncounter(g,text,history,cards) {
    if(!g.settings.master||!g.settings.pregnancy||!INTIMACY.test(text)||!detectDo(text,history))return null;
    var low=String(text||'').toLowerCase();
    if(/\b(?:discuss|talk|explain|teach|learn|ask|read|write|study|joke|tell)\b.{0,55}\b(?:sex|intercourse)\b/i.test(low)&&!/(?:have|had|having|initiate|initiated|engage in|engaged in)\s+(?:consensual\s+)?(?:sex|intercourse)|\b(?:fuck|fucked|fucking|penetrate|mated|breed|slept with)\b/i.test(low))return null;
    if(!g.player.name||!g.player.sex)return null;
    var names=nameCandidates(g,String(text));
    var targets=[],knownMale=[];
    names.forEach(function(name){var info=scanIdentity(name,history,cards),record=findCharacter(g,name),sex=record?record.sex:(info.sex||'F');
      if(info.minor)return;
      if(sex==='M'){knownMale.push(name);return;}
      if(!record){record=newCharacter(g,name,info.species||'Human','F',false);g.characters[record.id]=record;notify(g,'Registered '+name+' (female '+record.species+').');}
      else if(info.species&&info.species!==record.species){updateCharacterSpecies(g,record,info.species);notify(g,name+' species updated to '+info.species+'.');}
      if(!record.suspended&&!targets.some(function(c){return c.id===record.id;}))targets.push(record);
    });
    var pc=ensurePlayer(g);
    if(pc&&g.player.sex==='F' && knownMale.length)targets.push(pc);
    var explicitPlayer=g.player.sex==='M' && /\b(?:I|you)\s+(?:(?:have|had|having|engage|engaged|make|made)\s+(?:in\s+)?(?:sex|intercourse|love)|(?:sleep|slept)\s+with|fuck|fucked|fucking|mate|mated|penetrate|penetrated|impregnate|impregnated)\b/i.test(text);
    var fathers=knownMale.filter(function(n){return !isPlayerName(g,n);});
    if(explicitPlayer)fathers.unshift(g.player.name);
    var father=fathers.length===1?fathers[0]:null;
    if(fathers.length>1){notify(g,'Multiple potential partners in one action; no conception roll was made because biological paternity could not be attributed.','error');return null;}
    return targets.length?{ids:targets.map(function(c){return c.id;}),method:contraception(g,text),father:father,input:String(text),turn:g.turn}:null;
  }
  function encounterRefused(output) {
    var s=String(output||'');
    if(REJECTION.test(s))return true;
    // A bare 'No' is the most common missed refusal. Recognize it only when
    // presented as a spoken refusal, not as part of 'no problem' or narration.
    if(/(?:^|[.!?:]\s*|[“"'\n]\s*)(?:no|nope|nah)(?:[.!?,]|[”"']|\s+(?:stop|don't|do not|leave|please|i won't|i can't|not interested|i refuse|i'm not|we're not)\b)/i.test(s))return true;
    if(/\b(?:says?|said|replies?|replied|answers?|answered|whispers?|whispered|shouts?|shouted|cries?|cried|responds?|responded)\s*[,:"]?\s*[“"']?\s*(?:no|nope|nah)(?:\b|[.!?])/i.test(s))return true;
    if(/\b(?:doesn't|does not|didn't|did not|won't|will not|wouldn't|would not|cannot|can't)\s+(?:agree|consent|want|allow|permit|accept|go along|participate)\b/i.test(s))return true;
    if(/\b(?:declines?|declined|unwilling|not consenting|without consent|nonconsensual|non-consensual)\b/i.test(s))return true;
    return false;
  }
  function finishEncounter(g,output) {
    var pending=g.pending;if(!pending)return;
    g.pending=null;
    if(!g.settings.master||!g.settings.pregnancy)return;
    if(encounterRefused(output)){notify(g,'Encounter rejected or declined; no conception roll.');return;}
    // An attempted encounter requires confirmation it happened. No response
    // or an ambiguous response must not silently become a completed encounter.
    if(/\b(?:attempt|try|tries|tried|ask|asks|invite|offer|propose|initiate)\b/i.test(pending.input)&&
       !/\b(?:have|had|having|engage|engaged|make|made|slept|sleep|sex|intercourse|penetrat|thrust|fuck|mate|breed|consensual|agree|accept|nods?)\b/i.test(String(output||''))){
      notify(g,'Encounter outcome unconfirmed; no conception roll.');return;
    }
    pending.ids.forEach(function(id){var c=g.characters[id];if(c&&c.sex==='F'&&!c.suspended){recordEncounterPartner(g,c,pending.father);conception(g,c,pending.method,pending.father);}});
  }
  // ---- Editable Story Cards: parsers only consume lines in EDITABLE SETTINGS. ----
  function cardKey(id){return TITLES[id];}
  function cardLookup(cards,id){return Array.isArray(cards)?cards.findIndex(function(c){var keys=String(c.keys||'').split(',').map(norm);return keys.includes(norm(cardKey(id))) || keys.includes('lws_config_'+id); }):-1;}
  function cardEditable(str){var a=String(str||''),i=a.indexOf('[EDITABLE SETTINGS]');if(i<0)return '';var end=a.indexOf('[INSTRUCTIONS & WARNINGS]',i+19);if(end<0)end=a.length;return a.slice(i+19,end);}
  function kv(str,k) {var m=new RegExp('^'+escapeReg(k)+'\\s*:\\s*(.*)$','im').exec(str);return m?m[1].trim():null;}
  function boolVal(str) {if(/^(?:ON|TRUE|YES)$/i.test(str))return true;if(/^(?:OFF|FALSE|NO)$/i.test(str))return false;return null;}
  function error(g,msg){notify(g,'Invalid Story Card edit: '+msg,'error');}
  function editBool(g,src,key,target,k){var v=kv(src,key);if(v===null)return;var b=boolVal(v);if(b===null)error(g,key+' must be ON or OFF.');else target[k]=b;}
  function editInt(g,src,key,target,k,min,max){var v=kv(src,key);if(v===null)return;var n=Number(v);if(!Number.isInteger(n)||n<min||n>max)error(g,key+' must be an integer between '+min+' and '+max+'.');else target[k]=n;}
  function validPlayerName(n){return /^[\p{L}][\p{L}\p{M}'\-]*(?:\s+[\p{L}][\p{L}\p{M}'\-]*){0,3}$/u.test(n)&&!STOP.test(n);}
  function validSpeciesName(n){return /^[\p{L}][\p{L}\p{M}'\-]*(?:\s+[\p{L}][\p{L}\p{M}'\-]*){0,3}$/u.test(n);}
  function fromEditableBlocks(src,kind) {
    var label=kind==='species'?'Species':kind==='cycle'?'Character':'Pregnancy Character';
    var fields=kind==='species'?['Cycle','Ovulation','Gestation','Fertility','SexCrazed','Delay','Recovery']:kind==='cycle'?['Species','Fertility','CycleDay','CycleLength','Gestation','Recovery','Aliases']:['Progress','PresumedFather'];
    var rows=[],current=null;
    String(src).split(/\r?\n/).forEach(function(line){
      var match=/^([^:]+):\s*(.*)$/.exec(line.trim());if(!match)return;
      var key=match[1].trim(),value=match[2].trim();
      if(key===label){if(current)rows.push(current);current={name:value,fields:{}};}
      else if(current&&fields.includes(key))current.fields[key]=value;
    });
    if(current)rows.push(current);
    return rows.filter(function(r){return r.name && fields.every(function(f){return Object.prototype.hasOwnProperty.call(r.fields,f);});}).map(function(r){return r.name+' | '+fields.map(function(f){return f+'='+r.fields[f];}).join(' | ');}).join('\n');
  }
  function prettyBlocks(lines,kind){var label=kind==='species'?'Species':kind==='cycle'?'Character':'Pregnancy Character';return lines.map(function(line){var seg=line.split(' | ');return label+': '+seg[0]+'\n'+seg.slice(1).map(function(x){return x.replace(/^([^=]+)=/,'$1: ');}).join('\n');}).join('\n\n');}
  function formatStatus(st){return String(st).replace(/\s+\|\s+/g,'\n').replace(/\n(?=\s*$)/,'');}
  function formatGuide(text){return String(text).replace(/(?<=[.!?])\s+(?=[A-Z])/g,'\n').replace(/\s+(?=(?:WARNING:|Warning:|Example:|COMMANDS:|Defaults:))/g,'\n\n');}
  function parseCard(g,id,text) {
    var src=cardEditable(text);if(!src)return;
    if((id==='species'||id==='cycle'||id==='pregnancy') && src.includes((id==='species'?'Species: ':id==='cycle'?'Character: ':'Pregnancy Character: '))){
      var linear=fromEditableBlocks(src,id);
      if(id==='pregnancy')src=src+'\n'+linear;else src=linear;
    }
    if(id==='player'){
      var n=kv(src,'Player Name');if(n!==null && !/\[/.test(n)){if(validPlayerName(n))g.player.name=n;else error(g,'Player Name must be an actual name (1–4 words).');}
      var sex=kv(src,'Sex');if(sex!==null&&!/\[/.test(sex)){if(/^(female|f)$/i.test(sex))g.player.sex='F';else if(/^(male|m)$/i.test(sex))g.player.sex='M';else error(g,'Sex must be Female or Male.');}
      var sp=kv(src,'Species');if(sp!==null){if(Object.keys(g.species).some(function(x){return norm(x)===norm(sp);}))g.player.species=lookupSpecies(g,sp);else error(g,'Unknown Player Species '+sp+'. Create it in Species Data first.');}
      var aliases=kv(src,'Aliases');if(aliases!==null)g.player.aliases=aliases==='-'?[]:aliases.split(',').map(function(x){return x.trim();}).filter(validPlayerName).slice(0,10);
      editBool(g,src,'Enable Cycle Tracking',g.player,'track');
      if(g.player.sex!=='F' && g.player.track){g.player.track=false;error(g,'Cycle tracking is available to female players only.');}
      ensurePlayer(g);
    } else if(id==='time'){
      var dv=kv(src,'Date'),tv=kv(src,'Time'),t=clone(g.calendar);
      if(dv!==null){var dm=/^(\d{1,2})\/(\d{1,2})\/(\d{1,6})$/.exec(dv);if(dm&&+dm[1]>=1&&+dm[1]<=12&&+dm[2]>=1&&+dm[2]<=30&&+dm[3]>=1){t.month=+dm[1];t.day=+dm[2];t.year=+dm[3];}else error(g,'Date must use MM/DD/YYYY, with days 1–30.');}
      if(tv!==null){var tm=/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(tv);if(tm){var h=+tm[1],min=+tm[2];if(tm[3]){if(h<1||h>12)h=-1;else h=(h%12)+(tm[3].toUpperCase()==='PM'?12:0);}if(h>=0&&h<=23&&min<=59){t.hour=h;t.minute=min;}else error(g,'Invalid clock time.');}else error(g,'Time must be HH:MM (24-hour) or H:MM AM/PM.');}
      if(minuteStamp(t)!==minuteStamp(g.calendar))setCalendar(g,t);
      editInt(g,src,'Minutes Per Action',g.settings,'step',1,1440);
      var fmt=kv(src,'Clock Format');if(fmt!==null){if(fmt==='12'||fmt==='24')g.settings.clock=+fmt;else error(g,'Clock Format must be 12 or 24.');}
      var unit=kv(src,'Temperature Unit');if(unit!==null){if(/^[FC]$/i.test(unit))g.settings.unit=unit.toUpperCase();else error(g,'Temperature Unit must be F or C.');}
      var climate=kv(src,'Climate');if(climate!==null){var cl=CLIMATES.find(function(x){return norm(x)===norm(climate);});if(cl)g.settings.climate=cl;else error(g,'Unknown Climate. See options below.');}
      editBool(g,src,'Extreme Weather',g.settings,'extreme');
      ['Winter','Spring','Summer','Fall'].forEach(function(sea){editInt(g,src,'Custom '+sea+' Temperature F',g.customTemps,sea,-100,150);});
      var rain=kv(src,'Custom Rainfall');if(rain!==null){if(/^(Low|Medium|High)$/i.test(rain))g.customRainfall=title(rain);else error(g,'Custom Rainfall must be Low, Medium or High.');}
      var w=kv(src,'Weather Override');if(w!==null && w.toUpperCase()!=='AUTO' && w!==g.weather.condition){var options=['Clear','Partly Cloudy','Overcast','Rain','Drizzle','Snow','Thunderstorm','Blizzard','Hurricane','Tornado','Heatwave','Drought'];var pick=options.find(function(o){return norm(o)===norm(w);});if(pick){g.weather.condition=pick;g.weather.nextEval=dice(45,180);}else error(g,'Unrecognized weather condition.');}
    }else if(id==='species'){
      var lines=src.split(/\r?\n/).map(function(x){return x.trim();}).filter(function(x){return x.includes('|') && x.includes('Cycle=');});
      lines.forEach(function(line){var name=line.split('|')[0].trim(),p=line.split('|').slice(1).map(function(x){return x.trim();});if(!validSpeciesName(name)){error(g,'Invalid species name '+name);return;}
        var v={};p.forEach(function(a){var m=/^([A-Za-z]+)\s*=\s*(.+)$/.exec(a);if(m)v[m[1].toLowerCase()]=m[2].trim();});
        var c=Number(v.cycle),gest=Number(v.gestation),ow=/^(\d+)-(\d+)$/.exec(v.ovulation||'');
        var weights=String(v.fertility||'').split('/').map(Number);
        var dx=/^(\d+):(\d+)-(\d+)$/.exec(v.delay||'');
        var craze=Number(v.sexcrazed),recovery=(v.recovery!==undefined&&v.recovery!=='AUTO')?Number(v.recovery):null;
        if(!Number.isInteger(c)||c<2||c>500||!Number.isInteger(gest)||gest<1||gest>5000||!ow||+ow[1]<1||+ow[2]<+ow[1]||+ow[2]>c||weights.length!==4||weights.some(function(x){return !Number.isFinite(x)||x<0;})||Math.abs(weights.reduce(function(a,b){return a+b;},0)-100)>.00001||!Number.isFinite(craze)||craze<0||craze>100||!dx||+dx[1]>100||+dx[2]<1||+dx[3]<+dx[2]||+dx[3]>500||(recovery!==null&&(!Number.isInteger(recovery)||recovery<0||recovery>5000))){error(g,'Species '+name+' has invalid values. See format and limits.');return;}
        var key=Object.keys(g.species).find(function(x){return norm(x)===norm(name);})||name;
        g.species[key]={cycleLength:c,ovulationStart:+ow[1],ovulationEnd:+ow[2],gestationDays:gest,weights:{Low:weights[0],Medium:weights[1],High:weights[2],'Very High':weights[3]},sexCrazedPct:craze,delayPct:+dx[1],delayMin:+dx[2],delayMax:+dx[3]};
        if(v.recovery==='AUTO')delete g.species[key].recoveryDays;else if(recovery!==null)g.species[key].recoveryDays=recovery;
      });
      syncSpeciesToCharacters(g);
    }else if(id==='cycle'){
      var rows=src.split(/\r?\n/).map(function(x){return x.trim();}).filter(function(x){return x.includes('|')&&x.includes('CycleDay=');});
      var prior=fromEditableBlocks(cardEditable(g.cardSnapshots.cycle||''),'cycle').split(/\r?\n/).map(function(x){return x.trim();});
      rows.forEach(function(line){var segments=line.split('|').map(function(x){return x.trim();});var c=findCharacter(g,segments[0]);if(!c)return;var options={};segments.slice(1).forEach(function(x){var m=/^([A-Za-z]+)\s*=\s*(.+)$/.exec(x);if(m)options[m[1]]=m[2].trim();});
        var originalRow=prior.find(function(x){return norm(x.split('|')[0])===norm(c.name);})||'';
        var originalFields={};originalRow.split('|').slice(1).forEach(function(x){var m=/^\s*([A-Za-z]+)\s*=\s*(.*)$/.exec(x);if(m)originalFields[m[1]]=m[2].trim();});
        if(options.Fertility&&options.Fertility!==originalFields.Fertility){if(Object.prototype.hasOwnProperty.call(TIERS,options.Fertility))c.fertility=options.Fertility;else error(g,'Invalid fertility tier for '+c.name);}
        if(options.Species&&options.Species!==originalFields.Species){var key=Object.keys(g.species).find(function(k){return norm(k)===norm(options.Species);});if(key)updateCharacterSpecies(g,c,key);else error(g,'Unknown species for '+c.name);}
        if(options.CycleDay!==undefined&&options.CycleDay!==originalFields.CycleDay){var d=Number(options.CycleDay);if(Number.isInteger(d)&&d>=1&&d<=c.cycleLength)c.cycleDay=d;else error(g,'Invalid CycleDay for '+c.name);}
        if(options.CycleLength!==undefined&&options.CycleLength!==originalFields.CycleLength){var len=Number(options.CycleLength);if(Number.isInteger(len)&&len>=2&&len<=500){c.overrides.cycleLength=len;c.cycleLength=len;c.cycleDay=clamp(c.cycleDay,1,len);}else error(g,'Invalid CycleLength for '+c.name);}
        if(options.Gestation!==undefined&&options.Gestation!==originalFields.Gestation){var ge=Number(options.Gestation);if(Number.isInteger(ge)&&ge>=1&&ge<=5000){c.overrides.gestationDays=ge;c.gestationDays=ge;}else error(g,'Invalid Gestation for '+c.name);}
        if(options.Recovery!==undefined&&options.Recovery!==originalFields.Recovery){if(options.Recovery==='AUTO')delete c.overrides.postpartumDays;else if(Number.isInteger(Number(options.Recovery))&&+options.Recovery>=0&&+options.Recovery<=5000)c.overrides.postpartumDays=Number(options.Recovery);else error(g,'Invalid Recovery days for '+c.name);}
        if(options.Aliases!==undefined)c.aliases=options.Aliases==='-'?[]:options.Aliases.split(',').map(function(a){return a.trim();}).filter(validPlayerName).slice(0,10);
      });
    }else if(id==='pregnancy'){
      var p=kv(src,'Force Pregnancy');if(p && p!=='-'){var ma=/^(.*?)\s+(\d{1,3}(?:\.\d+)?)$/.exec(p),c2=ma?findCharacter(g,ma[1]):null;var pct=ma?+ma[2]:-1;if(c2&&pct>=0&&pct<=100&&c2.sex==='F'){c2.pregnant=true;c2.daysPregnant=clamp(Math.max(1,Math.round(c2.gestationDays*pct/100)),1,c2.gestationDays);c2.pregnancyVisible=pct>=5;c2.symptomFlags={};if(!c2.expectedChildren)c2.expectedChildren=chosenMultipleCount(g);notify(g,'Pregnancy manually updated for '+c2.name+'.');}else error(g,'Force Pregnancy format: Name Percent (0–100).');}
      var clear=kv(src,'Clear Pregnancy');if(clear&&clear!=='-'){var ca=findCharacter(g,clear);if(ca){ca.pregnant=false;ca.daysPregnant=0;ca.pregnancyVisible=false;setPaternity(g,ca,'','');ca.symptoms=[];notify(g,'Pregnancy cleared for '+ca.name+'.');}else error(g,'Unknown character in Clear Pregnancy.');}
      var priorPreg=fromEditableBlocks(cardEditable(g.cardSnapshots.pregnancy||''),'pregnancy').split(/\r?\n/);
      var rows2=src.split(/\r?\n/).filter(function(x){return x.includes('|')&&x.includes('Progress=');});rows2.forEach(function(line){var seg=line.split('|').map(function(x){return x.trim();}),cc=findCharacter(g,seg[0]);if(!cc||!cc.pregnant||!cc.pregnancyVisible)return;var original=priorPreg.find(function(x){return norm(x.split('|')[0])===norm(cc.name);})||'';var oldFields={};original.split('|').slice(1).forEach(function(x){var mt=/^\s*([A-Za-z]+)\s*=\s*(.*)$/.exec(x);if(mt)oldFields[mt[1]]=mt[2].trim();});seg.slice(1).forEach(function(x){var ma=/^(Progress|PresumedFather)\s*=\s*(.*)$/i.exec(x);if(!ma||ma[2]===oldFields[ma[1]])return;if(ma[1]==='Progress'){var p=Number(ma[2]);if(Number.isFinite(p)&&p>=0&&p<=100){cc.daysPregnant=clamp(Math.round(cc.gestationDays*p/100),1,cc.gestationDays);}else error(g,'Invalid pregnancy percentage.');}else if(ma[1]==='PresumedFather'){normalizePaternity(cc);cc.paternity.presumedFather=ma[2]==='Unknown'?'':ma[2];normalizePaternity(cc);}});});
    }else if(id==='master'){
      [['Master','master'],['Time','time'],['Weather','weather'],['Cycle','cycle'],['Pregnancy','pregnancy'],['Menstrual','menstrual'],['Symptoms','sickness'],['Delayed Cycles','delays'],['Contraception','contraception'],['Postpartum','postpartum'],['Sex-Crazed','sexCrazed']].forEach(function(x){editBool(g,src,x[0],g.settings,x[1]);});
      editInt(g,src,'Postpartum Percent',g.settings,'postpartumPercent',0,100);
      ['Condom','Pill','Barrier','Potion','Withdrawal'].forEach(function(m){editInt(g,src,m+' Reduction',g.conceptionMethods,m,0,100);});
      editBool(g,src,'Player Children',g.settings,'playerChildren');
      editBool(g,src,'NPC Children',g.settings,'npcChildren');
      var tc=kv(src,'Twin Chance'),tr=kv(src,'Triplet Chance');
      if(tc!==null||tr!==null){var twin=tc===null?g.settings.twinChance:Number(tc),trip=tr===null?g.settings.tripletChance:Number(tr);if(Number.isFinite(twin)&&Number.isFinite(trip)&&twin>=0&&trip>=0&&twin+trip<=100){g.settings.twinChance=twin;g.settings.tripletChance=trip;}else error(g,'Twin Chance and Triplet Chance must be nonnegative percentages totaling at most 100.');}
    }
  }
  function readCardEdits(g,cards) {
    CARD_IDS.forEach(function(id){var index=cardLookup(cards,id);if(index<0)return;var current=String(cards[index].entry||''),prev=g.cardSnapshots[id];if(prev===undefined){ // Newly adopted cards: only parse recognized editable blocks.
      if(current.includes('[EDITABLE SETTINGS]'))parseCard(g,id,current);
    }else if(current!==prev){parseCard(g,id,current);}
    });
  }
  function settingsRows(g) {
    return [['Master','master'],['Time','time'],['Weather','weather'],['Cycle','cycle'],['Pregnancy','pregnancy'],['Menstrual','menstrual'],['Symptoms','sickness'],['Delayed Cycles','delays'],['Contraception','contraception'],['Postpartum','postpartum'],['Sex-Crazed','sexCrazed']].map(function(p){return p[0]+': '+(g.settings[p[1]]?'ON':'OFF');}).join('\n');
  }
  function speciesLine(name,s) {return name+' | Cycle='+s.cycleLength+' | Ovulation='+s.ovulationStart+'-'+s.ovulationEnd+' | Gestation='+s.gestationDays+' | Fertility='+['Low','Medium','High','Very High'].map(function(k){return s.weights[k];}).join('/')+' | SexCrazed='+s.sexCrazedPct+' | Delay='+s.delayPct+':'+s.delayMin+'-'+s.delayMax+' | Recovery='+(s.recoveryDays===undefined?'AUTO':s.recoveryDays);}
  function cycleLine(c) {return c.name+' | Species='+c.species+' | Fertility='+c.fertility+' | CycleDay='+c.cycleDay+' | CycleLength='+c.cycleLength+' | Gestation='+c.gestationDays+' | Recovery='+(c.overrides.postpartumDays===undefined?'AUTO':c.overrides.postpartumDays)+' | Aliases='+(c.aliases.join(',')||'-');}
  function pregnancyLine(c) {var p=normalizePaternity(c);return c.name+' | Progress='+Math.round(100*c.daysPregnant/c.gestationDays)+' | PresumedFather='+(p.presumedFather||'Unknown');}
  function compactEditable(edit,limit){
     var src=String(edit||'');if(src.length<=limit)return src;
     // Never truncate a field mid-line or a multi-line character/species block.
     var blocks=src.split(/\n\n/),chosen=[];
     for(var i=0;i<blocks.length;i++){
       var candidate=chosen.concat(blocks[i]).join('\n\n');
       if(candidate.length>limit)break;
       chosen.push(blocks[i]);
     }
     if(chosen.length)return chosen.join('\n\n');
     var lines=src.split('\n'),out=[];
     for(var j=0;j<lines.length;j++){if(out.concat(lines[j]).join('\n').length>limit)break;out.push(lines[j]);}
     return out.join('\n');
   }
  function renderCard(g,id,section) {
    var status='',edit='',guide='';
    if(id==='player'){
      status='Identity: '+(g.player.name||'NOT CONFIGURED')+' | Sex: '+(g.player.sex==='F'?'Female':g.player.sex==='M'?'Male':'NOT CONFIGURED')+' | Species: '+g.player.species+'\nAutomatic NPC registration: '+(g.player.name&&g.player.sex?'READY':'LOCKED until name and sex are set')+'\nFemale Player Tracking: '+(g.characters.__player__?'ACTIVE':'OFF')+'\nChildren Recorded: '+familyCounts(g,g.player.name||'', '__player__').total+' (male and female players; births as mother or recorded father)';
      edit='Player Name: '+(g.player.name||'[Enter Name]')+'\nSex: '+(g.player.sex==='F'?'Female':g.player.sex==='M'?'Male':'[Male/Female]')+'\nSpecies: '+g.player.species+'\nAliases: '+(g.player.aliases.join(', ')||'-')+'\nEnable Cycle Tracking: '+(g.player.track?'ON':'OFF');
      guide='Fill in Player Name and Sex first. Example: Player Name: William / Sex: Male. Only FEMALE players may enable cycle/pregnancy tracking. Male players should still supply identity to prevent NPC misregistration. Player records are separate from NPCs. Aliases are comma-separated. Unknown NPC sex defaults female. Conflicting narrative identity suspends tracking; confirmed incompatible character-card identity removes tracking.';
    }else if(id==='time'){
      status='Date: '+dateStr(g.calendar)+' | Time: '+clockStr(g.calendar,g)+' | Weekday: '+(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][((ordinal(g.calendar)-2026*360+3)%7+7)%7])+' | Season: '+season(g.calendar)+'\nWeather: '+g.weather.condition+' | Temperature: '+temperature(g)+' | Climate: '+g.settings.climate;
      edit='Date: '+dateStr(g.calendar)+'\nTime: '+clockStr(g.calendar,g)+'\nMinutes Per Action: '+g.settings.step+'\nClock Format: '+g.settings.clock+'\nTemperature Unit: '+g.settings.unit+'\nClimate: '+g.settings.climate+'\nExtreme Weather: '+(g.settings.extreme?'ON':'OFF')+'\nWeather Override: AUTO'+'\n'+['Winter','Spring','Summer','Fall'].map(function(x){return 'Custom '+x+' Temperature F: '+g.customTemps[x];}).join('\n')+'\nCustom Rainfall: '+g.customRainfall;
      guide='Every Do/Say/Story/Continue advances time by default 2 minutes. SLEEP AND ACTIVITIES: Sleeping without a wake-up time advances to 8:00 AM the following day. For sleep until/till/til a named period, the next occurrence is used: morning = 8:00 AM, noon = 12:00 PM, afternoon = 3:00 PM, evening = 6:00 PM, night = 9:00 PM, midnight = 12:00 AM. Examples: I sleep until night. I sleep till morning. I sleep until 3:30 PM. Explicit next/tomorrow advances to the next day. Sleep for 6 hours or train for 3 hours advances by exactly that duration rather than adding the usual two minutes. Twelve months of 30 days, seven-day weeks, 360-day years. Edit Date or Time to jump; forward jumps advance all biological systems, backward edits move only the calendar. Time accepts 8:00 AM or 08:00 (24h); Clock Format accepts 12 or 24; Temperature Unit F or C. Climates: '+CLIMATES.join(', ')+'. Extreme Weather is OFF by default. Custom climate settings are the four Custom seasonal Fahrenheit temperatures plus Custom Rainfall (Low/Medium/High). Weather Override: AUTO, Clear, Partly Cloudy, Overcast, Rain, Drizzle, Snow, Thunderstorm, Blizzard, Hurricane, Tornado, Heatwave, Drought. Climate changes only through this card. Warning: Forward time jumps can trigger birth or cycle changes; changes apply to the entire adventure.';
    }else if(id==='species'){
      status='Species registered: '+Object.keys(g.species).length+' | Registered female characters: '+Object.keys(g.characters).length+'\nSpecies values affect all existing members unless an individual override is set.';
      edit=prettyBlocks(Object.keys(g.species).map(function(n){return speciesLine(n,g.species[n]);}),'species');
      guide='Edit one value per line. To add a species, append a new complete Species: block in the same format. Cycle=days, Ovulation=start-end (inclusive), Gestation=days, Fertility=Low/Medium/High/VeryHigh weights totaling 100, SexCrazed=percent per ovulation window, Delay=chancePercent:minDays-maxDays, Recovery=AUTO (15% of gestation) or a fixed day count. Example: Species: Dragonborn, then one line for Cycle: 35, Ovulation: 15-21, Gestation: 180, Fertility: 10/50/30/10, SexCrazed: 35, Delay: 15:1-3, Recovery: AUTO. Valid cycles 2-500 days; gestation 1-5000; probability 0-100. WARNING: Species changes propagate to registered members, including current pregnancies, unless those values were overridden on that character.';
    }else if(id==='cycle'){
      var list=Object.keys(g.characters).map(function(k){return g.characters[k];});
      status=list.length?list.map(function(c){var st=c.pregnant?(c.pregnancyVisible?'Pregnant ('+Math.round(c.daysPregnant/c.gestationDays*100)+'%)':(c.delayedDays?'Late / Delayed Cycle':'Day '+c.cycleDay+'/'+c.cycleLength)):(c.postpartumRemaining?'Postpartum recovery: '+c.postpartumRemaining+' days':c.delayedDays?'Late / Delayed Cycle':('Day '+c.cycleDay+'/'+c.cycleLength+(g.settings.menstrual&&c.cycleDay<=Math.max(1,Math.round(c.cycleLength*.18))?' (menstrual phase)':'')));return c.name+' ('+c.species+', '+c.fertility+'): Children: '+familyCounts(g,c.name,c.id).total+'; '+st+(c.sexCrazed?' | Sex-Crazed ACTIVE':'')+(c.symptoms.length?' | Symptoms: '+c.symptoms.slice(-2).join(', '):'');}).join('\n'):'No female characters registered. NPCs are discovered during qualifying Do encounters after Player Profile is set.';
      edit=list.length?prettyBlocks(list.map(cycleLine),'cycle'):'';
      guide='Random female NPC cycle starts and fertility tiers use species-specific settings. Sex-Crazed is rolled once per ovulation window and displays HERE, not as an explicit announcement. Editable per character: Species, Fertility (Low/Medium/High/Very High), CycleDay, CycleLength, Gestation, Aliases. CycleLength, Gestation, and Recovery (AUTO or a fixed day count) create individual overrides; species defaults are unaffected. Ordinary delays use species-specific percentages and duration. Male characters cannot be tracked. Player may opt in only if Female. Unknown female NPC names are not guessed from standalone capitalized words.';
    }else if(id==='pregnancy'){
      var visible=Object.keys(g.characters).map(function(k){return g.characters[k];}).filter(function(c){return c.pregnant&&c.pregnancyVisible;});
      var post=Object.keys(g.characters).map(function(k){return g.characters[k];}).filter(function(c){return c.postpartumRemaining>0;});
      status='Visible pregnancies (5% or more):\n'+(visible.length?visible.map(function(c){var p=normalizePaternity(c);return c.name+': '+Math.round(100*c.daysPregnant/c.gestationDays)+'% | Biological Father: '+(p.biologicalFather||'Unknown')+' | Presumed Father: '+(p.presumedFather||'Unknown');}).join('\n'):'None')+'\nPostpartum: '+(post.length?post.map(function(c){return c.name+' ('+c.postpartumRemaining+' days)';}).join(', '):'None')+'\nBirths recorded in persistent state: '+(g.births||[]).length;
      edit='Force Pregnancy: -\nClear Pregnancy: -\n'+(visible.length?prettyBlocks(visible.map(pregnancyLine),'pregnancy'):'(Pregnancy records become editable at 5% progress)');
      guide='Pregnancies stay hidden before 5% progress. Editable: Force Pregnancy (test), Clear Pregnancy, Progress, and PresumedFather. Biological Father is determined by the successful conception roll and cannot be overridden from the card. !preg Sarah 25 pauses for father selection: enter !father John or !cancel. Encounter trigger words include sex, intercourse, make love, sleep with, mate, breed, fuck, penetrate, ejaculate, impregnate (plus recognized variants). Example Do action: I have sex with Sarah. An attempted encounter requires the generated response to confirm completion before a conception roll. Refused encounters never roll. The Player Profile must contain Name and Sex for auto-registration. Use !debug Sarah to inspect the most recent conception roll. Historical births and detailed physical development stay in state.lws and AI model context, not this editable Entry.';
    }else if(id==='master'){
      status='MASTER: '+(g.settings.master?'ACTIVE':'PAUSED')+' | Saved NPCs: '+Object.keys(g.characters).length+' | Species: '+Object.keys(g.species).length+' | Version: '+VERSION;
      edit=settingsRows(g)+'\nPlayer Children: '+(g.settings.playerChildren?'ON':'OFF')+'\nNPC Children: '+(g.settings.npcChildren?'ON':'OFF')+'\nTwin Chance: '+g.settings.twinChance+'\nTriplet Chance: '+g.settings.tripletChance+'\nPostpartum Percent: '+g.settings.postpartumPercent+'\n'+['Condom','Pill','Barrier','Potion','Withdrawal'].map(function(k){return k+' Reduction: '+g.conceptionMethods[k];}).join('\n');
      guide='Player Children and NPC Children are OFF by default; each independently controls NEW permanent birth/child records for that parent category, preserving existing records when turned OFF. A birth may still happen while recording is OFF. Twin Chance defaults to 3%; Triplet Chance defaults to 0.3%; remaining births are singletons. Each infant has independently randomized sex revealed at delivery. The successful conception roll establishes Biological Father; the presumed father is tracked separately. !preg requires player-selected paternity. Multiple infants share the same father for now. ON/OFF controls each module separately. MASTER OFF pauses automatic progress and encounter processing without deleting state. Manual card edits and commands remain usable. Menstrual controls menstrual status; Symptoms controls pregnancy symptom generation; Delayed Cycles controls nonpregnancy delays; Postpartum controls recovery. Postpartum Percent is fraction of gestation (default 15) rounded up; 0 disables duration. Contraceptive reductions are fictional gameplay percentages 0-100, applied multiplicatively after fertility tier. Defaults: Condom 90, Pill 95, Barrier 75, Potion 99, Withdrawal 70. Do not use as real-life medical estimates. Note: time jumps can advance dependent systems even when called manually.';
    }else if(id==='instructions'){
      status='Time, Date, Cycles, and Pregnancy v3.2'+' | Core systems share state.lws.\nDefault: 01/01/2026 8:00 AM; 2 min/action; 12x30-day months.\nConfigure Player (Name and Sex) before expecting automatic character registration.';
      edit='';
      guide='COMMANDS: !help, !debug, !pass 2 days, !step 5, !add Sarah Elf F High, !remove Sarah, !preg Sarah 25, !father John, !cancel, !debug Sarah (private roll details), !setspecies Dragonborn 35 180, !toggle time, !block Chief, !unblock Chief. Commands are optional; Story Cards are the primary settings UI. All commands are processed in Input; availability of silent command turns depends on the host scripting behavior. Automatic female-NPC discovery requires a qualifying Do encounter and identifies context, aliases, and species when possible. Please test in a private scenario before publishing. Player Profile is mandatory for automatic NPC registration. Alerts stay out of story prose. A troubleshooting checklist accompanies the package.';
    }else if(id==='notifications'){
      status=(g.notices||[]).slice(-12).map(function(n){return '['+n.kind.toUpperCase()+'] '+n.text;}).join('\n')||'No notifications yet.';
      edit='';
      guide='User-facing notices are stored here as a fallback when state.message popups are unavailable (including some Phoenix clients). This card is not included in AI narration. Only the most recent 40 notices are kept. Error messages report invalid card edits without replacing the last valid settings.';
    }
    return section==='notes'?'[CURRENT STATUS]\n'+String(formatStatus(status)).slice(0,5500)+'\n\n[GUIDANCE]\n'+String(formatGuide(guide)).slice(0,3000):'[EDITABLE SETTINGS]\n'+compactEditable(edit,1900);
  }
  function syncCardNotes(card,guide){
    if(!card||typeof card!=='object')return;
    var before=String(card.description||''),start='[LWS NOTES]',end='[/LWS NOTES]';
    var payload=start+'\n'+String(guide||'')+'\n'+end;
    var si=before.indexOf(start),ei=si<0?-1:before.indexOf(end,si+start.length);
    if(si>=0&&ei>=0){
      var updated=before.slice(0,si)+payload+before.slice(ei+end.length);
      if(updated!==before)card.description=updated;
    }else card.description=(before?before.trimEnd()+'\n\n':'')+payload;
  }
  function syncCards(g,cards,addCard,updateCard) {
     CARD_IDS.forEach(function(id){var entry=renderCard(g,id),index=cardLookup(cards,id),keys=cardKey(id),type='System';
       try {
         if(index<0){if(typeof addCard==='function'){var result=addCard(keys,entry,type);if(result===false){notify(g,'Could not create Story Card '+TITLES[id]+'.','error');return;}}}
         else if(String(cards[index].entry||'')!==entry && typeof updateCard==='function')updateCard(index,keys,entry,type);
         // Auto-Cards uses direct card.description mutation for Story Card Notes.
         // Replace only our managed section; retain the player's own Notes.
         var liveIndex=cardLookup(cards,id);
         if(liveIndex>=0)syncCardNotes(cards[liveIndex],renderCard(g,id,'notes'));
         g.cardSnapshots[id]=entry;
       }catch(e){notify(g,'Story Card '+TITLES[id]+' sync failed: '+String(e.message||e).slice(0,120),'error');}
     });
  }
  function modelSummary(g) {
    if(!g.settings.master)return '';
    var lines=['[TIME, DATE, CYCLES, AND PREGNANCY: background state, use subtly and consistently]',
      'Date '+dateStr(g.calendar)+', '+clockStr(g.calendar,g)+', season '+season(g.calendar)+', weather '+(g.settings.weather?g.weather.condition+', '+temperature(g):'disabled')+', climate '+g.settings.climate+'.',
      'Respect the conditions in physical description. Do NOT narrate mechanical rolls or reveal hidden game state.'];
    var visible=Object.keys(g.characters).map(function(k){return g.characters[k];});
    visible.slice(0,20).forEach(function(c){if(c.pregnant&&c.pregnancyVisible){var body=physicalDevelopment(c);lines.push(c.name+': pregnancy approx '+Math.round(body.percent)+'%; abdomen: '+body.abdomen+'; weight changes: '+body.weight+'; movement: '+body.movement+'; mobility: '+body.mobility+'; current symptoms: '+(c.symptoms.join(', ')||'none')+'. Biological father '+(normalizePaternity(c).biologicalFather||'unknown')+'; presumed father '+(c.paternity.presumedFather||'unknown')+'.');}
      else if(!c.pregnant){if(c.postpartumRemaining>0)lines.push(c.name+': postpartum recovery.');else if(c.delayedDays)lines.push(c.name+': period is late; pregnancy is NOT confirmed.');}
      if(c.sexCrazed && g.settings.sexCrazed)lines.push(c.name+': currently feels unusually strong romantic/sexual urges, without losing consent or autonomy.');
      if(c.pregnant&&!c.pregnancyVisible&&c.symptoms.includes('unexplained fatigue'))lines.push(c.name+': occasional unexplained fatigue, without any confirmed diagnosis.');
    });
    // Parenthood includes male and female NPCs and players; males need no cycle registration.
    parentRoster(g).forEach(function(p){lines.push('Established family fact: '+p.name+' has '+p.children+' recorded child(ren) ('+p.mother+' births as mother, '+p.father+' as recorded father). Parenthood persists regardless of pregnancy or postpartum status.');});
    // Births remain narrative facts even after postpartum recovery ends.
    (g.births||[]).slice(-30).forEach(function(b){if(b.trackMother===false&&b.trackFather===false)return;lines.push('Established family fact: '+b.motherName+' delivered '+b.childCount+' child(ren) on '+b.date+'. Recorded newborns: '+(b.children||[]).map(function(ch,i){return 'Child '+(i+1)+': '+ch.sex+', name '+(ch.name||'not established');}).join('; ')+'. Biological father: '+(b.biologicalFather||'unknown')+'; presumed father: '+(b.presumedFather||'unknown')+'. Children remain part of the story. Do not invent names, death, or custody.');});
    lines.push('[/TIME, DATE, CYCLES, AND PREGNANCY]');
    return lines.join('\n');
  }
  function fatherCandidate(g,name,cards){
     var candidate=String(name||'').trim();
     if(!candidate||!validPlayerName(candidate))return null;
     if(isPlayerAlias(g,candidate))return g.player.sex==='M'?g.player.name:null;
     var verified=verifiedCardIdentity(candidate,cards);
     if(verified && (verified.sex==='F'||verified.minor===true))return null;
     // Known NPC's cycle tracker only stores females. Confirm adult male
     // identity through character cards or an explicit player choice command.
     var c=findCharacter(g,candidate);
     if(c&&c.sex==='F')return null;
     return candidate;
   }
  function finishFatherSelection(g,text,cards){
     var pending=g.fatherSelection;
     if(!pending)return null;
     var value=String(text||'').trim().replace(/^>\s*You(?:\s+say)?\s*["']?/i,'').replace(/["']\s*$/,'');
     if(/^!cancel$/i.test(value)){
       g.fatherSelection=null;
       notify(g,'Forced pregnancy canceled. No pregnancy was applied.');
       return {text:String(text||'!father'),stop:false};
     }
     value=value.replace(/^!father\s+/i,'').trim();
     var father=fatherCandidate(g,value,cards),c=g.characters[pending.id];
     if(!c||c.sex!=='F'||c.suspended){
       g.fatherSelection=null;error(g,'Target is no longer eligible; pregnancy canceled.');
       return {text:String(text||'!father'),stop:false};
     }
     if(!father||norm(father)===norm(c.name)){
       notify(g,'Choose a valid adult male or compatible father: !father Name. Or !cancel. No story time has passed.','error');
       return {text:String(text||'!father'),stop:false};
     }
     c.pregnant=true;c.daysPregnant=clamp(Math.max(1,Math.floor(c.gestationDays*pending.percent/100)),1,c.gestationDays);
     c.pregnancyVisible=c.daysPregnant/c.gestationDays>=.05;
     setPaternity(g,c,father,presumedPartner(g,c,father));
     c.expectedChildren=chosenMultipleCount(g);c.conceptionEvidence='Player-designated father for manual pregnancy';
     g.lastPartnerByCharacter[norm(c.name)]=father;
     g.fatherSelection=null;
     notify(g,'Pregnancy state manually set for '+c.name+'; biological father: '+father+'.');
     return {text:String(text||'!father'),stop:false};
   }
  function command(g,text){var raw=String(text||'').trim();if(raw.charAt(0)!=='!')return false;
    var parts=raw.match(/(?:"[^"]*"|'[^']*'|\S+)/g)||[];parts=parts.map(function(x){return x.replace(/^['"]|['"]$/g,'');});var cmd=parts[0].toLowerCase();
    if(cmd==='!help'){notify(g,'Use !pass N days, !step N, !add Name Species F Tier, !remove Name, !preg Name Percent, !father Name, !cancel, !setspecies Species Cycle Gestation, !toggle module, !debug. See Instructions card.');}
    else if(cmd==='!step'){var step=Number(parts[1]);if(Number.isInteger(step)&&step>=1&&step<=1440){g.settings.step=step;notify(g,'Step changed to '+step+' minutes.');}else error(g,'!step requires 1-1440 minutes.');}
    else if(cmd==='!pass'){var amount=Number(parts[1]),unit=(parts[2]||'hours').toLowerCase(),mult=/^min/.test(unit)?1:/^hour/.test(unit)?60:/^day/.test(unit)?1440:/^week/.test(unit)?10080:/^month/.test(unit)?43200:/^year/.test(unit)?518400:0;if(!Number.isFinite(amount)||amount<0||!mult)error(g,'Use !pass [positive amount] [min|hour|day|week|month|year].');else if(advance(g,amount*mult,true))notify(g,'Time advanced by '+amount+' '+unit+'.');}
    else if(cmd==='!add'){var name=parts[1],spec=parts[2]||'Human',sex=(parts[3]||'F').toUpperCase(),fert=parts.slice(4).join(' ');if(!name||!validPlayerName(name)||sex!=='F'){error(g,'!add requires an NPC name, valid species, and F (female only).');}
      else if(!g.species[lookupSpecies(g,spec)]||!Object.keys(g.species).some(function(n){return norm(n)===norm(spec);})){error(g,'Unknown species. Add it in Species Data first.');}
      else if(isPlayerAlias(g,name)){error(g,'Cannot register player as NPC.');}
      else {var c=findCharacter(g,name);if(!c){c=newCharacter(g,name,spec,'F',false);g.characters[c.id]=c;}if(fert){if(Object.prototype.hasOwnProperty.call(TIERS,fert))c.fertility=fert;else error(g,'Unrecognized fertility tier.');}notify(g,'Character '+name+' registered.');}}
    else if(cmd==='!remove'){var ch=findCharacter(g,parts.slice(1).join(' '));if(ch&&!ch.isPlayer){delete g.characters[ch.id];notify(g,'Removed '+ch.name+'.');}else error(g,'No removable NPC with that name.');}
    else if(cmd==='!preg'){var name2=parts.slice(1,-1).join(' '),pct=Number(parts[parts.length-1]),ch2=findCharacter(g,name2);if(ch2&&ch2.sex==='F'&&!ch2.suspended&&Number.isFinite(pct)&&pct>=0&&pct<=100&&!((ch2.pregnant)&&normalizePaternity(ch2).biologicalFather)){g.fatherSelection={id:ch2.id,percent:pct};notify(g,'Father selection required for '+ch2.name+'. Enter !father Name (adult male/compatible character), or !cancel. Story time is paused.');}else error(g,'!preg Name Percent (0-100), eligible registered character only.');}
    else if(cmd==='!toggle'){var k=norm(parts[1]).replace(/[ -]/g,''),map={master:'master',time:'time',weather:'weather',cycle:'cycle',pregnancy:'pregnancy',menstrual:'menstrual',symptoms:'sickness',sickness:'sickness',delays:'delays',contraception:'contraception',postpartum:'postpartum',sexcrazed:'sexCrazed',playerchildren:'playerChildren',npcchildren:'npcChildren'};if(map[k]){var p=map[k];g.settings[p]=!g.settings[p];notify(g,p+' '+(g.settings[p]?'ON':'OFF')+'.');}else error(g,'Unknown toggle; see Master Settings.');}
    else if(cmd==='!setspecies'){var spec2=parts[1],cy=Number(parts[2]),ge=Number(parts[3]);if(!validSpeciesName(spec2||'')||!Number.isInteger(cy)||cy<2||cy>500||!Number.isInteger(ge)||ge<1||ge>5000){error(g,'Use !setspecies Species CycleDays GestationDays.');}else{var nm=Object.keys(g.species).find(function(n){return norm(n)===norm(spec2);})||spec2;var data=g.species[nm]||clone(DEFAULTS.Human);data.cycleLength=cy;data.gestationDays=ge;data.ovulationStart=clamp(Math.round(cy*.4),1,cy);data.ovulationEnd=clamp(Math.round(cy*.7),data.ovulationStart,cy);g.species[nm]=data;syncSpeciesToCharacters(g);notify(g,'Updated species '+nm+'. See Species Data for full parameters.');}}
    else if(cmd==='!block'||cmd==='!unblock'){var w=norm(parts.slice(1).join(' '));if(!g.customBlocks)g.customBlocks=[];if(!w)error(g,'Provide a blocked word.');else if(cmd==='!block'){if(!g.customBlocks.includes(w))g.customBlocks.push(w);notify(g,'Blocked '+w+'.');}else{g.customBlocks=g.customBlocks.filter(function(x){return x!==w;});notify(g,'Unblocked '+w+'.');}}
    else if(cmd==='!debug'){var target=findCharacter(g,parts.slice(1).join(' '));var detail=target&&target.lastConceptionRoll?' | '+target.name+' last roll '+target.lastConceptionRoll.roll+'/100, required '+target.lastConceptionRoll.required+', success '+target.lastConceptionRoll.success:'';notify(g,'Debug: '+dateStr(g.calendar)+' '+clockStr(g.calendar,g)+', turn '+g.turn+', NPCs '+Object.keys(g.characters).length+detail+'.');}
    else error(g,'Unknown command '+cmd+'. Type !help.');
    return true;
  }
  function displayNotice(g,state) {if(g.noticePending){state.message=g.noticePending;g.noticePending='';}}
  function actionDurationMinutes(g,text) {
    var action=String(text||'').trim().replace(/^>\s*You\s+(?:say\s+)?/i,'I ');
    if(!/^(?:I|You)\s+/i.test(action))return null;
    if(/^I\s+(?:say|tell|ask|think|wonder|plan|intend|want|wish|hope|consider|remember|describe)\b/i.test(action))return null;
    var sleep=/^(?:I|You)\s+(?:(?:go|went|head|headed|retire|retired)\s+to\s+(?:sleep|bed)|(?:fall|fell)\s+asleep|(?:go|went)\s+back\s+to\s+sleep|(?:sleep|slept|nap|napped)\b|(?:take|took)\s+an?\s+(?:\d+(?:\.\d+)?\s*[- ]\s*(?:minute|min|hour|hr|day)\s+)?nap\b)/i.test(action);
    var activity=/^(?:I|You)\s+(?:(?:spend|spent|use|used|take|took)\s+|(?:train|trained|practice|practiced|work|worked|travel|traveled|travelled|walk|walked|run|ran|ride|rode|drive|drove|cook|cooked|read|write|wrote|study|studied|wait|waited|rest|rested|meditate|meditated|exercise|exercised|build|built|craft|crafted|hunt|hunted|fish|fished|sail|sailed|journey|journeyed|explore|explored|clean|cleaned|farm|farmed|labor|labored|laboured)\b)/i.test(action);
    if(!sleep&&!activity)return null;
    var units={minute:1,minutes:1,min:1,mins:1,hour:60,hours:60,hr:60,hrs:60,day:1440,days:1440,week:10080,weeks:10080};
    var words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
    var number='(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|an?|half(?:\\s+an?)?)';
    var duration=new RegExp('\\b(?:for|over|during|spend|spent|take|took)\\s+(?:about\\s+|roughly\\s+|approximately\\s+)?'+number+'\\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)\\b','i').exec(action);
    if(!duration && sleep){var nap=/\b(?:take|took)\s+an?\s+(\d+(?:\.\d+)?)\s*[- ]\s*(minute|min|hour|hr|day)\s+nap\b/i.exec(action);if(nap)duration=[nap[0],nap[1],nap[2]];}
    if(!duration && sleep)duration=new RegExp('\\b(?:sleep|slept|nap|napped)\\s+'+number+'\\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)\\b','i').exec(action);
    if(duration){
      var raw=duration[1].toLowerCase(),amount=words[raw]||(/^(?:a|an)$/.test(raw)?1:raw.indexOf('half')===0?.5:Number(raw));
      var mins=amount*units[duration[2].toLowerCase()];
      return Number.isFinite(mins)&&mins>0?Math.round(mins):null;
    }
    if(sleep){
      var until=/\b(?:until|till|til)\s+(?:(?:the\s+)?(next|tomorrow)\s+|the\s+)?(morning|noon|afternoon|evening|night|midnight|\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i.exec(action);
      var target=480;
      if(until){
        var clock=until[2].toLowerCase().replace(/\s+/g,'');
        if(clock==='morning')target=480;
        else if(clock==='noon')target=720;
        else if(clock==='afternoon')target=900;
        else if(clock==='evening')target=1080;
        else if(clock==='night')target=1260;
        else if(clock==='midnight')target=0;
        else {var parsed=/^(\d{1,2})(?::(\d{2}))?(am|pm)$/.exec(clock);
          if(parsed){var h=Number(parsed[1]),m=Number(parsed[2]||0);if(h>=1&&h<=12&&m<60)target=((h%12)+(parsed[3]==='pm'?12:0))*60+m;}
        }
      }
      var now=g.calendar.hour*60+g.calendar.minute;
      return until&&!until[1]&&target>now?target-now:1440-now+target;
    }
    return null;
  }
  function processInput(g,text,history,cards,state) {
    readCardEdits(g,cards);
    ensurePlayer(g);
    syncKnownRelationships(g,cards);
    if(g.fatherSelection){var selected=finishFatherSelection(g,text,cards);g.holdOutput=g.noticePending||'Father selection is pending. Enter !father Name or !cancel.';displayNotice(g,state);return selected;}
    if((!g.player.name||!g.player.sex)&&!g.playerPrompted){notify(g,'Setup required: open Player Profile and enter Player Name and Sex. Automatic NPC registration is paused until then.');g.playerPrompted=true;}
    if(g.settings.master)refreshIdentities(g,history,cards);
    g.turn=(g.turn||0)+1;
    if(typeof info!=='undefined' && info && Number.isFinite(info.actionCount))g.lastProcessedActionCount=info.actionCount;
    if(command(g,text)){if(g.fatherSelection){g.turn=Math.max(0,g.turn-1);displayNotice(g,state);return {text:String(text||'!father'),stop:false};}displayNotice(g,state);return {text:text};}
    if(g.settings.master){var activityMinutes=actionDurationMinutes(g,text);advance(g,activityMinutes===null?g.settings.step:activityMinutes,false);g.pending=detectEncounter(g,text,history,cards);}
    else g.pending=null;
    displayNotice(g,state);
    return {text:text};
  }
  function processContext(g,text,cards,state,info,addCard,updateCard) {
    if(g.fatherSelection){displayNotice(g,state);return {text:String(text||' ')};}
    // Continue actions may bypass onInput on some clients. Only advance as a
    // fallback when history explicitly identifies a new Continue action.
    var recent=(typeof history!=='undefined'&&Array.isArray(history))?history[history.length-1]:null;
    if(info&&Number.isFinite(info.actionCount)&&recent&&recent.type==='continue'&&
       g.lastProcessedActionCount!==info.actionCount&&g.settings.master){
      advance(g,g.settings.step,false);g.lastProcessedActionCount=info.actionCount;g.turn++;
    }
    if(info&&Number.isFinite(info.actionCount))g.lastActionCount=info.actionCount;
    readCardEdits(g,cards);ensurePlayer(g);syncKnownRelationships(g,cards);
    if(g.settings.master&&typeof history!=='undefined'&&Array.isArray(history))refreshIdentities(g,history,cards);
    syncCards(g,cards,addCard,updateCard);
    var summary=modelSummary(g),out=String(text||'');
    if(summary && (!info||!Number.isFinite(info.maxChars)||out.length+summary.length+2<=info.maxChars))out+='\n\n'+summary;
    displayNotice(g,state);
    return {text:out};
  }
  function processOutput(g,text,state) {if(g.holdOutput){var held=String(g.holdOutput);g.holdOutput=null;displayNotice(g,state);return {text:held};}if(g.fatherSelection)return {text:'Father selection required. Enter !father Name or !cancel.'};finishEncounter(g,text);confirmPaternityFromStory(g,text);
    if(g.settings.master&&typeof history!=='undefined'&&Array.isArray(history))refreshIdentities(g,history.concat([{type:'continue',text:String(text||'')}]),typeof storyCards!=='undefined'?storyCards:[]);displayNotice(g,state);return {text:text};}
  return {VERSION:VERSION,initialize:initialize,processInput:processInput,processContext:processContext,processOutput:processOutput,
    advance:advance,setCalendar:setCalendar,newCharacter:newCharacter,conception:conception,chance:chance,findCharacter:findCharacter,
    detectEncounter:detectEncounter,detectDo:detectDo,renderCard:renderCard,readCardEdits:readCardEdits,syncCards:syncCards,cardKey:cardKey,
    dateStr:dateStr,minuteStamp:minuteStamp,fromStamp:fromStamp,notify:notify};
})();
