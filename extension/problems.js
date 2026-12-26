// Fixed wording for each code from diagnosePage and the worker.
// [short label, what to do]
const problems = {
  signed_out: ["Signed out", "Sign in on the provider’s site, then refresh."],
  redirected: [
    "Sent to another page",
    "Open the provider and check that you are signed in, then refresh.",
  ],
  challenge: [
    "Site wants a human check",
    "Open the provider, complete its check yourself, then refresh.",
  ],
  offline: ["You are offline", "Reconnect, then refresh."],
  loading: [
    "Page did not finish loading",
    "Refresh again. If it repeats, open the provider to check the site.",
  ],
  interrupted: [
    "Check interrupted",
    "The temporary tab closed early. Refresh again.",
  ],
  access: [
    "Chrome blocked access",
    "Turn this provider off and on again in Providers.",
  ],
  language: [
    "Page is not in English",
    "Readers need English labels. Switch the site’s language to English.",
  ],
  account: [
    "Work account not found",
    "Open Copilot with your work account, then refresh.",
  ],
  moved: [
    "Usage page moved",
    "The provider may have changed its site. Please report it.",
  ],
  no_label: [
    "Usage meter not found",
    "The page layout may have changed. Check that your plan shows a usage meter, then report it.",
  ],
  no_value: [
    "Meter found but unreadable",
    "The provider may have changed its wording. Please report it.",
  ],
  reset: [
    "Reset time unreadable",
    "The capacity is current but the reset format is new. Please report it.",
  ],
};
function describeProblem(problem) {
  return Object.hasOwn(problems, problem?.code || "")
    ? problems[problem.code]
    : null;
}
// Never add page text, account details or usage figures here.
function problemReport(i, r, info) {
  const p = r.problem;
  return [
    "AI Meter problem report",
    "Provider: " + sites[i][0],
    "Problem: " + describeProblem(p)[0] + " (" + p.code + ")",
    p.lang ? "Page language: " + p.lang : "",
    p.shape ? "Reset format: " + p.shape : "",
    "Worked before: " + (r.week ? "yes" : "no"),
    "AI Meter: " + info.version,
    "Browser: " + info.browser,
    "Checked: " + new Date(p.at || r.at).toISOString().slice(0, 10),
  ]
    .filter(Boolean)
    .join("\n");
}
function browserInfo(nav) {
  const ua = nav.userAgentData;
  const brand = ua?.brands?.filter((b) => !/not.*brand/i.test(b.brand)).at(-1);
  return brand
    ? brand.brand + " " + brand.version + " on " + ua.platform
    : "unknown";
}
