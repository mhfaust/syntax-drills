/*
 * Java runs on an address of its own, because CheerpJ is another company's script and could
 * otherwise read everything the app stores. Both addresses serve the same build.
 *
 * On your computer they are `localhost` and `127.0.0.1`, which browsers keep apart. A hosted
 * build needs VITE_APP_ORIGIN and VITE_JAVA_ORIGIN. Without them Java doesn't start: running
 * it on the app's own address would look fine and protect nothing.
 */
const LOCAL_APP_HOST = 'localhost';
const LOCAL_JAVA_HOST = '127.0.0.1';

type Address = Pick<Location, 'origin' | 'protocol' | 'hostname' | 'port'>;

/** Where the app, open at `here`, finds the Java page. */
export function javaOrigin(here: Address, configured: string | undefined): string {
  const origin =
    configured ? new URL(configured).origin : swapHost(here, LOCAL_APP_HOST, LOCAL_JAVA_HOST);
  if (origin === null) {
    throw new Error(
      here.hostname === LOCAL_JAVA_HOST ?
        `Java doesn't run at this address. Open the app at ${LOCAL_APP_HOST} instead.`
      : 'Java needs an address of its own, and VITE_JAVA_ORIGIN is not set.',
    );
  }
  if (origin === here.origin) {
    throw new Error('Java needs an address of its own, but VITE_JAVA_ORIGIN is the app’s.');
  }
  return origin;
}

/** The only page that the Java page, open at `here`, may work for. */
export function appOrigin(here: Address, configured: string | undefined): string {
  const origin =
    configured ? new URL(configured).origin : swapHost(here, LOCAL_JAVA_HOST, LOCAL_APP_HOST);
  if (origin === null || origin === here.origin) {
    throw new Error('The Java page needs VITE_APP_ORIGIN, set to a different address.');
  }
  return origin;
}

function swapHost(here: Address, from: string, to: string): string | null {
  return here.hostname === from ?
      `${here.protocol}//${to}${here.port ? `:${here.port}` : ''}`
    : null;
}
