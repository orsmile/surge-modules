import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

mkdirSync("dist/loon", { recursive: true });
for (const dir of ["scripts", "modules"]) {
  cpSync(dir, "dist/" + dir, { recursive: true });
}

// Both clients support the same Host syntax.
cpSync("modules/hinet-fastly-tokyo.module", "dist/loon/hinet-fastly-tokyo.plugin");

function convertSurgeModuleToLoonPlugin(moduleName) {
  const moduleText = readFileSync("modules/" + moduleName + ".module", "utf8").replaceAll("\r\n", "\n");
  const plugin = moduleText.replace(/^(.+?) = type=(.+)$/gm, (_, tag, spec) => {
    const [rawType, ...args] = spec.split(",");
    const type = rawType.trim();
    const options = Object.fromEntries(args.map(arg => {
      const at = arg.indexOf("=");
      return [arg.slice(0, at).trim(), arg.slice(at + 1).trim()];
    }));
    if (!["generic", "http-request", "http-response"].includes(type) || !options["script-path"]) {
      throw new Error("Unsupported script in " + moduleName + ": " + spec);
    }
    if ((type === "http-request" || type === "http-response") && !options.pattern) {
      throw new Error("Missing pattern in " + moduleName + ": " + spec);
    }
    const trigger = type === "generic"
      ? "generic"
      : (type === "http-response" ? "response" : "request") + " if ${url} ~= /" + options.pattern + "/";
    const attrs = ["tag=" + JSON.stringify(tag)];
    if (options["requires-body"]) attrs.push("requires_body=" + options["requires-body"]);
    if (options.timeout) attrs.push("timeout=" + options.timeout);
    return trigger + " then script(" + JSON.stringify(options["script-path"]) + ") with " + attrs.join(", ");
  }).replace("hostname = %APPEND% ", "hostname = ");
  writeFileSync("dist/loon/" + moduleName + ".plugin", plugin);
}

for (const moduleName of ["google-maps-to-apple-maps", "nccc-3d"]) {
  convertSurgeModuleToLoonPlugin(moduleName);
}
