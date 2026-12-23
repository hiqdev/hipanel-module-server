import fs from "node:fs";
import { expect, test } from "@hipanel-core/fixtures";
import { faker } from "@faker-js/faker";
import HubPage from "@hipanel-module-server/pages/HubPage";
import { Hub } from "@hipanel-module-server/types";

test("Test hub pages @hipanel-module-server @admin", async ({ page }) => {
  const hubName = `TEST-SW-${faker.string.alphanumeric(6).toUpperCase()}`;
  const hubPage = new HubPage(page);

  const hubTestData: Hub = {
    name: hubName,
    type: "Switch",
    inn: "0123456789",
    model: "TEST-MOD-00",
    note: "Test note",
  };

  const updateHubTestData: Hub = {
    ...hubTestData,
    inn: "0123456780",
    model: "TEST-MOD-01",
    note: "Test note update",
  };

  await test.step("index page is worked", async () => {
    await hubPage.gotoIndexPage();
    await hubPage.hasColumns();
    await hubPage.hasFilters();
    await hubPage.hasBulkButtons();
  });

  await test.step("create hub @hipanel-module-server @admin", async () => {
    await hubPage.gotoIndexPage();
    await hubPage.gotoCreate();

    await hubPage.cannotCreateWithEmptyForm();

    await hubPage.create(hubTestData);
  });

  await test.step("update hub @hipanel-module-server @admin", async () => {
    await hubPage.gotoIndexPage();
    await hubPage.gotoUpdate(hubName);
    await hubPage.update(updateHubTestData);
  });

  await test.step("export has the notes @hipanel-module-server @admin", async () => {
    await page.goto(`/server/hub/index?HubSearch[name_ilike]=${hubName}`);
    await page.locator("#export-btn").click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator('a:has-text("CSV")').click(),
    ]);
    const csv = fs.readFileSync(await download.path(), "utf8");

    expect(csv).toContain("Client Note");
    expect(csv).toContain("Internal Note");
    expect(csv).toContain(hubName);
    expect(csv).toContain(updateHubTestData.note);
  });

  await test.step("delete hub @hipanel-module-server @admin", async () => {
    await hubPage.gotoIndexPage();
    await hubPage.delete(hubName);
  });
});
