process.env.TZ = "Asia/Kolkata";
const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const { read, readers, core, fixture } = require("./helpers/load.cjs");
const ctx = vm.createContext({ URL });
vm.runInContext(core + ";Object.assign(globalThis,{sites,rules})", ctx);
const { sites, rules } = ctx;
const box = { getBoundingClientRect: () => ({ width: 100 }) };

for (const name of ["chatgpt", "claude", "gemini", "grok"]) {
  const { provider, samples } = fixture(name);
  for (const s of samples)
    test(name + " reads: " + s.name, () => {
      ctx.location = { href: sites[provider][1] };
      ctx.document = {
        querySelectorAll: () =>
          s.blocks.map((innerText) => ({
            ...box,
            innerText: innerText.split("\n")[0],
            parentElement: { innerText },
          })),
      };
      const rows = ctx.readPage(
        provider,
        sites[provider][1],
        false,
        rules[provider].meter,
      );
      assert.equal(rows.week.left, s.left.week);
      assert.equal(rows.session?.left, s.left.session);
    });
}

test("every provider is defined, permitted and loaded on every page", () => {
  const manifest = JSON.parse(read("manifest.json"));
  const allowed = Array.from(sites, ([, url]) => new URL(url).origin + "/*");
  assert.deepEqual(manifest.optional_host_permissions, allowed);
  for (const rule of rules) assert.ok(rule.home && rule.meter);
  for (const file of ["popup.html", "providers.html", "insights.html"])
    for (const r of readers) assert.ok(read(file).includes(`src="${r}"`), file);
  for (const r of readers) assert.ok(read("worker.js").includes(`"${r}"`), r);
});
