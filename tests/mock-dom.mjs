// 只覆盖目录页用到的 DOM 行为。清空结果时模拟浏览器因文档高度缩短而归零的滚动位置。
export class Element {
  constructor(tag) {
    this.tag = tag;
    this.value = this.className = this.textContent = '';
    this.dataset = {};
    this.children = [];
    this.style = {setProperty(key,value){this[key]=value;},getPropertyValue(key){return this[key] ?? '';},
      removeProperty(key){delete this[key];}};
    this.scrollTop = 0;
    this.classList = {
      add: cls => this.className += ' ' + cls,
      remove: cls => this.className = this.className.split(' ').filter(c=>c!==cls).join(' '),
      toggle: (cls,on) => on ? this.classList.add(cls) : this.classList.remove(cls)
    };
  }
  set textContent(value) {
    if (this.children?.length) this.replaceChildren();
    this.ownText=String(value??'');
  }
  get textContent() { return this.ownText + this.children.map(c=>c.textContent).join(''); }
  get text() { return this.textContent; }
  get nodes() { return [this,...this.children.flatMap(c=>c.nodes)]; }
  get lastChild() { return this.children.at(-1); }
  get isConnected() { return this===document || !!this.parent?.isConnected; }
  append(...nodes) {
    for (const node of nodes) {
      node.remove();
      node.parent = this;
      this.children.push(node);
    }
  }
  prepend(child) { this.children.unshift(child); child.parent = this; }
  after(node) {
    node.remove();
    node.parent = this.parent;
    this.parent.children.splice(this.parent.children.indexOf(this)+1,0,node);
  }
  replaceChildren(...nodes) {
    if (this.id==='results' && !nodes.length) document.scrollingElement.scrollTop = 0;
    for (const child of this.children) child.parent = null;
    this.children = [];
    this.append(...nodes);
  }
  replaceWith(node) {
    node.parent = this.parent;
    this.parent.children[this.parent.children.indexOf(this)] = node;
    this.parent = null;
  }
  remove() {
    if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this),1);
    this.parent = null;
  }
  setAttribute(key,value) { this[key] = value; }
  removeAttribute(key) { delete this[key]; }
  compareDocumentPosition(other) {
    const path=node=>node.parent?[...path(node.parent),node.parent.children.indexOf(node)]:[];
    const a=path(this),b=path(other);
    for (let i=0;i<Math.min(a.length,b.length);i++) if(a[i]!==b[i]) return a[i]>b[i]?2:4;
    return a.length>b.length?2:4;
  }
  addEventListener(name,fn) { this['on'+name] = fn; }
  matches(s) {
    if (s.includes(',')) return s.split(',').some(part=>this.matches(part.trim()));
    const data = s.match(/^\[data-(\w+)\]$/);
    if (data) return Object.hasOwn(this.dataset,data[1]);
    if (s==='dialog[open]') return this.tag==='dialog' && this.open;
    if (s==='[aria-current="true"]') return this['aria-current']==='true';
    const attr = s.match(/^\[data-(\w+)="([^"]+)"\]$/);
    if (attr) return this.dataset[attr[1]]===attr[2];
    return s===this.tag || s==='#'+this.id || this.className.split(' ').some(cls=>s==='.'+cls);
  }
  contains(node) { return node===this || (!!node?.parent && this.contains(node.parent)); }
  closest(s) { return this.matches(s) ? this : this.parent?.closest(s); }
  *walk() { for (const child of this.children) { yield child; yield* child.walk(); } }
  querySelectorAll(s) {
    if (s.includes(',') && s.includes(' ')) {
      const found=new Set(s.split(',').flatMap(part=>this.querySelectorAll(part.trim())));
      return [...this.walk()].filter(node=>found.has(node));
    }
    const [head,...tail] = s.split(' ');
    const matches = [...this.walk()].filter(n=>n.matches(head));
    return tail.length ? matches.flatMap(n=>n.querySelectorAll(tail.join(' '))) : matches;
  }
  querySelector(s) {
    if (s.includes(' ')) return this.querySelectorAll(s)[0];
    for (const child of this.walk()) if (child.matches(s)) return child;
    return null;
  }
  click() {
    let prevented = false;
    this.onmousedown?.({button:0,preventDefault(){prevented=true;}});
    if (!prevented) this.focus();
    for (let p=this;p;p=p.parent) p.onclick?.({target:this,currentTarget:p});
  }
  getBoundingClientRect() { return {top:0}; }
  focus(options) { document.activeElement = this; this.focusOptions = options; }
  select() {}
  showModal() { this.open = true; this.querySelector('button').focus(); }
  close() { this.open = false; }
}

export function installDOM(t) {
  const doc = new Element('document');
  doc.body = new Element('body');
  doc.append(doc.body);
  doc.activeElement = doc.body;
  doc.scrollingElement = doc.documentElement = doc;
  doc.createElement = tag=>new Element(tag);
  doc.createElementNS = (_,tag)=>new Element(tag);
  const frames = new Map();
  let token = 0;
  const env = {
    document:doc,
    window:{get scrollY(){return doc.scrollTop;},scrollTo(x,y){doc.scrollTop=y;}},
    CSS:{escape:v=>v},
    requestAnimationFrame(fn){frames.set(++token,fn);return token;},
    cancelAnimationFrame(id){frames.delete(id);}
  };
  for (const [key,value] of Object.entries(env)) {
    globalThis[key] = value;
    t.after(()=>{delete globalThis[key];});
  }
  return () => { for (const [id,fn] of frames) { frames.delete(id); fn(); } };
}
