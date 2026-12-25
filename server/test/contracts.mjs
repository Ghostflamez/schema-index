import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,example} from './helpers.mjs';

test('契约 · mock-ml 与客户端逐字段往返全部示例、幂等与无密钥响应',async t=>{
  const {ml,mlUrl}=await fixture(t);
  const unauthorized=await fetch(mlUrl+'/v1/stats');
  assert.equal(unauthorized.status,401);
  assert.deepEqual(await unauthorized.json(),example('error.unauthorized'));
  assert.equal((await (await fetch(mlUrl+'/v1/health')).json()).status,'ok');
  assert.deepEqual(await ml.current(),example('model.manifest'));
  assert.deepEqual(await ml.runs(50),example('runs.response'));
  const {samples}=example('samples.request');
  assert.deepEqual(await ml.samples(samples),example('samples.response'));
  assert.deepEqual(await ml.samples(samples),example('samples.response'));
  assert.equal((await ml.stats()).samples.accepted,1);
  assert.equal((await ml.remove({batchId:samples[0].batchId})).deleted,2);
  const {runId}=await ml.train();
  assert.equal((await ml.run(runId)).trigger,'manual');
  await assert.rejects(ml.file('v','bad.bin'),{status:404});
});
test('契约 · mock-ml 拒绝格式、目录及标签错误',async t=>{
  const {ml}=await fixture(t);
  const sample=example('samples.request').samples[0];
  const bad=[{gray:'bad'},{label:{...sample.label,id:'absent'}},{label:{...sample.label,shape:'square'}}];
  const {results}=await ml.samples(bad.map((s,i)=>({...sample,...s,sampleId:'bad-'+i})));
  assert.deepEqual(results.map(r=>r.reasons[0]),['bad_format','unknown_id','label_mismatch']);
});
