(() => {
  'use strict';
  const clean=value=>String(value??'').trim();
  const number=(value,label)=>{
    const text=clean(value).replace(',','.');
    if(!/^\d+(?:\.\d+)?$/.test(text)) throw new Error('Укажите '+label+' положительным числом.');
    const result=Number(text);
    if(!Number.isFinite(result)||result<=0||result>1000) throw new Error('Проверьте размер: '+label+'.');
    return result;
  };
  const dimensions=data=>{
    const length=number(data.length,'длину');
    const width=number(data.width,'ширину');
    return {length,width,area:Math.round(length*width*100)/100,perimeter:Math.round(2*(length+width)*100)/100};
  };
  function buildQuote(kind,data){
    if(kind==='clothing'){
      const model=clean(data.model),quantity=Number(clean(data.quantity));
      if(!model) throw new Error('Выберите модель для расчёта.');
      if(!Number.isSafeInteger(quantity)||quantity<1||quantity>10000) throw new Error('Укажите целое количество от 1 до 10 000.');
      const rows=['Надежда, нужен расчёт заказа одежды.',
        'Изделия: '+model,'Количество: '+quantity+' шт.',
        'Размеры: '+(clean(data.sizes)||'нужно подобрать'),
        'Материал: '+(clean(data.material)||'нужно подобрать'),
        'Оформление: '+(clean(data.customization)||'без дополнительных пожеланий'),
        clean(data.city)?'Город: '+clean(data.city):'',
        clean(data.notes)?'Пожелания: '+clean(data.notes):'',
        'Подскажите состав, стоимость и сроки заказа.'];
      return {quantity,message:rows.filter(Boolean).join('\n')};
    }
    if(kind==='construction'){
      const d=dimensions(data);
      const rows=['Надежда, нужен расчёт банного пространства.',
        clean(data.format)?'Вариант: '+clean(data.format):'',
        'Размеры в плане: '+d.length+' × '+d.width+' м.',
        'Площадь по внешним размерам: '+d.area+' м².',
        'Периметр: '+d.perimeter+' м.',
        'Назначение: '+(clean(data.purpose)||'нужно обсудить'),
        'Материал: '+(clean(data.material)||'нужно подобрать'),
        'Состав задачи: '+(clean(data.scope)||'нужно определить'),
        clean(data.city)?'Город: '+clean(data.city):'',
        clean(data.notes)?'Исходные данные и пожелания: '+clean(data.notes):'',
        'Давайте уточним состав работ, стоимость и следующий шаг.'];
      return {...d,message:rows.filter(Boolean).join('\n')};
    }
    throw new Error('Неизвестный тип расчёта.');
  }
  globalThis.FitaparQuote=Object.freeze({buildQuote});
  document.querySelectorAll('[data-quote-calculator]').forEach(form=>{
    const kind=form.dataset.quoteCalculator;
    let previousTransfer='';
    const output=form.querySelector('[data-quote-output]');
    const message=form.querySelector('[data-quote-message]');
    const status=form.querySelector('[data-quote-status]');
    const preview=form.querySelector('[data-quote-preview]');
    const copy=form.querySelector('[data-quote-copy]');
    const submit=form.querySelector('[data-quote-submit]');
    const values=()=>Object.fromEntries(new FormData(form));
    const invalidate=()=>{
      output.hidden=true;message.value='';status.textContent='';
      if(kind==='construction'){
        try{const d=dimensions(values());preview.textContent='Площадь в плане: '+d.area+' м² · периметр: '+d.perimeter+' м.';}
        catch{preview.textContent='Укажите длину и ширину - посчитаем площадь в плане.';}
      }
    };
    form.addEventListener('input',invalidate);
    form.addEventListener('change',invalidate);
    form.addEventListener('submit',event=>{
      event.preventDefault();
      if(!form.reportValidity()) return;
      try{
        const input = values();
        const result = buildQuote(kind, input);
        message.value=result.message;output.hidden=false;
        preview.textContent=kind==='construction'?'Площадь в плане: '+result.area+' м² · периметр: '+result.perimeter+' м.':'Количество изделий: '+result.quantity+' шт.';
        const topic = kind === 'construction' ? 'Концепция и строительство' : 'Банная одежда';
        const transferred = globalThis.FitaparBrief?.addContext({topic, text:result.message, replaceText:previousTransfer});
        if (transferred) {
          previousTransfer = result.message;
          const briefCity = document.querySelector?.('#brief-city');
          if (briefCity && input.city) {
            briefCity.value = input.city;
            briefCity.dispatchEvent(new Event('input', {bubbles:true}));
          }
        }
        status.textContent = transferred
          ? 'Запрос добавлен в форму обращения. Стоимость уточним по вашим параметрам.'
          : 'Текст запроса готов. Скопируйте его для обращения. Стоимость уточним по вашим параметрам.';
      }catch(error){output.hidden=true;status.textContent=error.message;}
    });
    if(submit) submit.disabled=false;
    copy.addEventListener('click',async()=>{
      if(!message.value) return;
      try{await navigator.clipboard.writeText(message.value);status.textContent='Заявка скопирована. Теперь можно связаться с Надеждой.';}
      catch{message.focus();message.select();status.textContent='Текст выделен. Скопируйте его вручную и используйте для обращения.';}
    });
  });
})();
