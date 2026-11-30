import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteObject,
  getBytes,
  listAll,
  ref,
  uploadBytes,
} from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const ALICE = "alice";
const EVE = "eve";
const FILE_ID = "AbCdEfGhIjKlMnOpQrSt_-";
const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44,
  0x52, 0, 0, 0, 2, 0, 0, 0, 2, 8, 6, 0, 0, 0,
]);

const aliceStorage = () => env.authenticatedContext(ALICE).storage();
const eveStorage = () => env.authenticatedContext(EVE).storage();
const anonymousStorage = () => env.unauthenticatedContext().storage();
const logoPath = (uid = ALICE, file = `${FILE_ID}.png`) =>
  `branding/${uid}/${file}`;

const upload = (
  storage: ReturnType<typeof aliceStorage>,
  objectPath: string,
  contentType = "image/png",
  data: Uint8Array = PNG,
) => uploadBytes(ref(storage, objectPath), data, { contentType });

const seedLogo = () =>
  env.withSecurityRulesDisabled(async (context) => {
    await uploadBytes(ref(context.storage(), logoPath()), PNG, {
      contentType: "image/png",
    });
  });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-dokiments-rules",
    storage: {
      rules: readFileSync(path.join(process.cwd(), "storage.rules"), "utf8"),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearStorage();
});

describe("branding logos: uploading", () => {
  it("lets the owner upload a logo to their own folder", async () => {
    await assertSucceeds(upload(aliceStorage(), logoPath()));
  });

  it("refuses another user's folder and a signed-out upload", async () => {
    await assertFails(upload(eveStorage(), logoPath()));
    await assertFails(upload(anonymousStorage(), logoPath()));
  });

  it("refuses a file over 1 MB", async () => {
    await assertFails(
      upload(
        aliceStorage(),
        logoPath(),
        "image/png",
        new Uint8Array(1024 * 1024 + 1),
      ),
    );
  });

  it("refuses an SVG, and a type that disagrees with the extension", async () => {
    await assertFails(upload(aliceStorage(), logoPath(), "image/svg+xml"));
    await assertFails(upload(aliceStorage(), logoPath(), "image/jpeg"));
  });

  it("refuses a file name that isn't a 22-character ID with an image extension", async () => {
    await assertFails(upload(aliceStorage(), logoPath(ALICE, "logo.png")));
    await assertFails(
      upload(aliceStorage(), logoPath(ALICE, `${FILE_ID}.svg`)),
    );
  });
});

describe("branding logos: once stored", () => {
  it("never lets the owner overwrite or delete a logo", async () => {
    await seedLogo();

    await assertFails(upload(aliceStorage(), logoPath()));
    await assertFails(deleteObject(ref(aliceStorage(), logoPath())));
  });

  it("lets anyone read a logo by its exact path", async () => {
    await seedLogo();

    await assertSucceeds(getBytes(ref(anonymousStorage(), logoPath())));
    await assertSucceeds(getBytes(ref(eveStorage(), logoPath())));
  });

  it("never lets anyone list a folder", async () => {
    await seedLogo();

    await assertFails(listAll(ref(aliceStorage(), `branding/${ALICE}`)));
  });

  it("allows nothing outside branding/", async () => {
    await assertFails(
      upload(aliceStorage(), `uploads/${ALICE}/${FILE_ID}.png`),
    );
    await assertFails(
      getBytes(ref(aliceStorage(), `uploads/${ALICE}/${FILE_ID}.png`)),
    );
  });
});
