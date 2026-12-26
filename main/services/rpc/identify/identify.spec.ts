import fs from "fs";
import os from "os";
import path from "path";
import { parseBrowserCommands } from "./browsers";
import { epicGame, parseGameStore, steamGame } from "./game-library";
import { ownName, prettifyName } from "./names";
import { packageFolder, parseManifest, pickLogo } from "./store-app";

const names = (description: string, product = "") =>
  ownName({ description, product });

describe("name of a program", () => {
  it.each([
    ["Google Chrome", "", "Google Chrome"],
    ["Roblox Game Client", "", "Roblox"],
    ["Need for Speed™", "", "Need for Speed"],
    ["SSH, Telnet, Rlogin, and SUPDUP client", "PuTTY suite", "PuTTY suite"],
    ["BootstrapPackagedGame", "Sea of Thieves", "Sea of Thieves"],
    ["", "Microsoft® Windows® Operating System", ""],
    ["Electron", "", ""],
  ])("%s / %s → %s", (description, product, expected) => {
    expect(names(description, product)).toBe(expected);
  });

  it("falls back to a readable process name", () => {
    expect(prettifyName("mordhau-win64-shipping")).toBe("Mordhau");
    expect(prettifyName("my_tool")).toBe("My Tool");
  });
});

describe("Store apps", () => {
  const xml = `<Package><Identity Name="Some.App" Version="1"/><Properties><DisplayName>Pack</DisplayName></Properties><Applications>
    <Application Id="A" Executable="app\\Main.exe"><uap:VisualElements DisplayName="Tom &amp; Co" Square150x150Logo="Assets\\Big.png" Square44x44Logo="Assets\\Small.png"/></Application>
    <Application Id="B" Executable="Other.exe"><uap:VisualElements DisplayName="ms-resource:Title" Square150x150Logo="Assets\\Big.png"/></Application>
  </Applications></Package>`;

  it("reads the application the window belongs to", () => {
    expect(parseManifest(xml, "main.exe")).toEqual({
      name: "Tom & Co",
      logo: "Assets\\Small.png",
      packageName: "Some.App",
    });
    expect(parseManifest(xml, "Other.exe").name).toBe("ms-resource:Title");
    expect(parseManifest(xml, "Other.exe").logo).toBe("Assets\\Big.png");
  });

  it("finds the folder of the package", () => {
    expect(
      packageFolder("C:\\Program Files\\WindowsApps\\X_1.0\\app\\X.exe"),
    ).toBe("C:\\Program Files\\WindowsApps\\X_1.0");
    expect(packageFolder("D:\\Games\\X\\X.exe")).toBeNull();
  });

  it("takes the sharpest version of a logo, never a contrast one", () => {
    const files = [
      "Small.scale-100.png",
      "Small.scale-200.png",
      "Small.targetsize-256.png",
      "Small.targetsize-256_contrast-white.png",
      "SmallOther.targetsize-512.png",
    ];
    expect(pickLogo("Assets\\Small.png", files)).toBe(
      "Small.targetsize-256.png",
    );
    expect(pickLogo("Assets\\Small.png", ["Small.png"])).toBe("Small.png");
    expect(pickLogo("Assets\\Small.png", ["Else.png"])).toBeNull();
  });
});

describe("game libraries", () => {
  let folder: string;
  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "games-"));
  });
  afterEach(() => fs.rmSync(folder, { recursive: true }));

  const onWindows = process.platform === "win32" ? it : it.skip;

  onWindows("names a Steam game after its manifest", async () => {
    const apps = path.join(folder, "steamapps");
    fs.mkdirSync(apps);
    fs.writeFileSync(
      path.join(apps, "appmanifest_730.acf"),
      '"AppState"\n{\n "name"  "Counter-Strike 2"\n "installdir"  "CSGO"\n}',
    );
    expect(await steamGame(`${apps}\\common\\CSGO\\bin\\cs2.exe`)).toBe(
      "Counter-Strike 2",
    );
    expect(await steamGame(`${apps}\\common\\Unknown\\x.exe`)).toBe("Unknown");
    expect(await steamGame("C:\\x.exe")).toBeNull();
  });

  it("names an Epic game after its manifest, broken files included", async () => {
    fs.writeFileSync(path.join(folder, "a.item"), "{ half");
    fs.writeFileSync(
      path.join(folder, "b.item"),
      JSON.stringify({ InstallLocation: "D:/Epic/Fort", DisplayName: "Fort" }),
    );
    expect(await epicGame("d:\\epic\\fort\\bin\\f.exe", folder)).toBe("Fort");
    expect(await epicGame("d:\\epic\\fortress\\f.exe", folder)).toBeNull();
    expect(await epicGame("d:\\x.exe", path.join(folder, "no"))).toBeNull();
  });

  it("reads what Windows recorded", () => {
    const output =
      "HKEY\\1\r\n    MatchedExeFullPath    REG_SZ    D:\\Games\\RDR2.exe\r\n\r\nEnd";
    expect(parseGameStore(output).has("d:\\games\\rdr2.exe")).toBe(true);
    expect(
      parseBrowserCommands(
        '  (Default)    REG_SZ    "C:\\Program Files\\Zen\\zen.exe" --x\r\n',
      ),
    ).toEqual(["zen"]);
  });
});
