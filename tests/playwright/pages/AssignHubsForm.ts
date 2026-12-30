import { expect, Page } from "@playwright/test";
import Index from "@hipanel-core/page/Index";
import Form from "@hipanel-core/page/Form";
import Input from "@hipanel-core/input/Input";
import { AssignHubs, Server } from "@hipanel-module-server/types";
import { Alert } from "@hipanel-core/shared/ui/components";
import ServerFormPage from "@hipanel-module-server/pages/ServerFormPage";
import Select2 from "@hipanel-core/input/Select2";
import View from "@hipanel-core/page/View";
import { faker } from "@faker-js/faker";

export default class AssignHubsForm {
  alert: Alert;
  view: View;
  form: Form;
  serverForm: ServerFormPage;
  index: Index;

  constructor(readonly page: Page) {
    this.index = new Index(page);
    this.alert = Alert.on(page);
    this.view = new View(page);
    this.form = new Form(page);
    this.serverForm = new ServerFormPage(page);
  }

  fakePort() {
    return faker.string.alpha(10);
  }

  async gotoAssignHubPage(serverName: string) {
    if (this.page.url().includes("view?id=")) {
      await expect(this.page).toHaveTitle(serverName);
      await this.page.locator("text=Assign hubs").first().click();
    } else {
      await this.page.goto("index");
      await this.index.columnFilters.applyFilter("name_ilike", serverName);
      await this.index.clickPopoverMenu(1, "Assign hubs");
    }
  }

  async gotoBulkAssignHubPage(serverNames: string[]) {
    await this.page.goto(`/server/server/index?ServerSearch[name_inilike]=${serverNames.join(",")}`);
    await this.index.hasRowsOnTable(serverNames.length);
    await this.index.chooseRangeOfRowsOnTable(1, serverNames.length);
    const dropdown = await this.index.bulkActions.dropdown("Basic actions");
    await dropdown.getByText("Assign hubs").click();
    await expect(this.page.locator("#assign-hubs-form")).toBeVisible();
  }

  async gotoServerViewPage(serverName: string) {
    if (!this.page.url().includes("view?id=")) {
      await this.page.goto("index");
      await this.index.columnFilters.applyFilter("name_ilike", serverName);
      await this.index.clickPopoverMenu(1, "View");
    }
  }

  async fill(assigns: AssignHubs[]) {
    for (const [idx, assign] of assigns.entries()) {
      for (const [key, value] of Object.entries(assign)) {
        const inputSelector = `#assignhubsform-${idx}-${key}`;
        const isPresent = await this.view.isVisible(inputSelector);
        if (!isPresent) {
          const addNetButton = ".nets + div > button.assign-hubs-reveal";
          const addPduButton = ".pdus + div > button.assign-hubs-reveal";

          const isNetButtonPresent = await this.view.isVisible(addNetButton);
          const isPduButtonPresent = await this.view.isVisible(addPduButton);

          if (inputSelector.includes("net") && isNetButtonPresent) {
            await this.page.locator(addNetButton).click();
          }
          if (inputSelector.includes("pdu") && isPduButtonPresent) {
            await this.page.locator(addPduButton).click();
          }
        }
        if (key.includes("_port")) {
          await Input.field(this.page, inputSelector).setValue(value);
        } else {
          if (value === null) {
            await Select2.field(this.page, inputSelector).clearValue();
          } else {
            await Select2.field(this.page, inputSelector).setValue(value);
          }
        }
      }
    }
  }

  async gotoFirstRowView() {
    await this.index.clickPopoverMenu(1, "View");
  }

  async seeSuccessAlert() {
    await this.alert.hasText("Hubs have been assigned");
  }

  async seeResult(assignHubsFormTestData: AssignHubs) {
    await this.view.see(Object.values(assignHubsFormTestData));
  }

  async createTestServer(): Promise<Server> {
    const testServerData = this.serverForm.getTestData();
    testServerData.type = "dedicated";
    await this.page.goto("/server/server/create");
    await this.serverForm.fill(testServerData);
    await this.serverForm.submit();
    await expect(this.page).toHaveURL(/.*view\?id=\d+/);
    await this.serverForm.seeSuccessCreateAlert();

    return testServerData;
  }

  async clearAssigments(testData: AssignHubs) {
    for (const fieldName of Object.keys(testData)) {
      testData[fieldName] = null;
    }
    await this.fill([testData]);
  }

  async save(assignment: AssignHubs) {
    await this.fill([assignment]);
    await this.form.submit();
    await this.seeSuccessAlert();
    await this.seeResult(assignment);
  }
}
