(function(root){
  'use strict';
  // Shared with the build-time pure helper. Only declared choices enter the result.
  function evaluateBusinessDiagnostic(answers,definition){
    const input=answers&&typeof answers==='object'?answers:{};
    const chosen={};
    const missing=[];
    for(const question of definition.questions){
      const selected=question.options.find(option=>option.value===input[question.id]);
      if(!selected)missing.push(question.id);else chosen[question.id]=selected;
    }
    if(missing.length)return {valid:false,missing,stage:null,recommendations:[],brief:''};
    const matches=when=>Object.entries(when).every(([id,values])=>values.includes(chosen[id]?.value));
    const rule=definition.stageRules.find(item=>matches(item.when));
    const stage={...definition.stages[rule.stage],reason:rule.reason};
    const example=definition.examples[chosen.industry.value];
    const recommendations=definition.recommendations.filter(item=>matches(item.when)).slice(0,3).map(item=>({id:item.id,title:item.title,text:item.text.replaceAll('{example}',example)}));
    const brief='Экспресс-анкета. '+definition.questions.map(q=>q.briefLabel+': '+chosen[q.id].brief).join('; ')+'. Шаг: '+stage.title+'.';
    return {valid:true,missing:[],stage,example,recommendations,brief};
  }
  if(typeof module==='object'&&module.exports)module.exports={evaluateBusinessDiagnostic};
  if(!root.document)return;
  root.document.querySelectorAll('[data-business-diagnostic-band]').forEach(band=>{const fit=()=>{band.style.width=root.document.documentElement.clientWidth+'px';band.style.marginLeft='0';band.style.marginRight='0';const left=band.getBoundingClientRect().left;band.style.marginLeft=-left+'px';band.style.marginRight=-left+'px';};fit();root.addEventListener('resize',fit);});
  root.document.querySelectorAll('[data-business-diagnostic]').forEach(section=>{
    const form=section.querySelector('[data-business-diagnostic-form]');
    const button=section.querySelector('[data-business-diagnostic-evaluate]');
    const payload=section.querySelector('[data-business-diagnostic-data]');
    const output=section.querySelector('[data-business-diagnostic-result]');
    if(!form||!button||!payload||!output)return;
    let definition;
    try{definition=JSON.parse(payload.textContent);}catch{return;}
    let current=null;
    const status=section.querySelector('[data-business-diagnostic-status]');
    const transferStatus=section.querySelector('[data-business-diagnostic-transfer-status]');
    const title=section.querySelector('[data-business-diagnostic-result-title]');
    const briefField=section.querySelector('[data-business-diagnostic-brief]');
    const recommendationList=section.querySelector('[data-business-diagnostic-recommendations]');
    const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    function checkField(question,invalid){
      const field=form.elements.namedItem(question.id);
      const error=section.querySelector('#bd-'+question.id+'-error');
      if(invalid)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
      error.hidden=!invalid;
      error.textContent=invalid?'Выберите ответ на этот вопрос.':'';
    }
    function evaluate(event){
      event.preventDefault();
      const answers=Object.fromEntries(definition.questions.map(q=>[q.id,form.elements.namedItem(q.id).value]));
      const result=evaluateBusinessDiagnostic(answers,definition);
      definition.questions.forEach(q=>checkField(q,result.missing.includes(q.id)));
      if(!result.valid){
        current=null;output.hidden=true;
        status.textContent='Ответьте на оставшиеся вопросы: '+result.missing.length+'.';
        form.elements.namedItem(result.missing[0]).focus();
        return;
      }
      current=result;
      title.textContent=result.stage.title;
      const previewTitle=section.querySelector('[data-bd-preview-title]'),previewReason=section.querySelector('[data-bd-preview-reason]');if(previewTitle)previewTitle.textContent=result.stage.title;if(previewReason)previewReason.textContent=result.stage.reason;
      section.querySelector('[data-business-diagnostic-reason]').textContent=result.stage.reason;
      recommendationList.replaceChildren(...result.recommendations.map(item=>{
        const li=root.document.createElement('li');
        const heading=root.document.createElement('h4');heading.textContent=item.title;
        const p=root.document.createElement('p');p.textContent=item.text;
        li.append(heading,p);return li;
      }));
      section.querySelector('[data-business-diagnostic-next]').textContent=result.stage.next;
      briefField.value=result.brief;
      output.hidden=false;transferStatus.textContent='';
      status.textContent='Предварительные рекомендации готовы. Они основаны на выбранных ответах.';
      output.scrollIntoView({block:'nearest',behavior:reduced()?'auto':'smooth'});
      title.focus({preventScroll:true});
    }
    form.addEventListener('submit',evaluate);
    button.addEventListener('click',evaluate);
    form.addEventListener('change',event=>{
      const question=definition.questions.find(q=>q.id===event.target.name);
      if(question)checkField(question,false);
      current=null;output.hidden=true;status.textContent='';transferStatus.textContent='';
      const progress=section.querySelector('[data-bd-preview-progress]');if(progress)progress.textContent=definition.questions.filter(q=>form.elements.namedItem(q.id).value).length+' из 10 ответов';
    });
    let transferredBrief='';
    section.querySelector('[data-business-diagnostic-contact]').addEventListener('click',()=>{
      if(!current)return;
      let added=false;
      try{added=Boolean(root.FitaparBrief?.addContext({topic:'ИИ-помощники',text:current.brief,replaceText:transferredBrief}));}catch{/* The text stays available for manual use. */}
      if(!added){
        transferStatus.textContent='Не удалось добавить текст в форму. Откройте «Ответы для обращения» и скопируйте их.';
        briefField.closest('details').open=true;
        briefField.focus();briefField.select();
        return;
      }
      transferredBrief=current.brief;
      transferStatus.textContent='Ответы добавлены. Сообщение ещё не отправлено. Подготовьте текст и откройте Telegram.';
      const contact=root.document.querySelector('#contact');
      contact?.scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'});
      contact?.querySelector('textarea')?.focus({preventScroll:true});
    });
    button.hidden=false;
  });
})(typeof window==='undefined'?globalThis:window);
