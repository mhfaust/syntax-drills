import { describe, expect, it } from 'vitest';
import { appOrigin, javaOrigin } from '@/languages/java/runner/origins';

const local = new URL('http://localhost:5199') as unknown as Location;
const localJava = new URL('http://127.0.0.1:5199') as unknown as Location;
const hosted = new URL('https://drills.example') as unknown as Location;
const hostedJava = new URL('https://java.example') as unknown as Location;

describe('the Java address', () => {
  it('is 127.0.0.1 on your computer, on the same port', () => {
    expect(javaOrigin(local, undefined)).toBe('http://127.0.0.1:5199');
    expect(appOrigin(localJava, undefined)).toBe('http://localhost:5199');
  });

  it('comes from the build settings when hosted', () => {
    expect(javaOrigin(hosted, 'https://java.example/')).toBe('https://java.example');
    expect(appOrigin(hostedJava, 'https://drills.example/')).toBe('https://drills.example');
  });

  it('is never the app’s own address', () => {
    expect(() => javaOrigin(hosted, undefined)).toThrow('VITE_JAVA_ORIGIN is not set');
    expect(() => javaOrigin(hosted, '')).toThrow('VITE_JAVA_ORIGIN is not set');
    expect(() => javaOrigin(hosted, 'https://drills.example')).toThrow('address of its own');
    /* Swapping the other way would run Java beside the history saved at localhost. */
    expect(() => javaOrigin(localJava, undefined)).toThrow('Open the app at localhost');
    expect(() => appOrigin(hostedJava, undefined)).toThrow('VITE_APP_ORIGIN');
    expect(() => appOrigin(hosted, 'https://drills.example')).toThrow('VITE_APP_ORIGIN');
  });
});
