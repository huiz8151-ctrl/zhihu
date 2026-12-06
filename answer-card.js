window.createAnswerCard = (form, input) => {
  const card = document.createElement('section');
  card.className = 'answer-card';
  card.hidden = true;
  form.prepend(card);
  let selected = '';
  let prompt = null;
  const originalPlaceholder = input.placeholder;
  const originalRows = input.rows;
  function clear() {
    prompt = null;
    selected = '';
    card.hidden = true;
    card.replaceChildren();
    form.classList.remove('is-answering');
    input.placeholder = originalPlaceholder;
    input.rows = originalRows;
    document.querySelector('#mentionRole').disabled = false;
  }
  function show(question, choices, kind, step) {
    clear();
    try {
      const normalized = window.ZhituHostResponse.normalizeHostResult('gap', { text: question, choices });
      question = normalized.text;
      choices = window.ZhituHostResponse.normalizeChoices(normalized.choices, { includeSkip: true });
    } catch {
      question = '补充问题格式异常。可跳过本项，或重新发起讨论。';
      choices = ['跳过'];
    }
    prompt = { question, choices, kind, step };
    const caption = document.createElement('span');
    caption.className = 'answer-step';
    caption.textContent = step;
    const heading = document.createElement('h2');
    heading.id = 'answerQuestion';
    heading.textContent = question;
    const list = document.createElement('div');
    list.className = 'answer-options';
    list.setAttribute('role', 'radiogroup');
    list.setAttribute('aria-labelledby', 'answerQuestion');
    choices.forEach((text, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'answer-option';
      button.dataset[kind] = text;
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', 'false');
      const number = document.createElement('span');
      number.className = 'answer-option-number';
      number.textContent = index + 1;
      const label = document.createElement('span');
      label.textContent = text;
      button.append(number, label);
      button.addEventListener('click', () => {
        selected = text;
        list.querySelectorAll('button').forEach((item) => item.setAttribute('aria-checked', String(item === button)));
      });
      button.addEventListener('keydown', (event) => {
        if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        const delta = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1 : -1;
        const next = list.children[(index + delta + choices.length) % choices.length];
        next.focus(); next.click();
      });
      list.append(button);
    });
    const hint = document.createElement('p');
    hint.className = 'answer-custom-hint';
    hint.textContent = '选择一项后发送，或在下方填写你自己的回答';
    card.append(caption, heading, list, hint);
    card.hidden = false;
    form.classList.add('is-answering');
    input.placeholder = '也可以说说你的具体情况…';
    input.rows = 1;
    document.querySelector('#mentionRole').disabled = true;
  }
  return { show, clear, value: () => input.value.trim() || selected,
    snapshot: () => prompt && ({ ...prompt, selected }),
    restore: (p) => { if (p) { show(p.question, p.choices, p.kind, p.step); const value = window.ZhituHostResponse.isSkipChoice(p.selected) ? '跳过' : p.selected; [...card.querySelectorAll('button')].find(b => b.dataset[p.kind] === value)?.click(); } }
  };
};
