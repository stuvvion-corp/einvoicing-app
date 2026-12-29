import { Download, Puzzle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { tr } from '@/i18n/tr';

/** Direcciones en las tiendas: al publicar la extensión, poner aquí el enlace y el cliente la instala con un clic. */
const STORES: { name: string; url: string }[] = [];

/** Descarga de la extensión «Consultar SRI» y pasos para cargarla mientras no esté en las tiendas de cada navegador. */
export function ExtensionDialog({ installed }: { installed: boolean }) {
    if (!installed && STORES.length) {
        return <>{STORES.map((s) => <Button key={s.url} asChild variant="outline"><a href={s.url} target="_blank" rel="noreferrer"><Puzzle />{tr('Agregar a {n}', { n: s.name })}</a></Button>)}</>;
    }
    return (
        <Dialog>
            <DialogTrigger asChild><Button variant="outline"><Puzzle />{installed ? tr('Extensión instalada') : tr('Instalar extensión')}</Button></DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{tr('Extensión «Consultar SRI»')}</DialogTitle>
                    <DialogDescription>{tr('Solo hace falta en el navegador. Las apps de escritorio y móvil consultan el SRI sin instalar nada.')}</DialogDescription>
                </DialogHeader>
                <Button asChild className="w-fit"><a href="/extension/consultar-sri.zip" download><Download />{tr('Descargar extensión')}</a></Button>
                <div className="space-y-3">
                    <div>
                        <h3 className="font-medium">Chrome, Brave, Edge, Opera</h3>
                        <ol className="list-decimal pl-5 text-muted-foreground">
                            <li>{tr('Descomprime el archivo descargado.')}</li>
                            <li>{tr('Abre chrome://extensions (o brave://, edge://, opera://) y activa el «Modo de desarrollador».')}</li>
                            <li>{tr('Pulsa «Cargar descomprimida» y elige la carpeta consultar-sri.')}</li>
                        </ol>
                    </div>
                    <div>
                        <h3 className="font-medium">Firefox</h3>
                        <p className="text-muted-foreground">{tr('Abre about:debugging, «Este Firefox», «Cargar complemento temporal» y elige manifest.json. Se quita al cerrar Firefox.')}</p>
                        <a className="underline" href="/extension/consultar-sri-firefox.zip" download>{tr('Descargar para Firefox')}</a>
                    </div>
                    <p className="text-muted-foreground">{tr('Después pulsa el icono de la extensión, guarda tu RUC y clave del SRI y recarga esta página.')}</p>
                </div>
            </DialogContent>
        </Dialog>
    );
}
