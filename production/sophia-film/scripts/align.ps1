$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path 'out/alignment' | Out-Null
foreach ($story in @('src/full-story.json','src/pitch-story.json')) {
  $scenes = Get-Content -LiteralPath $story -Encoding UTF8 -Raw | ConvertFrom-Json
  foreach ($scene in $scenes) {
    $id = if ($scene.audio) { $scene.audio } else { $scene.id }
    $target = 'out/alignment/' + $id + '.json'
    if (Test-Path -LiteralPath $target) { continue }
    $result = & elevenlabs forced-alignment create --file ('public/audio/' + $id + '.mp3') --text $scene.text --no-retry --format json
    if ($LASTEXITCODE -ne 0) { throw ('Alignment failed: ' + $id) }
    [System.IO.File]::WriteAllText((Join-Path (Get-Location) $target), ($result -join "`n"), [System.Text.UTF8Encoding]::new($false))
    Write-Output ('Aligned ' + $id)
  }
}
