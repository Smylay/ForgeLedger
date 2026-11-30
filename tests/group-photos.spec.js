// Group photos of a project: from the projects table or the project's page,
// kept like a miniature's photos, in backups, and safe from tidying.
const {
  test,
  expect,
  openApp,
  seed,
  stored,
  nav,
  tableRows,
  imageFile,
} = require("./helpers");

const data = {
  projects: [{ id: "p", name: "Iron" }],
  miniatures: [{ id: "m", name: "Squad", project: "p", quantity: "3" }],
};
async function addPhoto(page, file) {
  await page.locator("#photoFile").setInputFiles([file]);
  await expect(page.locator("#photoStatus")).toHaveText("");
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
  expect(await page.evaluate(() => photosWork())).toBe(true);
});

test("each project has a Photos button for its group photos, with Undo", async ({
  page,
}) => {
  await seed(page, data);
  await nav(page, "projects");
  await page.getByRole("button", { name: "Photos: Iron" }).click();
  await expect(page.locator("#photosTitle")).toHaveText('Photos of "Iron"');
  await expect(page.locator("#addPhotos")).toHaveText("Add photos");
  await addPhoto(page, await imageFile(page, "army.png", 800, 600));
  const [pid] = (await stored(page)).projects[0].photos;
  expect(pid).toEqual(expect.any(String));
  await expect(page.locator("#toastText")).toHaveText(
    'Added 1 photo(s) to "Iron"',
  );
  await expect(page.locator("#photoView figcaption")).toHaveText(
    "Photo 1 of 1 · cover",
  );
  await page.click("#closePhotos");
  // The table shows the cover beside the name, which still links to the
  // project's page.
  const row = tableRows(page).first();
  await expect(row.locator("img.thumb")).toHaveAttribute("src", /^blob:/);
  await expect(
    page.getByRole("button", { name: "Photos (1): Iron" }),
  ).toBeFocused();
  await page.click("#toastAction");
  expect((await stored(page)).projects[0].photos ?? []).toEqual([]);
  await row.getByRole("link", { name: "Iron" }).click();
  await expect(page.locator("#title")).toHaveText("Iron");
});

test("the project's page shows its group photos first, and adds them", async ({
  page,
}) => {
  await seed(page, data);
  await nav(page, "projects");
  await page.locator("#content").getByRole("link", { name: "Iron" }).click();
  const photos = page.locator("#projectContent section.card", {
    has: page.getByRole("heading", { name: "Photos" }),
  });
  await expect(photos).toContainText("No photos yet");
  await photos.getByRole("button", { name: "Add group photos: Iron" }).click();
  await addPhoto(page, await imageFile(page, "army.png", 800, 600));
  await page.click("#closePhotos");
  await expect(
    photos.getByRole("button", { name: "Group photos (1): Iron" }),
  ).toHaveText("Group photos (1)");
  const first = photos.locator(".gallery button").first();
  await expect(first).toHaveAttribute("aria-label", "Group photo 1 of Iron");
  await first.click();
  await expect(page.locator("#photosTitle")).toHaveText('Photos of "Iron"');
});

test("a project and a miniature with the same id keep their own photos", async ({
  page,
}) => {
  // Ids are only unique within a collection, so the viewer is told which.
  await seed(page, {
    projects: [{ id: "x", name: "Army", photos: ["a"] }],
    miniatures: [{ id: "x", name: "Knight", photos: ["b", "c"] }],
  });
  await nav(page, "projects");
  await page.getByRole("button", { name: "Photos (1): Army" }).click();
  await expect(page.locator("#photosTitle")).toHaveText('Photos of "Army"');
  await expect(page.locator("#photoView figcaption")).toHaveText(
    "Photo 1 of 1 · cover",
  );
  await page.click("#removePhoto");
  const after = await stored(page);
  expect(after.projects[0].photos).toEqual([]);
  expect(after.miniatures[0].photos).toEqual(["b", "c"]);
});

test("backups and start-up tidying keep group photos", async ({ page }) => {
  await page.evaluate(() =>
    putPhotos(
      ["group", "spare"].map((id) => ({
        id,
        type: "image/jpeg",
        full: new ArrayBuffer(4),
        thumb: new ArrayBuffer(4),
        added: 0, // long ago, so tidying would delete it if nothing used it
      })),
    ),
  );
  await seed(page, {
    projects: [{ id: "p", name: "Iron", photos: ["group"] }],
  }); // reloads the page, which tidies
  await expect
    .poll(() => page.evaluate(async () => (await allPhotos()).map((p) => p.id)))
    .toEqual(["group"]);
  expect(
    await page.evaluate(async () => Object.keys(await backupPhotos(db))),
  ).toEqual(["group"]);
});

test("schema 7: data from 2.0 upgrades without changes", async ({ page }) => {
  expect(await page.evaluate(() => SCHEMA_VERSION)).toBe(7);
  // Older data is upgraded without changes.
  const upgraded = await page.evaluate(() =>
    fromBackup({
      schemaVersion: 6,
      projects: [{ id: "p", name: "Iron" }],
    }),
  );
  expect(upgraded.schemaVersion).toBe(7);
  expect(upgraded.projects[0]).toEqual({ id: "p", name: "Iron" });
});
