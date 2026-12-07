<div align="center">

# BookEase

### Discover. Book. Experience.

A full-stack service discovery and appointment management platform connecting customers with local businesses.

![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.1-234e3d?logo=flask)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-336791?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0891b2?logo=tailwindcss&logoColor=white)
![Deployment](https://img.shields.io/badge/Deployment-Live-234e3d)

**[Live application](https://bookease-eta-pink.vercel.app) · [Engineering case study](https://medium.com/@arnoldwainaina766/building-bookease-from-concept-to-a-production-deployed-service-booking-platform-5896a0a9c0bc) · [Getting started](#getting-started)**

</div>

![BookEase landing page](docs/images/landing-hero.png)

## Overview

Service-based businesses often manage appointments through phone calls, messaging applications and manual records. This can create scheduling conflicts and fragmented customer experiences.

BookEase brings service discovery, appointment scheduling and business management into one platform. Built as a full-stack engineering project, it explores practical challenges in relational modelling, authorization, scheduling, application security, testing and cloud deployment.

The deployed application is a portfolio demonstration, not a claim of commercial adoption. Sample businesses, bookings and analytics are demonstration data.

## Core capabilities

| Customer workspace | Provider workspace |
| --- | --- |
| Discover businesses and filter services | Manage business profiles and branding |
| Explore locations through interactive maps | Create, update and deactivate services |
| Select available appointment slots | Configure weekly business hours |
| Submit and manage booking requests | Confirm, reject and complete appointments |
| Review completed appointments | View booking activity and customer history |
| Manage profile and account security | Explore analytics and export reports |

Shared capabilities include email/password authentication, Google authentication integration, role-based authorization, responsive layouts, light/dark themes and image processing.

## Application walkthrough

### Customer experience

![Customer dashboard](docs/images/customer-dashboard.png)

Customers discover businesses, compare services and manage appointments from a dedicated workspace.

![Appointment booking](docs/images/book-appointment.png)

The booking interface presents service duration, pricing, location and available appointment slots in East Africa Time.

### Business management

![Provider dashboard](docs/images/provider-dashboard.png)

Providers manage appointments, services and customer relationships through a dedicated dashboard.

![Provider analytics](docs/images/provider-analytics.png)

Analytics summarize booking activity and business performance using application data.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, JavaScript, Tailwind CSS 4 |
| Navigation and API client | React Router, Axios |
| Visualization and maps | Recharts, Leaflet, React Leaflet, OpenStreetMap, Geoapify |
| Backend | Python, Flask, SQLAlchemy, Flask-Migrate, Alembic |
| Authentication | Flask-JWT-Extended, bcrypt, Google Identity integration |
| Database | SQLite (development), PostgreSQL via Supabase (production) |
| Media | Pillow, local filesystem or Supabase Storage |
| Infrastructure | Vercel, Render, Gunicorn, Upstash Redis, Brevo |
| Quality | pytest, Flask test client, Node.js test runner, ESLint |

## System architecture

```mermaid
flowchart TD
    C[Customer] --> UI[React frontend / Vercel]
    P[Provider] --> UI
    UI -->|HTTPS REST API| API[Flask / Gunicorn / Render]
    UI --> MAP[Geoapify and map services]
    UI --> GOOGLE[Google Identity]
    API --> AUTH[Authentication and authorization]
    AUTH --> LOGIC[Application and scheduling logic]
    LOGIC --> ORM[SQLAlchemy]
    ORM --> DB[(Supabase PostgreSQL)]
    API --> REDIS[(Upstash Redis rate limiting)]
    API --> STORAGE[Supabase object storage]
    API --> EMAIL[Brevo email API]
    API -->|Verify identity tokens| GOOGLE
```

The frontend and backend are independently deployed. The backend enforces access control and business rules, while the frontend manages presentation and interaction. Environment-specific configuration allows local development without requiring the production database or storage services.

## Database design

The following simplified ERD highlights the core domain relationships; it is not a complete column-level schema.

```mermaid
erDiagram
    USERS ||--o| PROVIDERS : owns
    USERS ||--o{ BOOKINGS : makes
    PROVIDERS ||--o{ SERVICES : offers
    PROVIDERS ||--o{ BOOKINGS : receives
    PROVIDERS ||--o{ PROVIDER_BUSINESS_HOURS : configures
    SERVICES ||--o{ BOOKINGS : booked_for
    BOOKINGS ||--o{ BOOKING_ACTIVITIES : records
    USERS ||--o{ BOOKING_ACTIVITIES : performs
    BOOKINGS ||--o| REVIEWS : receives
```

Additional security-related models support password reset tokens, revoked JWTs and Google authentication challenges. Alembic migrations manage schema evolution.

## Appointment scheduling and lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: Customer submits request
    Pending --> Confirmed: Provider confirms
    Pending --> Rejected: Provider rejects
    Pending --> Cancelled: Customer cancels
    Confirmed --> Cancelled: Eligible cancellation
    Confirmed --> Completed: Appointment end time passed
    Completed --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

Scheduling considers provider business hours, service duration, future appointment times and overlapping pending or confirmed bookings. Times are presented in Africa/Nairobi and normalized to UTC for backend operations. Booking actions are recorded in an activity timeline. Cancellation eligibility and completion rules are enforced on the backend.

## Security and reliability

- Password hashing with bcrypt and JWT-based authentication.
- Role-based access control and resource ownership checks.
- Token revocation and session invalidation mechanisms.
- Expiring password reset tokens and Google identity token validation.
- Request validation, configurable CORS and Redis-backed rate limiting in production.
- Image type and size validation, image re-encoding and private object storage.
- Environment-based secrets and production configuration validation.
- Database locking for selected critical operations and booking conflict checks.

These measures are implemented safeguards, not a formal security audit or a guarantee against every concurrency or security failure.

## Repository structure

```text
bookease/
├── backend/
│   ├── app/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── services/
│   ├── migrations/
│   ├── tests/
│   ├── .env.example
│   ├── config.py
│   ├── gunicorn.conf.py
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── run.py
│   ├── seed_services.py
│   └── wsgi.py
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── services/
│   ├── tests/
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── docs/images/
└── README.md
```

## Getting started

### Prerequisites

Use Python 3.14 and Node.js 24 (the development environment used for this project), npm and Git. Commands below target Linux, macOS or WSL. Repository access is required if the repository is private.

### Backend

```bash
git clone https://github.com/arnoldwainaina2865/bookease.git
cd bookease/backend
python3 -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Generate two independent secrets by running the following command twice:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Edit `backend/.env` using the generated secrets and local settings:

```dotenv
APP_ENV=development
SECRET_KEY=replace_with_first_generated_secret
JWT_SECRET_KEY=replace_with_second_generated_secret
DATABASE_URL=sqlite:///bookease.db
FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
STORAGE_BACKEND=local
RATELIMIT_STORAGE_URI=memory://
EMAIL_BACKEND=smtp
```

Keep the remaining example settings as appropriate. Configure SMTP separately to test email delivery. Never use production credentials for local tests.

```bash
flask --app run.py db upgrade
# Optional: create sample services and a provider account
python seed_services.py
python run.py
```

API: `http://127.0.0.1:5000/api`

### Frontend

In a second terminal, from the repository root:

```bash
cd frontend
npm ci
cp .env.example .env.local
```

Set `VITE_API_BASE_URL=http://127.0.0.1:5000/api` in `.env.local`. Configure the optional Google client ID and Geoapify key for the corresponding integrations. The Google client ID must match the backend configuration and the local frontend origin must be authorized.

```bash
npm run dev
```

Open the URL displayed by Vite, normally `http://localhost:5173`.

### Environment configuration

| Variable | Purpose |
| --- | --- |
| `SECRET_KEY`, `JWT_SECRET_KEY` | Independent backend secrets |
| `APP_ENV`, `DATABASE_URL` | Environment and database selection |
| `FRONTEND_URL`, `CORS_ORIGINS` | Frontend links and allowed origins |
| `GOOGLE_CLIENT_ID` | Backend Google token audience |
| `RATELIMIT_STORAGE_URI` | Memory or Redis rate-limit storage |
| `STORAGE_BACKEND` | Local or Supabase storage |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_STORAGE_BUCKET` | Server-side object storage configuration |
| `EMAIL_BACKEND`, `BREVO_API_KEY`, `EMAIL_FROM` | Production email configuration |
| `VITE_API_BASE_URL` | Frontend API endpoint |
| `VITE_GOOGLE_CLIENT_ID`, `VITE_GEOAPIFY_API_KEY` | Browser integration configuration |

See the tracked `.env.example` files for additional settings. Vite variables are exposed to the browser; never place backend secrets in them.

## REST API overview

Selected endpoints (not an exhaustive API specification):

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register account |
| POST | `/api/auth/login` | Authenticate account |
| GET | `/api/auth/me` | Current user |
| GET | `/api/services/` | Discover services |
| GET | `/api/services/providers` | Discover businesses |
| GET | `/api/services/:id/availability` | Available appointment slots |
| GET / POST | `/api/customer/bookings` | List or create bookings |
| PATCH | `/api/customer/bookings/:id/cancel` | Cancel eligible booking |
| GET | `/api/provider/dashboard` | Dashboard statistics |
| GET / POST | `/api/provider/services` | List or create services |
| PUT / DELETE | `/api/provider/services/:id` | Update or deactivate service |
| GET | `/api/provider/bookings` | Manage bookings |
| PATCH | `/api/provider/bookings/:id/confirm` | Confirm booking |
| PATCH | `/api/provider/bookings/:id/reject` | Reject booking |
| PATCH | `/api/provider/bookings/:id/complete` | Complete booking |
| GET | `/api/provider/bookings/:id/activities` | Booking history |
| GET / PUT | `/api/provider/business-hours` | Manage working hours |
| GET | `/api/provider/customers` | Customer directory |

Protected endpoints require `Authorization: Bearer <access_token>` and the appropriate role. Replace `:id` with the relevant numeric resource ID.

## Testing

The backend includes automated tests for authentication, authorization, password recovery, account closure, token revocation, marketplace queries, reviews, analytics, media storage and production configuration. Frontend tests cover session handling.

From `backend/` with the virtual environment active and local configuration selected:

```bash
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

From `frontend/`:

```bash
node --test tests/sessionService.test.js
npm run lint
npm run build
```

The deployed customer/provider workflows, marketplace, media, booking management, analytics, reviews, maps and responsive layouts have been manually exercised. Production email delivery and Google sign-in require separate end-to-end verification; a passing mocked integration test does not establish live delivery.

## Deployment

| Component | Platform |
| --- | --- |
| React frontend | Vercel |
| Flask API | Render |
| PostgreSQL and private media storage | Supabase |
| Shared rate-limit storage | Upstash Redis |
| Transactional email integration | Brevo |

The backend runs using `gunicorn -c gunicorn.conf.py wsgi:app`. Vercel serves the frontend build and rewrites client-side routes to the SPA entry point. Database migrations must be applied before deploying incompatible schema changes.

The demonstration uses free-tier infrastructure, so the API may experience cold-start delays.

## Lessons learned and next steps

Building BookEase reinforced the importance of separating business rules from UI state, modelling relationships before implementation, protecting resources at the API boundary and treating deployment configuration as part of software engineering.

Future work includes broader PostgreSQL concurrency testing, end-to-end browser automation, monitoring, appointment notifications, payment integration and accessibility improvements.

## Engineering case study

[Building BookEase: From Concept to a Production-Deployed Service Booking Platform](https://medium.com/@arnoldwainaina766/building-bookease-from-concept-to-a-production-deployed-service-booking-platform-5896a0a9c0bc)

The article documents the architecture, implementation stages, technical challenges and lessons learned.

## Author

**Arnold Mwangi Wainaina** — Full-Stack Software Developer

[GitHub](https://github.com/arnoldwainaina2865) · [LinkedIn](https://www.linkedin.com/in/arnoldwainaina/) · [Medium](https://medium.com/@arnoldwainaina766)
