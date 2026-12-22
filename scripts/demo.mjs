import * as esbuild from "esbuild";
import { readFileSync as read, writeFileSync as write } from "node:fs";
import { resolve } from "node:path";
const cwd = resolve(".");
const asset = (path) =>
  "data:image/svg+xml;base64," + read(cwd + "/public/" + path).toString("base64");
const out = await esbuild.build({
  stdin: {
    contents:
      'import { createRoot } from "react-dom/client";import Workspace from "./app/Workspace";createRoot(document.getElementById("root")).render(<Workspace offline/>);',
    loader: "tsx",
    resolveDir: cwd,
  },
  write: false,
  bundle: true,
  jsx: "automatic",
  minify: true,
  tsconfig: cwd + "/tsconfig.json",
  alias: { "@": cwd },
  define: { "process.env.NODE_ENV": '"production"' },
});
const js = out.outputFiles[0].text
  .replaceAll("/favicon.svg", asset("favicon.svg"))
  .replaceAll("</script", "<\\/script");
const font = (name) =>
  "@font-face{font-family:'Manrope Variable';font-weight:200 800;src:url(data:font/woff2;base64," +
  read(
    cwd + "/node_modules/@fontsource-variable/manrope/files/manrope-" + name + "-wght-normal.woff2",
  ).toString("base64") +
  ") format('woff2');unicode-range:" +
  (name === "latin"
    ? "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-21FF"
    : "U+0400-052F,U+20BD,U+2116") +
  ";}";
const css = read(cwd + "/app/globals.css", "utf8").replace(
  '@import "@fontsource-variable/manrope";',
  font("latin") + font("cyrillic"),
);
const html =
  '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'"><title>Итог · Демо</title><link rel="icon" href="' +
  asset("favicon.svg") +
  '"><style>' +
  css +
  '</style></head><body><div id="root"></div><script>' +
  js +
  "</script></body></html>";
write("index.html", html);
