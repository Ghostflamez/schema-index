// node tools/verify.cjs [path/to/tf.min.js] [model directory]
const fs = require("node:fs");
const path = require("node:path");
const tf = require(process.argv[2] ? path.resolve(process.argv[2]) : "../.tfcheck/node_modules/@tensorflow/tfjs");
const folder = process.argv[3] || path.join(__dirname, "../models/initial");
const read = name => fs.readFileSync(path.join(folder, name));
(async () => {
  await tf.ready();
  const spec = JSON.parse(read("model.json"));
  const weights = read("weights.bin");
  const model = await tf.loadLayersModel(tf.io.fromMemory({
    modelTopology:spec.modelTopology, weightSpecs:spec.weightsManifest[0].weights,
    weightData:weights.buffer.slice(weights.byteOffset, weights.byteOffset+weights.byteLength)
  }));
  const cases = JSON.parse(read("golden-io.json"));
  const x = tf.tensor4d(Float32Array.from(cases.flatMap(c=>[...Buffer.from(c.gray,"base64")]), v=>v/255),
                        [cases.length,64,64,1]);
  const prediction = model.predict(x);
  const expected = cases.flatMap(c=>c.embedding);
  const err = Math.max(...Array.from(await prediction.data(), (v,i)=>Math.abs(v-expected[i])));
  console.log({backend:tf.getBackend(), params:model.countParams(), maxAbs:err});
  const one = x.slice([0,0,0,0],[1,64,64,1]);
  const run = () => tf.tidy(()=>{model.predict(one).dataSync()});
  run();
  const start = performance.now();
  for(let i=0;i<50;i++) run();
  console.log("ms/image", (performance.now()-start)/50);
  tf.dispose([one,x,prediction]);
  model.dispose();
  if (!(err < 1e-4 && expected.length===320 && prediction.size===320)) process.exitCode=1;
})().catch(e=>{console.error(e); process.exitCode=1});
