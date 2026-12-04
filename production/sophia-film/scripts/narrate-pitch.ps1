$ErrorActionPreference = 'Stop'
$scenes = Get-Content src/pitch-story.json -Raw | ConvertFrom-Json
foreach ($scene in $scenes) {
 $target = 'public/audio/' + $scene.audio + '.mp3'
 if (Test-Path -LiteralPath $target) { continue }
 & elevenlabs text-to-speech convert --voice-id JBFqnCBsd6RMkjVDRZzb --model-id eleven_multilingual_v2 --voice-settings.stability 0.54 --voice-settings.similarity-boost 0.75 --voice-settings.speed 1.03 --text $scene.text --output $target --no-retry
 if ($LASTEXITCODE -ne 0) { throw ('Narration failed: ' + $scene.id) }
 Write-Output ('Narrated pitch ' + $scene.id)
}
