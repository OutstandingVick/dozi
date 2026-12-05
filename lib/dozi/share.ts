/** WhatsApp "click to chat" link with prefilled text (browser-safe; no server imports). */
export const waShareLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
