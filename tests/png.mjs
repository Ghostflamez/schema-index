import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';

export function png(path) {
  const buf = readFileSync(new URL((path.startsWith('ref/')?'../':'../web/') + path, import.meta.url));
  const width = buf.readUInt32BE(16), height = buf.readUInt32BE(20);
  const channels = {2:3,6:4}[buf[25]];
  if (buf[24] !== 8 || !channels || buf[28]) throw Error('Expected non-interlaced RGB(A) PNG');
  const chunks = [];
  for (let i=8; i<buf.length;) {
    const n = buf.readUInt32BE(i);
    if (buf.toString('ascii',i+4,i+8)==='IDAT') chunks.push(buf.subarray(i+8,i+8+n));
    i += 12+n;
  }
  const pixels = inflateSync(Buffer.concat(chunks));
  const data = new Uint8ClampedArray(width*height*4);
  let i=0;
  for (let y=0; y<height; y++) {
    const filter = pixels[i++];
    for (let x=0; x<width; x++) {
      const j=(y*width+x)*4;
      data[j+3]=255;
      for (let c=0; c<channels; c++) {
        const k=j+c, up=k-width*4;
        const a=x?data[k-4]:0, b=y?data[up]:0, d=x&&y?data[up-4]:0;
        let delta=0;
        if (filter===1) delta=a;
        if (filter===2) delta=b;
        if (filter===3) delta=(a+b)>>1;
        if (filter===4) {
          const p=a+b-d, l=Math.abs(p-a), t=Math.abs(p-b), r=Math.abs(p-d);
          delta=l<=t && l<=r ? a : t<=r ? b : d;
        }
        data[k]=(pixels[i++]+delta)&255;
      }
    }
  }
  return {width,height,data};
}
