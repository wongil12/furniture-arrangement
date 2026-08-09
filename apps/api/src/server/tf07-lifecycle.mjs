#!/usr/bin/env node
import { mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const repository = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const temporary = await mkdtemp(join(tmpdir(), "furniture-tf07-runtime-"));
const output = join(temporary, "out");

class SignalTermination extends Error {
  constructor(signal) {
    super(`TF07_LIFECYCLE_TERMINATED:${signal}`);
    this.signal = signal;
  }
}

function run(command, args, options = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, args, { cwd: repository, stdio: "inherit", ...options });
    child.once("error", rejectRun);
    child.once("exit", (code, signal) => code === 0 ? resolveRun() : rejectRun(new Error(`TF07_LIFECYCLE_COMMAND_FAILED:${command}:${code ?? signal ?? "unknown"}`)));
  });
}

async function runBoundedChild(command, args, environment) {
  let child = null;
  let requestedSignal = null;
  let forceStop = null;
  const onSignal = (signal) => {
    if (requestedSignal !== null) return;
    requestedSignal = signal;
    if (child && child.exitCode === null && child.signalCode === null) child.kill(signal);
    forceStop = setTimeout(() => {
      if (child && child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    }, 5_000);
    forceStop.unref();
  };
  const onSigint = () => onSignal("SIGINT");
  const onSigterm = () => onSignal("SIGTERM");
  process.once("SIGINT", onSigint);
  process.once("SIGTERM", onSigterm);
  try {
    const result = await new Promise((resolveChild, rejectChild) => {
      child = spawn(command, args, { cwd: repository, stdio: "inherit", env: environment });
      child.once("error", rejectChild);
      child.once("exit", (code, signal) => resolveChild({ code, signal }));
    });
    if (requestedSignal !== null) throw new SignalTermination(requestedSignal);
    if (result.code !== 0) throw new Error(`TF07_LIFECYCLE_COMMAND_FAILED:${command}:${result.code ?? result.signal ?? "unknown"}`);
  } finally {
    process.removeListener("SIGINT", onSigint);
    process.removeListener("SIGTERM", onSigterm);
    if (forceStop !== null) clearTimeout(forceStop);
  }
}

async function linkPackageModules() {
  for (const app of ["api", "web"]) {
    const target = join(output, "apps", app, "node_modules");
    await symlink(join(repository, "apps", app, "node_modules"), target, "dir");
  }
}

async function compile() {
  await run(process.execPath, [
    join(repository, "node_modules/typescript/bin/tsc"), "--ignoreConfig", "--target", "ES2024", "--lib", "ES2024,DOM,DOM.Iterable", "--module", "NodeNext", "--moduleResolution", "NodeNext", "--strict", "--noUncheckedIndexedAccess", "--exactOptionalPropertyTypes", "--useUnknownInCatchVariables", "--verbatimModuleSyntax", "--isolatedModules", "--skipLibCheck", "false", "--forceConsistentCasingInFileNames", "--rootDir", repository, "--outDir", output,
    join(repository, "apps/api/src/server/tf07-runtime.ts"),
  ]);
  await linkPackageModules();
}

function emit(environment) {
  for (const [name, value] of Object.entries(environment)) process.stdout.write(`${name}=${value}\n`);
}

async function main() {
  await compile();
  const runtimeModule = await import(pathToFileURL(join(output, "apps/api/src/server/tf07-runtime.js")).href);
  if (process.argv[2] === "--verify") {
    const assertions = await runtimeModule.verifyTf07ComposedRuntime();
    process.stdout.write(`TF-07 composed runtime: ${assertions} assertions passed\n`);
    return;
  }
  const runtime = await runtimeModule.startTf07ComposedRuntime();
  emit(runtime.environment);
  try {
    const separator = process.argv.indexOf("--");
    if (separator >= 0) {
      const command = process.argv[separator + 1];
      if (!command) throw new Error("TF07_LIFECYCLE_CHILD_COMMAND_REQUIRED");
      await runBoundedChild(command, process.argv.slice(separator + 2), { ...process.env, ...runtime.environment });
      return;
    }
    await new Promise((resolveWait) => {
      const stop = () => resolveWait();
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    });
  } finally {
    await runtime.close();
  }
}

let exitCode = 0;
try {
  await main();
} catch (error) {
  if (error instanceof SignalTermination) exitCode = error.signal === "SIGINT" ? 130 : 143;
  else {
    exitCode = 1;
    console.error(error);
  }
} finally {
  await rm(temporary, { recursive: true, force: true });
}
process.exitCode = exitCode;
