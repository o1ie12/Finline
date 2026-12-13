# Finline landing v2 prototype (reference only)

Open `index.html` in Chrome to see it. Source: `template.html` (markup + CSS) and `src/` (main.js = all motion and playtests, scene.js = hero three.js floor, atlas.js = the drawn objects).
Rebuild: `npm i gsap@3.15.1 lenis@1.3.30 three@0.187.0 esbuild` then `node build.mjs` (it inlines the bundle into index.html).
Do not ship or import this folder. Port it to React per finline-landing-v2-spec.md.
