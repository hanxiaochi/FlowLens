import {batchStatus} from './apps-model.mjs';

export function batchContext(record,cases,english=false){
  const order=record.batchPlan?record:cases.find(c=>c.id===record.relatedId&&c.batchPlan&&c.batchPlan.relationId===record.link?.relationId);
  return order?{order,...batchStatus(order,cases,english)}:null;
}

export function deliveryPanel(record,state,node,button,open,start,english=false){
  const {order,total,accepted,pending,remaining,deliveries,active,closed}=state;
  const panel=node('div',undefined,'delivery-panel');
  const heading=closed?(english?'Fully accepted':'全部验收完成'):(english?'Delivery progress':'分批验收进度');
  const meter=node('progress');
  meter.max=total||1;
  meter.value=accepted;
  meter.setAttribute('aria-label',heading);
  const stats=node('div',undefined,'delivery-stats');
  const labels=english?['Ordered','Accepted','In progress','Remaining']:['订购','已验','在办','待验'];
  [total,accepted,pending,remaining].forEach((n,i)=>{
    const item=node('span',labels[i]);
    item.append(node('strong',total?String(n):'—'));
    stats.append(item);
  });
  panel.append(node('strong',heading),meter,stats,node('p',english?
    'Saved figures. Remaining includes pending deliveries until inspection passes.':
    '按保存值统计。在办数量包含在待验中，验收通过才扣减。'));
  if(record.status==='complete'&&order.status==='complete'&&!closed){
    const label=active?(english?'Resume delivery':'继续本批'):accepted?(english?'Record next delivery':'登记下一批'):(english?'Record delivery':'登记到货');
    panel.append(button(label,start,'primary'));
  }
  if(record!==order)panel.append(button(english?'Source request':'来源申请',()=>open(order)));
  for(const r of deliveries){
    const status=r.status==='complete'?(english?'Accepted':'已验'):r.status==='draft'?(english?'Draft':'填报中'):(english?'In review':'审核中');
    const line=[r.values[order.batchPlan.ticket]||'—',r.values[order.batchPlan.received]||'—',status].join(' · ');
    panel.append(r.id===record.id?node('strong',line):button(line,()=>open(r)));
  }
  return panel;
}
