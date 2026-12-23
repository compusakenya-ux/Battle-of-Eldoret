'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ResEdit = require('resedit');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const projectDir = context.packager.projectDir;
  const productName = context.packager.appInfo.productName;
  const version = context.packager.appInfo.version || '1.0.0';
  const exePath = path.join(context.appOutDir, `${productName}.exe`);
  const icoPath = path.join(projectDir, 'build', 'icon.ico');

  if (!fs.existsSync(exePath) || !fs.existsSync(icoPath)) {
    console.warn('[afterPack] Missing exe or icon.ico, skipping PE resource patch.');
    return;
  }

  const exeBuf = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(exeBuf, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  const icoFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    1,
    1033,
    icoFile.icons.map((item) => item.data)
  );

  const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (viList.length > 0) {
    const vi = viList[0];
    const parts = version.split('.').map((n) => parseInt(n, 10) || 0);
    while (parts.length < 4) parts.push(0);
    vi.setFileVersion(parts[0], parts[1], parts[2], parts[3], 1033);
    vi.setProductVersion(parts[0], parts[1], parts[2], parts[3], 1033);
    vi.setStringValues(
      { lang: 1033, codepage: 1200 },
      {
        FileDescription: 'Battle of Eldoret — No Turning Back',
        ProductName: productName,
        CompanyName: 'Compusa Kenya / Eldoret Games',
        OriginalFilename: `${productName}.exe`,
        InternalName: productName,
        LegalCopyright: 'Copyright (c) 2026 Battle of Eldoret',
      }
    );
    vi.outputToResourceEntries(res.entries);
  }

  res.outputResource(exe);
  const outBuf = Buffer.from(exe.generate());
  fs.writeFileSync(exePath, outBuf);
  console.log(`[afterPack] Embedded icon.ico & VersionInfo into ${path.basename(exePath)}`);
};
