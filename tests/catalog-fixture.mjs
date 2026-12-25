import { readFileSync } from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL('../web/data/' + name,import.meta.url)));
export const liveData = read('app-data.json');

// 用原始名称和空的旧物品列表测试固定场景，不写入任何数据文件。
// 校订过的条目可能已换用新拼音，固定检索样例沿用对应原名的拼音。
const original = new Map([...read('items.json'),...read('default-unlocked.json')].map(i=>[i.id,i.name_zh]));
const examples = {
  'weapon-m77-assault-rifle': {py:'m77tujibuqiang',pyi:'m77tjbq'},
  'weapon-v17-flamethrower': {py:'v17huoyanfangsheqi',pyi:'v17hyfsq'}
};
export const baseItems = liveData.items.map(({legacy,zh_src,...item}) => {
  if (zh_src !== 'override') return item;
  return {...item,zh:original.get(item.id),py:'',pyi:'',...examples[item.id]};
});
