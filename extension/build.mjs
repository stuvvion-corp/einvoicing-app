// Genera en extension/dist los ZIP: el de las tiendas (Chrome, Edge) y el de Firefox. Sin dependencias: ZIP sin compresión.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const here = fileURLToPath(new URL('./', import.meta.url));
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

function zip(entries) {
    const local = [], central = [];
    let offset = 0;
    for (const [path, data] of entries) {
        const name = Buffer.from(path);
        const common = Buffer.concat([u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc32(data)), u32(data.length), u32(data.length), u16(name.length), u16(0)]);
        local.push(u32(0x04034b50), common, name, data);
        central.push(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(offset), name);
        offset += 4 + common.length + name.length + data.length;
    }
    const directory = Buffer.concat(central);
    return Buffer.concat([...local, directory, u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(directory.length), u32(offset), u16(0)]);
}

const skip = ['build.mjs', 'README.md', 'dist', 'manifest.json'];
const files = readdirSync(here, { recursive: true }).filter((f) => !skip.includes(f.split('/')[0]) && statSync(here + f).isFile())
    .sort().map((f) => [f, readFileSync(here + f)]);
const pack = (name, change) => {
    const manifest = JSON.parse(readFileSync(`${here}manifest.json`));
    change(manifest);
    writeFileSync(`${here}dist/${name}`, zip([['manifest.json', Buffer.from(JSON.stringify(manifest, null, 4))], ...files]));
};
mkdirSync(`${here}dist`, { recursive: true });
pack('stuvvion-sri-chrome.zip', (m) => { delete m.background.scripts; delete m.browser_specific_settings; delete m.sidebar_action; });
pack('stuvvion-sri-firefox.zip', (m) => { delete m.background.service_worker; delete m.side_panel; m.permissions = m.permissions.filter((p) => p !== 'sidePanel'); });
