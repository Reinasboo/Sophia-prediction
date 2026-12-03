const assert=require('node:assert/strict');
const {PmAmmClient}=require('@pm-amm/sdk');
const {PublicKey,Connection}=require('@solana/web3.js');
const client=PmAmmClient.readOnly(new Connection('https://api.devnet.solana.com'),new PublicKey('GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y'),new PublicKey('3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ'));
for(const key of ['createVault','vaultCommit','launchVaultMarket','swap','resolveMarket','claimWinnings','claimCommitter','refundCommit'])assert.equal(typeof client.send[key],'function',key);
assert.equal(client.marketPda(123).toBase58().length>30,true);
console.log('PREDICT 0.2.0 CJS adapter and all used SDK methods verified. No network writes performed.');
