export const GITHUB = "https://github.com/OutstandingVick/dozi";

export const NAV_LINKS = [
  { href: "/owner", label: "Owner dashboard" },
  { href: "/wallet", label: "Supplier wallet" },
  { href: "/agent.json", label: "Agent card" },
  { href: `${GITHUB}/blob/main/receipts/DOZI-P1-0001.json`, label: "Live receipt" },
  { href: "/docs", label: "Docs" },
  { href: "/docs/how-it-works", label: "How it works" },
];

export const SOCIAL_LINKS = [
  { href: GITHUB, label: "Source on GitHub", icon: "github" },
  { href: "https://celoscan.io/address/0x1EC65281e4cb22cE0590cCb219E85BFb6A5f1d40", label: "DoziClaims on Celoscan", icon: "celo" },
  { href: "https://8004scan.io/agents/celo/10200", label: "ERC-8004 agent #10200", icon: "agent" },
] as const;
