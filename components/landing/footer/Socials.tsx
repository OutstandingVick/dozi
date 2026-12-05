import { AgentIcon, CeloIcon, GithubIcon } from "./icons";
import { SOCIAL_LINKS } from "./links";

const ICONS = { github: GithubIcon, celo: CeloIcon, agent: AgentIcon };

export function Socials() {
  return (
    <ul className="flex gap-3">
      {SOCIAL_LINKS.map((s) => {
        const Icon = ICONS[s.icon];
        return (
          <li key={s.href}>
            <a
              href={s.href}
              aria-label={s.label}
              title={s.label}
              target="_blank"
              rel="noopener noreferrer"
              className="grid h-12 w-12 place-items-center rounded-full bg-ink text-lemon transition hover:bg-blue focus-visible:outline-4 focus-visible:outline-blue"
            >
              <Icon />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
