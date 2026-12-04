import fs from 'node:fs';
const full=JSON.parse(fs.readFileSync('src/full-story.json'));
const text={
opening:'One headline creates many futures. A policy changes. Governments respond. Assets move. Sophia connects the questions that follow.',
reveal:'Sophia is a connected prediction market on Solana. The event becomes your workspace, bringing the whole thesis into view.',
dimensions:'Four dimensions: events, actions, consequences, and combinations. Each market keeps independent rules, deadlines, USDC collateral, and settlement.',
import:'Import a Polymarket question or create your own. Define the outcomes, publish publicly, or invite a private group.',
conviction:'Record your answer, confidence, and reasoning. Choose open forecasts or a sealed group reveal. Mindshift updates preserve your original call.',
path:'Explore catalysts and alternative paths. Connect markets with evidence, conditions, confidence, and a clear reason the relationship could fail.',
evidence:'Discuss supporting and conflicting evidence. Request cited research. Use Oracle challenges to compare forecasts against a recorded market reference.',
desk:'Map connected-wallet exposure. Plan multi-market strategies. Track catalysts and event updates. Every strategy leg receives its own quote, approval, and receipt.',
aftermath:'Predict what follows the result. Sophia rounds give the price reaction its own observation window, reference, pool, and outcome.',
competition:'Groups compete through battles, seasons, and leagues. Reputation reflects forecasting accuracy, with the sample behind every score.',
telegram:'Telegram brings Sophia into the conversation. Share a market, use the bot, and open the Mini App in your group.',
discord:'In Discord, launch the Activity and return to the same event workspace. Profiles, markets, and evidence stay connected.',
agents:'Scoped APIs give agents access to the same workflows. People retain wallet approval. Transaction history supports verification and recovery.',
solana:'PREDICT’s outcome-token AMM powers independent USDC markets. Sophia checks signed messages and confirmed receipts, connecting the thesis to Solana infrastructure.',
closing:'Connect the evidence. Understand your exposure. Keep your conviction on record. Sophia. One event. Multiple connected markets.'};
fs.writeFileSync('src/pitch-story.json',JSON.stringify(full.map(s=>({...s,text:text[s.id],audio:'pitch-'+s.id,duration:Math.round(s.duration*.64*30)/30})),null,2));
fs.writeFileSync('scripts/narrate-pitch.ps1',`$ErrorActionPreference = 'Stop'\n$scenes = Get-Content src/pitch-story.json -Raw | ConvertFrom-Json\nforeach ($scene in $scenes) {\n $target = 'public/audio/' + $scene.audio + '.mp3'\n if (Test-Path -LiteralPath $target) { continue }\n & elevenlabs text-to-speech convert --voice-id JBFqnCBsd6RMkjVDRZzb --model-id eleven_multilingual_v2 --voice-settings.stability 0.54 --voice-settings.similarity-boost 0.75 --voice-settings.speed 1.03 --text $scene.text --output $target --no-retry\n if ($LASTEXITCODE -ne 0) { throw ('Narration failed: ' + $scene.id) }\n Write-Output ('Narrated pitch ' + $scene.id)\n}\n`);
