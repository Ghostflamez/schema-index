param([string]$Destination=(Join-Path $PSScriptRoot '..\..\web\vendor'),[switch]$TensorFlowOnly)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
function Save-VendorFile([string]$Path,[string]$Url) {
    $target=Join-Path $Destination $Path
    New-Item -ItemType Directory -Force -Path (Split-Path $target) | Out-Null
    Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $target
}
$cdn='https://cdn.jsdelivr.net/'
Save-VendorFile 'tf.es2017.min.js' ($cdn+'npm/@tensorflow/tfjs@4.22.0/dist/tf.es2017.min.js')
if ($TensorFlowOnly) { return }
foreach ($path in @('npm/tesseract.js@6.0.1/dist/tesseract.min.js','npm/tesseract.js@6.0.1/dist/worker.min.js',
    'npm/tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js','gh/tesseract-ocr/tessdata_fast@4.1.0/eng.traineddata',
    'gh/tesseract-ocr/tessdata_fast@4.1.0/chi_sim.traineddata')) {
    Save-VendorFile $path ($cdn+$path)
}
$css=''
foreach ($family in @('archivo','inter','jetbrains-mono')) {
    $name=(Get-Culture).TextInfo.ToTitleCase($family.Replace('-',' ')).Replace('Jetbrains','JetBrains')
    $font="$family-latin-wght-normal.woff2"
    Save-VendorFile $font ($cdn+"npm/@fontsource-variable/$family@5/files/$font")
    $css+="@font-face{font-family:'$name';src:url('./$font') format('woff2');font-weight:100 900;font-display:swap;}`n"
}
Set-Content -Path (Join-Path $Destination 'fonts.css') -Value $css -Encoding ASCII
