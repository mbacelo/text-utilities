/**
 * Best-effort localStorage wrapper.
 *
 * Storage access throws outright in some contexts (Safari lockdown mode,
 * blocked cookies, private windows with a full quota), and the page has
 * to keep working when it does - losing persistence is acceptable, losing
 * the page is not.
 */

const WRITE_DEBOUNCE_MS = 300;

/**
 * @param {string} key - localStorage key to own
 * @returns {Object} Reader/writer for that key
 */
export function createStorage(key) {
    let timer = null;
    let pending = null;

    function write(value) {
        pending = null;
        try {
            localStorage.setItem(key, value);
        } catch {
            // Storage full or unavailable - nothing to do
        }
    }

    // Leaving the page within the debounce window would otherwise drop the
    // last edits (or bring cleared text back on the next visit). Also on
    // visibilitychange: a backgrounded mobile tab can be killed without
    // ever getting pagehide.
    function flush() {
        if (pending === null) return;
        clearTimeout(timer);
        write(pending);
    }
    globalThis.addEventListener?.('pagehide', flush);
    globalThis.addEventListener?.('visibilitychange', flush);

    return {
        /** @returns {string|null} Stored value, or null if absent/unreadable */
        read() {
            try {
                return localStorage.getItem(key);
            } catch {
                return null;
            }
        },

        /** Coalesce bursts of keystrokes into a single write. */
        writeDebounced(value) {
            clearTimeout(timer);
            pending = value;
            timer = setTimeout(() => write(value), WRITE_DEBOUNCE_MS);
        }
    };
}
