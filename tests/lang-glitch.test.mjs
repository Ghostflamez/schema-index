import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installDOM,Element} from './mock-dom.mjs';
import {switchLang,finishLangSwitch} from '../web/src/ui/lang-glitch.js';
import {getLang,setLang} from '../web/src/i18n.js';
import {applyMotionSetting,prefersReducedMotion} from '../web/src/motion.js';

function setup(t) {
  const flush=installDOM(t);
  window.innerWidth=390;
  window.innerHeight=780;
  setLang('zh');
  t.mock.timers.enable({apis:['setTimeout']});
  let clock=0;
  t.mock.method(performance,'now',()=>clock);
  const media={matches:false};
  globalThis.matchMedia=()=>media;
  t.after(()=>{delete globalThis.matchMedia;setLang('zh');});
  function add(cls,text,top=30,left=0,parent=document.body) {
    const node=new Element('span');
    node.textContent=text;
    node.className=cls;
    node.getBoundingClientRect=()=>({top,left,width:110,height:24,right:left+110,bottom:top+24});
    parent.append(node);
    return node;
  }
  const tick=ms=>{clock+=ms;t.mock.timers.tick(ms);flush();};
  function clean(nodes=document.nodes) {
    for (const node of nodes) {
      assert.ok(!node.matches('.lx,.lx-decoding,.lx-code'));
      assert.ok(!Object.keys(node).some(k=>k.startsWith('data-lx')));
      assert.ok(!Object.keys(node.style).some(k=>k.startsWith('--lx-')));
    }
  }
  return {tick,add,media,clean};
}

test('花屏 · 两种减少动效均同步切换，零装饰节点、零延迟',t=>{
  const {media,add,clean}=setup(t);
  const title=add('detail-name','标题');
  title.classList.add=()=>assert.fail('不应添加 .lx');
  const spoken=[];
  const announce=text=>spoken.push(text);
  media.matches=true;
  assert.ok(prefersReducedMotion());
  switchLang('en',{announce});
  assert.equal(getLang(),'en');
  media.matches=false;
  applyMotionSetting('always');
  assert.ok(prefersReducedMotion());
  switchLang('zh',{announce});
  assert.equal(getLang(),'zh');
  assert.deepEqual(spoken,['Switched to English','已切换到中文']);
  applyMotionSetting('system');
  assert.ok(!prefersReducedMotion());
  clean();
});

test('花屏 · 160ms 翻译、替换行与详情接续、200ms 删除快照、400ms 计时清理',t=>{
  const {add,tick,clean}=setup(t);
  const mark=add('wordmark','SCHEMA//INDEX');
  const root=add('results','');root.id='results';
  const row=add('item','',120,0,root);row.dataset.id='gear';
  const name=add('name','<a> "物品"',120,0,row);
  const title=add('detail-name','原名');
  const spoken=[];
  let next,detail;
  switchLang('en',{announce:s=>spoken.push(s),commit:apply=>{
    apply();
    name.remove();
    title.remove();
    next=add('name','Translated',126,0,row);
    detail=add('detail-name','New name');
  }});
  assert.equal(name['data-lx'],'<a> "物品"');
  assert.equal(mark.querySelector('.lx-code')['aria-hidden'],'true');
  assert.equal(title.textContent,'原名');
  assert.doesNotMatch(title.querySelector('.lx-code')['data-noise'],/\p{Script=Han}/u);
  tick(159);
  assert.equal(getLang(),'zh');
  assert.deepEqual(spoken,[]);
  tick(1);
  assert.equal(getLang(),'en');
  assert.deepEqual(spoken,['Switched to English']);
  assert.equal(next['data-lx'],'<a> "物品"');
  assert.equal(detail['data-lx'],'原名');
  assert.ok(detail.matches('.lx'));
  clean([name,title]);
  tick(40);
  assert.equal(next['data-lx'],undefined);
  assert.ok(detail.querySelector('.lx-code')['data-clear'].startsWith('N'));
  tick(120);
  assert.equal(detail.querySelector('.lx-code'),null);
  tick(79);
  assert.ok(mark.matches('.lx'));
  tick(1);
  clean();
});

test('花屏 · 快速连击先完成上次切换，输入可用，旧计时器不干扰新切换',t=>{
  const {add,tick,clean}=setup(t);
  const flip=add('lang-flip','EN');
  const spoken=[];
  flip.onclick=()=>{finishLangSwitch();switchLang(getLang()==='zh'?'en':'zh',{announce:s=>spoken.push(s)});};
  flip.click();
  tick(90);
  flip.click();
  assert.equal(getLang(),'en');
  assert.equal(document.querySelectorAll('.lx').length,1);
  tick(160);
  assert.equal(getLang(),'zh');
  tick(150);
  assert.ok(flip.matches('.lx'));
  tick(90);
  assert.deepEqual(spoken,['Switched to English','已切换到中文']);
  clean();
});

test('花屏 · 视口、滚动容器、文档顺序、60 个上限和色块面积',t=>{
  const {add,clean}=setup(t);
  const off=[add('chip-label','off',790),add('chip-label','off',10,399),
    add('chip-label','off',-30),add('chip-label','off',20,-120)];
  const strip=add('filter-strip','',50);
  off.push(add('chip-label','clipped',50,130,strip));
  for (const cls of ['number','art','barcode','paper-number','record-state']) off.push(add(cls,'always'));
  const visible=Array.from({length:66},(_,i)=>add('chip-label','option '+i,25*Math.floor(i/3),i%3*120));
  switchLang('en');
  clean(off);
  assert.deepEqual(document.querySelectorAll('.lx'),visible.slice(0,60));
  let area=0;
  for (const node of visible.slice(0,60)) {
    const percent=key=>parseFloat(node.style.getPropertyValue('--lx-'+key))/100;
    area+=110*24*(.4*percent('width')+2*percent('strip'));
  }
  assert.ok(area>0 && area<390*780*.05);
  finishLangSwitch();
  clean();
});

test('花屏 · 深浅色对调、局部裁剪、乱码字体与点击穿透',()=>{
  const css=readFileSync(new URL('../web/src/styles/app.css',import.meta.url),'utf8').split('/* lang glitch */')[1].split('@media')[0];
  assert.match(css,/--lx-block:var\(--band\); --lx-line:var\(--signal\)/);
  assert.match(css,/data-theme="light".*--lx-block:var\(--signal\); --lx-line:var\(--band\)/);
  assert.match(css,/clip-path:inset/);
  assert.match(css,/\.lx-code::after.*font-family:"Departure Mono"/);
  assert.match(css,/\.lx[^{}]*::before,\.lx[^{}]*::after[^}]+pointer-events:none/);
  assert.doesNotMatch(css,/--danger|invert\(|position:fixed|\bwhite\b(?!-space)|blur\(/);
});
