import {
  IconApi, IconBook, IconCash, IconCompass, IconFileCode, IconFileInvoice, IconHandStop, IconHelpCircle, IconKey, IconLayoutDashboard, IconMessageChatbot,
  IconLayoutGrid, IconLock, IconMail, IconMapPin, IconNeedleThread, IconReceipt, IconRocket, IconSettings, IconShield, IconTable,
  IconTerminal2, IconTicket, IconHome, type Icon,
} from "@tabler/icons-react";

/** Tabler icon for each docs page, by slug ("" is the introduction). */
export const DOC_ICONS: Record<string, Icon> = {
  "": IconHome,
  quickstart: IconRocket,
  "how-it-works": IconCompass,
  invoices: IconFileInvoice,
  "cost-sheets": IconTable,
  guards: IconShield,
  claims: IconTicket,
  receipts: IconReceipt,
  app: IconLayoutGrid,
  "owner-dashboard": IconLayoutDashboard,
  invites: IconMail,
  "held-orders": IconHandStop,
  mandate: IconKey,
  "ai-chat": IconMessageChatbot,
  join: IconNeedleThread,
  claiming: IconCash,
  contracts: IconFileCode,
  addresses: IconMapPin,
  api: IconApi,
  environment: IconSettings,
  scripts: IconTerminal2,
  security: IconLock,
  faq: IconHelpCircle,
  glossary: IconBook,
};
