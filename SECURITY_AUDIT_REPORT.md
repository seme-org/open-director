# Security Audit Report: open-director
**Date:** 2026-05-30
**Auditor:** Security Review Team
**Scope:** Full codebase security review

---

## Executive Summary

The open-director project has several security vulnerabilities that should be addressed before production deployment. The most critical issues involve weak authentication mechanisms, exposed credentials, and missing security controls.

---

## Critical Findings

### 1. **Hardcoded JWT Secret (CRITICAL)**
- **File:** `apps/creator/app/api/auth/[...nextauth]/route.ts` (Line 53)
- **Issue:** JWT secret has a hardcoded fallback value:
  ```typescript
  secret: process.env.NEXTAUTH_SECRET || 'your-secret-key-change-in-production',
  ```
- **Risk:** If `NEXTAUTH_SECRET` is not set in production, the application uses a predictable secret, allowing token forgery and session hijacking.
- **Remediation:** Remove hardcoded fallback. Fail fast if secret is not configured.
- **Severity:** CRITICAL

### 2. **Debug Logging Enabled in Production (CRITICAL)**
- **File:** `apps/creator/app/api/auth/[...nextauth]/route.ts` (Line 141)
- **Issue:** Auth debug logging is hardcoded to `true`:
  ```typescript
  debug: true,
  ```
- **Risk:** Leaks sensitive authentication information to logs.
- **Remediation:** Disable debug mode or make it configurable via environment variable.
- **Severity:** CRITICAL

---

## High Findings

### 3. **Hardcoded Localhost URLs (HIGH)**
- **File:** `.env.example` (Lines 9, 12, 16, 20, 31, 33)
- **Issue:** Multiple hardcoded `localhost` URLs:
  ```
  RENDER_SERVICE_URL=http://localhost:3002
  RENDER_API_KEY=dev-key-123
  S3_PUBLIC_ENDPOINT=http://localhost:9000/open-director
  ```
- **Risk:** Development configuration may leak to production.
- **Remediation:** Use proper environment-specific configuration management.
- **Severity:** HIGH

### 4. **Weak Development API Key (HIGH)**
- **File:** `.env.example` (Line 12)
- **Issue:** Default API key is `dev-key-123`
- **Risk:** Weak keys may be used in production.
- **Remediation:** Generate cryptographically secure keys for each environment.
- **Severity:** HIGH

---

## Medium Findings

### 5. **No Rate Limiting on Authentication Endpoints (MEDIUM)**
- **Files:** Auth API routes
- **Issue:** No rate limiting on login, OTP verification, or token refresh endpoints
- **Risk:** Vulnerable to brute force attacks on OTP codes and authentication
- **Remediation:** Implement rate limiting using a library like `express-rate-limit` or Next.js middleware
- **Severity:** MEDIUM

### 6. **Unsanitized User Input in Database Queries (MEDIUM)**
- **File:** `apps/render/src/db.ts` (Lines 37-57)
- **Issue:** While Prisma provides some protection, the `where` clause construction could be vulnerable:
  ```typescript
  const where: any = {};
  if (params?.status) where.status = params.status;
  ```
- **Risk:** Potential for query injection if validation is bypassed
- **Remediation:** Add input validation and sanitization before database queries
- **Severity:** MEDIUM

### 7. **CORS Configuration Too Permissive (MEDIUM)**
- **File:** `apps/creator/next.config.ts`
- **Issue:** CORS headers are set to allow all origins:
  ```typescript
  { key: "Access-Control-Allow-Origin", value: "*" }
  ```
- **Risk:** Allows any domain to make requests to the API
- **Remediation:** Restrict to specific trusted domains
- **Severity:** MEDIUM

### 8. **S3 Bucket Permissions (MEDIUM)**
- **File:** `.env.example` (Line 19)
- **Issue:** MinIO credentials are exposed:
  ```
  S3_ACCESS_KEY_ID=minioadmin
  S3_SECRET_ACCESS_KEY=minioadmin
  ```
- **Risk:** Default credentials may be used in production
- **Remediation:** Use strong, unique credentials for each environment
- **Severity:** MEDIUM

### 9. **No Input Validation on File Paths (MEDIUM)**
- **File:** `apps/render/src/renderer.ts`
- **Issue:** File paths are constructed without proper validation:
  ```typescript
  const tmpDir = os.tmpdir();
  const outputPath = path.join(tmpDir, `render-${task.id}-${Date.now()}.mp4`);
  ```
- **Risk:** Potential path traversal if task IDs are manipulated
- **Remediation:** Validate and sanitize all file path components
- **Severity:** MEDIUM

---

## Low Findings

### 10. **Verbose Error Messages (LOW)**
- **File:** `apps/creator/lib/api.ts`
- **Issue:** Error responses may expose internal details
- **Risk:** Information disclosure
- **Remediation:** Use generic error messages in production
- **Severity:** LOW

### 11. **No Security Headers (LOW)**
- **File:** `apps/creator/next.config.ts`
- **Issue:** Missing security headers like:
  - `X-Content-Type-Options`
  - `X-Frame-Options`
  - `Content-Security-Policy`
- **Remediation:** Add security headers to Next.js configuration
- **Severity:** LOW

### 12. **Docker Security (LOW)**
- **File:** `Dockerfile`
- **Issue:** Running as non-root but no explicit security context
- **Remediation:** Add security context and resource limits
- **Severity:** LOW

---

## Positive Findings

1. **Prisma ORM Usage:** Using Prisma provides SQL injection protection
2. **NextAuth.js:** Using established authentication library
3. **bcryptjs for Passwords:** Proper password hashing implementation
4. **Docker Non-Root User:** Container runs as non-root user
5. **Type Safety:** TypeScript usage provides some runtime safety
6. **Input Validation in Routes:** Some validation exists in API routes

---

## Recommendations

### Immediate Actions (Critical/High)

1. **Fix Hardcoded Secrets**
   - Remove all hardcoded fallback secrets
   - Implement environment validation at startup
   - Use secrets management service

2. **Disable Debug Logging**
   - Set `debug: false` or use environment variable
   - Audit existing logs for sensitive data

3. **Implement Rate Limiting**
   - Add rate limiting to authentication endpoints
   - Use exponential backoff for failed attempts

### Short-term Actions (Medium)

4. **Input Validation**
   - Add comprehensive input validation
   - Sanitize all user inputs before processing

5. **CORS Configuration**
   - Restrict allowed origins to specific domains

6. **Security Headers**
   - Add all recommended security headers

### Long-term Actions (Low)

7. **Error Handling**
   - Implement proper error handling
   - Use generic error messages in production

8. **Security Monitoring**
   - Implement security logging and monitoring
   - Set up alerts for suspicious activities

---

## Conclusion

The open-director project has several critical security issues that need immediate attention. The hardcoded secrets and debug logging are the most urgent concerns. Implementing the recommended fixes will significantly improve the security posture of the application.

**Risk Rating:** MEDIUM-HIGH
**Recommendation:** Address critical and high findings before production deployment.
