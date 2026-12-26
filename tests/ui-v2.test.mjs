import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {installDOM,Element} from './mock-dom.mjs';

const read=path=>readFileSync(new URL('../web/'+path,import.meta.url),'utf8');
const css=read('src/styles/app.css'),tokens=read('src/styles/tokens.css');
function luminance(hex) {
  const linear=hex.slice(1).match(/../g).map(pair=>{
    const c=parseInt(pair,16)/255;
    return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
  });
  return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
}
function ratio(a,b) {
  const x=luminance(a),y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
for(const theme of ['dark','light']) test('UI v2 · '+theme+' 绿纸、色带、警示、编号和选中态满足 AA',t=>{
  const colors={};
  for(const selector of theme==='dark'?[':root']:[':root','[data-theme="light"]']) {
    const rule=tokens.split(selector+' {')[1].split('}')[0];
    for(const [,key,value] of rule.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)) colors[key]=value;
  }
  assert.equal(colors.band,'#3519ec');
  assert.equal(colors.signal,'#c0fe04');
  assert.equal(colors.danger,'#f30041');
  const pairs=[['on-signal','signal'],['signal-ink-2','signal'],['on-band','band'],['on-danger','danger'],
    ['on-signal','signal-press'],['on-warning','warning']];
  for(const bg of ['bg-0','bg-1','bg-2','bg-3']) for(const fg of ['text-1','text-2','text-3','danger-text','signal-text']) pairs.push([fg,bg]);
  for(const [fg,bg] of pairs) {
    const contrast=ratio(colors[fg],colors[bg]);
    assert.ok(contrast>=4.5,fg+'/'+bg+' '+contrast);
    if(['signal','band','danger'].includes(bg)) t.diagnostic(fg+'/'+bg+' '+contrast.toFixed(2));
  }
  assert.ok(ratio(colors.warning,'#292929')>=4.5);
});

test('UI v2 · 六款 WOFF2 可解码、缺字回退、中文标题覆盖及字体预算',t=>{
  const html=read('index.html');
  const preloads=[...html.matchAll(/rel="preload" href="\.\/([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(preloads,['assets/fonts/maratype/Maratype.woff2','assets/fonts/departure-mono/DepartureMono.woff2']);
  assert.doesNotMatch(html,/fonts\.googleapis/);
  assert.match(tokens,/--font-display:\s*Maratype, Archivo/);
  assert.equal((tokens.match(/font-display:swap/g)||[]).length,7);
  const faces=[...tokens.matchAll(/url\('\.\.\/\.\.\/(assets\/fonts\/[^']+\.woff2)'\)/g)].map(m=>m[1]);
  assert.equal(faces.filter(f=>f.endsWith('archivo/archivo.woff2')).length,2);
  const files=[...new Set(faces)];
  assert.equal(files.length,6);
  const size=paths=>paths.reduce((n,p)=>n+readFileSync(new URL('../web/'+p,import.meta.url)).length,0);
  assert.ok(size(preloads)<=80000 && size(files)<=500000);
  t.diagnostic('woff2 '+size(files)+' B, preload '+size(preloads)+' B');
  execFileSync(process.env.PYTHON||'python',['-B','-X','utf8','-c',`
from tools.fonts.subset import assets, repertoire, validate, TTFont, target
for path in assets.rglob('*.woff2'):
    font=TTFont(path)
    assert font.flavor=='woff2' and font.getBestCmap()
    font.getGlyphSet()
    if path.parent.name!='maratype':
        assert 'SIL OPEN FONT LICENSE' in (path.parent/'OFL.txt').read_text('utf8').upper()
validate(TTFont(target),repertoire())
m=TTFont(assets/'maratype/Maratype.woff2').getBestCmap()
assert len(m)==166 and all(ord(c) in m for c in 'SCHEMA//INDEX0123456789')
a=TTFont(assets/'archivo/archivo.woff2')
assert a['OS/2'].usWeightClass==900 and all(n in m or n in a.getBestCmap() for n in range(32,127))
`],{stdio:'inherit'});
});

test('UI v2 · 灰度仅作用于未拥有图像，网格隐藏同名方格，减弱动效覆盖四步过渡及五步横扫',()=>{
  assert.match(css,/\.item,\.quick\):not\(\.owned,\.default-item\) \.art img[^{}]*\{ filter:grayscale\(1\) brightness\(\.85\)/);
  assert.match(css,/transition:filter 240ms steps\(4\)/);
  assert.match(css,/\.grid \.rar-track \{ display:none/);
  assert.match(css,/band-sweep \d+ms steps\(5\)/);
  assert.match(css,/prefers-reduced-motion:reduce[^}]*animation:none!important; transition:none!important/);
});

test('UI v2 · 同步状态和七帧统计数字，减弱动效时直接显示最终值',async t=>{
  installDOM(t);
  for(const id of ['paper','summary','machine']) {
    const el=new Element('div');el.id=id;document.body.append(el);
  }
  const {paper}=await import('../web/src/ui/filters.js');
  const {statistics,defaultFilters}=await import('../web/src/search.js');
  const state={owned:{}},stats=statistics([],state),reduced={matches:false};
  const head=paper('cloud',()=>{},reduced);
  const change=n=>{stats.all={owned:n,total:100};head.render(stats,stats,state.owned,defaultFilters());};
  change(0);
  const label=document.querySelector('.record-state');
  assert.equal(label.text,'ON FILE');
  head.pending(true);assert.equal(label.text,'SYNC');
  head.pending(false);assert.equal(label.text,'ON FILE');
  let next;
  t.mock.method(performance,'now',()=>0);
  t.mock.method(globalThis,'requestAnimationFrame',fn=>{next=fn;return 1;});
  change(70);
  const number=document.querySelector('.paper-number');
  for(let i=1;i<=7;i++) {
    next(40*i);
    assert.equal(Number(number.text),10*i);
  }
  assert.ok(!number.matches('.decoding'));
  reduced.matches=true;change(80);
  assert.equal(Number(number.text),80);
});
