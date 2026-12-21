// Copyright (c) 2026 T3 Tools Inc. MIT. See THIRD_PARTY_NOTICES.md.
function finiteNonNegativeInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : undefined;
}
/** Per-model totals from the SDK's `modelUsage`, which grows for the life of one CLI process. */
export type ClaudeModelLedger = ReadonlyMap<
  string,
  { readonly input: number; readonly output: number }
>;
/** Unknown when absent or empty: a process that did model work never reports an empty ledger. */
export function claudeModelLedger(
  modelUsage: unknown,
): ClaudeModelLedger | undefined {
  if (typeof modelUsage !== "object" || modelUsage === null) return undefined;
  if (Object.keys(modelUsage).length === 0) return undefined;
  const ledger = new Map<
    string,
    { readonly input: number; readonly output: number }
  >();
  for (const [model, entry] of Object.entries(
    modelUsage as Record<string, unknown>,
  )) {
    const fields = (entry ?? {}) as Record<string, unknown>;
    const input = finiteNonNegativeInteger(fields.inputTokens);
    const output = finiteNonNegativeInteger(fields.outputTokens);
    if (input === undefined || output === undefined) return undefined;
    const cacheRead =
      finiteNonNegativeInteger(fields.cacheReadInputTokens) ?? 0;
    const cacheWrite =
      finiteNonNegativeInteger(fields.cacheCreationInputTokens) ?? 0;
    ledger.set(model, { input: input + cacheRead + cacheWrite, output });
  }
  return ledger;
}
