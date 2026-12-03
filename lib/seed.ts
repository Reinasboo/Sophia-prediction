import type { State, Arena } from "./domain";
export function seed(): State {
  const now = Date.now();
  const iso = (hours: number) => new Date(now + hours * 3600000).toISOString();
  const profiles = [
    "Maya Chen",
    "Alex Rivera",
    "Sam Okafor",
    "Daniel Kim",
    "Jo Ellis",
    "Chris Park",
    "Nora Wells",
    "Leo Martin",
  ].map((name, i) => ({
    id: `sample-${i}`,
    name,
    bio: "Illustrative community profile",
    points: 1000 + i * 150,
    joined: iso(-200),
    sample: true,
  }));
  const specs = [
    [
      "btc-150",
      "Will Bitcoin reach $150,000 before 2027?",
      "Crypto",
      "The last stretch of the cycle. Your circle has a thesis. Does the rest of the world agree?",
      "The Contrarians",
      72,
      61,
      "bitcoin",
      "LIVE",
      680,
    ],
    [
      "sol-300",
      "Will Solana close above $300 this month?",
      "Crypto",
      "A new price discovery chapter for SOL. Make your call before the crowd.",
      "Solana Collective",
      81,
      67,
      "solana",
      "COMMITMENT_OPEN",
      240,
    ],
    [
      "arsenal",
      "Will Arsenal win the Premier League?",
      "Sports",
      "A season of fine margins. Back your football knowledge with a forecast.",
      "The North Bank",
      64,
      48,
      "stadium",
      "LIVE",
      2400,
    ],
    [
      "fed-cut",
      "Will the Fed cut rates at its next meeting?",
      "Economics",
      "The next policy decision could change the path for risk assets.",
      "Macro Minds",
      58,
      73,
      "architecture",
      "LIVE",
      48,
    ],
    [
      "ai-model",
      "Will an open-source model lead the next AI benchmark?",
      "Technology",
      "Open weights versus closed labs. Which direction is the frontier moving?",
      "Future Tense",
      43,
      36,
      "ai",
      "COMMITMENT_OPEN",
      168,
    ],
    [
      "eth-reaction",
      "Ethereum upgrade: what happens next?",
      "Crypto",
      "The event resolved YES. Now forecast ETH’s next move in a separate Sophia round.",
      "The Contrarians",
      76,
      69,
      "ethereum",
      "SOPHIA_OPEN",
      -1,
    ],
    [
      "fifa",
      "Who wins our Friday FIFA final: Alex or Sam?",
      "Gaming",
      "One final. Two friends. A private room to settle the group chat debate.",
      "Friday Club",
      62,
      55,
      "gaming",
      "COMMITMENT_OPEN",
      28,
    ],
    [
      "btc-close",
      "Did Bitcoin close above the reference threshold?",
      "Crypto",
      "An illustrative completed arena showing event and consequence scores separately.",
      "Macro Minds",
      72,
      61,
      "bitcoin",
      "COMPLETED",
      -24,
    ],
  ] as const;
  const arenas: Arena[] = specs.map(
    (
      [
        id,
        title,
        category,
        description,
        group,
        share,
        crowd,
        image,
        stage,
        hours,
      ],
      i,
    ) => ({
      id,
      title,
      category,
      description,
      group,
      source: id === "fifa" ? "private" : "original",
      creatorId: "sample-0",
      visibility: id === "fifa" ? "private" : "public",
      invite: `sample-invite-${id}`,
      stage,
      deadline: iso(hours),
      commitDeadline: iso(
        stage === "COMMITMENT_OPEN" ? Math.min(hours, 4) : -12,
      ),
      minimum: 3,
      asset: id === "eth-reaction" ? "ETH" : "BTC",
      window: 900,
      yesCondition:
        "The stated condition is met by the published deadline, according to the resolution source.",
      noCondition:
        "The stated condition is not met by the published deadline. Invalid or unavailable evidence voids the round.",
      resolutionSource:
        id === "arsenal"
          ? "Official Premier League final standings"
          : id === "fed-cut"
            ? "Federal Reserve official policy statement"
            : id === "fifa"
              ? "Tournament final match record"
              : "Published event source (illustrative template)",
      created: iso(-48),
      members: profiles.slice(0, 5 + (i % 4)).map((p) => p.id),
      snapshot:
        stage !== "COMMITMENT_OPEN"
          ? {
              yes: share * 10,
              no: (100 - share) * 10,
              share,
              participants: 5 + (i % 4),
              at: iso(-12),
            }
          : undefined,
      crowd,
      volume: "Illustrative reference",
      crowdAt: iso(-1),
      sample: true,
      image,
      evidence: [
        {
          id: `ev-${i}`,
          userId: "sample-0",
          side: "YES",
          title: "The strongest case for the thesis",
          url: "",
          body: "Watch the underlying catalysts, not just the headline. This is an illustrative argument: add a sourced thesis of your own.",
          created: iso(-4),
          votes: ["sample-1", "sample-2"],
          challenged: [],
        },
        {
          id: `ev-no-${i}`,
          userId: "sample-2",
          side: "NO",
          title: "What the consensus might be missing",
          url: "",
          body: "The outcome may already be priced in. A correct event forecast and a correct consequence forecast are different skills.",
          created: iso(-3),
          votes: ["sample-3"],
          challenged: [],
        },
      ],
      path: [
        {
          id: `path-${i}-1`,
          userId: "sample-0",
          title: "Institutional demand accelerates",
          confidence: 78,
          kind: "catalyst",
          votes: ["sample-1"],
        },
        {
          id: `path-${i}-2`,
          userId: "sample-1",
          title: "Macro conditions become more favourable",
          confidence: 62,
          kind: "catalyst",
          votes: [],
          parentId: `path-${i}-1`,
        },
        {
          id: `path-${i}-3`,
          userId: "sample-2",
          title: "Risk-off sentiment breaks the thesis",
          confidence: 35,
          kind: "alternative",
          votes: [],
          parentId: `path-${i}-1`,
        },
        {
          id: `path-${i}-4`,
          userId: "sample-0",
          title: "Related assets outperform after resolution",
          confidence: 68,
          kind: "consequence",
          votes: [],
          parentId: `path-${i}-2`,
        },
      ],
      transactions: [],
      disputes: [],
    }),
  );
  const completed = arenas.find((a) => a.id === "btc-close")!;
  completed.resolution = {
    side: "YES",
    url: "",
    reason:
      "Illustrative resolved event. No blockchain transaction or live source is implied.",
    at: iso(-23),
    by: "sample-0",
  };
  const obs = {
    asset: "BTC",
    feedId: "illustrative",
    price: "10000000",
    expo: -2,
    conf: "100",
    publishTime: Math.floor((now - 23 * 3600000) / 1000),
    retrievedAt: Math.floor(now / 1000),
  };
  completed.sophia = {
    asset: "BTC",
    window: 900,
    deadline: iso(-22),
    referenceTime: obs.publishTime,
    reference: obs,
    ending: { ...obs, price: "10124000", publishTime: obs.publishTime + 900 },
    predictions: profiles.map((p, i) => ({
      userId: p.id,
      side: i % 3 ? "UP" : "DOWN",
      created: iso(-23),
    })),
    result: "UP",
    status: "SETTLED",
  };
  const eth = arenas.find((a) => a.id === "eth-reaction")!;
  eth.resolution = {
    side: "YES",
    url: "",
    reason: "Illustrative event resolution for exploring the second round.",
    at: iso(-0.1),
    by: "sample-0",
  };
  eth.sophia = {
    asset: "ETH",
    window: 900,
    deadline: iso(0.15),
    referenceTime: Math.floor(now / 1000),
    predictions: [],
    status: "OPEN",
  };
  const predictions = arenas
    .filter((a) => a.snapshot)
    .flatMap((a) =>
      profiles.slice(0, a.members.length).map((p, i) => ({
        id: `prediction-${a.id}-${i}`,
        userId: p.id,
        arenaId: a.id,
        hash: "sample-record",
        sealed: "",
        created: iso(-24),
        revealed: {
          side: (i % 3 ? "YES" : "NO") as "YES" | "NO",
          confidence: 60 + i * 4,
          reason: "Illustrative original conviction.",
          salt: "sample",
        },
        updates: [],
        stake: 100,
      })),
    );
  return {
    profiles,
    arenas,
    predictions,
    groups: [
      {
        id: "contrarians",
        name: "The Contrarians",
        description: "Independent minds. Shared conviction.",
        members: profiles.slice(0, 6).map((p) => p.id),
        invite: "contrarians-demo",
      },
      {
        id: "macro",
        name: "Macro Minds",
        description: "Reading the world, one catalyst at a time.",
        members: profiles.slice(3).map((p) => p.id),
        invite: "macro-demo",
      },
    ],
    battles: [
      {
        id: "battle-demo",
        groupA: "contrarians",
        groupB: "macro",
        arenaId: "btc-150",
        status: "ACCEPTED",
        createdBy: "sample-0",
      },
    ],
    activity: arenas.slice(0, 6).map((a, i) => ({
      id: `activity-${i}`,
      userId: `sample-${i}`,
      arenaId: a.id,
      text: [
        "opened a conviction room",
        "added a new catalyst to the Path",
        "challenged the group consensus",
        "shared a counter-thesis",
        "sealed an independent prediction",
        "opened a Sophia consequence round",
      ][i],
      type: ["arena", "path", "challenge", "evidence", "prediction", "sophia"][
        i
      ],
      created: iso(-i * 0.4),
    })),
    templates: [],
    leagues: [],
  };
}
