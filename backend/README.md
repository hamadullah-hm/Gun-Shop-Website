# Zain Sons Arms — Backend API

A clean, modular Node.js + Express.js backend for the **Zain Sons Arms** public website and Admin Dashboard.

## Folder Structure

```text
backend/
├── src/
│   ├── config/          # Environment loading and configuration
│   │   └── env.js
│   ├── controllers/     # Request/response handlers
│   │   └── health.controller.js
│   ├── routes/          # Express route definitions
│   │   └── health.routes.js
│   ├── middleware/      # Error handling, auth, and validation middleware
│   │   └── error.middleware.js
│   ├── services/        # Supabase & Resend service integrations (Phase 2)
│   ├── utils/           # Shared helpers (e.g., JSON response formatters)
│   │   └── response.js
│   └── app.js           # Express app setup (CORS, Helmet, routes)
├── server.js            # HTTP server entry point
├── .env.example         # Environment variable template
├── .gitignore
├── package.json
└── README.md
```

---

## 1. Install Dependencies

Open a terminal inside the `backend/` folder:

```bash
cd backend
npm install
```

## 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` and set your values:

- `PORT`: Port for the backend server (default: `5000`)
- `NODE_ENV`: `development` or `production`
- `ALLOWED_ORIGINS`: Comma-separated list of your frontend URLs (e.g., `http://127.0.0.1:5500,http://localhost:5500`)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Needed in Phase 2 for database & authentication
- `RESEND_API_KEY`, `ADMIN_NOTIFICATION_EMAIL`: Optional email notifications in Phase 2

> **Security Note:** Never commit `.env` to GitHub, and never place `SUPABASE_SERVICE_ROLE_KEY` in frontend JavaScript files.

## 3. Start the Development Server

```bash
npm run dev
```

For production mode:

```bash
npm start
```

The server will start on `http://localhost:5000`.

## 4. Test API Endpoints

### Health Check

Open in your browser or run with `curl`:

```bash
curl http://localhost:5000/api/health
```

Expected response:

```json
{
  "success": true,
  "message": "Zain Sons Arms backend is running",
  "data": {
    "status": "ok",
    "environment": "development",
    "database": "not_configured",
    "timestamp": "..."
  }
}
```

## 5. How to Connect Supabase (Phase 2)

1. Create a project at [supabase.com](https://supabase.com).
2. In **Project Settings → API**, copy:
   - **Project URL** → `SUPABASE_URL`
   - **anon / public key** → `SUPABASE_ANON_KEY`
   - **service_role key** → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly on the backend!)
3. Create PostgreSQL tables (`contact_messages`, `inventory_records`, `record_status_history`, `expenses`, `compliance_documents`, `activity_logs`) with **Row Level Security (RLS)** enabled.
4. Create an admin user in **Authentication → Users** (public admin signup remains disabled).

## 6. How to Connect the Existing Frontend

Once Phase 2 endpoints are added:
- Update the public contact form (`script.js`) to send `POST` requests to `http://localhost:5000/api/contact`.
- Update the Admin Login modal (`script.js`) to authenticate via `/api/admin/login` and store the session token securely.
- Update `admin/js/dashboard.js` to fetch and save real records using `fetch()` with the `Authorization: Bearer <token>` header.

## 7. How to Deploy the Backend Later

You can deploy the `backend/` directory to any Node.js hosting provider such as **Render**, **Railway**, or **Fly.io**:
1. Point the service root directory to `backend/`.
2. Set the build command to `npm install` and start command to `npm start`.
3. Add all `.env` variables in the hosting provider's environment settings, including your live frontend domain in `ALLOWED_ORIGINS`.
