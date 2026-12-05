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
    name: "Choose your character!",
    what: "人生的四個角色（動畫與造型）",
    author: "anaruedalastra（Rive 社群）",
    source: "https://rive.app/marketplace/22316-41815-choose-your-character/",
    license: "CC BY",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes: "只留下四個人物（選角畫面與其他圖層都拿掉）；臉的下緣改圓；背景和上衣改成 Finline 的顏色。",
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
