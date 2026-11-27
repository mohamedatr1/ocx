param(
  [string]$Output = "docs/voice/corpus",
  [string]$Voice = ""
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$samples = @(
  @{ id = "en-clean"; language = "en"; category = "clean"; text = "Hello World. This is a local transcription test for OCX." },
  @{ id = "fr-clean"; language = "fr"; category = "clean"; text = "Bonjour, ceci est un test de transcription locale pour OCX. Il fonctionne sans Internet." },
  @{ id = "en-technical"; language = "en"; category = "technical"; text = "Open the file src/auth/login.ts and call validateUser before running git checkout." },
  @{ id = "fr-technical"; language = "fr"; category = "technical"; text = "Ouvre le fichier src/auth/login.ts et appelle validateUser avant de lancer git checkout." },
  @{ id = "fr-mixed"; language = "fr"; category = "mixed"; text = "Ouvre le fichier src/auth/login.ts, puis lance npm install et git checkout." }
)
New-Item -ItemType Directory -Force -Path $Output | Out-Null
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  if ($Voice) { $synth.SelectVoice($Voice) }
  $manifest = @()
  foreach ($sample in $samples) {
    $file = Join-Path $Output ($sample.id + ".wav")
    $synth.SetOutputToWaveFile((Resolve-Path $Output).Path + "\\" + $sample.id + ".wav")
    $synth.Speak($sample.text)
    $synth.SetOutputToNull()
    $manifest += @{ id = $sample.id; language = $sample.language; category = $sample.category; text = $sample.text; audio = $sample.id + ".wav" }
  }
  $manifest | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $Output "manifest.json")
  Write-Output ("wrote " + $manifest.Count + " samples to " + $Output)
} finally {
  $synth.Dispose()
}
