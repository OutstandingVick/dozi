import { IconHandStop } from "@tabler/icons-react";
import Link from "next/link";
import { IconCurrencyDollar, IconCurrencyNaira, IconLink, IconRobot, IconTag } from "@tabler/icons-react";
import { Bullets, C, Callout, DocPage, H2, P, Properties, Table, Tag } from "@/components/docs";

export const metadata = { title: { absolute: "Dozi Docs" } };

export default function Page() {
  return (
    <DocPage slug="" lede="Sell abroad. Pay local suppliers instantly. Dozi is an AI payout agent on Celo: customers pay in dollars, and your tailor, fabric vendor and dispatch rider get naira stablecoin, automatically.">
      <Properties
        items={[
          { icon: IconLink, name: "Network", value: <Tag color="green">Celo mainnet · 42220</Tag> },
          { icon: IconCurrencyDollar, name: "In", value: <Tag color="blue">USD₮</Tag> },
          { icon: IconCurrencyNaira, name: "Out", value: <Tag>cNGN</Tag> },
          { icon: IconRobot, name: "Agent", value: <a href="https://8004scan.io/agents/celo/10200">ERC-8004 #10200</a> },
          { icon: IconTag, name: "Attribution", value: <C>celo_0fa20309f0d2</C> },
        ]}
      />
      <P>
        When an international order is paid, Dozi splits it by the product’s cost sheet, converts exactly enough USD₮ to cNGN on Textile FX, and
        locks each supplier’s share in the <C>DoziClaims</C> contract. Suppliers sign in with Google and claim their naira without paying gas.
      </P>
      <Callout icon={IconHandStop} tone="yellow">
        Dozi has four verbs: <b>quote, convert, pay, receipt</b>. It has no “send”. The only place cNGN can go is <C>DoziClaims</C>, and only to
        payees the brand owner has allowlisted on-chain.
      </Callout>
      <H2>Who it’s for</H2>
      <Table
        head={["You are", "Dozi gives you", "Start here"]}
        rows={[
          ["A brand owner selling abroad", "Invoices, automatic splits, a held queue for anything odd, public receipts", <Link key="o" href="/docs/owner-dashboard">Owner dashboard</Link>],
          ["A supplier (tailor, fabric vendor, dispatch rider)", "A Google sign-in, a claim link on WhatsApp, naira in one tap", <Link key="m" href="/docs/claiming">Claiming naira</Link>],
          ["A developer or judge", "Contracts, guards, API and scripts", <Link key="d" href="/docs/quickstart">Quickstart</Link>],
        ]}
      />
      <H2>What makes it safe</H2>
      <Bullets
        items={[
          <>
            <b>Can’t pay a stranger.</b> The contract rejects any address the owner didn’t add.
          </>,
          <>
            <b>Can’t pay twice.</b> An order can be paid once; a repeat reverts on-chain.
          </>,
          <>
            <b>The LLM never moves money.</b> It only reads notes and explains; it can add a hold, never remove one.
          </>,
          <>
            <b>Every step is on the record.</b> Each transaction carries Dozi’s attribution tag and each order gets a public receipt.
          </>,
        ]}
      />
      <P>
        Read <Link href="/docs/how-it-works">How it works</Link> for the full flow, or the <Link href="/docs/security">Security model</Link> for every
        guarantee and what enforces it.
      </P>
    </DocPage>
  );
}
