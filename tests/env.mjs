/**
 * Loaded before every test file (package.json "test"). next.config.ts turns
 * 人生 on by default; the test runner does not read that file, so the flag is
 * set here the same way. An explicit value in the shell still wins.
 */
process.env.NEXT_PUBLIC_LIFE_MAIN ??= "1";
