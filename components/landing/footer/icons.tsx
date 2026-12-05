import { IconBrandGithub, IconCirclesRelation, IconRobot } from "@tabler/icons-react";

const P = { size: 22, stroke: 2, "aria-hidden": true } as const;

export function GithubIcon() {
  return <IconBrandGithub {...P} />;
}

/** Celo has no Tabler brand icon; two linked circles echo its logo. */
export function CeloIcon() {
  return <IconCirclesRelation {...P} />;
}

export function AgentIcon() {
  return <IconRobot {...P} />;
}
