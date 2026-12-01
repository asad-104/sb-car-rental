import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // The design kit (tasteskill) ships as plain files; it is not our code.
    "public/assets/**",
    ".taste-skill/**",
  ]),
  {
    // Pages built on the design kit link with plain <a> on purpose: each page is a full load, so the kit's scripts
    // (loaded by KitScripts) run once per page. The kit's stylesheets must load as ordered <link>s in the root layout.
    files: ["app/page.tsx", "app/_components/site-*.tsx", "app/cars/**", "app/credits/**", "app/layout.tsx"],
    rules: {
      "@next/next/no-html-link-for-pages": "off",
      "@next/next/no-css-tags": "off",
      "@next/next/no-page-custom-font": "off",
    },
  },
]);

export default eslintConfig;
