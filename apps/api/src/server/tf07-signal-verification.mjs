#!/usr/bin/env node
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const repository = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const launcher = join(repository, "apps/api/src/server/tf07-lifecycle.mjs");
const runtimePrefix = "furniture-tf07-runtime-";
const required = ["TF07_WEB_ORIGIN", "TF07_API_ORIGIN", "TF07_DRAFT_ID", "TF07_POST_ID", "TF07_PROPOSAL_ID"];
const childProgram = "const fs=require('node:fs');const marker=process.env.TF07_SIGNAL_MARKER;for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{fs.writeFileSync(marker,signal);process.exit(0)});console.log('TF07_CHILD_SIGNAL_READY');setInterval(()=>{},1000);";

function fail(message) { throw new Error(`TF07_SIGNAL_VERIFY_FAILED:${message}`); }
function runtimeDirectories(entries) { return new Set(entries.filter((entry) => entry.startsWith(runtimePrefix))); }
function stopProcess(child) { if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL"); }

async function waitFor(predicate, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 25));
  }
  fail(`TIMEOUT:${label}`);
}

async function rejected(origin) {
  try { await fetch(origin); return false; } catch { return true; }
}

async function verifySignal(signal) {
  const before = runtimeDirectories(await readdir(tmpdir()));
  const proofDirectory = await mkdtemp(join(tmpdir(), "furniture-tf07-signal-proof-"));
  const marker = join(proofDirectory, "child-signal.txt");
  const child = spawn(process.execPath, [launcher, "--", process.execPath, "-e", childProgram], {
    cwd: repository,
    env: { ...process.env, TF07_SIGNAL_MARKER: marker },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  const values = {};
  const completion = new Promise((resolveExit, rejectExit) => {
    child.once("error", rejectExit);
    child.once("exit", (code, exitedBySignal) => resolveExit({ code, signal: exitedBySignal }));
  });
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
    for (const line of stdout.split("\n")) {
      const match = /^(TF07_[A-Z_]+)=(.+)$/.exec(line);
      if (match) values[match[1]] = match[2];
    }
  });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  try {
    await waitFor(() => required.every((name) => typeof values[name] === "string") && stdout.includes("TF07_CHILD_SIGNAL_READY"), 15_000, `${signal}:runtime-and-child-ready`);
    const post = await fetch(`${values.TF07_API_ORIGIN}/api/v1/posts/${values.TF07_POST_ID}`);
    if (!post.ok) fail(`${signal}:api-before-signal:${post.status}`);
    if (!child.kill(signal)) fail(`${signal}:launcher-signal-not-delivered`);
    const exited = await completion;
    const expectedCode = signal === "SIGINT" ? 130 : 143;
    if (exited.code !== expectedCode || exited.signal !== null) fail(`${signal}:launcher-exit:${exited.code ?? exited.signal ?? "unknown"}`);
    if (await readFile(marker, "utf8") !== signal) fail(`${signal}:child-did-not-receive-signal`);
    const released = await Promise.all([values.TF07_API_ORIGIN, values.TF07_WEB_ORIGIN].map(rejected));
    if (!released[0]) fail(`${signal}:api-port-still-open`);
    if (!released[1]) fail(`${signal}:web-port-still-open`);
    const after = runtimeDirectories(await readdir(tmpdir()));
    for (const entry of after) if (!before.has(entry)) fail(`${signal}:temporary-runtime-left:${entry}`);
    return 12;
  } catch (error) {
    stopProcess(child);
    try { await completion; } catch { /* preserve the verification failure */ }
    throw new Error(`${error instanceof Error ? error.message : String(error)} stderr=${stderr}`);
  } finally {
    await rm(proofDirectory, { recursive: true, force: true });
  }
}

const assertions = (await verifySignal("SIGINT")) + (await verifySignal("SIGTERM"));
process.stdout.write(`TF-07 signal lifecycle: ${assertions} assertions passed\n`);
