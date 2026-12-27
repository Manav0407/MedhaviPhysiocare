# Frontend container

Build the production image from this directory:

```sh
docker build -t physio-frontend \
  --build-arg VITE_GOOGLE_CLIENT_ID="your-client-id" \
  --build-arg VITE_GOOGLE_PLACE_ID="your-place-id" .
```

The Google values are public frontend configuration and are embedded in the built assets. Do not pass secrets as build arguments.

Run the container:

```sh
docker run --rm -p 8080:80 physio-frontend
```

Open <http://localhost:8080>. The Nginx server serves the SPA (including client-side routes) and forwards `/api/` requests to `backend:5000` when the backend container is added to the same Docker network. API requests will not work until that backend is available.
