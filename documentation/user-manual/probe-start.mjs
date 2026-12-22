import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("response", async (response) => {
  if (response.url().includes("/api/sky/")) {
    const text = await response.text().catch(() => "");
    console.log(response.status(), response.url(), text.slice(0, 300));
  }
});
await page.goto("http://localhost:3010/login");
await page.locator("form input").nth(0).fill("admin");
await page.locator("form input").nth(1).fill("2456");
await page.getByRole("button", { name: "Sign in" }).click();
await page.waitForURL("**/dashboard");
await page.goto("http://localhost:3010/production/cmxykkexn002e94vhthtcaji0");
await page.waitForTimeout(1000);
await page.getByRole("button", { name: "Start production" }).click();
await page.waitForTimeout(2000);
console.log(await page.locator("main").innerText());
await browser.close();
