// Reordering a unit's models: by dragging one onto another in the same
// column, or with ↑ ↓ in the queue item form, which also names them.
const {
  test,
  expect,
  openApp,
  seed,
  stored,
  nav,
  fillForm,
  submitForm,
} = require("./helpers");

const order = async (page) =>
  (await stored(page)).queue[0].cards.map((c) => c.id);
const data = {
  queue: [
    {
      id: "a",
      name: "Squad",
      cards: [
        { id: "a1", phase: "Priming", name: "Kael" },
        { id: "a2", phase: "Priming" },
        { id: "a3", phase: "Priming" },
        { id: "a4", phase: "Painting" },
      ],
    },
  ],
};

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await seed(page, data);
  await nav(page, "queue");
});

test.describe("dragging", () => {
  test.beforeEach(async ({ page }) => {
    await page.locator('[data-unit="a"][data-from="Priming"]').click();
  });
  // Drag the model labelled `from` to the top or bottom half of `onto`,
  // checking the mark that shows where it will go.
  async function drag(page, from, onto, half) {
    const a = await page.getByRole("button", { name: from }).boundingBox();
    const target = page.locator(".mcard", {
      has: page.getByRole("button", { name: onto }),
    });
    const b = await target.boundingBox();
    const y = b.y + (half === "top" ? b.height * 0.25 : b.height * 0.75);
    await page.mouse.move(a.x + 5, a.y + 5);
    await page.mouse.down();
    await page.mouse.move(a.x + 20, a.y + 15, { steps: 3 });
    await page.mouse.move(b.x + 40, y, { steps: 8 });
    await expect(target).toHaveClass(
      half === "top" ? /dropbefore/ : /dropafter/,
    );
    // The column isn't marked: the model stays in it.
    await expect(page.locator(".phase.drop")).toHaveCount(0);
    await page.mouse.up();
  }

  test("onto the lower half of another model puts it after, with Undo", async ({
    page,
  }) => {
    await drag(page, "Rename Kael (Squad)", "Rename Squad #3", "bottom");
    expect(await order(page)).toEqual(["a2", "a3", "a1", "a4"]);
    await expect(page.locator("#toastText")).toHaveText(
      "Moved Kael (Squad) to place 3 of 4",
    );
    // Still open, in the new order, with focus on the moved model.
    await expect(
      page.locator('.phase[data-phase="Priming"] .mcard button.mname'),
    ).toHaveText(["#1", "#2", "Kael"]);
    await expect(
      page.getByRole("button", { name: "Rename Kael (Squad)" }),
    ).toBeFocused();
    await expect(page.locator(".dropbefore, .dropafter")).toHaveCount(0);
    await page.click("#toastAction");
    expect(await order(page)).toEqual(["a1", "a2", "a3", "a4"]);
  });

  test("onto the upper half puts it before", async ({ page }) => {
    await drag(page, "Rename Squad #3", "Rename Kael (Squad)", "top");
    expect(await order(page)).toEqual(["a3", "a1", "a2", "a4"]);
  });

  test("dropping it where it already is changes nothing", async ({ page }) => {
    await drag(page, "Rename Squad #2", "Rename Squad #3", "top");
    expect(await order(page)).toEqual(["a1", "a2", "a3", "a4"]);
    await expect(page.locator("#toastText")).not.toContainText("Moved");
  });
});

test.describe("the queue item form", () => {
  test.beforeEach(async ({ page }) => {
    await page.click('[data-qview="list"]');
    await page.locator('#queueContent [data-edit="a"]').click();
  });
  const rows = (page) => page.locator("#modelRows li");

  test("lists the models in order with their names and phases", async ({
    page,
  }) => {
    await expect(rows(page)).toHaveCount(4);
    await expect(rows(page).locator(".mnum")).toHaveText([
      "#1",
      "#2",
      "#3",
      "#4",
    ]);
    await expect(
      page.getByRole("textbox", { name: "Name of model 1" }),
    ).toHaveValue("Kael");
    await expect(
      page.getByRole("textbox", { name: "Name of model 2" }),
    ).toHaveAttribute("placeholder", "#2");
    await expect(rows(page).locator(".mphase")).toHaveText([
      "Priming",
      "Priming",
      "Priming",
      "Painting",
    ]);
    await expect(
      page.getByRole("button", { name: "Move model 1 up" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Move model 4 down" }),
    ).toBeDisabled();
  });

  test("↑ ↓ reorder, names can change, and Save applies both", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Move model 1 down" }).click();
    // The pressed button keeps focus, renumbered with its row.
    await expect(
      page.getByRole("button", { name: "Move model 2 down" }),
    ).toBeFocused();
    await expect(
      page.getByRole("textbox", { name: "Name of model 2" }),
    ).toHaveValue("Kael");
    await page.getByRole("button", { name: "Move model 4 up" }).click();
    await page
      .getByRole("textbox", { name: "Name of model 2" })
      .fill("  Sergeant Kael ");
    await page.getByRole("textbox", { name: "Name of model 1" }).fill("Banner");
    await submitForm(page);
    const cards = (await stored(page)).queue[0].cards;
    expect(cards.map((c) => c.id)).toEqual(["a2", "a1", "a4", "a3"]);
    expect(cards.map((c) => c.name)).toEqual([
      "Banner",
      "Sergeant Kael",
      undefined,
      undefined,
    ]);
    // Phases are unchanged.
    expect(cards.map((c) => c.phase)).toEqual([
      "Priming",
      "Priming",
      "Painting",
      "Priming",
    ]);
  });

  test("at the end of the list, focus moves to the other button", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Move model 2 up" }).click();
    await expect(
      page.getByRole("button", { name: "Move model 1 down" }),
    ).toBeFocused();
  });

  test("clearing a name brings the number back; a new count still applies", async ({
    page,
  }) => {
    await page.getByRole("textbox", { name: "Name of model 1" }).fill("");
    await fillForm(page, { models: "2" });
    await submitForm(page);
    const cards = (await stored(page)).queue[0].cards;
    // The least advanced go first: two Priming models come off.
    expect(cards.map((c) => c.id)).toEqual(["a1", "a4"]);
    expect(cards[0]).not.toHaveProperty("name");
  });
});

test("a new queue item's form has no Models list", async ({ page }) => {
  await page.click("#addBtn");
  await expect(page.locator("#modelRows")).toHaveCount(0);
});
