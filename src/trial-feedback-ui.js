export function openTrialFeedback(english = false) {
  const dialog = document.createElement('dialog');
  dialog.className = 'forms-dialog';
  dialog.innerHTML = english === true ? `<h2>Give feedback</h2>
    <p>Only your message goes to the maintainer for about 30 days. Use fictional examples.</p>
    <form><label>Where did you get stuck? What did you expect?<textarea required maxlength="800" rows="4"></textarea></label>
    <p>No forms, workspace or screenshots are attached.</p><p role="status"></p>
    <button type="submit">Preview message</button> <button type="button" data-back hidden>Edit</button>
    <button type="button" data-close>Close</button></form>` : `<h2>说说你卡在哪一步</h2>
    <p>只发送你写的文字，供项目维护者查看。反馈库保存约 30 天。请使用虚构或脱敏的例子。</p>
    <form><label>你点了什么？你原本期待看到什么？<textarea required maxlength="800" rows="4"></textarea></label>
    <p>不附带当前表单、工作区或截图。</p><p role="status"></p>
    <button type="submit">预览反馈</button> <button type="button" data-back hidden>返回修改</button>
    <button type="button" data-close>关闭</button></form>`;
  const form = dialog.querySelector('form');
  const input = form.querySelector('textarea');
  const status = form.querySelector('[role=status]');
  const send = form.querySelector('[type=submit]');
  const back = form.querySelector('[data-back]');
  const close = form.querySelector('[data-close]');
  let id = crypto.randomUUID();
  let pending = false;
  close.onclick = () => dialog.close();
  dialog.oncancel = event => { if (pending) event.preventDefault(); };
  back.onclick = () => {
    input.readOnly = false; back.hidden = true; send.textContent = (english === true ? 'Preview message' : '预览反馈');
    status.textContent = ''; input.focus();
  };
  input.oninput = () => {id = crypto.randomUUID(); input.setCustomValidity('');};
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    if (!input.readOnly) {
      if (!input.value.trim()) {input.setCustomValidity((english === true ? 'Enter a message' : '请填写反馈内容')); input.reportValidity(); return;}
      input.value = input.value.trim();
      input.readOnly = true; back.hidden = false; send.textContent = (english === true ? 'Confirm and send' : '确认发送');
      status.textContent = (english === true ? 'This is the entire message.' : '上方是将发送的完整留言。'); send.focus(); return;
    }
    pending = true; send.disabled = back.disabled = close.disabled = true;
    status.textContent = (english === true ? 'Sending…' : '正在发送…');
    try {
      const result = await fetch('https://212.64.108.243/public/trial-feedback', {
        method:'POST', credentials:'omit', referrerPolicy:'no-referrer', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id,message:input.value}), signal:AbortSignal.timeout(12000)
      });
      if (result.status === 429) throw Error((english === true ? 'Too many attempts. Try again later.' : '发送过于频繁，请稍后重试。'));
      if (!result.ok || (await result.json()).receipt !== id) throw Error();
      status.textContent = (english === true ? 'Received. Receipt ID ' : '维护者已收到。回执编号 ') + id;
      back.hidden = send.hidden = true; close.focus();
    } catch (error) {
      status.textContent = error.message?.startsWith((english === true ? 'Too many attempts' : '发送过于频繁')) ? error.message : (english === true ? 'No receipt yet. You can retry.' : '未取得回执，文字仍在。可以重试。');
    } finally {pending = false; send.disabled = back.disabled = close.disabled = false;}
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog); dialog.showModal(); input.focus();
}
