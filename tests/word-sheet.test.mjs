import {test} from 'node:test';
import assert from 'node:assert/strict';
import {offlineFile} from '../src/word-sheet.mjs';

test('export preserves Word text as data and keeps the offline renderer self-contained',()=>{
  const text='</script><b>林青 & "Alex"</b>\n📋';
  const data={title:text,fields:[{value:text}],events:[[text]],en:true};
  const html=offlineFile(data);
  assert.equal(html.match(/<\/script>/gi).length,1);
  assert.doesNotMatch(html,/<b>|https?:|fetch\(|localStorage|indexedDB|import\s/);
  const script=html.slice(html.indexOf('<script>')+8,html.indexOf('</script>'));
  const end=script.lastIndexOf('sheet(document.querySelector');
  const reExport=Function(script.slice(0,end)+'return offlineFile;')();
  assert.equal(reExport(data),html);
  const serialized=script.slice(end).split('("main"),')[1].slice(0,-2);
  assert.deepEqual(JSON.parse(serialized),data);
});

// Exercise the actual script shipped in the downloaded page without a browser dependency.
function openCopy(data){
  const root=element();
  let focused;
  function element(tag){
    return {tag,children:[],style:{},get childElementCount(){return this.children.length;},
      append(...items){this.children.push(...items);},
      replaceChildren(...items){this.children=items;},
      insertBefore(item,before){this.children.splice(this.children.indexOf(before),0,item);},
      insertRow(){const row=element('tr');this.append(row);return row;},
      insertCell(){const cell=element('td');this.append(cell);return cell;},
      setAttribute(k,v){this[k]=v;},
      focus(){focused=this;},scrollIntoView(){}
    };
  }
  const page=offlineFile(data);
  const script=page.slice(page.indexOf('<script>')+8,page.indexOf('</script>'));
  Function('document','window',script)({createElement:element,querySelector:()=>root},{});
  function* walk(n){
    yield n;
    for(const child of n.children??[])yield* walk(child);
  }
  const find=label=>[...walk(root)].find(n=>n['aria-label']===label||n.textContent===label);
  return {find,click:label=>find(label).onclick(),focused:()=>focused,
    type(label,value){const input=find(label);input.value=value;input.oninput();}};
}

function loan(){
  return {title:'Loan',en:true,stage:0,events:[],
    blocks:[{type:'table',rows:[['a','b','c'].map(id=>({id,blocks:[],colspan:1,rowspan:1,text:''}))]}],
    fields:['a','b','c'].map(id=>({id,label:id,value:'',required:id!=='c'}))};
}

test('offline recipient cannot configure required cells and whitespace is missing',()=>{
  const page=openCopy(loan());
  assert.equal(page.find('Set required fields'),undefined);
  page.type('a','  ');page.type('c','optional');page.click('Submit for review');
  assert.equal(page.focused(),page.find('a'));
  assert.equal(page.find('b')['aria-invalid'],'true');
  page.type('a','Alex');page.click('Find missing field (1)');
  assert.equal(page.focused(),page.find('b'));
  page.type('b','Friday');page.type('c','');page.click('Submit for review');
  assert.ok(page.find('In review'));
  page.type('Note or reason for return','Check date');page.click('Return');
  assert.ok(page.find('Returned for changes · Check date'));
  page.type('b','');page.click('Submit for review');
  assert.equal(page.focused(),page.find('b'));
});

test('without required fields a single filled cell still suffices',()=>{
  const data=loan();
  for(const f of data.fields)delete f.required;
  const page=openCopy(data);
  page.click('Submit for review');
  assert.ok(page.find('Fill at least one field first.'));
  page.type('a','Alex');page.click('Submit for review');
  assert.ok(page.find('In review'));
});

test('offline rules check real dates, counts and optional decimals',()=>{
  const data=loan();
  data.fields.forEach((f,i)=>f.kind=['date','integer','number'][i]);
  const page=openCopy(data);
  page.type('a','2027-02-29');page.type('b','0');page.type('c','12kg');
  page.click('Submit for review');
  assert.equal(page.focused(),page.find('a'));
  page.type('a','2028-02-29');page.click('Submit for review');
  assert.equal(page.focused(),page.find('b'));
  page.type('b','10');page.click('Submit for review');
  assert.equal(page.focused(),page.find('c'));
  page.type('c','-2.5');page.click('Submit for review');
  assert.ok(page.find('Approve'));
});
