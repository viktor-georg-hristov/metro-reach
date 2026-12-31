// Opens the real app in Chrome, uses it like a person would, and saves pictures in screenshots/.
import { expect, test } from "@playwright/test";

const LAPTOP = { width: 1360, height: 860 };
const PHONE = { width: 390, height: 844 };

async function open(page, size = LAPTOP) {
  await page.setViewportSize(size);
  await page.addInitScript(() => sessionStorage.setItem("opening", "seen")); // skip the opening
  await page.goto("/");
  await expect(page.locator("body")).toHaveAttribute("data-map", "ready", { timeout: 30_000 });
}

const picture = (page, name) => page.screenshot({ path: `screenshots/${name}.png` });

async function chooseStation(page, name) {
  const label = await page.locator("#find option", { hasText: name }).first().textContent();
  await page.locator("#find").selectOption({ label });
  await page.waitForTimeout(3500); // the map flies there
}

test("the opening plays, then the map opens by itself", async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  await page.goto("/");
  await expect(page.locator("#opening")).toBeVisible();
  await page.waitForTimeout(2600);
  await picture(page, "1-opening");
  await expect(page.locator("#opening")).toHaveCount(0);
});

test("the page never scrolls on a laptop", async ({ page }) => {
  await open(page);
  await picture(page, "2-map");
  const moved = await page.evaluate(() => {
    scrollTo(500, 500);
    return [scrollX, scrollY];
  });
  expect(moved).toEqual([0, 0]);
});

test("5, 10 and 15 change the result", async ({ page }) => {
  await open(page);
  await expect(page.locator("#percent")).toHaveText("27%");
  await page.locator("#minutes button[value='5']").click();
  await expect(page.locator("#percent")).toHaveText("8,9%");
  await page.locator("#minutes button[value='15']").click();
  await expect(page.locator("#percent")).toHaveText("40,4%");
  await expect(page.locator("#legend-near")).toHaveText("до 15 мин пеша");
  await page.waitForTimeout(500);
  await picture(page, "3-fifteen-minutes");
});

test("a click on the map measures the walk", async ({ page }) => {
  await open(page);
  await page.mouse.click(480, 620); // the foot of Vitosha, far from any station
  await expect(page.locator("#result-title")).toHaveText("Над 15 минути пеша");
  await expect(page.locator("#result-text")).toContainText("Най-близка по права линия");
  await expect(page.locator(".pin")).toBeVisible();
  await page.waitForTimeout(500);
  await picture(page, "4-place");
  await page.locator("#close").click();
  await expect(page.locator("#start")).toBeVisible();
  await expect(page.locator(".pin")).toHaveCount(0);
});

test("a station shows its trains", async ({ page }) => {
  await open(page);
  await chooseStation(page, "Опълченска");
  await expect(page.locator("#result-title")).toHaveText("Опълченска");
  await expect(page.locator("#directions li")).toHaveCount(4);
  await expect(page.locator("#directions")).toContainText("на ~6 мин");
  await picture(page, "5-station");
});

test("EN changes every word", async ({ page }) => {
  await open(page);
  await chooseStation(page, "Сердика");
  await page.locator("#language").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#result-title")).toContainText("Serdika");
  const bulgarian = await page.evaluate(() => document.body.innerText.match(/[А-я]+/g));
  expect(bulgarian).toEqual(["БГ"]); // only the button that switches back
  await picture(page, "6-english");
});

test("the phone doesn't break", async ({ page }) => {
  await open(page, PHONE);
  await picture(page, "7-phone");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
  await page.mouse.click(60, 380);
  await expect(page.locator("#result-title")).toBeVisible();
});

// Older screens, and Windows set to bigger text, make a desktop window smaller than you expect.
const DESKTOPS = [[1920, 950], [1366, 650], [1067, 480], [1050, 620], [911, 430], [800, 560]];

for (const [width, height] of DESKTOPS) {
  test(`a ${width} by ${height} desktop window gets the big map`, async ({ page }) => {
    await open(page, { width, height });
    await picture(page, `desktop-${width}x${height}`);
    const box = (id) => page.locator(id).boundingBox();

    const map = await box("#map");
    expect(map.width * map.height).toBeGreaterThan(width * height * 0.85);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);

    // The map credits stay readable, clear of Netlify's badge.
    const credit = await page.locator('footer a[href*="openstreetmap.org"]').boundingBox();
    expect(credit.x + credit.width).toBeLessThan(width - 212);
    expect(credit.y + credit.height).toBeLessThanOrEqual(height);

    // The cards stay on the screen, clear of each other, and leave most of the map free.
    await chooseStation(page, "Опълченска"); // the tallest card
    await picture(page, `desktop-${width}x${height}-station`);
    const cards = await Promise.all(["#answer", "#top", "#reach", "#legend"].map(box));
    const badge = { x: width - 212, y: height - 58, width: 212, height: 58 }; // "Powered by Netlify"
    let covered = 0;
    for (const [i, a] of cards.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(width);
      expect(a.y + a.height).toBeLessThanOrEqual(height);
      covered += a.width * a.height;
      for (const b of [...cards.slice(i + 1), badge]) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x
          || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    }
    expect(covered).toBeLessThan(width * height * 0.45);
  });
}
