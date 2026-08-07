import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // react-hooks/immutability is a React Compiler-optimizability check —
  // meaningless for mobile/, which is a React Native app never run through
  // the Next.js/React Compiler pipeline. It also has no way to know that
  // react-native-reanimated's `useSharedValue().value = ...` is the
  // library's actual, documented API (mutating a plain ref-like container
  // outside React's render cycle on purpose, for 60fps UI-thread
  // animations) rather than a hook-immutability bug — so it false-positives
  // on every reanimated animation in the app.
  {
    files: ["mobile/**/*.ts", "mobile/**/*.tsx"],
    rules: {
      "react-hooks/immutability": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
