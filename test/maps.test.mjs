import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("scripts/google-maps-to-apple-maps.js", "utf8");
const short = "https://maps.app.goo.gl/example";
const place = "https://www.google.com/maps/place/x/@1,2/data=!3d25.03!4d121.56";
const apple = "https://maps.apple.com/?ll=25.03%2C121.56&q=25.03%2C121.56";

async function run(input) {
  const results = [], notices = [];
  await new Promise((resolve, reject) => {
    const offline = (_, cb) => setImmediate(() => {
      try { cb("offline", null, ""); } catch (error) { reject(error); }
    });
    runInNewContext(source, {
      ...input,
      $httpClient: { get: offline, head: offline },
      $notification: { post: (...args) => notices.push(args[3]) },
      $done: value => { results.push(value); resolve(); },
    });
  });
  assert.equal(results.length, 1);
  return { result: results[0], notice: notices[0] };
}

test("pass through after short-link retries and HEAD fail", async () => {
  const { result, notice } = await run({ $request: { url: short } });
  assert.equal(JSON.stringify(result), "{}");
  assert.equal(notice, undefined);
});

test("prefer place coordinates over viewport on both clients", async () => {
  const surge = await run({ $intent: { parameter: place } });
  assert.equal(surge.notice.action, "open-url");
  assert.equal(surge.notice.url, apple);
  const loon = await run({ $loon: {}, $argument: place });
  assert.equal(loon.notice.openUrl, apple);
  assert.match((await run({ $loon: {} })).notice.clipboard, /failure/);
});

test("redirect to Apple Maps without caching", async () => {
  const { result } = await run({ $request: { url: place } });
  assert.equal(result.response.status, 302);
  assert.equal(result.response.headers.Location, apple);
  assert.equal(result.response.headers["Cache-Control"], "no-store");
});

test("diagnostics can be copied on both platforms", () => {
  const log = readFileSync("scripts/google-maps-to-apple-maps-log.js", "utf8");
  for (const client of [{}, { $loon: {} }]) {
    let attachment;
    runInNewContext(log, {
      ...client,
      $persistentStore: { read: () => "last trace" },
      $notification: { post: (...args) => { attachment = args[3]; } },
      $done() {},
    });
    assert.equal(client.$loon ? attachment.clipboard : attachment.text, "last trace");
  }
});

test("published plugins preserve routing, hosts and shared script URLs", () => {
  const file = path => readFileSync("dist/" + path, "utf8").replaceAll("\r\n", "\n");
  const fastly = file("modules/hinet-fastly-tokyo.module");
  assert.match(fastly, /pbs\.twimg\.com = server:system/);
  assert.equal(file("loon/hinet-fastly-tokyo.plugin").split("[Host]")[1], fastly.split("[Host]")[1]);
  const surge = file("modules/google-maps-to-apple-maps.module");
  const loon = file("loon/google-maps-to-apple-maps.plugin");
  assert.equal(loon.match(/^generic then script/gm)?.length, 2);
  assert.ok(loon.includes("request if ${url} ~= /^https:\\/\\/maps\\.app\\.goo\\.gl\\//"));
  assert.match(loon, /^hostname = maps\.app\.goo\.gl$/m);
  assert.match(loon, /^DOMAIN,maps\.app\.goo\.gl,DIRECT$/m);
  for (const suffix of ["", "-log"]) {
    const path = "scripts/google-maps-to-apple-maps" + suffix + ".js";
    const url = "https://orsmile.github.io/surge-modules/" + path;
    assert.ok(surge.includes("script-path=" + url));
    assert.ok(loon.includes('script("' + url + '")'));
    assert.ok(file(path).length > 0);
  }
  const ncccSurge = file("modules/nccc-3d.module");
  const ncccLoon = file("loon/nccc-3d.plugin");
  const ncccUrl = "https://orsmile.github.io/surge-modules/scripts/nccc-3d.js";
  assert.equal(ncccLoon.match(/^response if \$\{url\} ~= \//gm)?.length, 3);
  assert.ok(ncccSurge.includes("script-path=" + ncccUrl));
  assert.ok(ncccLoon.includes('script("' + ncccUrl + '")'));
  assert.ok(ncccLoon.includes("requires_body=true"));
  assert.match(ncccLoon, /^hostname = webauthen\.nccc\.com\.tw, 3ds\.cathaybk\.com\.tw, www\.acs3d\.fisc\.com\.tw$/m);
  assert.ok(!ncccLoon.includes("%APPEND%"));
  assert.ok(file("scripts/nccc-3d.js").length > 0);
});
