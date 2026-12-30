// Controls a temporary Chrome through its DevTools protocol, without extra dependencies.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Readable, Writable } from "node:stream";

const CHROME_PATH =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

interface Size {
  width: number;
  height: number;
  scale?: number;
}

interface Reply {
  id?: number;
  result?: unknown;
  error?: { message: string };
}

export interface Page {
  evaluate: <T>(expression: string) => Promise<T>;
  reload: () => Promise<void>;
  setHtml: (html: string) => Promise<void>;
  capture: (size: Size, transparent?: boolean) => Promise<Buffer>;
}

export interface Browser {
  loadExtension: (folder: string) => Promise<string>;
  open: (url: string, width?: number) => Promise<Page>;
}

// Uses an empty profile, so nothing personal can appear in an image, and deletes it after.
export async function withChrome(task: (browser: Browser) => Promise<void>): Promise<void> {
  const profile = mkdtempSync(join(tmpdir(), "store-images-"));
  const chrome = spawn(
    CHROME_PATH,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      "--enable-unsafe-extension-debugging",
      "--no-first-run",
      "--use-mock-keychain",
      "--force-color-profile=srgb",
      "--lang=en-US",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
  );
  const exited = new Promise<void>((resolve, reject) => {
    chrome.once("exit", () => resolve());
    chrome.once("error", reject);
  });
  const send = connect(chrome.stdio[3] as Writable, chrome.stdio[4] as Readable);
  try {
    await Promise.race([
      task(createBrowser(send)),
      exited.then(() => Promise.reject(new Error("Chrome closed too early"))),
    ]);
  } finally {
    chrome.kill();
    await exited.catch(() => undefined);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

type Send = <T>(method: string, params?: object, sessionId?: string) => Promise<T>;

// Messages are JSON texts that end with a null character.
function connect(input: Writable, output: Readable): Send {
  const waiting = new Map<number, (reply: Reply) => void>();
  let lastId = 0;
  let received = "";
  output.setEncoding("utf8");
  output.on("data", (chunk: string) => {
    const parts = (received + chunk).split("\0");
    received = parts.pop() ?? "";
    for (const part of parts) {
      const reply = JSON.parse(part) as Reply;
      if (reply.id !== undefined) waiting.get(reply.id)?.(reply);
    }
  });
  return <T>(method: string, params: object = {}, sessionId?: string) =>
    new Promise<T>((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, ({ result, error }) => {
        waiting.delete(id);
        if (error) reject(new Error(`${method}: ${error.message}`));
        else resolve(result as T);
      });
      input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
}

function createBrowser(send: Send): Browser {
  return {
    async loadExtension(path) {
      return (await send<{ id: string }>("Extensions.loadUnpacked", { path })).id;
    },
    async open(url, width = 800) {
      const { targetId } = await send<{ targetId: string }>("Target.createTarget", { url });
      const { sessionId } = await send<{ sessionId: string }>("Target.attachToTarget", {
        targetId,
        flatten: true,
      });
      const call: Send = (method, params) => send(method, params, sessionId);
      await call("Emulation.setLocaleOverride", { locale: "en-US" });
      await setSize(call, { width, height: 600 });
      await settle();
      return createPage(call);
    },
  };
}

function createPage(call: Send): Page {
  return {
    async evaluate<T>(expression: string) {
      const { result, exceptionDetails } = await call<{
        result: { value: T };
        exceptionDetails?: { text: string; exception?: { description?: string } };
      }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      }
      return result.value;
    },
    async reload() {
      await call("Page.reload");
      await settle();
    },
    async setHtml(html) {
      const { frameTree } = await call<{ frameTree: { frame: { id: string } } }>(
        "Page.getFrameTree",
      );
      await call("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
      await settle();
    },
    async capture(size, transparent = false) {
      await setSize(call, size);
      await call(
        "Emulation.setDefaultBackgroundColorOverride",
        transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {},
      );
      const { data } = await call<{ data: string }>("Page.captureScreenshot", { format: "png" });
      return Buffer.from(data, "base64");
    },
  };
}

async function setSize(call: Send, { width, height, scale = 1 }: Size): Promise<void> {
  await call("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: scale,
    mobile: false,
  });
}

// Longer than the 0.5 seconds during which new buttons are inactive and look pale.
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 900));
}
