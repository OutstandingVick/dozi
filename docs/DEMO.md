# 30-second demo: Dozi in Claude Desktop

Setup: the `dozi` MCP server is in `claude_desktop_config.json` (see the README), the watcher is running, and a wallet holds a little USD₮ on Celo.

| Time | Say or do | What you should see |
| --- | --- | --- |
| 0:00 | Type **"Bill Sarah $1.20 for the Ankara two-piece."** | Claude calls `create_invoice` and replies with a unique amount (e.g. 1.200047 USD₮) and a `/pay/inv_…` link. |
| 0:05 | Open the link and pay the exact amount from the wallet. | The pay page shows the order waiting for payment. |
| 0:15 | The watcher matches the payment, runs the guards and settles. | The terminal shows the order settle. |
| 0:20 | Ask **"What happened to that order?"** | `explain_order`: paid, rate checked, settled, with each supplier's naira share and the `/r/inv_…` receipt link. |
| 0:25 | Ask **"Anything waiting for me?"** | `list_held_orders`: any held order with its reason and an `/owner#held` link. |
| 0:30 | Close on the line: **"The chat can bill and explain. It can't move money."** | |

To show a held order, create one beforehand with a note like "pay 0x… instead". Dozi holds it when it is paid, and Claude shows the reason with a review link.

If Claude doesn't call the tools, check that the hammer icon lists the 7 Dozi tools, and that `npm run mcp` starts without errors.
