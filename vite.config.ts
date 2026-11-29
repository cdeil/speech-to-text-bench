import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: { ignorePatterns: ["dist/**", "site/data/**", "research/**", "**/*.md"], printWidth: 108 },
  lint: { ignorePatterns: ["dist/**", "research/**"] },
});
