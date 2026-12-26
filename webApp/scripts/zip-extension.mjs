// Empaqueta ../extension en public/extension/consultar-sri.zip para descargarla desde la web (sin dependencias: ZIP sin compresión).
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';

const source = fileURLToPath(new URL('../../extension/', import.meta.url));
const target = fileURLToPath(new URL('../public/extension/', import.meta.url));
const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };

const local = [];
const central = [];
let offset = 0;
for (const file of readdirSync(source).sort()) {
    const data = readFileSync(source + file);
    const name = Buffer.from(`consultar-sri/${file}`);
    // versión 20, bandera UTF-8, sin compresión, fecha fija (1980-01-01) para que el ZIP sea reproducible.
    const common = Buffer.concat([u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc32(data)), u32(data.length), u32(data.length), u16(name.length), u16(0)]);
    local.push(u32(0x04034b50), common, name, data);
    central.push(u32(0x02014b50), u16(20), common, u16(0), u16(0), u16(0), u32(0), u32(offset), name);
    offset += 4 + common.length + name.length + data.length;
}
const directory = Buffer.concat(central);
const count = readdirSync(source).length;
mkdirSync(target, { recursive: true });
writeFileSync(`${target}consultar-sri.zip`, Buffer.concat([...local, directory, u32(0x06054b50), u16(0), u16(0), u16(count), u16(count), u32(directory.length), u32(offset), u16(0)]));
