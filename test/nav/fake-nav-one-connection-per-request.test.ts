/**
 * The fake NAV server answers every request on a connection of its own. With keep-alive it closed idle connections
 * on its own timer, and a client that sent on one at that moment got ECONNRESET – on busy Windows CI runners a few
 * times per run. The program reads that, rightly, as NAV being out of reach, so tests about something else failed
 * (no manageInvoice sent, a submission left uncertain).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NavClient } from '../../src/nav/client.ts';
import { FAKE_NAV_SOFTWARE, startFakeNav, stopFakeNav, type FakeNavServer } from '../helpers/fake-nav.ts';

let nav: FakeNavServer;

beforeAll(async () => {
  nav = await startFakeNav();
});
afterAll(async () => {
  await stopFakeNav(nav);
});

describe('the fake NAV server and connections', () => {
  it('every answer closes its connection, so a client never sends on one the server is closing', async () => {
    const res = await fetch(`${nav.url}/tokenExchange`, { method: 'POST', body: '<x/>' });
    expect(res.headers.get('connection')).toBe('close');
    await res.text();
  });

  it('the client works through several requests in a row', async () => {
    const client = new NavClient({ environment: 'test', baseUrl: nav.url, credentials: nav.credentials, software: FAKE_NAV_SOFTWARE });
    for (let i = 0; i < 3; i++) await client.tokenExchange();
    expect(nav.requests.filter((r) => r.operation === 'tokenExchange' && r.status === 200)).toHaveLength(3);
  });
});
