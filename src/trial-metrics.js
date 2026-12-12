const sent = new Set();
let enabled = false;

export function countTrial(action) {
  if (!enabled || sent.has(action)) return;
  sent.add(action);
  fetch('https://212.64.108.243/public/trial-feedback', {
    method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true,
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({action})
  }).catch(() => {});
}

export function trialConsent(english) {
  const label = document.createElement('label');
  label.className = 'trial-consent';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.autocomplete = 'off';
  input.onchange = () => {
    enabled = input.checked;
    if (enabled) countTrial('visit');
  };
  label.append(input, english
    ? 'Share anonymous usage counts on this page. Only action names are sent. Uncheck to stop.'
    : '允许本页匿名统计访问与操作次数，仅发送动作名，可随时取消勾选。');
  return label;
}
