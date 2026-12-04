import {
  ComputeBudgetProgram,
  VersionedTransaction,
} from "@solana/web3.js";

export const MAX_WALLET_PRIORITY_FEE_LAMPORTS = 100_000n;

type V0MessageShape = {
  recentBlockhash: string;
  header: {
    numRequiredSignatures: number;
    numReadonlySignedAccounts: number;
    numReadonlyUnsignedAccounts: number;
  };
  staticAccountKeys: { toBase58(): string }[];
  compiledInstructions: {
    programIdIndex: number;
    accountKeyIndexes: Uint8Array;
    data: Uint8Array;
  }[];
  addressTableLookups: {
    accountKey: { toBase58(): string };
    writableIndexes: Uint8Array;
    readonlyIndexes: Uint8Array;
  }[];
};

function instructionsEqual(
  a: V0MessageShape["compiledInstructions"],
  b: V0MessageShape["compiledInstructions"],
) {
  return (
    a.length === b.length &&
    a.every((instruction, index) => {
      const other = b[index];
      return (
        instruction.programIdIndex === other.programIdIndex &&
        Buffer.from(instruction.accountKeyIndexes).equals(
          Buffer.from(other.accountKeyIndexes),
        ) &&
        Buffer.from(instruction.data).equals(Buffer.from(other.data))
      );
    })
  );
}

function sameLookups(a: V0MessageShape, b: V0MessageShape) {
  const encode = (message: V0MessageShape) =>
    message.addressTableLookups.map((lookup) => ({
      account: lookup.accountKey.toBase58(),
      writable: Array.from(lookup.writableIndexes),
      readonly: Array.from(lookup.readonlyIndexes),
    }));
  return JSON.stringify(encode(a)) === JSON.stringify(encode(b));
}

export function validateWalletModifiedTransaction(
  prepared: VersionedTransaction,
  returned: VersionedTransaction,
): {
  ok: boolean;
  reason?: string;
  priorityFeeLamports: bigint;
} {
  if (prepared.version !== 0 || returned.version !== 0)
    return {
      ok: false,
      reason: "The wallet changed the transaction version.",
      priorityFeeLamports: 0n,
    };
  const before = prepared.message as unknown as V0MessageShape;
  const after = returned.message as unknown as V0MessageShape;
  if (before.recentBlockhash !== after.recentBlockhash)
    return {
      ok: false,
      reason: "The wallet changed the transaction lifetime.",
      priorityFeeLamports: 0n,
    };
  if (
    JSON.stringify(before.header) !== JSON.stringify(after.header) ||
    JSON.stringify(before.staticAccountKeys.map((key) => key.toBase58())) !==
      JSON.stringify(after.staticAccountKeys.map((key) => key.toBase58())) ||
    !sameLookups(before, after)
  )
    return {
      ok: false,
      reason: "The wallet changed the signer permissions or account list.",
      priorityFeeLamports: 0n,
    };
  if (instructionsEqual(before.compiledInstructions, after.compiledInstructions))
    return { ok: true, priorityFeeLamports: 0n };

  const computeBudgetProgram = ComputeBudgetProgram.programId.toBase58();
  const addedFeeInstructions = after.compiledInstructions
    .map((instruction, index) => ({ instruction, index }))
    .filter(({ instruction }) => {
      const program = after.staticAccountKeys[
        instruction.programIdIndex
      ]?.toBase58();
      return (
        program === computeBudgetProgram &&
        instruction.data.length === 9 &&
        instruction.data[0] === 3
      );
    });
  if (
    addedFeeInstructions.length !== 1 ||
    after.compiledInstructions.length !== before.compiledInstructions.length + 1
  )
    return {
      ok: false,
      reason:
        "The wallet changed the instruction list. Only one capped Compute Budget priority-fee instruction can be added.",
      priorityFeeLamports: 0n,
    };

  const [{ instruction: feeInstruction, index }] = addedFeeInstructions;
  const remaining = after.compiledInstructions.filter((_, i) => i !== index);
  if (!instructionsEqual(before.compiledInstructions, remaining))
    return {
      ok: false,
      reason:
        "The wallet changed the prepared instructions in addition to adding a priority fee.",
      priorityFeeLamports: 0n,
    };

  const limitInstructions = before.compiledInstructions.filter((instruction) => {
    const program = before.staticAccountKeys[
      instruction.programIdIndex
    ]?.toBase58();
    return (
      program === computeBudgetProgram &&
      instruction.data.length === 5 &&
      instruction.data[0] === 2
    );
  });
  const existingPriceInstructions = before.compiledInstructions.filter(
    (instruction) => {
      const program = before.staticAccountKeys[
        instruction.programIdIndex
      ]?.toBase58();
      return program === computeBudgetProgram && instruction.data[0] === 3;
    },
  );
  if (limitInstructions.length !== 1 || existingPriceInstructions.length)
    return {
      ok: false,
      reason: "The prepared transaction has an unexpected compute budget.",
      priorityFeeLamports: 0n,
    };

  const computeLimit = BigInt(
    Buffer.from(limitInstructions[0].data).readUInt32LE(1),
  );
  const microLamportsPerUnit = Buffer.from(feeInstruction.data).readBigUInt64LE(
    1,
  );
  const priorityFeeLamports =
    (computeLimit * microLamportsPerUnit + 999_999n) / 1_000_000n;
  if (priorityFeeLamports > MAX_WALLET_PRIORITY_FEE_LAMPORTS)
    return {
      ok: false,
      reason: "The wallet-added priority fee exceeds Sophia’s 0.0001 SOL limit.",
      priorityFeeLamports,
    };
  return { ok: true, priorityFeeLamports };
}
