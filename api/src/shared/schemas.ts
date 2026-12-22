// valibot schemas for every JSON payload the API parses. Imported by the api lib and mcp modules only:
// contract.ts and outreach.ts are bundled by the app, which has no valibot, so they must never import this file.
// Each schema checks shape; field rules stay with the hand validators in contract.ts and outreach.ts.
import * as v from 'valibot';

const isPlainObject = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);

/** A JSON object: not null, not an array. */
const plainObject = v.custom<Record<string, unknown>>(isPlainObject);

/** Signed challenge token payload (the base64url JSON half of a token). */
export const challengeTokenPayloadSchema = v.object({
  v: v.literal(1),
  n: v.string(),
  iat: v.pipe(v.number(), v.finite()),
  h: v.string(),
});

/**
 * Outreach request body. Body-level strictness is intentionally absent: validateLead/validateActivity answer a
 * non-object body with their own pinned 400 field errors, so rejecting here would change those responses.
 */
export const outreachRequestBodySchema = v.unknown();

/** Outreach import body: an object whose `leads` is an array; rows are validated one by one later. */
export const outreachImportBodySchema = v.pipe(plainObject, v.object({ leads: v.array(v.unknown()) }));

/** Static Web Apps client principal: only `userRoles` must be an array; other fields are read leniently. */
export const clientPrincipalSchema = v.object({
  identityProvider: v.optional(v.unknown()),
  userId: v.optional(v.unknown()),
  userDetails: v.optional(v.unknown()),
  userRoles: v.array(v.unknown()),
});

/** Contact form body sent as JSON: any JSON object. */
export const contactFormBodySchema = plainObject;

/** Stored OAuth record `data`: only a numeric `expiresAt` is required; the rest are read leniently. */
export const storedAuthRecordSchema = v.object({
  userId: v.optional(v.unknown()),
  clientId: v.optional(v.unknown()),
  redirectUri: v.optional(v.unknown()),
  resource: v.optional(v.unknown()),
  scope: v.optional(v.unknown()),
  expiresAt: v.number(),
  codeChallenge: v.optional(v.unknown()),
  state: v.optional(v.unknown()),
});

/** OAuth dynamic client registration body: a JSON object; the route checks each field it uses. */
export const oauthRegisterBodySchema = v.pipe(
  plainObject,
  v.object({
    redirect_uris: v.optional(v.unknown()),
    token_endpoint_auth_method: v.optional(v.unknown()),
    client_name: v.optional(v.unknown()),
  }),
);

/** OAuth token/consent body sent as JSON: a JSON object; only string values are kept. */
export const oauthFormBodySchema = v.pipe(
  plainObject,
  v.transform((o) => Object.fromEntries(Object.entries(o).filter((e): e is [string, string] => typeof e[1] === 'string'))),
);

/**
 * MCP JSON-RPC body: one message or a batch. Body-level strictness is intentionally absent: a bad message inside
 * a batch must answer -32600 for that message only, so each message is checked by rpcMessageSchema instead.
 */
export const rpcBodySchema = v.unknown();
export type RpcBody = v.InferOutput<typeof rpcBodySchema>;

/** One JSON-RPC 2.0 message; id, method and params are checked by the handler as before. */
export const rpcMessageSchema = v.pipe(
  plainObject,
  v.object({
    jsonrpc: v.literal('2.0'),
    id: v.optional(v.unknown()),
    method: v.optional(v.unknown()),
    params: v.optional(v.unknown()),
  }),
);
