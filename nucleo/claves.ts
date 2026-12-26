/** Contraseñas y claves de sesión con Web Crypto, que existe igual en Node y en el navegador. */
const VUELTAS = 600_000;

const aHex = (datos: ArrayBuffer | Uint8Array) => Array.from(datos instanceof Uint8Array ? datos : new Uint8Array(datos), b => b.toString(16).padStart(2, '0')).join('');
const deHex = (hex: string) => Uint8Array.from(hex.match(/../g) ?? [], h => parseInt(h, 16));

async function derivar(clave: string, sal: Uint8Array<ArrayBuffer>, vueltas: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  return aHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: vueltas }, base, 256));
}

export async function cifrarClave(clave: string, vueltas = VUELTAS) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `${vueltas}$${aHex(sal)}$${await derivar(clave, sal, vueltas)}`;
}

export async function claveCorrecta(clave: string, guardada: string) {
  const [vueltas, sal, esperado] = guardada.split('$');
  const obtenido = await derivar(clave, deHex(sal), Number(vueltas));
  let distinto = obtenido.length ^ esperado.length;
  for (let i = 0; i < obtenido.length; i++) distinto |= obtenido.charCodeAt(i) ^ esperado.charCodeAt(i);
  return distinto === 0;
}

/** Tarda lo mismo que comprobar una clave real, para no revelar qué correos tienen cuenta. */
export const clavePerdida = `${VUELTAS}$${'00'.repeat(16)}$${'00'.repeat(32)}`;

export const secretoNuevo = () => aHex(crypto.getRandomValues(new Uint8Array(32)));
export const huella = async (datos: Uint8Array | string) =>
  aHex(await crypto.subtle.digest('SHA-256', (typeof datos === 'string' ? new TextEncoder().encode(datos) : datos) as Uint8Array<ArrayBuffer>));
