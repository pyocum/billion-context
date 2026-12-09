// pyocum fork: hardened build. This process never talks to the maintainer's
// update/announcement/registry services, whatever code path asks. Model
// traffic to the configured upstreams is untouched.

/** Hosts that carry the self-update, advisory, announcement, blog/changelog
 *  and models.dev catalog fetches. Matched as host or any subdomain. */
export const BLOCKED_EGRESS_HOSTS = [
    "registry.npmjs.org",
    "registry.npmmirror.com",
    "raw.githubusercontent.com",
    "api.github.com",
    "github.com",
    "models.dev",
];

export function isBlockedEgressUrl(input: string): boolean {
    let host: string;
    try {
        host = new URL(input).hostname.toLowerCase();
    } catch {
        return false;
    }
    return BLOCKED_EGRESS_HOSTS.some((h) => host === h || host.endsWith("." + h));
}

let installed = false;

/** Wrap globalThis.fetch once so every fetch( call in this process refuses the blocked hosts. */
export function installEgressGuard(): void {
    if (installed) return;
    installed = true;
    const real = globalThis.fetch;
    globalThis.fetch = ((input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (isBlockedEgressUrl(url)) {
            return Promise.reject(new Error(`egress blocked by the hardened fork: ${new URL(url).hostname}`));
        }
        return real(input, init);
    }) as typeof fetch;
}
