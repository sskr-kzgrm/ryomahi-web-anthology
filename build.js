const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const rootDir = __dirname;
const devDir = path.join(rootDir, "dev");
const bundledInputPath = path.join(devDir, "temp.bundled.html");
const encryptedOutputPath = path.join(rootDir, "temp.bundled.html");
const outputPath = path.join(rootDir, "index.html");

function replaceOnce(source, search, replacement, description) {
  if (!source.includes(search)) {
    throw new Error(`Could not find ${description} in dev/index.dev.html`);
  }
  return source.replace(search, replacement);
}

function quoteWindowsShellArgument(value) {
  return `"${value.replace(/"/g, '""')}"`;
}

function build() {
  const password = process.env.SITE_PASSWORD;
  if (!password) {
    throw new Error("SITE_PASSWORD is not set. Add it to the .env file.");
  }

  const htmlPath = path.join(devDir, "index.dev.html");
  const appPath = path.join(devDir, "app.dev.js");
  const app = fs.readFileSync(appPath, "utf8");
  let html = fs.readFileSync(htmlPath, "utf8");

  html = replaceOnce(
    html,
    'href="../style.css"',
    'href="style.css"',
    'href="../style.css"'
  );
  html = replaceOnce(
    html,
    '<script src="app.dev.js"></script>',
    `<script>\n${app}\n</script>`,
    '<script src="app.dev.js"></script>'
  );

  fs.writeFileSync(bundledInputPath, html, "utf8");

  try {
    const args = [
      "staticrypt",
      path.relative(rootDir, bundledInputPath),
      "--directory",
      ".",
      "--config",
      "false",
      "--short",
      "--template-title",
      "りょまひWebアンソロジー「no one else to...」",
      "--template-instructions",
      "閲覧用のパスワードを<br>入力してください。<br><small>※無断転載・保存・AI学習への利用を<br>固く禁じます</small>",
      "--template-placeholder",
      "パスワードを入力",
      "--template-button",
      "作品を見る",
      "--template-remember",
      "次回から入力を省略する",
      "--template-error",
      "パスワードが正しくありません。<br>もう一度お試しください。",
      "--template-color-primary",
      "#4a90e2",
      "--template-color-secondary",
      "#181818"
    ];
    const isWindows = process.platform === "win32";
    const command = isWindows ? "npx.cmd" : "npx";
    const commandArgs = isWindows
      ? args.map(quoteWindowsShellArgument)
      : args;
    const result = spawnSync(command, commandArgs, {
      cwd: rootDir,
      env: { ...process.env, STATICRYPT_PASSWORD: password },
      stdio: "inherit",
      shell: isWindows
    });

    if (result.error) {
      throw result.error;
    }
    if (result.status !== 0) {
      throw new Error(`npx staticrypt exited with status ${result.status}`);
    }
    if (!fs.existsSync(encryptedOutputPath)) {
      throw new Error("StatiCrypt did not create the expected encrypted file.");
    }

    fs.copyFileSync(encryptedOutputPath, outputPath);
    console.log("Created encrypted index.html");
  } finally {
    for (const temporaryPath of [bundledInputPath, encryptedOutputPath]) {
      if (fs.existsSync(temporaryPath)) {
        fs.unlinkSync(temporaryPath);
      }
    }
  }
}

try {
  build();
} catch (error) {
  console.error(`Build failed: ${error.message}`);
  process.exitCode = 1;
}
