import { NextResponse } from "next/server";
import { z } from "zod";
import { createSchema } from "@/lib/services";
import { prepareTransactionSchema } from "@/lib/transaction-builder";
import { agentActionSchema } from "@/lib/agent-api";
import { siteOrigin } from "@/lib/site-metadata";
import {
  relationshipSchema,
  relationshipReviewSchema,
} from "@/lib/relationships";
export const runtime = "nodejs";
const jsonBody = (schema: unknown) => ({
  required: true,
  content: { "application/json": { schema } },
});
const response = {
  "200": { description: "Successful versioned JSON response" },
  "400": { description: "Invalid request or transaction policy rejection" },
  "401": {
    description: "Missing, expired, revoked or insufficiently scoped API key",
  },
  "429": { description: "Rate limit exceeded" },
};
const operation = (
  operationId: string,
  scope: string,
  description: string,
  schema?: unknown,
) => ({
  operationId,
  description: `${description} Required permission: ${scope}.`,
  security: [{ bearerAuth: [] }],
  responses: response,
  ...(schema ? { requestBody: jsonBody(schema) } : {}),
});
export async function GET() {
  return NextResponse.json(
    {
      openapi: "3.1.0",
      info: {
        title: "Sophia Agent API",
        version: "1.1.0",
        description:
          "USDC prediction markets on Solana devnet. Sophia prepares and tracks exact transactions; verified external wallets sign. API keys cannot sign or move funds by themselves.",
      },
      servers: [{ url: siteOrigin().origin + "/api/v1" }],
      security: [{ bearerAuth: [] }],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "sophia_<64 hex characters>",
          },
        },
        schemas: {
          Relationship: z.toJSONSchema(relationshipSchema, {
            unrepresentable: "any",
          }),
          RelationshipReview: z.toJSONSchema(relationshipReviewSchema, {
            unrepresentable: "any",
          }),
          Arena: z.toJSONSchema(createSchema, { unrepresentable: "any" }),
          PrepareTransaction: z.toJSONSchema(prepareTransactionSchema, {
            unrepresentable: "any",
          }),
          AgentAction: z.toJSONSchema(agentActionSchema, {
            unrepresentable: "any",
          }),
        },
      },
      paths: {
        "/arenas": {
          get: {
            ...operation(
              "listArenas",
              "arenas:read",
              "List visible markets and your own private/draft arenas.",
            ),
            parameters: [
              {
                name: "limit",
                in: "query",
                schema: { type: "integer", minimum: 1, maximum: 100 },
              },
              {
                name: "offset",
                in: "query",
                schema: { type: "integer", minimum: 0 },
              },
            ],
          },
          post: {
            ...operation(
              "createArena",
              "arenas:write",
              "Save a USDC question and rules. This does not fund or launch a market.",
              { $ref: "#/components/schemas/Arena" },
            ),
            responses: {
              ...response,
              "201": { description: "Created USDC arena" },
            },
          },
        },
        "/arenas/{id}": {
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          get: operation(
            "getArena",
            "arenas:read",
            "Read an arena with the same membership and sealed-reasoning boundaries as the web product.",
          ),
        },
        "/arenas/{id}/actions": {
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          post: operation(
            "actOnArena",
            "arenas:write, forecasts:write or evidence:write according to action",
            "Join/reveal, submit a previously verified USDC commitment, update a view, or contribute evidence. Wallet preparation is recommended for funded forecasts.",
            { $ref: "#/components/schemas/AgentAction" },
          ),
        },
        "/me": {
          get: operation(
            "getProfile",
            "profile:read",
            "Read your profile and separate accuracy statistics. No internal balance exists.",
          ),
        },
        "/transactions": {
          get: operation(
            "listTransactions",
            "transactions:read",
            "Read your latest 100 transaction intents. Signed bytes and private reasoning are excluded.",
          ),
          post: operation(
            "transactionCommand",
            "transactions:prepare for prepare/cancel; transactions:submit for submit; transactions:read for reconcile",
            "Prepare an unsigned v0 transaction, submit external-wallet signed bytes, reconcile RPC status and finish saving, or cancel an unsigned request. Commit preparations additionally require forecasts:write. Preparation is idempotent by idempotencyKey; a changed request must use a new key. Reconciliation never sends funds.",
            {
              oneOf: [
                {
                  type: "object",
                  required: ["action", "data"],
                  properties: {
                    action: { const: "prepare" },
                    data: { $ref: "#/components/schemas/PrepareTransaction" },
                  },
                },
                {
                  type: "object",
                  required: ["action", "id", "signedTransaction"],
                  properties: {
                    action: { const: "submit" },
                    id: { type: "string", format: "uuid" },
                    signedTransaction: {
                      type: "string",
                      description:
                        "Base64 canonical Solana v0 transaction signed by the profile’s verified wallet. Message must match the prepared intent exactly.",
                    },
                  },
                },
                {
                  type: "object",
                  required: ["action", "id"],
                  properties: {
                    action: { enum: ["reconcile", "cancel"] },
                    id: { type: "string", format: "uuid" },
                  },
                },
              ],
            },
          ),
        },
        "/transactions/{id}": {
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string", format: "uuid" },
            },
          ],
          get: operation(
            "getTransaction",
            "transactions:read",
            "Read one owner-bound transaction and its Explorer signature.",
          ),
        },
      },
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
