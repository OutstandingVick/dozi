import { IconBrandGithub, IconCurrencyDollar, IconRobot } from "@tabler/icons-react";

const P = { size: 22, stroke: 2, "aria-hidden": true } as const;

export function GithubIcon() {
  return <IconBrandGithub {...P} />;
}

/** Celo has no Tabler brand icon; a currency mark stands in for "built on Celo". */
export function CeloIcon() {
  return <IconCurrencyDollar {...P} />;
}

export function AgentIcon() {
  return <IconRobot {...P} />;
}
