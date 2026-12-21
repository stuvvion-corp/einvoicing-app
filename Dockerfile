# El bundle web (webApp/dist) lo construye el workflow antes: Gradle (sharedLogic JS) → npm workspaces → Vite.
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY webApp/dist/ /usr/share/nginx/html/
EXPOSE 8080
