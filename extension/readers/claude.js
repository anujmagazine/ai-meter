defineProvider(1, {
  name: "Claude",
  url: "https://claude.ai/new#settings/usage",
  home: "https://claude.ai/new",
  meter: {
    week: "this week",
    session: "current session",
    // Claude can show "27%" without saying used or left. It means used.
    bareIsUsed: true,
  },
});
