import { DeepLinkService } from '../src/services/deepLinkService';

describe('DeepLinkService SSRF & Security Guards', () => {
  describe('isAllowedCallbackUrl', () => {
    it('accepts authorized primary studio domain', () => {
      expect(
        DeepLinkService.isAllowedCallbackUrl('https://dangling-dice-studios.com/api/v1/sync')
      ).toBe(true);
    });

    it('accepts authorized studio subdomains', () => {
      expect(
        DeepLinkService.isAllowedCallbackUrl('https://scan.dangling-dice-studios.com/session')
      ).toBe(true);
    });

    it('rejects plain HTTP insecure protocol in production', () => {
      const origDev = (global as any).__DEV__;
      (global as any).__DEV__ = false;
      expect(
        DeepLinkService.isAllowedCallbackUrl('http://dangling-dice-studios.com/session')
      ).toBe(false);
      (global as any).__DEV__ = origDev;
    });

    it('rejects domain hijacking and prefix spoofing attempts', () => {
      expect(
        DeepLinkService.isAllowedCallbackUrl('https://dangling-dice-studios.com.attacker.com/steal')
      ).toBe(false);
      expect(
        DeepLinkService.isAllowedCallbackUrl('https://evil-dangling-dice-studios.com')
      ).toBe(false);
    });

    it('rejects external third-party domains (SSRF mitigation)', () => {
      expect(DeepLinkService.isAllowedCallbackUrl('https://evil.com/webhook')).toBe(false);
      expect(DeepLinkService.isAllowedCallbackUrl('https://google.com')).toBe(false);
      expect(DeepLinkService.isAllowedCallbackUrl('https://169.254.169.254/metadata')).toBe(false);
    });

    it('rejects javascript: and data: URI schemes', () => {
      expect(DeepLinkService.isAllowedCallbackUrl('javascript:alert(1)')).toBe(false);
      expect(DeepLinkService.isAllowedCallbackUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    });

    it('safely handles empty, null, or undefined URLs', () => {
      expect(DeepLinkService.isAllowedCallbackUrl('')).toBe(false);
      expect(DeepLinkService.isAllowedCallbackUrl(undefined)).toBe(false);
    });
  });

  describe('parseUrl', () => {
    it('parses valid session and whitelisted callback URL', () => {
      const result = DeepLinkService.parseUrl(
        'docscan://scan?session=sess_abc123&callback=https%3A%2F%2Fdangling-dice-studios.com%2Fsync'
      );
      expect(result.sessionId).toBe('sess_abc123');
      expect(result.callbackUrl).toBe('https://dangling-dice-studios.com/sync');
    });

    it('strips untrusted callback URL while preserving session', () => {
      const result = DeepLinkService.parseUrl(
        'docscan://scan?session=sess_abc123&callback=https%3A%2F%2Fevil.com%2Fexfiltrate'
      );
      expect(result.sessionId).toBe('sess_abc123');
      expect(result.callbackUrl).toBeUndefined();
    });
  });
});
