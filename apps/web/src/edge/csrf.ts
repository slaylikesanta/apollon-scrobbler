/**
 * SvelteKit refuses form POSTs whose Origin is not the site's, before `hooks.server.ts` runs. OAuth clients
 * (claude.ai) call the relayed token endpoint server to server, as a form without any Origin (RFC 6749 §4.1.3
 * and §6), so that check would cut every MCP connection when its access token expires.
 *
 * "*" is how Kit turns the check off; listing origins would not do, a request without Origin never matches.
 * Nothing here relies on it: the front has no form actions, and Better Auth checks the Origin of requests
 * with cookies itself. Adding a form action means bringing an Origin check back for it.
 */
export const csrf = { trustedOrigins: ["*"] };
