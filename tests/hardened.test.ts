// pyocum fork: the hardened defaults and the egress guard stay in force.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFileSync } from "node:fs";
import { loadOptions } from "../src/config.ts";
import { autoModeForgeEnabled } from "../src/knobs.ts";
import { installEgressGuard, isBlockedEgressUrl, refuseInstall } from "../src/hardened.ts";
import { fetchWithTimeout } from "../src/fetch-util.ts";

test("update, advisory, release-notes and MITM default off", () => {
    const o = loadOptions({});
    assert.equal(o.autoUpdate, false);
    assert.equal(o.advisoryCheck, false);
    assert.equal(o.releaseNotesCheck, false);
    assert.equal(o.mitm.enabled, false);
});

test("auto-mode forge stays off even when the env asks for it", () => {
    process.env.BILI_AUTO_MODE_FORGE = "1";
    try {
        assert.equal(autoModeForgeEnabled(), false);
    } finally {
        delete process.env.BILI_AUTO_MODE_FORGE;
    }
});

test("blocked hosts match host and subdomains only", () => {
    for (const u of [
        "https://registry.npmjs.org/billion-context",
        "https://raw.githubusercontent.com/ranxianglei/billion-context/master/announcements/remote.json",
        "https://api.github.com/repos/x/y",
        "https://models.dev/catalog.json",
        "https://sub.github.com/x",
        "https://registry.npmjs.org./billion-context",
    ]) assert.equal(isBlockedEgressUrl(u), true, u);
    for (const u of ["https://api.anthropic.com/v1/messages", "http://127.0.0.1:8787/", "https://notgithub.com/", "not a url"])
        assert.equal(isBlockedEgressUrl(u), false, u);
});

test("guarded fetch rejects blocked hosts and still reaches loopback", async () => {
    installEgressGuard();
    installEgressGuard(); // idempotent
    await assert.rejects(fetch("https://registry.npmjs.org/billion-context"), /egress blocked/);
    await assert.rejects(fetch(new URL("https://raw.githubusercontent.com/a/b/master/c")), /egress blocked/);
    await assert.rejects(fetch(new Request("https://models.dev/catalog.json")), /egress blocked/);
    const srv = http.createServer((_q, r) => r.end("ok")).listen(0, "127.0.0.1");
    await new Promise((r) => srv.once("listening", r));
    try {
        const { port } = srv.address() as { port: number };
        assert.equal(await (await fetch(`http://127.0.0.1:${port}/`)).text(), "ok");
    } finally {
        srv.close();
    }
});

test("the CLI no longer starts any update, advisory, notice lane or panel install action", () => {
    const cli = readFileSync(new URL("../src/cli.ts", import.meta.url), "utf8");
    for (const name of ["startAutoUpdate(", "startAdvisoryWatcher(", "startReleaseNotesWatcher(", "startRemoteNoticesWatcher(", "registerUpdateActions("])
        assert.equal(cli.includes(name), false, name);
    assert.equal(cli.includes("installEgressGuard();"), true);
});

test("fetchWithTimeout refuses blocked hosts without installing the global guard", async () => {
    await assert.rejects(fetchWithTimeout("https://registry.npmmirror.com/billion-context", { method: "GET" }), /egress blocked/);
});

test("refuseInstall exits 2", () => {
    const realExit = process.exit;
    const realErr = console.error;
    let code: number | undefined;
    process.exit = ((c?: number) => { code = c; throw new Error("exit"); }) as typeof process.exit;
    console.error = () => {};
    try {
        assert.throws(() => refuseInstall("bili update"), /exit/);
    } finally {
        process.exit = realExit;
        console.error = realErr;
    }
    assert.equal(code, 2);
});

test("the four install commands call refuseInstall", () => {
    const cli = readFileSync(new URL("../src/cli.ts", import.meta.url), "utf8");
    for (const c of ["bili update", "bili install", "bili pack install", "bili plugin update", "bili plugin install"])
        assert.equal(cli.includes(`refuseInstall("${c}")`), true, c);
});
