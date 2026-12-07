const recallFilters = {scope:'notes',paper:'all',format:'all',pick:'a3'};
const recallPapers = {
  e1:['E1 · Written paper','E1 · ورقة مقالي'],
  e234:['E2–4 · Multiple choice (copy E5–7)','E2–4 · اختيار (النسخة التانية E5–7)'],
  e8:['E8 · Written paper','E8 · ورقة مقالي'],
  e9:['E9 · Objective section','E9 · جزء الاختيار'],
  e10:['E10 · Written section','E10 · الجزء المقالي']
};
const recallTopics = {
  domains:'Domain',limits:'Limits & Continuity',partials:'Partial Derivatives',
  chain:'Euler & Chain Rule',geometry:'Geometry & Implicit Differentiation',
  taylor:'Taylor & Lagrange Remainder',extrema:'Extrema',parameter:'Leibniz Rule',
  multiple:'Multiple Integrals',line:'Line Integrals',green:'Green’s Theorem'
};
const extraTopics = new Set(['multiple','line','green']);
const leadingRecall = ['a3','a2','e1','e2','l1'];
function recallItems(){
  const {scope,paper,format} = recallFilters;
  const cards = pastPaperSolutions.filter(card=>
    (scope==='all'||(scope==='extra')===extraTopics.has(card.topic)) &&
    (paper==='all'||card.papers.includes(paper)) &&
    (format==='all'||card.type===format));
  if(paper==='all' && scope!=='extra'){
    const rank = new Map(leadingRecall.map((id,index)=>[id,index]));
    cards.sort((a,b)=>(rank.get(a.id)??leadingRecall.length)-(rank.get(b.id)??leadingRecall.length));
  }
  return cards;
}
function recallOption(value,label,selected){
  return '<option value="'+value+'"'+(value===selected?' selected':'')+'>'+escapeText(label)+'</option>';
}
function recallTitle(card){
  if(language==='en') return escapeText(card.title);
  return card.arTitle.split(/([A-Za-z][A-Za-z0-9’'-]*(?: [A-Za-z][A-Za-z0-9’'-]*)*)/).map((part,i)=>
    i%2?'<bdi lang="en" dir="ltr">'+escapeText(part)+'</bdi>':escapeText(part)).join('');
}
function recallActions(card,items){
  const i=items.indexOf(card);
  const step=([other,label])=>other?
    '<button class="btn" type="button" data-recall-pick="'+other.id+'">'+label+'</button>':
    '<button class="btn" type="button" disabled>'+label+'</button>';
  return '<div class="recall-card-actions">'+
    step([items[i-1],tr('Previous','السؤال السابق')])+step([items[i+1],tr('Next','السؤال التالي')])+
    (card.practiceId?'<a href="#practice" class="btn recall-practice-link" data-show-question="'+card.practiceId+'">'+tr('Try the exercise','جرّب السؤال في التدريب')+'</a>':'')+
    '</div>';
}
function recallCard(card,items){
  const title=recallTitle(card);
  const scope=extraTopics.has(card.topic)?
    '<span class="recall-extra">'+tr('Outside the notes','خارج المذكرة')+'</span>':'';
  const prompt='<div class="recall-prompt" dir="ltr" lang="en">'+rich(card.prompt)+'</div>';
  const label='<bdi class="source" lang="en">'+escapeText(card.ref)+'</bdi>';
  const cue=rich(tr(card.cue,card.arCue));
  const result=rich(card.result);
  const steps='<ol class="recall-steps">'+tr(card.en,card.ar).map(line=>'<li><span>'+rich(line)+'</span></li>').join('')+'</ol>';
  const actions=recallActions(card,items);
  if(language==='ar'){
    return '<article class="recall-card recall-card-ar" data-anchor="recall-solution" id="recall-solution">'+
      '<header class="recall-card-head"><div class="recall-meta">'+label+' '+scope+'</div><h2 tabindex="-1">'+title+'</h2>'+
      '<bdi class="recall-term" dir="ltr" lang="en">'+escapeText(recallTopics[card.topic])+'</bdi></header>'+
      '<div class="recall-ar-brief">'+prompt+'<div class="recall-cue"><h3>مفتاح الحل</h3><p>'+cue+'</p></div></div>'+
      '<div class="recall-ar-work"><h3>تكتب إيه في الحل؟</h3>'+steps+'</div>'+
      '<div class="recall-result"><h3>الإجابة</h3><p dir="ltr" lang="en">'+result+'</p></div>'+actions+'</article>';
  }
  return '<article class="recall-card" data-anchor="recall-solution" id="recall-solution">'+
    '<header class="recall-card-head"><div class="recall-meta">'+label+' <span class="recall-term">'+escapeText(recallTopics[card.topic])+'</span> '+scope+'</div><h2 tabindex="-1">'+title+'</h2></header>'+
    prompt+'<div class="recall-cue"><h3>First move</h3><p>'+cue+'</p></div>'+
    '<div class="recall-en-work"><h3>Worked solution</h3>'+steps+'</div>'+
    '<div class="recall-result"><h3>Final answer</h3><p>'+result+'</p></div>'+actions+'</article>';
}
function recallIndex(items,active){
  return '<nav class="recall-index" aria-label="'+tr('Past paper questions','أسئلة الامتحانات')+'">'+
    '<h2>'+tr('Question index','اختار سؤال للمراجعة')+'</h2><div class="recall-index-items">'+
    items.map(card=>'<button class="recall-index-item" type="button" data-recall-pick="'+card.id+'"'+
      (card===active?' aria-current="true"':'')+'><bdi class="source" lang="en">'+escapeText(card.ref)+'</bdi><span>'+recallTitle(card)+'</span></button>').join('')+
    '</div></nav>';
}
function recallWorkspace(){
  const items=recallItems();
  const active=items.find(card=>card.id===recallFilters.pick)??items[0];
  recallFilters.pick=active?.id??'';
  const panel='<div class="recall-workspace" id="recall-workspace">'+(
    active?recallIndex(items,active)+recallCard(active,items):
    '<p class="box">'+tr('No questions match those filters.','مفيش أسئلة بالفلترة دي.')+'</p>'
  )+'</div>';
  return '<section class="recall-selection" id="recall-selection"><p class="recall-count meta" role="status">'+items.length+' '+tr('solutions shown','حل ظاهر')+'</p>'+panel+'</section>';
}
function recallView(){
  const scopes = [
    ['notes',tr('In the notes','في المذكرة')],
    ['extra',tr('Outside the notes','خارج المذكرة')],
    ['all',tr('All questions','كل الأسئلة')]
  ];
  const formats = [
    ['all',tr('All formats','مقالي واختيار')],
    ['written',tr('Written','مقالي')],
    ['objective',tr('Multiple choice','اختيار')]
  ];
  const hero = language==='ar'?
    '<div class="recall-hero-copy"><h1>بصمجة</h1><p>راجع سؤال الامتحان، افتكر أول خطوة، واكتب الحل في كام سطر. نص السؤال والمصطلحات بالإنجليزي، والخطوات بالمصري.</p></div>'+
    '<div class="recall-hero-note"><strong>'+pastPaperSolutions.length+'</strong><span>حل مختصر من الامتحانات</span></div>':
    '<div class="recall-hero-copy"><div class="kicker">Exam recall</div><h1>Past paper playbook</h1><p>Find the first move, follow the essential steps and check the final answer.</p></div>'+
    '<div class="recall-hero-note"><strong>'+pastPaperSolutions.length+'</strong><span>worked solutions</span></div>';
  return '<header class="recall-hero" data-anchor="recall-top">'+hero+'</header>'+
    '<div class="recall-controls" aria-label="'+tr('Filter past paper solutions','فلترة حلول الامتحانات')+'">'+
    '<div class="recall-tabs" role="group" aria-label="'+tr('Study scope','نطاق المراجعة')+'">'+scopes.map(([value,label])=>
      '<button type="button" class="btn" data-recall-scope="'+value+'" aria-pressed="'+(recallFilters.scope===value)+'">'+label+'</button>').join('')+'</div>'+
    '<div class="recall-selects"><label>'+tr('Paper','الورقة')+' <select data-recall-filter="paper">'+
      recallOption('all',tr('All papers','كل الأوراق'),recallFilters.paper)+Object.entries(recallPapers).map(([value,paper])=>recallOption(value,tr(...paper),recallFilters.paper)).join('')+
    '</select></label><label>'+tr('Format','نوع السؤال')+' <select data-recall-filter="format">'+
      formats.map(([value,label])=>recallOption(value,label,recallFilters.format)).join('')+'</select></label></div></div>'+
    recallWorkspace()+'<p class="recall-source-note">'+tr('E numbers are PDF page numbers. E5–7 duplicate E2–4. The same Taylor question on E8 and E10 gets one solution with both references.','أرقام E هي ترتيب صفحات الـ PDF. الصفحات E5–7 نسخة من E2–4، وسؤال Taylor اللي اتكرر بنفس الصيغة في E8 وE10 له حل واحد ومرجعين.')+'</p>'+footer();
}
function updateRecallSelection(resetScroll=false){
  const old = $('#recall-selection');
  const previousScroll = resetScroll ? 0 : $('.recall-index-items')?.scrollTop;
  old.outerHTML = recallWorkspace();
  const index=$('.recall-index-items');
  if(index && previousScroll) index.scrollTop=previousScroll;
}
function pickRecall(id){
  recallFilters.pick=id;
  updateRecallSelection();
  const target = $('#recall-solution');
  if(!target) return;
  $('h2',target).focus({preventScroll:true});
  const offset=target.getBoundingClientRect().top;
  if(offset<topBar.getBoundingClientRect().bottom+8 || offset>innerHeight*.67){
    target.scrollIntoView({block:'start',behavior:motion.matches?'auto':'smooth'});
  }
}
