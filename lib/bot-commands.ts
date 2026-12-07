/**
 * The commands Sophia's Telegram and Discord bots offer. Shared by the full platform activation
 * script and the commands-only registration, so both always publish the same list.
 */
export const TELEGRAM_COMMANDS = [
  ["start", "Open Sophia"],
  ["bet", "Start a USDC bet with this chat: /bet Question? | 2d"],
  ["create", "Create a market"],
  ["import", "Import a Polymarket URL"],
  ["room", "Open your latest market"],
  ["leaderboard", "View forecasting records"],
  ["challenge", "Explore group battles"],
  ["link", "Verify your account with a link code"],
  ["connect", "Verify an administrator-approved group connection"],
  ["help", "How to use Sophia"],
].map(([command, description]) => ({ command, description }));

const codeOption = {
  type: 3,
  name: "code",
  description: "The unexpired verification code from Sophia",
  required: true,
  min_length: 48,
  max_length: 48,
};

/** Discord's single `/prediction` command with its subcommands. */
export const DISCORD_PREDICTION_COMMAND = {
  name: "prediction",
  description: "Sophia · Bets and connected prediction markets",
  type: 1,
  integration_types: [0, 1],
  contexts: [0, 1, 2],
  options: [
    {
      type: 1,
      name: "bet",
      description: "Start a USDC bet with this channel",
      options: [
        {
          type: 3,
          name: "question",
          description: "What are you betting on? For example: Will Arsenal win on Saturday?",
          required: true,
          min_length: 8,
          max_length: 160,
        },
        {
          type: 3,
          name: "closes_in",
          description: "How long the bet runs: 6h, 2d or 1w (default 1 day, up to 7 days)",
          required: false,
          max_length: 12,
        },
      ],
    },
    { type: 1, name: "create", description: "Create a market" },
    { type: 1, name: "import", description: "Import a source market" },
    { type: 1, name: "room", description: "Open Sophia" },
    { type: 1, name: "leaderboard", description: "View forecasting records" },
    { type: 1, name: "challenge", description: "Explore group battles" },
    { type: 1, name: "link", description: "Verify your Sophia account", options: [codeOption] },
    { type: 1, name: "connect", description: "Connect an administrator-approved group", options: [codeOption] },
  ],
};
