import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";

const read = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8");
const { dependencies } = JSON.parse(read("./package.json"));
const fonts = Object.keys(dependencies).filter((name) =>
  name.startsWith("@fontsource"),
);

// Inline effects to avoid separate media requests in both dev and production.
const effects = Object.fromEntries(
  ["keys", "tap", "error", "pop", "success", "end"].map((name) => {
    const override = new URL(`./local-audio/${name}.wav`, import.meta.url);
    const bundled = new URL(`./src/audio/${name}.wav`, import.meta.url);
    return [
      name,
      readFileSync(existsSync(override) ? override : bundled, "base64"),
    ];
  }),
);

export default defineConfig({
  base: "./",
  build: { license: { fileName: "DEPENDENCIES.md" } },
  define: { __LOOPI_EFFECTS__: JSON.stringify(effects) },
  plugins: [
    {
      name: "distribution-licenses",
      generateBundle() {
        const notices = fonts.map(
          (name) => name + "\n\n" + read(`./node_modules/${name}/LICENSE`),
        );
        this.emitFile({
          type: "asset",
          fileName: "LICENSES.txt",
          source: [read("./LICENSE"), ...notices].join("\n\n"),
        });
      },
    },
  ],
});
