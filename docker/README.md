# Manual Docker workflow

The backend image uses the repository root as its build context because its npm lockfile references the root package with `file:..`.

## Build the backend image

Run this from the repository root:

```powershell
docker build -t medhavi-backend -f backend\Dockerfile .
```

## Run the backend container

Before starting the container, update `backend\.env`:

- Set `MONGO_URI` to `mongodb://physio_app:<URL-encoded-password>@medhavi-mongodb:27017/physio?authSource=physio`.
- Set `CLIENT_URL` to `http://localhost:3000`, matching the frontend's current host port.

Then run the backend on the shared network:

```powershell
docker run -d --name backend --network physio-app-network --restart unless-stopped -p 127.0.0.1:5000:5000 --env-file backend\.env medhavi-backend
```

The frontend container's Nginx proxy expects the backend's network name to be `backend` on port 5000. To check startup:

```powershell
docker logs --follow backend
Invoke-RestMethod http://localhost:5000/health/ready
```

The root `.dockerignore` excludes environment files and local dependencies from the build context; runtime environment values are passed with `--env-file`.
