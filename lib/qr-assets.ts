import type { QrFrameId, QrLogoPresetId } from "./qr-design";
import { getContrastingTextColor } from "./validation";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fitFontSize(text: string, base: number, maxWidth: number): number {
  if (!text) return base;
  const approxWidth = text.length * base * 0.62;
  if (approxWidth <= maxWidth) return base;
  return Math.max(11, Math.round((maxWidth / (text.length * 0.62)) * 10) / 10);
}

/**
 * Returns crisp inner SVG markup (designed on a 100x100 viewBox) for built-in QR center logos.
 */
export function renderLogoPresetSvg(preset: QrLogoPresetId): string {
  switch (preset) {
    case "none":
      return "";
    case "utensils":
      return `
        <circle cx="50" cy="50" r="46" fill="#5b21b6"/>
        <path d="M31 24v20c0 5 4 9 9 9h0v23h5V53h0c5 0 9-4 9-9V24h-4v18h-4V24h-4v18h-4V24h-4z" fill="#ffffff" transform="translate(-7 0) scale(0.86) translate(6 7)"/>
        <path d="M68 24c-6 0-11 7-11 16 0 7 4 12 8 13v23h6V24h-3z" fill="#ffffff" transform="translate(2 0) scale(0.92) translate(2 3)"/>
        <rect x="43" y="42" width="14" height="14" rx="2" fill="none" stroke="#ffffff" stroke-width="2.5"/>
        <rect x="46" y="45" width="3" height="3" fill="#ffffff"/>
        <rect x="51" y="45" width="3" height="3" fill="#ffffff"/>
        <rect x="46" y="50" width="3" height="3" fill="#ffffff"/>
      `;
    case "cloche":
      return `
        <circle cx="50" cy="50" r="46" fill="#16a34a"/>
        <rect x="33" y="25" width="34" height="24" rx="4" fill="#ffffff"/>
        <rect x="37" y="29" width="11" height="11" rx="1.5" fill="#16a34a"/>
        <rect x="52" y="29" width="11" height="11" rx="1.5" fill="#16a34a"/>
        <rect x="39" y="31" width="7" height="7" fill="#ffffff"/>
        <rect x="54" y="31" width="7" height="7" fill="#ffffff"/>
        <path d="M26 67c0-10 10.7-17 24-17s24 7 24 17H26z" fill="#ffffff"/>
        <circle cx="50" cy="48" r="3.5" fill="#ffffff"/>
        <rect x="22" y="70" width="56" height="5" rx="2.5" fill="#ffffff"/>
      `;
    case "coffee":
      return `
        <circle cx="50" cy="50" r="46" fill="#92400e"/>
        <path d="M38 25c0 4 4 5 4 9s-4 5-4 8M50 23c0 4 4 5 4 9s-4 5-4 8M62 25c0 4 4 5 4 9s-4 5-4 8" fill="none" stroke="#fef3c7" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M28 45h38v16c0 9-7 16-16 16h-6c-9 0-16-7-16-16V45z" fill="#ffffff"/>
        <path d="M66 49h6c5 0 8 3 8 7.5S77 64 72 64h-6" fill="none" stroke="#ffffff" stroke-width="5"/>
        <rect x="24" y="78" width="50" height="5" rx="2.5" fill="#fef3c7"/>
      `;
    case "scan-red":
      return `
        <circle cx="50" cy="50" r="46" fill="#dc2626"/>
        <text x="50" y="48" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, Inter, system-ui, sans-serif" font-size="22" font-weight="800">SCAN</text>
        <text x="50" y="70" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, Inter, system-ui, sans-serif" font-size="22" font-weight="800">ME</text>
      `;
    case "scan-teal":
      return `
        <circle cx="50" cy="50" r="46" fill="#0d9488"/>
        <path d="M26 36v-8a4 4 0 0 1 4-4h8M62 24h8a4 4 0 0 1 4 4v8M74 64v8a4 4 0 0 1-4 4h-8M38 76h-8a4 4 0 0 1-4-4v-8" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
        <text x="50" y="48" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, Inter, system-ui, sans-serif" font-size="18" font-weight="800">SCAN</text>
        <text x="50" y="67" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, Inter, system-ui, sans-serif" font-size="18" font-weight="800">ME</text>
      `;
    case "link":
      return `
        <circle cx="50" cy="50" r="46" fill="#7c3aed"/>
        <path d="M41 59l18-18M44 40l-7 7a11 11 0 1 0 15.5 15.5l4-4M56 60l7-7A11 11 0 1 0 47.5 37.5l-4 4" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round"/>
      `;
    case "location":
      return `
        <circle cx="50" cy="50" r="46" fill="#ef4444"/>
        <path d="M50 22c-13.2 0-23 9.7-23 22.2 0 14.8 18.8 31.4 21.5 33.7a2.4 2.4 0 0 0 3 0C54.2 75.6 73 59 73 44.2 73 31.7 63.2 22 50 22z" fill="#ffffff"/>
        <circle cx="50" cy="44" r="9.5" fill="#ef4444"/>
      `;
    case "wifi":
      return `
        <circle cx="50" cy="50" r="46" fill="#0891b2"/>
        <path d="M24 41a38 38 0 0 1 52 0" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
        <path d="M33 52a25 25 0 0 1 34 0" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
        <path d="M42 63a12 12 0 0 1 16 0" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
        <circle cx="50" cy="73" r="5" fill="#ffffff"/>
      `;
    case "chat":
      return `
        <circle cx="50" cy="50" r="46" fill="#22c55e"/>
        <path d="M50 24c-14.4 0-26 10.6-26 23.7 0 5.3 1.9 10.2 5.2 14.1L25 76l15-4.3a28 28 0 0 0 10 1.8c14.4 0 26-10.6 26-23.7S64.4 24 50 24z" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linejoin="round"/>
        <path d="M40 39c1.5 7 7 12.5 14 14l4.5-4 6 3.5-2.5 5.5c-11.5-.5-21.5-10.5-22-22l5.5-2.5 3.5 6z" fill="#ffffff"/>
      `;
    case "mail":
      return `
        <circle cx="50" cy="50" r="46" fill="#ca8a04"/>
        <rect x="24" y="31" width="52" height="38" rx="6" fill="none" stroke="#ffffff" stroke-width="5.5"/>
        <path d="M26 34l24 19 24-19" fill="none" stroke="#ffffff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case "menu-badge":
      return `
        <circle cx="50" cy="50" r="46" fill="#2563eb"/>
        <rect x="27" y="25" width="46" height="50" rx="7" fill="none" stroke="#ffffff" stroke-width="5.5"/>
        <circle cx="41" cy="40" r="6" fill="#ffffff"/>
        <path d="M52 38h13M52 46h13M35 58h30M35 66h21" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
      `;
  }
}

export interface FrameLayoutSpec {
  width: number;
  height: number;
  qrX: number;
  qrY: number;
  qrSize: number;
  wrap: (
    qrMarkup: string,
    frameColor: string,
    labelText: string,
    bgFill: string | null,
    transparentBg: boolean
  ) => string;
}

/**
 * Returns layout dimensions and SVG wrapper markup for each of the 14 frames.
 * Every frame embeds the exact rendered QR SVG at (qrX, qrY, qrSize) with generous quiet zone.
 */
export function getFrameSpec(frame: QrFrameId): FrameLayoutSpec {
  const mkLabel = (
    text: string,
    x: number,
    y: number,
    color: string,
    baseSize: number,
    maxWidth: number
  ) => {
    const clean = text.trim();
    if (!clean) return "";
    const fs = fitFontSize(clean, baseSize, maxWidth);
    return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="${color}" font-family="Plus Jakarta Sans, Inter, system-ui, -apple-system, sans-serif" font-size="${fs}" font-weight="800" letter-spacing="0.04em">${escapeXml(clean.toUpperCase())}</text>`;
  };

  switch (frame) {
    case "none":
      return {
        width: 340,
        height: 340,
        qrX: 20,
        qrY: 20,
        qrSize: 300,
        wrap: (qr) => qr,
      };

    case "classic-card":
      return {
        width: 360,
        height: 430,
        qrX: 30,
        qrY: 30,
        qrSize: 300,
        wrap: (qr, fc, text, _bg, transparent) => `
          <rect x="4" y="4" width="352" height="422" rx="28" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="8"/>
          ${qr}
          <rect x="28" y="348" width="304" height="54" rx="14" fill="${fc}"/>
          ${mkLabel(text || "SCAN MENU", 180, 376, getContrastingTextColor(fc), 20, 270)}
        `,
      };

    case "top-banner":
      return {
        width: 360,
        height: 430,
        qrX: 30,
        qrY: 96,
        qrSize: 300,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M32 16h296a24 24 0 0 1 24 24v26a24 24 0 0 1-24 24H196l-16 18-16-18H32A24 24 0 0 1 8 66V40a24 24 0 0 1 24-24z" fill="${fc}"/>
          ${mkLabel(text || "SCAN MENU", 180, 54, getContrastingTextColor(fc), 20, 280)}
          <rect x="14" y="88" width="332" height="328" rx="24" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="6"/>
          ${qr}
        `,
      };

    case "ribbon-banner":
      return {
        width: 400,
        height: 420,
        qrX: 60,
        qrY: 32,
        qrSize: 280,
        wrap: (qr, fc, text, _bg, transparent) => `
          <rect x="42" y="14" width="316" height="316" rx="22" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="6"/>
          ${qr}
          <path d="M18 336h44v48l-22-14-22 14z" fill="${fc}" opacity="0.82"/>
          <path d="M338 336h44v48l-22-14-22 14z" fill="${fc}" opacity="0.82"/>
          <rect x="46" y="324" width="308" height="62" rx="10" fill="${fc}" stroke="#ffffff" stroke-width="4"/>
          ${mkLabel(text || "SCAN MENU", 200, 356, getContrastingTextColor(fc), 21, 270)}
        `,
      };

    case "ticket":
      return {
        width: 360,
        height: 440,
        qrX: 40,
        qrY: 42,
        qrSize: 280,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M22 16h316a10 10 0 0 1 10 10v174a20 20 0 0 0 0 40v174a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10V240a20 20 0 0 0 0-40V26a10 10 0 0 1 10-10z" fill="${fc}"/>
          <rect x="28" y="30" width="304" height="304" rx="16" fill="${transparent ? "none" : "#ffffff"}"/>
          ${qr}
          <line x1="36" y1="350" x2="324" y2="350" stroke="#ffffff" stroke-opacity="0.45" stroke-width="3" stroke-dasharray="8 8"/>
          ${mkLabel(text || "SCAN MENU", 180, 388, getContrastingTextColor(fc), 21, 280)}
        `,
      };

    case "cloche-tray":
      return {
        width: 400,
        height: 440,
        qrX: 70,
        qrY: 112,
        qrSize: 260,
        wrap: (qr, fc, text, _bg, transparent) => `
          <circle cx="200" cy="36" r="18" fill="${fc}"/>
          <path d="M36 226C36 122 108 50 200 50s164 72 164 176v146H36V226z" fill="${fc}" opacity="0.16" stroke="${fc}" stroke-width="6"/>
          <rect x="54" y="96" width="292" height="292" rx="18" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="5"/>
          ${qr}
          <rect x="14" y="376" width="372" height="50" rx="25" fill="${fc}"/>
          ${mkLabel(text || "SCAN MENU", 200, 402, getContrastingTextColor(fc), 20, 310)}
        `,
      };

    case "coffee-cup":
      return {
        width: 420,
        height: 440,
        qrX: 60,
        qrY: 96,
        qrSize: 248,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M132 24c0 16 14 18 14 34s-14 16-14 28M184 18c0 16 14 18 14 34s-14 16-14 28M236 24c0 16 14 18 14 34s-14 16-14 28" fill="none" stroke="${fc}" stroke-width="8" stroke-linecap="round"/>
          <path d="M322 134h34c30 0 50 24 50 60s-20 62-50 62h-34" fill="none" stroke="${fc}" stroke-width="22" stroke-linejoin="round"/>
          <path d="M40 84h288v218c0 46-36 82-82 82H122c-46 0-82-36-82-82V84z" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="8"/>
          ${qr}
          <rect x="26" y="388" width="316" height="40" rx="20" fill="${fc}"/>
          ${mkLabel(text || "OUR MENU", 184, 409, getContrastingTextColor(fc), 18, 270)}
        `,
      };

    case "chef-hat":
      return {
        width: 400,
        height: 460,
        qrX: 64,
        qrY: 132,
        qrSize: 272,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M98 118c-36 0-56-28-44-58 10-25 40-36 66-22 12-20 34-30 58-30s46 10 58 30c26-14 56-3 66 22 12 30-8 58-44 58z" fill="${fc}" opacity="0.16" stroke="${fc}" stroke-width="7" stroke-linejoin="round"/>
          <rect x="46" y="114" width="308" height="328" rx="22" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="7"/>
          ${qr}
          <rect x="46" y="394" width="308" height="48" rx="14" fill="${fc}"/>
          ${mkLabel(text || "CHEF MENU", 200, 419, getContrastingTextColor(fc), 20, 270)}
        `,
      };

    case "soda-cup":
      return {
        width: 380,
        height: 460,
        qrX: 62,
        qrY: 112,
        qrSize: 256,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M220 96l34-76h38" fill="none" stroke="${fc}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
          <rect x="34" y="88" width="312" height="24" rx="12" fill="${fc}"/>
          <path d="M46 108h288l-28 320a18 18 0 0 1-18 16H92a18 18 0 0 1-18-16L46 108z" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="7"/>
          ${qr}
          <rect x="82" y="380" width="216" height="48" rx="14" fill="${fc}"/>
          ${mkLabel(text || "DRINKS MENU", 190, 405, getContrastingTextColor(fc), 18, 190)}
        `,
      };

    case "takeaway-bag":
      return {
        width: 380,
        height: 450,
        qrX: 54,
        qrY: 110,
        qrSize: 272,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M126 102V64c0-32 28-52 64-52s64 20 64 52v38" fill="none" stroke="${fc}" stroke-width="12" stroke-linecap="round"/>
          <path d="M36 96h308l14 328a16 16 0 0 1-16 18H38a16 16 0 0 1-16-18L36 96z" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="8"/>
          ${qr}
          <rect x="52" y="384" width="276" height="44" rx="12" fill="${fc}"/>
          ${mkLabel(text || "ORDER HERE", 190, 407, getContrastingTextColor(fc), 19, 240)}
        `,
      };

    case "beer-mug":
      return {
        width: 420,
        height: 440,
        qrX: 54,
        qrY: 106,
        qrSize: 256,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M312 140h46c24 0 42 18 42 42v116c0 24-18 42-42 42h-46" fill="none" stroke="${fc}" stroke-width="20" stroke-linejoin="round"/>
          <path d="M40 100c-12-22 6-52 34-54 14-24 48-34 76-22 18-16 54-16 74 0 28-14 66-4 78 24 22 4 34 32 18 52z" fill="${fc}" opacity="0.22" stroke="${fc}" stroke-width="6" stroke-linejoin="round"/>
          <rect x="34" y="92" width="296" height="328" rx="22" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="8"/>
          ${qr}
          <rect x="50" y="366" width="264" height="42" rx="12" fill="${fc}"/>
          ${mkLabel(text || "BAR MENU", 182, 388, getContrastingTextColor(fc), 19, 236)}
        `,
      };

    case "delivery-scooter":
      return {
        width: 420,
        height: 440,
        qrX: 56,
        qrY: 38,
        qrSize: 248,
        wrap: (qr, fc, text, _bg, transparent) => `
          <rect x="34" y="18" width="292" height="292" rx="20" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="7"/>
          ${qr}
          <rect x="34" y="320" width="292" height="46" rx="12" fill="${fc}"/>
          ${mkLabel(text || "DELIVERY MENU", 180, 344, getContrastingTextColor(fc), 18, 250)}
          <path d="M296 368h78l-28-90h-34M128 386h166" stroke="${fc}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          <circle cx="116" cy="396" r="28" fill="#ffffff" stroke="${fc}" stroke-width="10"/>
          <circle cx="324" cy="396" r="28" fill="#ffffff" stroke="${fc}" stroke-width="10"/>
          <circle cx="116" cy="396" r="8" fill="${fc}"/>
          <circle cx="324" cy="396" r="8" fill="${fc}"/>
        `,
      };

    case "envelope":
      return {
        width: 390,
        height: 430,
        qrX: 67,
        qrY: 42,
        qrSize: 256,
        wrap: (qr, fc, text, _bg, transparent) => `
          <path d="M26 150L195 16l169 134v250a18 18 0 0 1-18 18H44a18 18 0 0 1-18-18V150z" fill="${fc}" opacity="0.14" stroke="${fc}" stroke-width="7" stroke-linejoin="round"/>
          <rect x="52" y="28" width="286" height="286" rx="16" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="5"/>
          ${qr}
          <path d="M26 190l169 144 169-144v210a18 18 0 0 1-18 18H44a18 18 0 0 1-18-18V190z" fill="${fc}"/>
          ${mkLabel(text || "SCAN MENU", 195, 376, getContrastingTextColor(fc), 20, 290)}
        `,
      };

    case "phone-screen":
      return {
        width: 360,
        height: 450,
        qrX: 46,
        qrY: 56,
        qrSize: 268,
        wrap: (qr, fc, text, _bg, transparent) => `
          <rect x="16" y="10" width="328" height="430" rx="38" fill="${transparent ? "none" : "#ffffff"}" stroke="${fc}" stroke-width="10"/>
          <rect x="140" y="28" width="80" height="8" rx="4" fill="${fc}" opacity="0.45"/>
          ${qr}
          <rect x="34" y="346" width="292" height="52" rx="14" fill="${fc}"/>
          ${mkLabel(text || "SCAN MENU", 180, 373, getContrastingTextColor(fc), 20, 250)}
          <circle cx="180" cy="418" r="7" fill="${fc}" opacity="0.45"/>
        `,
      };
  }
}
