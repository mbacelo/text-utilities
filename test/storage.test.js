import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { createStorage } from '../shared/storage.js';

describe('createStorage', () => {
    let store;
    let pagehideHandlers;

    beforeEach(() => {
        store = new Map();
        pagehideHandlers = [];
        globalThis.localStorage = {
            getItem: key => store.get(key) ?? null,
            setItem: (key, value) => store.set(key, value)
        };
        globalThis.addEventListener = (type, handler) => {
            if (type === 'pagehide') pagehideHandlers.push(handler);
        };
    });

    afterEach(() => {
        delete globalThis.localStorage;
        delete globalThis.addEventListener;
    });

    test('a debounced write lands after the delay', (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        const storage = createStorage('k');
        storage.writeDebounced('a');
        storage.writeDebounced('b');
        assert.equal(storage.read(), null);
        t.mock.timers.tick(300);
        assert.equal(storage.read(), 'b');
    });

    test('REGRESSION: leaving the page saves a write still waiting on the debounce', (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        const storage = createStorage('k');
        storage.writeDebounced('last edit');
        pagehideHandlers.forEach(handler => handler());
        assert.equal(storage.read(), 'last edit');
    });

    test('an empty value (a cleared editor) is flushed too', (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        store.set('k', 'old text');
        const storage = createStorage('k');
        storage.writeDebounced('');
        pagehideHandlers.forEach(handler => handler());
        assert.equal(storage.read(), '');
    });

    test('blocked storage never throws', (t) => {
        t.mock.timers.enable({ apis: ['setTimeout'] });
        globalThis.localStorage = {
            getItem() { throw new Error('blocked'); },
            setItem() { throw new Error('blocked'); }
        };
        const storage = createStorage('k');
        assert.equal(storage.read(), null);
        storage.writeDebounced('x');
        assert.doesNotThrow(() => t.mock.timers.tick(300));
        assert.doesNotThrow(() => pagehideHandlers.forEach(handler => handler()));
    });
});
