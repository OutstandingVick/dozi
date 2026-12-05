import { IconInfoCircle } from "@tabler/icons-react";
import { C, Callout, DocPage, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("addresses");

const scan = (a: string) => <a href={`https://celoscan.io/address/${a}`}><C>{a}</C></a>;

export default function Page() {
  return (
    <DocPage slug="addresses" lede="Everything Dozi uses on Celo mainnet (chain 42220).">
      <Table
        head={["Name", "Address"]}
        rows={[
          ["DoziClaimsV2 (current)", scan("0x1EC65281e4cb22cE0590cCb219E85BFb6A5f1d40")],
          ["DoziClaims v1", scan("0xd60fd5028fa77f6bbc78f0b644f898417655b969")],
          ["Owner", scan("0x8CaA60C01B7c57B95b1BA44f0b370b5e80D6FAeD")],
          ["Agent", scan("0x920F18447a0F97Ac55dA8C8BbcB6e1607B2c40C3")],
          ["Relayer", scan("0x472932466713FfeF19E84265F52F0032D4fE95f0")],
          ["USD₮", scan("0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e")],
          ["cNGN", scan("0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f")],
          ["Textile LimitOrderReactor", scan("0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3")],
        ]}
      />
      <Table
        head={["Identity", "Value"]}
        rows={[
          ["ERC-8004 agent", <a key="a" href="https://8004scan.io/agents/celo/10200">#10200</a>],
          ["Agent card", <a key="c" href="/agent">/agent</a>],
          ["Agent card (raw JSON)", <a key="j" href="/agent.json">/agent.json</a>],
          ["Attribution tag (ERC-8021)", <C key="t">celo_0fa20309f0d2</C>],
        ]}
      />
      <Callout icon={IconInfoCircle} tone="blue">
        USD₮ and cNGN both use 6 decimals. v1 claims are still claimable with <C>?v=1</C> on the claim link.
      </Callout>
    </DocPage>
  );
}
