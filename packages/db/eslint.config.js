import base from "@pelican/eslint-config/base";

export default [
  ...base,
  {
    ignores: ["src/generated/**", "prisma/migrations/**"],
  },
];
