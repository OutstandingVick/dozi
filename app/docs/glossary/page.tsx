import { DocPage, Table, docMeta } from "@/components/docs";

export const metadata = docMeta("glossary");

export default function Page() {
  return (
    <DocPage slug="glossary" lede="Terms used across Dozi.">
      <Table
        head={["Term", "Meaning"]}
        rows={[
          ["Supplier", "Anyone paid from an order: tailor, fabric vendor, dispatch rider"],
          ["Owner", "The brand that sells abroad and controls the payee list"],
          ["Agent", "Dozi’s wallet and software that converts and pays"],
          ["Cost sheet", "Who gets how much naira for one product"],
          ["Claim", "A supplier’s share, locked until they collect it"],
          ["Relayer", "A separate wallet that pays gas for suppliers’ claims"],
          ["Dust", "The tiny extra amount that makes an invoice unique"],
          ["Held", "An order waiting for the owner’s decision"],
          ["USD₮", "Tether’s dollar stablecoin on Celo"],
          ["cNGN", "A naira stablecoin on Celo"],
          ["Textile FX", "The on-chain exchange Dozi quotes and swaps on"],
          ["Attribution tag", "A marker on every Dozi transaction (ERC-8021)"],
          ["ERC-8004", "An on-chain registry entry that identifies the agent"],
          ["Altana mandate", "An optional, revocable session that limits what Dozi can call"],
        ]}
      />
    </DocPage>
  );
}
