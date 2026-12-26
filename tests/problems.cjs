const test = require("node:test"),
  assert = require("node:assert/strict"),
  vm = require("node:vm");
const { read, core } = require("./helpers/load.cjs");
const url = "https://example.test/usage";

function pageContext(page) {
  const element = (e) => ({
    childElementCount: 0,
    getBoundingClientRect: () => ({ width: e.hidden ? 0 : 50 }),
    innerText: e.text || "",
  });
  return {
    URL,
    location: { href: page.href || url },
    document: {
      title: page.title || "Usage",
      readyState: "complete",
      documentElement: { lang: page.lang ?? "en-US" },
      body: { innerText: page.body ?? "Some ordinary page content. ".repeat(5) },
      querySelectorAll: (q) =>
        (page.elements || []).filter((e) => q.includes(e.match)).map(element),
    },
  };
}
const diagnose = (page, meter = { week: "weekly limit" }) => {
  const ctx = vm.createContext(pageContext(page));
  vm.runInContext(core, ctx);
  return ctx.diagnosePage(0, url, false, meter);
};
test("a failed read gets a specific cause", () => {
  const label = { match: "span", text: "Weekly limit" };
  const cases = {
    moved: { href: "https://example.test/other" },
    no_value: { elements: [label] },
    challenge: { title: "Just a moment..." },
    signed_out: { elements: [{ match: "a,button", text: "Log in" }] },
    loading: { body: "" },
    language: { lang: "de" },
    no_label: {},
  };
  for (const [code, page] of Object.entries(cases))
    assert.equal(diagnose(page).code, code, code);
  // A hidden sign-in control or label is not evidence.
  assert.equal(
    diagnose({
      elements: [
        { match: 'type="password"', hidden: true },
        { ...label, hidden: true },
      ],
    }).code,
    "no_label",
  );
  assert.equal(diagnose({}, { selector: ".m", account: ".a" }).code, "account");
});
test("only a valid language tag leaves the page", () => {
  assert.equal(diagnose({ lang: "pt-BR" }).lang, "pt-BR");
  assert.equal(diagnose({ lang: "Jane Doe private" }).lang, "");
});

const ctx = vm.createContext({ URL });
vm.runInContext(
  core + read("problems.js") + ";Object.assign(globalThis,{problems})",
  ctx,
);
test("every code produced has wording", () => {
  const source = read("core.js") + read("worker.js");
  const codes = [
    ...source.matchAll(/(?:say\(|code: |seen = |return |\? |: )"([a-z_]+)"/g),
  ].map((m) => m[1]);
  for (const code of Object.keys(ctx.problems))
    assert.ok(codes.includes(code), "unused: " + code);
  for (const [, code] of source.matchAll(/(?:say\(|code: )"([a-z_]+)"/g))
    assert.ok(ctx.describeProblem({ code }), code);
});
test("an unreadable reset keeps its shape and hides its text", () => {
  const at = Date.now();
  const r = ctx.normalize(
    { week: { left: 40, reset: "le 1er janvier, 15h" }, session: undefined },
    at,
  );
  assert.equal(r.problem.code, "reset");
  assert.equal(r.problem.shape, "aa 9aa aaaaaaa, 99a");
  // No reset text at all is normal for an unused allowance.
  assert.equal(
    ctx.normalize({ week: { left: 100, reset: "" } }, at).problem,
    undefined,
  );
});
test("a report holds no usage figures or stray fields", () => {
  const text = ctx.problemReport(
    1,
    {
      week: { left: 37.5, end: 1 },
      problem: { code: "no_label", lang: "en", at: 1.8e12, secret: "x@y.z" },
    },
    { version: "9.9.9", browser: "Chrome 1 on Windows" },
  );
  assert.equal(
    text,
    [
      "AI Meter problem report",
      "Provider: Claude",
      "Problem: Usage meter not found (no_label)",
      "Page language: en",
      "Worked before: yes",
      "AI Meter: 9.9.9",
      "Browser: Chrome 1 on Windows",
      "Checked: 2027-01-15",
    ].join("\n"),
  );
});
test("tabs away from the usage page are explained from their address", () => {
  const w = vm.createContext({
    URL,
    importScripts() {},
    chrome: new Proxy(
      {},
      {
        get: () =>
          new Proxy({}, { get: () => ({ addListener() {} }) }),
      },
    ),
  });
  vm.runInContext(core + read("worker.js"), w);
  assert.equal(w.offPage({ status: "loading" }, url), "loading");
  assert.equal(w.offPage({ status: "complete" }, url), "redirected");
  const at = (u) => w.offPage({ status: "complete", url: u }, url);
  assert.equal(at("https://example.test/login?next=x"), "signed_out");
  assert.equal(at("https://example.test/home"), "moved");
  assert.equal(at("https://other.test/"), "redirected");
});
