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
  /** Link text for the source when the address itself shouldn't be shown (default: the address). */
  sourceLabel?: string;
  license: string;
  licenseUrl: string;
  /** What we changed, as CC BY asks. */
  changes?: string;
}

export const CREDITS: Credit[] = [
  {
    name: "Interactive character",
    what: "人生角色的身體與動作",
    author: "baitangzi20041012（Rive 社群）",
    source: "https://rive.app/marketplace/15790-29762-interactive-duolingo-character/",
    sourceLabel: "Rive 社群上的原始檔",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes: "原本的頭拿掉，換成下面四個人物的頭；手和上衣換成每個人物的顏色；男生角色改成較寬的上身、較粗的手腳、直筒長褲和不同的鞋子，站姿改成雙腳打開、身體站直。骨架和動作（待機、揮手、緊張）沒有改。",
  },
  {
    name: "Choose your character!",
    what: "人生角色的四個頭",
    author: "anaruedalastra（Rive 社群）",
    source: "https://rive.app/marketplace/22316-41815-choose-your-character/",
    license: "CC BY",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes: "只用四個人物的頭（選角畫面、身體與其他圖層都拿掉）；臉的下緣改圓；背景和上衣改成 Finline 的顏色；Ian 的膚色改深一點；男生的眼皮拿掉、嘴巴擺正。",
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
  {
    name: "Noto Sans TC（思源黑體）",
    what: "所有中文字",
    author: "Google、Adobe",
    source: "https://fonts.google.com/noto/specimen/Noto+Sans+TC",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://openfontlicense.org/open-font-license-official-text/",
  },
  {
    name: "Barlow、Barlow Condensed",
    what: "英文字母和數字，捷運站名牌",
    author: "Jeremy Tribby",
    source: "https://github.com/jpt/barlow",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://github.com/jpt/barlow/blob/main/OFL.txt",
  },
  {
    name: "IBM Plex Mono",
    what: "帳本上的金額",
    author: "IBM",
    source: "https://github.com/IBM/plex",
    license: "SIL Open Font License 1.1",
    licenseUrl: "https://github.com/IBM/plex/blob/master/LICENSE.txt",
  },
];
