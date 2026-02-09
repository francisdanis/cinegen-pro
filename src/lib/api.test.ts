
import { describe, it, expect } from 'vitest';
import * as api from './api';

describe('API Utils', () => {
    it('should export unique functions without conflict', () => {
        // This test mainly ensures that the file is parsable and exports expected functions
        // If there were duplicate exports, this import would fail or the build would fail.

        expect(api.fetchPersonas).toBeDefined();
        expect(api.createPersona).toBeDefined();
        expect(api.cloneVoice).toBeDefined();
        expect(api.denoiseAudio).toBeDefined();
        expect(api.improveScript).toBeDefined();
        expect(api.generateSourceVideo).toBeDefined();
    });

    it('should have correct types for cloneVoice', () => {
        expect(typeof api.cloneVoice).toBe('function');
    });

    it('should have correct types for denoiseAudio', () => {
        expect(typeof api.denoiseAudio).toBe('function');
    });
});
