const percent=value=>Number.isFinite(value)?(value*100).toFixed(1)+'%':'—';
const seconds=value=>Number.isFinite(value)?value.toFixed(1):'—';
const $=s=>document.querySelector(s);
$('form').onsubmit=async e=>{
  e.preventDefault();
  const headers={Authorization:'Bearer '+$('input').value};
  $('input').value='';
  const status=$('p');
  const ctx=$('canvas').getContext('2d');
  ctx.clearRect(0,0,1100,180);
  $('tbody').replaceChildren();
  status.textContent='读取中…';
  try {
    async function get(path) {
      const r=await fetch('/api/v1/admin/'+path,{headers});
      const data=await r.json();
      if(!r.ok) throw Error(data.error.message);
      return data;
    }
    const [s,{runs}]=await Promise.all([get('stats'),get('runs?limit=50')]);
    status.textContent='用户 '+s.users+' · 今日 UTC 上传 '+s.uploaded+' · 接受 '+s.accepted+' · 隔离 '+s.quarantined+' · 拒绝 '+s.rejected;
    for(const r of runs) {
      const row=$('tbody').insertRow(), m=r.metrics?.candidate;
      for(const value of [r.startedAt,r.trigger,r.status,r.data?.new,percent(m?.top1),percent(m?.top3),percent(m?.highPrecision),percent(m?.highCoverage),seconds(r.durationSec),r.publishedVersion,r.error||r.reason])
        row.insertCell().textContent=value??'—';
    }
    const metrics=runs.reverse().map(r=>r.metrics?.candidate).filter(Boolean);
    for(const [key,color] of [['top1','#ceff45'],['highPrecision','#6edce4']]) {
      ctx.strokeStyle=ctx.fillStyle=color;
      ctx.lineWidth=2;
      ctx.beginPath();
      metrics.forEach((m,i)=>{
        const x=8+i*1084/Math.max(1,metrics.length-1),y=172-m[key]*164;
        ctx.lineTo(x,y);
        ctx.fillRect(x-3,y-3,6,6);
      });
      ctx.stroke();
    }
  } catch(error) { status.textContent=error.message; }
};
