// Tiny deterministic TF.js Layers model: 8×8 block averages and an identity projection.
export function smallModel() {
  const dense=new Float32Array(64*64);
  for(let i=0;i<64;i++) dense[i*65]=1;
  const layers=[
    {class_name:'AveragePooling2D',config:{name:'pool',batch_input_shape:[null,64,64,1],dtype:'float32',
      pool_size:[8,8],strides:[8,8],padding:'valid',data_format:'channels_last'}},
    {class_name:'Flatten',config:{name:'flatten'}},
    {class_name:'Dense',config:{name:'embedding',units:64,use_bias:false,activation:'linear',
      kernel_initializer:{class_name:'Zeros',config:{}}}}
  ];
  const topology={format:'layers-model',generatedBy:'SCHEMA//INDEX mock',
    modelTopology:{class_name:'Sequential',config:{name:'test',layers}},
    weightsManifest:[{paths:['weights.bin'],weights:[{name:'embedding/kernel',shape:[64,64],dtype:'float32'}]}]};
  const rows=[
    {key:'Overdrive',en:'Overdrive',scope:'implant/Leg',shape:'wide',count:1},
    {key:'Turbo Generator',en:'Turbo Generator',scope:'weapon_mod/generator',shape:'square',count:1}
  ];
  const vectors=Float32Array.from({length:128},(_,i)=>i<64?1/8:(i%2?1/Math.sqrt(32):0));
  return new Map([['model.json',Buffer.from(JSON.stringify(topology))],['weights.bin',Buffer.from(dense.buffer)],
    ['gallery.json',Buffer.from(JSON.stringify(rows))],['gallery.bin',Buffer.from(vectors.buffer)]]);
}
