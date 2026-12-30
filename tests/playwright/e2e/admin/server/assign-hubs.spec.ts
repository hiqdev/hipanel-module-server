import { expect, test } from "@hipanel-core/fixtures";
import { faker } from "@faker-js/faker";
import AssignHubsForm from "@hipanel-module-server/pages/AssignHubsForm";
import HubPage from "@hipanel-module-server/pages/HubPage";
import { AssignHubs, Server } from "@hipanel-module-server/types";

test("assign hubs @hipanel-module-server @admin", async ({ page }) => {
  // This test walks through many sequential full-page saves (create server, assign hubs
  // twice, update, cancel, unlink, plus two more create+assign flows), which routinely
  // exceeds the default 100s project timeout on a loaded local environment.
  test.setTimeout(300_000);

  await page.goto("/server/server/index");
  const assignForm = new AssignHubsForm(page);
  const defaultTestData: AssignHubs = {
    net_id: "TEST-SW-05",
    net_port: assignForm.fakePort(),
    pdu_id: "TEST-SW-06",
    pdu_port: assignForm.fakePort(),
    ipmi_id: "TEST-SW-05",
    ipmi_port: assignForm.fakePort(),
    kvm_id: "TEST-SW-04",
    kvm_port: assignForm.fakePort(),
    rack_id: "TEST-SW-02",
    rack_port: assignForm.fakePort(),
  };

  const filterPortsOnly = (data: AssignHubs): Partial<AssignHubs> => Object.fromEntries(
    Object.entries(data).filter(([key]) => key.endsWith("_port")),
  ) as Partial<AssignHubs>;

  const hubPage = new HubPage(page);
  const pduName = `TEST-PDU-${faker.string.alphanumeric(6).toUpperCase()}`;
  await test.step("create test PDU", async () => {
    await hubPage.gotoIndexPage();
    await hubPage.gotoCreate();
    await hubPage.create({ name: pduName, type: "APC", model: "TEST-MOD-00" });
  });

  const testServer: Server = await test.step(
    "create test server @admin",
    async (): Promise<Server> => await assignForm.createTestServer(),
  );

  await test.step("Switches offers no PDU base device", async () => {
    await assignForm.gotoAssignHubPage(testServer.serverName);
    await page.locator("#assignhubsform-0-net_id + .select2-container [role=combobox]").click();
    await page.locator(".select2-container--open input.select2-search__field").fill(pduName);
    await page.locator("ul.select2-results__options li:not(.loading-results)").first().waitFor();
    await expect(page.locator("ul.select2-results__options li").filter({ hasText: pduName })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await assignForm.form.cancel();
  });

  await test.step("assign hubs", async () => {
    await assignForm.gotoAssignHubPage(testServer.serverName);
    await assignForm.save(defaultTestData);
  });

  await test.step("assign second interface", async () => {
    await assignForm.gotoAssignHubPage(testServer.serverName);
    const testData = {
      net2_id: "TEST-SW-05",
      net2_port: assignForm.fakePort(),
      pdu2_id: "TEST-SW-06",
      pdu2_port: assignForm.fakePort(),
    };
    await assignForm.save(testData);
  });

  await test.step("update assigned hubs", async () => {
    await assignForm.gotoAssignHubPage(testServer.serverName);
    defaultTestData.net_port = assignForm.fakePort();
    defaultTestData.pdu2_port = assignForm.fakePort();
    defaultTestData.ipmi_port = assignForm.fakePort();
    defaultTestData.kvm_port = assignForm.fakePort();
    defaultTestData.rack_port = assignForm.fakePort();
    await assignForm.save(filterPortsOnly(defaultTestData));
  });

  await test.step("cancel action after making changes with assigned hubs", async () => {
    await assignForm.gotoServerViewPage(testServer.serverName);
    const ipmi = `${defaultTestData.ipmi_id}:${defaultTestData.ipmi_port}`;
    await expect(page.getByRole("link", { name: ipmi })).toBeVisible();
    await assignForm.gotoAssignHubPage(testServer.serverName);
    await assignForm.fill([{ ipmi_port: assignForm.fakePort() }]);
    await assignForm.form.cancel();
    await expect(page.getByRole("link", { name: ipmi })).toBeVisible();
  });

  await test.step("unlink IPMI", async () => {
    const ipmiCell = `${defaultTestData.ipmi_id}:${defaultTestData.ipmi_port}`;
    await assignForm.gotoAssignHubPage(testServer.serverName);
    await assignForm.clearAssigments({
      ipmi_id: null,
      ipmi_port: null,
    });
    await assignForm.form.submit();
    await assignForm.seeSuccessAlert();
    await expect(page.getByText(ipmiCell)).not.toBeVisible();
  });

  await test.step("the requirement that a new nic row is saved if either a Switch or an APC is provided", async () => {
    const server: Server = await test.step(
      "create test server @admin",
      async (): Promise<Server> => await assignForm.createTestServer(),
    );
    await assignForm.gotoAssignHubPage(server.serverName);
    const testAssignment: AssignHubs = {
      net2_id: "TEST-SW-05",
      net2_port: assignForm.fakePort(),
      pdu2_id: "TEST-SW-06",
      pdu2_port: assignForm.fakePort(),
    };
    await assignForm.save(testAssignment);
    await expect(page.getByRole("cell", { name: `NIC 2 (via ${server.serverName}nic2)` })).toBeVisible();
    await expect(page.getByRole("cell", { name: `Power 2 (via ${server.serverName}nic2)` })).toBeVisible();
  });

  await test.step("the UI and backend handle multiple nic additions in a single operation", async () => {
    const server: Server = await test.step(
      "create test server @admin",
      async (): Promise<Server> => await assignForm.createTestServer(),
    );
    await assignForm.gotoAssignHubPage(server.serverName);
    const testData: AssignHubs = {
      pdu_id: "TEST-SW-06",
      pdu_port: assignForm.fakePort(),
      pdu2_id: "TEST-SW-06",
      pdu2_port: assignForm.fakePort(),
      pdu3_id: "TEST-SW-06",
      pdu3_port: assignForm.fakePort(),
      pdu4_id: "TEST-SW-06",
      pdu4_port: assignForm.fakePort(),
    };
    await assignForm.save(testData);
  });

  await test.step("delete test PDU", async () => {
    await hubPage.gotoIndexPage();
    await hubPage.delete(pduName);
  });
});

test("two NICs swap their switch ports in one save @hipanel-module-server @admin", async ({ page }) => {
  await page.goto("/server/server/index");
  const assignForm = new AssignHubsForm(page);
  const [first, second] = [assignForm.fakePort(), assignForm.fakePort()];
  const { serverName } = await assignForm.createTestServer();
  const seePorts = async (nic1: string, nic2: string) => {
    const row = (name: string) => page.getByRole("row").filter({ has: page.getByRole("cell", { name, exact: true }) });
    await expect(row("NIC 1")).toContainText(`TEST-SW-05 port ${nic1}`);
    await expect(row(`NIC 2 (via ${serverName}nic2)`)).toContainText(`TEST-SW-05 port ${nic2}`);
  };

  await assignForm.gotoAssignHubPage(serverName);
  await assignForm.save({ net_id: "TEST-SW-05", net_port: first, net2_id: "TEST-SW-05", net2_port: second });
  await seePorts(first, second);

  await assignForm.gotoAssignHubPage(serverName);
  await assignForm.save({ net_port: second, net2_port: first });
  await seePorts(second, first);
});

test("two servers swap their switch ports in one save @hipanel-module-server @admin", async ({ page }) => {
  const assignForm = new AssignHubsForm(page);
  const [first, second] = [assignForm.fakePort(), assignForm.fakePort()];
  const serverNames = [
    (await assignForm.createTestServer()).serverName,
    (await assignForm.createTestServer()).serverName,
  ];
  const saveInBulk = async (assigns: AssignHubs[]) => {
    await assignForm.gotoBulkAssignHubPage(serverNames);
    await assignForm.fill(assigns);
    await assignForm.form.submit();
    await assignForm.seeSuccessAlert();
  };
  const seePorts = async (...ports: string[]) => {
    await assignForm.gotoBulkAssignHubPage(serverNames);
    for (const [i, port] of ports.entries()) {
      await expect(page.locator(`#assignhubsform-${i}-net_port`)).toHaveValue(port);
    }
  };

  await saveInBulk([{ net_id: "TEST-SW-05", net_port: first }, { net_id: "TEST-SW-05", net_port: second }]);
  await seePorts(first, second);

  await saveInBulk([{ net_port: second }, { net_port: first }]);
  await seePorts(second, first);
});
