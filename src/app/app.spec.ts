import { describe, expect, it } from 'vitest';
import { App } from './app';
describe('App', () => {
  it('should create', () => {
    const app = new App() as unknown as { title(): string };
    expect(app).toBeTruthy();
    expect(app.title()).toBe('mensaspaziale');
  });
});
