import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const children = [];

function run(name, cmd, args, cwd) {
  const child = spawn(cmd, args, { cwd, stdio: "inherit", env: { ...process.env, FORCE_COLOR: "1" } });
  child.on("exit", (code) => {
    if (code && code !== 0) console.error(`[${name}] exited with ${code}`);
  });
  children.push(child);
}

run("api", process.execPath, ["--watch", "server/index.mjs"], root);
run("web", "npm", ["--prefix", "web", "run", "dev"], root);

function stop() {
  for (const c of children) c.kill("SIGTERM");
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
