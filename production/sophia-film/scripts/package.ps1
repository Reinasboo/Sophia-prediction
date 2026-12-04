$ErrorActionPreference = 'Stop'
$source = (Get-Location).Path
$stage = Join-Path $source 'out/project-source'
New-Item -ItemType Directory -Force -Path $stage | Out-Null
foreach ($directory in @('src','scripts','public')) {
  Copy-Item -LiteralPath (Join-Path $source $directory) -Destination $stage -Recurse -Force
}
$extra = Join-Path $stage 'public/audio/score-original.wav'
if (Test-Path -LiteralPath $extra) { Remove-Item -LiteralPath $extra }
foreach ($file in @('package.json','package-lock.json','README.md','PRODUCTION-BOOK.md','STORYBOARD.md','FEATURE-COVERAGE.md','narration.md','audio-timing.json','evidence.json','capture-notes.json')) {
  if (Test-Path -LiteralPath (Join-Path $source $file)) { Copy-Item -LiteralPath (Join-Path $source $file) -Destination $stage -Force }
}
foreach ($file in @('sophia-full.srt','sophia-pitch.srt','QA.json')) {
  $item = Join-Path $source ('out/' + $file)
  if (Test-Path -LiteralPath $item) { Copy-Item -LiteralPath $item -Destination $stage -Force }
}
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $source 'out/Sophia-film-project.zip') -Force
Write-Output 'Packaged editable source and original production assets.'
