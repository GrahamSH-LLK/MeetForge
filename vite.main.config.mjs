import { defineConfig } from 'vite';
import native from 'vite-plugin-native'

// https://vitejs.dev/config
export default defineConfig({
  plugins: [],

  build: {
    commonjsOptions: {
      ignoreDynamicRequires: ["@libsql/darwin-arm64"],
    },

    rollupOptions: {
      external: [
        "better-sqlite3",
        "@electric-sql/pglite",
        "pg",
        "postgres",
        "@vercel/postgres",
        "@neondatabase/serverless",
        "mysql2/promise",
        "mysql2",
        "@planetscale/database",
        "@libsql/client",
        "@aws-sdk/client-rds-data",
        "@libsql/darwin-arm64",
        "bufferutil",
        "utf-8-validate",    // holy shit
      ],
    },
  },
});
