import type { RiskSeverity } from '../src/types/compliance.ts';

export interface DemoDocumentSeed {
  name: string;
  versionDate: string;
  content: string;
}

export interface DemoRequirementSeed {
  code: string;
  title: string;
  description: string;
  category: string;
  severityHint: RiskSeverity;
}

export const DEMO_DOCUMENTS: DemoDocumentSeed[] = [
  {
    name: 'FinCore_API_Security_Architecture_v2.4.txt',
    versionDate: '2026-10-15',
    content: `# FinCore API Security Architecture Specification
Document Version: 2.4 | Last Updated: 2026-10-15 | Owner: Platform Security Engineering

## 1. System Overview
FinCore Cloud Platform processes digital banking onboarding, ledger transfers, and partner API integrations across regional Kubernetes clusters. All client traffic passes through the Envoy API Gateway prior to reaching internal microservices.

## 2. API Authentication and Gateway Enforcement
All external and sensitive API endpoints (/api/v2/accounts, /api/v2/transfers, /api/v2/admin, and /api/v2/webhooks) require authentication via OAuth 2.0 bearer access tokens signed with RS256 JWTs issued by the centralized Identity Provider. The Envoy API Gateway enforces signature verification, audience checks, issuer validation, and token expiration (15-minute access token TTL) on every sensitive request before forwarding to downstream services. Unauthenticated requests receive HTTP 401 Unauthorized and are rejected at the edge. Service-to-service calls additionally validate short-lived mTLS workload certificates.

## 3. Transport Encryption
All external API communication and browser sessions enforce TLS 1.3 with AEAD cipher suites (TLS_AES_256_GCM_SHA384). HTTP traffic on port 80 is permanently redirected to HTTPS on port 443 with Strict-Transport-Security (max-age=63072000; includeSubDomains). Internal gRPC links between microservices use mutual TLS 1.3 managed by the service mesh. Note: Storage-layer encryption policies for PostgreSQL databases, Redis caches, and archival backups are pending separate infrastructure review and are not defined in this specification.

## 4. Legacy User Credential Storage
During the transition from FinCore v1 to the unified Identity Provider, the legacy authentication microservice (auth-legacy-svc) retains local user records in the primary customer table. For backwards compatibility with batch migration scripts, all user passwords for legacy accounts are currently stored in plain text inside the users.password_raw column without salting or adaptive hashing. Engineering plans to schedule Argon2id migration in a future quarter.

## 5. Administrative Access Control
Privileged routes under /api/v2/admin/* require role-based access control (RBAC) enforcing the PlatformAdmin or SecurityAuditor role claim inside the signed JWT. Administrative session tokens require multi-factor authentication (WebAuthn or TOTP) completed during the login flow, and sensitive role assignments trigger a dual-approval workflow before taking effect.

## 6. Secrets Management in Repositories
Automated pre-commit hooks and CI pipelines run secret-scanning checks on pull requests to detect accidental API key or private key commits. Production API keys and signing certificates are injected at runtime via Kubernetes External Secrets Operator backed by a cloud KMS vault. However, the sandbox partner repository still contains a publicly readable config/sample-env.txt note referencing a shared staging webhook secret pending rotation.

## 7. Security Audit Logging
The API Gateway and Identity Provider emit structured JSON audit events containing timestamp, actor ID, source IP, HTTP method, route template, and status code for login attempts, failed authorization checks, and administrative actions. Audit events are forwarded asynchronously to the central SIEM cluster over TLS. Log retention durations, cold-storage archival policies, and tamper-evident immutability controls are not specified in this document.`,
  },
  {
    name: 'FinCore_Service_Deployment_Runbook_v1.2.txt',
    versionDate: '2025-03-10',
    content: `# FinCore Service Deployment Runbook
Document Version: 1.2 | Last Updated: 2025-03-10 | Owner: Site Reliability Engineering

## 1. Release Checklist
Before promoting a microservice build to production, release engineers verify container image signatures, confirm unit and integration test suites pass, and validate that Kubernetes readiness probes respond on /healthz.

## 2. Database Maintenance Notes
Nightly snapshots of operational databases are exported to regional object storage for disaster recovery drills. This runbook does not document database encryption algorithms, KMS key rotation schedules, or backup encryption status.

## 3. Incident Response Contacts
On-call SRE engineers monitor PagerDuty alerts for gateway HTTP 5xx spikes and elevated authentication rejection rates. Audit log retention timeframes and legal compliance hold durations are maintained separately by Legal and are absent from this runbook.

## 4. Network Ingress Configuration
Production ingress controllers expose only port 443 externally. Direct SSH access to worker nodes is disabled; temporary break-glass sessions require short-lived bastion certificates approved by an SRE lead.`,
  },
];

export const DEMO_REQUIREMENTS: DemoRequirementSeed[] = [
  {
    code: 'REQ-001',
    title: 'Secure user password storage',
    description: 'User passwords must be securely stored using modern salted adaptive hashing (such as Argon2id or bcrypt) and must never be stored in plain text.',
    category: 'Authentication',
    severityHint: 'Critical',
  },
  {
    code: 'REQ-002',
    title: 'Authentication on sensitive API endpoints',
    description: 'All sensitive API endpoints must require authentication with verified cryptographic tokens before granting access to protected resources.',
    category: 'API Security',
    severityHint: 'High',
  },
  {
    code: 'REQ-003',
    title: 'Encryption of sensitive data in transit and at rest',
    description: 'Sensitive data must be encrypted both during transmission (TLS 1.2 or higher) and at rest across databases and backup storage.',
    category: 'Encryption',
    severityHint: 'High',
  },
  {
    code: 'REQ-004',
    title: 'Restricted administrative functions',
    description: 'Administrative functions must be restricted to authorized users through role-based access control and multi-factor authentication.',
    category: 'Access Control',
    severityHint: 'High',
  },
  {
    code: 'REQ-005',
    title: 'Audit log retention period',
    description: 'Security audit logs must be retained for a clearly specified retention period (minimum 365 days) with tamper-evident protection.',
    category: 'Logging and Monitoring',
    severityHint: 'Medium',
  },
  {
    code: 'REQ-006',
    title: 'Protection of secrets and API keys',
    description: 'Secrets, webhook keys, and API keys must not be stored in publicly accessible source code or readable configuration repositories.',
    category: 'Secure Configuration',
    severityHint: 'High',
  },
];
