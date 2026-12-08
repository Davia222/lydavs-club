import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The 3D scene and the input state are updated every frame on purpose (React Three Fiber
    // loops mutate three.js objects and a shared input object). React's "don't mutate" lint
    // rules are written for ordinary UI components, so they are relaxed for these folders only.
    files: ["components/avatar/**", "components/club/**"],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/refs": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "server/**"]),
]);

export default eslintConfig;
