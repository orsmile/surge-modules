import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

mkdirSync("dist/loon", { recursive: true });
for (const dir of ["scripts", "modules"]) {
  cpSync(dir, "dist/" + dir, { recursive: true });
}

// Both clients support the same Host syntax.
cpSync("modules/hinet-fastly-tokyo.module", "dist/loon/hinet-fastly-tokyo.plugin");

const maps = "google-maps-to-apple-maps";
const moduleText = readFileSync("modules/" + maps + ".module", "utf8").replaceAll("\r\n", "\n");
const plugin = moduleText.replace(/^(.+?) = type=(.+)$/gm, (_, tag, spec) => {
  const [type, ...args] = spec.split(",");
  const options = Object.fromEntries(args.map(arg => {
    const at = arg.indexOf("=");
    return [arg.slice(0, at), arg.slice(at + 1)];
  }));
  if (!["generic", "http-request"].includes(type) || !options["script-path"] || !options.timeout) {
    throw new Error("Unsupported map script: " + spec);
  }
  const trigger = type === "generic" ? "generic" : "request if ${url} ~= /" + options.pattern + "/";
  return trigger + " then script(" + JSON.stringify(options["script-path"]) +
    ") with tag=" + JSON.stringify(tag) + ", timeout=" + options.timeout;
}).replace("hostname = %APPEND% ", "hostname = ");
writeFileSync("dist/loon/" + maps + ".plugin", plugin);
