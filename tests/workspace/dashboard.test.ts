import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { chromium, type Browser, type Page } from "playwright";
import { beforeAll, expect, it, vi } from "vitest";
import { DATA_SOURCE_PREFERENCE_KEY } from "~/lib/career-ops/data-source";
import type { FileSystemHandlePermissionMixin } from "~/lib/local-repo/file-system-types";
import { setupPrompt } from "~/lib/career-ops/setup";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";

const files = Object.fromEntries(
  ["applications.md", "pipeline.md"].map((name) => [
    "data/" + name,
    readFileSync("tests/workspace/fixture/data/" + name, "utf8"),
  ]),
);
const name = "syntheticfixturewithalongunbrokenrepositoryname";
const repo = { owner: "example", name, fullName: "example/" + name };
const repositories = [
  { id: 1, owner: "example", name: "empty", fullName: "example/empty" },
  { ...repo, id: 2 },
];
let installed = true;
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
  getInstallationConnection: () =>
    !installed
      ? null
      : {
          installationId: 1,
          repositories,
          connectedAt: "2026-03-01T00:00:00Z",
        },
}));
vi.mock("~/server/github/user-access-token", () => ({
  getGitHubUserAccessToken: () => "synthetic",
}));
vi.mock("~/server/github/connect-installation", () => ({
  syncInstallationFromGitHub: () =>
    !installed
      ? { ok: false, code: "no-installation" }
      : {
          ok: true,
          installationId: 1,
          repositories,
          action: "updated",
        },
}));
vi.mock("~/server/github/api", () => ({
  readRepositoryFile: (_id: number, fullName: string, path: string) =>
    fullName === repo.fullName ? (files[path] ?? null) : null,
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
  await page
    .locator("#dashboard-overview")
    .getByText("Read-only", { exact: true })
    .waitFor();
  expect(await page.getByRole("button", { name: "Add URL" }).count()).toBe(0);
  expect(
    await tracker.getByRole("button", { name: "Applied", exact: true }).count(),
  ).toBe(0);
  await tracker.getByRole("cell", { name: "Applied", exact: true }).waitFor();
  const pipeline = page.locator("#dashboard-pipeline");
  await pipeline.getByText("1 pending", { exact: true }).waitFor();
  await tracker.getByRole("link", { name: "Test Engineer" }).waitFor();
  const entry = pipeline
    .getByRole("listitem")
    .filter({ hasText: "Daybreak QA" });
  expect(await entry.count()).toBe(1);
  expect(await entry.textContent()).toContain("Platform Engineer");
  for (const element of [
    entry.locator("span"),
    page.locator("#dashboard-overview h2"),
    page.locator("html"),
  ]) {
    expect(
      await element.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(0);
  }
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

for (const { source, width } of [
  { source: "local", width: 1440 },
  { source: "local", width: 390 },
  { source: "local", width: 320 },
  { source: "github", width: 1440 },
  { source: "github", width: 390 },
  { source: "github", width: 320 },
]) {
  it(
    source +
      " " +
      width +
      " opens and reloads one application and one pending job",
    async () => {
      const context = await browser.newContext({
        serviceWorkers: "block",
        viewport: { width, height: width === 1440 ? 900 : 844 },
        isMobile: width < 768,
        hasTouch: width < 768,
      });
      try {
        const page = await context.newPage();
        page.setDefaultTimeout(7500);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        const github = source === "github";
        // A signed-in user can still have a saved repository cookie after uninstall.
        const disconnected = !github && width === 320;
        installed = !disconnected;
        let reads = 0;
        await context.route("**/*", async (route) => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.origin !== origin) return route.abort();
          if (url.pathname === "/api/auth/get-session")
            return route.fulfill({
              body: JSON.stringify(github || disconnected ? session : null),
              contentType: "application/json",
            });
          if (
            url.pathname.startsWith("/api/trpc/") &&
            (github || disconnected) &&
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
              onError: ({ path, error }) => {
                if (
                  disconnected &&
                  path === "github.syncInstallation" &&
                  error.code === "NOT_FOUND"
                )
                  return;
                errors.push(String(path) + " " + error.code);
              },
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
        await page.addInitScript(
          ({ data, width }) => {
            const observeMode = (mode?: string) => {
              if (mode && mode !== "read")
                sessionStorage.setItem("unexpected-permission", mode);
            };
            const prototype =
              FileSystemHandle.prototype as unknown as FileSystemHandlePermissionMixin;
            for (const method of [
              "queryPermission",
              "requestPermission",
            ] as const) {
              const original = prototype[method];
              prototype[method] = function (options) {
                observeMode(options?.mode);
                return original.call(this, options);
              };
            }
            let denied = true;
            window.showDirectoryPicker = async (options) => {
              observeMode(options?.mode);
              if (denied) {
                denied = false;
                throw new DOMException(
                  "Test access denied.",
                  "NotAllowedError",
                );
              }
              const root = await navigator.storage.getDirectory();
              const folder = await root.getDirectoryHandle("workspace", {
                create: true,
              });
              const write = async (
                dir: FileSystemDirectoryHandle,
                name: string,
                text: string,
              ) => {
                const file = await dir.getFileHandle(name, { create: true });
                const stream = await file.createWritable();
                await stream.write(text);
                await stream.close();
              };
              let dir = folder;
              if (width === 320) {
                await write(folder, ".career-ops-data", "companion");
                dir = await folder.getDirectoryHandle("companion", {
                  create: true,
                });
              }
              if (width !== 390)
                dir = await dir.getDirectoryHandle("data", { create: true });
              for (const [path, text] of Object.entries(data))
                await write(dir, path.slice(5), text);
              return folder;
            };
          },
          { data: files, width },
        );
        if (!github) {
          await page.addInitScript(() => {
            Object.defineProperty(navigator, "clipboard", {
              value: {
                writeText: async () => {
                  throw new DOMException("Denied", "NotAllowedError");
                },
              },
            });
          });
        }
        await page.goto(origin);
        if (!github) {
          await page
            .getByRole("button", { name: "Copy setup prompt" })
            .press("Enter");
          const field = page.getByLabel("Setup prompt", { exact: true });
          await field.waitFor();
          expect(await field.inputValue()).toBe(setupPrompt);
          expect(
            await field.evaluate(
              (element: HTMLTextAreaElement) =>
                document.activeElement === element &&
                element.selectionStart === 0 &&
                element.selectionEnd === element.value.length,
            ),
          ).toBe(true);
          expect(
            await page
              .getByRole("link", { name: /^Open in (Codex|Cursor)$/ })
              .count(),
          ).toBe(0);
        }
        let start = Date.now();
        if (github) {
          await page
            .getByText("Previewing " + repo.fullName, { exact: true })
            .waitFor();
          start = Date.now();
          await page.getByRole("link", { name: "Open dashboard" }).click();
        } else {
          const open = page.getByRole("button", { name: "Open local folder" });
          await open.press("Enter");
          await page
            .getByRole("alert")
            .filter({ hasText: "Test access denied." })
            .waitFor();
          expect(page.url()).toBe(origin + "/");
          start = Date.now();
          await open.click();
        }
        await verifyDashboard(page);
        console.log(source, width, "dashboard ms", Date.now() - start);
        if (!github && width !== 1440) {
          // A stale preference after sign-out or uninstall must not prevent local restore.
          await page.evaluate(
            (key) => sessionStorage.setItem(key, "github"),
            DATA_SOURCE_PREFERENCE_KEY,
          );
        }
        await page.reload();
        await verifyDashboard(page);
        if (github) {
          expect(reads).toBeGreaterThan(0);
          if (width === 320) {
            await page.goto(origin);
            const open = page.getByRole("button", {
              name: "Open local folder",
            });
            await open.click();
            await page
              .getByRole("alert")
              .filter({ hasText: "Test access denied." })
              .waitFor();
            await open.click();
            await verifyDashboard(page);
            const heading = page.locator("#dashboard-overview h2");
            await expect.poll(() => heading.textContent()).toBe("workspace");
            for (const [source, label] of [
              ["GitHub", repo.fullName],
              ["local folder", "workspace"],
            ] as const) {
              await page.goto(origin);
              await page
                .getByRole("link", { name: "Open dashboard from GitHub" })
                .waitFor();
              await page
                .getByRole("link", { name: "Open dashboard from local folder" })
                .waitFor();
              await page
                .getByRole("link", { name: "Open dashboard from " + source })
                .press("Enter");
              await verifyDashboard(page);
              await expect.poll(() => heading.textContent()).toBe(label);
              await page.reload();
              await expect.poll(() => heading.textContent()).toBe(label);
            }
          }
        } else if (width === 390) {
          // A second checkout can have the same basename as the first one.
          await page.evaluate(
            (markdown) => {
              window.showDirectoryPicker = async () => {
                const root = await navigator.storage.getDirectory();
                const other = await root.getDirectoryHandle("other", {
                  create: true,
                });
                const folder = await other.getDirectoryHandle("workspace", {
                  create: true,
                });
                const file = await folder.getFileHandle("applications.md", {
                  create: true,
                });
                const stream = await file.createWritable();
                await stream.write(markdown);
                await stream.close();
                return folder;
              };
            },
            files["data/applications.md"]!.replace("Moonrise QA", "Sunrise QA"),
          );
          await page
            .getByRole("button", { name: "Change folder", exact: true })
            .click();
          const tracker = page.locator("#dashboard-tracker");
          await tracker.getByText("Sunrise QA", { exact: true }).waitFor();
          expect(
            await tracker.getByText("Moonrise QA", { exact: true }).count(),
          ).toBe(0);
          await page.reload();
          await tracker.getByText("Sunrise QA", { exact: true }).waitFor();
        } else if (width === 1440) {
          await page.evaluate(async () => {
            const root = await navigator.storage.getDirectory();
            const folder = await root.getDirectoryHandle("workspace");
            const data = await folder.getDirectoryHandle("data");
            const file = await data.getFileHandle("pipeline.md");
            const stream = await file.createWritable();
            await stream.write("# Pipeline\n\n## Pending\n\n## Processed\n");
            await stream.close();
          });
          await page
            .getByRole("button", { name: "Refresh", exact: true })
            .click();
          await page
            .getByText("No pending URLs in the pipeline inbox.")
            .waitFor();
          await page.goto(origin);
          await page
            .getByRole("button", { name: "Disconnect", exact: true })
            .click();
          const open = page.getByRole("button", { name: "Open local folder" });
          await open.waitFor();
          await page.evaluate(() => {
            window.showDirectoryPicker = async () => {
              const root = await navigator.storage.getDirectory();
              const folder = await root.getDirectoryHandle("empty", {
                create: true,
              });
              const file = await folder.getFileHandle("applications.md", {
                create: true,
              });
              const stream = await file.createWritable();
              await stream.write("# Applications\n");
              await stream.close();
              return folder;
            };
          });
          await open.click();
          await page
            .getByText("No applications in this repository yet.")
            .waitFor();
          expect(
            await page.getByText("Moonrise QA", { exact: true }).count(),
          ).toBe(0);
        }
        if (disconnected) {
          expect(reads).toBe(0);
          await page
            .getByRole("link", {
              name: "Connect GitHub repository",
              exact: true,
            })
            .waitFor();
        }
        expect(
          await page.evaluate(() =>
            sessionStorage.getItem("unexpected-permission"),
          ),
        ).toBeNull();
        expect(errors).toEqual([]);
      } finally {
        installed = true;
        await context.close();
      }
    },
  );
}
