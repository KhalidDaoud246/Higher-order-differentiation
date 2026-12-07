const root = document.documentElement;
const topBar = document.querySelector('#top');
const sidebar = document.querySelector('#sidebar');
const main = document.querySelector('#main');
const wipe = document.querySelector('#wipe');
const $ = (selector, within = document) => within.querySelector(selector);
const $$ = (selector, within = document) => [...within.querySelectorAll(selector)];
const load = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem('calculus-studio:'+k)) ?? fallback; }
  catch { return fallback; }
};
const save = (k, value) => {
  try { localStorage.setItem('calculus-studio:'+k, JSON.stringify(value)); }
  catch { /* The current session still works if browser storage is unavailable. */ }
};
let language = load('language','en') === 'ar' ? 'ar' : 'en';
let theme = load('theme','dark') === 'light' ? 'light' : 'dark';
const attempts = load('attempts',{});
const complete = new Set(load('complete',[]));
const openQuestions = new Set();
const solutions = new Set();
const openExamples = new Set();
const practice = {chapter:'all',kind:'all'};
const labs = {};
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let route = '';
let transitioning = false;
let observer;
const two = number=>String(number).padStart(2,'0');
const tr = (en,ar)=>language==='ar'?ar:en;
const escapeText = value=>String(value).replace(/[&<>"']/g, char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const notation = text=>escapeText(text)
  .replace(/\^\{([^{}]+)\}|\^([a-zA-Z0-9α-ω])(?![a-zA-Z0-9α-ω])/g,(_,group,symbol)=>'<sup>'+(group??symbol)+'</sup>')
  .replace(/_\{([^{}]+)\}|_([a-zA-Z0-9α-ω])(?![a-zA-Z0-9α-ω])/g,(_,group,symbol)=>'<sub>'+(group??symbol)+'</sub>');
const rich = text=>text.split('~').map((part,i)=>i%2?'<bdi class="math" dir="ltr">'+notation(part)+'</bdi>':escapeText(part)).join('');
const pages = range=>'<bdi dir="ltr">'+range+'</bdi>';
const chapterName = chapter=>tr(chapter.title,chapter.ar);
const chapterURL = i=>'#chapter-'+(i+1);
const sourceName = source=>source==='new'?tr('Original practice','تدريب جديد'):source;
const currentQuestionCount = () => questions.filter(q=>attempts[q.id]?.reviewed).length;

function appearance(){
  root.lang=language;
  root.dir=tr('ltr','rtl');
  root.dataset.theme=theme;
  $('meta[name=theme-color]').content=css('--bg');
  $('#skip').textContent=tr('Skip to main content','انتقل للمحتوى');
}
function nav(){
  const navItem = (url,label,active)=>'<a href="'+url+'"'+(active?' aria-current="page"':'')+'>'+label+'</a>';
  topBar.innerHTML =
    '<a href="#home" class="brand"><span class="logo" aria-hidden="true">∂</span>'+tr('Calculus Studio','معمل التفاضل')+'</a>'+
    '<nav class="top-nav" aria-label="'+tr('Main navigation','أقسام الموقع')+'">'+
    navItem('#home',tr('Overview','الرئيسية'),route==='home')+
    navItem('#practice',tr('Exam practice','تدريب الامتحان'),route==='practice')+
    navItem('#recall',tr('Exam recall','بصمجة'),route==='recall')+
    navItem('#sources',tr('Exam map','خريطة الامتحانات'),route==='sources')+
    '</nav><div class="controls">'+
    '<button class="control lang-control" data-toggle="language" lang="'+tr('ar','en')+'" aria-label="'+tr('Switch to Arabic','Switch to English')+'">'+tr('عربي','EN')+'</button>'+
    '<button class="control theme-control" data-toggle="theme" aria-label="'+(theme==='dark'?tr('Switch to light mode','شغّل الوضع الفاتح'):tr('Switch to dark mode','شغّل الوضع الداكن'))+'">'+(theme==='dark'?'☼':'☾')+'</button></div>';
  sidebar.innerHTML =
    '<nav aria-label="'+tr('Chapters','الفصول')+'"><div class="side-label">'+tr('Course chapters','فصول المذكرة')+'</div><div class="side-links">'+
    chapters.map((ch,i)=>'<a class="side-link" href="'+chapterURL(i)+'"'+(route===('chapter-'+(i+1))?' aria-current="page"':'')+'>'+
    '<span class="side-num">'+two(i+1)+'</span><span>'+chapterName(ch)+'</span>'+(complete.has(i)?'<span class="done" aria-label="'+tr('Completed','اتراجع')+'">✓</span>':'')+'</a>').join('')+
    '</div></nav><div class="progress-card"><div class="progress-label"><span>'+tr('Chapters reviewed','اتراجع')+'</span><span dir="ltr">'+complete.size+' / 5</span></div><progress aria-label="'+tr('Chapters reviewed','الفصول اللي اتراجعت')+'" value="'+complete.size+'" max="5"></progress></div>';
}
const footer=()=>'<footer class="footer">'+tr('Calculus Studio · Advanced calculus study notes and written practice','معمل التفاضل · شرح وتدريب مقالي على التفاضل العالي')+'</footer>';
function home(){
  const cards = chapters.map((ch,i)=>'<a class="chapter-card" href="'+chapterURL(i)+'"><div class="card-top"><span class="glyph" aria-hidden="true">'+ch.glyph+'</span><span class="meta page-ref">'+tr('pp. ','ص ')+pages(ch.pages)+'</span></div><h3>'+chapterName(ch)+'</h3><p>'+tr(ch.intro,ch.term)+'</p></a>').join('');
  const next = chapters.findIndex((_,i)=>!complete.has(i));
  return '<section class="hero" data-anchor="intro"><div class="hero-copy">'+
    '<div class="kicker">'+tr('Advanced calculus','Advanced Calculus')+'</div>'+
    '<h1>'+tr('Study advanced<br><em>calculus.</em>','ذاكر <em>التفاضل العالي</em><br>خطوة بخطوة')+'</h1>'+
    '<p>'+tr('Work through the handwritten notes, explore the graphs and practise full written solutions.','افهم الفكرة بالمصري، جرّب الرسم بنفسك، واكتب حلول لأسئلة الامتحان بالإنجليزي.')+'</p>'+
    '<div class="hero-actions"><a class="btn primary" href="'+chapterURL(Math.max(0,next))+'">'+(next>0?tr('Continue studying','كمّل المذاكرة'):tr('Start studying','ابدأ المذاكرة'))+'</a>'+
    '<a class="btn hero-secondary" href="#practice">'+tr('Open exam practice','افتح التدريب المقالي')+'</a></div></div>'+
    '<canvas class="hero-plot" id="hero-plot" role="img" aria-label="'+tr('Wireframe graph of a saddle surface','رسم ثلاثي الأبعاد لسطح saddle')+'"></canvas><span class="hero-mark">z = x² − y²</span></section>'+
    '<section class="section" data-anchor="map"><div class="section-head"><div><div class="kicker">'+tr('Study guide','دليل المذاكرة')+'</div><h2>'+tr('Chapter map','خريطة الفصول')+'</h2></div><div class="meta">'+tr('5 chapters · 38 pages','٥ فصول · ٣٨ صفحة')+'</div></div>'+
    '<div class="grid">'+cards+'</div></section>'+
    '<section class="section focus-card" data-anchor="exam"><div><div class="kicker">'+tr('Written exam','الامتحان المقالي')+'</div><h2>'+tr('Practise the questions that repeat','اتدرّب على الأفكار اللي اتكررت')+'</h2>'+
    '<p>'+tr('Start with Taylor and Lagrange remainder, then try Euler proofs and the remaining topics. Every prompt is in English.','ابدأ بـ Taylor وLagrange remainder، وبعدها جرّب إثباتات Euler وباقي المواضيع. كل نصوص الأسئلة بالإنجليزي.')+'</p></div>'+
    '<a class="btn" href="#recall">'+tr('Open exam recall','افتح بصمجة')+'</a></section>'+footer();
}
const labSettings = [
  {title:['Domain explorer','جرّب الـ Domain'], description:['Move the point and switch between three regions. A dashed boundary is excluded.','حرّك النقطة وبدّل شكل المجال. الحد المتقطع مستبعد.'], label:['Test point x-coordinate','إحداثي x لنقطة الاختبار'],modes:[['disk','Open disk'],['wedge','Square root × log'],['square','Closed square']],range:[-3,3,.1,1]},
  {title:['Path test','جرّب نهايات المسارات'],description:['Change the slope m. The value of 2xy/(x²+y²) along y=mx changes even as the point approaches the origin.','غيّر ميل المسار m. قيمة الكسر على الخط بتتغيّر، فشوف بنفسك ليه الـ Joint limit بتفشل.'],label:['Slope m','الميل m'],range:[-2,2,.05,1]},
  {title:['Scaling and Euler','تكبير النقطة وعلاقته بـ Euler'],description:['Scale the point (1,1) in f=x²+3y². Both coordinates scale by λ and the output by λ².','كبّر (1,1) على نفس الشعاع. في الدالة دي المدخل يكبر λ مرة، والنتيجة تكبر λ² مرة.'],label:['Scale λ','معامل التكبير λ'],range:[.25,2.5,.05,1.5]},
  {title:['Taylor on the slice y=0','شوف Taylor على المقطع y=0'],description:['Compare the exponential (purple) with the quadratic approximation (accent). Pull the point away from the origin to see the error grow.','حرّك x بعيد عن الأصل. هتشوف الفرق بين منحنى eˣ ومنحنى الـ quadratic approximation يكبر.'],label:['x-coordinate','قيمة x'],range:[-1.9,1.35,.05,.8]},
  {title:['Saddle slices and moving bounds','مقاطع الـ Saddle وحدود Leibniz'],description:['Rotate a line through the saddle z=x²−y², or move both endpoints for J(a)=∫(x²+a) dx over [a,2a]. The integral plot scales the vertical axis.','لفّ خط من الأصل على سطح saddle، أو حرّك حدين تكامل J(a) على [a,2a]. ارتفاع منحنى التكامل مرسوم بمقياس مختلف.'],label:['Angle θ or parameter a','الزاوية θ أو المعامل a'],modes:[['saddle','Saddle slices'],['leibniz','Moving bounds']],range:[0,180,1,0]}
];
function labRange(i,mode){ return i===4 && mode==='leibniz'?[.25,1.75,.05,1]:labSettings[i].range; }
function labView(i){
  const setup=labSettings[i];
  const state=labs[i] ?? (labs[i]={mode:setup.modes?.[0][0],value:setup.range[3]});
  const [min,max,step]=labRange(i,state.mode);
  const label=tr(...setup.label);
  const selector=setup.modes?'<select class="viz-select" id="viz-mode" dir="ltr" aria-label="'+tr('Graph mode','نوع الرسم')+'">'+
    setup.modes.map(([value,name])=>'<option value="'+value+'"'+(value===state.mode?' selected':'')+'>'+name+'</option>').join('')+'</select>':'';
  return '<aside class="viz" data-lab="'+i+'" data-anchor="lab"><div class="kicker">'+tr('Interactive graph','رسم تفاعلي')+'</div><h2>'+tr(...setup.title)+'</h2>'+
    '<canvas id="viz-plot" role="img" aria-label="'+tr(...setup.title)+'"></canvas><p>'+tr(...setup.description)+'</p>'+
    selector+'<input class="viz-control" id="viz-slider" type="range" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+state.value+'">'+
    '<output id="viz-output" for="viz-slider"></output></aside>';
}
function chapterView(i){
  const ch=chapters[i];
  const done=complete.has(i);
  const questionCount=questions.filter(q=>q.c===i).length;
  const articles=ch.lessons.map((lesson,j)=>{
    const id='topic-'+i+'-'+j;
    const worked='<details class="worked" data-example="'+id+'"'+(openExamples.has(id)?' open':'')+'><summary>'+tr('Worked example','مثال محلول')+'</summary><p>'+rich(tr(lesson.example,lesson.exampleAr))+'</p></details>';
    const math='<div class="eq" dir="ltr">'+notation(lesson.math)+'</div>';
    const body='<p>'+rich(tr(lesson.en,lesson.egyptian))+'</p>';
    return '<article id="'+id+'" class="topic" data-anchor="'+id+'"><span class="source" lang="en">N'+lesson.pages+'</span>'+
      '<h2>'+tr(lesson.title,lesson.ar)+'</h2>'+tr(body+math+worked,body+worked+math)+'</article>';
  }).join('');
  return '<header class="page-head" data-anchor="chapter-top"><div class="kicker">'+tr('Chapter ','فصل ')+two(i+1)+' · '+tr('Notes pp. ','المذكرة ص ')+pages(ch.pages)+'</div>'+
    '<h1>'+chapterName(ch)+'</h1>'+(language==='ar'?'<p lang="en"><bdi>'+ch.term+'</bdi></p>':'')+'<p>'+tr(ch.intro,ch.introAr)+'</p>'+
    '<div class="page-actions"><a class="btn primary" data-practice-chapter="'+i+'" href="#practice">'+tr(questionCount+' written questions',questionCount+' أسئلة مقالية')+'</a>'+
    '<button class="btn" data-complete="'+i+'" aria-pressed="'+done+'">'+(done?tr('✓ Reviewed','✓ اتراجع'):tr('Mark reviewed','علّم إنه اتراجع'))+'</button></div>'+
    '<nav class="jump-list" aria-label="'+tr('Jump to topic','انتقل للموضوع')+'">'+ch.lessons.map((l,j)=>'<a href="#topic-'+i+'-'+j+'" data-jump="topic-'+i+'-'+j+'">'+tr(l.title,l.ar)+'</a>').join('')+
    '</nav></header><div class="reading"><div class="topic-stack">'+articles+'</div>'+labView(i)+'</div>'+
    '<section class="section focus-card"><div><h2>'+tr('Put it into an exam answer','اكتب حل مقالي للفصل')+'</h2><p>'+tr('Write your reasoning, check the key results and compare with the worked solution.','اكتب خطواتك، راجع النتايج المهمة، وبعدها قارن بالحل النموذجي.')+'</p></div>'+
    '<a class="btn primary" data-practice-chapter="'+i+'" href="#practice">'+tr('Practise this chapter','تدرّب على الفصل')+'</a></section>'+footer();
}
function questionView(q){
  const item=attempts[q.id] ?? {};
  const opened=openQuestions.has(q.id);
  const show=solutions.has(q.id);
  const localized=tr(q.en,q.ar);
  const reviewed=item.reviewed;
  return '<article class="problem" id="'+q.id+'" data-anchor="'+q.id+'"><div class="card-top"><div><span class="source" lang="en">'+sourceName(q.source)+'</span><span class="meta">'+tr('Chapter ','فصل ')+(q.c+1)+'</span>'+
    (reviewed?'<span class="done"> ✓ '+tr('Reviewed','اتراجع')+'</span>':'')+'</div>'+
    '<button class="btn" data-open="'+q.id+'" aria-controls="work-'+q.id+'" aria-expanded="'+opened+'">'+(opened?tr('Close','اقفل'):tr('Solve','حل السؤال'))+'</button></div>'+
    '<h2 class="problem-prompt" lang="en" dir="ltr">'+q.title+'</h2><p class="problem-prompt" lang="en" dir="ltr">'+rich(q.prompt)+'</p>'+
    '<div id="work-'+q.id+'" class="problem-body"'+(opened?'':' hidden')+'><label class="form-label" for="draft-'+q.id+'">'+tr('Your written solution','اكتب حلك بالخطوات')+'</label>'+
    '<textarea dir="auto" spellcheck="false" data-draft="'+q.id+'" id="draft-'+q.id+'" placeholder="'+tr('Set up the problem and justify each step…','اكتب خطوات الحل والاستنتاج هنا…')+'">'+escapeText(item.draft||'')+'</textarea>'+
    '<div class="form-label">'+tr('Checkpoints','تحقّق من النتايج')+'</div><div class="save-note">'+tr('Use a fraction, a decimal to 3+ places, or expressions such as pi/2 and sqrt(2).','ينفع تكتب كسر، رقم عشري بـ٣ خانات على الأقل، أو تعبير زي pi/2 وsqrt(2).')+'</div>'+
    '<form data-form="'+q.id+'"><div class="check-fields" lang="en" dir="ltr">'+q.checks.map((field,j)=>'<label>'+field.label+
    '<input type="text" name="answer-'+j+'" autocomplete="off" spellcheck="false" maxlength="120" value="'+escapeText(item.values?.[j]||'')+'" aria-describedby="feedback-'+q.id+'-'+j+'">'+
    '<span class="field-result" id="feedback-'+q.id+'-'+j+'"></span></label>').join('')+'</div>'+
    '<div class="problem-controls"><button class="btn primary" type="submit">'+tr('Check results','تحقّق من النتايج')+'</button><button class="btn" type="button" data-solution="'+q.id+'" aria-expanded="'+show+'" aria-controls="solution-'+q.id+'">'+(show?tr('Hide solution','اخفي الحل'):tr('Show model solution','اعرض الحل النموذجي'))+'</button></div>'+
    '<p class="validation-status" role="status"></p></form>'+
    '<div class="solution" id="solution-'+q.id+'"'+(show?'':' hidden')+'><h3>'+tr('Model solution & marking steps','الحل النموذجي وخطوات المراجعة')+'</h3>'+
    '<p>'+tr('Tick each step you can justify in your own solution. The automatic check covers the checkpoint fields.','علّم على كل خطوة قدرت تبرّرها في حلك. التحقق التلقائي بيشوف خانات النتايج.')+'</p>'+
    '<div class="rubric">'+localized.map((step,j)=>'<label><input type="checkbox" data-rubric="'+q.id+'" data-step="'+j+'"'+(item.steps?.[j]?' checked':'')+'><span>'+rich(step)+'</span></label>').join('')+'</div>'+
    '<div class="page-actions"><button class="btn" data-reviewed="'+q.id+'" aria-pressed="'+Boolean(reviewed)+'">'+(reviewed?tr('✓ Reviewed','✓ اتراجع'):tr('Mark question reviewed','علّم السؤال إنه اتراجع'))+'</button></div></div></div></article>';
}
function shownQuestions(){
  return questions.filter(q=>(practice.chapter==='all'||String(q.c)===practice.chapter)&&(practice.kind==='all'||(practice.kind==='new')===(q.source==='new')));
}
function practiceView(){
  const option=(value,label,selected)=>'<option value="'+value+'"'+(value===selected?' selected':'')+'>'+label+'</option>';
  const list=shownQuestions();
  return '<header class="page-head" data-anchor="practice-top"><div class="kicker">'+tr('Written exam','الامتحان المقالي')+'</div><h1>'+tr('Exam practice','التدريب المقالي')+'</h1>'+
    '<p>'+tr('Write an English answer, verify the checkpoints, then reveal the solution. Drafts and progress are saved in this browser.','أسئلة الامتحان كلها بالإنجليزي. اكتب حلك، جرّب التحقق، وبعدها افتح الحل. محاولاتك بتتحفظ في المتصفح ده.')+'</p></header>'+
    '<div class="filters"><label>'+tr('Chapter','الفصل')+' <select data-filter="chapter">'+option('all',tr('All chapters','كل الفصول'),practice.chapter)+
    chapters.map((ch,i)=>option(String(i),chapterName(ch),practice.chapter)).join('')+'</select></label>'+
    '<label>'+tr('Source','المصدر')+' <select data-filter="kind">'+option('all',tr('All questions','كل الأسئلة'),practice.kind)+
    option('past',tr('Past exam','امتحان سابق'),practice.kind)+option('new',tr('Original practice','تدريب جديد'),practice.kind)+'</select></label></div>'+
    '<p class="meta" id="counts">'+list.length+' '+tr('questions shown','أسئلة معروضة')+' · '+currentQuestionCount()+'/'+questions.length+' '+tr('reviewed','اتراجع')+'</p>'+
    '<div class="problem-list">'+(list.length?list.map(questionView).join(''):'<p class="box">'+tr('No questions match these filters.','مفيش أسئلة بالفلترة دي.')+'</p>')+'</div>'+footer();
}
function sourcesView(){
  const patterns=[
    ['Taylor polynomial + Lagrange remainder','Taylor مع Lagrange remainder','E1 Q2(b), E8 Q1(b), E10 Q2(b)','The same request appears on three essay pages. E8 and E10 use eˣ+cos y. E1 changes the function.','نفس المطلوب ظهر في ٣ صفحات مقالية. E8 وE10 فيهم نفس الدالة، وE1 غيّر الدالة.','a3'],
    ['Euler and inverse trig','Euler مع inverse trig','E1 Q1(b), E8 Q2(a), E3 Q11','E1 and E8 wrap a homogeneous expression in arctan or arcsin. E3 tests the direct identity.','في E1 وE8 طبّق Euler على التعبير جوّه inverse trig. E3 بيسأل على التطبيق المباشر.','e2'],
    ['Multivariable limits & continuity','Limits وContinuity','E1 Q1(a), E2 Q2–3, E9 Q1','These questions ask you to compare paths, justify a limit and handle a parameter or a special point value.','جرّب تغيّر المسار، أو أثبت النهاية موجودة، أو قارنها بقيمة الدالة عند الأصل.','l1'],
    ['Second derivatives and geometry','Second derivatives وTangent plane','E8 Q1(a), E1 Q2(a), E9 Q4–5','The essay pages test a Laplacian proof and tangent geometry. The objective section also asks how to classify stationary points.','ورق المقالي فيه إثبات إن Laplacian يساوي صفر، ومستوى مماس وعمودي. الاختيار بيسأل كمان عن تصنيف النقط.','a1'],
    ['Leibniz differentiation','Leibniz Rule','E8 Q2(b), N33–34','The exam changes a from 2 in the notes to 3. The differentiation method is the same.','في الامتحان عوّض بـ ٣ بعد الاشتقاق، وفي المذكرة المثال بـ ٢.','i1']
  ];
  return '<header class="page-head" data-anchor="source-top"><div class="kicker">'+tr('Source pages','صفحات المصادر')+'</div><h1>'+tr('Exam map','خريطة الامتحانات')+'</h1>'+
    '<p>'+tr('N refers to a page of the handwritten notes. E refers to a page of the compiled exams. Page numbers are the PDF positions, starting at 1.','حرف N يشير لصفحة من المذكرة، وحرف E لصفحة من تجميعة الامتحانات. الأرقام حسب ترتيب الصفحات في الـ PDF من ١.')+'</p></header>'+
    '<section class="section box"><div class="section-head"><h2>'+tr('Patterns in the papers','الأفكار في الورق')+'</h2></div><div class="patterns">'+patterns.map(([name,ar,ref,en,egy,id])=>
    '<article class="pattern"><a href="#recall" data-recall-open="'+id+'">'+tr(name,ar)+'</a> <bdi class="source">'+ref+'</bdi><p>'+tr(en,egy)+'</p></article>').join('')+'</div></section>'+
    '<section class="section box"><h2>'+tr('How the papers were used','استخدمت الورق إزاي')+'</h2><div class="patterns">'+
    '<p>'+tr('E2–4 and E5–7 show the same multiple-choice paper, with a named signature on E4 and E7. They count as one paper. Author attribution for the other pages is unverified. Relevant objective items were rewritten as written prompts.','E2–4 وE5–7 نسختين من نفس ورقة الاختيار، والاسم ظاهر على E4 وE7. اتحسبوا ورقة واحدة. نسبة باقي الصفحات لدكتور معيّن غير مؤكدة. حوّلت الاختيار المرتبط بالمذكرة لسؤال مقالي.')+'</p>'+
    '<p>'+tr('E2 Q1 shows two expressions in its line. The practice item uses the square-root/log expression supported by the choices. E9 Q3 uses inverse secant. With u=xy², differentiate using uₓ/[|u|√(u²−1)], giving 1/(2√3) at (2,1).','في E2 Q1 السطر فيه تعبيرين. التدريب بيستخدم صيغة الجذر مع الـ log لأنها بتوافق الاختيارات. وفي E9 Q3، اشتق arcsec(u) باستخدام uₓ/[|u|√(u²−1)] مع u=xy². عند (2,1) تدي 1/(2√3).')+'</p>'+
    '<p>'+tr('The course follows the five chapters in the notes. Exam Recall also covers double and triple integrals, coordinate changes, line integrals and Green’s theorem under Outside the notes.','الفصول الخمسة بتتبع المذكرة. في بصمجة هتلاقي حلول double وtriple integrals، وتحويل الإحداثيات، وline integrals وGreen’s theorem تحت «خارج المذكرة».')+'</p>'+
    '<p>'+tr('Original practice is a set of new questions written in the same style. The source labels indicate the evidence behind each adapted prompt.','الأسئلة اللي عليها «تدريب جديد» أسئلة متألفة بنفس النمط. جنب كل سؤال مبني على امتحان هتلاقي مرجع الصفحة ورقم السؤال.')+'</p></div></section>'+footer();
}

function repaint(){
  const hero=$('#hero-plot');
  if(hero) studyVisuals.heroArt(hero);
  const viz=$('[data-lab]');
  if(viz){
    const i=Number(viz.dataset.lab);
    const state=labs[i];
    $('#viz-output').textContent=studyVisuals.chart($('#viz-plot'),i,state.mode,state.display??state.value);
  }
}
function drawPage(){
  observer?.disconnect();
  appearance();
  nav();
  const chapterMatch=/^chapter-([1-5])$/.exec(route);
  main.innerHTML = chapterMatch ? chapterView(Number(chapterMatch[1])-1) :
    route==='practice' ? practiceView() : route==='recall' ? recallView() : route==='sources' ? sourcesView() : home();
  document.title=(chapterMatch?chapterName(chapters[Number(chapterMatch[1])-1])+' · ':
    route==='practice'?tr('Exam practice · ','التدريب المقالي · '):
    route==='recall'?tr('Exam recall · ','بصمجة · '):route==='sources'?tr('Exam map · ','خريطة الامتحانات · '):'')+tr('Calculus Studio','معمل التفاضل');
  $$('details[data-example]').forEach(details=>details.addEventListener('toggle',()=>{
    if(details.open) openExamples.add(details.dataset.example);
    else openExamples.delete(details.dataset.example);
  }));
  for(const q of questions) {
    if(attempts[q.id]?.checked) showCheck(q);
  }
  repaint();
  observer=new ResizeObserver(repaint);
  for(const canvas of $$('canvas',main)) observer.observe(canvas);
}
function changeRoute(focus=true){
  const fragment=location.hash.slice(1);
  const target=/^(chapter-[1-5]|practice|recall|sources)$/.test(fragment)?fragment:'home';
  if(target===route && !focus) return;
  route=target;
  drawPage();
  window.scrollTo(0,0);
  if(focus) main.focus({preventScroll:true});
}
function setStyle(kind, element){
  if(transitioning) return;
  const nextLang=kind==='language'?tr('ar','en'):language;
  const nextTheme=kind==='theme'?(theme==='dark'?'light':'dark'):theme;
  const rect=element.getBoundingClientRect();
  const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
  const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+2;
  const anchor=$$('[data-anchor]',main).find(el=>el.getBoundingClientRect().bottom>110);
  const key=anchor?.dataset.anchor;
  const top=anchor?.getBoundingClientRect().top;
  function update(){
    language=nextLang;theme=nextTheme;
    save('language',language);save('theme',theme);
    if(kind==='language'){
      drawPage();
      const after=key && $$('[data-anchor]',main).find(el=>el.dataset.anchor===key);
      if(after) scrollBy(0,after.getBoundingClientRect().top-top);
    } else {appearance();nav();repaint();}
    $('[data-toggle="'+kind+'"]').focus({preventScroll:true});
  }
  if(motion.matches || !window.gsap){update();return;}
  transitioning=true;
  const start='circle(0px at '+x+'px '+y+'px)';
  const end='circle('+radius+'px at '+x+'px '+y+'px)';
  const colors={en:{dark:'#2b214e',light:'#ebe3fc'},ar:{dark:'#502543',light:'#f8dce9'}};
  gsap.set(wipe,{display:'block',opacity:1,background:colors[nextLang][nextTheme],clipPath:start});
  gsap.timeline({onComplete:()=>{gsap.set(wipe,{display:'none'});transitioning=false;}})
    .to(wipe,{clipPath:end,duration:.39,ease:'power2.inOut'})
    .call(update)
    .fromTo(main,{opacity:.68,y:kind==='language'?7:0},{opacity:1,y:0,clearProps:'transform,opacity',duration:.42,ease:'power2.out'},'>')
    .to(wipe,{opacity:0,duration:.39,ease:'power2.out'},'<');
}

const answerWords={yes:['yes','y','included','continuous','true','نعم','ايوه','أيوه','صحيح'],no:['no','n','excluded','discontinuous','false','لا','لأ','غلط']};
function normalize(value){
  const digits='٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';
  return String(value).toLowerCase().trim().replace(/[٠-٩۰-۹]/g,char=>String(digits.indexOf(char)%10))
    .replace(/[−–﹣]/g,'-').replace(/[×·]/g,'*').replace(/[÷⁄]/g,'/').replace(/π/g,'pi')
    .replace(/²/g,'^2').replace(/³/g,'^3').replace(/√/g,'sqrt').replace(/٫/g,'.')
    .replace(/[﹙［\[]/g,'(').replace(/[﹚］\]]/g,')');
}
function evaluateNumber(input){
  const src=normalize(input).replace(/\s+/gu,'').replace(/\*\*/g,'^');
  if(!src || src.length>120) return NaN;
  const tokens=src.match(/\d*\.?\d+(?:e[+\-]?\d+)?|sqrt|ln|cos|sin|pi|e|[()+*/^\-]/g)??[];
  if(tokens.join('')!==src) return NaN;
  let j=0;
  const num=t=>/^(?:\d|\.)/.test(t??'');
  const starts=t=>num(t)||['(','pi','e','sqrt','ln','sin','cos'].includes(t);
  function atom(){
    const t=tokens[j++];
    if(t==='('){
      const v=sum();
      if(tokens[j++]!==')') throw Error();
      return v;
    }
    if(num(t)) return Number(t);
    if(t==='pi') return Math.PI;
    if(t==='e') return Math.E;
    const actions={sqrt:Math.sqrt,ln:Math.log,sin:Math.sin,cos:Math.cos};
    if(actions[t]) return actions[t](atom());
    throw Error();
  }
  function power(){
    if(tokens[j]==='-'){j++;return -power();}
    if(tokens[j]==='+'){j++;return power();}
    const v=atom();
    if(tokens[j]==='^'){j++;return v**power();}
    return v;
  }
  function product(){
    let v=power();
    while (tokens[j]==='*'||tokens[j]==='/'||starts(tokens[j])){
      if(tokens[j]==='/'){j++;v/=power();}
      else {if(tokens[j]==='*')j++;v*=power();}
    }
    return v;
  }
  function sum(){
    let v=product();
    while(tokens[j]==='+'||tokens[j]==='-'){
      const sign=tokens[j++];const other=product();v+=sign==='+'?other:-other;
    }
    return v;
  }
  try { const value=sum(); return j===tokens.length && Number.isFinite(value)?value:NaN; }
  catch { return NaN; }
}
function matches(field,value){
  const plain=normalize(value).replace(/[.?!]+$/,'').replace(/\s+/g,' ');
  if([field.answer,...field.aliases,...(answerWords[field.answer]??[])].some(s=>normalize(s)===plain)) return true;
  const expected=evaluateNumber(field.answer);
  const answer=evaluateNumber(value);
  return Number.isFinite(expected) && Number.isFinite(answer) && Math.abs(expected-answer)<=.00051*Math.max(1,Math.min(2,Math.abs(expected)));
}
function getAttempt(id){return attempts[id] ?? (attempts[id]={draft:'',values:[],steps:[]});}
function showCheck(q){
  const form=$('[data-form="'+q.id+'"]');
  if(!form) return;
  const values=attempts[q.id].values;
  let correct=0, missing=0;
  q.checks.forEach((field,j)=>{
    const input=form.elements['answer-'+j];
    const result=$('#feedback-'+q.id+'-'+j);
    const filled=Boolean(values[j]?.trim());
    const pass=filled && matches(field,values[j]);
    if(pass) correct++;
    if(!filled) missing++;
    result.textContent=pass?tr('✓ Correct','✓ صح'):filled?tr('Try again','راجع النتيجة'):tr('Enter a result','اكتب نتيجة');
    result.className='field-result '+(pass?'is-right':filled?'is-wrong':'');
    input.setAttribute('aria-invalid',String(filled&&!pass));
  });
  $('.validation-status',form).textContent=tr(correct+' of '+q.checks.length+' checkpoints correct. '+(missing?'Fill the remaining fields to check them.':''),
    correct+' من '+q.checks.length+' نتايج صح. '+(missing?'كمّل الخانات الفاضية.':''));
}
function openQuestion(button){
  const id=button.dataset.open, panel=$('#work-'+id);
  const show=panel.hidden;
  panel.hidden=!show;
  if(show){openQuestions.add(id);$('#draft-'+id).focus({preventScroll:true});}
  else openQuestions.delete(id);
  button.setAttribute('aria-expanded',String(show));
  button.textContent=show?tr('Close','اقفل'):tr('Solve','حل السؤال');
}
function showSolution(button){
  const id=button.dataset.solution,panel=$('#solution-'+id);
  const show=panel.hidden;
  panel.hidden=!show;
  if(show) solutions.add(id);
  else solutions.delete(id);
  button.setAttribute('aria-expanded',String(show));
  button.textContent=show?tr('Hide solution','اخفي الحل'):tr('Show model solution','اعرض الحل النموذجي');
  if(show&&!motion.matches) window.gsap?.from(panel,{opacity:0,y:5,duration:.25,clearProps:'opacity,transform'});
}
let afterRoute;
document.addEventListener('click',event=>{
  const element=event.target.closest('button,a');
  if(!element) return;
  const d=element.dataset;
  if(d.toggle) setStyle(d.toggle,element);
  if(d.recallScope){
    recallFilters.scope=d.recallScope;
    $$('[data-recall-scope]').forEach(button=>button.setAttribute('aria-pressed',String(button===element)));
    updateRecallSelection(true);
  }
  if(d.recallPick) pickRecall(d.recallPick);
  if(d.recallOpen) Object.assign(recallFilters,{scope:'notes',paper:'all',format:'all',pick:d.recallOpen});
  if(d.jump){
    event.preventDefault();
    $('#'+d.jump).scrollIntoView({behavior:motion.matches?'auto':'smooth',block:'start'});
  }
  if(d.practiceChapter!==undefined){
    practice.chapter=d.practiceChapter;practice.kind='all';
  }
  if(d.showQuestion){
    practice.chapter='all';practice.kind='all';
    openQuestions.add(d.showQuestion);
    afterRoute=()=>$('#'+d.showQuestion)?.scrollIntoView({block:'start'});
  }
  if(element.getAttribute('href')==='#practice' && route==='practice'){
    event.preventDefault();
    drawPage();
    window.scrollTo(0,0);
  }
  if(d.complete!==undefined){
    const i=Number(d.complete);
    if(complete.has(i)) complete.delete(i);else complete.add(i);
    save('complete',[...complete]);
    nav();
    element.setAttribute('aria-pressed',String(complete.has(i)));
    element.textContent=complete.has(i)?tr('✓ Reviewed','✓ اتراجع'):tr('Mark reviewed','علّم إنه اتراجع');
  }
  if(d.open) openQuestion(element);
  if(d.solution) showSolution(element);
  if(d.reviewed){
    const attempt=getAttempt(d.reviewed);
    attempt.reviewed=!attempt.reviewed;
    save('attempts',attempts);
    drawPage();
    $('[data-reviewed="'+d.reviewed+'"]').focus({preventScroll:true});
  }
});
window.addEventListener('hashchange',()=>{
  changeRoute();
  if(afterRoute) { afterRoute();afterRoute=null; }
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.dataset.draft){
    getAttempt(el.dataset.draft).draft=el.value;
    save('attempts',attempts);
  }
  const form=el.closest('[data-form]');
  if(form && el.name.startsWith('answer-')){
    const attempt=getAttempt(form.dataset.form);
    attempt.values[Number(el.name.slice(7))]=el.value;
    attempt.checked=false;
    save('attempts',attempts);
    $$('.field-result',form).forEach(result=>{result.textContent='';result.className='field-result';});
    $$('[aria-invalid]',form).forEach(input=>input.removeAttribute('aria-invalid'));
    $('.validation-status',form).textContent='';
  }
  if(el.id==='viz-slider'){
    const i=Number(el.closest('[data-lab]').dataset.lab);
    const state=labs[i];
    const from=state.display??state.value;
    state.value=Number(el.value);
    if(motion.matches||!window.gsap) {state.display=state.value;repaint();}
    else{
      state.display=from;
      gsap.to(state,{display:state.value,overwrite:true,duration:.23,ease:'power2.out',onUpdate:repaint,onComplete:()=>{state.display=state.value;repaint();}});
    }
  }
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.dataset.filter){practice[el.dataset.filter]=el.value;drawPage();$('[data-filter="'+el.dataset.filter+'"]').focus({preventScroll:true});}
  if(el.dataset.recallFilter){
    recallFilters[el.dataset.recallFilter]=el.value;
    updateRecallSelection(true);
  }
  if(el.dataset.rubric){
    getAttempt(el.dataset.rubric).steps[Number(el.dataset.step)]=el.checked;
    save('attempts',attempts);
  }
  if(el.id==='viz-mode'){
    const i=Number(el.closest('[data-lab]').dataset.lab);
    const state=labs[i];
    window.gsap?.killTweensOf(state);
    state.mode=el.value;
    const [min,max,step,value]=labRange(i,state.mode);
    state.value=value;state.display=value;
    Object.assign($('#viz-slider'),{min,max,step,value});
    repaint();
  }
});
document.addEventListener('submit',event=>{
  const id=event.target.dataset.form;
  if(!id) return;
  event.preventDefault();
  const attempt=getAttempt(id);
  const q=questions.find(question=>question.id===id);
  attempt.values=q.checks.map((_,i)=>event.target.elements['answer-'+i].value);
  attempt.checked=true;
  save('attempts',attempts);
  showCheck(q);
});
changeRoute(false);
if(!motion.matches && window.gsap && $('#hero-plot')){
  gsap.from('#hero-plot',{opacity:0,scale:.96,duration:.75,ease:'power2.out'});
  gsap.from('.hero-copy',{opacity:0,y:8,duration:.52,ease:'power2.out',clearProps:'opacity,transform'});
}
