// Keep the runtime URLs and the release inventory in sync. The CDN digests
// also let a cloud-only checkout migrate caches without a local vendor tree.
export const cdn='https://cdn.jsdelivr.net/';
export const tfURL=cdn+'npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js';
const js='npm/tesseract.js@6.0.1/dist/';
export const fast='gh/tesseract-ocr/tessdata_fast@4.1.0/';
const ocr=[
  [js+'tesseract.min.js','10fff78484067759'],
  [js+'worker.min.js','38645599043239c0'],
  ['npm/tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js','775a35df6f2ae100'],
  [fast+'chi_sim.traineddata','a5fcb6f0db1e1d6d'],
  [fast+'eng.traineddata','7d4322bd2a774972']
];
export const ocrFiles=ocr.map(([file])=>file);
export const cdnHashes=Object.fromEntries([[tfURL,'a1f9e32fd9b373cf'],...ocr.map(([file,hash])=>[cdn+file,hash])]);
