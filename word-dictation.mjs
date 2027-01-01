// Also embedded in standalone forms. Return suggestions only, never mutate or act on speech.
export function suggestFields(text,fields,now=new Date()){
  if(typeof text!=='string'||!text.trim()||text.length>4096)return [];
  const names=new Map(),proposed=new Map();
  for(const f of fields){
    if(!f?.id||typeof f.label!=='string'||f.label.length>128)continue;
    const key=f.label.replace(/\s*·\s*(?:\d+|第\d+行(?:第\d+列)?)\s*$/u,'')
      .replace(/[：:\s]+$/u,'').trim().toLowerCase();
    if(!key||key.length>80||/^(填写区|field) \d+$/i.test(key))continue;
    names.set(key,names.has(key)?null:f);
  }
  const site=['位置','问题','数量','负责人','整改期限'].every(k=>names.get(k));
  function quantity(raw){
    const n=raw.replace(/\s*[台处件个套根本组把只箱张道块座辆条]$/u,'').trim();
    if(/^[1-9]\d*$/.test(n))return n;
    if(n==='两')return '2';
    const digits='零一二三四五六七八九';
    if(n.length===1&&digits.indexOf(n)>0)return String(digits.indexOf(n));
    const m=n.match(/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/u);
    return m?String(10*digits.indexOf(m[1]||'一')+digits.indexOf(m[2]||'零')):'';
  }
  function put(key,raw){
    const field=names.get(key);
    if(!field)return;
    let value=raw.trim();
    if(key==='数量'||key==='quantity')value=quantity(value);
    if(key==='负责人'&&/(?:谁|无人|没人|不知|未定|未指定|未明确|不清楚|待定|确认|暂未|没有|暂时)/u.test(value))value='';
    if(field.kind==='date'){
      const days=['今天','明天','后天'].indexOf(value);
      if(days>=0){
        const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+days);
        value=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
      }
      const date=new Date(value+'T00:00:00Z');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)value='';
    }
    // Treat corrections and repeated statements as ambiguous, even if the last one parses.
    proposed.set(field.id,proposed.has(field.id)?'':value);
  }
  function siteClause(s){
    s=s.replace(/(\d)\s+(?=[号层楼处月日点])/gu,'$1').replace(/(号楼|栋|层)\s+/gu,'$1');
    const location=s.match(/^(?:位于|在)?([A-Za-z\d一二三四五六七八九十百]+(?:号楼|号栋|栋|幢)(?:[零一二三四五六七八九十百两\d]+[层楼])?(?:[东南西北]侧|楼梯口)?)/u);
    if(location){put('位置',location[1]);s=s.slice(location[0].length);}
    const due=s.match(/((?:今天|明天|后天|今晚|(?:本|下)?(?:周|星期)[一二三四五六日天]|\d{1,2}月\d{1,2}[日号])(?:早上|上午|中午|下午|晚上)?(?:[一二三四五六七八九十两\d]{1,3}点半?|\d{1,2}:\d{2})?(?:之?前)?)\s*(?:整改完成|整改|修好|修完|修一下|完成|处理好|处理一下|处理|搞定)?$/u);
    if(due){put('整改期限',due[1]);s=s.slice(0,due.index).trim();}
    const owner=s.match(/(?:让|请|叫|通知|由|交给|安排)([\u4e00-\u9fff]{1,6}?(?:班组|班|师傅|工长|组|队|经理|工)|[老小][\u4e00-\u9fff])(?:负责)?$/u)
      ||s.match(/^([\u4e00-\u9fff]{2,6})负责$/u);
    if(owner){put('负责人',owner[1]);s=s.slice(0,owner.index).trim();}
    if(!/(松|损|坏|漏|裂|破|缺|变形|歪|断|脱|堵|渗|沉|积水|未安装|生锈|掉落)/u.test(s))return;
    // Keep uncertainty and ranges in the description instead of guessing a number.
    const prefix=s.match(/^(?:发现|有|发现有)?([零一二三四五六七八九十百两\d]+处)(?=.+)/u);
    if(prefix&&quantity(prefix[1])){
      put('数量',prefix[1]);
      s=s.slice(prefix[0].length).trim();
    }
    const count=s.match(/(?:松动|松|损坏|坏|破损|裂缝|开裂|缺失|渗水|漏水|脱落|变形|生锈)(?:了|有)?\s*([零一二三四五六七八九十百两\d]+处)$/u);
    if(count&&quantity(count[1])){
      put('数量',count[1]);
      s=s.slice(0,-count[1].length).trim().replace(/有$/u,'');
    }
    put('问题',s);
  }
  // Match literal labels, longest first, including punctuation-free transcripts.
  const keys=[...names.keys()].sort((a,b)=>b.length-a.length);
  // Do not split a thousands separator into a smaller count or amount.
  const clauses=text.replace(/[,，]/g,(c,i)=>/\d/.test(text[i-1])&&/\d/.test(text[i+1])?c:'。');
  for(const part of clauses.split(/[。；;、！!？?\n]+/u)){
    const s=part.trim().replace(/\.$/,'');
    if(!s)continue;
    const lower=s.toLowerCase();
    const at=i=>keys.find(k=>lower.startsWith(k,i)&&
      !(/[a-z]$/.test(k)&&/[a-z]/.test(lower[i+k.length]||''))&&
      !(/^[a-z]/.test(k)&&i&&/[a-z]/.test(lower[i-1])));
    let key=at(0);
    if(!key){if(site)siteClause(s);continue;}
    let start=key.length;
    for(let i=start;i<=s.length;i++){
      const next=i===s.length?null:at(i);
      if(!next&&i!==s.length)continue;
      put(key,s.slice(start,i).replace(/^\s*(?:[：:]|是|为)\s*/u,''));
      if(!next)break;
      key=next;start=i+key.length;i=start-1;
    }
  }
  return fields.filter(f=>proposed.get(f?.id)).map(f=>({id:f.id,value:proposed.get(f.id)}));
}
