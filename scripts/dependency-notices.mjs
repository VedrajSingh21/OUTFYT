import {
  readFileSync,
  readdirSync,
  existsSync,
  statSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import path from "node:path";
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const output = [
  "OUTFYT third-party software notices",
  "Generated from the installed lockfile packages. Upstream notices are preserved below.",
];
for (const [name, value] of Object.entries(lock.packages || {})) {
  if (
    !name ||
    !name.startsWith("node_modules/") ||
    !existsSync(path.join(name, "package.json"))
  )
    continue;
  const pkg = JSON.parse(readFileSync(path.join(name, "package.json"), "utf8"));
  output.push(
    `\n===== ${pkg.name} ${pkg.version} | ${JSON.stringify(pkg.license || value.license || "See upstream")} =====`,
  );
  for (const filename of readdirSync(name).filter((x) =>
    /^(license|licence|notice|copying|copyright)([.-].*)?$/i.test(x),
  )) {
    const source = path.join(name, filename);
    if (statSync(source).isFile())
      output.push(`${filename}:\n${readFileSync(source, "utf8")}`);
  }
}
output.push(
  "\n===== Vendored UI / original project =====",
  readFileSync("licenses/shadcn-MIT.txt", "utf8"),
  readFileSync("ATTRIBUTIONS.md", "utf8"),
);
writeFileSync("dist/THIRD_PARTY_NOTICES.txt", output.join("\n"));
copyFileSync("LICENSE", "dist/LICENSE.txt");
