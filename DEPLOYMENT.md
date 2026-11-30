# Deploying the application

The app has a Vite/React frontend and an Express API. A simple setup is to deploy them as separate services on Render (or an equivalent host).

## 1. Push the project to GitHub

Create a GitHub repository and push the project. The root `.gitignore` excludes dependencies, build output, local environment files, and the local SQLite database. Do not commit credentials or real user data.

## 2. Create PostgreSQL and deploy the API

Create a managed PostgreSQL database with your host. When using Render, create a PostgreSQL instance in the same region as the backend service and copy its internal connection URL. Keep the database and backend in the same region to use the provider's private connection where available.

Create a Node web service from the repository with:

- Root directory: `server`
- Build command: `npm ci`
- Start command: `npm start`

Set these environment variables:

- `FRONTEND_ORIGIN`: the deployed frontend origin, such as `https://your-app.onrender.com` (no trailing slash).
- `DATABASE_URL`: the PostgreSQL connection URL from your database provider. Keep it secret and configure it on the backend only.
- `ADMIN_MOBILE_NUMBER`: the 10-digit mobile number used for the administrator sign-in.
- `ADMIN_PASSWORD`: a private password of at least 8 characters. Configure it as a secret; do not commit it.

The backend creates the required tables when it starts. Admin credentials are supplied through the backend environment, and admin sessions expire after 12 hours. The admin signs in at `/admin/login`; the users list, user details, payment verification, updates, and profile pictures require an authenticated session. No disk needs to be attached to the backend for database persistence; PostgreSQL is hosted separately. The `DATABASE_PATH` setting and SQLite disk setup are no longer used.

The API listens on the host-provided `PORT` and falls back to port `5000` for local development.

The app's former SQLite database is not copied into PostgreSQL automatically. If it contains records you need, migrate them separately before switching production traffic.

For local development, create a PostgreSQL database, copy `server/.env.example` to `server/.env`, and set `DATABASE_URL` to your local connection string. The backend loads that file when started from the `server` directory.

## 3. Deploy the frontend

Create a static site from the same repository with:

- Root directory: `user-management`
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Environment variable `VITE_API_URL`: the public API origin, such as `https://your-api.onrender.com` (no trailing slash).

Add a rewrite rule so browser refreshes on React Router pages serve the app shell: `/*` to `/index.html` with status `200`.

`VITE_API_URL` is embedded into the frontend at build time. Set it before building or trigger a new deploy after changing it. For local development, leave it empty; Vite's existing proxy sends `/api` requests to `http://localhost:5000`.

## 4. Verify the deployment

Open the public frontend URL and test registration and user login. Sign in at `/admin/login` to test the users list, user details, and profile-picture loading. Confirm that the users API returns `401` without an admin token and that data remains after the API service restarts. Do not use real personal data until the deployment's access controls and database backups are ready.
