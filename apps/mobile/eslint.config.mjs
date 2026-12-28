import reactInternal from "@pelican/eslint-config/react-internal";

export default [
  ...reactInternal,
  {
    ignores: [".expo/**", "dist/**", "babel.config.js", "metro.config.js"],
  },
];
