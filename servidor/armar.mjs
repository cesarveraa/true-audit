// Next deja fuera de la carpeta autónoma los archivos que sirve tal cual. Se copian para que funcione sola.
import { cpSync } from 'node:fs';

cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
cpSync('public', '.next/standalone/public', { recursive: true });
