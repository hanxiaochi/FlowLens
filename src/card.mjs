import {suggestFields} from './word-dictation.mjs';
import {listenOnce} from './word-voice.mjs';

// Only highlight short, unambiguous details. The full wording stays on the card.
export function cardSummary(text){
  if(/不对|不要|不是|别让|不负责|改成|改为|取消|暂缓|待定|说错|还没定|推迟/.test(text))return [];
  const labels=['位置','问题','数量','负责人','整改期限'];
  const fields=labels.map(label=>({id:label,label}));
  const parts=suggestFields(text,fields);
  return parts.filter(({id,value})=>['位置','负责人','整改期限'].includes(id)
    &&value.length<=24&&text.includes(value)&&!/[\r\n]/.test(value));
}

export function wrapNote(text,width,measure){
  const lines=[];
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
  for(const p of text.trim().split(/\r?\n/)){
    let line='';
    const parts=segmenter?Array.from(segmenter.segment(p),s=>s.segment):Array.from(p);
    for(const char of parts){
      if(line&&measure(line+char)>width){
        lines.push(line);line='';
      }
      line+=char;
    }
    lines.push(line);
  }
  return lines;
}

export function cardDate(date){
  const two=n=>String(n).padStart(2,'0');
  return date.getFullYear()+'-'+two(date.getMonth()+1)+'-'+two(date.getDate())+' '+two(date.getHours())+':'+two(date.getMinutes());
}

// Fit, never crop. A portrait image can be taller than the canvas is wide.
export function fitPhoto(w,h){
  const ratio=Math.min(1080/w,1420/h);
  const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
  return {x:Math.floor((1080-width)/2),width,height};
}

export function renderCard({text,photo,details,reply,time,example}){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const ink='#163c35',pale='#e1f18f',safe='#48635d',white='#ffffff';
  const font=(size,weight=500)=>{ctx.font=weight+' '+size+'px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';};
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const label=(value,x,y,size,weight,color)=>{
    font(size,weight);ctx.fillStyle=color;ctx.fillText(value,x,y);
  };
  function lines(value,size,width){
    font(size,600);return wrapNote(value,width,line=>ctx.measureText(line).width);
  }
  const fit=photo?fitPhoto(photo.width,photo.height):null;
  const size=text.length>90?44:52;
  const raw=lines(text,size,948);
  if(raw.length>17)throw Error('too-many-lines');
  const rows=details.map(({id,value})=>({id,lines:lines(value,44,718)}));
  const gap=size+25;
  const height=162+(fit?.height||0)+52+raw.length*gap+36+
    rows.reduce((sum,row)=>sum+row.lines.length*64+32,0)+(reply?132:44);
  canvas.width=1080;canvas.height=height;
  ctx.textBaseline='middle';
  box(0,0,1080,height,white);
  box(0,0,1080,162,ink);
  box(54,52,12,58,pale);
  label(example?'整改提醒 · 示例':'整改提醒',94,81,55,700,white);
  ctx.textAlign='right';
  label('制图时间  '+time,1024,83,32,500,'#e0ece5');
  ctx.textAlign='left';
  let y=162;
  if(fit){
    box(0,y,1080,fit.height,'#e5ebe5');
    ctx.drawImage(photo,fit.x,y,fit.width,fit.height);
    y+=fit.height;
  }
  y+=52;
  for(const line of raw){
    label(line,62,y+gap/2,size,600,ink);y+=gap;
  }
  y+=36;
  for(const row of rows){
    box(62,y,956,2,'#d9e4de');
    label(row.id,62,y+48,37,500,safe);
    for(const line of row.lines){
      label(line,292,y+48,44,600,row.id==='整改期限'?'#a7421d':ink);
      y+=64;
    }
    y+=32;
  }
  if(reply){
    box(0,y+20,1080,112,pale);
    label('请整改后在群里回传现场照片',62,y+76,40,600,ink);
  }
  return canvas;
}

export function initCard(){
  const $=id=>document.getElementById(id);
  const words=$('words'),pick=$('pick'),image=$('image'),output=$('output');
  const status=$('status'),error=$('error'),make=$('make');
  const Engine=globalThis.isSecureContext&&(globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition);
  let photo=null,previewUrl='',outputUrl='',file=null,details=[],busy=false;
  let speech=null,startText='',interim='',demo=false;
  const direct='capture' in $('camera')&&matchMedia('(pointer: coarse)').matches;
  if(direct){
    pick.classList.add('direct');
    $('photo-title').textContent='拍张现场照';
    $('snap').hidden=false;
  }
  const advice='点文字框，再点手机键盘上的麦克风。';
  const dirty=()=>!!(photo||words.value.trim());
  function guard(e){
    if(dirty()){e.preventDefault();e.returnValue=true;}
  }
  function refresh(){
    details=cardSummary(words.value);
    $('tags').hidden=!details.length;
    $('tag-text').textContent='突出显示：'+details.map(r=>r.value).join(' · ');
    const count=Array.from(words.value).length;
    $('count').textContent=count+' / 200';
    $('count').style.color=count>200?'#ad321c':'';
    if(count>200)status.textContent='请缩短到 200 字以内。';
    if(dirty())window.addEventListener('beforeunload',guard);
    else window.removeEventListener('beforeunload',guard);
  }
  words.oninput=()=>{status.textContent=error.textContent='';refresh();};
  function lock(on){
    busy=on;
    for(const id of ['make','pick','snap','replace','remove','retain','example','clear','reply','useTags'])$(id).disabled=on;
    $('mic').disabled=on&&!speech;words.readOnly=on;
  }
  function photoMessage(message=''){
    $('photo-error').textContent=message;
    $('retain').hidden=!(message&&photo);
    if(message)$('photo-error').scrollIntoView({block:'nearest'});
  }
  $('retain').onclick=()=>photoMessage();
  function showPhoto(next,url){
    photoMessage();
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl=url;photo=next;
    image.hidden=$('photo-tools').hidden=!photo;
    pick.hidden=!!photo;
    $('snap').hidden=!direct||!!photo;
    if(photo)image.src=url;
    else image.removeAttribute('src');
    refresh();
  }
  function loadImage(url){
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>reject(Error('image'));
      img.src=url;
    });
  }
  function encode(canvas){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('encode')),'image/jpeg',0.93));
  }
  pick.onclick=()=>$(direct?'camera':'photo').click();
  $('snap').onclick=$('replace').onclick=()=>$('photo').click();
  $('remove').onclick=()=>{error.textContent='';showPhoto(null,'');};
  $('photo').onchange=$('camera').onchange=async e=>{
    const chosen=e.target.files[0];e.target.value='';
    if(!chosen||busy)return;
    error.textContent='';
    if(chosen.size>24*1024*1024||!/^image\/(jpeg|png|webp|heic|heif|avif|bmp)$/i.test(chosen.type)){
      photoMessage('请选 24 MB 以内的照片，建议用 JPG 或 PNG。');return;
    }
    lock(true);status.textContent='正在读取照片…';
    const url=URL.createObjectURL(chosen);
    try{
      const img=await loadImage(url);
      if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>65000000)throw Error('size');
      const ratio=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
      const thumb=document.createElement('canvas');
      thumb.width=Math.max(1,Math.round(img.naturalWidth*ratio));
      thumb.height=Math.max(1,Math.round(img.naturalHeight*ratio));
      const context=thumb.getContext('2d');
      context.fillStyle='white';context.fillRect(0,0,thumb.width,thumb.height);
      context.drawImage(img,0,0,thumb.width,thumb.height);
      const preview=await encode(thumb);
      showPhoto(thumb,URL.createObjectURL(preview));
    }catch{
      photoMessage('照片无法读取，请换一张 JPG 或 PNG。'+(photo?'目前显示的是原图。':''));
    }finally{
      URL.revokeObjectURL(url);lock(false);status.textContent='';
    }
  };

  const mic=$('mic'),micLabel=$('mic-label');
  const idle=Engine?'点一下，说现场情况':'用手机键盘说话';
  micLabel.textContent=idle;
  function endSpeech(note,transcript=''){
    speech=null;lock(false);
    mic.classList.remove('listening');micLabel.textContent=idle;
    $('cancel').hidden=true;
    words.value=startText+(transcript&&startText&&!/[。！？\s]$/.test(startText)?'，':'')+transcript;
    status.textContent=note;refresh();
  }
  function interrupt(){
    if(!speech)return;
    speech.cancel();
    endSpeech('已停止收音，请核对。',interim);
  }
  $('cancel').onclick=()=>{speech?.cancel();endSpeech('这次没有写入。');};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
  window.addEventListener('pagehide',interrupt);
  mic.onclick=()=>{
    if(speech){
      mic.disabled=true;micLabel.textContent='正在整理…';speech.stop();return;
    }
    if(!Engine){words.focus();status.textContent=advice;return;}
    startText=words.value;interim='';
    error.textContent='';
    mic.classList.add('listening');micLabel.textContent='说完了，点这里';
    $('cancel').hidden=false;status.textContent='正在听…';
    const run=listenOnce(Engine,'zh-CN',value=>{
      interim=value;words.value=startText+(startText?' ':'')+value;
    },(problem,final)=>{
      if(problem)endSpeech(interim?'只听到一部分，请核对。':'语音不可用。'+advice,interim);
      else endSpeech('听到这些，点文字可以修改。',final);
    });
    // start() can fail synchronously on browsers with the API disabled.
    if(!$('cancel').hidden){speech=run;lock(true);}
  };

  function release(){
    output.removeAttribute('src');
    if(outputUrl)URL.revokeObjectURL(outputUrl);
    outputUrl='';file=null;
  }
  function toForm(){
    release();error.textContent='';
    $('edit').hidden=$('result').hidden=true;
    $('form').hidden=$('example').hidden=false;
    window.scrollTo(0,0);
  }
  function clear(){
    if(dirty()&&!confirm('清空这次的照片和文字？'))return;
    words.value='';$('useTags').checked=$('reply').checked=true;
    error.textContent=status.textContent='';showPhoto(null,'');toForm();
  }
  $('clear').onclick=clear;$('edit').onclick=toForm;
  $('retry').onclick=()=>{if(demo)toForm();else clear();};
  async function build(example){
    if(busy)return;
    if(!example&&!$('retain').hidden){
      $('photo-error').textContent='换照片失败。请选择保留、移除或重新选照片。';
      $('retain').focus();return;
    }
    const text=example?'三号楼二层，临边护栏松了两处，让木工班明天下午五点前修好。':words.value.trim();
    error.textContent='';
    if(!text||Array.from(text).length>200){
      status.textContent=text?'请缩短到 200 字以内。':'请说一句或写下现场情况。';words.focus();return;
    }
    lock(true);
    try{
      let picture=photo;
      if(example){
        const art=new XMLSerializer().serializeToString($('art'));
        picture=await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art));
      }
      const now=new Date(),time=cardDate(now);
      const canvas=renderCard({text,photo:picture,details:example||$('useTags').checked?cardSummary(text):[],
        time,reply:example||$('reply').checked,example});
      const blob=await encode(canvas);
      release();demo=example;
      const name=(demo?'示例-':'')+'整改提醒-'+time.replace(/[- :]/g,'')+String(now.getSeconds()).padStart(2,'0')+'-'+String(now.getMilliseconds()).padStart(3,'0')+'.jpg';
      file=new File([blob],name,{type:blob.type});
      outputUrl=URL.createObjectURL(blob);
      output.src=outputUrl;output.alt=(demo?'示例':'')+'整改提醒，'+text;
      $('edit').textContent=demo?'‹ 返回':'‹ 返回修改';
      $('result-title').textContent=demo?'示例效果':'核对后再发群';
      $('retry').textContent=demo?(dirty()?'返回我的记录':'我也做一张'):'再做一张';
      $('caption').textContent=demo?'示例使用插图。你的照片会放在同一位置。':'核对照片和文字，确认没有敏感信息再转发。';
      $('share').hidden=true;
      try{$('share').hidden=!(navigator.share&&navigator.canShare?.({files:[file]}));}catch{}
      $('edit').hidden=$('result').hidden=false;
      $('form').hidden=$('example').hidden=true;
      $('result-title').focus();window.scrollTo(0,0);
    }catch(e){
      error.textContent=e.message==='too-many-lines'?'段落太多，请减少换行再生成。':'图片生成失败，请尝试换张照片或换浏览器。';
    }finally{lock(false);}
  }
  make.onclick=()=>build(false);
  $('example').onclick=()=>build(true);
  $('save').onclick=()=>{
    const link=document.createElement('a');
    link.href=outputUrl;link.download=file.name;
    document.body.append(link);link.click();link.remove();
    $('caption').textContent='若没有下载，请长按图片保存，或在系统浏览器打开。';
  };
  $('share').onclick=async()=>{
    try{await navigator.share({files:[file]});}
    catch(e){if(e.name!=='AbortError')$('caption').textContent='分享不可用，请先保存图片。';}
  };
  refresh();
}
