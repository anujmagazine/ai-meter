// Use local calendar days so daylight saving changes do not shift Monday.
function ideaWeek(time) {
  const d = new Date(time);
  return Math.floor(
    (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000 - 4) / 7,
  );
}
function ideaOptions(features, i, r, time, period, budget, week, offset, goal) {
  const [status, , reason] = pace(r, time, period);
  if (
    !["Use urgently", "Underutilized", "On track"].includes(status) ||
    !(r.week.left >= 15 && r.week.left <= 100)
  )
    return null;
  const matches = features
    .filter((f) => f.provider === i)
    .flatMap((f) =>
      f.tasks.map(([minutes, title, prompt]) => ({
        f,
        minutes,
        title,
        prompt,
      })),
    )
    .filter(
      (t) => t.minutes <= budget && t.minutes * 60000 <= r.week.end - time,
    )
    .sort((a, b) => b.minutes - a.minutes);
  if (!matches.length) return null;
  const keywords = (goal.toLowerCase().match(/[a-z]{4,}/g) || []).filter(
    (k) =>
      ![
        "current",
        "project",
        "with",
        "from",
        "this",
        "that",
        "about",
        "into",
      ].includes(k),
  );
  const score = (t) =>
    keywords.some((k) =>
      [t.title, t.f.name, t.f.start, t.prompt]
        .join(" ")
        .toLowerCase()
        .includes(k),
    )
      ? 1
      : 0;
  matches.sort((a, b) => score(b) - score(a));
  // Rotate among relevant tasks. Another idea can still reach the full set.
  const relevant = matches.filter((t) => score(t) === score(matches[0]));
  const selected =
    matches[(((week + i) % relevant.length) + offset) % matches.length];
  return {
    ...selected,
    relevance: score(selected),
    i,
    status,
    reason,
    end: r.week.end,
    count: matches.length,
    priority: ["Use urgently", "Underutilized", "On track"].indexOf(status),
  };
}

const showIdeas = (() => {
  const root = document.querySelector("#ideas");
  const choices = document.querySelector("#ideaList");
  const goal = document.querySelector("#ideaGoal");
  const source = document.querySelector("#ideaProvider");
  const budget = document.querySelector("#ideaTime");
  const library = document.querySelector("#ideaMode");
  const defaults = ["my current project"];
  let catalog,
    signature,
    week,
    offsets = {},
    loading = false,
    checked = 0;
  function link(parent, label, url) {
    const a = add(parent, "a", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  function task(parent, t, topic, expanded) {
    const details = add(parent, "details");
    details.open = expanded;
    add(
      details,
      "summary",
      expanded ? "Starter prompt" : t.minutes + " min · " + t.title,
    );
    const prompt = t.prompt.replaceAll("{goal}", () => topic);
    const body = add(details, "p", prompt);
    const copy = add(details, "button", "Copy prompt");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(prompt);
        copy.textContent = "Copied";
      } catch {
        const selection = window.getSelection();
        selection.selectAllChildren(body);
        copy.textContent = "Press Ctrl+C to copy";
      }
    };
  }
  function render() {
    if (!catalog || root.hidden) return;
    const current = ideaWeek(now);
    if (week !== current) {
      week = current;
      offsets = {};
    }
    if (
      source.options.length !== ids.length + 1 ||
      ids.some((i, k) => source.options[k + 1]?.value !== String(i))
    ) {
      const old = source.value;
      source.replaceChildren(
        new Option("All providers", ""),
        ...ids.map((i) => new Option(sites[i][0], i)),
      );
      if (ids.includes(+old)) source.value = old;
    }
    const topic = data.ideaGoal ?? defaults[week % defaults.length];
    if (!goal.dataset.editing) goal.value = topic;
    const selected = ids.filter(
      (i) => source.value === "" || +source.value === i,
    );
    const browse = library.value === "all";
    budget.disabled = browse;
    const picks = selected
      .map((i) =>
        ideaOptions(
          catalog.features,
          i,
          data[i],
          now,
          data.period ?? 60,
          +budget.value,
          week,
          offsets[i] || 0,
          topic,
        ),
      )
      .filter(Boolean);
    for (const p of picks) p.mean = cycleStats(historyFor(p.i), now, 90).mean;
    picks.sort(
      (a, b) =>
        a.priority - b.priority ||
        b.relevance - a.relevance ||
        a.end - b.end ||
        (a.mean ?? 100) - (b.mean ?? 100),
    );
    const key = JSON.stringify([
      week,
      topic,
      selected,
      browse,
      budget.value,
      picks,
      catalog.reviewed,
    ]);
    if (signature === key) return;
    signature = key;
    const monday = new Date(now);
    monday.setDate(monday.getDate() + 7 - ((monday.getDay() + 6) % 7));
    $("#ideaDate").textContent =
      "Next rotation " +
      short(monday) +
      " · Features reviewed " +
      catalog.reviewed;
    choices.replaceChildren();
    const rows = browse
      ? catalog.features
          .filter((f) => selected.includes(f.provider))
          .map((f) => ({ i: f.provider, f }))
      : picks;
    $("#ideaNote").textContent = browse
      ? "Explore all time budgets regardless of capacity. Dated entries show feature updates."
      : rows.length
        ? "Earlier resets with spare capacity come first. Times are your hands-on budget."
        : "No suitable reading right now. Refresh AI Meter, wait for a reset or browse the feature library.";
    for (const [index, t] of rows.entries()) {
      const { i, f } = t;
      const panel = add(choices, "article");
      panel.className = "panel";
      const meta = add(panel, "div");
      meta.className = "ideaMeta";
      add(meta, "b", (!browse && !index ? "First pick · " : "") + sites[i][0]);
      if (!browse) add(meta, "span", t.minutes + " min · " + t.status);
      const recent = f.date && now - Date.parse(f.date) < 90 * 86400000;
      link(meta, f.name + " ↗", f.url);
      add(
        meta,
        "small",
        f.date ? (recent ? "Recent · " : "Updated · ") + f.date : "Established",
      );
      if (!browse) {
        add(panel, "h2", t.title);
        add(
          panel,
          "p",
          t.reason +
            " Resets " +
            stamp(t.end) +
            "." +
            (t.mean == null
              ? ""
              : " Past cycles averaged " + pct(t.mean) + " used."),
        );
      }
      add(panel, "div", f.start);
      if (browse)
        for (const [minutes, title, prompt] of f.tasks)
          task(panel, { minutes, title, prompt }, topic, false);
      else task(panel, t, topic, true);
      const actions = add(panel, "div");
      actions.className = "ideaMeta";
      link(
        actions,
        "Open " + sites[i][0] + " ↗",
        [
          "https://chatgpt.com/",
          "https://claude.ai/new",
          "https://gemini.google.com/app",
          "https://grok.com/",
          "https://copilot.cloud.microsoft/?auth=2",
        ][i],
      );
      if (!browse && t.count > 1)
        add(actions, "button", "Another idea").onclick = () => {
          offsets[i] = (offsets[i] || 0) + 1;
          render();
          choices.children[index]
            ?.querySelector(".ideaMeta button")
            ?.focus({ preventScroll: true });
        };
    }
  }
  source.onchange =
    library.onchange =
    budget.onchange =
      () => {
        offsets = {};
        render();
      };
  goal.oninput = () => {
    goal.dataset.editing = "true";
  };
  document.querySelector("#ideaForm").onsubmit = async (event) => {
    event.preventDefault();
    const value = goal.value.trim() || "my current project";
    goal.value = value;
    await db.set({ ideaGoal: value });
    delete goal.dataset.editing;
    offsets = {};
    await load();
  };
  return async () => {
    render();
    if (loading || now - checked < 3600000) return;
    loading = true;
    try {
      const response = await fetch(chrome.runtime.getURL("ideas.json"), {
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const next = await response.json();
      if (
        !next.features.every(
          (f) => f.url.startsWith("https://") && Array.isArray(f.tasks),
        )
      )
        throw Error();
      catalog = next;
      checked = now;
      render();
    } catch {
      if (!catalog)
        $("#ideaNote").textContent =
          "Could not load the local catalog. Check ideas.json and reload AI Meter.";
    } finally {
      loading = false;
    }
  };
})();
