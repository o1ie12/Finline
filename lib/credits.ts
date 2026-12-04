/**
 * Every third-party asset the site ships, for /credits (CC BY needs the credit
 * shown) and docs/assets.md (the same list with dates). Allowed licenses:
 * CC0, MIT, SIL OFL, CC BY. Add an entry here before an asset goes in.
 */
export interface Credit {
  name: string;
  what: string;
  author: string;
  source: string;
  license: string;
  licenseUrl: string;
  /** What we changed, as CC BY asks. */
  changes?: string;
}

export const CREDITS: Credit[] = [
  {
    name: "Interactive Duolingo Character",
    what: "人生的角色（動畫與造型）",
    author: "baitangzi20041012（Rive 社群）",
    source: "https://rive.app/marketplace/15790-29762-interactive-duolingo-character/",
    license: "CC BY",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes: "依學生選的膚色、髮色、上衣顏色重新上色；耳環可以不戴。角色是作者的自畫像，不是 Duolingo 的角色。",
  },
  {
    name: "jf open 粉圓（Google Fonts: Huninn）",
    what: "人生的遊戲文字字型",
    author: "justfont",
    source: "https://github.com/justfont/open-huninn-font",
    license: "SIL Open Font License 1.1（漢字部分衍生自 Kosugi Maru，Apache-2.0）",
    licenseUrl: "https://openfontlicense.org/open-font-license-official-text/",
  },
  {
    name: "Phosphor Icons",
    what: "人生的圖示",
    author: "Phosphor Icons",
    source: "https://github.com/phosphor-icons/react",
    license: "MIT",
    licenseUrl: "https://github.com/phosphor-icons/react/blob/master/LICENSE",
  },
  {
    name: "Rive runtime（@rive-app/canvas）",
    what: "播放角色動畫",
    author: "Rive",
    source: "https://github.com/rive-app/rive-wasm",
    license: "MIT",
    licenseUrl: "https://github.com/rive-app/rive-wasm/blob/master/LICENSE",
  },
  {
    name: "Motion",
    what: "介面動畫",
    author: "Motion",
    source: "https://github.com/motiondivision/motion",
    license: "MIT",
    licenseUrl: "https://github.com/motiondivision/motion/blob/main/LICENSE.md",
  },
];
