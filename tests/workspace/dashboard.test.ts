import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { chromium, type Browser, type Page } from "playwright";
import { beforeAll, expect, it, vi } from "vitest";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";

const files = Object.fromEntries(
  ["applications.md", "pipeline.md"].map((name) => [
    "data/" + name,
    readFileSync("tests/workspace/fixture/data/" + name, "utf8"),
  ]),
);
const repo = { owner: "example", name: "private", fullName: "example/private" };
const session = {
  user: { id: "synthetic", name: "QA", email: "qa@example.invalid" },
  session: { id: "test", userId: "synthetic" },
};
vi.mock("server-only", () => ({}));
vi.mock("~/server/auth/session", () => ({ getSession: () => session }));
vi.mock("~/server/github/config", () => ({
  isGitHubAppConfigured: () => true,
}));
vi.mock("~/server/github/selected-repo", () => ({
  getSelectedRepoFromCookies: () => repo,
}));
vi.mock("~/server/github/installation-store", () => ({
  getInstallationConnection: () => ({
    installationId: 1,
    repositories: [{ ...repo, id: 1 }],
    connectedAt: "2026-03-01T00:00:00Z",
  }),
}));
vi.mock("~/server/github/user-access-token", () => ({
  getGitHubUserAccessToken: () => "synthetic",
}));
vi.mock("~/server/github/connect-installation", () => ({
  syncInstallationFromGitHub: () => ({
    ok: true,
    installationId: 1,
    repositories: [{ ...repo, id: 1 }],
    action: "updated",
  }),
}));
vi.mock("~/server/github/api", () => ({
  readRepositoryFile: (_id: number, _repo: string, path: string) =>
    files[path] ?? null,
  getRepositoryDefaultBranch: () => "main",
  listRepositoryContents: (_id: number, _repo: string, path: string) =>
    path === "data"
      ? Object.keys(files).map((path) => ({
          path,
          name: path.slice(5),
          type: "file",
        }))
      : [],
}));

let browser: Browser;
let origin: string;
beforeAll(async () => {
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  const env = {
    ...process.env,
    NODE_ENV: "production" as const,
    NEXT_TELEMETRY_DISABLED: "1",
    BETTER_AUTH_URL: "http://127.0.0.1",
    SKIP_ENV_VALIDATION: "1",
  };
  execFileSync(process.execPath, [next, "build"], {
    env,
    stdio: "inherit",
    timeout: 180000,
  });
  const server = spawn(
    process.execPath,
    [next, "start", "-H", "127.0.0.1", "-p", "0"],
    {
      env,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  try {
    origin = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Next startup timed out")),
        20000,
      );
      server.on("exit", () => {
        clearTimeout(timer);
        reject(new Error("Next exited before the browser tests started"));
      });
      server.stdout.on("data", (chunk: Buffer) => {
        const url = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
        if (url) {
          clearTimeout(timer);
          resolve(url);
        }
      });
    });
    browser = await chromium.launch();
  } catch (error) {
    server.kill();
    throw error;
  }
  return async () => {
    server.kill();
    await browser.close();
  };
});

async function verifyDashboard(page: Page) {
  await page.waitForURL(origin + "/dashboard");
  const tracker = page.locator("#dashboard-tracker");
  await tracker.scrollIntoViewIfNeeded();
  await tracker.getByText(/^1 scoped application ·/).waitFor();
  const company = tracker.getByText("Moonrise QA", { exact: true });
  await company.first().waitFor();
  expect(await company.count()).toBe(1);
  const pipeline = page.locator("#dashboard-pipeline");
  await pipeline.getByText("1 pending", { exact: true }).waitFor();
  expect(
    await pipeline
      .getByRole("listitem")
      .filter({ hasText: "Daybreak QA" })
      .count(),
  ).toBe(1);
}

it("rejects a repository outside the synthetic installation", async () => {
  const caller = appRouter.createCaller(
    await createTRPCContext({ headers: new Headers() }),
  );
  await expect(
    caller.github.getRepoData({
      owner: "other",
      name: "private",
      fullName: "other/private",
    }),
  ).rejects.toMatchObject({ code: "FORBIDDEN" });
});

for (const source of ["local", "github", "github mobile"]) {
  it(
    source + " opens and reloads one application and one pending job",
    async () => {
      const context = await browser.newContext({
        serviceWorkers: "block",
        ...(source === "github mobile"
          ? {
              viewport: { width: 390, height: 844 },
              isMobile: true,
              hasTouch: true,
            }
          : {}),
      });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(7500);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        const github = source.startsWith("github");
        let reads = 0;
        await context.route("**/*", async (route) => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.origin !== origin) return route.abort();
          if (url.pathname === "/api/auth/get-session")
            return route.fulfill({
              body: JSON.stringify(github ? session : null),
              contentType: "application/json",
            });
          if (
            url.pathname.startsWith("/api/trpc/") &&
            github &&
            (request.method() === "GET" ||
              url.pathname === "/api/trpc/github.syncInstallation")
          ) {
            if (url.pathname.includes("github.getRepoData")) reads++;
            const req = new Request(url, {
              method: request.method(),
              headers: request.headers(),
              body: request.postData(),
            });
            // Run the actual router, including its batched streaming protocol.
            const res = await fetchRequestHandler({
              endpoint: "/api/trpc",
              router: appRouter,
              onError: ({ path, error }) =>
                errors.push(String(path) + " " + error.code),
              req,
              createContext: () => createTRPCContext({ headers: req.headers }),
            });
            return route.fulfill({
              status: res.status,
              contentType:
                res.headers.get("content-type") ?? "application/json",
              body: await res.text(),
            });
          }
          if (url.pathname.startsWith("/api/")) {
            errors.push(url.pathname);
            return route.abort();
          }
          return route.continue();
        });
        // Only the picker is synthetic. Chromium persists actual handles in IndexedDB.
        if (!github)
          await page.addInitScript((data) => {
            let denied = false;
            window.showDirectoryPicker = async () => {
              if (!denied) {
                denied = true;
                throw new DOMException(
                  "Test access denied.",
                  "NotAllowedError",
                );
              }
              const root = await navigator.storage.getDirectory();
              const folder = await root.getDirectoryHandle("workspace", {
                create: true,
              });
              const dir = await folder.getDirectoryHandle("data", {
                create: true,
              });
              for (const [path, text] of Object.entries(data)) {
                const file = await dir.getFileHandle(path.slice(5), {
                  create: true,
                });
                const stream = await file.createWritable();
                await stream.write(text);
                await stream.close();
              }
              return folder;
            };
          }, files);
        await page.goto(origin);
        let start = Date.now();
        if (github)
          await page.getByRole("link", { name: "Open dashboard" }).click();
        else {
          const open = page.getByRole("button", { name: "Open local folder" });
          await open.click();
          await page
            .getByText("Test access denied.", { exact: false })
            .waitFor();
          expect(page.url()).toBe(origin + "/");
          start = Date.now();
          await open.click();
        }
        await verifyDashboard(page);
        console.log(source, "dashboard ms", Date.now() - start);
        await page.reload();
        await verifyDashboard(page);
        expect(errors).toEqual([]);
        if (github) expect(reads).toBeGreaterThan(0);
      } finally {
        await context.close();
      }
    },
  );
}
