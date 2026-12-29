// Empaqueta ../extension (sin dependencias: ZIP sin compresión):
// - consultar-sri.zip: carpeta para cargarla a mano en Chrome, Edge, Brave y Opera.
// - consultar-sri-firefox.zip: la misma carpeta con `background.scripts`, que Firefox exige en lugar del service worker.
// - consultar-sri-tienda.zip: lo que se sube a Chrome Web Store y Edge Add-ons (manifest en la raíz, sin claves solo de Firefox).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const source = fileURLToPath(new URL('../../extension/', import.meta.url));
const target = fileURLToPath(new URL('../public/extension/', import.meta.url));
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

function zip(entries) {
    const local = [];
    const central = [];
    let offset = 0;
    for (const [path, data] of entries) {
        const name = Buffer.from(path);
        // versión 20, bandera UTF-8, sin compresión, fecha fija (1980-01-01) para que el ZIP sea reproducible.
        const common = Buffer.concat([u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc32(data)), u32(data.length), u32(data.length), u16(name.length), u16(0)]);
        local.push(u32(0x04034b50), common, name, data);
        central.push(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(offset), name);
        offset += 4 + common.length + name.length + data.length;
    }
    const directory = Buffer.concat(central);
    const count = entries.length;
    return Buffer.concat([...local, directory, u32(0x06054b50), u16(0), u16(0), u16(count), u16(count), u32(directory.length), u32(offset), u16(0)]);
}

const files = readdirSync(source).sort().map((file) => [file, readFileSync(source + file)]);
const store = files.filter(([file]) => file !== 'README.md').map(([file, data]) => {
    if (file !== 'manifest.json') return [file, data];
    const manifest = JSON.parse(data);
    delete manifest.browser_specific_settings;
    return [file, Buffer.from(JSON.stringify(manifest, null, 4))];
});
const firefox = files.map(([file, data]) => {
    if (file !== 'manifest.json') return [file, data];
    const manifest = JSON.parse(data);
    manifest.background = { scripts: [manifest.background.service_worker] };
    return [file, Buffer.from(JSON.stringify(manifest, null, 4))];
});
mkdirSync(target, { recursive: true });
writeFileSync(`${target}consultar-sri-firefox.zip`, zip(firefox.map(([file, data]) => [`consultar-sri/${file}`, data])));
writeFileSync(`${target}consultar-sri.zip`, zip(files.map(([file, data]) => [`consultar-sri/${file}`, data])));
writeFileSync(`${target}consultar-sri-tienda.zip`, zip(store));
