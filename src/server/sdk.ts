// Which program the Claude Agent SDK runs. Normally the one that ships with it; PIXEL_OFFICE_SDK_EXECUTABLE points it at
// another one (the tests use scripts/lib/fake-claude.mjs, which calls no model and spends nothing).
// A wrong path is passed on as it is: failing loudly beats falling back to the real model without saying so.
const executable = process.env.PIXEL_OFFICE_SDK_EXECUTABLE;
if (executable) console.warn(`[sdk] PIXEL_OFFICE_SDK_EXECUTABLE is set: Claude runs through ${executable}, not the SDK's own program.`);

// Spread into the options of every query().
export const sdkOptions: { pathToClaudeCodeExecutable?: string } = executable ? { pathToClaudeCodeExecutable: executable } : {};
