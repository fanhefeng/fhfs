import { expect, test } from "@playwright/test";

test("data saver waits for consent and a failed Nest original can use its local controls", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { saveData: true },
    });
  });
  // Exercise the native frame lifecycle without depending on a GPU in CI.
  let visits = 0;
  await page.route("**/lab-scenes/024/**", (route) => {
    visits++;
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html>
      <html lang="en"><button>Return focus</button><button>Simulate error</button><script>
      const notify = type => parent.postMessage({channel:"fhfs-lab-scene",type},location.origin);
      addEventListener("message", e => {
        if(e.data?.type==="configure") document.body.dataset.paused=String(e.data.paused);
      });
      const [leave,fail]=document.querySelectorAll("button");
      leave.onclick=()=>notify("escape"); fail.onclick=()=>notify("error"); notify("ready");
      </script></html>`,
    });
  });
  await page.goto("/en/lab/nest");
  const host = page.locator('.cv-original[data-day="024"]');
  await expect(host.getByRole("button", { name: "Run the original" })).toBeVisible();
  await expect(host.locator("iframe")).toHaveCount(0);
  expect(visits).toBe(0);
  await host.getByRole("button", { name: "Run the original" }).click();
  const frame = host.frameLocator("iframe");
  await expect(host.locator("iframe")).toHaveAttribute("src", "/lab-scenes/024/?embed=1&lang=en");
  await expect(frame.locator("body")).toHaveAttribute("data-paused", "true");
  await host.getByRole("button", { name: "Play motion" }).click();
  await expect(frame.locator("body")).toHaveAttribute("data-paused", "false");
  await frame.getByRole("button", { name: "Return focus" }).click();
  await expect(host.getByRole("button", { name: "Pause motion" })).toBeFocused();
  await frame.getByRole("button", { name: "Simulate error" }).click();
  await expect(host.locator("iframe")).toHaveCount(0);
  await expect(host.locator(".nest-study")).toBeVisible();
  await host.getByRole("button", { name: "Retry original" }).click();
  await expect(host.getByRole("button", { name: "Pause motion" })).toBeVisible();
  expect(visits).toBe(2);
});

test.describe("server-rendered study posters", () => {
  test.use({ javaScriptEnabled: false });
  test("the original and Nest have a readable still before the renderer runs", async ({ page }) => {
    for (const slug of ["membrane", "nest"]) {
      await page.goto("/zh/lab/" + slug);
      const poster = page.locator(".cv-original-stage > img");
      await expect(poster).toBeVisible();
      await expect(poster).toHaveAttribute("alt", /\S/);
      await expect(page.locator(".cv-original-frame")).toHaveCount(0);
      await expect(page.getByText("启用 JavaScript 可操作这件作品。")).toBeVisible();
    }
  });
});
