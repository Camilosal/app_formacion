---
kind: business_term
name: Business Glossary
category: business_term
scope:
    - '**'
---

### misiones vivas
- Definition：The pedagogical model driving the portal: learning is organized around live missions (rather than static courses), with activities and evidence collected as students progress. It is the conceptual backbone of the curriculum and appears in the product requirement plan as a core value proposition.
- Aliases：mision viva

### KH-01 … KH-09
- Definition：Internal increment/gate identifiers used by the project's governance process. Each number names an epic (infrastructure, learning, portfolio/ecosystem, etc.) with its own gate document under `docs/kh-00/GATE-KH-0X-EVIDENCIAS.md` and a corresponding verifier script under `scripts/verify-khNN-staging.mjs`. The current product state is V3, meaning KH-01..KH-09 are implemented and gates passed.
- Aliases：gate KH-01、incremento KH-05、KH08、KH09

### V1 / V2 / V3
- Definition：Product-version labels defined in `PLAN-MAESTRO.md`: V1 = infrastructure (KH-01..KH-04), V2 = learning (KH-05..KH-07, Gate V2), V3 = appropriation/collaboration (KH-08..KH-09, Gate V3). The repo is currently on active V3; older wiki generations that described V2/V3 as pending were incorrect.
- Aliases：versión V1、versión V2、versión V3、Gate V1、Gate V2、Gate V3

### concesión
- Definition：A time-bound access grant issued to a student or cohort (with renewal) that controls enrollment and resource access. It is modeled as a Strapi content type (`concesion-acceso`) and flows through checkout → concession → enrollment → versioned access.
- Aliases：concesiones、grant

### licencia por cohorte
- Definition：Commercial offering model where an institution buys a license covering a cohort of learners rather than per-user seats. Mentioned in the product requirement plan as part of the commercial model alongside offers, eligibility, and concessions.
- Aliases：licencia institucional、licencia por cohorte

### portafolio y consentimiento
- Definition：Student-owned portfolio space where evidences are stored privately (no public URL) and only exposed via ACL endpoints; publication requires explicit student consent. This is one of the trust commitments stated in the product requirement plan.
- Aliases：portafolio、consentimiento del portafolio

### certificado verificable
- Definition：Credential artifact produced as both a PDF and an Open Badge, verifiable externally. It is a first-class capability of the portal (separate from mere course completion) and is covered by dedicated API endpoints and verification pages.
- Aliases：certificado、Open Badges、badge verificable

### peer review y evidencias
- Definition：Assessment flow where students submit work (evidencias) that is reviewed by peers and/or operators, tracked through agenda/check-in and delivery endpoints. Evidencias are stored privately and served through ACL-controlled download endpoints.
- Aliases：evidencias、peer review、entregas

### outbox durable
- Definition：Reliability mechanism for integrating with external services: outbound events are persisted in an outbox before being delivered, so integrations survive restarts and network failures. Referenced in the generated architecture wiki as a distinct integration concern.
- Aliases：outbox、event outbox

### HMAC canonical request
- Definition：Signature scheme used to authenticate requests between services. Implemented in `src/lib/hmac.mjs` with clock-skew control; it is the stable contract shape for cross-service calls and must not be confused with session auth.
- Aliases：firma HMAC、canonical request

### portal de operación / panel editorial
- Definition：Back-office area (under `/operacion`) used by editorial and operational roles to manage curricula, editions, students, and scripts. It is distinct from the public student portal and is gated by operator identity + role checks.
- Aliases：panel de operación、studio、backoffice

### BFF Astro
- Definition：Backend-for-Frontend layer built on Astro SSR (`@astrojs/node`, `Dockerfile` root) serving the portal at `formacion.iwage.co`. It is one of three independent runtime services behind nginx, along with Strapi and the private storage layer.
- Aliases：BFF、frontend BFF、Astro BFF

### Strapi backend
- Definition：Content-management backend (Strapi 5 over PostgreSQL) exposing ~25 content types (programa, modulo, leccion, matricula, certificado, concesion-acceso, evento-aprendizaje, licencia-institucional, etc.). It is the second independent runtime service behind nginx.
- Aliases：CMS Strapi、backend Strapi、content-types
